// 3D debug view inside the Play Engine — composition root for world3d.html.
//
// Loads a geometry MapData seed (?map=<id> from src/content/seed/<id>.map.json)
// through buildWorldFromMapData and runs ONE Play Engine Engine on it. The
// world's GeometrySpace owns the bodies; this page only draws its internal
// Ethereal world (WebGLRenderer + Camera) and turns input into orders:
//
//   one actor      a left click is a Play Engine `move` intent to the clicked
//                  ground point (px, through toPx).
//   several actors UnitControls over the space's internal world, engine and
//                  movers (one mover per body: the space's own).
//
// Each fixed step: (units mode) controls.update(dt); engine.update(dt), which
// drives GeometrySpace (never the internal engine directly); pulses.update(dt).
// window.game.agent comes from space/geometry/agent.js, as on units3d.html.
//
//     world3d.html?map=proof-room-3d    (default)    ?map=units-room-3d   ?dev=1

import { Engine } from '../engine/Engine.js?v=space-seam-2';
import { buildWorldFromMapData } from '../content/MapSerializer.js?v=geometry-maps-1';
import { toPx } from './spaceScale.js';
import { GameLoop } from './geometry/gameLoop.js';
import { ContentRegistry } from './geometry/content.js';
import { Presentation } from './geometry/presentation.js';
import { ClickPulseList } from './geometry/clickResponse.js';
import { Camera } from './geometry/rendering/camera.js';
import { WebGLRenderer } from './geometry/rendering/webgl.js';
import { World as GeometryWorld } from './geometry/world.js';
import { UnitControls, UNITS_CAMERA_OFFSET } from './geometry/units.js';
import { screenRay, resolveWorldHit } from './geometry/input.js';
import { describeView } from './geometry/agentView.js';
import { makeAgent } from './geometry/agent.js';
import { registerGameContent, makeSurfaceRegistry, surfaceAppearance } from './geometry/content/content.js';

// Same orbit feel as the units page and the single-actor game.
const ORBIT_SENSITIVITY = 0.005;
const WHEEL_STEP = 1.1;

let canvas, dragBoxEl, hud;

function toast(message, isError = false) {
    hud.toast.textContent = message;
    hud.toast.classList.toggle('error', isError);
    hud.toast.classList.remove('hidden');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => hud.toast.classList.add('hidden'), 4000);
}

const unitName = (id) => (id === 'player' ? 'hero' : id);

// Where a ray meets the y = 0 plane (null when it never does).
function groundPoint(ray) {
    if (!ray || !(ray.direction.y < -1e-9)) return null;
    const t = -ray.origin.y / ray.direction.y;
    return { x: ray.origin.x + ray.direction.x * t, y: 0, z: ray.origin.z + ray.direction.z * t };
}

/**
 * DOM-free wiring: map -> world, one Play Engine Engine, camera, pulses and
 * the single-actor / units decision. `getRect` is the canvas rect source.
 */
export function buildSession(mapData, { getRect = () => ({ left: 0, top: 0, width: 960, height: 600 }) } = {}) {
    const { world, player } = buildWorldFromMapData(mapData);
    const space = world.space;
    if (space?.kind !== 'geometry') throw new Error('not a geometry map (space.kind must be "geometry")');
    const engine = new Engine(world);
    const internal = space.internalWorld;

    const registry = new ContentRegistry();
    registerGameContent(registry);
    const presentation = new Presentation(registry, surfaceAppearance);
    const camera = new Camera({ smoothing: 0, offset: UNITS_CAMERA_OFFSET });
    const pulses = new ClickPulseList();

    const multi = space.bodies().length > 1;
    let controls = null;
    let lastPulse = null;
    let lastClick = null;
    let focus;
    if (multi) {
        const wireMover = (id) => {
            const m = space.mover(id);
            // GeometrySpace.update is the only thing that advances the movers
            // (once per step): the controls get a view whose update is a no-op.
            m.onWorldHit = (hit) => { lastPulse = pulses.add(hit); };
            m.onClickRefused = (hit) => {
                if (lastPulse && lastPulse.hit === hit) lastPulse.refused = true;
                else pulses.add(hit, { refused: true });
            };
            return new Proxy(m, {
                get: (t, k) => (k === 'update' ? () => {} : (typeof t[k] === 'function' ? t[k].bind(t) : t[k])),
                set: (t, k, v) => { t[k] = v; return true; },
            });
        };
        controls = new UnitControls({ world: internal, engine: space.internalEngine, camera, getRect, makeMover: wireMover });
        focus = controls.focus;
    } else {
        // The single actor's body: the camera follows it.
        const body = internal.getEntity(player.id);
        focus = body ? body.transform.position : { x: 0, y: 0.85, z: 0 };
    }
    camera.follow(focus);

    // Single-actor click: one Play Engine move intent to the clicked ground.
    const clickMove = (clientX, clientY) => {
        const ray = screenRay(camera, focus, getRect(), clientX, clientY);
        if (!ray) { lastClick = 'nothing'; return; }
        const hit = resolveWorldHit(ray, internal);
        const ground = hit?.position ?? groundPoint(ray);
        if (!ground) { lastClick = 'nothing'; return; }
        if (hit) pulses.add(hit);
        const px = toPx({ x: ground.x, y: 0, z: ground.z });
        engine.intentSystem.setIntent(player.id, { type: 'move', position: { x: px.x, y: px.y } });
        lastClick = 'moved';
    };

    return { world, player, engine, space, internal, camera, presentation, pulses, controls, focus, multi, clickMove, lastClick: () => (controls ? controls.lastClick : lastClick) };
}

function start(mapData) {
    const getRect = () => canvas.getBoundingClientRect();
    const session = buildSession(mapData, { getRect });
    const { world, player, engine, space, internal, camera, presentation, pulses, controls, focus, clickMove } = session;
    camera.setViewport(canvas.width, canvas.height);
    const renderer = new WebGLRenderer(canvas);

    // ---- DOM adapter: the ONE path for mouse, keyboard and agent ----
    let orbit = null;
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('mousedown', (e) => {
        if (e.button === 2) { e.preventDefault(); orbit = { x: e.clientX, y: e.clientY }; return; }
        if (e.button === 1) { e.preventDefault(); camera.returnHome(); return; }
        if (e.button !== 0) return;
        if (controls) controls.pointerDown(e.clientX, e.clientY, { shift: e.shiftKey });
        else clickMove(e.clientX, e.clientY);
    });
    window.addEventListener('mousemove', (e) => {
        if (orbit) {
            const dx = e.clientX - orbit.x, dy = e.clientY - orbit.y;
            orbit = { x: e.clientX, y: e.clientY };
            if (dx !== 0 || dy !== 0) camera.orbit(-dx * ORBIT_SENSITIVITY, dy * ORBIT_SENSITIVITY);
            return;
        }
        controls?.pointerMove(e.clientX, e.clientY);
    });
    window.addEventListener('mouseup', (e) => {
        if (e.button === 2) { orbit = null; return; }
        if (e.button === 0) controls?.pointerUp(e.clientX, e.clientY, { shift: e.shiftKey });
    });
    canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        camera.zoom(e.deltaY > 0 ? WHEEL_STEP : 1 / WHEEL_STEP);
    }, { passive: false });
    window.addEventListener('keydown', (e) => {
        if (e.repeat) return;
        if (e.code === 'KeyC') { camera.returnHome(); return; }
        if (!controls) return;
        const ctrl = e.ctrlKey || e.metaKey;
        if (e.code === 'Space' || (ctrl && e.code === 'KeyA') || /^Digit[1-9]$/.test(e.code)) e.preventDefault();
        controls.keyDown(e.code, { ctrl, shift: e.shiftKey });
    });
    window.addEventListener('keyup', (e) => controls?.keyUp(e.code));
    window.addEventListener('blur', () => controls?.releaseKeys());

    const selection = () => (controls ? controls.selection : []);
    const render = () => {
        camera.follow(focus);
        const rings = selection().map((id) => internal.getEntity(id)).filter(Boolean).map((u) => ({
            position: { x: u.transform.position.x, y: u.transform.position.y - GeometryWorld.entityHalfHeight(u), z: u.transform.position.z },
            radius: 0.45,
            color: [0.45, 1.0, 0.75],
        }));
        renderer.renderFrame({ world: internal, camera, cameraTarget: focus, presentation, pulses: pulses.live(), rings, nowMs: performance.now() });
        const box = controls?.dragBox;
        if (box) {
            const app = canvas.parentElement.getBoundingClientRect();
            Object.assign(dragBoxEl.style, {
                display: 'block',
                left: `${Math.min(box.x0, box.x1) - app.left}px`, top: `${Math.min(box.y0, box.y1) - app.top}px`,
                width: `${Math.abs(box.x1 - box.x0)}px`, height: `${Math.abs(box.y1 - box.y0)}px`,
            });
        } else {
            dragBoxEl.style.display = 'none';
        }
        if (controls) {
            // The in-view count costs sight tests: refresh it a few times a second.
            if ((render.n = (render.n ?? 0) + 1) % 15 === 1) render.inView = controls.visibleUnits().length;
            hud.status.textContent = `selected ${controls.selection.length} · in view ${render.inView} of ${controls.units().length}`;
        } else {
            const p = player.position;
            hud.status.textContent = `${unitName(player.id)} at (${Math.round(p.x)}, ${Math.round(p.y)}) px`;
        }
    };
    const loop = new GameLoop({
        step: 1 / 60,
        update: (dt) => {
            controls?.update(dt);
            engine.update(dt);
            pulses.update(dt);
        },
        render,
    });
    loop.start();
    return {
        world, engine, space, camera, controls, render, pulses, focus,
        lastClick: session.lastClick,
        describe: (rect) => describeView({
            world: internal, camera, target: focus, rect, selection: selection(), nameOf: unitName,
        }),
    };
}

async function boot() {
    canvas = document.getElementById('game-canvas');
    dragBoxEl = document.getElementById('drag-box');
    hud = {
        status: document.getElementById('hud-status'),
        log: document.getElementById('hud-log'),
        toast: document.getElementById('hud-toast'),
    };
    const params = new URLSearchParams(window.location.search);
    // ?map=<seed id> first; else ?creation=<id> (Home passes it) when it names one of the two seeds.
    const SEEDS = ['proof-room-3d', 'units-room-3d'];
    const ID = /^[a-z0-9-]+$/;
    const creationId = params.get('creation') ?? '';
    const mapId = ID.test(params.get('map') ?? '') ? params.get('map')
        : (ID.test(creationId) && SEEDS.includes(creationId) ? creationId : 'proof-room-3d');
    let session;
    try {
        const response = await fetch(`src/content/seed/${mapId}.map.json`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        session = start(await response.json());
    } catch (err) {
        toast(`Could not start ${mapId}: ${err.message}`, true);
        console.error(err);
        return;
    }
    // The agent's whole interface: nothing here reaches past the screen.
    window.game = Object.freeze({
        agent: Object.freeze(makeAgent({ canvas, render: session.render, describe: session.describe, lastClick: session.lastClick })),
    });
    // DEVELOPER ONLY (?dev=1): the live session for debugging.
    if (params.get('dev') === '1') window.__world3d = session;
    toast(`World 3D — ${mapId}: ${session.space.bodies().length} actor(s).`);
}

if (typeof window !== 'undefined' && window.location && document.getElementById('game-canvas')) boot();
