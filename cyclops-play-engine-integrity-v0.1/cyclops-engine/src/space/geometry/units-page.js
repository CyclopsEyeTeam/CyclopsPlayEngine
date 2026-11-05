// Units mode — composition root for units.html.
//
// Several units in one room: select them and send them places with the
// same click-freely movement the single-actor game uses (engine/units.js).
// Also the home of the agent controls (window.game.agent): an AI plays
// exactly as a person does, through the screen. It sees only what the
// camera shows, it can only click, drag, scroll and press keys inside the
// view, and every action goes through the same DOM events a mouse and
// keyboard send, at a human pace. It is never handed world coordinates,
// ids it could not see, or hidden state.
//
//     units.html?room=room-units        (default room)

import { Engine } from './engine.js';
import { GameLoop } from './gameLoop.js';
import { ContentRegistry } from './content.js';
import { Presentation } from './presentation.js';
import { ClickPulseList } from './clickResponse.js';
import { Camera } from './rendering/camera.js';
import { WebGLRenderer } from './rendering/webgl.js';
import { buildWorldFromMapData, MapLoadError } from './serializer.js';
import { World } from './world.js';
import { UnitControls, UNITS_CAMERA_OFFSET } from './units.js';
import { describeView } from './agentView.js';
import { registerGameContent, createPlayer, makeSurfaceRegistry, surfaceAppearance } from './content/content.js';
import { registerGameInteractions } from './content/interactions.js';

// Same orbit feel as the single-actor game (engine/input.js).
const ORBIT_SENSITIVITY = 0.005;
const WHEEL_STEP = 1.1;
// Agent pacing: at least this long between two agent actions (ms) —
// about 400 actions a minute at most, a fast human, never a machine gun.
export const AGENT_MIN_GAP_MS = 150;
const AGENT_HOLD_MAX_MS = 3000;

const canvas = document.getElementById('game-canvas');
const dragBoxEl = document.getElementById('drag-box');
const hud = {
    status: document.getElementById('hud-status'),
    log: document.getElementById('hud-log'),
    toast: document.getElementById('hud-toast'),
};

function toast(message, isError = false) {
    hud.toast.textContent = message;
    hud.toast.classList.toggle('error', isError);
    hud.toast.classList.remove('hidden');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => hud.toast.classList.add('hidden'), 4000);
}

export function unitName(id) {
    return id === 'player' ? 'hero' : id;
}

function start(mapData) {
    const registry = new ContentRegistry();
    registerGameContent(registry);
    const { world } = buildWorldFromMapData(mapData, { entities: registry, surfaces: makeSurfaceRegistry() }, createPlayer);
    const engine = new Engine(world);
    registerGameInteractions(engine.interactionSystem);
    const presentation = new Presentation(registry, surfaceAppearance);
    const camera = new Camera({ smoothing: 0, offset: UNITS_CAMERA_OFFSET });
    camera.setViewport(canvas.width, canvas.height);
    const renderer = new WebGLRenderer(canvas);
    const pulses = new ClickPulseList();
    let lastPulse = null;
    const controls = new UnitControls({
        world, engine, camera,
        getRect: () => canvas.getBoundingClientRect(),
        onWorldHit: (hit) => { lastPulse = pulses.add(hit); },
        onClickRefused: (hit) => {
            if (lastPulse && lastPulse.hit === hit) lastPulse.refused = true;
            else pulses.add(hit, { refused: true });
        },
    });
    camera.follow(controls.focus);

    engine.observationSystem.subscribe('*', (record) => {
        if (record.category !== 'interaction' && record.category !== 'action') return;
        const line = document.createElement('div');
        line.textContent = `${unitName(record.actorId ?? '?')}: ${record.type}${record.label ? ` — ${record.label}` : ''}`;
        hud.log.prepend(line);
        while (hud.log.children.length > 6) hud.log.lastChild.remove();
    });

    // ---- DOM adapter: the ONE path for mouse, keyboard and agent ----
    let orbit = null;
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('mousedown', (e) => {
        if (e.button === 2) { e.preventDefault(); orbit = { x: e.clientX, y: e.clientY }; return; }
        if (e.button === 1) { e.preventDefault(); camera.returnHome(); return; }
        if (e.button !== 0) return;
        controls.pointerDown(e.clientX, e.clientY, { shift: e.shiftKey });
    });
    window.addEventListener('mousemove', (e) => {
        if (orbit) {
            const dx = e.clientX - orbit.x, dy = e.clientY - orbit.y;
            orbit = { x: e.clientX, y: e.clientY };
            if (dx !== 0 || dy !== 0) camera.orbit(-dx * ORBIT_SENSITIVITY, dy * ORBIT_SENSITIVITY);
            return;
        }
        controls.pointerMove(e.clientX, e.clientY);
    });
    window.addEventListener('mouseup', (e) => {
        if (e.button === 2) { orbit = null; return; }
        if (e.button === 0) controls.pointerUp(e.clientX, e.clientY, { shift: e.shiftKey });
    });
    canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        camera.zoom(e.deltaY > 0 ? WHEEL_STEP : 1 / WHEEL_STEP);
    }, { passive: false });
    window.addEventListener('keydown', (e) => {
        if (e.repeat) return;
        if (e.code === 'KeyC') { camera.returnHome(); return; }
        const ctrl = e.ctrlKey || e.metaKey;
        if (e.code === 'Space' || (ctrl && e.code === 'KeyA') || /^Digit[1-9]$/.test(e.code)) e.preventDefault();
        controls.keyDown(e.code, { ctrl, shift: e.shiftKey });
    });
    window.addEventListener('keyup', (e) => controls.keyUp(e.code));
    window.addEventListener('blur', () => controls.releaseKeys());

    const render = () => {
        camera.follow(controls.focus);
        const rings = controls.selection.map((id) => world.getEntity(id)).filter(Boolean).map((u) => ({
            position: { x: u.transform.position.x, y: u.transform.position.y - World.entityHalfHeight(u), z: u.transform.position.z },
            radius: 0.45,
            color: [0.45, 1.0, 0.75],
        }));
        renderer.renderFrame({ world, camera, cameraTarget: controls.focus, presentation, pulses: pulses.live(), rings, nowMs: performance.now() });
        const box = controls.dragBox;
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
        // The in-view count costs sight tests: refresh it a few times a second.
        if ((render.n = (render.n ?? 0) + 1) % 15 === 1) render.inView = controls.visibleUnits().length;
        hud.status.textContent = `selected ${controls.selection.length} · in view ${render.inView} of ${controls.units().length}`;
    };
    const loop = new GameLoop({
        step: 1 / 60,
        update: (dt) => { controls.update(dt); engine.update(dt); pulses.update(dt); },
        render,
    });
    loop.start();
    return { world, engine, camera, controls, render, pulses };
}

// ---- Agent controls: player standard, by limitation ----
function makeAgent(session) {
    let last = 0;
    // Reserve the next slot BEFORE waiting, so actions fired together
    // (Promise.all) still go out one gap apart.
    const pace = async () => {
        const now = performance.now();
        const at = Math.max(now, last + AGENT_MIN_GAP_MS);
        last = at;
        if (at > now) await new Promise((r) => setTimeout(r, at - now));
    };
    // One drawn frame, or 50 ms when the page is not drawing (hidden tab).
    const frame = () => new Promise((r) => { requestAnimationFrame(() => r()); setTimeout(r, 50); });
    const rect = () => canvas.getBoundingClientRect();
    const inView = (x, y) => {
        const r = rect();
        return Number.isFinite(x) && Number.isFinite(y) && x >= 0 && y >= 0 && x < r.width && y < r.height;
    };
    const refuse = (reason) => ({ ok: false, reason });
    const mouse = (type, target, x, y, button, mods = {}) => {
        const r = rect();
        target.dispatchEvent(new MouseEvent(type, {
            bubbles: true, cancelable: true, button, buttons: type === 'mouseup' ? 0 : (button === 2 ? 2 : 1),
            clientX: r.left + x, clientY: r.top + y, shiftKey: !!mods.shift, ctrlKey: !!mods.ctrl,
        }));
    };
    const key = (type, code, mods = {}) => window.dispatchEvent(new KeyboardEvent(type, {
        bubbles: true, cancelable: true, code, shiftKey: !!mods.shift, ctrlKey: !!mods.ctrl,
    }));
    const done = async () => { await frame(); return { ok: true, lastClick: session.controls.lastClick }; };

    return {
        /**
         * What a person sees right now. Screen pixels only (origin at the
         * view's top-left). { image: true } adds a PNG data URL of the frame.
         */
        look({ image = false } = {}) {
            session.render();
            const view = describeView({
                world: session.world, camera: session.camera, target: session.controls.focus,
                rect: rect(), selection: session.controls.selection, nameOf: unitName,
            });
            view.lastClick = session.controls.lastClick;
            if (image) view.image = canvas.toDataURL('image/png');
            return view;
        },
        /** Left click at view pixel (x, y). { shift } adds/removes a unit. */
        async click(x, y, { shift = false } = {}) {
            if (!inView(x, y)) return refuse('outside the view');
            await pace();
            mouse('mousedown', canvas, x, y, 0, { shift });
            mouse('mouseup', window, x, y, 0, { shift });
            return done();
        },
        /** Left drag from (x0, y0) to (x1, y1): box select. */
        async drag(x0, y0, x1, y1, { shift = false } = {}) {
            if (!inView(x0, y0) || !inView(x1, y1)) return refuse('outside the view');
            await pace();
            mouse('mousedown', canvas, x0, y0, 0, { shift });
            for (let k = 1; k <= 8; k++) {
                mouse('mousemove', window, x0 + ((x1 - x0) * k) / 8, y0 + ((y1 - y0) * k) / 8, 0);
                await frame();
            }
            mouse('mouseup', window, x1, y1, 0, { shift });
            return done();
        },
        /** Right drag by (dx, dy) pixels from the view centre: orbit / tilt. */
        async orbit(dx, dy = 0) {
            const r = rect(), cx = r.width / 2, cy = r.height / 2;
            if (!inView(cx + dx, cy + dy)) return refuse('outside the view');
            await pace();
            mouse('mousedown', canvas, cx, cy, 2);
            mouse('mousemove', window, cx + dx, cy + dy, 2);
            mouse('mouseup', window, cx + dx, cy + dy, 2);
            return done();
        },
        /** Mouse wheel notches: positive zooms out, negative zooms in. */
        async zoom(notches) {
            if (!Number.isFinite(notches)) return refuse('not a number');
            const r = rect();
            for (let i = 0; i < Math.min(10, Math.abs(Math.round(notches))); i++) {
                await pace();
                canvas.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: notches > 0 ? 100 : -100, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
            }
            return done();
        },
        /** Press and release one key (KeyboardEvent.code), e.g. 'KeyH', 'Digit1'. */
        async press(code, { shift = false, ctrl = false } = {}) {
            if (typeof code !== 'string') return refuse('not a key code');
            await pace();
            key('keydown', code, { shift, ctrl });
            key('keyup', code, { shift, ctrl });
            return done();
        },
        /** Hold a key for `ms` (max 3 s), e.g. 'KeyW' to pan the view. */
        async hold(code, ms) {
            if (typeof code !== 'string' || !(ms > 0)) return refuse('need a key code and a duration');
            await pace();
            key('keydown', code);
            await new Promise((r) => setTimeout(r, Math.min(ms, AGENT_HOLD_MAX_MS)));
            key('keyup', code);
            return done();
        },
        /** Let time pass (ms, max 10 s), as a person watches. */
        async wait(ms) {
            await new Promise((r) => setTimeout(r, Math.min(Math.max(0, ms), 10000)));
            return done();
        },
        help() {
            return document.getElementById('hud-help').textContent
                + ' — agent: look() / click(x,y) / drag(x0,y0,x1,y1) / orbit(dx,dy) / zoom(n) / press(code) / hold(code,ms) / wait(ms); pixels from the view\'s top-left.';
        },
    };
}

async function boot() {
    const params = new URLSearchParams(window.location.search);
    const roomName = /^[a-z0-9-]+$/.test(params.get('room') ?? '') ? params.get('room') : 'room-units';
    let mapData;
    try {
        const response = await fetch(`src/space/geometry/rooms/${roomName}.json`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        mapData = await response.json();
    } catch (err) {
        toast(`Could not load ${roomName}: ${err.message}`, true);
        return;
    }
    let session;
    try {
        session = start(mapData);
    } catch (err) {
        toast(err instanceof MapLoadError ? `Load rejected: ${err.issues[0]?.problem}` : err.message, true);
        console.error(err);
        return;
    }
    // The agent's whole interface: nothing here reaches past the screen.
    window.game = Object.freeze({ agent: Object.freeze(makeAgent(session)) });
    // DEVELOPER ONLY (?dev=1): the live session for debugging the engine.
    // Off by default, so a page an agent plays holds nothing past the screen.
    if (params.get('dev') === '1') window.__etherealUnits = session;
    toast(`Ethereal units — ${roomName}: ${session.controls.units().length} units.`);
}

boot();
