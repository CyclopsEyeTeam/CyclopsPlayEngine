// match3d.html — watch a match host's game, or play one seat, in the browser.
//
//   match3d.html?host=<address>&watch=<watch token>                 watch
//   match3d.html?host=<address>&seat=<seat token>[&unit=k][&name=n] play a seat
//   match3d.html?host=<address>&seat=<seat token>&watch=<watch token>
//                                     play a seat, with the 3D room drawn under it
//
// `host` must be a loopback address (http://127.0.0.1:<port> or
// http://localhost:<port>, as the match host prints); anything else is
// refused. The page is served by a static server for the engine folder, not by
// the host; the host answers CORS for loopback page origins only.
//
// WATCH. GET /watch (watch token as Authorization: Bearer) every 100 ms. The
// first reply carries the map: the room is rebuilt from map.space.room into a
// geometry World (as GeometrySpace does, without the map's player) and drawn
// with the engine's WebGLRenderer, Camera and a Presentation. Each reply places
// one box per body (size3d, kit colour by state); health bars, names and the
// HUD (text and bars) are DOM overlays. The spectator camera orbits (right-drag)
// and zooms (wheel) locally; it reaches nothing in the match.
//
// SEAT. The seat token joins (POST /join; a token that has already joined is
// fine) and the page polls POST /look every 100 ms. A seat sees only screen
// pixels (the player standard), so its view is drawn from /look itself: a
// marker per listed thing at its pixel in the seat camera's 960 x 600 frame,
// with label, verb (and why not), health bar, plus the HUD and lastClick, and
// the look's news and last events as text lines (feedLines). A
// left click becomes POST /act { do: 'click', x, y } with the canvas pixel
// mapped into that frame; right-drag sends orbit, the wheel zoom, Escape / H a
// stop. Actions go one at a time, at least 160 ms apart (the host refuses
// sooner ones). /watch needs the watch token, which a seat does not have; when
// the page is also given `&watch=`, it draws the 3D room under the markers
// with a camera that mirrors the seat camera (it frames the seat's unit and
// repeats each accepted orbit and zoom), so the markers sit on the bodies.
//
// The pure parts (params, payload -> draw entries, HUD rows, look markers,
// canvas px -> seat px, the room world) are exported for the DOM-free test
// validation/toolkit/match3dPage.test.mjs.

import { ContentRegistry } from '../space/geometry/content.js';
import { Presentation } from '../space/geometry/presentation.js';
import { Camera } from '../space/geometry/rendering/camera.js';
import { WebGLRenderer } from '../space/geometry/rendering/webgl.js';
import { buildWorldFromMapData } from '../space/geometry/serializer.js';
import { createEntity } from '../space/geometry/entity.js';
import { registerGameContent, createPlayer, makeSurfaceRegistry, surfaceAppearance } from '../space/geometry/content/content.js';
import { worldToScreen, onScreen } from '../space/geometry/sight.js';
import { UNITS_CAMERA_OFFSET } from '../space/geometry/units.js';

/** The seat camera's view (seatView.js SEAT_RECT): /look pixels and /act clicks live in it. */
export const SEAT_FRAME = Object.freeze({ width: 960, height: 600 });
export const POLL_MS = 100;
/** The host refuses a seat's actions closer than 150 ms; the page keeps a little margin. */
export const ACT_GAP_MS = 160;
const TOKEN = /^[0-9a-f]{16}$/;
const UNIT = /^[a-z0-9-]{1,40}$/;
const LOOPBACK = new Set(['127.0.0.1', 'localhost']);
// The default body (createPlayer): a seat unit or thing without size3d.
const DEFAULT_SIZE = Object.freeze({ w: 0.6, d: 0.6, h: 1.7 });
const DEFAULT_COLOR = [0.7, 0.7, 0.7];
const SEAT_COLOR = [0.35, 0.75, 1.0];
// Same orbit feel and wheel notch as seatView.js (the seat camera this page mirrors).
const ORBIT_SENSITIVITY = 0.005;
const WHEEL_STEP = 1.1;
export const BODY_TYPE = 'match-body';

/**
 * Parse the page's query string.
 * @returns {{ok: true, host, watch, seat, unit, name, mode: 'watch'|'seat'} | {ok: false, error}}
 */
export function parseMatchParams(search) {
    const params = new URLSearchParams(search ?? '');
    const raw = (params.get('host') ?? '').trim();
    if (!raw) return { ok: false, error: 'no host: open match3d.html?host=<address>&watch=<watch token> (or &seat=<seat token>)' };
    let url;
    try { url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) && !/^[^/]*:\d+$/.test(raw) ? raw : `http://${raw}`); } catch { url = null; }
    const refuse = { ok: false, error: `host ${JSON.stringify(raw.slice(0, 80))} is refused: the match host is http://127.0.0.1:<port> or http://localhost:<port>` };
    if (!url || url.protocol !== 'http:' || !LOOPBACK.has(url.hostname) || url.username || url.password
        || (url.pathname !== '/' && url.pathname !== '') || url.search || url.hash) return refuse;
    const host = `http://${url.hostname}${url.port ? `:${url.port}` : ''}`;
    const token = (name) => {
        const v = params.get(name);
        if (v === null || v === '') return { value: null };
        return TOKEN.test(v) ? { value: v } : { error: `${name} must be the host's ${name} token (16 hex characters)` };
    };
    const watch = token('watch'), seat = token('seat');
    if (watch.error) return { ok: false, error: watch.error };
    if (seat.error) return { ok: false, error: seat.error };
    if (!watch.value && !seat.value) return { ok: false, error: 'give &watch=<watch token> to watch or &seat=<seat token> to play' };
    const unit = params.get('unit') || null;
    if (unit !== null && !UNIT.test(unit)) return { ok: false, error: 'unit must be a roster kind id (lower-case letters, digits, -)' };
    const name = (params.get('name') ?? '').replace(/[\x00-\x1f\x7f-\x9f]/g, ' ').trim().slice(0, 40) || null;
    return { ok: true, host, watch: watch.value, seat: seat.value, unit, name, mode: seat.value ? 'seat' : 'watch' };
}

/** '#rrggbb' or '#rgb' -> [r, g, b] in 0..1, or null. */
export function hexColor(hex) {
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex ?? ''));
    if (!m) return null;
    const h = m[1].length === 3 ? m[1].replace(/./g, (c) => c + c) : m[1];
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
/** Health bar colour: green, amber at or below half, red at or below a quarter. */
export function barColor(fraction) {
    if (fraction > 0.5) return '#3fcf6a';
    if (fraction > 0.25) return '#f0b43c';
    return '#e5483c';
}
const bar = (health) => {
    if (typeof health !== 'number' || !Number.isFinite(health)) return null;
    const fraction = clamp01(health);
    return { fraction, color: barColor(fraction) };
};

/**
 * The /watch payload as draw entries, one per body. Positions come in metres
 * ({x, y ground, z feet height}); entries are in the geometry World's frame
 * (x, y up, z = ground y) with the box centre half its height above the feet.
 * @returns {Array<{id, kind, name, label, seat, state, size: {x,y,z}, centre: {x,y,z}, color: number[], bar: {fraction, color}|null}>}
 */
export function drawEntries(payload, map = payload?.map) {
    const kinds = map?.kit?.kinds ?? {};
    const out = [];
    for (const b of Array.isArray(payload?.bodies) ? payload.bodies : []) {
        if (!b || typeof b.id !== 'string' || !b.position) continue;
        const s = b.size3d && [b.size3d.w, b.size3d.d, b.size3d.h].every((v) => Number.isFinite(v) && v > 0) ? b.size3d : DEFAULT_SIZE;
        const kind = kinds[b.kind];
        const color = hexColor(kind?.states?.[b.state]) ?? hexColor(kind?.color) ?? (b.seat ? SEAT_COLOR : DEFAULT_COLOR);
        const p = { x: Number(b.position.x) || 0, y: Number(b.position.y) || 0, z: Number(b.position.z) || 0 };
        const name = String(b.name ?? b.id);
        out.push({
            id: b.id,
            kind: b.kind ?? null,
            name,
            label: b.seat ? `${name} · seat ${b.seat}` : name,
            seat: b.seat ?? null,
            state: b.state ?? null,
            size: { x: s.w, y: s.h, z: s.d },
            centre: { x: p.x, y: p.z + s.h / 2, z: p.y },
            color,
            bar: bar(b.health),
        });
    }
    return out;
}

/** HUD values ([{label, value, max?}]) as rows: text always, a bar fraction when there is a max. */
export function hudRows(hud) {
    if (!Array.isArray(hud)) return [];
    return hud.filter((h) => h && typeof h === 'object').map((h) => {
        const hasMax = typeof h.max === 'number' && h.max > 0 && typeof h.value === 'number';
        return {
            label: String(h.label ?? h.id ?? ''),
            text: hasMax ? `${h.value} / ${h.max}` : String(h.value ?? ''),
            fraction: hasMax ? clamp01(h.value / h.max) : null,
        };
    });
}

/** One look event as a line of text (addendum A): names and numbers only. */
function eventText(e) {
    const signed = (n) => (n > 0 ? `+${n}` : String(n));
    const who = e.who === undefined ? null : `${e.who}${e.by === 'you' ? ' (yours)' : ''}`;
    const whom = e.whom ?? 'something';
    switch (e.what) {
        case 'hit':
            if (who) return `${who} hit ${whom} (-${e.amount})`;
            return whom === 'you' ? `you were hit (-${e.amount})` : `${whom} was hit (-${e.amount})`;
        case 'healed':
            if (who) return `${who} healed ${whom} (+${e.amount})`;
            return whom === 'you' ? `you were healed (+${e.amount})` : `${whom} was healed (+${e.amount})`;
        case 'destroyed': return whom === 'you' ? 'you were destroyed' : `${whom} destroyed`;
        case 'spawned': return `${whom} appeared`;
        case 'down': return 'your unit is down';
        case 'back': return 'your unit is back';
        case 'stock': return `${whom} ${signed(e.amount)}`;
        default: return String(e.what ?? '');
    }
}

/** A /look view's news and events as text lines for the seat panel: { news, events }, oldest first. */
export function feedLines(view) {
    const time = (t) => `${Number(t ?? 0).toFixed(1)} s · `;
    const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
    return {
        news: list(view?.news).map((n) => `${time(n.t)}${String(n.text ?? '')}`),
        events: list(view?.events).map((e) => `${time(e.t)}${eventText(e)}`),
    };
}

/**
 * The status line for an accepted /act reply: { text, queued }. A stepped reply carries the click's
 * lastClick; a real-clock reply is only queued (it applies at the next step), so it reads "queued" and
 * `queued` is true: the next /look's lastClick says what the click did (queuedClickText).
 */
export function actReplyText(action, body) {
    if (action.do !== 'click') return { text: `${action.do} ok`, queued: false };
    const where = `click (${action.x}, ${action.y})`;
    if (body.queued && body.lastClick === undefined) return { text: `${where} → queued`, queued: true };
    return { text: `${where} → ${body.lastClick}${body.reason ? `: ${body.reason}` : ''}`, queued: false };
}
/** What a queued click did, from the next /look (null while the look has no lastClick yet). */
export function queuedClickText(action, view) {
    return view?.lastClick ? `click (${action.x}, ${action.y}) → ${view.lastClick}` : null;
}

/**
 * The /look view as pixel markers (seat frame pixels). Authored solids
 * (scenery with no label) are not marked.
 */
export function lookMarkers(look) {
    if (!look || typeof look !== 'object') return [];
    const out = [];
    const add = (item, isUnit) => {
        if (!item || !Number.isFinite(item.x) || !Number.isFinite(item.y)) return;
        if (!isUnit && !item.label) return;
        const label = String(item.label ?? item.name);
        const verb = item.verb ? ` · ${item.verb}${item.available === false ? ` (${item.reason ?? 'not now'})` : ''}` : '';
        out.push({
            name: String(item.name), x: item.x, y: item.y, size: Number.isFinite(item.size) ? item.size : 24,
            own: item.name === look.you, seat: item.seat ?? null, available: item.available === true,
            text: `${label}${item.seat && item.name !== look.you ? ` (seat ${item.seat})` : ''}${verb}`,
            bar: bar(item.health),
        });
    };
    for (const u of Array.isArray(look.units) ? look.units : []) add(u, true);
    for (const s of Array.isArray(look.scenery) ? look.scenery : []) add(s, false);
    return out;
}

/** A client pixel on the canvas (drawn at `rect`) as a seat frame pixel, or null outside it. */
export function toSeatPixel(clientX, clientY, rect) {
    if (!rect || !(rect.width > 0) || !(rect.height > 0)) return null;
    const x = Math.floor(((clientX - rect.left) * SEAT_FRAME.width) / rect.width);
    const y = Math.floor(((clientY - rect.top) * SEAT_FRAME.height) / rect.height);
    if (!(x >= 0 && x < SEAT_FRAME.width && y >= 0 && y < SEAT_FRAME.height)) return null;
    return { x, y };
}

/** The room of a geometry map as a geometry World, without the map's player (as GeometrySpace builds it). */
export function buildRoomWorld(map) {
    const room = map?.space?.room;
    if (map?.space?.kind !== 'geometry' || !room) throw new Error('the match map is not a geometry map (space.kind "geometry" with a room)');
    const entities = new ContentRegistry();
    registerGameContent(entities);
    const built = buildWorldFromMapData(JSON.parse(JSON.stringify(room)), { entities, surfaces: makeSurfaceRegistry() }, createPlayer);
    built.world.removeEntity(built.player.id);
    return built.world;
}

/** Make the World's bodies the entries: add new ones, move and recolour kept ones, remove the rest. */
export function placeBodies(world, entries) {
    const keep = new Set();
    for (const e of entries) {
        keep.add(e.id);
        let body = world.getEntity(e.id);
        if (!body || body.type !== BODY_TYPE) {
            if (body) world.removeEntity(e.id);
            body = createEntity({
                id: e.id, type: BODY_TYPE,
                transform: { position: { ...e.centre }, yaw: 0, scale: 1 },
                components: {
                    renderable: { kind: 'box', size: { ...e.size } },
                    collision: { shape: 'aabb', halfExtents: { x: e.size.x / 2, y: e.size.y / 2, z: e.size.z / 2 }, blocksMovement: false },
                    matchAppearance: { color: e.color },
                },
            });
            world.spawnEntity(body);
        }
        body.transform.position = { ...e.centre };
        body.state = e.state ?? 'DEFAULT';
        body.components.renderable.size = { ...e.size };
        body.components.collision.halfExtents = { x: e.size.x / 2, y: e.size.y / 2, z: e.size.z / 2 };
        body.components.matchAppearance = { color: e.color };
    }
    for (const body of [...world.allEntities()]) if (!keep.has(body.id)) world.removeEntity(body.id);
}

/** A Presentation that paints match bodies in their kit colour; room solids and floor as usual. */
export class MatchPresentation extends Presentation {
    appearanceFor(entity) {
        if (entity?.type === BODY_TYPE) return { color: entity.components.matchAppearance?.color ?? DEFAULT_COLOR, emissive: 0 };
        return super.appearanceFor(entity);
    }
}

/** The centre of a room footprint ([[x, z], ...]) in metres. */
export function footprintCentre(world) {
    const pts = world?.space?.footprint ?? [];
    if (!pts.length) return { x: 0, y: 0, z: 0 };
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: 0, z: (Math.min(...zs) + Math.max(...zs)) / 2 };
}

// ---------------------------------------------------------------- DOM ----

function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
}

/** A labelled bar element: text plus a filled track. */
function barEl(fraction, color, wide = false) {
    const track = el('div', wide ? 'bar wide' : 'bar');
    const fill = el('div', 'fill');
    fill.style.width = `${Math.round(fraction * 100)}%`;
    fill.style.background = color;
    track.append(fill);
    return track;
}

async function boot() {
    const ui = {
        canvas: document.getElementById('match-canvas'),
        overlay: document.getElementById('overlay'),
        title: document.getElementById('panel-title'),
        status: document.getElementById('panel-status'),
        hud: document.getElementById('panel-hud'),
        click: document.getElementById('panel-click'),
        result: document.getElementById('panel-result'),
        help: document.getElementById('panel-help'),
        feed: document.getElementById('panel-feed'),
    };
    const say = (text, isError = false) => { ui.status.textContent = text; ui.status.classList.toggle('error', isError); };
    const params = parseMatchParams(window.location.search);
    if (!params.ok) { say(params.error, true); return; }
    const { host, mode } = params;
    ui.title.textContent = mode === 'seat' ? 'MATCH · seat' : 'MATCH · watching';
    ui.help.textContent = mode === 'seat'
        ? 'left click — act on what you click (a thing with a verb) or walk there · right-drag — turn your camera · wheel — zoom · Esc or H — stop'
        : 'right-drag — orbit · wheel — zoom · C — reset view (the spectator camera is yours alone)';

    const getJson = async (path) => {
        const res = await fetch(host + path, { headers: { authorization: `Bearer ${params.watch}` }, cache: 'no-store' });
        const body = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
        return { status: res.status, body };
    };
    const postJson = async (path, body) => {
        const res = await fetch(host + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store' });
        const out = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
        return { status: res.status, body: out };
    };

    // ---- the 3D room (watch mode, or a seat that also has the watch token) ----
    let scene = null; // { world, renderer, presentation, camera, focus }
    let entries = [];
    const ensureScene = (map) => {
        if (scene) return;
        const world = buildRoomWorld(map);
        const registry = new ContentRegistry();
        registerGameContent(registry);
        const camera = new Camera({ smoothing: 0, offset: mode === 'seat' ? UNITS_CAMERA_OFFSET : { x: 0, y: 16, z: 12 } });
        camera.setViewport(SEAT_FRAME.width, SEAT_FRAME.height);
        scene = { world, renderer: new WebGLRenderer(ui.canvas), presentation: new MatchPresentation(registry, surfaceAppearance), camera, focus: footprintCentre(world) };
    };
    let watchFailed = null;
    const pollWatch = async () => {
        try {
            const { status, body } = await getJson('/watch');
            if (!body.ok) { watchFailed = `/watch: ${body.error ?? `HTTP ${status}`}`; if (mode === 'watch') say(watchFailed, true); return body; }
            watchFailed = null;
            ensureScene(body.map);
            entries = drawEntries(body);
            placeBodies(scene.world, entries);
            return body;
        } catch (err) {
            watchFailed = `no match host at ${host} (${err.message})`;
            if (mode === 'watch') say(watchFailed, true);
            return null;
        }
    };

    // ---- overlays ----
    const showHud = (hud) => {
        ui.hud.replaceChildren(...hudRows(hud).map((r) => {
            const row = el('div', 'hud-row');
            row.append(el('span', 'hud-label', r.label), el('span', 'hud-value', r.text));
            if (r.fraction !== null) row.append(barEl(r.fraction, barColor(r.fraction), true));
            return row;
        }));
    };
    const showResult = (result, ended) => {
        ui.result.classList.toggle('hidden', !ended);
        if (ended) {
            ui.result.textContent = result ? `${result.won ? 'WON' : 'LOST'} — ${result.text ?? ''}` : 'the match has ended';
            ui.result.classList.toggle('won', Boolean(result?.won));
        }
    };
    const pct = (v, of) => `${(v / of) * 100}%`;
    const tag = (x, y, text, b, cls = '') => {
        const n = el('div', `tag ${cls}`.trim());
        n.style.left = pct(x, SEAT_FRAME.width);
        n.style.top = pct(y, SEAT_FRAME.height);
        n.append(el('div', 'tag-text', text));
        if (b) n.append(barEl(b.fraction, b.color));
        return n;
    };
    const drawWatchTags = () => {
        const rect = { left: 0, top: 0, width: SEAT_FRAME.width, height: SEAT_FRAME.height };
        const tags = [];
        for (const e of entries) {
            const top = worldToScreen(scene.camera, scene.focus, rect, { x: e.centre.x, y: e.centre.y + e.size.y / 2 + 0.15, z: e.centre.z });
            if (!onScreen(rect, top)) continue;
            tags.push(tag(top.x, top.y, e.label, e.bar, e.seat ? 'seat' : ''));
        }
        ui.overlay.replaceChildren(...tags);
    };

    // ---- render loop ----
    const ctx2d = (mode === 'seat' && !params.watch) ? ui.canvas.getContext('2d') : null;
    const frame = () => {
        if (scene) {
            scene.camera.follow(scene.focus);
            scene.renderer.renderFrame({ world: scene.world, camera: scene.camera, cameraTarget: scene.focus, presentation: scene.presentation, nowMs: performance.now() });
            if (mode === 'watch') drawWatchTags();
        } else if (ctx2d) {
            ctx2d.fillStyle = '#05060a';
            ctx2d.fillRect(0, 0, ui.canvas.width, ui.canvas.height);
            ctx2d.fillStyle = '#2a2f3a';
            ctx2d.font = '13px system-ui, sans-serif';
            ctx2d.fillText('seat view: screen pixels from /look (add &watch=<watch token> to draw the room)', 12, 590);
        }
        requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);

    // ---- camera input (local in watch mode; seat actions in seat mode) ----
    let drag = null;
    ui.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    const frameScale = () => SEAT_FRAME.width / ui.canvas.getBoundingClientRect().width;

    if (mode === 'watch') {
        ui.canvas.addEventListener('mousedown', (e) => { if (e.button === 2) { e.preventDefault(); drag = { x: e.clientX, y: e.clientY }; } });
        window.addEventListener('mousemove', (e) => {
            if (!drag || !scene) return;
            const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
            drag = { x: e.clientX, y: e.clientY };
            if (dx || dy) scene.camera.orbit(-dx * ORBIT_SENSITIVITY, dy * ORBIT_SENSITIVITY);
        });
        window.addEventListener('mouseup', (e) => { if (e.button === 2) drag = null; });
        ui.canvas.addEventListener('wheel', (e) => { e.preventDefault(); scene?.camera.zoom(e.deltaY > 0 ? WHEEL_STEP : 1 / WHEEL_STEP); }, { passive: false });
        window.addEventListener('keydown', (e) => { if (e.code === 'KeyC' && scene) scene.camera.returnHome(); });
        say(`watching ${host}`);
        const loop = async () => {
            const body = await pollWatch();
            if (body?.ok) {
                say(`watching ${host} · ${entries.length} bodies · ${Number(body.now ?? 0).toFixed(1)} s`);
                showHud(body.hud);
                showResult(body.result, body.ended);
                if (body.ended) return; // the last frame stays; the host exits soon after
            }
            setTimeout(loop, POLL_MS);
        };
        loop();
        return;
    }

    // ---- seat ----
    const join = await postJson('/join', { token: params.seat, ...(params.name ? { name: params.name } : { name: 'browser' }), ...(params.unit ? { unit: params.unit } : {}) })
        .catch((err) => ({ status: 0, body: { ok: false, error: `no match host at ${host} (${err.message})` } }));
    if (!join.body.ok && !/already joined/.test(join.body.error ?? '')) { say(`could not join: ${join.body.error}`, true); return; }
    let you = join.body.ok ? `seat ${join.body.seat}, ${join.body.unit?.kind ?? 'unit'}` : 'seat (joined before)';

    // One action at a time, ACT_GAP_MS apart; drags and wheel notches are summed while one is out.
    const queue = [];
    let sending = false, lastSent = 0;
    let orbitAcc = null, zoomAcc = 0;
    let queuedClick = null;   // real clock: a click whose lastClick the next /look gives
    const pump = async () => {
        if (sending) return;
        const wait = lastSent + ACT_GAP_MS - performance.now();
        if (wait > 0) { setTimeout(pump, wait); return; }
        let action = queue.shift();
        if (!action && orbitAcc) { action = { do: 'orbit', dx: Math.round(orbitAcc.dx), dy: Math.round(orbitAcc.dy) }; orbitAcc = null; if (!action.dx && !action.dy) action = null; }
        if (!action && zoomAcc) { action = { do: 'zoom', steps: zoomAcc }; zoomAcc = 0; }
        if (!action) return;
        sending = true;
        lastSent = performance.now();
        try {
            const { body } = await postJson('/act', { token: params.seat, action });
            if (body.ok) {
                // Mirror the seat camera (only accepted turns; the host's camera moved exactly so).
                if (scene && action.do === 'orbit') scene.camera.orbit(-action.dx * ORBIT_SENSITIVITY, action.dy * ORBIT_SENSITIVITY);
                if (scene && action.do === 'zoom') scene.camera.zoom(WHEEL_STEP ** Math.max(-10, Math.min(10, Math.round(action.steps))));
                const shown = actReplyText(action, body);
                ui.click.textContent = shown.text;
                queuedClick = shown.queued ? action : null;
            } else {
                ui.click.textContent = `${action.do} refused: ${body.error ?? body.reason}`;
            }
        } catch (err) {
            ui.click.textContent = `${action.do} failed: ${err.message}`;
        } finally {
            sending = false;
            if (queue.length || orbitAcc || zoomAcc) setTimeout(pump, ACT_GAP_MS);
        }
    };
    const act = (action) => { if (queue.length < 4) queue.push(action); pump(); };

    ui.canvas.addEventListener('mousedown', (e) => {
        if (e.button === 2) { e.preventDefault(); drag = { x: e.clientX, y: e.clientY }; return; }
        if (e.button !== 0) return;
        const p = toSeatPixel(e.clientX, e.clientY, ui.canvas.getBoundingClientRect());
        if (p) act({ do: 'click', x: p.x, y: p.y });
    });
    window.addEventListener('mousemove', (e) => {
        if (!drag) return;
        const k = frameScale();
        const dx = (e.clientX - drag.x) * k, dy = (e.clientY - drag.y) * k;
        drag = { x: e.clientX, y: e.clientY };
        // The host refuses an orbit whose centre + (dx, dy) leaves the view: keep each send inside it.
        orbitAcc = { dx: Math.max(-470, Math.min(470, (orbitAcc?.dx ?? 0) + dx)), dy: Math.max(-290, Math.min(290, (orbitAcc?.dy ?? 0) + dy)) };
    });
    window.addEventListener('mouseup', (e) => { if (e.button === 2 && drag) { drag = null; pump(); } });
    ui.canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoomAcc = Math.max(-10, Math.min(10, zoomAcc + (e.deltaY > 0 ? 1 : -1))); pump(); }, { passive: false });
    window.addEventListener('keydown', (e) => { if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyH')) act({ do: 'press', code: e.code }); });

    const drawSeatTags = (look) => {
        ui.overlay.replaceChildren(...lookMarkers(look).map((m) => {
            const n = tag(m.x, m.y, m.text, m.bar, `${m.own ? 'own' : ''} ${m.available ? 'can' : ''} marker`);
            const dot = el('div', 'dot');
            dot.style.width = dot.style.height = pct(Math.max(8, Math.min(80, m.size)), SEAT_FRAME.width);
            n.prepend(dot);
            return n;
        }));
    };
    // News (kit say lines) and the last events, as text (addendum A).
    const showFeed = (view) => {
        if (!ui.feed) return;
        const { news, events } = feedLines(view);
        const block = (title, lines) => (lines.length ? [el('div', 'feed-title', title), ...lines.map((l) => el('div', 'feed-line', l))] : []);
        ui.feed.replaceChildren(...block('news', news), ...block('events', events));
    };
    const loop = async () => {
        let look;
        try { look = await postJson('/look', { token: params.seat }); } catch (err) { say(`no match host at ${host} (${err.message})`, true); setTimeout(loop, 1000); return; }
        if (!look.body.ok) { say(`/look: ${look.body.error}`, true); if (look.status === 403) return; setTimeout(loop, 1000); return; }
        const view = look.body;
        if (params.watch) {
            await pollWatch();
            const mine = entries.find((e) => e.id === view.you);
            if (scene && mine) scene.focus = { ...mine.centre };
        }
        drawSeatTags(view);
        showHud(view.hud);
        showFeed(view);
        showResult(view.result, view.ended);
        say(`${you} · unit ${view.you}${view.out ? ' · OUT (you can still watch)' : ''}${watchFailed && params.watch ? ` · ${watchFailed}` : ''}`, Boolean(watchFailed && params.watch));
        if (queuedClick) { const text = queuedClickText(queuedClick, view); if (text) { ui.click.textContent = text; queuedClick = null; } }
        else if (view.lastClick && !ui.click.textContent) ui.click.textContent = `last click: ${view.lastClick}`;
        if (view.ended) return;
        setTimeout(loop, POLL_MS);
    };
    loop();
}

if (typeof window !== 'undefined' && typeof document !== 'undefined' && document.getElementById('match-canvas')) {
    boot().catch((err) => { console.error(err); const s = document.getElementById('panel-status'); if (s) { s.textContent = `match3d: ${err.message}`; s.classList.add('error'); } });
}
