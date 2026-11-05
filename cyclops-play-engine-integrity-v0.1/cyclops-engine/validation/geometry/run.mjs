// Ethereal validation — structural + runtime, headless (node, no browser).
//
// Style: self-contained script, [PASS]/[FAIL] lines, final counts, exit
// code. Every test proves BEHAVIOUR, never mere existence. Anything
// needing WebGL or DOM is excluded by construction — the browser-only
// layer is exactly `engine/rendering/webgl.js` + `game/main.js`, and the
// human proof covers it.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { validateTransform, facingOf } from '../../src/space/geometry/transform.js';
import { createEntity, resetEntityIds, distanceBetween } from '../../src/space/geometry/entity.js';
import { World } from '../../src/space/geometry/world.js';
import { Engine } from '../../src/space/geometry/engine.js';
import { ContentRegistry } from '../../src/space/geometry/content.js';
import { GameLoop } from '../../src/space/geometry/gameLoop.js';
import { Camera, ORBIT_PITCH_MIN, ORBIT_PITCH_MAX, CAMERA_HOME_YAW } from '../../src/space/geometry/rendering/camera.js';
import { modelOf, multiply, identity, perspective, lookAt, transformPoint } from '../../src/space/geometry/rendering/mat4.js';
import { buildWorldFromMapData, serializeWorld, MapLoadError, MAP_FORMAT_VERSION } from '../../src/space/geometry/serializer.js';
import { screenToGroundPlane, screenRay, resolveWorldHit, CLICK_MARCH_BUDGET } from '../../src/space/geometry/input.js';
import { validateFootprint, containsPoint, derivePerimeterWalls, distanceSquaredToBox, boxesOverlap, triangulate, containsXZ, distanceSquaredSegmentToBox, distanceSquaredSegmentToWedge, rayHitTop, solidTopAt, solidMaxTop, expandedBoundaryLoop, nearestFootprintPoint } from '../../src/space/geometry/geometry.js';
import { registerGameContent, createPlayer, makeSurfaceRegistry } from '../../src/space/geometry/content/content.js';
import { registerGameInteractions } from '../../src/space/geometry/content/interactions.js';
import { migrateV1toV2 } from '../../src/space/geometry/content/migrate.js';
import { UNIT_CHECKS } from './units.js';
import { isClearTarget, PROOFS, runSession, runProof, freshRoom, ROOM, PROVING_GROUND, clickGround, reflectAcrossLedge, BESIDE_MAX_PATH } from './click-proofs.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ROOM_PATH = join(ROOT, 'src', 'space', 'geometry', 'rooms', 'room-01.json');
const ROOM2_PATH = join(ROOT, 'src', 'space', 'geometry', 'rooms', 'room-02.json');
const ROOM_V1_PATH = join(ROOT, 'validation', 'geometry', 'fixtures', 'room-01.v1.json');

let pass = 0, fail = 0;
function check(name, cond, extra = '') {
    if (cond) {
        pass++;
        console.log(`[PASS] ${name}`);
    } else {
        fail++;
        console.log(`[FAIL] ${name}${extra ? ` — ${extra}` : ''}`);
    }
}
function issueText(issues) {
    return issues.map((i) => `${i.path} ${i.problem} ${i.expected} ${i.actual} ${i.hint}`).join('\n');
}

function expectLoadReject(name, mutate, mustMention) {
    const data = JSON.parse(JSON.stringify(loadRoom()));
    mutate(data);
    try {
        buildWorld(data);
        check(name, false, 'loaded without throwing');
    } catch (err) {
        const text = err instanceof MapLoadError ? issueText(err.issues) : String(err?.message ?? err);
        const ok = err instanceof MapLoadError
            && err.issues.length > 0
            && err.issues.every((i) => typeof i.path === 'string' && typeof i.problem === 'string'
                && typeof i.expected === 'string' && typeof i.actual === 'string' && typeof i.hint === 'string')
            && mustMention.every((m) => text.includes(m));
        check(name, ok, ok ? '' : `issues: ${text}`);
    }
}

// ---- fixtures ---------------------------------------------------------------

function loadRoom() {
    return JSON.parse(readFileSync(ROOM_PATH, 'utf8'));
}

function makeStores() {
    const entities = new ContentRegistry();
    registerGameContent(entities);
    return { entities, surfaces: makeSurfaceRegistry() };
}

function buildWorld(mapData) {
    return buildWorldFromMapData(mapData, makeStores(), createPlayer);
}

function buildEngine(mapData) {
    const { world, player } = buildWorld(mapData ?? loadRoom());
    const engine = new Engine(world);
    registerGameInteractions(engine.interactionSystem);
    return { world, player, engine };
}

function step(engine, n, dt = 1 / 60) {
    for (let i = 0; i < n; i++) engine.update(dt);
}

// ---- 1. transform validation -------------------------------------------------

check('valid transform accepted', validateTransform({ position: { x: 1, y: 2, z: 3 }, yaw: 0.5, scale: 2 }).length === 0);
{
    const bad = validateTransform({ position: { x: 1, y: 'a', z: 3 }, yaw: NaN, scale: 0 });
    check('transform diagnostics are structured records', bad.length === 3
        && bad.every((i) => typeof i.path === 'string' && typeof i.problem === 'string'
            && typeof i.expected === 'string' && typeof i.actual === 'string' && typeof i.hint === 'string'));
    check('non-finite position rejected', bad.some((i) => i.path.endsWith('position.y')));
    check('NaN yaw rejected', bad.some((i) => i.path.endsWith('.yaw') && i.problem === 'non-finite-yaw'));
    check('zero scale rejected', bad.some((i) => i.path.endsWith('.scale') && i.problem === 'bad-scale'));
}
check('non-object rejected', validateTransform('elsewhere').some((i) => i.problem === 'not-an-object'));
check('facing yaw=0 is +Z', JSON.stringify(facingOf(0)) === JSON.stringify({ x: 0, z: 1 }));
check('facing yaw=pi/2 is +X', Math.abs(facingOf(Math.PI / 2).x - 1) < 1e-9 && Math.abs(facingOf(Math.PI / 2).z) < 1e-9);

// ---- 2. entity basics ----------------------------------------------------------

resetEntityIds();
const e1 = createEntity({ type: 'player', transform: { position: { x: 0, y: 0, z: 0 }, yaw: 0, scale: 1 } });
const e2 = createEntity({ type: 'player', transform: { position: { x: 3, y: 0, z: 4 }, yaw: 0, scale: 1 } });
check('entity ids unique', e1.id !== e2.id);
check('tags stored as plain array', Array.isArray(e1.tags));
check('3D distance 3-4-5', distanceBetween(e1, e2) === 5);

// ---- 3. strict loader: accepts the authored room -------------------------------

{
    const { world, player, warnings } = buildWorld(loadRoom());
    check('room builds: stone + player as entities only', [...world.allEntities()].length === 2
        && world.getEntity('stone-1') && player.id === 'player');
    check('perimeter derives 4 walls, none serialized as entities', world.derivedWalls.length === 4
        && world.allSolids().length === 4 && world.authoredSolids.length === 0);
    check('derived ids follow winding order', world.derivedWalls.map((w) => w.id).join(',') === 'perimeter-0,perimeter-1,perimeter-2,perimeter-3');
    check('stone yaw 0.6 survives', Math.abs(world.getEntity('stone-1').transform.yaw - 0.6) < 1e-12);
    check('player spawn placed', player.transform.position.x === -3 && player.transform.position.y === 0.85);
    check('migrated room builds warning-free', warnings.length === 0, JSON.stringify(warnings));
}

// ---- 4. strict loader: rejects precisely ----------------------------------------

expectLoadReject('rejects unknown definition', (d) => { d.entities[0].definition = 'dragon'; }, ['unknown-definition', '"dragon"']);
expectLoadReject('rejects malformed transform', (d) => { d.entities[0].transform.position.y = 'high'; }, ['entities[0].transform.position.y']);
expectLoadReject('rejects duplicate id', (d) => { d.solids.push({ id: 'stone-1', kind: 'box', transform: { position: { x: 0, y: 1, z: 0 }, yaw: 0, scale: 1 }, size: { x: 1, y: 1, z: 1 }, surfaceId: 'wall-plaster' }); }, ['duplicate-id']);
expectLoadReject('rejects reserved player id', (d) => { d.entities[0].id = 'player'; }, ['reserved-id']);
expectLoadReject('rejects bad format version', (d) => { d.formatVersion = 99; }, ['formatVersion', '99']);
expectLoadReject('retires format version 1', (d) => { d.formatVersion = 1; }, ['version-retired', 'migrate']);
expectLoadReject('rejects non-object params', (d) => { d.entities[0].params = [1]; }, ['entities[0].params']);
expectLoadReject('rejects non-string state', (d) => { d.entities[0].initialState = 7; }, ['entities[0].initialState']);
expectLoadReject('rejects bad footprint', (d) => { d.space.footprint = [[0, 0], [1, 1]]; }, ['too-few-points']);
expectLoadReject('rejects self-crossing footprint', (d) => { d.space.footprint = [[-1, -1], [1, 1], [-1, 1], [1, -1]]; }, ['self-intersection']);
expectLoadReject('rejects unknown surface', (d) => { d.space.floorSurface = 'marble'; }, ['unknown-surface', '"marble"']);
expectLoadReject('rejects entity outside space', (d) => { d.entities[0].transform.position.x = 50; }, ['outside-space']);
expectLoadReject('rejects non-empty regions', (d) => { d.regions = [{ id: 'pond' }]; }, ['regions-deferred']);
expectLoadReject('rejects wedge without slope', (d) => { d.solids.push({ id: 'ramp-1', kind: 'wedge', transform: { position: { x: 0, y: 0.5, z: 0 }, yaw: 0, scale: 1 }, size: { x: 2, y: 1, z: 2 }, surfaceId: 'floor-stone' }); }, ['solids[0].slope', 'not-an-object']);
expectLoadReject('rejects wedge with bad axis', (d) => { d.solids.push({ id: 'ramp-1', kind: 'wedge', transform: { position: { x: 0, y: 0.5, z: 0 }, yaw: 0, scale: 1 }, size: { x: 2, y: 1, z: 2 }, surfaceId: 'floor-stone', slope: { axis: 'y', lowTop: 0, highTop: 1 } }); }, ['bad-axis']);
expectLoadReject('rejects wedge with out-of-box endpoint', (d) => { d.solids.push({ id: 'ramp-1', kind: 'wedge', transform: { position: { x: 0, y: 0.5, z: 0 }, yaw: 0, scale: 1 }, size: { x: 2, y: 1, z: 2 }, surfaceId: 'floor-stone', slope: { axis: 'x', lowTop: 0, highTop: 2 } }); }, ['bad-endpoint']);
expectLoadReject('rejects empty wedge', (d) => { d.solids.push({ id: 'ramp-1', kind: 'wedge', transform: { position: { x: 0, y: 0.5, z: 0 }, yaw: 0, scale: 1 }, size: { x: 2, y: 1, z: 2 }, surfaceId: 'floor-stone', slope: { axis: 'x', lowTop: 0, highTop: 0 } }); }, ['empty-wedge']);
expectLoadReject('rejects slope on a box', (d) => { d.solids.push({ id: 'box-1', kind: 'box', transform: { position: { x: 0, y: 0.5, z: -2 }, yaw: 0, scale: 1 }, size: { x: 1, y: 1, z: 1 }, surfaceId: 'floor-stone', slope: { axis: 'x', lowTop: 0, highTop: 1 } }); }, ['slope-without-wedge']);
expectLoadReject('collects multiple problems at once', (d) => { d.entities[0].definition = 'nope'; d.space.height = -2; }, ['unknown-definition', 'bad-height']);

// ---- 5. round-trip preserves authored truth (non-default values) ------------------

{
    resetEntityIds();
    const authored = loadRoom();
    const { world } = buildWorld(authored);
    world.getEntity('stone-1').state = 'LIT'; // genuine consequence
    world.getEntity('player').transform.position.x = -2.5; // move somewhere still inside
    const snap = serializeWorld(world, makeStores().entities);
    const reserialized = JSON.parse(JSON.stringify(snap));
    const rebuilt = buildWorld(reserialized);
    check('consequence state survives', rebuilt.world.getEntity('stone-1').state === 'LIT');
    check('non-default yaw survives', Math.abs(rebuilt.world.getEntity('stone-1').transform.yaw - 0.6) < 1e-12);
    check('space footprint survives exactly', JSON.stringify(rebuilt.world.space.footprint) === JSON.stringify(world.space.footprint));
    check('space surfaces survive', rebuilt.world.space.floorSurface === 'floor-stone' && rebuilt.world.space.wallSurface === 'wall-plaster');
    check('derived walls regenerate, never stored', (snap.solids ?? []).length === 0
        && rebuilt.world.derivedWalls.length === 4);
    check('player spawn follows live player', snap.playerSpawn.position.x === -2.5);
    check('authored source untouched by session', loadRoom().entities.find((e) => e.id === 'stone-1').initialState === 'DORMANT');
    check('format version stamped', snap.formatVersion === MAP_FORMAT_VERSION && MAP_FORMAT_VERSION === 2);
    // Same document, same World: canonical-JSON double build.
    const rebuild2 = buildWorld(JSON.parse(JSON.stringify(authored)));
    const canon = (w) => JSON.stringify(serializeWorld(w, makeStores().entities));
    check('double build is byte-equivalent', canon(rebuild2.world) === canon(buildWorld(authored).world));
}

// ---- 6. mat4 purity ---------------------------------------------------------------

{
    const m = modelOf({ position: { x: 2, y: 0, z: -1 }, yaw: Math.PI / 2, scale: 2 });
    const origin = transformPoint(m, { x: 0, y: 0, z: 0 });
    check('model places origin at position', Math.abs(origin.x - 2) < 1e-9 && Math.abs(origin.z + 1) < 1e-9);
    const nose = transformPoint(m, { x: 0, y: 0, z: 0.5 });
    check('yaw pi/2 turns +Z toward +X', nose.x > 2 && Math.abs(nose.z + 1) < 1e-9);
    const id = identity();
    check('identity is neutral', JSON.stringify(multiply(id, m)) === JSON.stringify(m));
    const cam = new Camera({ smoothing: 0 });
    cam.setViewport(960, 600);
    cam.follow({ x: 1, y: 0, z: 2 });
    check('camera snaps to target+offset', cam.position.x === 1 && cam.position.y === 7 && cam.position.z === 10);
    const view = cam.viewMatrix({ x: 1, y: 0, z: 2 });
    const eyeInView = transformPoint(view, cam.position);
    check('view maps eye to origin', Math.abs(eyeInView.x) < 1e-9 && Math.abs(eyeInView.y) < 1e-9 && Math.abs(eyeInView.z) < 1e-9);
    const proj = perspective(Math.PI / 3, 960 / 600, 0.1, 100);
    const centre = transformPoint(proj, { x: 0, y: 0, z: -5 });
    check('projection centres the axis', Math.abs(centre.x) < 1e-9 && Math.abs(centre.y) < 1e-9 && centre.z > -1 && centre.z < 1);
}

// ---- 7. fixed-step loop ------------------------------------------------------------

{
    let ticks = 0;
    const loop = new GameLoop({ step: 1 / 60, update: () => { ticks++; } });
    // One advance() call is one frame (capped at maxSubSteps); sixty
    // frames of 1/60s must yield exactly 60 fixed steps.
    let steps = 0;
    for (let i = 0; i < 60; i++) steps += loop.advance(1 / 60);
    check('one second yields 60 steps', steps === 60 && ticks === 60, `steps=${steps} ticks=${ticks}`);
    const steps2 = loop.advance(10);
    check('huge frames capped, accumulator dropped', steps2 === 5 && loop.advance(0) === 0, `steps=${steps2}`);
}

// ---- 8. runtime: determinism ----------------------------------------------------------

{
    const run = () => {
        resetEntityIds();
        const { engine, player } = buildEngine();
        engine.intentSystem.setIntent(player.id, { type: 'move', direction: { x: 1, z: 0.25 } });
        // Held key: refresh the steering intent the way InputSystem does.
        for (let i = 0; i < 120; i++) {
            engine.intentSystem.setIntent(player.id, { type: 'move', direction: { x: 1, z: 0.25 } });
            engine.update(1 / 60);
        }
        const p = player.transform.position;
        return `${p.x.toFixed(6)},${p.y.toFixed(6)},${p.z.toFixed(6)},${player.transform.yaw.toFixed(6)}`;
    };
    check('same intents, same outcome', run() === run());
}

// ---- 9. runtime: walls block, sliding works ----------------------------------------------

{
    resetEntityIds();
    const { engine, player } = buildEngine();
    engine.intentSystem.setIntent(player.id, { type: 'moveTo', position: { x: 20, y: 0.85, z: 0 } });
    step(engine, 600);
    const p = player.transform.position;
    check('east wall holds (x <= 5 - r)', p.x <= 5 - 0.35 + 1e-9, `x=${p.x}`);
    check('actor never leaves bounds', Math.abs(p.z) <= 3.5 && p.y === 0.85, `(${p.x},${p.y},${p.z})`);
    check('blocked arrival clears target', engine.movementSystem.isMoving(player) === false);
}

// ---- 10. runtime: the one interaction ------------------------------------------------------

{
    resetEntityIds();
    const { world, engine, player } = buildEngine();
    const seen = [];
    engine.observationSystem.subscribe('action', (r) => seen.push(r));
    // Too far: discoverable but range-gated at execution → walks in, then completes.
    engine.intentSystem.setIntent(player.id, { type: 'interact', targetId: 'stone-1', interactionId: 'attune' });
    step(engine, 900);
    check('stone LIT after move-to-interact', world.getEntity('stone-1').state === 'LIT');
    check('exactly one action observation', seen.length === 1 && seen[0].type === 'completed', `n=${seen.length}`);
    check('observation names consequence', seen[0]?.resultingState === 'LIT');
    // Second attempt: requirement now fails with a reason, world unchanged.
    engine.intentSystem.setIntent(player.id, { type: 'interact', targetId: 'stone-1', interactionId: 'attune' });
    step(engine, 30);
    const discovered = engine.interactionSystem.discover(player, world.getEntity('stone-1'), world);
    check('attune unavailable once LIT, with reason', discovered.length === 1 && !discovered[0].available
        && discovered[0].reasons.some((r) => r.includes('DORMANT')), JSON.stringify(discovered[0]?.reasons));
    check('failure observed, not silent', seen.length === 2 && seen[1].type === 'failed');
}

// ---- 11. observation stays bounded ------------------------------------------------------------

{
    resetEntityIds();
    const { engine } = buildEngine();
    for (let i = 0; i < 40; i++) engine.observationSystem.emit({ category: 'world', type: 'tick', i });
    check('ring buffer capped at 32', engine.observationSystem.getRecent(100).length === 32);
}

// ---- 12. regressions: restart must not resurrect stopped loops -------------------------------
// A stop issued mid-frame (restart draining a session command inside the
// sim step) suppresses the re-schedule at the end of that very frame.
// Without the guard the stopped loop reschedules forever and renders its
// disposed world over the new session.

{
    const queued = [];
    const raf = (cb) => { queued.push(cb); return queued.length; };
    let updates = 0;
    const loop = new GameLoop({ step: 1 / 60, update: () => { updates++; }, render: () => {}, raf });
    loop.start();
    let now = 0;
    queued.shift()(now += 16.667); // first frame runs, reschedules
    loop.stop(); // mid-"frame" stop, cancel is a noop here by construction
    const afterStop = updates;
    let drained = 0;
    while (queued.length > 0 && drained < 10) {
        queued.shift()(now += 16.667);
        drained++;
    }
    check('stopped loop runs at most its outstanding frame, then ends',
        queued.length === 0 && updates <= afterStop + 1, `updates=${updates} afterStop=${afterStop} left=${queued.length}`);
}

// ---- 13. regressions: session keys never execute inside key dispatch -------------------------
// R/S/L rewire input listeners (restart) — executing them inline inside
// the keydown dispatch re-enters a growing listener set without bound.
// They must enqueue and drain on the next sim step instead.

{
    const handlers = new Map();
    const fakeWindow = {
        addEventListener: (t, f) => {
            if (!handlers.has(t)) handlers.set(t, new Set());
            handlers.get(t).add(f);
        },
        removeEventListener: (t, f) => handlers.get(t)?.delete(f),
    };
    const realWindow = globalThis.window;
    globalThis.window = fakeWindow;
    const module = await import('../../src/space/geometry/input.js');
    const fired = [];
    const input = new module.InputSystem({
        getPlayer: () => null,
        world: null,
        intentSystem: null,
        interactionSystem: null,
        observation: null,
        onCommand: (code) => fired.push(code),
    });
    input.attach();
    const event = { code: 'KeyR', repeat: false, preventDefault: () => {} };
    for (const fn of [...handlers.get('keydown')]) fn(event);
    check('session command not executed inside dispatch', fired.length === 0);
    input.update();
    check('session command drains on next step', fired.length === 1 && fired[0] === 'KeyR', JSON.stringify(fired));
    input.detach();
    if (realWindow === undefined) delete globalThis.window;
    else globalThis.window = realWindow;
}

// ---- 14. movement vocabulary: keys stay keys, clicks become destinations --------------------------
// S is backward movement (never save); P is the temporary save binding.
// Held keys are DEBUG/TEST locomotion (world-fixed, never camera-relative)
// preserved for deterministic testing; the ordinary game-facing producer
// is click-to-move. These checks pin the preserved debug semantics.

{
    const handlers = new Map();
    const canvasHandlers = new Map();
    const rw = globalThis.window;
    globalThis.window = {
        addEventListener: (t, f) => {
            if (!handlers.has(t)) handlers.set(t, new Set());
            handlers.get(t).add(f);
        },
        removeEventListener: (t, f) => handlers.get(t)?.delete(f),
    };
    const canvas = {
        width: 960, height: 600,
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 600 }),
        addEventListener: (t, f) => {
            if (!canvasHandlers.has(t)) canvasHandlers.set(t, new Set());
            canvasHandlers.get(t).add(f);
        },
        removeEventListener: (t, f) => canvasHandlers.get(t)?.delete(f),
    };
    const keyEvent = (code) => ({ code, repeat: false, preventDefault: () => {} });
    const press = (code) => { for (const fn of [...(handlers.get('keydown') ?? [])]) fn(keyEvent(code)); };
    const release = (code) => { for (const fn of [...(handlers.get('keyup') ?? [])]) fn(keyEvent(code)); };
    const click = (x, y, button = 0) => {
        const event = { button, clientX: x, clientY: y, preventDefault: () => {} };
        for (const fn of [...(canvasHandlers.get('mousedown') ?? [])]) fn(event);
    };

    try {
        // NOTE: input.js binds `window` at attach() time, hence the fake
        // window above; it is restored in the finally below.
        const inputModule = await import('../../src/space/geometry/input.js');

        // -- direction semantics through the real update path --
        {
            resetEntityIds();
            const { world, engine, player } = buildEngine();
            const intents = [];
            const input = new inputModule.InputSystem({
                getPlayer: () => player,
                world,
                intentSystem: { setIntent: (id, i) => intents.push(i) },
                interactionSystem: engine.interactionSystem,
                observation: null,
            });
            input.attach();
            const moves = [];
            const held = (code) => {
                press(code); input.update(); release(code); input.update();
                moves.push(intents.filter((i) => i.type === 'move').at(-1));
            };
            held('KeyW');
            check('W means forward (-z)', JSON.stringify(moves[0]?.direction) === JSON.stringify({ x: 0, z: -1 }), JSON.stringify(moves[0]));
            held('KeyS');
            check('S means backward (+z), never save', JSON.stringify(moves[1]?.direction) === JSON.stringify({ x: 0, z: 1 }), JSON.stringify(moves[1]));
            held('KeyA');
            check('A keeps west semantics', JSON.stringify(moves[2]?.direction) === JSON.stringify({ x: -1, z: 0 }), JSON.stringify(moves[2]));
            held('KeyD');
            check('D keeps east semantics', JSON.stringify(moves[3]?.direction) === JSON.stringify({ x: 1, z: 0 }), JSON.stringify(moves[3]));
            input.detach();
        }

        // -- save binding no longer conflicts with movement --
        {
            resetEntityIds();
            const { world, engine, player } = buildEngine();
            const fired = [];
            const input = new inputModule.InputSystem({
                getPlayer: () => player,
                world,
                intentSystem: engine.intentSystem,
                interactionSystem: engine.interactionSystem,
                observation: null,
                onCommand: (code) => fired.push(code),
            });
            input.attach();
            press('KeyS');
            input.update();
            check('S enqueues no session command', fired.length === 0, JSON.stringify(fired));
            release('KeyS');
            input.update();
            press('KeyP');
            input.update();
            check('P (dev binding) enqueues save', fired.length === 1 && fired[0] === 'KeyP', JSON.stringify(fired));
            input.detach();
        }

        // -- pure projection: hand-computed cases --
        {
            const cam = new Camera({ smoothing: 0 });
            cam.setViewport(600, 600);
            cam.position = { x: 0, y: 5, z: 5 };
            const rect = { left: 0, top: 0, width: 600, height: 600 };
            const centre = screenToGroundPlane(cam, { x: 0, y: 0, z: 0 }, rect, 300, 300);
            check('centre ray meets focus ground point', centre !== null && Math.abs(centre.x) < 1e-9 && Math.abs(centre.z) < 1e-9, JSON.stringify(centre));
            cam.position = { x: 0, y: 0, z: 5 };
            const sky = screenToGroundPlane(cam, { x: 0, y: 5, z: 5 }, rect, 300, 300);
            check('skyward ray resolves to null', sky === null);
            check('degenerate rect resolves to null', screenToGroundPlane(cam, { x: 0, y: 0, z: 0 }, { left: 0, top: 0, width: 0, height: 0 }, 0, 0) === null);
        }

        // -- click integration: destination, travel, arrival, replacement --
        {
            resetEntityIds();
            const { world, engine, player } = buildEngine();
            const seen = [];
            const cam = new Camera({ smoothing: 0 });
            cam.setViewport(960, 600);
            cam.follow(player.transform.position);
            const input = new inputModule.InputSystem({
                getPlayer: () => player,
                world,
                intentSystem: engine.intentSystem,
                interactionSystem: engine.interactionSystem,
                observation: (r) => seen.push(r),
                camera: cam,
                canvas,
                getCameraTarget: () => player.transform.position,
            });
            input.attach();
            const stepAll = (n) => { for (let i = 0; i < n; i++) { input.update(); engine.update(1 / 60); } };

            // Valid floor click: canvas centre maps just north of spawn.
            click(480, 300);
            const intent = engine.intentSystem.getIntent(player.id);
            check('valid click emits world-space moveTo', intent?.type === 'moveTo'
                && Math.abs(intent.position.x + 3) < 0.05 && Math.abs(intent.position.z + 0.97) < 0.15,
                JSON.stringify(intent?.position));
            check('click observed as input, not gameplay', seen.some((o) => o.category === 'input' && o.type === 'move-to'));
            const d0 = Math.hypot(player.transform.position.x - intent.position.x, player.transform.position.z - intent.position.z);
            stepAll(30);
            const d1 = Math.hypot(player.transform.position.x - intent.position.x, player.transform.position.z - intent.position.z);
            check('actor travels toward click destination', d1 < d0 - 0.5, `${d0.toFixed(2)} -> ${d1.toFixed(2)}`);
            stepAll(300);
            check('arrival terminates click movement', engine.movementSystem.isMoving(player) === false);

            // Second click replaces the first: target tracks the newest
            // destination. The camera tracks the live player, so every
            // click re-resolves — scan the second pixel AFTER the reclick
            // and its steps, against the then-current pose.
            click(480, 300);
            stepAll(5);
            const mid = { ...player.components.movement.target };
            const rect2 = { left: 0, top: 0, width: 960, height: 600 };
            let second = null;
            for (let px = 60; px < 960 && !second; px += 20) {
                const dest = screenToGroundPlane(cam, player.transform.position, rect2, px, 420);
                const rest = dest && { x: dest.x, y: player.transform.position.y, z: dest.z };
                // Mirror the click handler's acceptance exactly: contained
                // AND pose-free, well away from the reclick destination.
                if (rest && world.isPoseFree(player, rest, 0.35)
                    && Math.hypot(rest.x - mid.x, rest.z - mid.z) > 1.5) {
                    second = { px, py: 420, dest: rest };
                }
            }
            check('test setup finds a distinct second click', second !== null, JSON.stringify(second?.dest));
            if (second) click(second.px, second.py);
            // The fresh intent exists synchronously; the movement target
            // tracks it once the Action system consumes it a step later.
            const intent2 = engine.intentSystem.getIntent(player.id);
            const fresh = intent2?.type === 'moveTo' ? { ...intent2.position } : null;
            stepAll(3);
            const target = player.components.movement.target;
            check('second click replaces destination', fresh !== null
                && target !== null && Math.abs(target.x - fresh.x) < 1e-9
                && Math.abs(target.z - fresh.z) < 1e-9
                && Math.hypot(target.x - mid.x, target.z - mid.z) > 0.75,
                `target=${JSON.stringify(target)} reclick=${JSON.stringify(mid)} fresh=${JSON.stringify(fresh)}`);
            stepAll(400);

            // WASD replaces an active click destination.
            click(480, 300);
            stepAll(5);
            const clickTarget = { ...player.components.movement.target };
            press('KeyW');
            stepAll(10);
            release('KeyW');
            stepAll(2);
            const afterKeys = player.components.movement.target;
            const zBefore = clickTarget.z;
            check('held W takes over from click', afterKeys === null || Math.abs((afterKeys?.z ?? zBefore) - zBefore) > 0.5
                || player.transform.position.z < clickTarget.z - 0.2,
                `clickTarget=${JSON.stringify(clickTarget)} after=${JSON.stringify(afterKeys)}`);
            input.detach();
        }

        // -- click past the stone: routes around it, never tunnels --
        {
            resetEntityIds();
            const { world, engine, player } = buildEngine();
            const cam = new Camera({ smoothing: 0 });
            cam.setViewport(960, 600);
            cam.follow(player.transform.position);
            const input = new inputModule.InputSystem({
                getPlayer: () => player,
                world,
                intentSystem: engine.intentSystem,
                interactionSystem: engine.interactionSystem,
                observation: null,
                camera: cam,
                canvas,
                getCameraTarget: () => player.transform.position,
            });
            input.attach();
            // Find a click whose ground destination lies east of the stone
            // near its row, so the straight-line walk must meet the stone.
            // (Screen rows map to ground depth, so scan both axes.)
            const rect = { left: 0, top: 0, width: 960, height: 600 };
            let chosen = null;
            for (let py = 300; py <= 595 && !chosen; py += 5) {
                for (let px = 480; px <= 955 && !chosen; px += 5) {
                    const dest = screenToGroundPlane(cam, player.transform.position, rect, px, py);
                    if (dest && dest.x > 3.2 && Math.abs(dest.z) < 0.4
                        && world.inBounds({ x: dest.x, y: player.transform.position.y, z: dest.z }, 0.35)) {
                        chosen = { px, py, dest };
                    }
                }
            }
            check('test setup finds a through-stone click', chosen !== null, JSON.stringify(chosen?.dest));
            if (chosen) {
                click(chosen.px, chosen.py);
                // Envelope routing walks around the stone now (it used
                // to stall at its face): the no-tunneling contract is
                // the trajectory itself — every step holds the margin.
                const stone = [...world.entities.values()]
                    .find((e) => e.components.collision?.blocksMovement && e.id !== player.id);
                const sc = stone.components.collision, ss = stone.transform.scale;
                const frame = {
                    center: { ...stone.transform.position },
                    halfExtents: { x: sc.halfExtents.x * ss, y: sc.halfExtents.y * ss, z: sc.halfExtents.z * ss },
                    yaw: stone.transform.yaw,
                };
                const halfH = World.entityHalfHeight(player);
                let minD = Infinity;
                for (let i = 0; i < 900; i++) {
                    input.update(); engine.update(1 / 60);
                    const t = player.transform.position;
                    const y0 = Math.min(t.y - halfH + 0.35, t.y), y1 = t.y + halfH;
                    const d = Math.sqrt(distanceSquaredSegmentToBox(
                        t.x, t.z, y0, y1, frame.center, frame.halfExtents, frame.yaw));
                    if (d < minD) minD = d;
                }
                const p = player.transform.position;
                check('stone click-walk routes around, never tunnels',
                    Math.hypot(p.x - chosen.dest.x, p.z - chosen.dest.z) <= 0.3
                    && minD >= 0.35 - 1e-9,
                    `end=(${p.x.toFixed(2)},${p.z.toFixed(2)}) minD=${minD.toFixed(4)}`);
                check('stall clears the click target', engine.movementSystem.isMoving(player) === false);
            }
            input.detach();
        }

        // -- off-room click resolves a reachable boundary approach --
        // Reachable Click Resolution supersedes refusal here: a
        // ground-plane direction outside the room is case A (meaningful
        // direction, unavailable exact pose), so the click commands the
        // furthest reachable boundary approach — never a diagnostic.
        {
            resetEntityIds();
            const { world, engine, player } = buildEngine();
            const seen = [];
            const cam = new Camera({ smoothing: 0 });
            cam.setViewport(960, 600);
            cam.follow(player.transform.position);
            const input = new inputModule.InputSystem({
                getPlayer: () => player,
                world,
                intentSystem: engine.intentSystem,
                interactionSystem: engine.interactionSystem,
                observation: (r) => seen.push(r),
                camera: cam,
                canvas,
                getCameraTarget: () => player.transform.position,
            });
            input.attach();
            // Scan for a pixel with no valid in-bounds ground (off-room edge).
            const rect = { left: 0, top: 0, width: 960, height: 600 };
            let bad = null;
            outer: for (let px = 0; px < 960; px += 20) {
                for (const py of [5, 595]) {
                    const dest = screenToGroundPlane(cam, player.transform.position, rect, px, py);
                    const rest = dest && { x: dest.x, y: player.transform.position.y, z: dest.z };
                    if (!rest || !world.inBounds(rest, 0.35)) { bad = { px, py }; break outer; }
                }
            }
            check('test setup finds an off-room click', bad !== null, JSON.stringify(bad));
            if (bad) {
                const before = { ...player.transform.position };
                const obsBefore = seen.length;
                click(bad.px, bad.py);
                check('off-room click records a directional requested hit',
                    input.lastWorldHit !== null && input.lastWorldHit.position.y === 0
                    && !containsPoint(world.space.footprint,
                        input.lastWorldHit.position.x, input.lastWorldHit.position.z),
                    JSON.stringify(input.lastWorldHit));
                check('off-room click earns a fallback move-to, no tally',
                    engine.intentSystem.getIntent(player.id)?.type === 'moveTo'
                    && seen.length === obsBefore + 1 && seen[seen.length - 1]?.type === 'move-to'
                    && input.invalidClickCount === 0,
                    `tallies=${input.invalidClickCount}`);
                for (let i = 0; i < 30; i++) { input.update(); engine.update(1 / 60); }
                const after = player.transform.position;
                const sup = world.resolveSupport(after.x, after.z, after.y - 0.85);
                check('off-room click approaches the boundary, staying legal',
                    (before.x !== after.x || before.z !== after.z)
                    && world.inBounds(after, 0) && sup !== null
                    && Math.abs(after.y - 0.85 - sup.topY) < 1e-6,
                    `(${after.x.toFixed(2)},${after.z.toFixed(2)}) on=${sup?.sourceId}`);
                // Re-clicks re-command (latest wins), never tally.
                click(bad.px, bad.py);
                click(bad.px, bad.py);
                check('repeated off-room clicks re-command without tallies',
                    input.invalidClickCount === 0 && seen.length === obsBefore + 3
                    && engine.intentSystem.getIntent(player.id)?.type === 'moveTo',
                    `tallies=${input.invalidClickCount} obs=+${seen.length - obsBefore}`);
            }
            input.detach();
        }
    } finally {
        if (rw === undefined) delete globalThis.window;
        else globalThis.window = rw;
    }
}

// ---- 15. click taxonomy: UI, wall, and floor clicks stay in their lanes ---------------------------
// - non-canvas / non-left clicks: ignored entirely (no intent, no tally,
//   no observation) — they are not World occurrences of any kind;
// - wall-volume clicks: genuine floor hits, so they command a boundary
//   approach (fallback intent + move-to observation, never a tally);
// - floor clicks: exactly one move-to intent, one input observation.

{
    const handlers = new Map();
    const canvasHandlers = new Map();
    const rw = globalThis.window;
    globalThis.window = {
        addEventListener: (t, f) => {
            if (!handlers.has(t)) handlers.set(t, new Set());
            handlers.get(t).add(f);
        },
        removeEventListener: (t, f) => handlers.get(t)?.delete(f),
    };
    const canvas = {
        width: 960, height: 600,
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 600 }),
        addEventListener: (t, f) => {
            if (!canvasHandlers.has(t)) canvasHandlers.set(t, new Set());
            canvasHandlers.get(t).add(f);
        },
        removeEventListener: (t, f) => canvasHandlers.get(t)?.delete(f),
    };
    const fireMouse = (x, y, button = 0) => {
        const event = { button, clientX: x, clientY: y, preventDefault: () => {} };
        for (const fn of [...(canvasHandlers.get('mousedown') ?? [])]) fn(event);
    };

    try {
        const inputModule = await import('../../src/space/geometry/input.js');

        // -- pose query unit behavior --
        {
            resetEntityIds();
            const { world, player } = buildEngine();
            check('open floor pose is free', world.isPoseFree(player, { x: -3, y: 0.85, z: -2 }, 0.35) === true);
            check('stone interior pose is blocked', world.isPoseFree(player, { x: 2.5, y: 0.9, z: 0 }, 0.35) === false);
            check('out-of-room pose is blocked', world.isPoseFree(player, { x: 20, y: 0.85, z: 0 }, 0.35) === false);
        }

        // -- non-left button: silent --
        {
            resetEntityIds();
            const { world, engine, player } = buildEngine();
            const seen = [];
            const cam = new Camera({ smoothing: 0 });
            cam.setViewport(960, 600);
            cam.follow(player.transform.position);
            const input = new inputModule.InputSystem({
                getPlayer: () => player,
                world,
                intentSystem: engine.intentSystem,
                interactionSystem: engine.interactionSystem,
                observation: (r) => seen.push(r),
                camera: cam,
                canvas,
                getCameraTarget: () => player.transform.position,
            });
            input.attach();
            fireMouse(480, 300, 2); // right button over valid floor: orbit begins, silently
            check('right press emits no actor intent, observation, or diagnostic', engine.intentSystem.getIntent(player.id) === null
                && input.invalidClickCount === 0 && seen.length === 0);
            input.detach();
        }

        // -- no canvas: mousedown path inert --
        {
            resetEntityIds();
            const { world, engine, player } = buildEngine();
            const seen = [];
            const input = new inputModule.InputSystem({
                getPlayer: () => player,
                world,
                intentSystem: engine.intentSystem,
                interactionSystem: engine.interactionSystem,
                observation: (r) => seen.push(r),
                camera: null,
                canvas: null,
            });
            input.attach();
            input._onMouseDown({ button: 0, clientX: 480, clientY: 300, preventDefault: () => {} });
            check('canvasless input ignores pointer', engine.intentSystem.getIntent(player.id) === null
                && input.invalidClickCount === 0 && seen.length === 0);
            input.detach();
        }

        // -- wall-volume click: approach, never a diagnostic --
        // Reachable Click Resolution supersedes refusal here too: the
        // ray met genuine floor, so the click commands the furthest
        // reachable point toward it (right up to the wall face).
        {
            resetEntityIds();
            const { world, engine, player } = buildEngine();
            const seen = [];
            const cam = new Camera({ smoothing: 0 });
            cam.setViewport(960, 600);
            cam.follow(player.transform.position);
            const input = new inputModule.InputSystem({
                getPlayer: () => player,
                world,
                intentSystem: engine.intentSystem,
                interactionSystem: engine.interactionSystem,
                observation: (r) => seen.push(r),
                camera: cam,
                canvas,
                getCameraTarget: () => player.transform.position,
            });
            input.attach();
            // The stone's own face on screen: projects into its volume.
            const rect = { left: 0, top: 0, width: 960, height: 600 };
            let wallClick = null;
            for (let px = 480; px < 960 && !wallClick; px += 5) {
                for (let py = 200; py < 420 && !wallClick; py += 5) {
                    const dest = screenToGroundPlane(cam, player.transform.position, rect, px, py);
                    const rest = dest && { x: dest.x, y: player.transform.position.y, z: dest.z };
                    if (rest && world.inBounds(rest, 0.35) && !world.isPoseFree(player, rest, 0.35)) {
                        wallClick = { px, py };
                    }
                }
            }
            check('test setup finds a wall-volume click', wallClick !== null, JSON.stringify(wallClick));
            if (wallClick) {
                const before = { ...player.transform.position };
                fireMouse(wallClick.px, wallClick.py, 0);
                const intent = engine.intentSystem.getIntent(player.id);
                check('wall click earns a fallback intent, no tally',
                    intent?.type === 'moveTo' && seen.length === 1 && seen[0]?.type === 'move-to'
                    && input.invalidClickCount === 0,
                    `intent=${JSON.stringify(intent)} tallies=${input.invalidClickCount}`);
                check('fallback destination is the requested hit approached, not invented',
                    input.lastWorldHit !== null && input.lastResolvedDestination !== null
                    && (input.lastResolvedDestination.x !== input.lastWorldHit.position.x
                        || input.lastResolvedDestination.z !== input.lastWorldHit.position.z),
                    `hit=${JSON.stringify(input.lastWorldHit?.position)} resolved=${JSON.stringify(input.lastResolvedDestination)}`);
                for (let i = 0; i < 200; i++) { input.update(); engine.update(1 / 60); }
                const p = player.transform.position;
                const sup = world.resolveSupport(p.x, p.z, p.y - 0.85);
                check('wall click walks right up to the boundary, staying legal',
                    (p.x !== before.x || p.z !== before.z) && world.inBounds(p, 0)
                    && sup !== null && Math.abs(p.y - 0.85 - sup.topY) < 1e-6,
                    `(${p.x.toFixed(2)},${p.z.toFixed(2)}) on=${sup?.sourceId}`);
            }
            input.detach();
        }

        // -- valid floor click: one click, one intent, one observation --
        {
            resetEntityIds();
            const { world, engine, player } = buildEngine();
            const seen = [];
            const cam = new Camera({ smoothing: 0 });
            cam.setViewport(960, 600);
            cam.follow(player.transform.position);
            const input = new inputModule.InputSystem({
                getPlayer: () => player,
                world,
                intentSystem: engine.intentSystem,
                interactionSystem: engine.interactionSystem,
                observation: (r) => seen.push(r),
                camera: cam,
                canvas,
                getCameraTarget: () => player.transform.position,
            });
            input.attach();
            const obsBefore = seen.length;
            fireMouse(480, 300, 0);
            const intent = engine.intentSystem.getIntent(player.id);
            check('floor click yields exactly one move-to intent', intent?.type === 'moveTo', JSON.stringify(intent));
            check('floor click yields exactly one input observation',
                seen.length === obsBefore + 1 && seen[seen.length - 1]?.type === 'move-to',
                JSON.stringify(seen.slice(obsBefore)));
            check('floor click tallies no diagnostic', input.invalidClickCount === 0);
            input.detach();
        }
    } finally {
        if (rw === undefined) delete globalThis.window;
        else globalThis.window = rw;
    }
}

// ---- 16. geometry primitives: polygon, containment, triangulation ------------------------------------

{
    check('rectangle validates clean', validateFootprint([[-1, -1], [1, -1], [1, 1], [-1, 1]]).length === 0);
    check('either winding validates', validateFootprint([[-1, -1], [-1, 1], [1, 1], [1, -1]]).length === 0);
    check('concave L validates', validateFootprint([[0, 0], [3, 0], [3, 1], [1, 1], [1, 3], [0, 3]]).length === 0);
    check('two points rejected', validateFootprint([[0, 0], [1, 1]]).some((i) => i.problem === 'too-few-points'));
    check('bowtie rejected', validateFootprint([[-1, -1], [1, 1], [-1, 1], [1, -1]]).some((i) => i.problem === 'self-intersection'));
    check('collinear rejected', validateFootprint([[0, 0], [1, 0], [2, 0], [3, 0]]).some((i) => i.problem === 'zero-area'));
    const square = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    check('inside contained', containsPoint(square, 0, 0) === true);
    check('outside rejected', containsPoint(square, 2, 0) === false);
    check('boundary counts as inside', containsPoint(square, 1, 0) === true);
    const lShape = [[0, 0], [3, 0], [3, 1], [1, 1], [1, 3], [0, 3]];
    check('concave notch excluded', containsPoint(lShape, 2, 2) === false);
    check('concave arms included', containsPoint(lShape, 0.5, 2) === true && containsPoint(lShape, 2, 0.5) === true);
    const tris = triangulate(lShape);
    check('L triangulates to n-2 triangles', tris.length === 4, `got ${tris.length}`);
    const area = (t) => Math.abs(((lShape[t[1]][0] - lShape[t[0]][0]) * (lShape[t[2]][1] - lShape[t[0]][1])
        - (lShape[t[2]][0] - lShape[t[0]][0]) * (lShape[t[1]][1] - lShape[t[0]][1])) / 2);
    check('triangles cover the L area', Math.abs(tris.reduce((s, t) => s + area(t), 0) - 5) < 1e-9);
}

// ---- 17. yaw-aware collision: depiction and constraint agree -------------------------------------------

{
    // A box yawed 45°: the axis-aligned ghost of V0 would block a wide
    // square; the OBB blocks exactly the diamond. Probe the corner that
    // distinguishes them: inside the AABB ghost, outside the true diamond.
    const c = { x: 0, y: 1, z: 0 };
    const half = { x: 1, y: 1, z: 1 };
    const yaw = Math.PI / 4;
    // Corner (0.9, 1, 0.9) is inside the unrotated ghost square but
    // outside the true diamond (rotated frame: lx=0, lz=1.27 > 1):
    // the V0 lie reads d2=0 here; the OBB reads d2≈0.074.
    const dGhostCorner = distanceSquaredToBox({ x: 0.9, y: 1, z: 0.9 }, c, half, yaw);
    const dGhostLie = distanceSquaredToBox({ x: 0.9, y: 1, z: 0.9 }, c, half, 0);
    check('yawed corner outside true volume', dGhostCorner > 0.05 && dGhostLie === 0, `d2=${dGhostCorner}`);
    check('axis point inside true volume', distanceSquaredToBox({ x: 0.9, y: 1, z: 0 }, c, half, yaw) < 1);
    check('zero yaw matches AABB', distanceSquaredToBox({ x: 0.9, y: 1, z: 0.9 }, c, half, 0) < 1);
    // Overlap authoring helper: touching vs separated boxes.
    const boxA = { center: { x: 0, y: 1, z: 0 }, halfExtents: { x: 1, y: 1, z: 1 }, yaw: 0 };
    const boxB = { center: { x: 1.5, y: 1, z: 0 }, halfExtents: { x: 1, y: 1, z: 1 }, yaw: 0 };
    const boxC = { center: { x: 5, y: 1, z: 0 }, halfExtents: { x: 1, y: 1, z: 1 }, yaw: 0.6 };
    check('overlapping boxes detected', boxesOverlap(boxA, boxB) === true);
    check('separated boxes clear', boxesOverlap(boxA, boxC) === false);
    // Live World: a yawed solid blocks its true face, not its ghost.
    resetEntityIds();
    const { world } = buildWorld(loadRoom());
    const pillar = {
        id: 'yaw-probe', kind: 'box',
        transform: { position: { x: 0, y: 1, z: 0 }, yaw: Math.PI / 4, scale: 1 },
        size: { x: 2, y: 2, z: 2 }, surfaceId: 'wall-plaster',
    };
    world.authoredSolids.push(pillar);
    const actor = createEntity({ type: 'player', transform: { position: { x: -3, y: 0.85, z: 0 }, yaw: 0, scale: 1 } });
    // Ghost corner (1.35, 0.85, 1.35): inside the unrotated 2x2 square,
    // outside the diamond (|lx|,|lz| = 1.35 > 1 after 45° rotation... ghost
    // square half-extent 1 → corner region; diamond excludes it).
    check('yawed solid spares the ghost corner', world.isPoseFree(actor, { x: 1.35, y: 0.85, z: 1.35 }, 0.05) === true);
    check('yawed solid blocks its axis face', world.isPoseFree(actor, { x: 1.05, y: 0.85, z: 0 }, 0.05) === false);
}

// ---- 18. migration v1→v2 preserves the room --------------------------------------------------------------

{
    const v1 = JSON.parse(readFileSync(ROOM_V1_PATH, 'utf8'));
    const v2 = migrateV1toV2(v1);
    check('migration stamps format 2', v2.formatVersion === 2);
    check('migration drops floor/wall entities into derived truth', v2.solids.length === 0
        && v2.entities.length === 1 && v2.entities[0].id === 'stone-1');
    check('migration expands footprint by wall thickness', JSON.stringify(v2.space.footprint) === JSON.stringify([[-5.2, -3.7], [5.2, -3.7], [5.2, 3.7], [-5.2, 3.7]]));
    const { world } = buildWorld(v2);
    // Blocking faces land exactly where V0 walls stood: inner faces at
    // x=±5.0, z=±3.5 (derived walls centred on the expanded edges).
    const faces = world.derivedWalls.map((w) => {
        const t = w.transform.position;
        return `${t.x.toFixed(2)},${t.z.toFixed(2)}:${w.size.x.toFixed(2)}x${w.size.z.toFixed(2)}`;
    }).sort().join(' | ');
    check('derived walls sit on old wall volumes', faces === '-5.20,0.00:7.80x0.40 | 0.00,-3.70:10.80x0.40 | 0.00,3.70:10.80x0.40 | 5.20,0.00:7.80x0.40', faces);
    // Behaviour preserved: same spawn, same stone, same east stop.
    resetEntityIds();
    const { engine, player } = buildEngine(v2);
    engine.intentSystem.setIntent(player.id, { type: 'moveTo', position: { x: 20, y: 0.85, z: 0 } });
    step(engine, 600);
    check('migrated east wall holds identically', player.transform.position.x <= 5 - 0.35 + 1e-9, `x=${player.transform.position.x}`);
    // The shipped room-01.json IS this migration's output.
    const shipped = loadRoom();
    check('shipped room-01 matches migration output', JSON.stringify(shipped) === JSON.stringify(JSON.parse(JSON.stringify(v2))));
}

// ---- 19. warnings stay diagnostics, never observations -----------------------------------------------------

{
    resetEntityIds();
    const data = loadRoom();
    data.solids.push(
        { id: 'crate-a', kind: 'box', transform: { position: { x: -1, y: 0.5, z: -2 }, yaw: 0, scale: 1 }, size: { x: 1, y: 1, z: 1 }, surfaceId: 'wall-plaster' },
        { id: 'crate-b', kind: 'box', transform: { position: { x: -0.5, y: 0.5, z: -2 }, yaw: 0, scale: 1 }, size: { x: 1, y: 1, z: 1 }, surfaceId: 'wall-plaster' },
    );
    const { warnings } = buildWorld(data);
    check('overlapping authored solids warn once', warnings.filter((w) => w.problem === 'overlapping-solids').length === 1,
        JSON.stringify(warnings));
    check('warnings are structured like diagnostics', warnings.every((w) => typeof w.path === 'string' && typeof w.hint === 'string'));
    // ...and none of them reach Observation: build emits nothing observable.
    resetEntityIds();
    const { engine } = buildEngine(data);
    check('construction emits zero observations', engine.observationSystem.getRecent(100).length === 0);
}

// ---- 20. irregular room proof (room-02 pentagon) ------------------------------------------------------------------

function loadRoom2() {
    return JSON.parse(readFileSync(ROOM2_PATH, 'utf8'));
}

{
    resetEntityIds();
    const { world, player, warnings } = buildWorld(loadRoom2());
    check('pentagon builds: 5 derived walls', world.derivedWalls.length === 5
        && world.derivedWalls.map((w) => w.id).join(',') === 'perimeter-0,perimeter-1,perimeter-2,perimeter-3,perimeter-4');
    check('pentagon keeps one authored solid + one object', world.authoredSolids.length === 1
        && world.getEntity('stone-2') && player.id === 'player');
    check('pentagon builds warning-free', warnings.length === 0, JSON.stringify(warnings));
    check('centre contained, outside rejected', world.inBounds({ x: 0, y: 0.85, z: 0 }, 0) === true
        && world.inBounds({ x: -4.5, y: 0.85, z: -2.5 }, 0) === false);
    check('surfaces bound on space and solids', world.space.floorSurface === 'floor-stone'
        && world.authoredSolids[0].surfaceId === 'wall-plaster'
        && world.derivedWalls.every((w) => w.surfaceId === 'wall-plaster'));
}

{
    // Held movement toward the angled south-east boundary: travels,
    // then slides along it, never leaving the footprint.
    resetEntityIds();
    const { world, engine, player } = buildEngine(loadRoom2());
    engine.intentSystem.setIntent(player.id, { type: 'move', direction: { x: 1, z: -0.25 } });
    for (let i = 0; i < 200; i++) {
        engine.intentSystem.setIntent(player.id, { type: 'move', direction: { x: 1, z: -0.25 } });
        engine.update(1 / 60);
    }
    const p = player.transform.position;
    check('pentagon contains the walk', world.inBounds({ x: p.x, y: p.y, z: p.z }, 0.3), `(${p.x.toFixed(2)},${p.z.toFixed(2)})`);
    check('walk made progress then held', Math.hypot(p.x + 2.5, p.z + 0.8) > 1.0, `moved to (${p.x.toFixed(2)},${p.z.toFixed(2)})`);
}

{
    // Click-to-move across the pentagon + interact with the object.
    resetEntityIds();
    const { world, engine, player } = buildEngine(loadRoom2());
    const seen = [];
    engine.observationSystem.subscribe('action', (r) => seen.push(r));
    engine.intentSystem.setIntent(player.id, { type: 'interact', targetId: 'stone-2', interactionId: 'attune' });
    step(engine, 900);
    check('stone-2 attunes via move-to-interact', world.getEntity('stone-2').state === 'LIT');
    check('exactly one action observation', seen.length === 1 && seen[0].type === 'completed');
    const snap = serializeWorld(world, makeStores().entities);
    const rebuilt = buildWorld(JSON.parse(JSON.stringify(snap)));
    check('room-02 round-trips authored truth', rebuilt.world.getEntity('stone-2').state === 'LIT'
        && JSON.stringify(rebuilt.world.space.footprint) === JSON.stringify(world.space.footprint)
        && rebuilt.world.authoredSolids.length === 1
        && rebuilt.world.authoredSolids[0].surfaceId === 'wall-plaster');
}

// ---- 21. orbit is view-only; observation v1 reports transitions, never frames ----------------------
// Camera R&D's earned increment: right-drag orbits the camera relationship
// (view intent), never the actor. Observation V1: movement, reachability,
// and session consequences emit on state ENTRY only — dwelling in a state
// is silent, and diagnostics/presentation never touch the bus.

{
    // -- relationship unit: yaw zero is legacy, orbit swings the offset --
    const cam = new Camera({ smoothing: 0 });
    cam.setViewport(960, 600);
    const t = { x: 1, y: 0.85, z: -2 };
    cam.follow(t);
    check('yaw zero reproduces legacy framing',
        cam.position.x === t.x && cam.position.y === t.y + 7 && cam.position.z === t.z + 8,
        JSON.stringify(cam.position));
    cam.orbit(Math.PI / 2);
    cam.follow(t);
    check('quarter orbit swings the offset around the target',
        Math.abs(cam.position.x - (t.x + 8)) < 1e-9
        && Math.abs(cam.position.z - t.z) < 1e-9
        && cam.position.y === t.y + 7,
        JSON.stringify(cam.position));
    check('follow never resets the selected view', Math.abs(cam.orbitYaw - Math.PI / 2) < 1e-9);
    cam.orbit((3 * Math.PI) / 2);
    cam.follow(t);
    check('full turn returns to the legacy frame',
        Math.abs(cam.position.x - t.x) < 1e-9 && Math.abs(cam.position.z - (t.z + 8)) < 1e-9,
        JSON.stringify(cam.position));
    check('default pitch is the authored elevation',
        Math.abs(cam.orbitPitch - Math.asin(7 / Math.sqrt(113))) < 1e-12, String(cam.orbitPitch));
    cam.orbit(0, 10);
    check('pitch clamps at the top, never flipping', cam.orbitPitch === ORBIT_PITCH_MAX);
    cam.follow(t);
    check('top view keeps a non-degenerate look-at',
        Math.hypot(cam.position.x - t.x, cam.position.z - t.z) > 1.0, JSON.stringify(cam.position));
    cam.orbit(0, -10);
    check('pitch clamps at the bottom, never diving', cam.orbitPitch === ORBIT_PITCH_MIN);
    cam.follow(t);
    check('bottom view stays above the floor', cam.position.y > 1.0, JSON.stringify(cam.position));
    const yawBefore = cam.orbitYaw;
    cam.orbit(NaN, NaN);
    check('non-finite deltas change nothing',
        cam.orbitYaw === yawBefore && cam.orbitPitch === ORBIT_PITCH_MIN);
    // Canonical home: fresh cameras start there; returnHome restores it.
    const fresh = new Camera({ smoothing: 0 });
    check('fresh camera starts at home yaw and pitch',
        fresh.orbitYaw === CAMERA_HOME_YAW && fresh.orbitPitch === fresh.orbitPitchHome);
    cam.orbit(2, 0.5);
    cam.returnHome();
    check('returnHome restores the canonical relationship exactly',
        cam.orbitYaw === CAMERA_HOME_YAW && cam.orbitPitch === cam.orbitPitchHome);
}

{
    // -- orbit input path: drag orbits, never intends, never observes --
    const handlers = new Map();
    const canvasHandlers = new Map();
    const rw = globalThis.window;
    globalThis.window = {
        addEventListener: (t, f) => {
            if (!handlers.has(t)) handlers.set(t, new Set());
            handlers.get(t).add(f);
        },
        removeEventListener: (t, f) => handlers.get(t)?.delete(f),
    };
    const canvas = {
        width: 960, height: 600,
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 600 }),
        addEventListener: (t, f) => {
            if (!canvasHandlers.has(t)) canvasHandlers.set(t, new Set());
            canvasHandlers.get(t).add(f);
        },
        removeEventListener: (t, f) => canvasHandlers.get(t)?.delete(f),
    };
    const keyEvent = (code) => ({ code, repeat: false, preventDefault: () => {} });
    const press = (code) => { for (const fn of [...(handlers.get('keydown') ?? [])]) fn(keyEvent(code)); };
    const release = (code) => { for (const fn of [...(handlers.get('keyup') ?? [])]) fn(keyEvent(code)); };
    const mouseDown = (x, y, button) => {
        const event = { button, clientX: x, clientY: y, preventDefault: () => {} };
        for (const fn of [...(canvasHandlers.get('mousedown') ?? [])]) fn(event);
    };
    const mouseMove = (x, y = 300) => { for (const fn of [...(handlers.get('mousemove') ?? [])]) fn({ clientX: x, clientY: y }); };
    const mouseUp = (button) => { for (const fn of [...(handlers.get('mouseup') ?? [])]) fn({ button }); };

    try {
        const inputModule = await import('../../src/space/geometry/input.js');
        resetEntityIds();
        const { world, engine, player } = buildEngine();
        const seen = [];
        const engineSeen = [];
        engine.observationSystem.subscribe('*', (r) => engineSeen.push(r));
        const cam = new Camera({ smoothing: 0 });
        cam.setViewport(960, 600);
        cam.follow(player.transform.position);
        const input = new inputModule.InputSystem({
            getPlayer: () => player,
            world,
            intentSystem: engine.intentSystem,
            interactionSystem: engine.interactionSystem,
            observation: (r) => seen.push(r),
            camera: cam,
            canvas,
            getCameraTarget: () => player.transform.position,
        });
        input.attach();
        const pose0 = { ...player.transform.position };

        mouseDown(480, 300, 2); // right press over valid floor
        check('right press moves nobody and observes nothing',
            engine.intentSystem.getIntent(player.id) === null
            && seen.length === 0 && input.invalidClickCount === 0 && cam.orbitYaw === 0);
        mouseMove(580); // +100px drag right
        // Grab-the-world: dragging right swings the camera toward -x
        // (negative yaw) so the world follows the cursor right.
        check('drag right orbits the camera toward -x', Math.abs(cam.orbitYaw + 0.5) < 1e-9, String(cam.orbitYaw));
        cam.follow(player.transform.position);
        check('orbited follow reframes around the same target',
            Math.hypot(cam.position.x - player.transform.position.x, cam.position.z - player.transform.position.z) > 1
            && cam.position.y === player.transform.position.y + 7,
            JSON.stringify(cam.position));
        step(engine, 60);
        check('orbit and idle steps move nobody and observe nothing (world)',
            player.transform.position.x === pose0.x && player.transform.position.z === pose0.z
            && engineSeen.length === 0 && seen.length === 0,
            `engine:+${engineSeen.length} input:+${seen.length}`);
        mouseUp(2);
        mouseMove(700);
        check('release retains the selected view; later motion is not a drag', Math.abs(cam.orbitYaw + 0.5) < 1e-9);
        // Middle click returns the camera home: relationship only.
        mouseDown(480, 300, 1);
        check('middle click restores home yaw and pitch, moving nobody',
            cam.orbitYaw === CAMERA_HOME_YAW && cam.orbitPitch === cam.orbitPitchHome
            && engine.intentSystem.getIntent(player.id) === null
            && seen.length === 0 && engineSeen.length === 0 && input.invalidClickCount === 0);
        mouseUp(1);

        // Vertical drag tilts; diagonal combines; limits clamp.
        const pitchHome = cam.orbitPitch;
        mouseDown(480, 300, 2);
        mouseMove(480, 200); // 100px up
        check('drag up tilts the view up (camera lowers), yaw untouched',
            cam.orbitPitch < pitchHome && Math.abs(cam.orbitYaw - CAMERA_HOME_YAW) < 1e-9,
            `yaw=${cam.orbitYaw} pitch=${cam.orbitPitch}`);
        check('tilt moves nobody and observes nothing',
            engine.intentSystem.getIntent(player.id) === null
            && seen.length === 0 && engineSeen.length === 0 && input.invalidClickCount === 0);
        const yawBeforeDiagonal = cam.orbitYaw;
        const pitchBeforeDiagonal = cam.orbitPitch;
        mouseMove(580, 100); // diagonal: right 100px, up 100px
        check('diagonal drag combines yaw and pitch smoothly',
            cam.orbitYaw < yawBeforeDiagonal && cam.orbitPitch < pitchBeforeDiagonal,
            `yaw=${cam.orbitYaw} pitch=${cam.orbitPitch}`);
        mouseUp(2);
        const keptYaw = cam.orbitYaw, keptPitch = cam.orbitPitch;
        mouseMove(100, 50);
        check('release retains the chosen yaw and pitch',
            cam.orbitYaw === keptYaw && cam.orbitPitch === keptPitch);
        // C key returns home from a displaced view, silently.
        press('KeyC');
        check('C restores home yaw and pitch, moving nobody',
            cam.orbitYaw === CAMERA_HOME_YAW && cam.orbitPitch === cam.orbitPitchHome
            && engine.intentSystem.getIntent(player.id) === null
            && seen.length === 0 && engineSeen.length === 0 && input.invalidClickCount === 0);
        release('KeyC');
        // Push hard against both limits: the gesture absorbs it.
        mouseDown(480, 300, 2);
        for (let i = 0; i < 60; i++) mouseMove(480, 300 - i * 100);
        check('sustained upward drag clamps at the bottom', cam.orbitPitch === ORBIT_PITCH_MIN);
        for (let i = 0; i < 120; i++) mouseMove(480, 300 + i * 100);
        check('sustained downward drag clamps at the top', cam.orbitPitch === ORBIT_PITCH_MAX);
        mouseUp(2);
        check('limit pushes move nobody and observe nothing',
            player.transform.position.x === pose0.x && player.transform.position.z === pose0.z
            && engine.intentSystem.getIntent(player.id) === null
            && seen.length === 0 && engineSeen.length === 0 && input.invalidClickCount === 0);

        // Left click still moves from the orbited angle: find a genuinely
        // walkable pixel under the new view, exactly as the click handler
        // requires, then click it for real.
        const rect = { left: 0, top: 0, width: 960, height: 600 };
        let orbitedClick = null;
        for (let px = 60; px < 960 && !orbitedClick; px += 20) {
            for (let py = 120; py < 540 && !orbitedClick; py += 20) {
                const dest = screenToGroundPlane(cam, player.transform.position, rect, px, py);
                const rest = dest && { x: dest.x, y: player.transform.position.y, z: dest.z };
                if (rest && world.isPoseFree(player, rest, 0.35)) orbitedClick = { px, py, rest };
            }
        }
        check('test setup finds walkable ground under the orbited view', orbitedClick !== null);
        if (orbitedClick) {
            mouseDown(orbitedClick.px, orbitedClick.py, 0);
            const intent = engine.intentSystem.getIntent(player.id);
            check('left click still emits moveTo from an orbited angle',
                intent?.type === 'moveTo'
                && Math.abs(intent.position.x - orbitedClick.rest.x) < 1e-9
                && Math.abs(intent.position.z - orbitedClick.rest.z) < 1e-9,
                JSON.stringify(intent?.position));
        }

        // WASD is world-mapped: no camera-relative remapping under orbit.
        press('KeyW');
        input.update();
        const held = engine.intentSystem.getIntent(player.id);
        check('W stays forward (-z) from an orbited angle',
            held?.type === 'move' && held.direction.x === 0 && held.direction.z === -1,
            JSON.stringify(held));
        release('KeyW');
        input.update();

        // Orbit, move the actor elsewhere, Return Camera: the view
        // re-centres around the actor's CURRENT position at home — the
        // actor itself does not travel back anywhere.
        mouseDown(480, 300, 2);
        mouseMove(700, 150);
        mouseUp(2);
        const displaced = cam.orbitYaw !== CAMERA_HOME_YAW || cam.orbitPitch !== cam.orbitPitchHome;
        engine.intentSystem.setIntent(player.id, { type: 'moveTo', position: { x: -1.5, y: 0.85, z: 0.5 } });
        step(engine, 300);
        const settledInput = seen.length, settledEngine = engineSeen.length;
        const where = { ...player.transform.position };
        press('KeyC');
        release('KeyC');
        cam.follow(player.transform.position);
        check('test setup displaces the view and travels first',
            displaced && Math.hypot(where.x - pose0.x, where.z - pose0.z) > 0.5,
            `moved=(${where.x.toFixed(2)},${where.z.toFixed(2)})`);
        check('Return Camera re-centres on the live actor at home',
            cam.orbitYaw === CAMERA_HOME_YAW && cam.orbitPitch === cam.orbitPitchHome
            && cam.position.x === where.x && cam.position.y === where.y + 7 && cam.position.z === where.z + 8,
            JSON.stringify(cam.position));
        check('returning home observes nothing and intends nothing',
            seen.length === settledInput && engineSeen.length === settledEngine
            && engine.intentSystem.getIntent(player.id) === null
            && player.transform.position.x === where.x && player.transform.position.z === where.z);
        input.detach();
    } finally {
        if (rw === undefined) delete globalThis.window;
        else globalThis.window = rw;
    }
}

{
    // -- projection truth: click-to-move lands where the eye says, at any view --
    // The click handler already reads the LIVE camera, so yaw + pitch need
    // no projection change — this block pins that: six views, each click
    // must equal an independent screenToGroundPlane computation exactly,
    // and no view may tally a diagnostic for a walkable pixel.
    const handlers = new Map();
    const canvasHandlers = new Map();
    const rw = globalThis.window;
    globalThis.window = {
        addEventListener: (t, f) => {
            if (!handlers.has(t)) handlers.set(t, new Set());
            handlers.get(t).add(f);
        },
        removeEventListener: (t, f) => handlers.get(t)?.delete(f),
    };
    const canvas = {
        width: 960, height: 600,
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 600 }),
        addEventListener: (t, f) => {
            if (!canvasHandlers.has(t)) canvasHandlers.set(t, new Set());
            canvasHandlers.get(t).add(f);
        },
        removeEventListener: (t, f) => canvasHandlers.get(t)?.delete(f),
    };
    const fireAt = (x, y) => {
        const event = { button: 0, clientX: x, clientY: y, preventDefault: () => {} };
        for (const fn of [...(canvasHandlers.get('mousedown') ?? [])]) fn(event);
    };
    try {
        const inputModule = await import('../../src/space/geometry/input.js');
        resetEntityIds();
        const { world, engine, player } = buildEngine();
        const input = new inputModule.InputSystem({
            getPlayer: () => player,
            world,
            intentSystem: engine.intentSystem,
            interactionSystem: engine.interactionSystem,
            observation: null,
            camera: null, // swapped per view below
            canvas,
            getCameraTarget: () => player.transform.position,
        });
        input.attach();
        const rect = { left: 0, top: 0, width: 960, height: 600 };
        const views = [
            ['default', 0, 0],
            ['yaw right', 1.2, 0],
            ['yaw left', -1.2, 0],
            ['high', 0, 0.6],
            ['low', 0, -0.5],
            ['yaw plus high', 0.9, 0.4],
        ];
        let clicked = 0;
        for (const [label, dYaw, dPitch] of views) {
            const cam = new Camera({ smoothing: 0 });
            cam.setViewport(960, 600);
            cam.orbit(dYaw, dPitch);
            cam.follow(player.transform.position);
            input.camera = cam;
            let spot = null;
            for (let px = 60; px < 960 && !spot; px += 40) {
                for (let py = 120; py < 540 && !spot; py += 40) {
                    const dest = screenToGroundPlane(cam, player.transform.position, rect, px, py);
                    const rest = dest && { x: dest.x, y: player.transform.position.y, z: dest.z };
                    if (rest && world.isPoseFree(player, rest, 0.35)) spot = { px, py };
                }
            }
            check(`projection setup finds walkable ground (${label})`, spot !== null);
            if (!spot) continue;
            fireAt(spot.px, spot.py);
            clicked++;
            const intent = engine.intentSystem.getIntent(player.id);
            const expected = screenToGroundPlane(cam, player.transform.position, rect, spot.px, spot.py);
            check(`click lands where the eye says (${label})`,
                intent?.type === 'moveTo'
                && Math.abs(intent.position.x - expected.x) < 1e-9
                && Math.abs(intent.position.z - expected.z) < 1e-9,
                `${label}: intent=${JSON.stringify(intent?.position)} eye=${JSON.stringify(expected)}`);
        }
        check('every changed view accepts clicks, none tally diagnostics',
            clicked === views.length && input.invalidClickCount === 0,
            `clicked=${clicked} diagnostics=${input.invalidClickCount}`);
        input.detach();
    } finally {
        if (rw === undefined) delete globalThis.window;
        else globalThis.window = rw;
    }
}

{
    // -- movement transitions: arrived, blocked, sliding — each exactly once --
    resetEntityIds();
    const { world, engine, player } = buildEngine();
    const seen = [];
    engine.observationSystem.subscribe('*', (r) => seen.push(r));
    const moves = (type) => seen.filter((r) => r.category === 'movement' && r.type === type);

    // Arrival on open floor.
    engine.intentSystem.setIntent(player.id, { type: 'moveTo', position: { x: -2, y: 0.85, z: 0 } });
    step(engine, 300);
    check('arrival reports exactly once', moves('arrived').length === 1
        && Math.abs(moves('arrived')[0].position.x + 2) < 0.2
        && Math.abs(moves('arrived')[0].position.z) < 0.2,
        JSON.stringify(moves('arrived')));
    const settled = seen.length;
    step(engine, 120);
    check('resting at a destination reports nothing further', seen.length === settled);

    // Stall due east through the wall.
    engine.intentSystem.setIntent(player.id, { type: 'moveTo', position: { x: 20, y: 0.85, z: 0 } });
    step(engine, 600);
    check('wall stall reports blocked exactly once',
        moves('blocked').length === 1 && moves('blocked')[0].reason === 'stalled',
        JSON.stringify(moves('blocked')));
    check('blocked clears the target (never stalls forever)', engine.movementSystem.isMoving(player) === false);
    check('stall holds inside the room', world.inBounds(player.transform.position, 0.3));
    engine.intentSystem.setIntent(player.id, { type: 'moveTo', position: { x: 20, y: 0.85, z: 0 } });
    step(engine, 600);
    check('a new blocked destination re-arms one report', moves('blocked').length === 2);
}

{
    // -- angled approach slides along the north wall: one slide, one block --
    resetEntityIds();
    const { world, engine, player } = buildEngine();
    const seen = [];
    engine.observationSystem.subscribe('*', (r) => seen.push(r));
    const moves = (type) => seen.filter((r) => r.category === 'movement' && r.type === type);
    engine.intentSystem.setIntent(player.id, { type: 'moveTo', position: { x: 4, y: 0.85, z: -20 } });
    // Generous budget: a far target's eastward slide component shrinks as
    // the corner nears, so the final snap takes ~1600 steps to arrive.
    step(engine, 3000);
    const p = player.transform.position;
    check('north-wall approach slides exactly once', moves('sliding').length === 1, JSON.stringify(moves('sliding')));
    check('corner settles into exactly one block', moves('blocked').length === 1, JSON.stringify(moves('blocked')));
    check('slide made eastward progress and stayed contained',
        p.x > -2.2 && p.z < -2.5 && world.inBounds({ x: p.x, y: p.y, z: p.z }, 0.3),
        `(${p.x.toFixed(2)},${p.z.toFixed(2)})`);
}

{
    // -- held steering into a wall: one block across hundreds of steps --
    resetEntityIds();
    const { world, engine, player } = buildEngine();
    const seen = [];
    engine.observationSystem.subscribe('*', (r) => seen.push(r));
    for (let i = 0; i < 400; i++) {
        // Mirror exactly what the Action system does with a held key:
        // re-seek a far target every step, without re-arming transitions.
        engine.movementSystem.steer(player,
            { x: 50, y: 0.85, z: player.transform.position.z }, { arrivalRadius: 0.1 });
        engine.update(1 / 60);
    }
    const blocked = seen.filter((r) => r.category === 'movement' && r.type === 'blocked');
    check('held push into the wall reports blocked exactly once', blocked.length === 1, String(blocked.length));
    check('held push stays contained', world.inBounds(player.transform.position, 0.3));
}

{
    // -- reachability: entered/left reach + the attune consequence, bounded --
    resetEntityIds();
    const { world, engine, player } = buildEngine();
    const seen = [];
    engine.observationSystem.subscribe('*', (r) => seen.push(r));
    const inter = (type) => seen.filter((r) => r.category === 'interaction' && r.type === type);
    step(engine, 30);
    check('out of reach stays silent', inter('reachable').length === 0 && inter('unreachable').length === 0);
    engine.intentSystem.setIntent(player.id, { type: 'moveTo', position: { x: 1.0, y: 0.85, z: 0 } });
    step(engine, 400);
    check('entering reach reports once', inter('reachable').length === 1
        && inter('reachable')[0].targetId === 'stone-1'
        && inter('reachable')[0].interactionId === 'attune',
        JSON.stringify(inter('reachable')));
    step(engine, 120);
    check('dwelling in reach reports nothing further',
        inter('reachable').length === 1 && inter('unreachable').length === 0);
    engine.intentSystem.setIntent(player.id, { type: 'interact', targetId: 'stone-1', interactionId: 'attune' });
    step(engine, 30);
    check('attune still completes with its consequence', world.getEntity('stone-1').state === 'LIT'
        && seen.some((r) => r.category === 'action' && r.type === 'completed'));
    check('spent availability reports unreachable once', inter('unreachable').length === 1
        && inter('unreachable')[0].interactionId === 'attune',
        JSON.stringify(inter('unreachable')));
    engine.intentSystem.setIntent(player.id, { type: 'moveTo', position: { x: -3, y: 0.85, z: 0 } });
    step(engine, 400);
    check('walking away after the spend reports nothing new',
        inter('reachable').length === 1 && inter('unreachable').length === 1);
    check('the whole walk-interact-leave arc stays bounded',
        seen.map((r) => r.type).join(',') === 'reachable,arrived,completed,unreachable,arrived',
        seen.map((r) => `${r.category}:${r.type}`).join(','));
}

{
    // -- repeated identical E: first reports, repeats stay silent until change --
    const rw = globalThis.window;
    const handlers = new Map();
    globalThis.window = {
        addEventListener: (t, f) => {
            if (!handlers.has(t)) handlers.set(t, new Set());
            handlers.get(t).add(f);
        },
        removeEventListener: (t, f) => handlers.get(t)?.delete(f),
    };
    try {
        const inputModule = await import('../../src/space/geometry/input.js');
        resetEntityIds();
        const { engine, player } = buildEngine();
        const seen = [];
        const input = new inputModule.InputSystem({
            getPlayer: () => player,
            world: engine.world,
            intentSystem: engine.intentSystem,
            interactionSystem: engine.interactionSystem,
            observation: (r) => seen.push(r),
        });
        input.attach();
        input._interactNearest();
        input._interactNearest();
        input._interactNearest();
        const empties = () => seen.filter((r) => r.type === 'interact-empty');
        check('three identical empty presses report once', empties().length === 1
            && seen.every((r) => r.type === 'interact-empty'), JSON.stringify(seen));
        // Genuine change (held movement) re-arms exactly one further report.
        for (const fn of [...(handlers.get('keydown') ?? [])]) fn({ code: 'KeyW', repeat: false, preventDefault: () => {} });
        input.update();
        for (const fn of [...(handlers.get('keyup') ?? [])]) fn({ code: 'KeyW', repeat: false, preventDefault: () => {} });
        input.update();
        input._interactNearest();
        check('movement re-arms one further empty report', empties().length === 2);
        input.detach();
    } finally {
        if (rw === undefined) delete globalThis.window;
        else globalThis.window = rw;
    }
}

// ---- 22. input classification: WASD is debug, click-to-move is ordinary ----------------------------
// Pins the Geometry V1 input boundary in the player-facing strings: the
// help line must present click-to-move first and mark WASD/arrows as
// debug/test-only, never as the intended Ethereal interface.

{
    const help = readFileSync(join(ROOT, 'validation', 'geometry', 'fixtures', 'index.html'), 'utf8');
    const line = (help.match(/<div id="hud-help">(.*?)<\/div>/) ?? [])[1] ?? '';
    check('help presents click-to-move as ordinary movement',
        line.includes('click ground — move there'), line);
    check('help marks WASD/arrows as debug/test-only',
        /WASD \/ arrows — debug/i.test(line) || /test only/i.test(line), line);
    check('help never presents WASD as the plain move verb',
        !/(^|· )WASD \/ arrows — move( ·|$)/.test(line), line);
}

// ---- 23. vertical support: geometry at heights, support derived -------------------------------------
// Space contains geometry; geometry may exist vertically; geometry
// determines support. room-03 is the proof world: Space floor at Y=0
// plus mesa-1 (top Y=2, XZ overlapping the floor beneath it).

function loadRoom3() {
    return JSON.parse(readFileSync(join(ROOT, 'src', 'space', 'geometry', 'rooms', 'room-03.json'), 'utf8'));
}

function buildEngine3() {
    resetEntityIds();
    const { world, player } = buildWorld(loadRoom3());
    const engine = new Engine(world);
    registerGameInteractions(engine.interactionSystem);
    return { world, player, engine };
}

{
    // -- authored vertical geometry survives normalization --
    resetEntityIds();
    const { world, player, warnings } = buildWorld(loadRoom3());
    check('mesa room builds: one authored solid, four walls', world.authoredSolids.length === 1
        && world.authoredSolids[0].id === 'mesa-1' && world.derivedWalls.length === 4);
    check('mesa room builds warning-free', warnings.length === 0, JSON.stringify(warnings));
    const frame = World.solidFrame(world.authoredSolids[0]);
    check('mesa top normalizes to Y=2 exactly', frame.center.y + frame.halfExtents.y === 2
        && world.getEntity('stone-top') && player.id === 'player');
    const snap = serializeWorld(world, makeStores().entities);
    check('mesa solid round-trips authored truth', snap.solids.length === 1
        && snap.solids[0].transform.position.y === 1 && snap.solids[0].size.y === 2
        && snap.space.height === 6);
}

{
    // -- support is derived from geometry, never hardcoded to Y=0 --
    const { world } = buildEngine3();
    const onTop = world.resolveSupport(-1, 0, 2.0);
    check('mesa XZ at feet 2.0 resolves to the mesa top', onTop?.topY === 2 && onTop?.sourceId === 'mesa-1', JSON.stringify(onTop));
    const below = world.resolveSupport(-1, 0, 0);
    check('same XZ at feet 0 resolves to the Space floor, not the mesa', below?.topY === 0 && below?.sourceId === 'space', JSON.stringify(below));
    check('open floor resolves to Space', world.resolveSupport(3, -2, 0)?.sourceId === 'space');
    check('void XZ resolves to null', world.resolveSupport(20, 0, 0) === null);
    const stone = world.getEntity('stone-top');
    const stoneFeet = stone.transform.position.y - World.entityHalfHeight(stone);
    check('elevated stone rests on derived mesa support', stoneFeet === 2
        && world.resolveSupport(-1, 0, stoneFeet)?.sourceId === 'mesa-1');
}

{
    // -- lower standing never snaps upward; mesa side blocks at floor --
    const { world, engine, player } = buildEngine3();
    const seen = [];
    engine.observationSystem.subscribe('*', (r) => seen.push(r));
    const moves = (type) => seen.filter((r) => r.category === 'movement' && r.type === type);
    engine.intentSystem.setIntent(player.id, { type: 'moveTo', position: { x: 1.5, y: 0.85, z: 0 } });
    step(engine, 400);
    check('floor walk arrives with Y pinned to the floor', moves('arrived').length === 1
        && player.transform.position.y === 0.85, `y=${player.transform.position.y}`);
    engine.intentSystem.setIntent(player.id, { type: 'moveTo', position: { x: -1, y: 0.85, z: 0 } });
    step(engine, 600);
    const p = player.transform.position;
    check('mesa side blocks: no entry, no climb', p.x > 0.8 && p.y === 0.85
        && moves('blocked').length === 1, `(${p.x.toFixed(2)},${p.y.toFixed(2)})`);
    check('floor support holds beside the mesa', world.resolveSupport(p.x, p.z, 0)?.sourceId === 'space');
}

{
    // -- upper association holds; stepping off is refused, never fallen --
    const { world, engine, player } = buildEngine3();
    const seen = [];
    engine.observationSystem.subscribe('*', (r) => seen.push(r));
    const moves = (type) => seen.filter((r) => r.category === 'movement' && r.type === type);
    // Controlled setup (not gameplay): place the actor on a free spot
    // of the mesa top (clear of stone-top's own volume).
    player.transform.position = { x: -2.0, y: 2.85, z: 1.0 };
    engine.intentSystem.setIntent(player.id, { type: 'moveTo', position: { x: 0, y: 2.85, z: 1.0 } });
    step(engine, 300);
    check('upper walk stays on upper support', moves('arrived').length === 1
        && player.transform.position.y === 2.85
        && world.resolveSupport(0, 0, 2.0)?.sourceId === 'mesa-1',
        `y=${player.transform.position.y}`);
    engine.intentSystem.setIntent(player.id, { type: 'moveTo', position: { x: 3, y: 0.85, z: -2 } });
    step(engine, 600);
    const q = player.transform.position;
    check('stepping off the edge is refused, never fallen', q.y === 2.85 && q.x < 1.5
        && moves('blocked').length >= 1, `(${q.x.toFixed(2)},${q.y.toFixed(2)})`);
}

{
    // -- vertically separated collision does not interfere (synthetic) --
    const rectSpace = { footprint: [[-5, -5], [5, -5], [5, 5], [-5, 5]], height: 6, wallThickness: 0.4, floorSurface: 'floor-stone', wallSurface: 'wall-plaster' };
    const slab = (id, y, h) => ({
        id, kind: 'box', transform: { position: { x: 0, y, z: 0 }, yaw: 0, scale: 1 },
        size: { x: 4, y: h, z: 4 }, surfaceId: 'wall-plaster',
    });
    // High floating slab: walk beneath freely, support stays floor.
    {
        resetEntityIds();
        const world = new World(rectSpace, [slab('slab-high', 2.75, 0.5)]);
        const player = createPlayer({ position: { x: -3, y: 0.85, z: 0 }, yaw: 0, scale: 1 });
        world.spawnEntity(player);
        const engine = new Engine(world);
        const seen = [];
        engine.observationSystem.subscribe('*', (r) => seen.push(r));
        engine.intentSystem.setIntent(player.id, { type: 'moveTo', position: { x: 3, y: 0.85, z: 0 } });
        step(engine, 600);
        check('high slab never interferes: passed under, Y pinned', player.transform.position.x > 2.5
            && player.transform.position.y === 0.85
            && seen.filter((r) => r.category === 'movement' && r.type === 'arrived').length === 1,
            `(${player.transform.position.x.toFixed(2)},${player.transform.position.y.toFixed(2)})`);
    }
    // Head-height slab: the full vertical range still blocks.
    {
        resetEntityIds();
        const world = new World(rectSpace, [slab('slab-low', 1.45, 0.5)]);
        const player = createPlayer({ position: { x: -3, y: 0.85, z: 0 }, yaw: 0, scale: 1 });
        world.spawnEntity(player);
        const engine = new Engine(world);
        const seen = [];
        engine.observationSystem.subscribe('*', (r) => seen.push(r));
        engine.intentSystem.setIntent(player.id, { type: 'moveTo', position: { x: 3, y: 0.85, z: 0 } });
        step(engine, 600);
        check('head-height slab blocks: no pass-through', player.transform.position.x < -2.0
            && seen.filter((r) => r.category === 'movement' && r.type === 'blocked').length === 1,
            `x=${player.transform.position.x.toFixed(2)}`);
    }
}

{
    // -- same-support movement Y stays pinned on V1 rooms --
    resetEntityIds();
    const { engine, player } = buildEngine();
    engine.intentSystem.setIntent(player.id, { type: 'moveTo', position: { x: -2, y: 0.85, z: 0 } });
    step(engine, 300);
    check('room-01 arrival keeps exact floor Y', player.transform.position.y === 0.85
        && engine.movementSystem.isMoving(player) === false);
}

{
    // -- camera never determines support; idle never integrates Y --
    const { world, engine, player } = buildEngine3();
    const cam = new Camera({ smoothing: 0 });
    cam.setViewport(960, 600);
    const before = JSON.stringify([world.resolveSupport(3, -2, 0), world.resolveSupport(-1, 0, 2.0)]);
    cam.follow(player.transform.position);
    cam.orbit(1.2, -0.5);
    cam.follow(player.transform.position);
    cam.returnHome();
    cam.follow(player.transform.position);
    const after = JSON.stringify([world.resolveSupport(3, -2, 0), world.resolveSupport(-1, 0, 2.0)]);
    check('orbit and Home leave support resolution identical', before === after);
    const y0 = player.transform.position.y, s0 = world.getEntity('stone-top').transform.position.y;
    step(engine, 120);
    check('no gravity: idle steps integrate nothing vertically', player.transform.position.y === y0
        && world.getEntity('stone-top').transform.position.y === s0);
    const inter = [];
    engine.observationSystem.subscribe('interaction', (r) => inter.push(r));
    step(engine, 60);
    check('cross-level proximity reports no reachability', inter.length === 0);
}

{
    // -- save/load and restart reproduce vertical state deterministically --
    resetEntityIds();
    const first = buildWorld(loadRoom3());
    first.world.getEntity('stone-top').state = 'LIT';
    const engine = new Engine(first.world);
    registerGameInteractions(engine.interactionSystem);
    engine.intentSystem.setIntent(first.player.id, { type: 'moveTo', position: { x: 1.5, y: 0.85, z: 0 } });
    step(engine, 400);
    const snap = serializeWorld(first.world, makeStores().entities);
    const second = buildWorld(JSON.parse(JSON.stringify(snap)));
    const same = (w) => JSON.stringify([
        w.getEntity('player').transform.position, w.getEntity('stone-top').transform.position,
        w.getEntity('stone-top').state,
        w.resolveSupport(w.getEntity('player').transform.position.x, w.getEntity('player').transform.position.z, w.getEntity('player').transform.position.y - 0.85),
        w.resolveSupport(-1, 0, 2.0),
    ]);
    check('save/load reproduces vertical state and support', same(first.world) === same(second.world), same(second.world));
    resetEntityIds();
    const restart = buildWorld(loadRoom3());
    check('restart re-establishes authored placement and support',
        restart.player.transform.position.y === 0.85
        && restart.world.getEntity('stone-top').transform.position.y === 2.9
        && restart.world.resolveSupport(-1, 0, 2.0)?.sourceId === 'mesa-1');
}

{
    // -- loader rejects floating placement fail-closed --
    const data = loadRoom3();
    data.entities[0].transform.position.y = 5.0;
    try {
        buildWorld(data);
        check('floating stone is rejected', false, 'loaded without throwing');
    } catch (err) {
        const text = err instanceof MapLoadError ? issueText(err.issues) : String(err?.message ?? err);
        check('floating stone is rejected', err instanceof MapLoadError && text.includes('unsupported-placement'), text);
    }
    check('no semantic floor/storey ids in the vertical map',
        !/"(level|storey|floorNumber|heightZone|heightLevel)"\s*:/.test(JSON.stringify(loadRoom3())));
}

{
    // -- clicks identify genuine surfaces; resolution decides reachability --
    // A mesa-top click from below earns a boundary-fallback intent
    // (genuine surface, no continuous route): the actor arrives at the
    // base, never mounting; upper-level clicks move exactly.
    const handlers = new Map();
    const canvasHandlers = new Map();
    const rw = globalThis.window;
    globalThis.window = {
        addEventListener: (t, f) => {
            if (!handlers.has(t)) handlers.set(t, new Set());
            handlers.get(t).add(f);
        },
        removeEventListener: (t, f) => handlers.get(t)?.delete(f),
    };
    const canvas = {
        width: 960, height: 600,
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 600 }),
        addEventListener: (t, f) => {
            if (!canvasHandlers.has(t)) canvasHandlers.set(t, new Set());
            canvasHandlers.get(t).add(f);
        },
        removeEventListener: (t, f) => canvasHandlers.get(t)?.delete(f),
    };
    const fireAt = (x, y, button = 0) => {
        const event = { button, clientX: x, clientY: y, preventDefault: () => {} };
        for (const fn of [...(canvasHandlers.get('mousedown') ?? [])]) fn(event);
    };
    try {
        const inputModule = await import('../../src/space/geometry/input.js');
        resetEntityIds();
        const { world, engine, player } = buildEngine3();
        const seen = [];
        const cam = new Camera({ smoothing: 0 });
        cam.setViewport(960, 600);
        cam.follow(player.transform.position);
        const input = new inputModule.InputSystem({
            getPlayer: () => player,
            world,
            intentSystem: engine.intentSystem,
            interactionSystem: engine.interactionSystem,
            observation: (r) => seen.push(r),
            camera: cam,
            canvas,
            getCameraTarget: () => player.transform.position,
        });
        input.attach();
        const rect = { left: 0, top: 0, width: 960, height: 600 };
        // Find a pixel whose ray pierces the mesa top.
        let mesaPixel = null;
        for (let px = 0; px < 960 && !mesaPixel; px += 20) {
            for (let py = 0; py < 600 && !mesaPixel; py += 20) {
                const ray = screenRay(cam, player.transform.position, rect, px, py);
                if (!ray || ray.direction.y >= -1e-9) continue;
                const hit = rayHitTop(ray.origin, ray.direction, world.authoredSolids);
                if (hit?.solidId === 'mesa-1') mesaPixel = { px, py };
            }
        }
        check('test setup finds a mesa-top pixel from the floor view', mesaPixel !== null, JSON.stringify(mesaPixel));
        if (mesaPixel) {
            // The ray identifies a genuine surface, so the click earns an
            // intent — but to the reachable boundary, not the mesa top:
            // with no continuous route up, resolution stops the approach
            // at the base, and movement arrives there, never mounting.
            fireAt(mesaPixel.px, mesaPixel.py, 0);
            const req = input.lastWorldHit, res = input.lastResolvedDestination;
            // RE-RECORDED under "click freely" (2026-11-04, ruling R7): was
            // "resolves to a boundary fallback on the approach" (res on the
            // actor->hit line). An unclimbable top now resolves to the
            // nearest clear floor spot beside the solid.
            const beside = input.lastBesideRaisedTop;
            check('mesa-top click resolves to the nearest clear spot beside the mesa',
                engine.intentSystem.getIntent(player.id)?.type === 'moveTo' && req !== null && res !== null
                && (res.x !== req.position.x || res.z !== req.position.z)
                && beside !== null && beside.beside.x === res.x && beside.beside.z === res.z
                && world.resolveSupport(res.x, res.z, 0)?.sourceId === 'space'
                && world.isPoseFree(player, { x: res.x, y: 0.85, z: res.z })
                && input.invalidClickCount === 0,
                `req=${JSON.stringify(req?.position)} res=${JSON.stringify(res)}`);
            check('mesa-top click tallies no diagnostic', input.invalidClickCount === 0);
            const engineSeen = [];
            engine.observationSystem.subscribe('*', (r) => engineSeen.push(r));
            let maxY = player.transform.position.y;
            for (let i = 0; i < 600; i++) {
                input.update(); engine.update(1 / 60);
                maxY = Math.max(maxY, player.transform.position.y);
            }
            const settled = player.transform.position;
            const settledSup = world.resolveSupport(settled.x, settled.z, settled.y - 0.85);
            check('unreachable height is approached, never mounted',
                engine.movementSystem.isMoving(player) === false && maxY < 1.0
                && engineSeen.some((r) => r.category === 'movement' && r.type === 'arrived')
                && settledSup?.sourceId === 'space'
                && Math.abs(settled.y - 0.85 - settledSup.topY) < 1e-6,
                `(${settled.x.toFixed(2)},${settled.y.toFixed(2)}) maxY=${maxY.toFixed(2)}`);
        }
        // Same support, upper level: clicks on the mesa top move.
        player.transform.position = { x: -2.0, y: 2.85, z: 1.0 };
        cam.follow(player.transform.position);
        let upperPixel = null;
        for (let px = 0; px < 960 && !upperPixel; px += 20) {
            for (let py = 0; py < 600 && !upperPixel; py += 20) {
                const ray = screenRay(cam, player.transform.position, rect, px, py);
                if (!ray || ray.direction.y >= -1e-9) continue;
                const hit = rayHitTop(ray.origin, ray.direction, world.authoredSolids);
                if (hit?.solidId === 'mesa-1') upperPixel = { px, py };
            }
        }
        check('test setup finds a mesa-top pixel from the upper view', upperPixel !== null);
        if (upperPixel) {
            const before = input.invalidClickCount;
            fireAt(upperPixel.px, upperPixel.py, 0);
            const intent = engine.intentSystem.getIntent(player.id);
            check('mesa-top click from the mesa moves', intent?.type === 'moveTo'
                && input.invalidClickCount === before, JSON.stringify(intent));
        }
        input.detach();
    } finally {
        if (rw === undefined) delete globalThis.window;
        else globalThis.window = rw;
    }
}

// ---- 24. vertical transition: continuous geometry connects heights ----------------------------------
// A wedge is an ordinary yawed bbox with a planar top — positions and
// extents, never stair semantics. room-04 proves the chain Space →
// Geometry → Support → Continuous Support → Movement: floor, ramp-1
// (top 0→2), mesa-4 (top 2), flush at x=2.

function loadRoom4() {
    return JSON.parse(readFileSync(join(ROOT, 'src', 'space', 'geometry', 'rooms', 'room-04.json'), 'utf8'));
}

function buildEngine4(mapData = null) {
    resetEntityIds();
    const { world, player } = buildWorld(mapData ?? loadRoom4());
    const engine = new Engine(world);
    registerGameInteractions(engine.interactionSystem);
    return { world, player, engine };
}

// DOM stubs for click-path tests: mousedown exists on the canvas only,
// exactly like the browser (UI clicks never reach _onMouseDown).
function makeClickStubs() {
    const handlers = new Map();
    const canvasHandlers = new Map();
    const rw = globalThis.window;
    globalThis.window = {
        addEventListener: (t, f) => {
            if (!handlers.has(t)) handlers.set(t, new Set());
            handlers.get(t).add(f);
        },
        removeEventListener: (t, f) => handlers.get(t)?.delete(f),
    };
    const canvas = {
        width: 960, height: 600,
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 600 }),
        addEventListener: (t, f) => {
            if (!canvasHandlers.has(t)) canvasHandlers.set(t, new Set());
            canvasHandlers.get(t).add(f);
        },
        removeEventListener: (t, f) => canvasHandlers.get(t)?.delete(f),
    };
    const restore = () => {
        if (rw === undefined) delete globalThis.window;
        else globalThis.window = rw;
    };
    const fireAt = (x, y, button = 0) => {
        const event = { button, clientX: x, clientY: y, preventDefault: () => {} };
        for (const fn of [...(canvasHandlers.get('mousedown') ?? [])]) fn(event);
    };
    return { handlers, canvasHandlers, canvas, fireAt, restore };
}

// First canvas pixel (coarse grid) whose canonical hit has the wanted
// source and passes `extra`, with the ray that produced it.
function scanHit(cam, target, world, resolveWorldHit, source, extra = null, stepPx = 20) {
    const rect = { left: 0, top: 0, width: 960, height: 600 };
    for (let px = 0; px < 960; px += stepPx) {
        for (let py = 0; py < 600; py += stepPx) {
            const ray = screenRay(cam, target, rect, px, py);
            if (!ray) continue;
            const hit = resolveWorldHit(ray, world);
            if (hit?.source === source && (!extra || extra(hit))) return { px, py, ray, hit };
        }
    }
    return null;
}

// Deterministic moving click pattern across the visible room-04 world:
// two floor spots, three wedge heights, a free mesa spot, and one
// stone-covered (pose-blocked) mesa spot. Resolved once from the
// canonical camera home, so every rate run clicks identical pixels.
function findClickWaypoints(cam, target, world, resolveWorldHit) {
    const at = (x0, x1, z0, z1) => (h) =>
        h.position.x >= x0 && h.position.x <= x1 && h.position.z >= z0 && h.position.z <= z1;
    const yIn = (y0, y1) => (h) => h.position.y >= y0 && h.position.y <= y1;
    const both = (f, g) => (h) => f(h) && g(h);
    const near = (x, z, r) => (h) => Math.abs(h.position.x - x) < r && Math.abs(h.position.z - z) < r;
    const defs = {
        floorA: ['space', at(-5, -3, 1.5, 3)],
        floorB: ['space', at(2.3, 3.0, 2.6, 3.2)],
        wedgeLow: ['ramp-1', yIn(0.2, 0.6)],
        wedgeMid: ['ramp-1', yIn(0.8, 1.2)],
        wedgeHigh: ['ramp-1', yIn(1.4, 1.8)],
        mesa: ['mesa-4', both(at(2.2, 3.0, -0.6, 0.6), (h) => h.position.y === 2)],
        mesaBlocked: ['mesa-4', near(3.5, 0, 0.15)],
    };
    const out = {};
    for (const [name, [source, extra]] of Object.entries(defs)) {
        out[name] = scanHit(cam, target, world, resolveWorldHit, source, extra, 10);
    }
    return out;
}

{
    // -- inclined geometry is ordinary authored data, validated strictly --
    resetEntityIds();
    const { world, warnings } = buildWorld(loadRoom4());
    const kinds = world.authoredSolids.map((s) => `${s.id}:${s.kind}`).join(',');
    check('ramp room builds: box mesa plus wedge ramp', kinds === 'mesa-4:box,ramp-1:wedge', kinds);
    check('flush ramp/mesa contact warns exactly once (union documented)',
        warnings.length === 1 && warnings[0].problem === 'overlapping-solids'
        && warnings[0].actual.includes('ramp-1') && warnings[0].actual.includes('mesa-4'),
        JSON.stringify(warnings));
    const ramp = world.authoredSolids.find((s) => s.id === 'ramp-1');
    check('wedge slope survives normalization', ramp.slope.axis === 'x'
        && ramp.slope.lowTop === 0 && ramp.slope.highTop === 2);
    check('wedge top derives geometrically along the slope',
        solidTopAt(ramp, -4, 0) === 0 && solidTopAt(ramp, -1, 0) === 1
        && solidTopAt(ramp, 2, 0) === 2 && solidTopAt(ramp, -1, 1.5) === 1,
        `(-4)->${solidTopAt(ramp, -4, 0)} (-1)->${solidTopAt(ramp, -1, 0)} (2)->${solidTopAt(ramp, 2, 0)}`);
    check('wedge top is null outside its extent', solidTopAt(ramp, -5, 0) === null
        && solidTopAt(ramp, -1, 3) === null);
    const tops = [];
    for (let x = -4; x <= 2.001; x += 0.5) tops.push(world.resolveSupport(x, 0, 10)?.topY);
    check('support varies continuously across the incline, never quantized',
        tops.length === 13 && tops.every((t, i) => Math.abs(t - i / 6) < 1e-9)
        && tops.every((t, i, a) => i === 0 || t > a[i - 1]),
        JSON.stringify(tops));
    const snap = serializeWorld(world, makeStores().entities);
    const wedgeSnap = snap.solids.find((s) => s.id === 'ramp-1');
    check('wedge slope round-trips authored truth', wedgeSnap?.slope?.axis === 'x'
        && wedgeSnap?.slope?.lowTop === 0 && wedgeSnap?.slope?.highTop === 2);
    check('no stair semantics in the transition map',
        !/"(stairs|floorFrom|floorTo|levelChange|ramp-transition|level|storey)"\s*:/.test(JSON.stringify(loadRoom4())));
}

{
    // -- lower → incline → upper: Y follows geometry, never snaps --
    const { world, engine, player } = buildEngine4();
    const seen = [];
    engine.observationSystem.subscribe('*', (r) => seen.push(r));
    engine.intentSystem.setIntent(player.id, { type: 'moveTo', position: { x: 2.6, y: 0.85, z: 0 } });
    const trace = [];
    for (let i = 0; i < 600; i++) {
        engine.update(1 / 60);
        const p = player.transform.position;
        trace.push({ x: p.x, y: p.y, src: world.resolveSupport(p.x, p.z, p.y - 0.85)?.sourceId });
        if (!engine.movementSystem.isMoving(player)) break;
    }
    const moves = (type) => seen.filter((r) => r.category === 'movement' && r.type === type);
    check('ramp walk arrives on the elevated support', moves('arrived').length === 1
        && player.transform.position.y === 2.85, `y=${player.transform.position.y}`);
    const dys = trace.slice(1).map((s, i) => s.y - trace[i].y);
    check('no endpoint teleport: every step rises within one stride',
        dys.every((d) => d >= -1e-9 && d <= 0.06 + 1e-9)
        && trace.filter((s, i) => i > 0 && Math.abs(s.x - trace[i - 1].x) > 1e-9).length > 30,
        `maxD=${Math.max(...dys).toFixed(4)}`);
    const srcs = trace.map((s) => s.src);
    check('support transitions continuously space → ramp → mesa',
        srcs[0] === 'space' && srcs.indexOf('ramp-1') > 0
        && srcs.indexOf('mesa-4') > srcs.indexOf('ramp-1')
        && srcs[srcs.length - 1] === 'mesa-4',
        [...new Set(srcs)].join(','));
}

{
    // -- upper → incline → lower, then the same run replays identically --
    const runDown = () => {
        const { engine, player } = buildEngine4();
        engine.intentSystem.setIntent(player.id, { type: 'moveTo', position: { x: 2.6, y: 0.85, z: 0 } });
        step(engine, 600);
        engine.intentSystem.setIntent(player.id, { type: 'moveTo', position: { x: -5, y: 0.85, z: 0 } });
        const trace = [];
        for (let i = 0; i < 600; i++) {
            engine.update(1 / 60);
            const p = player.transform.position;
            trace.push([p.x, p.y, p.z]);
            if (!engine.movementSystem.isMoving(player)) break;
        }
        return { trace, finalY: player.transform.position.y };
    };
    const first = runDown();
    check('mesa walk returns down the ramp to the floor', first.finalY === 0.85
        && first.trace.length > 30, `y=${first.finalY} steps=${first.trace.length}`);
    const downDys = first.trace.slice(1).map((s, i) => s[1] - first.trace[i][1]);
    check('descent never falls: every step lowers within one stride',
        downDys.every((d) => d <= 1e-9 && d >= -0.06 - 1e-9),
        `minD=${Math.min(...downDys).toFixed(4)}`);
    const second = runDown();
    check('same movement sequence replays byte-identically',
        JSON.stringify(first.trace) === JSON.stringify(second.trace));
}

{
    // -- side approach never mounts; disconnected mesa stays refused --
    {
        const { engine, player } = buildEngine4();
        const seen = [];
        engine.observationSystem.subscribe('*', (r) => seen.push(r));
        const moves = (type) => seen.filter((r) => r.category === 'movement' && r.type === type);
        engine.intentSystem.setIntent(player.id, { type: 'moveTo', position: { x: -5, y: 0.85, z: 3.2 } });
        step(engine, 400);
        engine.intentSystem.setIntent(player.id, { type: 'moveTo', position: { x: -1, y: 0.85, z: 3.2 } });
        step(engine, 400);
        engine.intentSystem.setIntent(player.id, { type: 'moveTo', position: { x: -1, y: 0.85, z: 1.0 } });
        step(engine, 400);
        const p = player.transform.position;
        check('ramp side approach stalls outside, never mounts', moves('blocked').length >= 1
            && p.y === 0.85 && p.z > 2.0, `(${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)})`);
    }
    {
        const rooms = loadRoom4();
        rooms.solids = rooms.solids.filter((s) => s.id !== 'ramp-1');
        const { engine, player } = buildEngine4(rooms);
        const seen = [];
        engine.observationSystem.subscribe('*', (r) => seen.push(r));
        engine.intentSystem.setIntent(player.id, { type: 'moveTo', position: { x: 3.5, y: 0.85, z: 0 } });
        step(engine, 600);
        check('ramp removed: same mesa destination stays refused', player.transform.position.y === 0.85
            && player.transform.position.x > 1.5
            && seen.filter((r) => r.category === 'movement' && r.type === 'blocked').length >= 1,
            `x=${player.transform.position.x.toFixed(2)}`);
    }
}

{
    // -- ordinary interaction completes across the transition --
    const { world, engine, player } = buildEngine4();
    const seen = [];
    engine.observationSystem.subscribe('action', (r) => seen.push(r));
    engine.intentSystem.setIntent(player.id, { type: 'interact', targetId: 'stone-4', interactionId: 'attune' });
    step(engine, 900);
    check('stone-4 attunes after the ramp walk', world.getEntity('stone-4').state === 'LIT'
        && seen.length === 1 && seen[0].type === 'completed');
    const feet = player.transform.position.y - 0.85;
    const under = world.resolveSupport(player.transform.position.x, player.transform.position.z, feet);
    check('attuned actor stands grounded on the transition geometry',
        under !== null && Math.abs(feet - under.topY) < 1e-6
        && (under.sourceId === 'ramp-1' || under.sourceId === 'mesa-4') && player.transform.position.x > 0.5,
        `y=${player.transform.position.y} on=${under?.sourceId}@${under?.topY}`);
}

{
    // -- flat corridor in the ramp room walks exactly level --
    const { engine, player } = buildEngine4();
    engine.intentSystem.setIntent(player.id, { type: 'moveTo', position: { x: -5, y: 0.85, z: 3 } });
    step(engine, 300);
    engine.intentSystem.setIntent(player.id, { type: 'moveTo', position: { x: 5, y: 0.85, z: 3 } });
    step(engine, 600);
    check('flat corridor keeps exact floor Y', player.transform.position.y === 0.85
        && player.transform.position.x > 4.5 && engine.movementSystem.isMoving(player) === false,
        `(${player.transform.position.x.toFixed(2)},${player.transform.position.y})`);
}

{
    // -- save/load mid-ramp, restart, idle: canonical state preserved --
    const { engine, player } = buildEngine4();
    engine.intentSystem.setIntent(player.id, { type: 'moveTo', position: { x: 2.6, y: 0.85, z: 0 } });
    step(engine, 80);
    const midY = player.transform.position.y;
    check('test setup stops mid-ramp', midY > 0.9 && midY < 2.0, `y=${midY}`);
    const snap = serializeWorld(engine.world, makeStores().entities);
    const rebuilt = buildWorld(JSON.parse(JSON.stringify(snap)));
    const same = (w) => JSON.stringify([
        w.getEntity('player').transform.position,
        w.resolveSupport(w.getEntity('player').transform.position.x, w.getEntity('player').transform.position.z, w.getEntity('player').transform.position.y - 0.85),
    ]);
    check('save/load preserves mid-ramp placement and support', same(engine.world) === same(rebuilt.world));
    const engine2 = new Engine(rebuilt.world);
    registerGameInteractions(engine2.interactionSystem);
    engine2.intentSystem.setIntent('player', { type: 'moveTo', position: { x: 2.6, y: 0.85, z: 0 } });
    step(engine2, 600);
    check('loaded walk resumes to the mesa top', rebuilt.world.getEntity('player').transform.position.y === 2.85);
    resetEntityIds();
    const restart = buildWorld(loadRoom4());
    check('restart re-derives ramp support', restart.world.resolveSupport(-1, 0, 1.0)?.sourceId === 'ramp-1'
        && restart.player.transform.position.y === 0.85);
    engine.movementSystem.stop(player);
    const heldY = player.transform.position.y;
    step(engine, 60);
    check('no gravity on the incline: idle integrates nothing', player.transform.position.y === heldY);
}

{
    // -- ray hits wedge tops; camera never touches support --
    const { world, engine } = buildEngine4();
    const down = { origin: { x: -1, y: 10, z: 0 }, direction: { x: 0, y: -1, z: 0 } };
    const hit = rayHitTop(down.origin, down.direction, world.authoredSolids);
    check('downward ray meets the ramp plane exactly', hit?.solidId === 'ramp-1'
        && Math.abs(hit.topY - 1.0) < 1e-9 && Math.abs(hit.x + 1) < 1e-9 && Math.abs(hit.z) < 1e-9,
        JSON.stringify(hit));
    check('upward ray meets no top', rayHitTop(down.origin, { x: 0, y: 1, z: 0 }, world.authoredSolids) === null);
    check('ray over bare floor meets no authored top',
        rayHitTop({ x: 0, y: 10, z: 3.5 }, { x: 0, y: -1, z: 0 }, world.authoredSolids) === null);
    const mesaHit = rayHitTop({ x: 3.5, y: 10, z: 0 }, { x: 0, y: -1, z: 0 }, world.authoredSolids);
    check('ray over the mesa meets its flat top', mesaHit?.solidId === 'mesa-4' && mesaHit?.topY === 2);
    const cam = new Camera({ smoothing: 0 });
    cam.setViewport(960, 600);
    const probe = () => JSON.stringify([world.resolveSupport(-5, 0, 0), world.resolveSupport(-1, 0, 1.0), world.resolveSupport(3.5, 0, 2.0)]);
    const engineSeen = [];
    engine.observationSystem.subscribe('*', (r) => engineSeen.push(r));
    const before = probe();
    cam.follow({ x: -5, y: 0.85, z: 0 });
    cam.orbit(1.1, 0.5);
    cam.follow({ x: -5, y: 0.85, z: 0 });
    cam.returnHome();
    const after = probe();
    step(engine, 60);
    check('orbit and Home leave ramp support identical, emitting nothing', before === after && engineSeen.length === 0);
}

// ---- 25. click response: one hit fans out to movement and pulse ---------------------------------------------------
// POINTER -> canonical world hit -> Movement + Click Response. The pulse
// consumes the SAME hit object the click resolved (never a re-raycast),
// sits exactly on floor/wedge/mesa geometry, dies in ~200ms of sim dt,
// and touches no canonical state: no observations, no serialization.

{
    // -- pulse store: exact, dt-driven, bounded, geometry-free --
    const pulseModule = await import('../../src/space/geometry/clickResponse.js');
    const { ClickPulseList, CLICK_PULSE_LIFETIME, CLICK_PULSE_MAX, pulseRadius, pulseGlow } = pulseModule;
    const lone = new ClickPulseList();
    lone.add({ position: { x: 999, y: 999, z: 999 }, source: 'nowhere' });
    check('pulse shows the given hit exactly, consulting no geometry',
        lone.live().length === 1
        && JSON.stringify(lone.live()[0].hit.position) === JSON.stringify({ x: 999, y: 999, z: 999 }),
        JSON.stringify(lone.live()[0]?.hit));
    check('pulse starts sharp and decays inside 150-250ms, no clocks',
        pulseRadius(0) === 0.15 && pulseGlow(0) === 1
        && Math.abs(pulseRadius(CLICK_PULSE_LIFETIME) - 0.45) < 1e-12 && pulseGlow(CLICK_PULSE_LIFETIME) === 0
        && CLICK_PULSE_LIFETIME >= 0.15 && CLICK_PULSE_LIFETIME <= 0.25,
        `T=${CLICK_PULSE_LIFETIME}`);
    const aged = new ClickPulseList();
    aged.add({ position: { x: 0, y: 0, z: 0 }, source: 'space' });
    aged.update(0.1);
    check('pulse survives mid-life dt', aged.live().length === 1 && Math.abs(aged.live()[0].age - 0.1) < 1e-12);
    aged.update(0.11);
    check('pulse expires past its lifetime', aged.live().length === 0);
    const flood = new ClickPulseList();
    const made = [];
    for (let i = 0; i < CLICK_PULSE_MAX + 4; i++) made.push(flood.add({ position: { x: i, y: 0, z: 0 }, source: 'space' }));
    check('rapid clicks stay bounded, oldest evicted first',
        flood.live().length === CLICK_PULSE_MAX && flood.live()[0].hit === made[4].hit
        && flood.live()[CLICK_PULSE_MAX - 1].hit === made[made.length - 1].hit,
        `live=${flood.live().length}`);
    const junk = new ClickPulseList();
    check('hits without a numeric position add nothing',
        junk.add(null) === null && junk.add({}) === null && junk.add({ position: { x: 1 } }) === null
        && junk.live().length === 0);
    const pulseSource = readFileSync(join(ROOT, 'src', 'space', 'geometry', 'clickResponse.js'), 'utf8');
    check('response module performs no raycast by construction',
        !/(rayHitTop|screenRay|rayVs|resolveSupport|solidTopAt|from\s+['"])/.test(pulseSource));
}

{
    // -- floor click: one event, one hit, movement and pulse share it --
    const stubs = makeClickStubs();
    try {
        const inputModule = await import('../../src/space/geometry/input.js');
        const pulseModule = await import('../../src/space/geometry/clickResponse.js');
        const { world, engine, player } = buildEngine4();
        const pulses = new pulseModule.ClickPulseList();
        const cam = new Camera({ smoothing: 0 });
        cam.setViewport(960, 600);
        cam.follow(player.transform.position);
        const input = new inputModule.InputSystem({
            getPlayer: () => player,
            world,
            intentSystem: engine.intentSystem,
            interactionSystem: engine.interactionSystem,
            observation: () => {},
            onWorldHit: (hit) => pulses.add(hit),
            camera: cam,
            canvas: stubs.canvas,
            getCameraTarget: () => player.transform.position,
        });
        input.attach();
        // A floor pixel whose rest pose is walkable, so the click earns
        // an intent with zero diagnostics (same margin the input uses).
        const found = scanHit(cam, player.transform.position, world, inputModule.resolveWorldHit, 'space',
            (h) => world.isPoseFree(player,
                { x: h.position.x, y: h.position.y + World.entityHalfHeight(player), z: h.position.z }, 0.35));
        check('test setup finds a floor pixel in the ramp room', found !== null, JSON.stringify(found?.hit));
        if (found) {
            stubs.fireAt(found.px, found.py);
            check('one click yields one canonical hit and one pulse',
                input.lastWorldHit !== null && pulses.live().length === 1 && input.invalidClickCount === 0,
                `pulses=${pulses.live().length} diagnostics=${input.invalidClickCount}`);
            check('movement and response consume the same hit object',
                pulses.live()[0].hit === input.lastWorldHit);
            const rect = { left: 0, top: 0, width: 960, height: 600 };
            const direct = inputModule.resolveWorldHit(
                screenRay(cam, player.transform.position, rect, found.px, found.py), world);
            check('floor pulse matches the canonical hit exactly',
                JSON.stringify(pulses.live()[0].hit.position) === JSON.stringify(direct.position)
                && direct.position.y === 0 && direct.source === 'space',
                JSON.stringify(pulses.live()[0].hit));
            const intent = engine.intentSystem.getIntent(player.id);
            check('movement receives that same hit as its destination',
                intent?.type === 'moveTo'
                && intent.position.x === input.lastWorldHit.position.x
                && intent.position.z === input.lastWorldHit.position.z,
                JSON.stringify(intent));
        }
        input.detach();
    } finally {
        stubs.restore();
    }
}

{
    // -- wedge click: the pulse rides the incline, never Y=0 --
    const stubs = makeClickStubs();
    try {
        const inputModule = await import('../../src/space/geometry/input.js');
        const pulseModule = await import('../../src/space/geometry/clickResponse.js');
        const { world, engine, player } = buildEngine4();
        const pulses = new pulseModule.ClickPulseList();
        const cam = new Camera({ smoothing: 0 });
        cam.setViewport(960, 600);
        cam.follow(player.transform.position);
        const input = new inputModule.InputSystem({
            getPlayer: () => player,
            world,
            intentSystem: engine.intentSystem,
            interactionSystem: engine.interactionSystem,
            observation: () => {},
            onWorldHit: (hit) => pulses.add(hit),
            camera: cam,
            canvas: stubs.canvas,
            getCameraTarget: () => player.transform.position,
        });
        input.attach();
        const ramp = world.authoredSolids.find((s) => s.id === 'ramp-1');
        const found = scanHit(cam, player.transform.position, world, inputModule.resolveWorldHit, 'ramp-1');
        check('test setup finds a wedge pixel from the floor view', found !== null, JSON.stringify(found?.hit));
        if (found) {
            stubs.fireAt(found.px, found.py);
            const at = pulses.live()[0]?.hit.position;
            check('wedge pulse rides the incline, never pinned to Y=0',
                pulses.live().length === 1 && at.y > 0 && at.y < 2
                && pulses.live()[0].hit.source === 'ramp-1',
                JSON.stringify(at));
            check('wedge pulse sits exactly on the authored plane',
                Math.abs(at.y - solidTopAt(ramp, at.x, at.z)) < 1e-9,
                `y=${at.y} plane=${solidTopAt(ramp, at.x, at.z)}`);
            check('wedge hit is shared by reference, not re-resolved',
                pulses.live()[0].hit === input.lastWorldHit);
        }
        input.detach();
    } finally {
        stubs.restore();
    }
}

{
    // -- mesa click: elevated acknowledgement; orbit never moves it --
    const stubs = makeClickStubs();
    try {
        const inputModule = await import('../../src/space/geometry/input.js');
        const pulseModule = await import('../../src/space/geometry/clickResponse.js');
        const { world, engine, player } = buildEngine4();
        const pulses = new pulseModule.ClickPulseList();
        const cam = new Camera({ smoothing: 0 });
        cam.setViewport(960, 600);
        cam.follow(player.transform.position);
        const input = new inputModule.InputSystem({
            getPlayer: () => player,
            world,
            intentSystem: engine.intentSystem,
            interactionSystem: engine.interactionSystem,
            observation: () => {},
            onWorldHit: (hit) => pulses.add(hit),
            camera: cam,
            canvas: stubs.canvas,
            getCameraTarget: () => player.transform.position,
        });
        input.attach();
        const found = scanHit(cam, player.transform.position, world, inputModule.resolveWorldHit, 'mesa-4');
        check('test setup finds a mesa pixel from the floor view', found !== null, JSON.stringify(found?.hit));
        if (found) {
            stubs.fireAt(found.px, found.py);
            const at = pulses.live()[0]?.hit.position;
            check('mesa pulse appears at the elevated surface',
                at.y === 2 && pulses.live()[0].hit.source === 'mesa-4'
                && pulses.live()[0].hit === input.lastWorldHit,
                JSON.stringify(at));
            const before = JSON.stringify(at);
            cam.orbit(1.1, 0.5);
            cam.returnHome();
            check('orbit and Home leave the pulse world position identical',
                pulses.live().length === 1 && JSON.stringify(pulses.live()[0].hit.position) === before,
                JSON.stringify(pulses.live()[0]?.hit.position));
        }
        input.detach();
    } finally {
        stubs.restore();
    }
}

{
    // -- refused but valid: the blocked upper stone still acknowledges --
    const stubs = makeClickStubs();
    try {
        const inputModule = await import('../../src/space/geometry/input.js');
        const pulseModule = await import('../../src/space/geometry/clickResponse.js');
        const { world, engine, player } = buildEngine4();
        const pulses = new pulseModule.ClickPulseList();
        const cam = new Camera({ smoothing: 0 });
        cam.setViewport(960, 600);
        cam.follow(player.transform.position);
        const input = new inputModule.InputSystem({
            getPlayer: () => player,
            world,
            intentSystem: engine.intentSystem,
            interactionSystem: engine.interactionSystem,
            observation: () => {},
            onWorldHit: (hit) => pulses.add(hit),
            camera: cam,
            canvas: stubs.canvas,
            getCameraTarget: () => player.transform.position,
        });
        input.attach();
        // Mesa top inside the standing stone's footprint: the ray hits
        // genuine geometry, but no rest pose there is walkable.
        const found = scanHit(cam, player.transform.position, world, inputModule.resolveWorldHit,
            'mesa-4', (h) => Math.abs(h.position.x - 3.5) < 0.15 && Math.abs(h.position.z) < 0.15, 10);
        check('test setup finds a stone-covered mesa pixel', found !== null, JSON.stringify(found?.hit));
        if (found) {
            stubs.fireAt(found.px, found.py);
            check('unreachable-but-valid hit still receives acknowledgement',
                pulses.live().length === 1 && pulses.live()[0].hit.position.y === 2
                && input.lastWorldHit !== null,
                `pulses=${pulses.live().length}`);
            // Reachable law: the pulse stays at the requested mesa top
            // while movement aims at the resolved approach boundary.
            const req = input.lastWorldHit, res = input.lastResolvedDestination;
            const intent = engine.intentSystem.getIntent(player.id);
            check('blocked hit resolves forward: intent aims at the boundary, never the stone',
                intent?.type === 'moveTo' && res !== null
                && intent.position.x === res.x && intent.position.z === res.z
                && (res.x !== req.position.x || res.z !== req.position.z)
                && input.invalidClickCount === 0,
                `intent=${JSON.stringify(intent?.position)} res=${JSON.stringify(res)}`);
            const engineSeen = [];
            engine.observationSystem.subscribe('*', (r) => engineSeen.push(r));
            let maxY = player.transform.position.y;
            for (let i = 0; i < 400; i++) {
                input.update(); engine.update(1 / 60);
                maxY = Math.max(maxY, player.transform.position.y);
            }
            const p = player.transform.position;
            const sup = world.resolveSupport(p.x, p.z, p.y - 0.85);
            const stoneDist = Math.hypot(p.x - 3.5, p.z - 0);
            check('ramp climbed, stone approached but never entered, support exact',
                engine.movementSystem.isMoving(player) === false && maxY <= 2.86
                && sup?.sourceId === 'mesa-4' && Math.abs(p.y - 0.85 - sup.topY) < 1e-6
                && stoneDist > 0.75
                && engineSeen.some((r) => r.category === 'movement' && r.type === 'arrived'),
                `pos=(${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}) maxY=${maxY.toFixed(2)}`);
        }
        input.detach();
    } finally {
        stubs.restore();
    }
}

{
    // -- misses and non-world clicks earn no ground pulse --
    const stubs = makeClickStubs();
    try {
        const inputModule = await import('../../src/space/geometry/input.js');
        const pulseModule = await import('../../src/space/geometry/clickResponse.js');
        const { world, engine, player } = buildEngine4();
        // resolveWorldHit still answers geometry-only: skyward rays and
        // off-room ground both miss it. The click path upgrades the
        // off-room ground case to a directional hit (case A); sky stays
        // targetless (case B).
        check('skyward rays and off-room ground miss authored geometry',
            inputModule.resolveWorldHit({ origin: { x: 0, y: 1, z: 5 }, direction: { x: 0, y: 1, z: 0 } }, world) === null
            && inputModule.resolveWorldHit({ origin: { x: 20, y: 10, z: 0 }, direction: { x: 0, y: -1, z: 0 } }, world) === null);
        const pulses = new pulseModule.ClickPulseList();
        // A camera under the floor looking up: every pixel is sky.
        const skyCam = {
            position: { x: -5, y: 1, z: 8 }, fovY: 0.9, viewportWidth: 960, viewportHeight: 600,
            orbit() {}, returnHome() {},
        };
        const input = new inputModule.InputSystem({
            getPlayer: () => player,
            world,
            intentSystem: engine.intentSystem,
            interactionSystem: engine.interactionSystem,
            observation: () => {},
            onWorldHit: (hit) => pulses.add(hit),
            camera: skyCam,
            canvas: stubs.canvas,
            getCameraTarget: () => ({ x: -5, y: 5, z: 0 }),
        });
        input.attach();
        stubs.fireAt(480, 300);
        check('non-world click produces no pulse and no hit',
            pulses.live().length === 0 && input.lastWorldHit === null
            && input.invalidClickCount === 1 && input.lastInvalidClickReason === 'no-ground',
            `pulses=${pulses.live().length} reason=${input.lastInvalidClickReason}`);
        input.detach();
        // View buttons never touch the world-click path; mousedown
        // listens on the canvas only, so UI clicks cannot pulse.
        const input2 = new inputModule.InputSystem({
            getPlayer: () => player,
            world,
            intentSystem: engine.intentSystem,
            interactionSystem: engine.interactionSystem,
            observation: () => {},
            onWorldHit: (hit) => pulses.add(hit),
            camera: new Camera({ smoothing: 0 }),
            canvas: stubs.canvas,
            getCameraTarget: () => player.transform.position,
        });
        input2.attach();
        check('mousedown listens on the canvas only, never the window',
            stubs.canvasHandlers.has('mousedown') && !stubs.handlers.has('mousedown'));
        stubs.fireAt(480, 300, 1);
        stubs.fireAt(480, 300, 2);
        check('middle/right clicks orbit or home, never pulse',
            pulses.live().length === 0 && input2.lastWorldHit === null && input2.invalidClickCount === 0,
            `pulses=${pulses.live().length}`);
        input2.detach();
    } finally {
        stubs.restore();
    }
}

{
    // -- the pulse changes nothing: identical walk with and without it --
    const stubs = makeClickStubs();
    try {
        const inputModule = await import('../../src/space/geometry/input.js');
        const pulseModule = await import('../../src/space/geometry/clickResponse.js');
        const boot = (withPulse) => {
            const built = buildEngine4();
            const pulses = new pulseModule.ClickPulseList();
            const seen = [];
            const cam = new Camera({ smoothing: 0 });
            cam.setViewport(960, 600);
            cam.follow(built.player.transform.position);
            const input = new inputModule.InputSystem({
                getPlayer: () => built.player,
                world: built.world,
                intentSystem: built.engine.intentSystem,
                interactionSystem: built.engine.interactionSystem,
                observation: (r) => seen.push(r),
                onWorldHit: withPulse ? (hit) => pulses.add(hit) : null,
                camera: cam,
                canvas: stubs.canvas,
                getCameraTarget: () => built.player.transform.position,
            });
            input.attach();
            return { ...built, pulses, seen, cam, input };
        };
        // Same pixels clicked on both runs until an intent is earned
        // (the stub canvas broadcasts every click to both inputs).
        const grid = [];
        for (let px = 0; px < 960 && grid.length < 200; px += 40) {
            for (let py = 0; py < 600 && grid.length < 200; py += 40) grid.push([px, py]);
        }
        const a = boot(true), b = boot(false);
        const found = grid.find(([px, py]) => {
            stubs.fireAt(px, py);
            return a.input.lastWorldHit !== null && a.engine.intentSystem.getIntent(a.player.id)?.type === 'moveTo';
        });
        check('test setup earns one shared click intent', found !== undefined, JSON.stringify(found));
        const snap = (run) => JSON.stringify([
            run.player.transform.position,
            run.world.resolveSupport(run.player.transform.position.x,
                run.player.transform.position.z, run.player.transform.position.y - 0.85),
        ]);
        for (let i = 0; i < 150; i++) {
            a.input.update(); a.engine.update(1 / 60); a.pulses.update(1 / 60);
            b.input.update(); b.engine.update(1 / 60);
        }
        check('pulse run walks identically to the pulseless control', snap(a) === snap(b), `${snap(a)} vs ${snap(b)}`);
        check('response emits no observations of its own',
            a.seen.every((r) => r.category === 'input' || r.category === 'movement'),
            JSON.stringify(a.seen.map((r) => `${r.category}:${r.type}`)));
        a.input.detach(); b.input.detach();
    } finally {
        stubs.restore();
    }
}

{
    // -- pulses are absent from save data; sessions begin with none --
    const { world } = buildEngine4();
    const snap = serializeWorld(world, makeStores().entities);
    check('serialization carries no pulse state', !/pulse/i.test(JSON.stringify(snap)));
    const storage = await import('../../src/space/geometry/content/storage.js');
    const pulseModule = await import('../../src/space/geometry/clickResponse.js');
    const saved = storage.snapshotLiveWorld(world, makeStores().entities);
    const rebuilt = buildWorld(JSON.parse(JSON.stringify(saved)));
    check('save/load round-trips the world with no pulse to restore',
        !/pulse/i.test(JSON.stringify(saved)) && rebuilt.world.getEntity('player') !== undefined);
    const fresh = new pulseModule.ClickPulseList();
    check('a fresh session list contains no previous pulse', fresh.live().length === 0);
}

{
    // -- rapid clicks at several positions: immediate, then cleanly gone --
    const stubs = makeClickStubs();
    try {
        const inputModule = await import('../../src/space/geometry/input.js');
        const pulseModule = await import('../../src/space/geometry/clickResponse.js');
        const { world, engine, player } = buildEngine4();
        const pulses = new pulseModule.ClickPulseList();
        const cam = new Camera({ smoothing: 0 });
        cam.setViewport(960, 600);
        cam.follow(player.transform.position);
        const input = new inputModule.InputSystem({
            getPlayer: () => player,
            world,
            intentSystem: engine.intentSystem,
            interactionSystem: engine.interactionSystem,
            observation: () => {},
            onWorldHit: (hit) => pulses.add(hit),
            camera: cam,
            canvas: stubs.canvas,
            getCameraTarget: () => player.transform.position,
        });
        input.attach();
        const floor = scanHit(cam, player.transform.position, world, inputModule.resolveWorldHit, 'space');
        const wedge = scanHit(cam, player.transform.position, world, inputModule.resolveWorldHit, 'ramp-1');
        const mesa = scanHit(cam, player.transform.position, world, inputModule.resolveWorldHit, 'mesa-4');
        check('test setup finds floor, wedge, and mesa pixels', floor && wedge && mesa,
            JSON.stringify([floor?.hit, wedge?.hit, mesa?.hit]));
        if (floor && wedge && mesa) {
            for (const spot of [floor, wedge, mesa, floor, wedge]) stubs.fireAt(spot.px, spot.py);
            check('each rapid click acknowledges immediately',
                pulses.live().length === 5 && pulses.live().every((p) => p.age === 0),
                `live=${pulses.live().length}`);
            pulses.update(0.3);
            check('old responses disappear cleanly after expiry', pulses.live().length === 0);
        }
        input.detach();
    } finally {
        stubs.restore();
    }
}

// ---- 26. rapid-click proof: sharp, 1:1, bounded at 5-30 clicks/sim-second --------------------------------------
// Rates run in SIM time (fixed steps between clicks: 12/6/4/3/2 steps at
// 60Hz) — fully deterministic, no wall clock. Every click travels the
// real canvas path: screenRay -> resolveWorldHit -> movement + pulse.
// The journal records each click; presentation arrays must stay capped
// while accounting stays exact.

{
    const inputModule = await import('../../src/space/geometry/input.js');
    const pulseModule = await import('../../src/space/geometry/clickResponse.js');
    const { ClickPulseList } = pulseModule;
    const stubs = makeClickStubs();
    const PATTERN = ['floorA', 'floorB', 'wedgeLow', 'wedgeMid', 'wedgeHigh', 'mesa', 'mesaBlocked'];
    const quantile = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.ceil(q * sorted.length) - 1)];
    try {
        for (const cps of [5, 10, 15, 20, 30]) {
            const { world, engine, player } = buildEngine4();
            const pulses = new ClickPulseList();
            const seen = [];
            const cam = new Camera({ smoothing: 0 });
            cam.setViewport(960, 600);
            cam.follow(player.transform.position);
            const input = new inputModule.InputSystem({
                getPlayer: () => player,
                world,
                intentSystem: engine.intentSystem,
                interactionSystem: engine.interactionSystem,
                observation: (r) => seen.push(r),
                onWorldHit: (hit) => pulses.add(hit),
                camera: cam,
                canvas: stubs.canvas,
                // Pinned rig: the same pixel must resolve the same hit on
                // click 90 as on click 1, so input accounting is isolated
                // from the follow-camera (covered in §24) and the walking
                // actor. The live game re-follows every frame; the user
                // proves that case by hand in room-04.
                getCameraTarget: () => ({ x: -5, y: 0.85, z: 0 }),
            });
            // Route promotions (a waypoint reached, the next leg
            // commanded) each add one move-to observation of their own.
            let promotions = 0;
            {
                const commandLeg = input._commandLeg.bind(input);
                input._commandLeg = (pl, leg, origin = 'click') => {
                    if (origin === 'advance') promotions++;
                    return commandLeg(pl, leg, origin);
                };
            }
            input.attach();
            // Movement records live on the engine bus (input records use
            // the injected callback): both feed the journal's `seen`.
            engine.observationSystem.subscribe('*', (r) => seen.push(r));
            const ramp = world.authoredSolids.find((s) => s.id === 'ramp-1');
            const wp = findClickWaypoints(cam, player.transform.position, world, inputModule.resolveWorldHit);
            const missing = PATTERN.filter((name) => !wp[name]);
            check(`test setup resolves the 7-point pattern at ${cps}cps`, missing.length === 0, JSON.stringify(missing));
            if (missing.length > 0) { input.detach(); continue; }
            // Drive the rate: click every 60/cps sim steps for 3 sim-seconds.
            const spc = 60 / cps;
            const journal = [];
            let maxLive = 0;
            let seq = 0;
            const noteLive = () => { maxLive = Math.max(maxLive, pulses.live().length); };
            for (let s = 0; s < 180; s++) {
                if (s % spc === 0) {
                    const name = PATTERN[seq % PATTERN.length];
                    const before = JSON.stringify(engine.intentSystem.getIntent(player.id) ?? null);
                    const t0 = process.hrtime.bigint();
                    stubs.fireAt(wp[name].px, wp[name].py);
                    const handlerNs = Number(process.hrtime.bigint() - t0);
                    const hit = input.lastWorldHit;
                    const pulseRecord = hit !== null ? pulses.live().find((p) => p.hit === hit) ?? null : null;
                    const pulseOk = pulseRecord !== null;
                    // Position the response will render, captured at fire
                    // time (before any expiry can remove the record).
                    const pulsePos = pulseOk ? JSON.stringify(pulseRecord.hit.position) : null;
                    const after = JSON.stringify(engine.intentSystem.getIntent(player.id) ?? null);
                    const resolved = input.lastResolvedDestination ? { ...input.lastResolvedDestination } : null;
                    // Commanded leg: the route head for a routed click.
                    const head = input.lastRoute ? { ...input.lastRoute[0] } : resolved;
                    noteLive();
                    journal.push({ seq, name, hit, pulseOk, pulsePos, before, after, resolved, head, handlerNs });
                    seq++;
                }
                input.update(); engine.update(1 / 60); pulses.update(1 / 60);
                noteLive();
            }
            const valid = journal.filter((j) => j.hit !== null);
            const pulsed = valid.filter((j) => j.pulseOk);
            const lost = valid.length - pulsed.length;
            const dups = valid.length - new Set(valid.map((j) => j.hit)).size;
            // Pulse presence is captured synchronously after fireAt, before
            // any update: acknowledgement waits zero frames for the next
            // presentation opportunity by construction.
            check(`${cps}cps: valid clicks == responses, no loss/dup/coalescing`,
                journal.length === 3 * cps && valid.length === journal.length
                && pulsed.length === valid.length && lost === 0 && dups === 0,
                `clicks=${journal.length} valid=${valid.length} pulsed=${pulsed.length} lost=${lost} dups=${dups}`);
            const positions = valid.map((j) => JSON.stringify(j.hit.position));
            const distinct = new Set(positions).size;
            const spatialBad = valid.filter((j) => j.pulsePos !== JSON.stringify(j.hit.position)).length;
            const wedgeYs = valid.filter((j) => j.hit.source === 'ramp-1').map((j) => j.hit.position.y);
            const wedgeBad = valid.filter((j) => j.hit.source === 'ramp-1'
                && !(j.hit.position.y > 0 && j.hit.position.y < 2
                    && Math.abs(j.hit.position.y - solidTopAt(ramp, j.hit.position.x, j.hit.position.z)) < 1e-9)).length;
            check(`${cps}cps: every response matches its hit; wedge keeps varying Y`,
                spatialBad === 0 && wedgeBad === 0 && distinct === PATTERN.length
                && new Set(wedgeYs.map((y) => y.toFixed(3))).size >= 3,
                `spatialBad=${spatialBad} wedgeBad=${wedgeBad} distinct=${distinct}`);
            check(`${cps}cps: simultaneously-live pulses never exceed 8`, maxLive <= 8, `maxLive=${maxLive}`);
            for (let i = 0; i < 60; i++) { input.update(); engine.update(1 / 60); pulses.update(1 / 60); }
            check(`${cps}cps: every pulse expires after the burst`, pulses.live().length === 0,
                `live=${pulses.live().length}`);
            // Movement accounting under the reachable law: every valid
            // click commands exactly one intent aimed at its RESOLVED
            // destination (requested hit for exact, boundary fallback
            // otherwise — mesaBlocked included, never refused).
            // RE-RECORDED under "click freely" (2026-11-04): wedge route
            // frames now route some ramp/mesa clicks, so a routed click
            // aims at its route head (the commanded leg) and later waypoint
            // promotions add move-to observations: moveTo == clicks +
            // promotions (was moveTo == clicks).
            const moveToObs = seen.filter((r) => r.category === 'input' && r.type === 'move-to').length;
            let intentMismatch = 0;
            for (const j of valid) {
                const newlySet = j.after !== j.before;
                const afterIntent = JSON.parse(j.after);
                if (!newlySet || afterIntent?.type !== 'moveTo' || j.resolved === null || j.head === null
                    || afterIntent.position.x !== j.head.x
                    || afterIntent.position.z !== j.head.z) {
                    intentMismatch++;
                }
            }
            check(`${cps}cps: every click commands its resolved destination (route head when routed)`,
                moveToObs === valid.length + promotions && intentMismatch === 0,
                `moveTo=${moveToObs}/${valid.length}+${promotions} mismatch=${intentMismatch}`);
            // Ordinary movement continues normally after the storm: resting
            // feet match local support exactly (arrival pins underfoot).
            for (let i = 0; i < 600; i++) { input.update(); engine.update(1 / 60); pulses.update(1 / 60); }
            const p = player.transform.position;
            const sup = world.resolveSupport(p.x, p.z, p.y - 0.85);
            const settled = Number.isFinite(p.x + p.y + p.z) && sup !== null
                && Math.abs(p.y - 0.85 - sup.topY) < 1e-6
                && seen.some((r) => r.category === 'movement' && (r.type === 'arrived' || r.type === 'blocked'));
            check(`${cps}cps: actor state stays normal after rapid input`, settled,
                `pos=(${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}) on=${sup?.sourceId}`);
            // Timing is reported against the inter-click budget, never
            // gated: only the structural claim (every valid click timed,
            // acknowledgement already queued) is asserted.
            const ns = valid.map((j) => j.handlerNs).sort((a, b) => a - b);
            const us = (n) => (n / 1000).toFixed(1);
            check(`${cps}cps: every click timed; handler cost vs inter-click budget`, ns.length === valid.length,
                `median=${us(quantile(ns, 0.5))}us p95=${us(quantile(ns, 0.95))}us max=${us(quantile(ns, 1))}us budget=${(1000000 / cps).toFixed(0)}us`);
            input.detach();
        }
    } finally {
        stubs.restore();
    }
}

{
    // -- zero-spacing burst: cap, deterministic eviction, full cleanup --
    const inputModule = await import('../../src/space/geometry/input.js');
    const pulseModule = await import('../../src/space/geometry/clickResponse.js');
    const { ClickPulseList, CLICK_PULSE_MAX } = pulseModule;
    const stubs = makeClickStubs();
    try {
        const { world, engine, player } = buildEngine4();
        const pulses = new ClickPulseList();
        const seen = [];
        const cam = new Camera({ smoothing: 0 });
        cam.setViewport(960, 600);
        cam.follow(player.transform.position);
        const input = new inputModule.InputSystem({
            getPlayer: () => player,
            world,
            intentSystem: engine.intentSystem,
            interactionSystem: engine.interactionSystem,
            observation: (r) => seen.push(r),
            onWorldHit: (hit) => pulses.add(hit),
            camera: cam,
            canvas: stubs.canvas,
            // Pinned rig, same as the rate runs: pixels stay put while
            // the actor walks, so the burst journals identical hits.
            getCameraTarget: () => ({ x: -5, y: 0.85, z: 0 }),
        });
        input.attach();
        engine.observationSystem.subscribe('*', (r) => seen.push(r));
        const wp = findClickWaypoints(cam, player.transform.position, world, inputModule.resolveWorldHit);
        const names = ['floorA', 'floorB', 'wedgeLow', 'wedgeMid', 'wedgeHigh', 'mesa', 'mesaBlocked'];
        check('burst setup resolves the full pattern', names.every((n) => wp[n]),
            JSON.stringify(names.filter((n) => !wp[n])));
        // 24 valid clicks, no sim time between them: every acknowledgement
        // must exist in the journal while the live list stays capped.
        const journal = [];
        for (let k = 0; k < 24; k++) {
            const name = names[k % names.length];
            stubs.fireAt(wp[name].px, wp[name].py);
            const hit = input.lastWorldHit;
            journal.push({ hit, pulseOk: hit !== null && pulses.live().some((p) => p.hit === hit) });
        }
        const valid = journal.filter((j) => j.hit !== null);
        check('burst creates one response per click with live capped at 8',
            valid.length === 24 && valid.every((j) => j.pulseOk)
            && pulses.live().length === CLICK_PULSE_MAX,
            `valid=${valid.length} live=${pulses.live().length}`);
        const liveHits = pulses.live().map((p) => JSON.stringify(p.hit.position));
        const lastEight = valid.slice(-CLICK_PULSE_MAX).map((j) => JSON.stringify(j.hit.position));
        check('eviction is oldest-first and the newest click is represented',
            JSON.stringify(liveHits) === JSON.stringify(lastEight)
            && pulses.live()[CLICK_PULSE_MAX - 1].hit === valid[valid.length - 1].hit,
            `live=${pulses.live().length}`);
        pulses.update(1.0);
        check('burst fully expires with sim time', pulses.live().length === 0);
        for (let i = 0; i < 300; i++) { input.update(); engine.update(1 / 60); pulses.update(1 / 60); }
        const p = player.transform.position;
        const sup = world.resolveSupport(p.x, p.z, p.y - 0.85);
        check('movement proceeds normally after the burst',
            Number.isFinite(p.x + p.y + p.z) && sup !== null && Math.abs(p.y - 0.85 - sup.topY) < 1e-6
            && seen.some((r) => r.category === 'movement' && (r.type === 'arrived' || r.type === 'blocked')),
            `pos=(${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}) on=${sup?.sourceId}`);
        input.detach();
    } finally {
        stubs.restore();
    }
}

// ---- 27. direction response: latest valid destination wins immediately -------------------------------------------
// WHERE I CLICK NOW is WHERE I MOVE NOW. Intent overwrites (no queue),
// action consumes and replaces the movement target in the same update
// movement integrates in, deriving direction fresh from the current
// position — so the first step after a new click already serves it.
// These checks pin that law down: hard reversals, a 16-point sweep,
// rapid replacement at 5-30 changes/sim-second, wedge redirection,
// and collision/support/camera discipline throughout.

{
    const inputModule = await import('../../src/space/geometry/input.js');
    const pulseModule = await import('../../src/space/geometry/clickResponse.js');
    const { ClickPulseList } = pulseModule;
    const stubs = makeClickStubs();
    const PIN = { x: -5, y: 0.85, z: 0 };
    const targetOf = (run) => {
        const t = run.player.components.movement?.target;
        return t ? { x: t.x, z: t.z } : null;
    };
    const boot = () => {
        const { world, engine, player } = buildEngine4();
        const pulses = new ClickPulseList();
        const seen = [];
        const cam = new Camera({ smoothing: 0 });
        cam.setViewport(960, 600);
        cam.follow(player.transform.position);
        const input = new inputModule.InputSystem({
            getPlayer: () => player,
            world,
            intentSystem: engine.intentSystem,
            interactionSystem: engine.interactionSystem,
            observation: (r) => seen.push(r),
            onWorldHit: (hit) => pulses.add(hit),
            camera: cam,
            canvas: stubs.canvas,
            // Pinned rig (as in §26): pixels stay put while the actor
            // walks, isolating direction accounting from the follow
            // camera. §27-camera below proves the orbit case separately.
            getCameraTarget: () => ({ ...PIN }),
        });
        input.attach();
        engine.observationSystem.subscribe('*', (r) => seen.push(r));
        return { world, engine, player, pulses, seen, cam, input };
    };
    const place = (run, x, y, z) => {
        run.player.transform.position = { x, y, z };
        run.engine.movementSystem.stop(run.player);
        run.engine.intentSystem.clearIntent(run.player.id);
    };
    // Fire one real canvas click at the first pose-free pixel whose
    // canonical hit lands near (dx, dz) on `source`. Returns the hit,
    // or null when no pixel qualifies (setup failure, never silent).
    // Fine grid: foreshortened far corners resolve within tolerance.
    const clickNear = (run, source, dx, dz, tol = 0.15, stepPx = 5) => {
        const found = scanHit(run.cam, PIN, run.world, inputModule.resolveWorldHit, source,
            (h) => Math.abs(h.position.x - dx) <= tol && Math.abs(h.position.z - dz) <= tol
                && run.world.isPoseFree(run.player,
                    { x: h.position.x, y: h.position.y + World.entityHalfHeight(run.player), z: h.position.z }, 0.35),
            stepPx);
        if (!found) return null;
        stubs.fireAt(found.px, found.py);
        return run.input.lastWorldHit;
    };
    const stepOnce = (run) => {
        const p0 = { ...run.player.transform.position };
        run.input.update(); run.engine.update(1 / 60);
        const p1 = run.player.transform.position;
        return { p0, p1, v: { x: p1.x - p0.x, z: p1.z - p0.z } };
    };
    const cosTo = (v, d) => {
        const lv = Math.hypot(v.x, v.z), ld = Math.hypot(d.x, d.z);
        return lv > 0 && ld > 0 ? (v.x * d.x + v.z * d.z) / (lv * ld) : -2;
    };
    const closerTo = (p1, p0, dest) =>
        Math.hypot(p1.x - dest.x, p1.z - dest.z) < Math.hypot(p0.x - dest.x, p0.z - dest.z) - 1e-9;
    try {
        // -- hard reversals: no old-direction stride, first step serves the new click --
        const pairs = [
            ['east -> west', [4.3, 2.85, -1.2], [5.0, -1.2], [2.4, -1.2], 20],
            ['west -> east', [4.3, 2.85, -1.2], [2.4, -1.2], [5.0, -1.2], 20],
            ['north -> south', [2.6, 2.85, 0], [2.6, -1.2], [2.6, 1.2], 24],
            ['south -> north', [2.6, 2.85, 0], [2.6, 1.2], [2.6, -1.2], 24],
            ['NE -> SW', [2.4, 2.85, 1.5], [4.9, -1.5], [2.4, 1.5], 40],
            ['NW -> SE', [2.4, 2.85, -1.5], [4.38, -0.65], [2.4, -1.5], 40],
        ];
        for (const [name, station, first, second, walk] of pairs) {
            const run = boot();
            place(run, ...station);
            const h1 = clickNear(run, 'mesa-4', first[0], first[1]);
            if (!h1) {
                check(`${name}: setup finds the first destination`, false, JSON.stringify(first));
                run.input.detach(); continue;
            }
            for (let i = 0; i < walk; i++) { run.input.update(); run.engine.update(1 / 60); }
            const p0 = { ...run.player.transform.position };
            const h2 = clickNear(run, 'mesa-4', second[0], second[1]);
            if (!h2) {
                check(`${name}: setup finds the reversal destination`, false, JSON.stringify(second));
                run.input.detach(); continue;
            }
            const intent = run.engine.intentSystem.getIntent(run.player.id);
            // Routed clicks command the route head, not the final: the
            // served target is whichever the new click commanded.
            // lastRoute is the full resolution ARRAY ([head, ..., final]),
            // null for single-leg commands — never a { legs } wrapper.
            const legs = run.input.lastRoute?.length > 0 ? run.input.lastRoute : [h2.position];
            const head = legs[0];
            const replaced = intent?.type === 'moveTo'
                && intent.position.x === head.x && intent.position.z === head.z;
            const s = stepOnce(run);
            const t = targetOf(run);
            // The served target must be a leg of the NEW click's route
            // (advancement may already have skipped a reached head: the
            // step serves the route, never a stale leg of the old one).
            const servedNew = t !== null && legs.some((l) => l.x === t.x && l.z === t.z);
            const d = { x: t.x - p0.x, z: t.z - p0.z };
            const cos = t !== null ? cosTo(s.v, d) : -2;
            const serveT = t ?? head;
            // cos > 0.7, not ~1: the documented axis snap lands fully on
            // the target line when one axis is within a step, skewing the
            // first step (infimum 1/sqrt(2) for long dests). Old-heading
            // continuation would score <= 0; perpendicular drift ~0.
            check(`${name}: reversal is immediate, first step serves the new click`,
                replaced && Math.hypot(s.v.x, s.v.z) > 1e-9 && cos > 0.7
                && closerTo(s.p1, p0, serveT) && servedNew,
                `cos=${cos.toFixed(4)} target=${JSON.stringify(t)} hit=(${h2.position.x.toFixed(2)},${h2.position.z.toFixed(2)}) replaced=${replaced} closer=${closerTo(s.p1, p0, serveT)} stepV=${JSON.stringify(s.v)} p0=${JSON.stringify(p0)} head=${JSON.stringify(head)}`);
            run.input.detach();
        }
        // -- 16-point angle sweep: uniform response at arbitrary angles --
        {
            const run = boot();
            const station = { x: -4.9, y: 0.85, z: -2.8 };
            const r = 0.35;
            for (let k = 0; k < 16; k++) {
                const theta = (k / 16) * Math.PI * 2;
                const dx = station.x + r * Math.cos(theta);
                const dz = station.z + r * Math.sin(theta);
                place(run, station.x, station.y, station.z);
                const hit = clickNear(run, 'space', dx, dz, 0.12);
                if (!hit) {
                    check(`sweep ${(theta * 180 / Math.PI).toFixed(1)}deg: setup finds the destination`, false, `(${dx.toFixed(2)},${dz.toFixed(2)})`);
                    continue;
                }
                const s = stepOnce(run);
                const d = { x: hit.position.x - s.p0.x, z: hit.position.z - s.p0.z };
                const cos = cosTo(s.v, d);
                // Same axis-snap allowance as the reversals (infimum
                // 1/sqrt(2)); open floor keeps sliding out of the picture.
                check(`sweep ${(theta * 180 / Math.PI).toFixed(1)}deg: first step points at the new destination`,
                    cos > 0.7 && closerTo(s.p1, s.p0, hit.position), `cos=${cos.toFixed(4)}`);
            }
            run.input.detach();
        }
        // -- rapid replacement: newest destination rules every step --
        for (const cps of [5, 10, 15, 20, 30]) {
            const run = boot();
            place(run, 4.3, 2.85, -1.2);
            const cycle = [[5.0, -1.2], [4.3, -1.9], [2.4, -1.2], [4.3, -0.5]];
            const spc = 60 / cps;
            let latest = null, staleSteps = 0, maxLive = 0, seq = 0;
            let pulseMismatch = 0;
            for (let s = 0; s < 180; s++) {
                if (s % spc === 0) {
                    const [dx, dz] = cycle[seq % cycle.length];
                    const hit = clickNear(run, 'mesa-4', dx, dz);
                    if (hit) {
                        latest = hit;
                        const rec = run.pulses.live().find((p) => p.hit === hit) ?? null;
                        if (!rec || JSON.stringify(rec.hit.position) !== JSON.stringify(hit.position)) pulseMismatch++;
                        maxLive = Math.max(maxLive, run.pulses.live().length);
                    }
                    seq++;
                }
                run.input.update(); run.engine.update(1 / 60); run.pulses.update(1 / 60);
                const t = targetOf(run);
                // Null means arrived rest (nothing active); anything else
                // must be the newest accepted destination — never older.
                if (t !== null && latest !== null && (t.x !== latest.position.x || t.z !== latest.position.z)) staleSteps++;
            }
            check(`${cps}cps: movement target tracks the newest click every step`,
                latest !== null && staleSteps === 0,
                `staleSteps=${staleSteps} clicks=${seq}`);
            check(`${cps}cps: many visual acks, one destination; pulses match hits`,
                pulseMismatch === 0 && maxLive >= 1, `maxLive=${maxLive} mismatch=${pulseMismatch}`);
            for (let i = 0; i < 400; i++) { run.input.update(); run.engine.update(1 / 60); run.pulses.update(1 / 60); }
            const p = run.player.transform.position;
            const sup = run.world.resolveSupport(p.x, p.z, p.y - 0.85);
            check(`${cps}cps: rapid redirection settles exactly on support`,
                sup !== null && Math.abs(p.y - 0.85 - sup.topY) < 1e-6
                && run.seen.some((r) => r.category === 'movement' && (r.type === 'arrived' || r.type === 'blocked')),
                `pos=(${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}) on=${sup?.sourceId}`);
            run.input.detach();
        }
        // -- same-tick double click: latest wins, both acknowledged --
        {
            const run = boot();
            place(run, 4.3, 2.85, -1.2);
            const hE = clickNear(run, 'mesa-4', 5.0, -1.2);
            const hW = clickNear(run, 'mesa-4', 2.4, -1.2);
            const intent = run.engine.intentSystem.getIntent(run.player.id);
            const s = stepOnce(run);
            const d = hW ? { x: hW.position.x - s.p0.x, z: hW.position.z - s.p0.z } : { x: 0, z: 0 };
            check('same-tick clicks: both pulse, only the newest moves',
                hE !== null && hW !== null && run.pulses.live().length === 2
                && intent?.type === 'moveTo' && intent.position.x === hW.position.x
                && cosTo(s.v, d) > 0.7 && closerTo(s.p1, s.p0, hW.position),
                `pulses=${run.pulses.live().length} cos=${cosTo(s.v, d).toFixed(3)}`);
            run.input.detach();
        }
        // -- wedge redirection: halfway up, reverse down immediately --
        {
            const run = boot();
            place(run, -1, 1.85, 0);
            const up = clickNear(run, 'ramp-1', 0.5, 0);
            for (let i = 0; i < 30; i++) { run.input.update(); run.engine.update(1 / 60); }
            const y1 = run.player.transform.position.y;
            const climbing = up !== null && y1 > 1.85
                && run.world.resolveSupport(run.player.transform.position.x,
                    run.player.transform.position.z, y1 - 0.85)?.sourceId === 'ramp-1';
            const down = clickNear(run, 'ramp-1', -2.5, 0);
            const s = stepOnce(run);
            check('wedge redirection reverses along valid geometry at once',
                climbing && down !== null && s.v.x < 0 && s.p1.y < s.p0.y
                && closerTo(s.p1, s.p0, down.position),
                `y1=${y1.toFixed(2)} v=(${s.v.x.toFixed(3)},${(s.p1.y - s.p0.y).toFixed(3)})`);
            run.input.detach();
        }
        // -- collision and support stay authoritative under redirection --
        {
            const run = boot();
            place(run, -5.0, 0.85, -2.8);
            const hWall = clickNear(run, 'space', -5.0, -3.3);
            for (let i = 0; i < 200; i++) { run.input.update(); run.engine.update(1 / 60); }
            const p = run.player.transform.position;
            check('wall redirection stays inside the room on exact support',
                hWall !== null && run.world.inBounds(p, 0) && p.y === 0.85
                && run.world.resolveSupport(p.x, p.z, 0)?.sourceId === 'space',
                `pos=(${p.x.toFixed(2)},${p.z.toFixed(2)})`);
            run.input.detach();
        }
        {
            const run = boot();
            place(run, -1, 0.85, 2.8);
            // Ramp flank above stride: a genuine surface hit, so input
            // earns an intent with no diagnostic — then ordinary movement
            // approaches but never mounts (approach, never climb).
            const found = scanHit(run.cam, PIN, run.world, inputModule.resolveWorldHit, 'ramp-1',
                (h) => h.position.y > 0.6, 5);
            const dc0 = run.input.invalidClickCount;
            if (found) stubs.fireAt(found.px, found.py);
            const earned = run.engine.intentSystem.getIntent(run.player.id)?.type === 'moveTo';
            for (let i = 0; i < 300; i++) { run.input.update(); run.engine.update(1 / 60); }
            const p = run.player.transform.position;
            const sup = run.world.resolveSupport(p.x, p.z, p.y - 0.85);
            // RE-RECORDED under "click freely" (2026-11-04): was "earns
            // intent but never mounts" (p.y < 1.0). The flank point is on
            // the ramp surface, reachable up the ramp from its low end, so
            // the click now routes there and arrives on ramp-1.
            check('ramp-flank genuine hit earns intent and arrives on the ramp via its low end',
                found !== null && earned && run.input.invalidClickCount === dc0
                && sup !== null && Math.abs(p.y - 0.85 - sup.topY) < 1e-6
                && sup.sourceId === 'ramp-1'
                && Math.hypot(p.x - found.hit.position.x, p.z - found.hit.position.z) <= 0.15,
                `hit=${JSON.stringify(found?.hit.position)} pos=(${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}) on=${sup?.sourceId}`);
            run.input.detach();
        }
        // -- camera orbit changes pixels, never direction --
        // A mild orbit (both destinations stay on screen under the new
        // mapping) proves redirection is world-consistent: the pixels
        // change, the law does not.
        {
            const run = boot();
            place(run, 4.3, 2.85, -1.2);
            run.cam.orbit(0.5, 0.2);
            run.cam.follow(run.player.transform.position);
            const hE = clickNear(run, 'mesa-4', 5.0, -1.2);
            for (let i = 0; i < 20; i++) { run.input.update(); run.engine.update(1 / 60); }
            const p0 = { ...run.player.transform.position };
            const hW = clickNear(run, 'mesa-4', 2.4, -1.2);
            // Read before stepping: the update consumes the intent.
            const intent = run.engine.intentSystem.getIntent(run.player.id);
            const s = stepOnce(run);
            const d = hW ? { x: hW.position.x - p0.x, z: hW.position.z - p0.z } : { x: 0, z: 0 };
            check('post-orbit reversal stays world-consistent and immediate',
                hE !== null && hW !== null && cosTo(s.v, d) > 0.7 && closerTo(s.p1, p0, hW.position)
                && intent?.type === 'moveTo' && intent.position.x === hW.position.x,
                `cos=${cosTo(s.v, d).toFixed(3)}`);
            run.input.detach();
        }
        // -- save/load preserves the redirection law deterministically --
        {
            const a = boot();
            place(a, 4.3, 2.85, -1.2);
            const hE = clickNear(a, 'mesa-4', 5.0, -1.2);
            for (let i = 0; i < 30; i++) { a.input.update(); a.engine.update(1 / 60); }
            const snap = serializeWorld(a.world, makeStores().entities);
            const rebuilt = buildWorld(JSON.parse(JSON.stringify(snap)));
            const engineB = new Engine(rebuilt.world);
            registerGameInteractions(engineB.interactionSystem);
            const hW = clickNear(a, 'mesa-4', 2.4, -1.2);
            engineB.intentSystem.setIntent('player',
                { type: 'moveTo', position: { x: hW.position.x, y: 2.85, z: hW.position.z } });
            for (let i = 0; i < 400; i++) {
                a.input.update(); a.engine.update(1 / 60);
                engineB.update(1 / 60);
            }
            const pa = a.world.getEntity('player').transform.position;
            const pb = rebuilt.world.getEntity('player').transform.position;
            const fmt = (p, w) => JSON.stringify([p, w.resolveSupport(p.x, p.z, p.y - 0.85)]);
            check('redirected walk resumes identically after save/load',
                hE !== null && hW !== null && fmt(pa, a.world) === fmt(pb, rebuilt.world),
                `live=${fmt(pa, a.world)} loaded=${fmt(pb, rebuilt.world)}`);
            a.input.detach();
        }
    } finally {
        stubs.restore();
    }
}

// ---- 28. direction is a circle: dense sweep, 30-CPS chase, click-path coherence ------------------------------
// Lane A (synthetic): 720 destinations at 0.5-degree steps drive intent
// directly — direction math under a microscope. Lane B (complete path):
// real canvas clicks around a circle prove pulse/movement coherence.
// The axis snap (§27) skews near-axis first steps by design (infimum
// cos 1/sqrt(2), i.e. error supremum 45 degrees); the laws below admit
// exactly that envelope and nothing more: no dead zones, no carryover,
// no quadrant bias, no stale resurrection, one current destination.

{
    const inputModule = await import('../../src/space/geometry/input.js');
    const pulseModule = await import('../../src/space/geometry/clickResponse.js');
    const { ClickPulseList } = pulseModule;
    const stubs = makeClickStubs();
    const PIN = { x: -5, y: 0.85, z: 0 };
    const RAD = Math.PI / 180;
    const boot = () => {
        const { world, engine, player } = buildEngine4();
        const pulses = new ClickPulseList();
        const seen = [];
        const cam = new Camera({ smoothing: 0 });
        cam.setViewport(960, 600);
        cam.follow(player.transform.position);
        const input = new inputModule.InputSystem({
            getPlayer: () => player,
            world,
            intentSystem: engine.intentSystem,
            interactionSystem: engine.interactionSystem,
            observation: (r) => seen.push(r),
            onWorldHit: (hit) => pulses.add(hit),
            camera: cam,
            canvas: stubs.canvas,
            getCameraTarget: () => ({ ...PIN }),
        });
        input.attach();
        engine.observationSystem.subscribe('*', (r) => seen.push(r));
        return { world, engine, player, pulses, seen, cam, input };
    };
    const place = (run, x, y, z) => {
        run.player.transform.position = { x, y, z };
        run.engine.movementSystem.stop(run.player);
        run.engine.intentSystem.clearIntent(run.player.id);
    };
    const destOnCircle = (cx, cz, r, thetaDeg) => ({
        x: cx + r * Math.cos(thetaDeg * RAD),
        z: cz + r * Math.sin(thetaDeg * RAD),
    });
    try {
        // -- lane A: 720-sample circle on open floor, first-step error --
        {
            const run = boot();
            const cx = -0.5, cz = 3.0, r = 0.6;
            const errors = [];
            const quadMax = [0, 0, 0, 0];
            let worst = { theta: 0, err: -1 };
            let badDot = 0, badProgress = 0, still = 0;
            for (let k = 0; k < 720; k++) {
                const theta = k * 0.5;
                const dest = destOnCircle(cx, cz, r, theta);
                place(run, cx, 0.85, cz);
                run.engine.intentSystem.setIntent(run.player.id,
                    { type: 'moveTo', position: { x: dest.x, y: 0.85, z: dest.z } });
                const p0 = { ...run.player.transform.position };
                run.engine.update(1 / 60);
                const p1 = run.player.transform.position;
                const v = { x: p1.x - p0.x, z: p1.z - p0.z };
                const d = { x: dest.x - p0.x, z: dest.z - p0.z };
                const lv = Math.hypot(v.x, v.z), ld = Math.hypot(d.x, d.z);
                if (!(lv > 1e-9)) { still++; continue; }
                const cos = Math.max(-1, Math.min(1, (v.x * d.x + v.z * d.z) / (lv * ld)));
                const err = Math.acos(cos) / RAD;
                errors.push(err);
                const q = Math.floor(theta / 90) % 4;
                quadMax[q] = Math.max(quadMax[q], err);
                if (err > worst.err) worst = { theta, err };
                if (cos <= 0) badDot++;
                if (!(Math.hypot(p1.x - dest.x, p1.z - dest.z) < ld - 1e-9)) badProgress++;
            }
            const sorted = [...errors].sort((a, b) => a - b);
            const quantile = (q) => sorted[Math.min(sorted.length - 1, Math.ceil(q * sorted.length) - 1)];
            const mean = errors.reduce((a, b) => a + b, 0) / errors.length;
            check('circle: all 720 first steps serve the new destination, none stall',
                errors.length === 720 && still === 0 && badDot === 0 && badProgress === 0,
                `valid=${errors.length} still=${still} dotFail=${badDot} progressFail=${badProgress}`);
            // Mean bound accounts for local movement awareness (§34):
            // this circle passes within 1 m of the 1.17 m ramp face for
            // ~half its thetas, where shaping up to AWARENESS_MAX_DEG is
            // intended. The max bound is unchanged: awareness never
            // exceeds the axis-snap envelope it operates inside.
            check('circle: error stays inside the axis-snap envelope with small mean',
                worst.err < 45 && mean < 20,
                `mean=${mean.toFixed(2)}deg p95=${quantile(0.95).toFixed(2)}deg max=${worst.err.toFixed(2)}deg at ${worst.theta.toFixed(1)}deg`);
            check('circle: no quadrant bias, no dead zones at the axes',
                quadMax.every((m) => m < 45) && Math.max(...quadMax) - Math.min(...quadMax) < 15,
                `quadMax=${quadMax.map((m) => m.toFixed(1)).join('/')}`);
            run.input.detach();
        }
        // -- lane A2: explicit wraparound sequence across 0 degrees --
        {
            const run = boot();
            const cx = -0.5, cz = 3.0;
            let ok = true;
            for (const theta of [359, 1]) {
                place(run, cx, 0.85, cz);
                const dest = destOnCircle(cx, cz, 0.6, theta);
                run.engine.intentSystem.setIntent(run.player.id,
                    { type: 'moveTo', position: { x: dest.x, y: 0.85, z: dest.z } });
                const p0 = { ...run.player.transform.position };
                run.engine.update(1 / 60);
                const p1 = run.player.transform.position;
                const v = { x: p1.x - p0.x, z: p1.z - p0.z };
                const d = { x: dest.x - p0.x, z: dest.z - p0.z };
                const lv = Math.hypot(v.x, v.z);
                ok = ok && lv > 1e-9
                    && (v.x * d.x + v.z * d.z) / (lv * Math.hypot(d.x, d.z)) > 0;
            }
            check('wraparound 359deg -> 1deg serves both sides of zero', ok);
            run.input.detach();
        }
        // -- lanes CW / CCW / hammer: 30-CPS circular chase accounting --
        const driveCircleChase = (run, dests, commands) => {
            const rep = { generated: 0, consumed: 0, replaced: 0, stale: 0, backward: 0, maxPending: 0, updateNs: [] };
            let latest = null;
            let prevTarget = 'null';
            for (let s = 0; s < commands * 2 + 4; s++) {
                if (s % 2 === 0 && rep.generated < commands) {
                    const d = dests[(s / 2) % dests.length];
                    run.engine.intentSystem.setIntent(run.player.id,
                        { type: 'moveTo', position: { x: d.x, y: run.player.transform.position.y, z: d.z } });
                    rep.generated++;
                    latest = d;
                }
                if (run.engine.intentSystem.getIntent(run.player.id) !== null) rep.maxPending = 1;
                const hadIntent = run.engine.intentSystem.getIntent(run.player.id) !== null;
                const pre = { ...run.player.transform.position };
                const t0 = process.hrtime.bigint();
                run.engine.update(1 / 60);
                rep.updateNs.push(Number(process.hrtime.bigint() - t0));
                if (hadIntent && run.engine.intentSystem.getIntent(run.player.id) === null) rep.consumed++;
                const post = run.player.transform.position;
                const t = run.player.components.movement?.target ?? null;
                const tj = JSON.stringify(t);
                if (tj !== prevTarget && t !== null) rep.replaced++;
                prevTarget = tj;
                if (t !== null && latest !== null
                    && (Math.abs(t.x - latest.x) > 1e-12 || Math.abs(t.z - latest.z) > 1e-12)) rep.stale++;
                const v = { x: post.x - pre.x, z: post.z - pre.z };
                if (t !== null && Math.hypot(v.x, v.z) > 1e-12
                    && v.x * (t.x - pre.x) + v.z * (t.z - pre.z) < -1e-9) rep.backward++;
            }
            return { rep, latest };
        };
        const chaseSettled = (run) => {
            for (let i = 0; i < 200; i++) run.engine.update(1 / 60);
            const p = run.player.transform.position;
            const sup = run.world.resolveSupport(p.x, p.z, p.y - 0.85);
            return { p, sup };
        };
        const updateCost = (ns) => {
            const s = [...ns].sort((a, b) => a - b);
            const q = (f) => s[Math.min(s.length - 1, Math.ceil(f * s.length) - 1)];
            return `median=${(q(0.5) / 1000).toFixed(1)}us p95=${(q(0.95) / 1000).toFixed(1)}us max=${(q(1) / 1000).toFixed(1)}us budget=16666.7us`;
        };
        for (const [name, dests, commands] of [
            ['clockwise', Array.from({ length: 180 }, (_, k) => destOnCircle(-0.5, 3.0, 0.6, -2 * k)), 180],
            ['counter-clockwise', Array.from({ length: 180 }, (_, k) => destOnCircle(-0.5, 3.0, 0.6, 2 * k)), 180],
            ['opposite-hammer', Array.from({ length: 96 }, (_, k) =>
                destOnCircle(-0.5, 3.0, 0.6, [0, 180, 90, 270, 45, 225, 135, 315][k % 8])), 96],
        ]) {
            const run = boot();
            place(run, -0.5, 0.85, 3.0);
            const { rep } = driveCircleChase(run, dests, commands);
            // generated == consumed with at most one pending proves no
            // backlog (no queue); stale == 0 proves newest rules. The
            // replacement count is informational: commands the chase
            // catches in the same step install and arrive without an
            // observable intermediate target.
            check(`30cps ${name}: generated == consumed, one pending max, zero stale`,
                rep.generated === commands && rep.consumed === commands
                && rep.maxPending <= 1 && rep.stale === 0,
                `gen=${rep.generated} con=${rep.consumed} repl=${rep.replaced} pendMax=${rep.maxPending} stale=${rep.stale}`);
            const { p, sup } = chaseSettled(run);
            check(`30cps ${name}: no backward step, chase rests exactly grounded`,
                rep.backward === 0 && sup !== null && Math.abs(p.y - 0.85 - sup.topY) < 1e-6
                && run.player.components.movement?.target === null,
                `backward=${rep.backward} pos=(${p.x.toFixed(2)},${p.z.toFixed(2)}) ${updateCost(rep.updateNs)}`);
            run.input.detach();
        }
        // -- deterministic replay: the same chase twice is identical --
        {
            const replay = () => {
                const run = boot();
                place(run, -0.5, 0.85, 3.0);
                const dests = Array.from({ length: 180 }, (_, k) => destOnCircle(-0.5, 3.0, 0.6, -2 * k));
                const { rep } = driveCircleChase(run, dests, 180);
                const { p } = chaseSettled(run);
                const sig = JSON.stringify([p, rep.generated, rep.consumed, rep.replaced, rep.stale, rep.backward]);
                run.input.detach();
                return sig;
            };
            const first = replay(), second = replay();
            check('circular chase replays deterministically', first === second,
                `a=${first} b=${second}`);
        }
        // -- lane B: full click path around the circle at 30 CPS --
        {
            const run = boot();
            const spots = [];
            for (let k = 0; k < 12; k++) {
                const want = destOnCircle(-0.5, 3.0, 0.6, 30 * k);
                const found = scanHit(run.cam, PIN, run.world, inputModule.resolveWorldHit, 'space',
                    (h) => Math.hypot(h.position.x - want.x, h.position.z - want.z) <= 0.2
                        && run.world.isPoseFree(run.player,
                            { x: h.position.x, y: h.position.y + World.entityHalfHeight(run.player), z: h.position.z }, 0.35),
                    5);
                if (found) spots.push({ px: found.px, py: found.py });
            }
            check('click-circle setup resolves all 12 circle pixels', spots.length === 12, `found=${spots.length}`);
            if (spots.length === 12) {
                place(run, -0.5, 0.85, 3.0);
                let latest = null, stale = 0, pulsed = 0, valid = 0, spatialBad = 0, maxLive = 0;
                for (let s = 0; s < 360; s++) {
                    if (s % 2 === 0) {
                        const spot = spots[(s / 2) % spots.length];
                        stubs.fireAt(spot.px, spot.py);
                        const hit = run.input.lastWorldHit;
                        if (hit !== null) {
                            valid++;
                            latest = hit;
                            const rec = run.pulses.live().find((q) => q.hit === hit) ?? null;
                            if (rec !== null) {
                                pulsed++;
                                if (JSON.stringify(rec.hit.position) !== JSON.stringify(hit.position)) spatialBad++;
                            }
                            maxLive = Math.max(maxLive, run.pulses.live().length);
                        }
                    }
                    run.input.update(); run.engine.update(1 / 60); run.pulses.update(1 / 60);
                    const t = run.player.components.movement?.target ?? null;
                    if (t !== null && latest !== null
                        && (Math.abs(t.x - latest.position.x) > 1e-12 || Math.abs(t.z - latest.position.z) > 1e-12)) stale++;
                }
                check('click-circle 30cps: one click == one ack, newest rules',
                    valid === 180 && pulsed === valid && spatialBad === 0 && stale === 0,
                    `valid=${valid} pulsed=${pulsed} spatialBad=${spatialBad} stale=${stale} maxLive=${maxLive}`);
                for (let i = 0; i < 120; i++) { run.input.update(); run.engine.update(1 / 60); run.pulses.update(1 / 60); }
                const drained = run.pulses.live().length === 0;
                for (let i = 0; i < 400; i++) { run.input.update(); run.engine.update(1 / 60); run.pulses.update(1 / 60); }
                const p = run.player.transform.position;
                const sup = run.world.resolveSupport(p.x, p.z, p.y - 0.85);
                check('click-circle settles grounded with pulses drained',
                    drained && sup !== null && Math.abs(p.y - 0.85 - sup.topY) < 1e-6,
                    `drained=${drained} pos=(${p.x.toFixed(2)},${p.z.toFixed(2)})`);
            }
            run.input.detach();
        }
        // -- geometry fans: wedge, mesa, and a mixed wall boundary --
        {
            const run = boot();
            place(run, -1, 1.85, 0);
            let ok = true;
            for (let k = 0; k < 8; k++) {
                const dest = { x: -1 + 0.5 * Math.cos(k * Math.PI / 4), z: 0.5 * Math.sin(k * Math.PI / 4) };
                place(run, -1, 1.85, 0);
                run.engine.intentSystem.setIntent(run.player.id,
                    { type: 'moveTo', position: { x: dest.x, y: 1.85, z: dest.z } });
                const p0 = { ...run.player.transform.position };
                run.engine.update(1 / 60);
                const p1 = run.player.transform.position;
                const moved = Math.hypot(p1.x - p0.x, p1.z - p0.z) > 1e-9;
                const feet1 = p1.y - 0.85;
                const sup1 = run.world.resolveSupport(p1.x, p1.z, feet1);
                // Served (toward dest) or refused in place with support
                // intact — never snapped, never fallen.
                const served = moved && (p1.x - p0.x) * (dest.x - p0.x) + (p1.z - p0.z) * (dest.z - p0.z) > 0;
                const held = !moved && Math.abs(feet1 - 1.0) < 1e-9 && sup1?.sourceId === 'ramp-1';
                ok = ok && (served || held);
            }
            check('wedge fan: every sample served or held with support intact', ok);
            run.input.detach();
        }
        {
            const run = boot();
            let ok = true;
            for (let k = 0; k < 8; k++) {
                const dest = { x: 4.3 + 0.5 * Math.cos(k * Math.PI / 4), z: -1.2 + 0.5 * Math.sin(k * Math.PI / 4) };
                place(run, 4.3, 2.85, -1.2);
                run.engine.intentSystem.setIntent(run.player.id,
                    { type: 'moveTo', position: { x: dest.x, y: 2.85, z: dest.z } });
                const p0 = { ...run.player.transform.position };
                run.engine.update(1 / 60);
                const p1 = run.player.transform.position;
                const v = { x: p1.x - p0.x, z: p1.z - p0.z };
                const d = { x: dest.x - p0.x, z: dest.z - p0.z };
                const lv = Math.hypot(v.x, v.z);
                ok = ok && lv > 1e-9 && (v.x * d.x + v.z * d.z) / (lv * Math.hypot(d.x, d.z)) > 0
                    && Math.hypot(p1.x - dest.x, p1.z - dest.z) < Math.hypot(p0.x - dest.x, p0.z - dest.z) - 1e-9;
            }
            check('mesa fan: all 8 first steps serve the new destination', ok);
            run.input.detach();
        }
        {
            const run = boot();
            let ok = true;
            for (let k = 0; k < 8; k++) {
                const dest = { x: -5.0 + 0.4 * Math.cos(k * Math.PI / 4), z: -3.3 + 0.4 * Math.sin(k * Math.PI / 4) };
                place(run, -5.0, 0.85, -3.3);
                run.engine.intentSystem.setIntent(run.player.id,
                    { type: 'moveTo', position: { x: dest.x, y: 0.85, z: dest.z } });
                const p0 = { ...run.player.transform.position };
                run.engine.update(1 / 60);
                const p1 = run.player.transform.position;
                const moved = Math.hypot(p1.x - p0.x, p1.z - p0.z) > 1e-9;
                if (moved) {
                    const dot = (p1.x - p0.x) * (dest.x - p0.x) + (p1.z - p0.z) * (dest.z - p0.z);
                    ok = ok && dot > 0;
                } else {
                    // Refused: exactly where placed, still grounded.
                    ok = ok && p1.x === p0.x && p1.z === p0.z
                        && Math.abs(p1.y - 0.85 - (run.world.resolveSupport(p1.x, p1.z, 0)?.topY ?? 999)) < 1e-9;
                }
            }
            check('wall-boundary fan: valid served, rejected held, never clipped', ok);
            run.input.detach();
        }
    } finally {
        stubs.restore();
    }
}

// ---- 29. reachable click resolution: go as far as the world allows ------------------------------------------------
// A world click means "move as far as legitimately possible toward
// here", resolved by world.resolveFurthestReachable along the direct
// A -> D approach with the same support/collision/stride law real
// steps obey. The pulse stays at the REQUESTED hit; movement takes the
// RESOLVED point. Sky/UI clicks stay commandless (case B).

{
    const inputModule = await import('../../src/space/geometry/input.js');
    const pulseModule = await import('../../src/space/geometry/clickResponse.js');
    const { ClickPulseList } = pulseModule;
    const stubs = makeClickStubs();
    const PIN = { x: -5, y: 0.85, z: 0 };
    const rect = { left: 0, top: 0, width: 960, height: 600 };
    const boot = () => {
        const { world, engine, player } = buildEngine4();
        const pulses = new ClickPulseList();
        const seen = [];
        const cam = new Camera({ smoothing: 0 });
        cam.setViewport(960, 600);
        cam.follow(player.transform.position);
        const input = new inputModule.InputSystem({
            getPlayer: () => player,
            world,
            intentSystem: engine.intentSystem,
            interactionSystem: engine.interactionSystem,
            observation: (r) => seen.push(r),
            onWorldHit: (hit) => pulses.add(hit),
            camera: cam,
            canvas: stubs.canvas,
            getCameraTarget: () => ({ ...PIN }),
        });
        input.attach();
        engine.observationSystem.subscribe('*', (r) => seen.push(r));
        return { world, engine, player, pulses, seen, cam, input };
    };
    const place = (run, x, y, z) => {
        run.player.transform.position = { x, y, z };
        run.engine.movementSystem.stop(run.player);
        run.engine.intentSystem.clearIntent(run.player.id);
    };
    // First pixel whose ray projects outside the footprint (case-A
    // directional click), optionally filtered by ground position.
    const scanOutside = (run, extra = null) => {
        for (let px = 0; px < 960; px += 20) {
            for (let py = 0; py < 600; py += 20) {
                const ray = screenRay(run.cam, PIN, rect, px, py);
                if (!ray || ray.direction.y >= -1e-9) continue;
                if (inputModule.resolveWorldHit(ray, run.world) !== null) continue;
                const t = -ray.origin.y / ray.direction.y;
                if (!(t >= 0)) continue;
                const g = { x: ray.origin.x + ray.direction.x * t, z: ray.origin.z + ray.direction.z * t };
                if (containsPoint(run.world.space.footprint, g.x, g.z)) continue;
                if (extra && !extra(g)) continue;
                return { px, py, g };
            }
        }
        return null;
    };
    const onSegment = (a, r, d) => Math.abs((r.x - a.x) * (d.z - a.z) - (r.z - a.z) * (d.x - a.x))
        < 1e-6 * (Math.hypot(d.x - a.x, d.z - a.z) + 1);
    try {
        // -- proof 1: click into the west wall approaches the boundary --
        {
            const run = boot();
            const spot = scanOutside(run, (g) => g.x < -6);
            check('setup finds a beyond-west-wall click', spot !== null, JSON.stringify(spot?.g));
            if (spot) {
                stubs.fireAt(spot.px, spot.py);
                const res = run.input.lastResolvedDestination;
                check('wall click commands the boundary fallback',
                    run.engine.intentSystem.getIntent(run.player.id)?.type === 'moveTo' && res !== null
                    && res.x > -5.7 && res.x < -5.2 && run.input.invalidClickCount === 0,
                    `resolved=${JSON.stringify(res)}`);
                for (let i = 0; i < 400; i++) { run.input.update(); run.engine.update(1 / 60); }
                const p = run.player.transform.position;
                const sup = run.world.resolveSupport(p.x, p.z, p.y - 0.85);
                check('actor stands at the wall boundary on exact support',
                    Math.abs(p.x - res.x) < 0.15 && p.y === 0.85 && sup?.sourceId === 'space'
                    && run.seen.some((r) => r.category === 'movement' && r.type === 'arrived'),
                    `pos=(${p.x.toFixed(2)},${p.z.toFixed(2)})`);
            }
            run.input.detach();
        }
        // -- proof 2: south-face approach stops before the mesa --
        // The actor stations south-east (approach crosses no ramp), so
        // the straight line meets the mesa's south face, not its top:
        // resolution stops at the face; the actor arrives, never inside.
        {
            const run = boot();
            place(run, 4.5, 0.85, 3.0);
            const found = scanHit(run.cam, PIN, run.world, inputModule.resolveWorldHit, 'space',
                (h) => h.position.x > 3 && h.position.x < 4.5 && h.position.z > -1 && h.position.z < 1, 10);
            check('setup finds a mesa-interior floor resolve', found !== null, JSON.stringify(found?.hit));
            if (found) {
                const a = { ...run.player.transform.position };
                stubs.fireAt(found.px, found.py);
                const res = run.input.lastResolvedDestination;
                check('blocked-volume hit resolves forward along the approach',
                    res !== null && onSegment(a, res, found.hit.position)
                    && res.z > 2.0 && res.z < 2.6,
                    `hit=(${found.hit.position.x.toFixed(2)},${found.hit.position.z.toFixed(2)}) res=${JSON.stringify(res)}`);
                for (let i = 0; i < 400; i++) { run.input.update(); run.engine.update(1 / 60); }
                const p = run.player.transform.position;
                const sup = run.world.resolveSupport(p.x, p.z, p.y - 0.85);
                check('actor arrives before the face, never inside',
                    Math.hypot(p.x - res.x, p.z - res.z) < 0.15 && p.y === 0.85 && sup?.sourceId === 'space'
                    && run.seen.some((r) => r.category === 'movement' && r.type === 'arrived'),
                    `pos=(${p.x.toFixed(2)},${p.z.toFixed(2)})`);
            }
            run.input.detach();
        }
        // -- proof 3: click beyond the room walks to the met boundary --
        // Whichever wall the straight approach meets first (here south
        // or west depending on the pixel), the actor arrives at that
        // boundary point — direction preserved, never frozen.
        {
            const run = boot();
            const spot = scanOutside(run, (g) => g.z < -4);
            check('setup finds a beyond-room click', spot !== null, JSON.stringify(spot?.g));
            if (spot) {
                const a = { ...run.player.transform.position };
                stubs.fireAt(spot.px, spot.py);
                const res = run.input.lastResolvedDestination;
                const req = run.input.lastWorldHit;
                check('outside click resolves on the outward approach',
                    req !== null && res !== null && onSegment(a, res, req.position)
                    && run.world.inBounds({ x: res.x, y: 0.85, z: res.z }, 0),
                    `req=(${req.position.x.toFixed(1)},${req.position.z.toFixed(1)}) res=${JSON.stringify(res)}`);
                for (let i = 0; i < 400; i++) { run.input.update(); run.engine.update(1 / 60); }
                const p = run.player.transform.position;
                const sup = run.world.resolveSupport(p.x, p.z, p.y - 0.85);
                check('approach stops at the met boundary, grounded exact',
                    Math.hypot(p.x - res.x, p.z - res.z) < 0.15 && p.y === 0.85 && sup?.sourceId === 'space'
                    && run.seen.some((r) => r.category === 'movement' && r.type === 'arrived'),
                    `pos=(${p.x.toFixed(2)},${p.z.toFixed(2)})`);
            }
            run.input.detach();
        }
        // -- proof 5: mesa top without a route arrives low, never snaps --
        {
            const run = boot();
            place(run, -1, 0.85, 2.8);
            const found = scanHit(run.cam, PIN, run.world, inputModule.resolveWorldHit, 'mesa-4', null, 10);
            check('setup finds a mesa-top pixel from south floor', found !== null, JSON.stringify(found?.hit));
            if (found) {
                stubs.fireAt(found.px, found.py);
                const req = run.input.lastWorldHit, res = run.input.lastResolvedDestination;
                // RE-RECORDED under "click freely" (2026-11-04): was
                // "unrouted height resolves short of the top". Ramp descent
                // nodes + support threading now route floor -> ramp low end
                // -> mesa top, so the click resolves to the hit itself.
                check('routed height resolves exactly to the requested top',
                    req !== null && res !== null
                    && res.x === req.position.x && res.z === req.position.z
                    && run.engine.intentSystem.getIntent(run.player.id)?.type === 'moveTo',
                    `hitY=${req.position.y} res=${JSON.stringify(res)}`);
                let maxY = run.player.transform.position.y;
                for (let i = 0; i < 300; i++) {
                    run.input.update(); run.engine.update(1 / 60);
                    maxY = Math.max(maxY, run.player.transform.position.y);
                }
                const p = run.player.transform.position;
                const sup = run.world.resolveSupport(p.x, p.z, p.y - 0.85);
                // RE-RECORDED (2026-11-04): was "approach stays low"
                // (maxY < 1.0). Now climbs the ramp and settles within
                // arrival of the requested top, never above it.
                check('climbs the ramp to the top with exact support, settling sanely',
                    maxY <= req.position.y + 0.85 + 1e-6 && sup !== null && Math.abs(p.y - 0.85 - sup.topY) < 1e-6
                    && Math.hypot(p.x - req.position.x, p.z - req.position.z) <= 0.15
                    && run.engine.movementSystem.isMoving(run.player) === false,
                    `maxY=${maxY.toFixed(2)} pos=(${p.x.toFixed(2)},${p.z.toFixed(2)}) on=${sup?.sourceId}`);
            }
            run.input.detach();
        }
        // -- proof 6: wedge-routed mesa click arrives exactly via click path --
        {
            const run = boot();
            const found = scanHit(run.cam, PIN, run.world, inputModule.resolveWorldHit, 'mesa-4', null, 10);
            check('setup finds a mesa pixel from spawn', found !== null, JSON.stringify(found?.hit));
            if (found) {
                stubs.fireAt(found.px, found.py);
                const req = run.input.lastWorldHit, res = run.input.lastResolvedDestination;
                const intent = run.engine.intentSystem.getIntent(run.player.id);
                check('continuous route resolves exactly to the requested hit',
                    req !== null && res !== null && res.x === req.position.x && res.z === req.position.z
                    && intent?.type === 'moveTo' && intent.position.x === req.position.x
                    && run.pulses.live()[0]?.hit === req,
                    `res=${JSON.stringify(res)}`);
                for (let i = 0; i < 900; i++) { run.input.update(); run.engine.update(1 / 60); run.pulses.update(1 / 60); }
                const p = run.player.transform.position;
                const sup = run.world.resolveSupport(p.x, p.z, p.y - 0.85);
                // Arrival radius may stop the walk within 0.1 XZ of the
                // clicked point — on the incline that means resting on
                // exact ramp support just short of the joint, which is
                // the contract working, not a shortfall.
                check('click-path mesa walk arrives on continuous support at the destination',
                    (sup?.sourceId === 'ramp-1' || sup?.sourceId === 'mesa-4')
                    && Math.abs(p.y - 0.85 - sup.topY) < 1e-6
                    && Math.hypot(p.x - req.position.x, p.z - req.position.z) <= 0.15
                    && run.engine.movementSystem.isMoving(run.player) === false,
                    `pos=(${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}) on=${sup?.sourceId}`);
            }
            run.input.detach();
        }
        // -- proof 7: obstruction then immediate redirect, no stuck state --
        {
            const run = boot();
            const spot = scanOutside(run, (g) => g.x < -6);
            const east = scanHit(run.cam, PIN, run.world, inputModule.resolveWorldHit, 'space',
                (h) => Math.hypot(h.position.x, h.position.z - 2.5) <= 0.3
                    && run.world.isPoseFree(run.player,
                        { x: h.position.x, y: h.position.y + World.entityHalfHeight(run.player), z: h.position.z }, 0.35),
                10);
            check('setup finds wall-outside and eastern floor pixels',
                spot !== null && east !== null, JSON.stringify([spot?.g, east?.hit]));
            if (spot && east) {
                stubs.fireAt(spot.px, spot.py);
                for (let i = 0; i < 100; i++) { run.input.update(); run.engine.update(1 / 60); }
                const p0 = { ...run.player.transform.position };
                stubs.fireAt(east.px, east.py);
                const hit = run.input.lastWorldHit;
                const pBefore = { ...run.player.transform.position };
                run.input.update(); run.engine.update(1 / 60);
                const p1 = run.player.transform.position;
                const v = { x: p1.x - pBefore.x, z: p1.z - pBefore.z };
                const d = { x: hit.position.x - pBefore.x, z: hit.position.z - pBefore.z };
                const lv = Math.hypot(v.x, v.z);
                const cos = lv > 0 ? (v.x * d.x + v.z * d.z) / (lv * Math.hypot(d.x, d.z)) : -2;
                check('redirect after obstruction is immediate',
                    cos > 0.7 && Math.hypot(p1.x - hit.position.x, p1.z - hit.position.z)
                        < Math.hypot(pBefore.x - hit.position.x, pBefore.z - hit.position.z) - 1e-9,
                    `from=(${p0.x.toFixed(2)},${p0.z.toFixed(2)}) cos=${cos.toFixed(3)}`);
                for (let i = 0; i < 600; i++) { run.input.update(); run.engine.update(1 / 60); }
                const p = run.player.transform.position;
                check('redirected walk settles sanely',
                    run.engine.movementSystem.isMoving(run.player) === false
                    && Math.abs(p.y - 0.85 - (run.world.resolveSupport(p.x, p.z, p.y - 0.85)?.topY ?? 999)) < 1e-6,
                    `pos=(${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)})`);
            }
            run.input.detach();
        }
        // -- freeze sequence: valid -> sky -> fallback -> valid, never stuck --
        {
            const run = boot();
            // Eastern floor (far enough for a 20-step walk); any earned
            // intent — exact or fallback — drives the sequence.
            const floor = scanHit(run.cam, PIN, run.world, inputModule.resolveWorldHit, 'space',
                (h) => h.position.x > -3.5, 10);
            const stone = scanHit(run.cam, PIN, run.world, inputModule.resolveWorldHit, 'mesa-4',
                (h) => Math.abs(h.position.x - 3.5) < 0.15 && Math.abs(h.position.z) < 0.15, 10);
            check('freeze setup finds floor and stone pixels', floor !== null && stone !== null);
            if (floor && stone) {
                stubs.fireAt(floor.px, floor.py);
                for (let i = 0; i < 20; i++) { run.input.update(); run.engine.update(1 / 60); }
                const walking = run.engine.movementSystem.isMoving(run.player);
                const intentBefore = JSON.stringify(run.engine.intentSystem.getIntent(run.player.id));
                // Case B mid-walk: sky preserves the in-flight command.
                const realCam = run.input.camera, realTarget = run.input.getCameraTarget;
                run.input.camera = {
                    position: { x: -5, y: 1, z: 8 }, fovY: 0.9, viewportWidth: 960, viewportHeight: 600,
                    orbit() {}, returnHome() {},
                };
                run.input.getCameraTarget = () => ({ x: -5, y: 5, z: 0 });
                stubs.fireAt(480, 300);
                run.input.camera = realCam; run.input.getCameraTarget = realTarget;
                check('sky click mid-walk preserves the in-flight command',
                    walking && JSON.stringify(run.engine.intentSystem.getIntent(run.player.id)) === intentBefore
                    && run.input.lastWorldHit === null && run.input.invalidClickCount === 1,
                    `moving=${run.engine.movementSystem.isMoving(run.player)}`);
                // Fallback replaces; then a valid click replaces the fallback.
                stubs.fireAt(stone.px, stone.py);
                const afterStone = run.engine.intentSystem.getIntent(run.player.id);
                const stoneRes = run.input.lastResolvedDestination;
                for (let i = 0; i < 20; i++) { run.input.update(); run.engine.update(1 / 60); }
                stubs.fireAt(floor.px, floor.py);
                const afterFloor = run.engine.intentSystem.getIntent(run.player.id);
                check('fallback then valid click each replace cleanly, no stale state',
                    afterStone?.type === 'moveTo' && afterStone.position.x === stoneRes.x
                    && afterFloor?.type === 'moveTo'
                    && (afterFloor.position.x !== afterStone.position.x
                        || afterFloor.position.z !== afterStone.position.z),
                    `stone=${JSON.stringify(afterStone?.position)} floor=${JSON.stringify(afterFloor?.position)}`);
                for (let i = 0; i < 600; i++) { run.input.update(); run.engine.update(1 / 60); }
                const p = run.player.transform.position;
                const sup = run.world.resolveSupport(p.x, p.z, p.y - 0.85);
                check('sequence ends settled and exactly supported',
                    run.engine.movementSystem.isMoving(run.player) === false && sup !== null
                    && Math.abs(p.y - 0.85 - sup.topY) < 1e-6,
                    `pos=(${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}) on=${sup?.sourceId}`);
            }
            run.input.detach();
        }
        // -- obstructed circle: resolution law at 16 wall-side angles --
        // Stationed by the west wall, half the circle points outside or
        // into the wall: every sample must resolve on its approach
        // (exact or boundary), stay pose-valid, and leave nothing valid
        // just beyond the boundary.
        {
            const run = boot();
            place(run, -5.0, 0.85, -3.3);
            const halfH = World.entityHalfHeight(run.player);
            const validPose = (x, z, topY) => run.world.isPoseFree(run.player,
                { x, y: topY + halfH, z }, 0.35);
            let lawOk = true, tightOk = true;
            for (let k = 0; k < 16; k++) {
                const theta = (k / 16) * Math.PI * 2;
                const dest = { x: -5.0 + 0.5 * Math.cos(theta), z: -3.3 + 0.5 * Math.sin(theta) };
                const R = run.world.resolveFurthestReachable(run.player, dest, { actorRadius: 0.35 });
                if (!R) { lawOk = false; continue; }
                const a = { x: -5.0, z: -3.3 };
                const segLen = Math.hypot(dest.x - a.x, dest.z - a.z);
                lawOk = lawOk && onSegment(a, R, dest)
                    && Math.hypot(R.x - a.x, R.z - a.z) <= segLen + 1e-9
                    && validPose(R.x, R.z, R.topY);
                const exact = Math.hypot(R.x - dest.x, R.z - dest.z) < 1e-9;
                if (!exact) {
                    // One stride past R toward D must already be invalid
                    // (support jump or pose), proving boundary tightness.
                    const ux = (dest.x - a.x) / segLen, uz = (dest.z - a.z) / segLen;
                    const bx = R.x + ux * 0.06, bz = R.z + uz * 0.06;
                    const sb = run.world.resolveSupportWithin(bx, bz, R.topY, 0.12);
                    const beyondOk = sb === null || Math.abs(sb.topY - R.topY) > 0.12
                        || !validPose(bx, bz, sb !== null && Math.abs(sb.topY - R.topY) <= 0.12 ? sb.topY : R.topY);
                    tightOk = tightOk && beyondOk;
                }
            }
            check('obstructed circle: every sample resolves on-approach and pose-valid', lawOk);
            check('obstructed circle: boundaries are tight, nothing valid just beyond', tightOk);
            run.input.detach();
        }
        // -- 30cps mixed wall/stone/floor/wedge stress: bounded, no poison --
        {
            const run = boot();
            const west = scanOutside(run, (g) => g.x < -6);
            const stone = scanHit(run.cam, PIN, run.world, inputModule.resolveWorldHit, 'mesa-4',
                (h) => Math.abs(h.position.x - 3.5) < 0.15 && Math.abs(h.position.z) < 0.15, 10);
            const floorE = scanHit(run.cam, PIN, run.world, inputModule.resolveWorldHit, 'space',
                (h) => h.position.x > -3.5, 10);
            const wedge = scanHit(run.cam, PIN, run.world, inputModule.resolveWorldHit, 'ramp-1', null, 10);
            check('mixed-stress setup finds wall/stone/floor/wedge pixels',
                west !== null && stone !== null && floorE !== null && wedge !== null,
                JSON.stringify([west?.g, stone?.hit, floorE?.hit, wedge?.hit]));
            if (west && stone && floorE && wedge) {
                const pixels = [
                    [west.px, west.py], [stone.px, stone.py],
                    [floorE.px, floorE.py], [wedge.px, wedge.py],
                ];
                let latest = null, stale = 0, moveTo = 0, refused = 0, seq = 0;
                const refuseReasons = new Set();
                for (let s = 0; s < 180; s++) {
                    if (s % 2 === 0) {
                        const [px, py] = pixels[(s / 2) % pixels.length];
                        stubs.fireAt(px, py);
                        if (run.input.lastWorldHit !== null) {
                            latest = run.input.lastResolvedDestination;
                            if (run.engine.intentSystem.getIntent(run.player.id)?.type === 'moveTo') moveTo++;
                            else {
                                // Collapsed resolutions refuse instead of
                                // commanding a self-move (fake arrival):
                                // accounted, reasoned, never poison.
                                refused++;
                                refuseReasons.add(run.input.lastInvalidClickReason);
                            }
                        }
                        seq++;
                    }
                    run.input.update(); run.engine.update(1 / 60); run.pulses.update(1 / 60);
                    const t = run.player.components.movement?.target ?? null;
                    if (t !== null && latest !== null
                        && (Math.abs(t.x - latest.x) > 1e-12 || Math.abs(t.z - latest.z) > 1e-12)) stale++;
                }
                check('mixed 30cps: every click commands or refuses, newest rules, none poison',
                    seq === 90 && moveTo + refused === 90 && refused > 0 && stale === 0
                    && [...refuseReasons].every((r) => r === 'collapsed' || r === 'unreachable'),
                    `clicks=${seq} moveTo=${moveTo} refused=${refused} stale=${stale} reasons=${[...refuseReasons]}`);
                for (let i = 0; i < 600; i++) { run.input.update(); run.engine.update(1 / 60); run.pulses.update(1 / 60); }
                const p = run.player.transform.position;
                const sup = run.world.resolveSupport(p.x, p.z, p.y - 0.85);
                check('mixed stress settles exactly supported with a terminal report',
                    run.engine.movementSystem.isMoving(run.player) === false && sup !== null
                    && Math.abs(p.y - 0.85 - sup.topY) < 1e-6
                    && run.seen.some((r) => r.category === 'movement' && (r.type === 'arrived' || r.type === 'blocked')),
                    `pos=(${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}) on=${sup?.sourceId}`);
            }
            run.input.detach();
        }
        // -- save/load mid-approach resumes the same boundary walk --
        {
            const run = boot();
            const spot = scanOutside(run, (g) => g.x < -6);
            check('approach-save setup finds the wall click', spot !== null);
            if (spot) {
                stubs.fireAt(spot.px, spot.py);
                for (let i = 0; i < 30; i++) { run.input.update(); run.engine.update(1 / 60); }
                const snap = serializeWorld(run.world, makeStores().entities);
                const rebuilt = buildWorld(JSON.parse(JSON.stringify(snap)));
                run.input.detach();
                // Second rig over the rebuilt world, same stubs/pixels.
                const worldB = rebuilt.world, playerB = rebuilt.player;
                const engineB = new Engine(worldB);
                registerGameInteractions(engineB.interactionSystem);
                const seenB = [];
                const camB = new Camera({ smoothing: 0 });
                camB.setViewport(960, 600);
                camB.follow(playerB.transform.position);
                const inputB = new inputModule.InputSystem({
                    getPlayer: () => playerB,
                    world: worldB,
                    intentSystem: engineB.intentSystem,
                    interactionSystem: engineB.interactionSystem,
                    observation: (r) => seenB.push(r),
                    onWorldHit: () => {},
                    camera: camB,
                    canvas: stubs.canvas,
                    getCameraTarget: () => ({ ...PIN }),
                });
                inputB.attach();
                stubs.fireAt(spot.px, spot.py);
                const intentB = engineB.intentSystem.getIntent(playerB.id);
                for (let i = 0; i < 400; i++) {
                    run.engine.update(1 / 60);
                    engineB.update(1 / 60);
                }
                const pa = run.world.getEntity('player').transform.position;
                const pb = worldB.getEntity('player').transform.position;
                const supA = run.world.resolveSupport(pa.x, pa.z, pa.y - 0.85);
                const supB = worldB.resolveSupport(pb.x, pb.z, pb.y - 0.85);
                // Same re-click from the snapshotted state walks the same
                // boundary approach: finals agree within one march stride
                // (re-resolution from a moved start re-phases the march
                // grid), both exactly supported.
                check('re-clicked boundary walk resumes equivalently after save/load',
                    intentB?.type === 'moveTo'
                    && Math.hypot(pa.x - pb.x, pa.z - pb.z) < 0.06
                    && supA !== null && supB !== null
                    && Math.abs(pa.y - 0.85 - supA.topY) < 1e-6
                    && Math.abs(pb.y - 0.85 - supB.topY) < 1e-6,
                    `live=(${pa.x.toFixed(2)},${pa.z.toFixed(2)}) loaded=(${pb.x.toFixed(2)},${pb.z.toFixed(2)})`);
                inputB.detach();
            }
        }
        // -- probe cost: bounded march, deterministic, reported not gated --
        {
            const run = boot();
            const t0 = process.hrtime.bigint();
            const R1 = run.world.resolveFurthestReachable(run.player, { x: -50, z: -40 }, { actorRadius: 0.35 });
            const ns1 = Number(process.hrtime.bigint() - t0);
            const R2 = run.world.resolveFurthestReachable(run.player, { x: -50, z: -40 }, { actorRadius: 0.35 });
            check('longest march resolves deterministically within microsecond budget',
                R1 !== null && JSON.stringify(R1) === JSON.stringify(R2),
                `cost=${(ns1 / 1000).toFixed(1)}us R=(${R1.x.toFixed(2)},${R1.z.toFixed(2)})`);
            run.input.detach();
        }
    } finally {
        stubs.restore();
    }
}

// ---- 30. local detour routes: short way around, latest still wins -------------------------------------------------
// Click-to-move only: when the direct march breaks but a short local
// sidestep reconnects (both legs marching exactly under canonical
// collision/support law), the click commands [waypoint, final] and
// input advances legs as waypoints are reached. V1 builds at most one
// intermediate waypoint, stays within 1.5 of the break, and never
// searches the room. Steering and interact cancel routes outright.

{
    const inputModule = await import('../../src/space/geometry/input.js');
    const pulseModule = await import('../../src/space/geometry/clickResponse.js');
    const { ClickPulseList } = pulseModule;
    const stubs = makeClickStubs();
    const PIN = { x: -5, y: 0.85, z: 0 };
    const boot = () => {
        const { world, engine, player } = buildEngine4();
        const pulses = new ClickPulseList();
        const seen = [];
        const cam = new Camera({ smoothing: 0 });
        cam.setViewport(960, 600);
        cam.follow(player.transform.position);
        const input = new inputModule.InputSystem({
            getPlayer: () => player,
            world,
            intentSystem: engine.intentSystem,
            interactionSystem: engine.interactionSystem,
            observation: (r) => seen.push(r),
            onWorldHit: (hit) => pulses.add(hit),
            camera: cam,
            canvas: stubs.canvas,
            getCameraTarget: () => ({ ...PIN }),
        });
        input.attach();
        engine.observationSystem.subscribe('*', (r) => seen.push(r));
        return { world, engine, player, pulses, seen, cam, input };
    };
    const place = (run, x, y, z) => {
        run.player.transform.position = { x, y, z };
        run.engine.movementSystem.stop(run.player);
        run.engine.intentSystem.clearIntent(run.player.id);
    };
    const clickNear = (run, source, dx, dz, tol = 0.15) => {
        const found = scanHit(run.cam, PIN, run.world, inputModule.resolveWorldHit, source,
            (h) => Math.abs(h.position.x - dx) <= tol && Math.abs(h.position.z - dz) <= tol
                && run.world.isPoseFree(run.player,
                    { x: h.position.x, y: h.position.y + World.entityHalfHeight(run.player), z: h.position.z }, 0.35),
            5);
        if (!found) return null;
        stubs.fireAt(found.px, found.py);
        return run.input.lastWorldHit;
    };
    try {
        // -- unit: detour geometry around the standing stone --
        {
            const run = boot();
            place(run, 2.4, 2.85, 1.5);
            const dest = { x: 4.9, z: -1.5 };
            const direct = run.world.resolveFurthestReachable(run.player, dest, { actorRadius: 0.35 });
            check('stone crossing breaks the direct march with a location',
                direct !== null && !direct.exact && direct.blockedAt !== null,
                JSON.stringify(direct));
            const detour = run.world.resolveLocalDetour(run.player, dest, direct, { actorRadius: 0.35 });
            const directLen = Math.hypot(dest.x - 2.4, dest.z - 1.5);
            const chain = detour ? [{ x: 2.4, z: 1.5 }, ...detour, dest] : null;
            const routeLen = chain
                ? chain.slice(1).reduce((acc, p, i) => acc + Math.hypot(p.x - chain[i].x, p.z - chain[i].z), 0)
                : Infinity;
            // Every leg marches exactly under the step acceptance law.
            let allExact = detour !== null;
            if (detour) {
                let px = 2.4, pz = 1.5, feet = 2.0;
                for (const w of [...detour, dest]) {
                    const m = run.world.marchReachable(px, pz, feet, 0.85, run.player, w, { actorRadius: 0.35 });
                    if (!m?.exact) { allExact = false; break; }
                    feet = m.topY; px = w.x; pz = w.z;
                }
            }
            // Tangent entry/exit: no commanded dog-legs.
            let maxTurn = 0;
            if (chain) {
                for (let i = 1; i + 1 < chain.length; i++) {
                    const v1x = chain[i].x - chain[i - 1].x, v1z = chain[i].z - chain[i - 1].z;
                    const v2x = chain[i + 1].x - chain[i].x, v2z = chain[i + 1].z - chain[i].z;
                    const l1 = Math.hypot(v1x, v1z), l2 = Math.hypot(v2x, v2z);
                    if (l1 > 1e-9 && l2 > 1e-9) {
                        maxTurn = Math.max(maxTurn, Math.acos(Math.max(-1, Math.min(1,
                            (v1x * v2x + v1z * v2z) / (l1 * l2)))));
                    }
                }
            }
            // Shortest-wins stays short and local: the bound admits the
            // envelope route but not a room-scale wander. Deterministic
            // FP on fixed geometry — only an algorithm/selection change
            // may move it.
            check('detour is a short canonical envelope route, no dog-legs',
                detour !== null && detour.length >= 1 && allExact
                && routeLen >= directLen && routeLen < directLen + 1.2 && maxTurn < 1.0,
                `n=${detour?.length} routeLen=${routeLen.toFixed(2)} directLen=${directLen.toFixed(2)} maxTurn=${maxTurn.toFixed(2)}`);
            run.input.detach();
        }
        // -- determinism: same search, same answer; centered tie breaks fixed --
        // The working case repeats bit-identically. A centered crossing
        // offers symmetric CW/CCW envelope candidates: both validate,
        // lengths tie, fixed order decides.
        // east-west line through the stone is the honest tie story:
        // every single-via candidate grazes a margin boundary, so all
        // fail and the search deterministically returns null (fallback
        // preserved) — candidate order decides ties, and strict
        // improvement keeps the earliest.
        {
            const run = boot();
            place(run, 2.4, 2.85, 1.5);
            const dest = { x: 4.9, z: -1.5 };
            const direct = run.world.resolveFurthestReachable(run.player, dest, { actorRadius: 0.35 });
            const first = run.world.resolveLocalDetour(run.player, dest, direct, { actorRadius: 0.35 });
            const second = run.world.resolveLocalDetour(run.player, dest, direct, { actorRadius: 0.35 });
            check('detour search is deterministic',
                first !== null && JSON.stringify(first) === JSON.stringify(second),
                `W=${JSON.stringify(first?.[0])}`);
            place(run, 2.5, 2.85, 0);
            const centered = run.world.resolveFurthestReachable(run.player, { x: 4.9, z: 0 }, { actorRadius: 0.35 });
            const tieA = centered && !centered.exact
                ? run.world.resolveLocalDetour(run.player, { x: 4.9, z: 0 }, centered, { actorRadius: 0.35 })
                : 'exact';
            const tieB = centered && !centered.exact
                ? run.world.resolveLocalDetour(run.player, { x: 4.9, z: 0 }, centered, { actorRadius: 0.35 })
                : 'exact';
            // Centered crossings route instead of falling back: the
            // symmetric CW/CCW candidates tie, and the fixed side order
            // (+1 obstacle-left first, strict improvement) decides
            // deterministically. Shortest-wins stays local.
            const tieLen = (r) => [{ x: 2.5, z: 0 }, ...r, { x: 4.9, z: 0 }]
                .slice(1).reduce((acc, p, i, a) => acc + Math.hypot(p.x - a[i].x, p.z - a[i].z), 0);
            check('centered tie routes deterministically and short',
                centered !== null && !centered.exact && Array.isArray(tieA)
                && JSON.stringify(tieA) === JSON.stringify(tieB)
                && tieLen(tieA) < 2.4 + 1.2,
                `n=${tieA?.length} len=${Array.isArray(tieA) ? tieLen(tieA).toFixed(2) : tieA}`);
            run.input.detach();
        }
        // -- click path: route commanded, followed, arrived --
        {
            const run = boot();
            place(run, 2.4, 2.85, 1.5);
            const hit = clickNear(run, 'mesa-4', 4.9, -1.5);
            check('setup clicks the far mesa corner', hit !== null, JSON.stringify(hit?.position));
            if (hit) {
                const route = run.input.lastRoute, res = run.input.lastResolvedDestination;
                const intent = run.engine.intentSystem.getIntent(run.player.id);
                check('obstructed click resolves to waypoint-then-final',
                    route !== null && route.length >= 2
                    && route[route.length - 1].x === hit.position.x && route[route.length - 1].z === hit.position.z
                    && res !== null && res.x === hit.position.x && res.z === hit.position.z
                    && intent?.type === 'moveTo' && intent.position.x === route[0].x
                    && intent.position.z === route[0].z
                    && run.pulses.live()[0]?.hit === hit,
                    `nLegs=${route?.length} intent=${JSON.stringify(intent?.position)}`);
                for (let i = 0; i < 900; i++) {
                    run.input.update(); run.engine.update(1 / 60); run.pulses.update(1 / 60);
                }
                const p = run.player.transform.position;
                const sup = run.world.resolveSupport(p.x, p.z, p.y - 0.85);
                const moveTos = run.seen.filter((r) => r.category === 'input' && r.type === 'move-to').length;
                check('routed walk advances through the waypoint to the final',
                    moveTos === route.length && sup?.sourceId === 'mesa-4'
                    && Math.abs(p.y - 0.85 - sup.topY) < 1e-6
                    && Math.hypot(p.x - hit.position.x, p.z - hit.position.z) <= 0.15
                    && run.engine.movementSystem.isMoving(run.player) === false,
                    `moveTos=${moveTos} legs=${route.length} pos=(${p.x.toFixed(2)},${p.z.toFixed(2)}) on=${sup?.sourceId}`);
            }
            run.input.detach();
        }
        // -- no route when the destination itself is unreachable --
        {
            const run = boot();
            place(run, 2.4, 2.85, 1.5);
            const dest = { x: 3.5, z: 0 };
            const direct = run.world.resolveFurthestReachable(run.player, dest, { actorRadius: 0.35 });
            const detour = direct && !direct.exact
                ? run.world.resolveLocalDetour(run.player, dest, direct, { actorRadius: 0.35 })
                : 'exact';
            check('stone-interior destination keeps fallback, never routes',
                direct !== null && !direct.exact && detour === null,
                `direct=${JSON.stringify(direct)} detour=${JSON.stringify(detour)}`);
            run.input.detach();
        }
        // -- latest click replaces a live route; the old final never serves --
        {
            const run = boot();
            place(run, 2.4, 2.85, 1.5);
            const far = clickNear(run, 'mesa-4', 4.9, -1.5);
            check('setup clicks the routed corner', far !== null);
            if (far) {
                const route = run.input.lastRoute;
                for (let i = 0; i < 10; i++) { run.input.update(); run.engine.update(1 / 60); }
                const back = clickNear(run, 'mesa-4', 2.4, 1.5);
                const intent = run.engine.intentSystem.getIntent(run.player.id);
                // Old route remainder must be gone (single leg now), and
                // the new intent serves the new click — never the old W/D.
                const remainder = run.input._route;
                for (let i = 0; i < 300; i++) { run.input.update(); run.engine.update(1 / 60); }
                const p = run.player.transform.position;
                const oldFinal = { x: far.position.x, z: far.position.z };
                const visitedOld = run.seen.some((r) => r.category === 'input' && r.type === 'move-to'
                    && Math.hypot(r.position.x - oldFinal.x, r.position.z - oldFinal.z) < 1e-9
                    && JSON.stringify(r.position) !== JSON.stringify({ x: back.position.x, z: back.position.z }));
                check('new click drops the old route and serves only the new destination',
                    back !== null && route !== null && remainder !== null && remainder.legs.length === 1
                    && intent?.type === 'moveTo' && !visitedOld
                    && Math.hypot(p.x - back.position.x, p.z - back.position.z) <= 0.15,
                    `remainder=${JSON.stringify(remainder?.legs)} final=(${p.x.toFixed(2)},${p.z.toFixed(2)})`);
            }
            run.input.detach();
        }
        // -- steering and interact cancel routes outright --
        {
            const run = boot();
            place(run, 2.4, 2.85, 1.5);
            const far = clickNear(run, 'mesa-4', 4.9, -1.5);
            check('setup clicks the routed corner', far !== null);
            check('prerequisite: corner click routes', run.input.lastRoute !== null,
                `route=${JSON.stringify(run.input.lastRoute)}`);
            if (far && run.input.lastRoute !== null) {
                run.input._held.add('KeyW');
                run.input.update();
                const steered = run.engine.intentSystem.getIntent(run.player.id);
                const clearedBySteer = run.input._route === null;
                run.input._held.delete('KeyW');
                run.input.update();
                check('direct steering cancels the route without resuming',
                    steered?.type === 'move' && clearedBySteer && run.input._route === null,
                    `intent=${steered?.type}`);
            }
            run.input.detach();
        }
        // -- rapid routed storm: replacement races advancement, newest still wins --
        {
            const run = boot();
            place(run, 2.4, 2.85, 1.5);
            const near = (dx, dz) => (h) => Math.abs(h.position.x - dx) <= 0.15 && Math.abs(h.position.z - dz) <= 0.15
                && run.world.isPoseFree(run.player,
                    { x: h.position.x, y: h.position.y + World.entityHalfHeight(run.player), z: h.position.z }, 0.35);
            const corner = scanHit(run.cam, PIN, run.world, inputModule.resolveWorldHit, 'mesa-4', near(4.9, -1.5), 5);
            const back = scanHit(run.cam, PIN, run.world, inputModule.resolveWorldHit, 'mesa-4', near(2.4, 1.5), 5);
            check('storm setup finds corner and return pixels', corner !== null && back !== null);
            if (corner && back) {
                const pxs = [[corner.px, corner.py], [back.px, back.py]];
                let stale = 0, commanded = 0, seq = 0;
                let legs = null;
                for (let s = 0; s < 240; s++) {
                    if (s % 2 === 0) {
                        const [px, py] = pxs[(s / 2) % pxs.length];
                        stubs.fireAt(px, py);
                        const route = run.input._route;
                        legs = route ? route.legs.map((leg) => JSON.stringify(leg)) : null;
                        const intent = run.engine.intentSystem.getIntent(run.player.id);
                        if (intent?.type === 'moveTo' && legs !== null
                            && JSON.stringify({ x: intent.position.x, z: intent.position.z }) === legs[0]) commanded++;
                        seq++;
                    }
                    run.input.update(); run.engine.update(1 / 60); run.pulses.update(1 / 60);
                    const t = run.player.components.movement?.target ?? null;
                    if (t !== null && legs !== null
                        && !legs.includes(JSON.stringify({ x: t.x, z: t.z }))) stale++;
                }
                check('routed storm: every click commands, no stale leg ever active',
                    seq === 120 && commanded === 120 && stale === 0,
                    `clicks=${seq} commanded=${commanded} stale=${stale}`);
                // One final routed click after the storm advances and arrives.
                stubs.fireAt(corner.px, corner.py);
                const hit = run.input.lastWorldHit;
                for (let i = 0; i < 900; i++) { run.input.update(); run.engine.update(1 / 60); run.pulses.update(1 / 60); }
                const p = run.player.transform.position;
                const sup = run.world.resolveSupport(p.x, p.z, p.y - 0.85);
                check('post-storm routed click advances through and arrives',
                    Math.hypot(p.x - hit.position.x, p.z - hit.position.z) <= 0.15
                    && sup?.sourceId === 'mesa-4' && Math.abs(p.y - 0.85 - sup.topY) < 1e-6
                    && run.engine.movementSystem.isMoving(run.player) === false,
                    `pos=(${p.x.toFixed(2)},${p.z.toFixed(2)})`);
            }
            run.input.detach();
        }
        {
            const run = boot();
            // Within attune range of the upper stone: E takes over.
            place(run, 2.6, 2.85, 1.2);
            const far = clickNear(run, 'mesa-4', 4.9, -1.5);
            check('setup clicks the routed corner', far !== null);
            check('prerequisite: corner click routes', run.input.lastRoute !== null,
                `route=${JSON.stringify(run.input.lastRoute)}`);
            if (far && run.input.lastRoute !== null) {
                run.input._onKeyDown({ code: 'KeyE', preventDefault: () => {}, repeat: false });
                const tookOver = run.engine.intentSystem.getIntent(run.player.id);
                check('interact takes over and drops the route',
                    tookOver?.type === 'interact' && run.input._route === null,
                    `intent=${tookOver?.type}`);
            }
            run.input.detach();
        }
    } finally {
        stubs.restore();
    }
}

// ---- 31. collision circle calibration: sharp boundary, no ghost, flush boarding ------------------
// The headless proof behind docs/human-proof.md §31: the accept boundary
// of isPoseFree coincides with the geometric clearance envelope to
// floating-point noise; low sides block (never ghost); curbs still
// mount; flush ramp/mesa junctions board with a bounded graze.

function calibRoom(boxH, yaw = 0) {
    return {
        formatVersion: 2,
        space: {
            footprint: [[-12, -12], [12, -12], [12, 12], [-12, 12]],
            height: 6, wallThickness: 0.4,
            floorSurface: 'floor-stone', wallSurface: 'wall-plaster',
        },
        playerSpawn: { position: { x: -4, y: 0.85, z: 0 }, yaw: 0, scale: 1 },
        solids: [{
            id: 'block', kind: 'box',
            transform: { position: { x: 0, y: boxH / 2, z: 0 }, yaw, scale: 1 },
            size: { x: 2, y: boxH, z: 2 }, surfaceId: 'wall-plaster',
        }],
        entities: [],
    };
}

function calibWalk(world, engine, player, x, z, maxSteps = 2000) {
    engine.movementSystem.moveTo(player, { x, y: player.transform.position.y, z });
    const traj = [];
    let guard = 0;
    while (engine.movementSystem.isMoving(player) && guard++ < maxSteps) {
        engine.update(1 / 60);
        traj.push({ ...player.transform.position });
    }
    return traj;
}

// Segment distance from a trajectory pose to every solid (the validated
// tape: §31a proves it against construction-based expectations).
function trajMinClear(world, player, traj) {
    const halfH = World.entityHalfHeight(player);
    let min = Infinity;
    for (const t of traj) {
        const y0 = Math.min(t.y - halfH + 0.35, t.y), y1 = t.y + halfH;
        for (const solid of world.allSolids()) {
            let d2;
            if (solid.kind === 'wedge') d2 = distanceSquaredSegmentToWedge(t.x, t.z, y0, y1, solid);
            else {
                const f = World.solidFrame(solid);
                d2 = distanceSquaredSegmentToBox(t.x, t.z, y0, y1, f.center, f.halfExtents, f.yaw);
            }
            if (d2 < min) min = d2;
        }
    }
    return Math.sqrt(min);
}

{
    // -- locus invariant: every envelope point reads exactly the margin --
    for (const yaw of [0, 0.6]) {
        const loop = expandedBoundaryLoop(0, 0, 1.5, 2.0, yaw, 0.35);
        let worst = 0;
        for (const [x, z] of loop) {
            const c = Math.cos(yaw), s = Math.sin(yaw);
            const lx = c * x - s * z, lz = s * x + c * z;
            const d = Math.hypot(Math.max(Math.abs(lx) - 1.5, 0), Math.max(Math.abs(lz) - 2.0, 0));
            worst = Math.max(worst, Math.abs(d - 0.35));
        }
        check(`envelope loop reads exactly the margin (yaw=${yaw})`, worst < 1e-9 && loop.length > 100, `worst=${worst}`);
    }
}

{
    // -- face-point helper: clamps in the box frame, interior passes through --
    const f1 = nearestFootprintPoint({ x: 0, z: 0 }, 1, 2, 0, 5, 1);
    const f2 = nearestFootprintPoint({ x: 0, z: 0 }, 1, 2, 0, 0.5, 0.5);
    const f3 = nearestFootprintPoint({ x: 0, z: 0 }, 1, 2, Math.PI / 2, 5, 0);
    const f4 = nearestFootprintPoint({ x: 0, z: 0 }, 1, 2, Math.PI / 2, 0, 5);
    const close = (p, q) => Math.abs(p.x - q.x) < 1e-9 && Math.abs(p.z - q.z) < 1e-9;
    check('face point clamps to the contact face',
        close(f1, { x: 1, z: 1 }) && close(f2, { x: 0.5, z: 0.5 })
        && close(f3, { x: 2, z: 0 }) && close(f4, { x: 0, z: 1 }), JSON.stringify([f1, f2, f3, f4]));
}

{
    // -- low sides block (the ghost stays dead), curbs still mount --
    resetEntityIds();
    const low = buildWorld(calibRoom(0.2));
    const lowEngine = new Engine(low.world);
    const lowTraj = calibWalk(low.world, lowEngine, low.player, 4, 0);
    const lowEnd = lowTraj[lowTraj.length - 1];
    check('0.2m side approach stalls at the face, never crosses',
        lowEnd.x < -1 && trajMinClear(low.world, low.player, lowTraj) >= 0.35 - 1e-9,
        `endX=${lowEnd.x.toFixed(3)}`);
    resetEntityIds();
    const curb = buildWorld(calibRoom(0.04));
    const curbEngine = new Engine(curb.world);
    let maxFeet = 0;
    curbEngine.movementSystem.moveTo(curb.player, { x: 4, y: 0.85, z: 0 });
    let guard = 0;
    while (curbEngine.movementSystem.isMoving(curb.player) && guard++ < 2000) {
        curbEngine.update(1 / 60);
        maxFeet = Math.max(maxFeet, curb.player.transform.position.y - 0.85);
    }
    check('0.04m curb still mounts underfoot', curb.player.transform.position.x > 1 && Math.abs(maxFeet - 0.04) < 0.06,
        `endX=${curb.player.transform.position.x.toFixed(3)} maxFeet=${maxFeet.toFixed(3)}`);
}

{
    // -- flush junction boards with a bounded graze (corner treatment guard) --
    const { world, engine, player } = buildEngine4();
    engine.movementSystem.moveTo(player, { x: 2.6, y: 0.85, z: 0 });
    const mesa = world.authoredSolids.find((s) => s.id === 'mesa-4');
    const frame = World.solidFrame(mesa);
    const halfH = World.entityHalfHeight(player);
    let minD = Infinity, guard = 0;
    while (engine.movementSystem.isMoving(player) && guard++ < 2000) {
        engine.update(1 / 60);
        const p = player.transform.position;
        const y0 = Math.min(p.y - halfH + 0.35, p.y), y1 = p.y + halfH;
        const d = Math.sqrt(distanceSquaredSegmentToBox(p.x, p.z, y0, y1, frame.center, frame.halfExtents, frame.yaw));
        if (d < minD) minD = d;
    }
    check('ramp/mesa boarding arrives with graze under 20mm',
        player.transform.position.y === 2.85 && minD >= 0.33, `y=${player.transform.position.y} minD=${minD.toFixed(4)}`);
}

{
    // -- yawed circle spot check: 360 free poses, none inside the margin --
    resetEntityIds();
    const yaw = (33 * Math.PI) / 180;
    const { world, player } = buildWorld(calibRoom(2.0, yaw));
    const r = Math.hypot(1, 1) + 0.35;
    let blocked = 0, minC = Infinity;
    for (let i = 0; i < 360; i++) {
        const th = (i / 360) * 2 * Math.PI;
        const x = r * Math.cos(th), z = r * Math.sin(th);
        if (!world.isPoseFree(player, { x, y: 0.85, z }, 0.35, 0)) blocked++;
        const c = Math.cos(yaw), s = Math.sin(yaw);
        const d = Math.hypot(Math.max(Math.abs(c * x - s * z) - 1, 0), Math.max(Math.abs(s * x + c * z) - 1, 0));
        if (d < minC) minC = d;
    }
    check('yawed perfect circle stays outside the margin', blocked === 0 && minC >= 0.35 - 1e-9,
        `blocked=${blocked} minC=${minC}`);
}

{
    // -- radial stops trace the envelope within one stride --
    resetEntityIds();
    const { world, player } = buildWorld(calibRoom(2.0));
    const engine = new Engine(world);
    const frame = World.solidFrame(world.authoredSolids[0]);
    let minC = Infinity, maxOver = -Infinity;
    for (let i = 0; i < 8; i++) {
        const th = (i / 8) * 2 * Math.PI;
        player.transform.position.x = 5 * Math.cos(th);
        player.transform.position.z = 5 * Math.sin(th);
        player.transform.position.y = 0.85;
        const traj = calibWalk(world, engine, player, 0, 0, 600);
        const end = traj[traj.length - 1];
        const d = Math.sqrt(distanceSquaredSegmentToBox(end.x, end.z, 0.35, 1.7, frame.center, frame.halfExtents, frame.yaw));
        if (d < minC) minC = d;
        if (d - 0.35 > maxOver) maxOver = d - 0.35;
    }
    check('radial stops hold the margin within one stride', minC >= 0.35 - 1e-9 && maxOver <= 0.06,
        `minC=${minC.toFixed(4)} maxOver=${maxOver.toFixed(4)}`);
}

{
    // -- routing separation: exact stays exact, fallbacks stay strict-free --
    resetEntityIds();
    const { world, player } = buildWorld(calibRoom(2.0));
    const strict = (x, z) => world.isPoseFree(player, { x, y: 0.85, z }, 0.35, 0);
    let exact = 0, fallbackBad = 0;
    for (let i = 0; i < 16; i++) {
        const th = (i / 16) * 2 * Math.PI;
        const dx = Math.cos(th), dz = Math.sin(th);
        player.transform.position.x = 5 * dx;
        player.transform.position.z = 5 * dz;
        player.transform.position.y = 0.85;
        const env = 1 + 0.35; // face-normal ray: envelope at |x|=1.35
        const d1 = world.resolveFurthestReachable(player, { x: dx * env, z: dz * env }, { actorRadius: 0.35 });
        if (d1?.exact) exact++;
        const d2 = world.resolveFurthestReachable(player, { x: -dx * 5, z: -dz * 5 }, { actorRadius: 0.35 });
        if (d2 && !d2.exact && !strict(d2.x, d2.z)) fallbackBad++;
    }
    check('envelope destinations resolve exact, fallbacks strict-free', exact >= 4 && fallbackBad === 0,
        `exact=${exact}/16 fallbackBad=${fallbackBad}`);
}

// ---- 32. joint-shadow fallback: micro visibility graph only after local routing fails -------------------------------
// Two staggered blocks whose joint shadow defeats every single-envelope
// candidate: the local tangent router returns null, and only then may a
// bounded tangent-point visibility graph (actor/destination + envelope
// touches, march-validated edges) supply the route. Direct-first order,
// latest-wins ownership, and legality law are unchanged.

{
    const inputModule = await import('../../src/space/geometry/input.js');
    const pulseModule = await import('../../src/space/geometry/clickResponse.js');
    const { ClickPulseList } = pulseModule;
    const stubs = makeClickStubs();
    const PIN = { x: 0, y: 0.85, z: 0 };
    const shadowRoom = () => ({
        formatVersion: 2,
        space: {
            footprint: [[-12, -12], [12, -12], [12, 12], [-12, 12]],
            height: 6, wallThickness: 0.4,
            floorSurface: 'floor-stone', wallSurface: 'wall-plaster',
        },
        playerSpawn: { position: { x: -4, y: 0.85, z: -6 }, yaw: 0, scale: 1 },
        solids: [
            {
                id: 'block-a', kind: 'box',
                transform: { position: { x: -1.5, y: 1, z: -2 }, yaw: 0, scale: 1 },
                size: { x: 2, y: 2, z: 2 }, surfaceId: 'wall-plaster',
            },
            {
                id: 'block-b', kind: 'box',
                transform: { position: { x: 1.5, y: 1, z: 2 }, yaw: 0, scale: 1 },
                size: { x: 2, y: 2, z: 2 }, surfaceId: 'wall-plaster',
            },
        ],
        entities: [],
    });
    const boot = () => {
        resetEntityIds();
        const { world, player } = buildWorld(shadowRoom());
        const engine = new Engine(world);
        registerGameInteractions(engine.interactionSystem);
        const pulses = new ClickPulseList();
        const seen = [];
        const cam = new Camera({ smoothing: 0 });
        cam.setViewport(960, 600);
        cam.follow(player.transform.position);
        const input = new inputModule.InputSystem({
            getPlayer: () => player,
            world,
            intentSystem: engine.intentSystem,
            interactionSystem: engine.interactionSystem,
            observation: (r) => seen.push(r),
            onWorldHit: (hit) => pulses.add(hit),
            camera: cam,
            canvas: stubs.canvas,
            getCameraTarget: () => ({ ...PIN }),
        });
        input.attach();
        return { world, engine, player, pulses, seen, cam, input };
    };
    const place = (run, x, y, z) => {
        run.player.transform.position = { x, y, z };
        run.engine.movementSystem.stop(run.player);
        run.engine.intentSystem.clearIntent(run.player.id);
    };
    const clickNear = (run, source, dx, dz, tol = 0.35) => {
        const found = scanHit(run.cam, PIN, run.world, inputModule.resolveWorldHit, source,
            (h) => Math.abs(h.position.x - dx) <= tol && Math.abs(h.position.z - dz) <= tol
                && run.world.isPoseFree(run.player,
                    { x: h.position.x, y: h.position.y + World.entityHalfHeight(run.player), z: h.position.z }, 0.35),
            5);
        if (!found) return null;
        stubs.fireAt(found.px, found.py);
        return run.input.lastWorldHit;
    };
    const run = boot();
    place(run, -4, 0.85, -6);
    const halfH = World.entityHalfHeight(run.player);
    const hit = clickNear(run, 'space', 5, 4);
    check('joint-shadow click resolves on the floor', hit !== null, JSON.stringify(hit?.position));
    if (hit) {
        const req = { x: hit.position.x, z: hit.position.z };
        const direct = run.world.resolveFurthestReachable(run.player, req, { actorRadius: 0.35 });
        check('joint shadow blocks the direct march', !!direct && !direct.exact);
        const local = direct && !direct.exact
            ? run.world.resolveLocalDetour(run.player, req, direct, { actorRadius: 0.35 })
            : 'n/a';
        check('local tangent router alone fails the joint shadow', local === null);
        const route = run.input.lastRoute;
        check('fallback graph supplies a waypoint route', route !== null && route.length >= 2,
            `route=${JSON.stringify(route)}`);
        if (route !== null && route.length >= 2) {
            // Every leg re-marches exactly under canonical law; the final
            // leg lands on the requested destination.
            let px = -4, pz = -6, feet = 0, legal = true;
            for (const w of route) {
                const m = run.world.marchReachable(px, pz, feet, halfH, run.player, w, { actorRadius: 0.35 });
                if (!m || !m.exact) { legal = false; break; }
                feet = m.topY; px = w.x; pz = w.z;
            }
            const end = route[route.length - 1];
            check('graph legs march exactly and end at the request',
                legal && Math.hypot(end.x - hit.position.x, end.z - hit.position.z) < 1e-9
                && route.length <= 6,
                `legs=${route.length}`);
            // Deterministic: an identical second click resolves identically.
            const again = clickNear(run, 'space', end.x, end.z, 0.05);
            check('joint-shadow resolution is deterministic',
                again !== null && JSON.stringify(run.input.lastRoute) === JSON.stringify(route));
            // End to end: the route drives to arrival.
            let guard = 0, moved = false;
            for (guard = 0; guard < 3000; guard++) {
                run.input.update(); run.engine.update(1 / 60);
                if (run.engine.movementSystem.isMoving(run.player)) moved = true;
                else if (moved) break;
            }
            const p = run.player.transform.position;
            check('joint-shadow route arrives', Math.hypot(p.x - end.x, p.z - end.z) <= 0.15,
                `end=(${p.x.toFixed(2)},${p.z.toFixed(2)})`);
        }
        run.input.detach();
    }
}

// ---- 33. near-corner graze guard: substep clearance floor on mesa/stone -------------------------------------------------
// Manual feel-test class (room-04): actor on the mesa beside stone-4,
// click nearly directly visible just around the block's near corner.
// The route legally grazes the 0.35 m margin floor (waypoints ride the
// 0.41 m envelope; chords + advancement shave toward it), which reads
// on screen as hugging the corner. Physical penetration is impossible
// (every tryMove commit is pose-gated), and this section pins that:
// every driven commit keeps clearance >= 0.35 m, with arrival.

{
    const { world, engine, player } = buildEngine4();
    const stone = [...world.entities.values()].find((e) => e.id === 'stone-4');
    const scc = stone.components.collision;
    const frame = {
        center: { x: stone.transform.position.x, z: stone.transform.position.z },
        halfExtents: { x: scc.halfExtents.x, z: scc.halfExtents.z },
        yaw: stone.transform.yaw || 0,
    };
    const halfH = World.entityHalfHeight(player);
    const stoneDist = (x, y, z) => Math.sqrt(distanceSquaredSegmentToBox(
        x, z, Math.min(y - halfH + 0.35, y), y + halfH,
        frame.center, frame.halfExtents, frame.yaw));
    const resolve = (S, D) => {
        player.transform.position = { ...S };
        engine.movementSystem.stop(player);
        engine.intentSystem.clearIntent(player.id);
        if (!world.isPoseFree(player, { ...S }, 0.35, 0)) return null;
        const direct = world.resolveFurthestReachable(player, D, { actorRadius: 0.35 });
        if (!direct) return null;
        if (direct.exact) return { legs: [{ ...D }], direct: true };
        const detour = world.resolveLocalDetour(player, D, direct, { actorRadius: 0.35 })
            ?? world.resolveTangentGraphFallback(player, D, direct, { actorRadius: 0.35 });
        if (!detour) return null;
        return { legs: [...detour.map((w) => ({ ...w })), { ...D }], direct: false };
    };
    const driveFloor = (legs) => {
        engine.movementSystem.moveTo(player,
            { x: legs[0].x, y: player.transform.position.y, z: legs[0].z }, { arrivalRadius: 0.1 });
        let li = 0, moved = false, min = Infinity, guard = 0;
        for (guard = 0; guard < 3000; guard++) {
            engine.update(1 / 60);
            const p = player.transform.position;
            if (engine.movementSystem.isMoving(player)) moved = true;
            else if (moved) break;
            min = Math.min(min, stoneDist(p.x, p.y, p.z));
            if (li + 1 < legs.length && Math.hypot(p.x - legs[li].x, p.z - legs[li].z) <= 0.1) {
                li++;
                engine.movementSystem.moveTo(player, { x: legs[li].x, y: p.y, z: legs[li].z }, { arrivalRadius: 0.1 });
            }
        }
        return { moved, min, end: { ...player.transform.position } };
    };
    // Case 1: manual-like arrival click, nearly direct past the corner.
    const r1 = resolve({ x: 2.5, y: 2.85, z: 0.3 }, { x: 2.9, z: 0.7 });
    check('graze case 1 resolves', r1 !== null);
    if (r1) {
        const d = driveFloor(r1.legs);
        check('graze case 1 arrives with clearance floor held',
            d.moved && Math.hypot(d.end.x - 2.9, d.end.z - 0.7) <= 0.15 && d.min >= 0.35 - 1e-6,
            `end=(${d.end.x.toFixed(3)},${d.end.z.toFixed(3)}) minClear=${(d.min - 0.35).toFixed(4)}`);
    }
    // Case 2: worst measured graze — small tangent detour around the corner.
    const r2 = resolve({ x: 2.4, y: 2.85, z: 0.9 }, { x: 4.4, z: -1.6 });
    check('graze case 2 routes around the corner', r2 !== null && !r2.direct && r2.legs.length >= 2);
    if (r2) {
        const d = driveFloor(r2.legs);
        check('graze case 2 arrives with clearance floor held',
            d.moved && Math.hypot(d.end.x - 4.4, d.end.z + 1.6) <= 0.15 && d.min >= 0.35 - 1e-6,
            `end=(${d.end.x.toFixed(3)},${d.end.z.toFixed(3)}) minClear=${(d.min - 0.35).toFixed(4)}`);
    }
}

// ---- 34. local movement awareness: bounded suggestion, authority intact --------------------------------------------------
// Ports the R&D proofs into the suite. suggestAwareness() is unit-pinned;
// production movement (which shapes every step through it) is proven at
// the dials that matter: open-space exactness, the 25-degree cone,
// corner continuity, arrival supremacy, hold-stall preservation, and the
// room-04 screenshot graze.

{
    const aware = await import('../../src/space/geometry/awareness.js');
    check('awareness law constants',
        aware.AWARENESS_RADIUS === 1.0 && aware.AWARENESS_MAX_DEG === 25);
    const box = { cx: 0, cz: 0, hx: 1, hz: 1, yaw: 0, topY: 2, id: 'box' };
    // 1. open space returns desired EXACTLY (zero wandering).
    const open = aware.suggestAwareness(5, 5, 0, 0.6, 0.8, 3.2, [box]);
    check('open space is identity', open.sx === 0.6 && open.sz === 0.8
        && open.angleDeg === 0 && !open.relevant && open.nearest === null);
    // 15. cone bound over a deterministic sweep (direct + predicted relevance).
    let worst = 0;
    for (let k = 0; k < 400; k++) {
        const a = k * 2.399963;
        const px = 2.2 * Math.cos(a), pz = 2.2 * Math.sin(a);
        const s = aware.suggestAwareness(px, pz, 0, -Math.cos(a), -Math.sin(a), 3.2, [box]);
        worst = Math.max(worst, s.angleDeg);
    }
    check('correction never exceeds 25deg', worst <= 25 + 1e-9, `worst=${worst.toFixed(3)}`);
    // 3. safe parallel movement is negligible.
    const par = aware.suggestAwareness(0, 1.6, 0, 1, 0, 3.2, [box]);
    check('parallel safe correction negligible', par.angleDeg < 6, `ang=${par.angleDeg.toFixed(2)}`);
    // 4. convex-corner continuity over legal poses (no snaps, no hysteresis).
    let prev = null, maxD = 0;
    for (let k = 0; k <= 200; k++) {
        const a = -Math.PI / 4 + (k / 200) * Math.PI;
        const s = aware.suggestAwareness(1.55 * Math.cos(a), 1.55 * Math.sin(a), 0,
            -Math.sin(a), Math.cos(a), 3.2, [box]);
        if (prev) {
            const dot = Math.max(-1, Math.min(1, s.sx * prev[0] + s.sz * prev[1]));
            maxD = Math.max(maxD, Math.acos(dot) * 180 / Math.PI);
        }
        prev = [s.sx, s.sz];
    }
    check('corner suggestion is continuous', maxD < 15, `maxDelta=${maxD.toFixed(2)}`);
    // 5. release fade: an angled recede corrects near the face, is exact far.
    const near = aware.suggestAwareness(0, 1.45, 0, 0.3, 0.9539, 3.2, [box]);
    const far = aware.suggestAwareness(0, 2.6, 0, 0.3, 0.9539, 3.2, [box]);
    check('correction fades after release', far.angleDeg === 0 && near.angleDeg > 1,
        `near=${near.angleDeg.toFixed(2)} far=${far.angleDeg.toFixed(2)}`);
    // 14. approach suppression: at the commanded head, desire wins exactly.
    const sup = aware.suggestAwareness(0, 1.45, 0, 0, 1, 3.2, [box], { approachDist: 0.05 });
    check('arrival suppression is exact', sup.angleDeg === 0 && sup.sx === 0 && sup.sz === 1);
    // 13. default actor radius stays 0.35 (default-arg parity on a verdict).
    {
        const { world, player } = buildEngine4();
        const pose = { x: 0, y: 0.85, z: 0 };
        check('actor radius default is exactly 0.35',
            world.isPoseFree(player, pose) === world.isPoseFree(player, pose, 0.35));
    }
    // Integration: production movement with the layer inside. Drives the
    // FULL resolved leg list head-to-head (retarget per arrival, like
    // chained click legs). measure(q) folds canonical per-commit metrics
    // (min over commits reported). aware=false flips the production
    // ON/OFF switch for BEFORE/AFTER.
    const driveRoom = (S, legs, { mapData = null, rig = null, measure = null, aware = true, maxTicks = 3000 } = {}) => {
        const { world, player, engine } = rig ?? (() => {
            resetEntityIds();
            const built = buildWorld(mapData);
            const eng = new Engine(built.world);
            registerGameInteractions(eng.interactionSystem);
            return { world: built.world, player: built.player, engine: eng };
        })();
        const wasAware = engine.movementSystem.awarenessEnabled;
        engine.movementSystem.awarenessEnabled = aware;
        player.transform.position = { ...S };
        engine.movementSystem.stop(player);
        engine.intentSystem.clearIntent(player.id);
        let refusals = 0, maxAng = 0, commits = 0;
        const origTry = world.tryMove.bind(world);
        world.tryMove = (e, pos, r = 0.35, m = 0) => {
            const ok = origTry(e, pos, r, m);
            if (e.id === player.id) {
                commits++;
                if (!ok) refusals++;
                const a = engine.movementSystem.lastAwarenessFor(e.id);
                if (a) maxAng = Math.max(maxAng, a.angleDeg);
            }
            return ok;
        };
        const head = (w) => ({ x: w.x, y: S.y, z: w.z });
        let li = 0;
        engine.movementSystem.moveTo(player, head(legs[0]), { arrivalRadius: 0.1 });
        let still = 0, prevP = { ...S }, minMeasure = Infinity;
        for (let t = 0; t < maxTicks; t++) {
            engine.update(1 / 60);
            const q = player.transform.position;
            if (Math.hypot(q.x - prevP.x, q.z - prevP.z) > 1e-9) still = 0;
            else if (++still > 600) break;
            prevP = { ...q };
            if (measure) minMeasure = Math.min(minMeasure, measure(q));
            if (Math.hypot(q.x - legs[li].x, q.z - legs[li].z) <= 0.1) {
                li++;
                if (li >= legs.length) break;
                engine.movementSystem.moveTo(player, head(legs[li]), { arrivalRadius: 0.1 });
            }
        }
        world.tryMove = origTry;
        engine.movementSystem.awarenessEnabled = wasAware;
        return { world, player, engine, end: { ...player.transform.position }, refusals, maxAng, minMeasure, commits, legsDone: li };
    };
    const gapRoom = () => ({
        formatVersion: 2,
        space: {
            footprint: [[-12, -12], [12, -12], [12, 12], [-12, 12]],
            height: 6, wallThickness: 0.4,
            floorSurface: 'floor-stone', wallSurface: 'wall-plaster',
        },
        playerSpawn: { position: { x: 0, y: 0.85, z: -5 }, yaw: 0, scale: 1 },
        solids: [
            { id: 'gap-l', kind: 'box', transform: { position: { x: -1, y: 1, z: 0 }, yaw: 0, scale: 1 }, size: { x: 1, y: 2, z: 6 }, surfaceId: 'wall-plaster' },
            { id: 'gap-r', kind: 'box', transform: { position: { x: 1, y: 1, z: 0 }, yaw: 0, scale: 1 }, size: { x: 1, y: 2, z: 6 }, surfaceId: 'wall-plaster' },
        ],
        entities: [],
    });
    // 7. narrow passage stays valid through production movement.
    {
        const r = driveRoom({ x: 0, y: 0.85, z: -5 }, [{ x: 0, z: 5 }], { mapData: gapRoom() });
        check('narrow passage remains valid',
            r.legsDone === 1 && Math.hypot(r.end.x, r.end.z - 5) <= 0.15,
            `end=(${r.end.x.toFixed(2)},${r.end.z.toFixed(2)}) legs=${r.legsDone} maxAng=${r.maxAng.toFixed(1)}`);
    }
    // 6. head-on hold stalls at collision: no pathfinding, lateral bounded.
    {
        const map = gapRoom();
        map.solids = [];
        const r = driveRoom({ x: -8, y: 0.85, z: 0 }, [{ x: 11.6, z: 0 }], { mapData: map });
        const settled = !r.engine.movementSystem.isMoving(r.player);
        check('head-on hold stalls without navigating',
            settled && r.legsDone === 0 && r.end.x > 10.5 && Math.abs(r.end.z) < 0.5 && r.refusals > 0,
            `end=(${r.end.x.toFixed(2)},${r.end.z.toFixed(3)}) refusals=${r.refusals} legs=${r.legsDone}`);
    }
    // 2/9. screenshot graze through production movement, OFF vs ON with
    // the production switch. R&D harness reference: 0.3567 -> 0.3792,
    // max correction ~14.3deg. Canonical asserts the same law: arrival
    // in both modes, floor held, ON strictly more comfortable.
    {
        const rig = buildEngine4();
        const { world, player, engine } = rig;
        const stone = [...world.entities.values()].find((e) => e.id === 'stone-4');
        const cc = stone.components.collision;
        const SF = {
            center: { x: stone.transform.position.x, z: stone.transform.position.z },
            halfExtents: { x: cc.halfExtents.x, z: cc.halfExtents.z }, yaw: stone.transform.yaw || 0,
        };
        const halfH = World.entityHalfHeight(player);
        const dist = (x, y, z) => Math.sqrt(distanceSquaredSegmentToBox(
            x, z, Math.min(y - halfH + 0.35, y), y + halfH, SF.center, SF.halfExtents, SF.yaw));
        const S = { x: 2.4, y: 2.85, z: 0.9 }, D = { x: 4.4, z: -1.6 };
        const snapResolve = () => {
            player.transform.position = { ...S };
            engine.movementSystem.stop(player);
            engine.intentSystem.clearIntent(player.id);
            const direct = world.resolveFurthestReachable(player, D, { actorRadius: 0.35 });
            if (!direct) return null;
            if (direct.exact) return { exact: true, legs: [{ ...D }] };
            const det = world.resolveLocalDetour(player, D, direct, { actorRadius: 0.35 })
                ?? world.resolveTangentGraphFallback(player, D, direct, { actorRadius: 0.35 });
            return det ? { exact: false, legs: [...det.map((w) => ({ ...w })), { ...D }] } : null;
        };
        const r1 = snapResolve(), r2 = snapResolve();
        check('graze click still routes', !!r1 && !r1.exact);
        check('resolution deterministic across runs', JSON.stringify(r1) === JSON.stringify(r2));
        if (r1) {
            const gauge = (q) => dist(q.x, q.y, q.z);
            const off = driveRoom(S, r1.legs, { rig, measure: gauge, aware: false });
            const on = driveRoom(S, r1.legs, { rig, measure: gauge, aware: true });
            const arrived = (r) => Math.hypot(r.end.x - D.x, r.end.z - D.z) <= 0.15;
            check('OFF baseline arrives', arrived(off) && off.legsDone === r1.legs.length,
                `end=(${off.end.x.toFixed(3)},${off.end.z.toFixed(3)})`);
            check('ON arrives with floor held and comfort gained',
                arrived(on) && on.legsDone === r1.legs.length
                && on.minMeasure >= 0.35 - 1e-6 && on.minMeasure > off.minMeasure && on.maxAng <= 25,
                `offMin=${(off.minMeasure - 0.35).toFixed(4)} onMin=${(on.minMeasure - 0.35).toFixed(4)} maxAng=${on.maxAng.toFixed(1)} commits=${on.commits}`);
        }
    }
    // 8/10/11/12. route/dest ownership, 30-CPS latest-wins, moving start,
    // unreachable truthfulness — all through production movement.
    {
        const rig = buildEngine4();
        const { world, player, engine } = rig;
        const S = { x: -2.5, y: 0.85, z: -2.5 };
        // 8. resolution is a pure function of click + position: driving
        // with the layer shaping every step, then resetting to S,
        // resolves identically.
        const D = { x: 2.5, z: 2.5 };
        const snapResolve = () => {
            player.transform.position = { ...S };
            engine.movementSystem.stop(player);
            engine.intentSystem.clearIntent(player.id);
            const direct = world.resolveFurthestReachable(player, D, { actorRadius: 0.35 });
            if (!direct) return 'refused';
            if (direct.exact) return 'direct:' + JSON.stringify([{ ...D }]);
            const det = world.resolveLocalDetour(player, D, direct, { actorRadius: 0.35 })
                ?? world.resolveTangentGraphFallback(player, D, direct, { actorRadius: 0.35 });
            return det ? 'detour:' + JSON.stringify([...det.map((w) => ({ ...w })), { ...D }]) : 'fallback';
        };
        const r1 = snapResolve();
        player.transform.position = { ...S };
        engine.movementSystem.moveTo(player, { x: 0, y: 0.85, z: 0 }, { arrivalRadius: 0.1 });
        for (let t = 0; t < 60; t++) engine.update(1 / 60);
        const r2 = snapResolve();
        check('resolution independent of driven history', r1 === r2, `${String(r1).slice(0, 48)}`);
        // 10. 150 rapid re-targets across the wall gap (2 ticks each, the
        // 30-CPS shape): latest target still drives, and every committed
        // position holds the wall floor.
        {
            resetEntityIds();
            const gz = buildWorld(gapRoom());
            const ge = new Engine(gz.world);
            registerGameInteractions(ge.interactionSystem);
            const gp = gz.player;
            gp.transform.position = { x: 0, y: 0.85, z: -5 };
            const halfH = World.entityHalfHeight(gp);
            const walls = [
                { c: { x: -1, z: 0 }, h: { x: 0.5, z: 3 } },
                { c: { x: 1, z: 0 }, h: { x: 0.5, z: 3 } },
            ];
            const clear = (q) => Math.min(...walls.map((w) => Math.sqrt(distanceSquaredSegmentToBox(
                q.x, q.z, Math.min(q.y - halfH + 0.35, q.y), q.y + halfH, w.c, w.h, 0))));
            let minC = Infinity;
            for (let k = 0; k < 150; k++) {
                const T = k % 2 === 0 ? { x: 8, z: 0 } : { x: -8, z: 0 };
                ge.movementSystem.moveTo(gp, { x: T.x, y: 0.85, z: T.z }, { arrivalRadius: 0.1 });
                for (let t = 0; t < 2; t++) {
                    ge.update(1 / 60);
                    minC = Math.min(minC, clear(gp.transform.position));
                }
            }
            const fin = gp.components.movement?.target;
            check('30-CPS retargets keep floor, latest still drives',
                minC >= 0.35 - 1e-6 && fin?.x === -8 && fin?.z === 0 && ge.movementSystem.isMoving(gp),
                `minClear=${(minC - 0.35).toFixed(4)} final=(${fin?.x},${fin?.z})`);
        }
        // 11. moving start re-resolves from the current position.
        player.transform.position = { x: -4, y: 0.85, z: -3 };
        engine.movementSystem.stop(player);
        engine.intentSystem.clearIntent(player.id);
        engine.movementSystem.moveTo(player, { x: 4, y: 0.85, z: 3 }, { arrivalRadius: 0.1 });
        for (let t = 0; t < 50; t++) engine.update(1 / 60);
        const mp = { ...player.transform.position };
        const d2 = world.resolveFurthestReachable(player, { x: -4, z: 3 }, { actorRadius: 0.35 });
        check('moving start resolves from current position', !!d2
            && Math.hypot(mp.x + 4, mp.z + 3) > 0.5, `mid=(${mp.x.toFixed(2)},${mp.z.toFixed(2)})`);
        // 12. unreachable stays truthful: a mesa-interior destination is
        // refused or falls back, and any fallback route driven through
        // production movement settles short — never inside the rock.
        {
            player.transform.position = { x: -2.5, y: 0.85, z: -2.5 };
            engine.movementSystem.stop(player);
            engine.intentSystem.clearIntent(player.id);
            const bad = { x: 3.5, z: 0 };
            const march = world.resolveFurthestReachable(player, bad, { actorRadius: 0.35 });
            if (!march) {
                check('unreachable remains fallback', true, 'march refused');
            } else if (march.exact) {
                check('unreachable remains fallback', false, 'march claimed exact inside the mesa');
            } else {
                const route = world.resolveLocalDetour(player, bad, march, { actorRadius: 0.35 })
                    ?? world.resolveTangentGraphFallback(player, bad, march, { actorRadius: 0.35 });
                if (!route) {
                    check('unreachable remains fallback', true, 'local+tangent both null');
                } else {
                    const legs = [...route.map((w) => ({ ...w }))];
                    const r = driveRoom({ x: -2.5, y: 0.85, z: -2.5 }, legs, { rig });
                    const short = Math.hypot(r.end.x - bad.x, r.end.z - bad.z) > 0.2;
                    const settled = !engine.movementSystem.isMoving(player);
                    check('unreachable remains fallback', short && settled,
                        `end=(${r.end.x.toFixed(2)},${r.end.z.toFixed(2)}) legs=${r.legsDone}/${legs.length}`);
                }
            }
        }
    }
    // 16. performance: canonical incremental cost stays negligible.
    // R&D reference: ~3.6us/call. Bounds here are generous (~50x/blanket
    // headroom); the printed means are the evidence.
    {
        const rig = buildEngine4();
        const frames = aware.collectAwarenessFrames(rig.world);
        const N = 20000;
        const t0 = performance.now();
        for (let k = 0; k < N; k++) {
            aware.suggestAwareness(2.4, 0.9, 2.0, 0.6, -0.8, 3.2, frames);
        }
        const meanUs = ((performance.now() - t0) / N) * 1000;
        rig.player.transform.position = { x: 2.4, y: 2.85, z: 0.9 };
        rig.engine.movementSystem.moveTo(rig.player, { x: 4.4, y: 2.85, z: -1.6 }, { arrivalRadius: 0.1 });
        const M = 600;
        const u0 = performance.now();
        for (let k = 0; k < M; k++) rig.engine.update(1 / 60);
        const updMs = (performance.now() - u0) / M;
        check('awareness cost negligible', meanUs < 200 && updMs < 5,
            `suggest=${meanUs.toFixed(2)}us/call update=${updMs.toFixed(3)}ms/tick`);
    }
}

// ---- 35. local movement flow: preserve legal intent ----------------------------------------------
// Flow core (engine/flow.js) against exact analytic circle/annulus
// suppliers — the promoted lab cases — plus production integration:
// open-space identity, box-face decomposition, Flow->Awareness
// ordering, Room-04 graze, hold/click behaviour, quality metrics.

{
    const flow = await import('../../src/space/geometry/flow.js');
    const faware = await import('../../src/space/geometry/awareness.js');
    check('flow law constants',
        flow.FLOW_DEADBAND === 0.05 && flow.FLOW_RUNGS.join(',') === '0.5,0.25,0.125,0');
    // Exact analytic suppliers: circle radius 2, actor 0.35.
    const FR = 2.0, FAR = 0.35, FH = 3.2 / 60;
    const cProbe = (Ro = Infinity) => (x, z) => {
        const r = Math.hypot(x, z);
        return r >= FR + FAR - 1e-12 && r <= Ro - FAR + 1e-12;
    };
    const cNormal = (px, pz) => {
        const r = Math.hypot(px, pz) || 1;
        return { nx: px / r, nz: pz / r };
    };
    const pol = (th, r) => ({ x: Math.cos(th) * r, z: Math.sin(th) * r });
    const fOrbit = (th0, c, { dir = 1, inward = 0, laps = 1, Ro = Infinity, cap = 120000 } = {}) => {
        const probe = cProbe(Ro);
        let p = pol(th0, FR + FAR + c);
        const inw = inward * Math.PI / 180;
        const S = {
            steps: 0, acc: 0, minC: Infinity, maxC: -Infinity, minDth: Infinity,
            maxCorr: 0, refusals: 0, stalls: 0, clips: 0, reversals: 0,
            req: 0, ach: 0, done: false, rungs: new Set(),
        };
        let ps = 0;
        for (let k = 0; k < cap; k++) {
            const th = Math.atan2(p.z, p.x);
            const ux = -Math.sin(th) * dir, uz = Math.cos(th) * dir;
            const nx = Math.cos(th), nz = Math.sin(th);
            const d = { x: ux * Math.cos(inw) - nx * Math.sin(inw), z: uz * Math.cos(inw) - nz * Math.sin(inw) };
            const f = flow.suggestFlow(p.x, p.z, d.x, d.z, FH, probe, cNormal);
            S.steps++;
            S.maxCorr = Math.max(S.maxCorr, f.angleDeg);
            if (f.rung !== null) S.rungs.add(f.rung);
            const q = { x: p.x + f.mx * FH, z: p.z + f.mz * FH };
            if (!probe(q.x, q.z)) { S.refusals++; S.stalls++; continue; }
            const t0 = Math.atan2(p.z, p.x);
            S.req += FH * (d.x * ux + d.z * uz);
            S.ach += (q.x - p.x) * ux + (q.z - p.z) * uz;
            p = q;
            let dth = Math.atan2(p.z, p.x) - t0;
            if (dth > Math.PI) dth -= 2 * Math.PI;
            if (dth < -Math.PI) dth += 2 * Math.PI;
            S.acc += dth;
            const cl = Math.hypot(p.x, p.z) - (FR + FAR);
            S.minC = Math.min(S.minC, cl);
            S.maxC = Math.max(S.maxC, cl);
            if (cl < -1e-9) S.clips++;
            S.minDth = Math.min(S.minDth, dth);
            const sg = Math.sign(dth);
            if (sg !== 0 && ps !== 0 && sg !== ps) S.reversals++;
            if (sg !== 0) ps = sg;
            if (Math.abs(S.acc) >= laps * 2 * Math.PI) { S.done = true; break; }
        }
        S.end = p;
        S.eff = S.req > 1e-9 ? S.ach / S.req : 0;
        return S;
    };
    const fHold = (phiDeg, steps = 120) => {
        const probe = cProbe();
        const phi = phiDeg * Math.PI / 180;
        const d0 = { x: -Math.sin(phi), z: Math.cos(phi) };
        let p = pol(0, FR + FAR + 0.01);
        const S = { arc: 0, stalls: 0, refusals: 0, minC: Infinity };
        for (let k = 0; k < steps; k++) {
            const f = flow.suggestFlow(p.x, p.z, d0.x, d0.z, FH, probe, cNormal);
            const q = { x: p.x + f.mx * FH, z: p.z + f.mz * FH };
            if (!probe(q.x, q.z)) { S.refusals++; S.stalls++; continue; }
            const t0 = Math.atan2(p.z, p.x);
            p = q;
            S.arc += Math.atan2(p.z, p.x) - t0;
            S.minC = Math.min(S.minC, Math.hypot(p.x, p.z) - (FR + FAR));
        }
        return S;
    };
    // 7. open-space identity is numerically exact (non-unit input kept whole).
    {
        const any = () => true;
        const no = () => null;
        const a = flow.suggestFlow(5, 5, 0.6, 0.8, 0.05, any, no);
        const b = flow.suggestFlow(5, 5, 3, 4, 0.05, any, no);
        check('flow open-space identity is exact',
            a.mx === 0.6 && a.mz === 0.8 && b.mx === 3 && b.mz === 4 && !a.active && a.rung === null);
    }
    // 1/2. exact contact: tangent moves (identity), inward is laddered, inside refused.
    {
        const probe = cProbe();
        const t = flow.suggestFlow(FR + FAR, 0, 0, 1, FH, probe, cNormal);
        const inw = flow.suggestFlow(FR + FAR, 0, -1, 0.2, FH, probe, cNormal);
        const head = flow.suggestFlow(FR + FAR, 0, -1, 0, FH, probe, cNormal);
        check('exact contact tangent is identity', t.mx === 0 && t.mz === 1 && !t.active);
        check('inward intent is laddered, stays legal',
            inw.active && inw.rung !== null && inw.rung < 1
            && probe(FR + FAR + inw.mx * FH, inw.mz * FH));
        check('head-on at contact stops without a side', !head.active && head.rung === null);
        check('epsilon-inside path refused', probe(FR + FAR - 0.001, 0) === false);
    }
    // 3/4/5/6. CW + CCW orbits, then five laps each.
    for (const dir of [1, -1]) {
        const o = fOrbit(0.3, 0.01, { dir, laps: 1 });
        check(`flow orbit ${dir === 1 ? 'CCW' : 'CW'} completes clean`,
            o.done && o.clips === 0 && o.stalls === 0 && o.refusals === 0 && o.reversals === 0 && o.minC >= -1e-9,
            `steps=${o.steps} minC=${o.minC.toFixed(4)}`);
    }
    for (const dir of [1, -1]) {
        const o = fOrbit(0, 0.01, { dir, laps: 5 });
        check(`flow five-lap ${dir === 1 ? 'CCW' : 'CW'} holds clearance`,
            o.done && o.clips === 0 && o.stalls === 0 && o.minC >= -1e-9,
            `steps=${o.steps} band=[${o.minC.toFixed(4)},${o.maxC.toFixed(4)}]`);
    }
    // 7. starts every 15 degrees.
    {
        let ok = true, worst = 0;
        for (let k = 0; k < 24; k++) {
            const o = fOrbit(k * Math.PI / 12, 0.01, { laps: 1 });
            ok = ok && o.done && o.stalls === 0 && o.clips === 0;
            worst = Math.max(worst, o.stalls);
        }
        check('flow starts all 24 sectors', ok, `worstStalls=${worst}`);
    }
    // 8. rubbing reversal: CCW half-lap then CW back, always legal.
    {
        const probe = cProbe();
        let p = pol(0, FR + FAR + 0.01), phase = 1, acc1 = 0, acc2 = 0;
        let minC = Infinity, stalls = 0, flips = 0;
        for (let k = 0; k < 60000; k++) {
            const th = Math.atan2(p.z, p.x);
            const dir = phase === 1 ? 1 : -1;
            const f = flow.suggestFlow(p.x, p.z, -Math.sin(th) * dir, Math.cos(th) * dir, FH, probe, cNormal);
            const q = { x: p.x + f.mx * FH, z: p.z + f.mz * FH };
            if (!probe(q.x, q.z)) { stalls++; continue; }
            let dth = Math.atan2(q.z, q.x) - th;
            if (dth > Math.PI) dth -= 2 * Math.PI;
            if (dth < -Math.PI) dth += 2 * Math.PI;
            p = q;
            minC = Math.min(minC, Math.hypot(p.x, p.z) - (FR + FAR));
            if (dth * dir < 0) flips++;
            if (phase === 1) { acc1 += dth; if (acc1 >= Math.PI) phase = 2; }
            else { acc2 -= dth; if (acc2 >= Math.PI) break; }
        }
        check('flow reversal rubs legally both ways',
            minC >= -1e-9 && stalls === 0 && flips === 0 && phase === 2 && acc2 >= Math.PI,
            `minC=${minC.toFixed(4)} stalls=${stalls}`);
    }
    // 9/10/11/12. hold forgiveness to 85, head-on stop, no side invented.
    {
        const h75 = fHold(75), h85 = fHold(85), h90 = fHold(90);
        const h90b = (() => {
            const probe = cProbe();
            let p = pol(Math.PI, FR + FAR + 0.01), arc = 0;
            for (let k = 0; k < 120; k++) {
                const f = flow.suggestFlow(p.x, p.z, 1, 0, FH, probe, cNormal);
                const q = { x: p.x + f.mx * FH, z: p.z + f.mz * FH };
                if (!probe(q.x, q.z)) continue;
                const t0 = Math.atan2(p.z, p.x);
                p = q;
                arc += Math.atan2(p.z, p.x) - t0;
            }
            return arc;
        })();
        check('flow 75deg hold flows', h75.arc * 180 / Math.PI > 100 && h75.stalls === 0,
            `arc=${(h75.arc * 180 / Math.PI).toFixed(1)} minC=${h75.minC.toFixed(4)}`);
        check('flow 85deg hold flows', h85.arc * 180 / Math.PI > 100 && h85.stalls === 0,
            `arc=${(h85.arc * 180 / Math.PI).toFixed(1)} minC=${h85.minC.toFixed(4)}`);
        check('flow 90deg head-on stops, no side invented', h90.arc === 0 && h90b === 0,
            `arcA=${h90.arc.toFixed(3)} arcB=${h90b.toFixed(3)}`);
    }
    // 13/14/15. annulus hug at +0.05/+0.02/+0.01: full orbit, zero everything.
    for (const w of [0.05, 0.02, 0.01]) {
        const Ro = FR + 2 * FAR + w;
        const o = fOrbit(0, w / 2, { laps: 1, Ro, inward: 8 });
        check(`flow annulus +${w.toFixed(2)} rubs clean`,
            o.done && o.clips === 0 && o.stalls === 0 && o.refusals === 0,
            `steps=${o.steps} band=[${o.minC.toFixed(4)},${o.maxC.toFixed(4)}]`);
    }
    // Production adapter: exact sphere normal via synthetic world.
    {
        const fakeWorld = {
            allSolids: () => [],
            entities: new Map([['ball', {
                id: 'ball', transform: { position: { x: 5, y: 0.85, z: 0 }, scale: 1, yaw: 0 },
                components: { collision: { blocksMovement: true, shape: 'sphere', radius: 1.0 } },
            }]]),
        };
        const fakeActor = {
            id: 'p', transform: { position: { x: 0, y: 0.85, z: 0 }, scale: 1 },
            components: { collision: { blocksMovement: false, shape: 'aabb', halfExtents: { x: 0.3, y: 0.8, z: 0.3 } } },
        };
        const n = flow.flowNormalAt(fakeWorld, fakeActor, 7, 0, 0.05, 0.35);
        check('flow sphere normal is exact radial',
            n && Math.abs(n.nx - 1) < 1e-9 && Math.abs(n.nz) < 1e-9, JSON.stringify(n));
        const none = flow.flowNormalAt(fakeWorld, fakeActor, -20, 0.05, 0.35);
        void none;
    }
    // Production adapter in a box room: open identity, oblique flow, head-on stop.
    {
        const map = {
            formatVersion: 2,
            space: { footprint: [[-12, -12], [12, -12], [12, 12], [-12, 12]], height: 6, wallThickness: 0.4, floorSurface: 'floor-stone', wallSurface: 'wall-plaster' },
            playerSpawn: { position: { x: 0, y: 0.85, z: 0 }, yaw: 0, scale: 1 },
            solids: [{ id: 'wall', kind: 'box', transform: { position: { x: 2, y: 1, z: 0 }, yaw: 0, scale: 1 }, size: { x: 1, y: 2, z: 8 }, surfaceId: 'wall-plaster' }],
            entities: [],
        };
        resetEntityIds();
        const { world, player } = buildWorld(map);
        const halfH = World.entityHalfHeight(player);
        const feet = 0.85 - halfH;
        const probe = (x, z) => world.isPoseFree(player, { x, y: 0.85, z }, 0.35, 0.05);
        const normalAt = (x, z) => flow.flowNormalAt(world, player, x, z, feet, 0.35);
        const id = flow.suggestFlow(-4, 0, 0.6, 0.8, 0.05, probe, normalAt);
        check('production open-space flow is exact', id.mx === 0.6 && id.mz === 0.8 && !id.active);
        // 0.38 m from the x=1.5 face: straight step (0.053) is illegal.
        const ob = flow.suggestFlow(1.12, 0, Math.SQRT1_2, Math.SQRT1_2, FH, probe, normalAt);
        const sgn = Math.sign(ob.mx * ob.tangent.tx + ob.mz * ob.tangent.tz);
        check('production oblique contact flows legally',
            ob.active && ob.rung !== null && ob.rung < 1
            && probe(1.12 + ob.mx * FH, ob.mz * FH) && sgn !== 0,
            `rung=${ob.rung} ang=${ob.angleDeg.toFixed(1)} n=(${ob.normal.nx.toFixed(2)},${ob.normal.nz.toFixed(2)})`);
        const ho = flow.suggestFlow(1.12, 0, 1, 0, FH, probe, normalAt);
        check('production head-on stops without a side', !ho.active && ho.rung === null);
    }
    // Ordering proof: awareness demonstrably consumes flow output.
    // Recompute suggestAwareness from the RECORDED flow output mid-drive;
    // exact equality means the pipeline is desired -> Flow -> Awareness.
    {
        const rig = buildEngine4();
        const { world, player, engine } = rig;
        const S = { x: 2.4, y: 2.85, z: 0.9 }, D = { x: 4.4, z: -1.6 };
        player.transform.position = { ...S };
        engine.movementSystem.stop(player);
        engine.intentSystem.clearIntent(player.id);
        const direct = world.resolveFurthestReachable(player, D, { actorRadius: 0.35 });
        const det = world.resolveLocalDetour(player, D, direct, { actorRadius: 0.35 })
            ?? world.resolveTangentGraphFallback(player, D, direct, { actorRadius: 0.35 });
        check('flow graze click still routes', !!det && !direct.exact);
        if (det) {
            const legs = [...det.map((w) => ({ ...w })), { ...D }];
            const legsJSON = JSON.stringify(legs);
            const drive = (withFlow) => {
                engine.movementSystem.flowEnabled = withFlow;
                player.transform.position = { ...S };
                engine.movementSystem.stop(player);
                engine.intentSystem.clearIntent(player.id);
                let refusals = 0, flowActs = 0, orderOk = true, commits = 0, fresh = 0;
                const origTry = world.tryMove.bind(world);
                world.tryMove = (e, pos, r = 0.35, m = 0) => {
                    // Pre-call position: the entry belongs to THIS step iff
                    // it was recorded from here (arrival/settle steps shape
                    // nothing, so their stale entries are skipped).
                    const pre = e.id === player.id ? { ...player.transform.position } : null;
                    const ok = origTry(e, pos, r, m);
                    if (e.id === player.id) {
                        commits++;
                        if (!ok) refusals++;
                        const a = engine.movementSystem.lastAwarenessFor(e.id);
                        if (a && pre.x === a.px && pre.z === a.pz) {
                            fresh++;
                            if (a.fActive) flowActs++;
                            // Recompute awareness from recorded flow output.
                            const mv = player.components.movement;
                            const hh = World.entityHalfHeight(player);
                            const tgt = mv?.target;
                            // Bit-exact production formula (sqrt, not hypot).
                            const dist = tgt
                                ? Math.sqrt((tgt.x - pre.x) * (tgt.x - pre.x) + (tgt.z - pre.z) * (tgt.z - pre.z))
                                : Infinity;
                            const re = faware.suggestAwareness(a.px, a.pz, pre.y - hh,
                                a.fx, a.fz, mv?.speed ?? 3.2,
                                faware.collectAwarenessFrames(world), { approachDist: dist });
                            if (re.sx !== a.sx || re.sz !== a.sz) orderOk = false;
                        }
                    }
                    return ok;
                };
                let li = 0, still = 0, prevP = { ...S };
                engine.movementSystem.moveTo(player, { x: legs[0].x, y: S.y, z: legs[0].z }, { arrivalRadius: 0.1 });
                for (let t = 0; t < 3000; t++) {
                    engine.update(1 / 60);
                    const q = player.transform.position;
                    if (Math.hypot(q.x - prevP.x, q.z - prevP.z) > 1e-9) still = 0;
                    else if (++still > 600) break;
                    prevP = { ...q };
                    if (Math.hypot(q.x - legs[li].x, q.z - legs[li].z) <= 0.1) {
                        li++;
                        if (li >= legs.length) break;
                        engine.movementSystem.moveTo(player, { x: legs[li].x, y: S.y, z: legs[li].z }, { arrivalRadius: 0.1 });
                    }
                }
                world.tryMove = origTry;
                engine.movementSystem.flowEnabled = true;
                return { end: { ...player.transform.position }, refusals, flowActs, orderOk, commits, fresh, legsDone: li };
            };
            const on = drive(true);
            const off = drive(false);
            const arrived = (r) => Math.hypot(r.end.x - D.x, r.end.z - D.z) <= 0.15;
            check('flow output plumbs into awareness every commit', on.orderOk && off.orderOk && on.fresh > 50,
                `onFresh=${on.fresh} onOk=${on.orderOk} offFresh=${off.fresh} offOk=${off.orderOk} flowActive=${on.flowActs}`);
            check('flow Room-04 arrives, route untouched',
                arrived(on) && arrived(off) && on.legsDone === legs.length,
                `on=(${on.end.x.toFixed(3)},${on.end.z.toFixed(3)}) off=(${off.end.x.toFixed(3)},${off.end.z.toFixed(3)})`);
            check('flow reduces collision refusals',
                on.refusals <= off.refusals, `on=${on.refusals} off=${off.refusals}`);
            check('resolution identical with flow on/off', JSON.stringify(legs) === legsJSON);
        }
    }
    // Hold-to-move production: oblique preserves progress, head-on stops.
    // The wall spans the full room so the oblique target is genuinely
    // behind it (no corner to slip around): progress must come from
    // tangential flow along the face, never penetration.
    {
        const map = {
            formatVersion: 2,
            space: { footprint: [[-12, -12], [12, -12], [12, 12], [-12, 12]], height: 6, wallThickness: 0.4, floorSurface: 'floor-stone', wallSurface: 'wall-plaster' },
            playerSpawn: { position: { x: 0, y: 0.85, z: 0 }, yaw: 0, scale: 1 },
            solids: [{ id: 'wall', kind: 'box', transform: { position: { x: 2, y: 1, z: 0 }, yaw: 0, scale: 1 }, size: { x: 1, y: 2, z: 24 }, surfaceId: 'wall-plaster' }],
            entities: [],
        };
        const holdDrive = (S, T, ticks) => {
            resetEntityIds();
            const built = buildWorld(map);
            const eng = new Engine(built.world);
            registerGameInteractions(eng.interactionSystem);
            const pl = built.player;
            pl.transform.position = { ...S };
            let minFace = Infinity, refusals = 0, orderOk = true, flowAct = false, fresh = 0;
            const orig = built.world.tryMove.bind(built.world);
            built.world.tryMove = (e, pos, r = 0.35, m = 0) => {
                const pre = e.id === pl.id ? { ...pl.transform.position } : null;
                const ok = orig(e, pos, r, m);
                if (e.id === pl.id) {
                    if (!ok) refusals++;
                    const a = eng.movementSystem.lastAwarenessFor(pl.id);
                    if (a && pre.x === a.px && pre.z === a.pz) {
                        fresh++;
                        if (a.fActive) flowAct = true;
                        const mv = pl.components.movement;
                        const hh = World.entityHalfHeight(pl);
                        const tgt = mv?.target;
                        // Bit-exact production formula (sqrt, not hypot).
                        const dist = tgt
                            ? Math.sqrt((tgt.x - pre.x) * (tgt.x - pre.x) + (tgt.z - pre.z) * (tgt.z - pre.z))
                            : Infinity;
                        const re = faware.suggestAwareness(a.px, a.pz, pre.y - hh, a.fx, a.fz,
                            mv?.speed ?? 3.2, faware.collectAwarenessFrames(built.world), { approachDist: dist });
                        if (re.sx !== a.sx || re.sz !== a.sz) orderOk = false;
                    }
                }
                return ok;
            };
            eng.movementSystem.moveTo(pl, { ...T }, { arrivalRadius: 0.1 });
            for (let t = 0; t < ticks; t++) {
                eng.update(1 / 60);
                const q = pl.transform.position;
                minFace = Math.min(minFace, 1.5 - q.x - 0.35);
            }
            built.world.tryMove = orig;
            return { end: { ...pl.transform.position }, minFace, refusals, moving: eng.movementSystem.isMoving(pl), orderOk, flowAct, fresh };
        };
        // Unreachable-behind-wall target: progress must come from
        // tangential flow (z advances to the target line, x pinned at
        // the margin), then stall — never penetration, never arrival.
        const obl = holdDrive({ x: 0, y: 0.85, z: -3 }, { x: 10, y: 0.85, z: 6 }, 400);
        check('production oblique hold flows along wall',
            obl.end.z >= 5.5 && obl.minFace >= -1e-6 && obl.end.x < 1.5 - 0.35 + 1e-6,
            `end=(${obl.end.x.toFixed(2)},${obl.end.z.toFixed(2)}) minFace=${obl.minFace.toFixed(4)} ref=${obl.refusals}`);
        check('flow ordering proven where flow acts', obl.orderOk && obl.flowAct,
            `orderOk=${obl.orderOk} flowActive=${obl.flowAct}`);
        const hon = holdDrive({ x: 0, y: 0.85, z: 0 }, { x: 10, y: 0.85, z: 0 }, 400);
        check('production head-on hold stops, invents no side',
            !hon.moving && Math.abs(hon.end.z) < 0.05 && hon.end.x < 1.5 - 0.35 + 1e-6 && hon.refusals > 0,
            `end=(${hon.end.x.toFixed(2)},${hon.end.z.toFixed(4)}) ref=${hon.refusals}`);
    }
    // Performance: canonical flow cost (production probe + normal).
    {
        const rig = buildEngine4();
        const { world, player } = rig;
        player.transform.position = { x: 2.4, y: 2.85, z: 0.9 };
        const halfH = World.entityHalfHeight(player);
        const feet = 2.85 - halfH;
        const probe = (x, z) => world.isPoseFree(player, { x, y: 2.85, z }, 0.35, 0.05);
        const normalAt = (x, z) => flow.flowNormalAt(world, player, x, z, feet, 0.35);
        const N = 20000;
        const t0 = performance.now();
        for (let k = 0; k < N; k++) flow.suggestFlow(2.4, 0.9, 0.6, -0.8, 0.05, probe, normalAt);
        const meanUs = ((performance.now() - t0) / N) * 1000;
        check('flow cost negligible', meanUs < 200, `suggest=${meanUs.toFixed(2)}us/call`);
    }
}

// ---- 37. movement shape lab: straight-surface isolation ----------------------------------------------
// Headless twin of room-flow-lab: plain-box angle sweep (actual
// tangent/stall transition), corner transfer both directions, sharp vs
// rounded shoulder, yawed-box equivalence, straight-gap sweep, and
// Flow-only vs Flow+Awareness. Laws frozen: rungs/deadband/radius
// untouched; this section MEASURES the production pipeline.
{
    const flow = await import('../../src/space/geometry/flow.js');
    const faware = await import('../../src/space/geometry/awareness.js');
    const wallRoom = (yaw = 0, gap = null) => {
        const solids = gap === null
            ? [{ id: 'wall', kind: 'box', transform: { position: { x: 2, y: 1, z: 0 }, yaw, scale: 1 }, size: { x: 1, y: 2, z: 24 }, surfaceId: 'wall-plaster' }]
            : [
                { id: 'w', kind: 'box', transform: { position: { x: -gap / 2 - 0.5, y: 1, z: 0 }, yaw: 0, scale: 1 }, size: { x: 1, y: 2, z: 8 }, surfaceId: 'wall-plaster' },
                { id: 'e', kind: 'box', transform: { position: { x: gap / 2 + 0.5, y: 1, z: 0 }, yaw: 0, scale: 1 }, size: { x: 1, y: 2, z: 8 }, surfaceId: 'wall-plaster' },
            ];
        return {
            formatVersion: 2,
            space: { footprint: [[-12, -12], [12, -12], [12, 12], [-12, 12]], height: 6, wallThickness: 0.4, floorSurface: 'floor-stone', wallSurface: 'wall-plaster' },
            playerSpawn: { position: { x: 0, y: 0.85, z: 0 }, yaw: 0, scale: 1 },
            solids, entities: [],
        };
    };
    // Hold-equivalent drive: unreachable-behind target via moveTo, fixed
    // ticks; progress must come from local tangential flow, never routing
    // (single wall spans the room — no corner to slip around).
    const holdDrive = (map, S, legs, ticks, modes = {}) => {
        resetEntityIds();
        const built = buildWorld(map);
        const eng = new Engine(built.world);
        registerGameInteractions(eng.interactionSystem);
        if (modes.flow === false) eng.movementSystem.flowEnabled = false;
        if (modes.aware === false) eng.movementSystem.awarenessEnabled = false;
        const pl = built.player;
        pl.transform.position = { ...S };
        let refusals = 0, stalls = 0, flowAct = false, lastRung = null, lastFang = 0;
        let minClear = Infinity, prev = null, path = 0;
        const orig = built.world.tryMove.bind(built.world);
        built.world.tryMove = (e, pos, r = 0.35, m = 0) => {
            const ok = orig(e, pos, r, m);
            if (e.id === pl.id && !ok) refusals++;
            return ok;
        };
        const legList = Array.isArray(legs) ? legs : [legs];
        const per = Math.max(60, Math.floor(ticks / legList.length));
        for (const T of legList) {
            eng.movementSystem.moveTo(pl, { ...T }, { arrivalRadius: 0.1 });
            for (let t = 0; t < per; t++) {
                eng.update(1 / 60);
                const q = pl.transform.position;
                if (prev && Math.hypot(q.x - prev.x, q.z - prev.z) < 1e-9) stalls++;
                if (prev) path += Math.hypot(q.x - prev.x, q.z - prev.z);
                prev = { ...q };
                const a = eng.movementSystem.lastAwarenessFor(pl.id);
                if (a) {
                    if (a.fActive) { flowAct = true; lastRung = a.frung; lastFang = a.fang; }
                    if (a.nearest) minClear = Math.min(minClear, a.nearest.d - 0.35);
                }
                if (!eng.movementSystem.isMoving(pl)) break;
            }
        }
        built.world.tryMove = orig;
        return { end: { ...pl.transform.position }, refusals, stalls, flowAct, lastRung, lastFang, minClear, moving: eng.movementSystem.isMoving(pl), path };
    };
    // Plain-box angle sweep: inward angle from tangent 0..90.
    const sweep = [];
    for (const deg of [0, 15, 30, 45, 60, 70, 75, 80, 85, 88, 89, 90]) {
        const ph = deg * Math.PI / 180;
        const S = { x: 0.5, y: 0.85, z: -4 };
        const T = { x: S.x + 12 * Math.sin(ph), y: 0.85, z: S.z + 12 * Math.cos(ph) };
        const r = holdDrive(wallRoom(0), S, T, 400);
        const dz = r.end.z - S.z;
        sweep.push({ deg, dz, ...r });
        const pred = Math.min(12, 21.3 * Math.cos(ph));
        // Steep angles ride the axis-separated slide fallback (the shaped
        // step is refused every tick — see ref counts) at a reduced rate:
        // measured dz/pred ≈ 0.56 at 60/70/75deg, stable across angles.
        // Threshold 0.5 requires substantial progress with margin.
        if (deg <= 75) {
            check(`box sweep ${deg}deg preserves tangential progress`, dz > 0.5 * pred,
                `dz=${dz.toFixed(2)} pred~${pred.toFixed(2)} rung=${r.lastRung} fang=${r.lastFang.toFixed(1)} ref=${r.refusals}`);
        } else if (deg <= 85) {
            check(`box sweep ${deg}deg still flows near head-on`, dz > 0.5 * pred,
                `dz=${dz.toFixed(2)} pred~${pred.toFixed(2)} rung=${r.lastRung} fang=${r.lastFang.toFixed(1)} ref=${r.refusals}`);
        } else if (deg === 90) {
            check('box sweep 90deg head-on stops, invents no side',
                !r.moving && Math.abs(dz) < 0.1 && r.refusals > 0,
                `dz=${dz.toFixed(3)} ref=${r.refusals}`);
        }
        check(`box sweep ${deg}deg never penetrates`, r.minClear >= -1e-6, `minClear=${r.minClear.toFixed(4)}`);
    }
    // Actual transition: report the narrowest angle that still flows.
    const flowing = sweep.filter((s) => s.deg < 90 && (s.end.z - (-4)) > 0.5).map((s) => s.deg);
    const actualTransition = Math.max(...flowing);
    check('box sweep transition measured (deadband predicts ~87deg)',
        actualTransition >= 85 && actualTransition <= 89, `lastFlowing=${actualTransition}dz88=${(sweep.find((s) => s.deg === 88).end.z + 4).toFixed(2)} dz89=${(sweep.find((s) => s.deg === 89).end.z + 4).toFixed(2)}`);
    // Yawed-box behaviour at 45deg inward, relative to the local face.
    // ISOLATION FINDING: strict local-face equivalence does NOT hold.
    // The rigidly-rotated relationship wedges at 30-45deg and escapes at
    // 60deg — the axis-separated slide fallback preserves clearance only
    // on axis-aligned faces. Steep intent (45deg vs awareness's 25deg cap)
    // presses the actor to sub-stride clearance; once clearance < stride,
    // tangent steps clip the diagonal face (box-actor corners), both axis
    // steps penetrate, and the move stalls with the target dropped.
    // Flow-only wedges identically, so this is not an Awareness
    // interaction (case C excluded for this configuration).
    const yawRes = [];
    for (const deg of [0, 15, 30, 45, 60]) {
        const yaw = deg * Math.PI / 180;
        // Rotate the whole relationship: start/face geometry rotated by yaw
        // about the wall centre (2,0) so intent stays 45deg to the local face.
        const c = Math.cos(yaw), s = Math.sin(yaw);
        const rot = (x, z) => ({ x: 2 + c * (x - 2) + s * z, z: -s * (x - 2) + c * z });
        const S0 = rot(0.5, -4), T0 = rot(0.5 + 12 * Math.SQRT1_2, -4 + 12 * Math.SQRT1_2);
        const both = holdDrive(wallRoom(yaw), { ...S0, y: 0.85 }, { ...T0, y: 0.85 }, 400);
        const flowOnly = holdDrive(wallRoom(yaw), { ...S0, y: 0.85 }, { ...T0, y: 0.85 }, 400, { aware: false });
        const prog = Math.hypot(both.end.x - S0.x, both.end.z - S0.z);
        const progF = Math.hypot(flowOnly.end.x - S0.x, flowOnly.end.z - S0.z);
        yawRes.push({ deg, prog, moving: both.moving, minClear: both.minClear, ref: both.refusals, progF });
        check(`yawed box ${deg}deg never penetrates`, both.minClear >= -1e-6,
            `minClear=${both.minClear === Infinity ? 'open' : both.minClear.toFixed(3)}`);
    }
    {
        const by = Object.fromEntries(yawRes.map((r) => [r.deg, r]));
        check('yawed 15deg matches local-face behaviour',
            by[15].prog > 0.75 * by[0].prog && by[15].prog < 1.33 * by[0].prog,
            `prog=${by[15].prog.toFixed(2)} base=${by[0].prog.toFixed(2)}`);
        // RE-RECORDED under "click freely" (2026-11-04): 30deg used to
        // degrade and 45deg to wedge (prog < 2). The wedge came from the
        // world-axis per-axis snap on the direct step (removed for the
        // left/right symmetry law): both now flow like the local face.
        check('yawed 30deg matches local-face behaviour (was: degrades)',
            by[30].prog > 0.75 * by[0].prog && by[30].prog < 1.33 * by[0].prog,
            `prog=${by[30].prog.toFixed(2)} base=${by[0].prog.toFixed(2)}`);
        check('yawed 45deg no longer wedges (was: wedges at sub-stride clearance)',
            by[45].prog > 0.75 * by[0].prog && by[45].prog < 1.33 * by[0].prog,
            `prog=${by[45].prog.toFixed(2)} minClear=${by[45].minClear.toFixed(3)} ref=${by[45].ref}`);
        check('yawed 60deg escapes via axis slide',
            by[60].prog > 0.75 * by[0].prog && by[60].prog < 1.33 * by[0].prog,
            `prog=${by[60].prog.toFixed(2)} base=${by[0].prog.toFixed(2)}`);
        check('yawed wedge is not an awareness interaction (flow-only identical)',
            Math.abs(by[45].progF - by[45].prog) < 0.5,
            `flowOnly=${by[45].progF.toFixed(2)} both=${by[45].prog.toFixed(2)}`);
    }
    // Flow-only vs Flow+Awareness at 45deg: report the split, require legality.
    {
        const S = { x: 0.5, y: 0.85, z: -4 };
        const T = { x: S.x + 12 * Math.SQRT1_2, y: 0.85, z: S.z + 12 * Math.SQRT1_2 };
        const both = holdDrive(wallRoom(0), S, T, 400, {});
        const flowOnly = holdDrive(wallRoom(0), S, T, 400, { aware: false });
        const neither = holdDrive(wallRoom(0), S, T, 400, { flow: false, aware: false });
        const dzB = both.end.z - S.z, dzF = flowOnly.end.z - S.z, dzN = neither.end.z - S.z;
        check('flow+awareness never penetrates at 45deg', both.minClear >= -1e-6 && flowOnly.minClear >= -1e-6);
        check('flow carries the progress (awareness refines, not drives)',
            dzF > 0.6 * dzB && dzB >= dzF - 0.5, `both=${dzB.toFixed(2)} flowOnly=${dzF.toFixed(2)} raw=${dzN.toFixed(2)}`);
    }
    // Corner transfer both directions + sharp-vs-rounded shoulder.
    // Sharp: 1.7m box (lab-sharp dims). Round: same box with a tangent
    // R=0.85 orb on the working face (stadium end — honest union
    // geometry, disc visual == sphere blocker). Each room gets its own
    // tight-hug line (same start side, same exit side, same strategy);
    // metrics compared: arrival, refusals, stalls, path, min clearance
    // (sampled directly against box AND orb), max Flow-normal jump
    // (continuity of the decomposed-against surface).
    const cornerRoom = (orbX) => ({
        formatVersion: 2,
        space: { footprint: [[-12, -12], [12, -12], [12, 12], [-12, 12]], height: 6, wallThickness: 0.4, floorSurface: 'floor-stone', wallSurface: 'wall-plaster' },
        playerSpawn: { position: { x: 0, y: 0.85, z: 0 }, yaw: 0, scale: 1 },
        solids: [{ id: 'box', kind: 'box', transform: { position: { x: 0, y: 1, z: 0 }, yaw: 0, scale: 1 }, size: { x: 1.7, y: 2, z: 1.7 }, surfaceId: 'wall-plaster' }],
        entities: orbX === null ? [] : [{ definition: 'lab-orb', id: 'orb-e', transform: { position: { x: orbX, y: 0.85, z: 0 }, yaw: 0, scale: 1 }, params: { radius: 0.85, height: 1.7 } }],
    });
    const cornerDrive = (withOrb, orbX, S, legs) => {
        resetEntityIds();
        const built = buildWorld(cornerRoom(withOrb ? orbX : null));
        const eng = new Engine(built.world);
        registerGameInteractions(eng.interactionSystem);
        const pl = built.player;
        pl.transform.position = { ...S };
        let refusals = 0, stalls = 0, minClear = Infinity, maxJump = 0, prevN = null;
        let prev = null, path = 0;
        const reached = [];
        const orig = built.world.tryMove.bind(built.world);
        built.world.tryMove = (e, pos, r = 0.35, m = 0) => {
            const ok = orig(e, pos, r, m);
            if (e.id === pl.id && !ok) refusals++;
            return ok;
        };
        for (const T of legs) {
            eng.movementSystem.moveTo(pl, { ...T }, { arrivalRadius: 0.1 });
            for (let t = 0; t < 300; t++) {
                eng.update(1 / 60);
                const q = pl.transform.position;
                if (prev && Math.hypot(q.x - prev.x, q.z - prev.z) < 1e-9) stalls++;
                if (prev) path += Math.hypot(q.x - prev.x, q.z - prev.z);
                prev = { ...q };
                const dBox = Math.sqrt(distanceSquaredSegmentToBox(q.x, q.z, 0, 1.7,
                    { x: 0, y: 1, z: 0 }, { x: 0.85, y: 1, z: 0.85 }, 0)) - 0.35;
                const dOrb = withOrb ? Math.hypot(q.x - orbX, q.z) - 0.85 - 0.35 : Infinity;
                minClear = Math.min(minClear, dBox, dOrb);
                const a = eng.movementSystem.lastAwarenessFor(pl.id);
                if (a?.fActive && a.fnx !== null && a.fnx !== undefined) {
                    if (prevN) {
                        const dot = Math.max(-1, Math.min(1, prevN[0] * a.fnx + prevN[1] * a.fnz));
                        maxJump = Math.max(maxJump, Math.acos(dot) * 180 / Math.PI);
                    }
                    prevN = [a.fnx, a.fnz];
                }
                if (!eng.movementSystem.isMoving(pl)) break;
            }
            const q = pl.transform.position;
            reached.push(Math.hypot(q.x - T.x, q.z - T.z) < 0.25);
        }
        built.world.tryMove = orig;
        return { end: { ...pl.transform.position }, refusals, stalls, minClear, maxJump, reached, path };
    };
    const cornerLegsCW = [
        { x: 0, y: 0.85, z: -1.25 }, { x: 1.3, y: 0.85, z: -1.3 },
        { x: 1.3, y: 0.85, z: 0.6 }, { x: 1.3, y: 0.85, z: 2.6 },
    ];
    const cornerLegsCCW = cornerLegsCW.map((w) => ({ ...w, x: -w.x }));
    const roundLegsCW = [
        { x: 0, y: 0.85, z: -1.25 }, { x: 2.0, y: 0.85, z: -1.6 },
        { x: 3.0, y: 0.85, z: -0.3 }, { x: 3.0, y: 0.85, z: 1.8 },
    ];
    const roundLegsCCW = roundLegsCW.map((w) => ({ ...w, x: -w.x }));
    const sharpCW = cornerDrive(false, 0, { x: 0, y: 0.85, z: -2.6 }, cornerLegsCW);
    const sharpCCW = cornerDrive(false, 0, { x: 0, y: 0.85, z: -2.6 }, cornerLegsCCW);
    const roundCW = cornerDrive(true, 1.7, { x: 0, y: 0.85, z: -2.6 }, roundLegsCW);
    const roundCCW = cornerDrive(true, -1.7, { x: 0, y: 0.85, z: -2.6 }, roundLegsCCW);
    for (const [name, r] of [['sharp CW', sharpCW], ['sharp CCW', sharpCCW], ['round CW', roundCW], ['round CCW', roundCCW]]) {
        check(`corner ${name} transfers continuously`,
            r.reached.every(Boolean) && r.minClear >= -1e-6,
            `reached=${r.reached.map(Number).join('')} minClear=${r.minClear.toFixed(3)} ref=${r.refusals} stalls=${r.stalls} path=${r.path.toFixed(2)} maxJump=${r.maxJump.toFixed(1)}`);
    }
    check('rounded shoulder never penetrates where sharp transfers',
        roundCW.minClear >= -1e-6 && roundCCW.minClear >= -1e-6);

    // Straight-gap sweep: widths around the 0.70 actor diameter.
    // Centred single-intent proves the lane is passable; off-centre shows
    // the sharp-mouth funnel (fixed intents stall at the mouth when
    // offset+radius exceeds the half gap — no autopilot); chained diagonal
    // (mouth funnel waypoint, then through) proves ordinary human input —
    // waypoint chaining — can use every legal lane.
    for (const [g, label] of [[0.9, '+0.20'], [0.8, '+0.10'], [0.75, '+0.05'], [0.72, '+0.02'], [0.71, '+0.01'], [0.70, 'exact'], [0.69, 'epsilon']]) {
        const ctr = holdDrive(wallRoom(0, g), { x: 0, y: 0.85, z: -6 }, { x: 0, y: 0.85, z: 6 }, 300);
        const ctrPass = ctr.end.z >= 5.5;
        const off = holdDrive(wallRoom(0, g), { x: 0.05, y: 0.85, z: -6 }, { x: 0.02, y: 0.85, z: 6 }, 300);
        const chained = holdDrive(wallRoom(0, g),
            { x: -2, y: 0.85, z: -6 },
            [{ x: 0, y: 0.85, z: -4.6 }, { x: 0, y: 0.85, z: 6 }], 400);
        const chainPass = chained.end.z >= 5.5;
        if (g >= 0.71) {
            check(`gap ${label} centred passes when legal`, ctrPass,
                `end=(${ctr.end.x.toFixed(2)},${ctr.end.z.toFixed(2)}) ref=${ctr.refusals} stalls=${ctr.stalls}`);
            check(`gap ${label} chained diagonal passes with ordinary input`, chainPass,
                `end=(${chained.end.x.toFixed(2)},${chained.end.z.toFixed(2)}) ref=${chained.refusals} stalls=${chained.stalls}`);
        } else if (g === 0.70) {
            check(`gap ${label} exact stays penetration-free`,
                ctr.minClear >= -1e-6 && chained.minClear >= -1e-6,
                `ctrPass=${ctrPass} chainPass=${chainPass}`);
        } else {
            check(`gap ${label} epsilon refuses without penetration`,
                !ctrPass && !chainPass && ctr.minClear >= -1e-6 && chained.minClear >= -1e-6,
                `ctr=(${ctr.end.x.toFixed(2)},${ctr.end.z.toFixed(2)}) chain=(${chained.end.x.toFixed(2)},${chained.end.z.toFixed(2)})`);
        }
        check(`gap ${label} never penetrates (all approaches)`,
            ctr.minClear >= -1e-6 && off.minClear >= -1e-6 && chained.minClear >= -1e-6,
            `offPass=${off.end.z >= 5.5} offEnd=(${off.end.x.toFixed(2)},${off.end.z.toFixed(2)})`);
    }
}

// ---- 38. flow-lab room content: visual == collision -------------------------------------------------
// room-flow-lab is diagnostic content: every visible object must match its
// blocking geometry. Orbs are exact (resting R=0.85 ⇒ sphere centre at
// actor-origin height ⇒ pure cylindrical pillar, dy=0); boxes draw their
// authored size; pens/gaps measure exact lanes.
{
    const labMap = JSON.parse(readFileSync(join(ROOT, 'src', 'space', 'geometry', 'rooms', 'room-flow-lab.json'), 'utf8'));
    const { world, player, warnings } = buildWorld(labMap);
    check('flow lab loads strict with no warnings', warnings.length === 0, JSON.stringify(warnings));
    check('flow lab has all 7 stations', world.authoredSolids.length === 19
        && ['orb-circle', 'orb-round', 'orb-pen1', 'orb-pen2'].every((id) => world.getEntity(id)),
        `solids=${world.authoredSolids.length}`);
    for (const id of ['orb-circle', 'orb-round', 'orb-pen1', 'orb-pen2']) {
        const orb = world.getEntity(id);
        const R = orb.components.collision.radius;
        check(`flow lab ${id} is exact (dy=0, visual==blocker)`,
            orb.components.collision.shape === 'sphere' && R === 0.85
            && Math.abs(orb.transform.position.y - R) < 1e-9
            && orb.components.renderable.kind === 'disc'
            && orb.components.renderable.size.x === R,
            `y=${orb.transform.position.y} R=${R}`);
    }
    // Radial blocking ±5mm in 12 directions around the circle station.
    {
        let bad = 0;
        for (let k = 0; k < 12; k++) {
            const a = (k / 12) * 2 * Math.PI;
            for (const [mem, want] of [[-0.005, false], [0.005, true]]) {
                const x = -14 + Math.cos(a) * (0.85 + 0.35 + mem);
                const z = -7 + Math.sin(a) * (0.85 + 0.35 + mem);
                if (world.isPoseFree(player, { x, y: 0.85, z }, 0.35, 0.05) !== want) bad++;
            }
        }
        check('flow lab circle blocks radially exact', bad === 0, `bad=${bad}`);
    }
    // Box visual size == blocking frame (sampled on the sweep box).
    {
        const f = World.solidFrame(world.authoredSolids.find((s) => s.id === 'lab-box'));
        check('flow lab box visual matches blocker',
            Math.abs(f.halfExtents.x - 2) < 1e-9 && Math.abs(f.halfExtents.z - 0.6) < 1e-9 && f.yaw === 0);
    }
    // Gap lanes measure the swept widths: A g=0.80 (+0.10), B g=0.72 (+0.02).
    {
        const fx = (id) => {
            const s = world.authoredSolids.find((x) => x.id === id);
            const f = World.solidFrame(s);
            return { lo: f.center.x - f.halfExtents.x, hi: f.center.x + f.halfExtents.x };
        };
        const gA = fx('lab-gapA-east').lo - fx('lab-gapA-west').hi;
        const gB = fx('lab-gapB-east').lo - fx('lab-gapB-west').hi;
        check('flow lab gap lanes measure +0.10/+0.02',
            Math.abs(gA - 0.8) < 1e-9 && Math.abs(gB - 0.72) < 1e-9, `gA=${gA} gB=${gB}`);
    }
    // Annulus pens: pen1 lane +0.05 (H=1.60), pen2 lane +0.01 (H=1.56).
    {
        const H = (id) => {
            const s = world.authoredSolids.find((x) => x.id === id);
            const f = World.solidFrame(s);
            return Math.abs(f.center.z - 6) - f.halfExtents.z;
        };
        const h1 = H('lab-pen1-north'), h2 = H('lab-pen2-north');
        check('flow lab pens measure +0.05/+0.01 lanes',
            Math.abs(h1 - 1.6) < 1e-9 && Math.abs(h2 - 1.56) < 1e-9
            && Math.abs((h1 - 0.85 - 0.7) - 0.05) < 1e-9 && Math.abs((h2 - 0.85 - 0.7) - 0.01) < 1e-9,
            `H1=${h1} H2=${h2}`);
    }
    check('flow lab spawn is free', world.isPoseFree(player, { x: 0, y: 0.85, z: 10.5 }, 0.35, 0.05));
    // Performance on the full lab map: mean full-tick cost.
    {
        resetEntityIds();
        const rig = buildWorld(labMap);
        const eng = new Engine(rig.world);
        registerGameInteractions(eng.interactionSystem);
        eng.movementSystem.moveTo(rig.player, { x: 0, y: 0.85, z: -11 }, { arrivalRadius: 0.1 });
        const N = 600;
        const t0 = performance.now();
        for (let k = 0; k < N; k++) eng.update(1 / 60);
        const meanMs = (performance.now() - t0) / N;
        check('flow lab full-tick cost negligible', meanMs < 5, `${meanMs.toFixed(3)}ms/tick`);
    }
}

// ---- 39. Room-04 geometry audit: visual vs blocking ------------------------------------------------
// The sticky-feel room under the lens: for each suspicious object report
// visible bounds, blocking bounds, actor-expanded bounds, yaw, normal,
// clearance — measured, never guessed.
{
    const flow = await import('../../src/space/geometry/flow.js');
    const faware = await import('../../src/space/geometry/awareness.js');
    const map = JSON.parse(readFileSync(join(ROOT, 'src', 'space', 'geometry', 'rooms', 'room-04.json'), 'utf8'));
    const { world, player } = buildWorld(map);
    // mesa-4: visible 3x2x4 @ (3.5,1,0) yaw 0 — blocking must be identical.
    {
        const mesa = world.authoredSolids.find((s) => s.id === 'mesa-4');
        const f = World.solidFrame(mesa);
        check('room-04 mesa visible == blocking',
            Math.abs(f.halfExtents.x - 1.5) < 1e-9 && Math.abs(f.halfExtents.z - 2) < 1e-9
            && f.center.x === 3.5 && f.center.z === 0 && f.yaw === 0,
            `frame=(${f.center.x},${f.center.z}) hx=${f.halfExtents.x} hz=${f.halfExtents.z} yaw=${f.yaw}`);
        // Actor-expanded south face: z=-2 face blocks centres at z>-2.35.
        const free = world.isPoseFree(player, { x: 3.5, y: 0.85, z: -2.35 - 0.005 }, 0.35, 0.05);
        const blocked = world.isPoseFree(player, { x: 3.5, y: 0.85, z: -2.35 + 0.005 }, 0.35, 0.05);
        check('room-04 mesa expanded face exact', free === true && blocked === false);
    }
    // stone-4: standing-stone aabb half 0.45 yaw -0.2 @(3.5,2.9,0), flush on
    // the mesa (bottom 2.0 == mesa top 2.0). Renderable 0.9 wide == collision.
    {
        const stone = world.getEntity('stone-4');
        const cc = stone.components.collision;
        const rend = stone.components.renderable;
        check('room-04 stone visual == blocking, flush on mesa',
            cc.shape === 'aabb' && cc.halfExtents.x === 0.45 && rend.size.x === 0.9
            && Math.abs(stone.transform.position.y - cc.halfExtents.y - 2.0) < 1e-9
            && Math.abs(stone.transform.yaw - (-0.2)) < 1e-9,
            `y=${stone.transform.position.y} yaw=${stone.transform.yaw}`);
        // Floor actor: stone footprint sits inside the mesa footprint, so the
        // mesa face (not the stone) owns the nearest normal — verify the
        // fixed yaw path returns the canonical point for the stone frame.
        const frames = faware.collectAwarenessFrames(world, player);
        const stoneFrame = frames.find((f) => f.id === 'stone-4');
        const exp = nearestFootprintPoint({ x: 3.5, z: 0 }, 0.45, 0.45, -0.2, 3.5, -1.2);
        const r = faware.suggestAwareness(3.5, -1.2, 0, 0, 1, 3.2,
            [stoneFrame], {});
        const dq = r.nearest ? Math.hypot(r.nearest.qx - exp.x, r.nearest.qz - exp.z) : Infinity;
        check('room-04 stone yawed nearest is canonical', dq < 1e-9,
            `got=(${r.nearest?.qx?.toFixed(4)},${r.nearest?.qz?.toFixed(4)}) exp=(${exp.x.toFixed(4)},${exp.z.toFixed(4)})`);
    }
    // ramp-1 wedge: slope is real (top varies across the footprint), mesh is
    // honest; wedges carry no single XZ loop (debug skips them by design).
    {
        const ramp = world.authoredSolids.find((s) => s.id === 'ramp-1');
        const lo = solidTopAt(ramp, -3.9, 0), hi = solidTopAt(ramp, 1.9, 0);
        check('room-04 ramp slope is real geometry', lo !== null && hi !== null && hi - lo > 1.5,
            `low=${lo?.toFixed(2)} high=${hi?.toFixed(2)}`);
    }
    // Clearance sample south of the mesa: actor at z=-2.9 sees d=0.9,
    // clearance +0.55 — wide straight relationship, exactly as visible.
    {
        const frames = faware.collectAwarenessFrames(world, player);
        const r = faware.suggestAwareness(3.5, -2.9, 0, 0, 1, 3.2, frames, {});
        check('room-04 mesa clearance reads as visible',
            r.nearest && Math.abs(r.nearest.d - 0.9) < 1e-9,
            `d=${r.nearest?.d?.toFixed(3)} id=${r.nearest?.id}`);
    }
}

// ---- 36. yaw-transform regression: world-space contact for rotated frames --------------------------
// Awareness frameDistance and Flow flowNormalAt must honour the canonical
// yaw convention (geometry.js / rendering rotY): world->local
// lx = c*ox - s*oz, lz = s*ox + c*oz; local->world
// wx = cx + c*lx + s*lz, wz = cz - s*lx + c*lz. Both previously mapped
// through -yaw (awareness forward half; flow both halves), placing the
// contact point/normal in the mirrored frame for yawed boxes.
{
    const flow = await import('../../src/space/geometry/flow.js');
    const faware = await import('../../src/space/geometry/awareness.js');
    for (const yaw of [0.5, -0.5]) {
        const hx = 2, hz = 1, q = { x: 4, z: 0.5 };
        const exp = nearestFootprintPoint({ x: 0, z: 0 }, hx, hz, yaw, q.x, q.z);
        const dl = Math.hypot(exp.x - q.x, exp.z - q.z) || 1;
        const frames = [{ cx: 0, cz: 0, hx, hz, yaw, topY: 5, id: 'b', solid: null }];
        const r = faware.suggestAwareness(q.x, q.z, 0,
            (exp.x - q.x) / dl, (exp.z - q.z) / dl, 3.2, frames, {});
        const dq = r.nearest ? Math.hypot(r.nearest.qx - exp.x, r.nearest.qz - exp.z) : Infinity;
        check(`awareness nearest matches canonical at yaw ${yaw}`, dq < 1e-9,
            `got=(${r.nearest?.qx?.toFixed(4)},${r.nearest?.qz?.toFixed(4)}) exp=(${exp.x.toFixed(4)},${exp.z.toFixed(4)})`);
        const nl = Math.hypot(q.x - exp.x, q.z - exp.z);
        const en = { nx: (q.x - exp.x) / nl, nz: (q.z - exp.z) / nl };
        const dn = r.nearest ? Math.hypot(r.nearest.nx - en.nx, r.nearest.nz - en.nz) : Infinity;
        check(`awareness normal matches canonical at yaw ${yaw}`, dn < 1e-9,
            `got=(${r.nearest?.nx?.toFixed(4)},${r.nearest?.nz?.toFixed(4)}) exp=(${en.nx.toFixed(4)},${en.nz.toFixed(4)})`);
        check(`awareness suggests a unit finite direction at yaw ${yaw}`,
            r.nearest && Number.isFinite(r.sx) && Number.isFinite(r.sz)
            && Math.abs(Math.hypot(r.sx, r.sz) - 1) < 1e-9);
        const fake = {
            allSolids: () => [{
                id: 'b', kind: 'box',
                transform: { position: { x: 0, y: 1, z: 0 }, yaw, scale: 1 },
                size: { x: hx * 2, y: 2, z: hz * 2 },
            }],
            entities: new Map(),
        };
        const actor = {
            id: 'p', transform: { position: { x: q.x, y: 0.85, z: q.z }, scale: 1 },
            components: { collision: { shape: 'aabb', halfExtents: { x: 0.3, y: 0.8, z: 0.3 } } },
        };
        const n = flow.flowNormalAt(fake, actor, q.x, q.z, 0.05, 0.35);
        const c = Math.cos(yaw), s = Math.sin(yaw);
        const lx = c * q.x - s * q.z, lz = s * q.x + c * q.z;
        const qx = Math.max(-hx, Math.min(hx, lx)), qz = Math.max(-hz, Math.min(hz, lz));
        const ex = lx - qx, ez = lz - qz, el = Math.hypot(ex, ez) || 1;
        const fn = n ? Math.hypot(n.nx - (c * ex + s * ez) / el, n.nz - (-s * ex + c * ez) / el) : Infinity;
        check(`flow normal matches canonical at yaw ${yaw}`, fn < 1e-9,
            `got=(${n?.nx?.toFixed(4)},${n?.nz?.toFixed(4)})`);
    }
}

// ---- 40. movement lab: determinism + recovery candidate pins ----------------------------------------
// R&D collateral for lab/cases.js + lab/drive.js + engine/recovery.js.
// Pins exact-pose determinism, illegal-setup rejection, the yaw-45 wedge
// recovery (A/C+A/B+C), head-on safety per candidate, and the human-
// approved circle + legal gap under the recommended combination.
{
    const labCases = await import('../../src/space/geometry/lab/cases.js');
    const labDrive = await import('../../src/space/geometry/lab/drive.js');
    const rec = await import('../../src/space/geometry/recovery.js');
    // Identity round-trips, including the combination law with a digit.
    for (const id of ['YBX/y45/i45/c020/t200/Lbase', 'YBX/y0/i90/c100/t200/LA', 'YBX/y30/i15/c005/t200/LB2+C']) {
        const spec = { ...labCases.parseCase(id), id };
        check(`lab case identity round-trips (${id})`, labCases.formatCase(spec) === id);
    }
    // Determinism: the wedge cell replays bit-identically.
    {
        const id = 'YBX/y45/i45/c020/t200/Lbase';
        const a = labDrive.runCase({ ...labCases.parseCase(id), id });
        const b = labDrive.runCase({ ...labCases.parseCase(id), id });
        check('lab wedge cell deterministic',
            a.progress === b.progress && a.stalls === b.stalls && a.refusals === b.refusals
            // RE-RECORDED (2026-11-04): grade was 'STALL'; the base law no
            // longer wedges here (snap removed), so the cell grades DEGRADED.
            && a.targetDropped === b.targetDropped && labDrive.grade(a) === 'DEGRADED',
            `prog=${a.progress} stalls=${a.stalls} ref=${a.refusals}`);
    }
    // Illegal setup rejected, never simulated.
    {
        const spec = { shape: 'YBX', yaw: 45, intent: 45, clearance: -0.4, ticks: 200, law: 'base', id: 'YBX/y45/i45/c-400/t200/Lbase' };
        const r = labDrive.runCase(spec);
        check('lab illegal setup rejected', r.illegalSetup === true);
    }
    // Wedge recovery: base stalls at zero; A and C+A restore metres.
    {
        const wedge = (law) => {
            const id = `YBX/y45/i45/c020/t200/L${law}`;
            const r = labDrive.runCase({ ...labCases.parseCase(id), id });
            return r;
        };
        const base = wedge('base');
        const a = wedge('A'), cpa = wedge('C+A'), bpc = wedge('B+C');
        // RE-RECORDED (2026-11-04): was "base wedge stalls at zero"
        // (progress < 0.5). Without the world-axis snap the base law slides
        // through the cell itself (progress 8.05 m, no penetration).
        check('lab base no longer wedges (was: stalls at zero)', base.progress > 5 && !base.penetration,
            `prog=${base.progress}`);
        for (const [name, r] of [['A', a], ['C+A', cpa], ['B+C', bpc]]) {
            check(`lab ${name} recovers the wedge`, r.progress > 5 && !r.penetration,
                `prog=${r.progress.toFixed(2)} minC=${r.minClear?.toFixed(3)} rec=${JSON.stringify(r.recKinds)}`);
        }
    }
    // Head-on safety per candidate: zero lateral invention at two yaws.
    for (const law of ['A', 'B', 'C', 'A+C', 'B+C']) {
        let worst = 0;
        for (const yaw of [0, 45]) {
            const id = `YBX/y${yaw}/i90/c020/t200/L${law}`;
            const r = labDrive.runCase({ ...labCases.parseCase(id), id });
            worst = Math.max(worst, Math.abs(r.tangentProgress ?? 0));
        }
        check(`lab ${law} invents no side head-on`, worst < 0.05, `worst=${worst.toFixed(4)}`);
    }
    // Human-approved circle + legal gap under the recommended B+C.
    {
        const circleRoom = {
            formatVersion: 2,
            space: { footprint: [[-12, -12], [12, -12], [12, 12], [-12, 12]], height: 6, wallThickness: 0.4, floorSurface: 'floor-stone', wallSurface: 'wall-plaster' },
            playerSpawn: { position: { x: 0, y: 0.85, z: 0 }, yaw: 0, scale: 1 },
            solids: [],
            entities: [{ definition: 'lab-orb', id: 'orb', transform: { position: { x: 0, y: 0.85, z: 0 }, yaw: 0, scale: 1 }, params: { radius: 0.85, height: 1.7 } }],
        };
        resetEntityIds();
        const rig = buildWorld(circleRoom);
        const eng = new Engine(rig.world);
        registerGameInteractions(eng.interactionSystem);
        eng.movementSystem.recoveryMode = 'B+C';
        const R = 1.55;
        rig.player.transform.position = { x: R, y: 0.85, z: 0 };
        let done = 0, ref = 0;
        const orig = rig.world.tryMove.bind(rig.world);
        rig.world.tryMove = (e, pos, r = 0.35, m = 0) => {
            const ok = orig(e, pos, r, m);
            if (e.id === rig.player.id && !ok) ref++;
            return ok;
        };
        for (let k = 1; k <= 8; k++) {
            const a = (k / 8) * 2 * Math.PI;
            eng.movementSystem.moveTo(rig.player, { x: R * Math.cos(a), y: 0.85, z: R * Math.sin(a) }, { arrivalRadius: 0.15 });
            for (let t = 0; t < 200; t++) {
                eng.update(1 / 60);
                if (!eng.movementSystem.isMoving(rig.player)) break;
            }
            const q = rig.player.transform.position;
            if (Math.hypot(q.x - R * Math.cos(a), q.z - R * Math.sin(a)) < 0.2) done++;
            else break;
        }
        rig.world.tryMove = orig;
        check('lab B+C keeps the human-approved circle', done === 8 && ref === 0, `legs=${done}/8 ref=${ref}`);
    }
    check('lab recovery modes are the gated set',
        JSON.stringify(rec.RECOVERY_MODES) === JSON.stringify(['A', 'B', 'B2', 'C', 'A+C', 'C+A', 'B+C', 'B2+C']));
}

// ---- 41. movement correction: intent-preserving local forgiveness ------------------------------------
// R&D collateral for engine/correction.js + the movement.js gated hook.
// Correction is disarmed by default (canonical path proven by the whole
// suite above); these pins cover identity, confidence law, symmetry law,
// cumulative cap, wedge recovery, and the sacred regressions.
{
    const labCases = await import('../../src/space/geometry/lab/cases.js');
    const labDrive = await import('../../src/space/geometry/lab/drive.js');
    const corr = await import('../../src/space/geometry/correction.js');
    check('correction methods/manifests are the gated set',
        JSON.stringify(corr.CORRECTION_METHODS) === JSON.stringify(['A', 'B', 'C', 'D'])
        && JSON.stringify(corr.CORRECTION_MANIFESTS) === JSON.stringify(['vector', 'snap', 'decay']));
    for (const id of ['YBX/y45/i45/c020/t200/Lbase/KC075v', 'YBX/y0/i90/c020/t200/Lbase/KD200s', 'YBX/y30/i15/c005/t200/Lbase/KA010d']) {
        const spec = { ...labCases.parseCase(id), id };
        check(`correction case identity round-trips (${id})`, labCases.formatCase(spec) === id);
    }
    // Confidence law (pure): unanimous -> 1, single -> 1, contradictory -> low.
    {
        const h1 = corr.createIntentHistory();
        corr.noteIntent(h1, { x: 10, z: 0 }, { x: 0, z: 0 }, 0);
        corr.noteIntent(h1, { x: 10, z: 0 }, { x: 1, z: 0 }, 1);
        const h2 = corr.createIntentHistory();
        // Contradictory requests against NEARBY targets (no reset): the
        // ring then holds genuinely opposed directions.
        corr.noteIntent(h2, { x: 0.4, z: 0.01 }, { x: 0, z: 0 }, 0);
        corr.noteIntent(h2, { x: 0, z: 0.01 }, { x: 0.1, z: 0 }, 1);
        const h3 = corr.createIntentHistory();
        corr.noteIntent(h3, { x: 10, z: 0 }, { x: 0, z: 0 }, 0);
        check('correction confidence: unanimous/single high, contradictory low',
            Math.abs(corr.intentConfidence(h1) - 1) < 1e-9
            && Math.abs(corr.intentConfidence(h3) - 1) < 1e-9
            && corr.intentConfidence(h2) < 0.3,
            `uni=${corr.intentConfidence(h1).toFixed(2)} single=${corr.intentConfidence(h3).toFixed(2)} contra=${corr.intentConfidence(h2).toFixed(2)}`);
        // New destination resets (latest wins, no debt).
        corr.noteIntent(h2, { x: 0, z: 10 }, { x: 1, z: 0 }, 2);
        check('correction history resets on new intent', h2.ring.length === 1 && h2.cumulative === 0);
    }
    // Symmetry law (pure): head-on intent with equal opposite corrections
    // -> unresolved (B must not pick a side where forward cannot decide).
    {
        const ctx = {
            px: 0, pz: 0, rx: 0, rz: -0.05, stride: 0.053,
            desired: { ux: 0, uz: -1 }, normal: { nx: 0, nz: 1 }, tangent: null,
            recentIntent: { ux: 0, uz: -1 }, currentDir: { ux: 0, uz: -1 },
            budget: 0.05, manifest: 'vector', confidence: 1, cumulative: 0,
            // Desired landing itself illegal (else correction is moot).
            isLegal: (x, z) => Math.hypot(x - 0, z + 0.053) > 0.01,
        };
        const out = corr.attemptCorrection('B', ctx);
        check('correction symmetry refuses arbitrary sides',
            out.accepted === false && out.reason === 'symmetric-ambiguous', `reason=${out.reason}`);
    }
    // Cumulative cap (pure): debt beyond 4x budget refuses.
    {
        const ctx = {
            px: 0, pz: 0, rx: 0.05, rz: 0, stride: 0.053,
            desired: { ux: 1, uz: 0 }, normal: { nx: 0, nz: -1 }, tangent: null,
            recentIntent: { ux: 1, uz: 0 }, currentDir: { ux: 1, uz: 0 },
            budget: 0.05, manifest: 'vector', confidence: 1, cumulative: 0.2,
            isLegal: () => true,
        };
        const out = corr.attemptCorrection('C', { ...ctx, tangent: { tx: 0, tz: 1, s: 0.7 } });
        check('correction cumulative cap stops drift', out.accepted === false && out.reason === 'cumulative-cap', `reason=${out.reason}`);
    }
    // Wedge recovery + sacred head-on through the lab drive.
    {
        const kid = 'YBX/y45/i45/c020/t200/Lbase/KC075v';
        const r = labDrive.runCase({ ...labCases.parseCase(kid), id: kid });
        // RE-RECORDED (2026-11-04): grade was 'CORRECTED'; the base law no
        // longer wedges, so no correction is needed (accepts 0, DEGRADED).
        check('correction C75 passes the (no longer wedging) cell', r.progress > 5 && !r.penetration && labDrive.grade(r) === 'DEGRADED',
            `prog=${r.progress.toFixed(2)} accepts=${r.corr.accepts}`);
        for (const hid of ['YBX/y0/i90/c020/t200/Lbase/KC200v', 'YBX/y45/i90/c020/t200/Lbase/KC075v']) {
            const h = labDrive.runCase({ ...labCases.parseCase(hid), id: hid });
            check(`correction sacred head-on (${hid})`,
                Math.abs(h.tangentProgress ?? 0) < 0.05 && !h.penetration, `tan=${(h.tangentProgress ?? 0).toFixed(4)}`);
        }
    }
    // Illegal gap stays illegal under correction (engine-level).
    {
        const gapRoom = (g) => ({
            formatVersion: 2,
            space: { footprint: [[-12, -12], [12, -12], [12, 12], [-12, 12]], height: 6, wallThickness: 0.4, floorSurface: 'floor-stone', wallSurface: 'wall-plaster' },
            playerSpawn: { position: { x: 0, y: 0.85, z: 0 }, yaw: 0, scale: 1 },
            solids: [
                { id: 'w', kind: 'box', transform: { position: { x: -g / 2 - 0.5, y: 1, z: 0 }, yaw: 0, scale: 1 }, size: { x: 1, y: 2, z: 8 }, surfaceId: 'wall-plaster' },
                { id: 'e', kind: 'box', transform: { position: { x: g / 2 + 0.5, y: 1, z: 0 }, yaw: 0, scale: 1 }, size: { x: 1, y: 2, z: 8 }, surfaceId: 'wall-plaster' },
            ],
            entities: [],
        });
        resetEntityIds();
        const rig = buildWorld(gapRoom(0.69));
        const eng = new Engine(rig.world);
        registerGameInteractions(eng.interactionSystem);
        eng.movementSystem.correctionMode = 'C';
        eng.movementSystem.correctionBudget = 0.2;
        eng.movementSystem.correctionManifest = 'vector';
        rig.player.transform.position = { x: 0, y: 0.85, z: -6 };
        let pen = false;
        eng.movementSystem.moveTo(rig.player, { x: 0, y: 0.85, z: 6 }, { arrivalRadius: 0.1 });
        for (let t = 0; t < 300; t++) {
            eng.update(1 / 60);
            const a = eng.movementSystem.lastAwarenessFor(rig.player.id);
            if (a?.nearest && a.nearest.d - 0.35 < -1e-9) pen = true;
            if (!eng.movementSystem.isMoving(rig.player)) break;
        }
        const q = rig.player.transform.position;
        check('correction never manufactures illegal gap legality', q.z < 5.5 && !pen, `end z=${q.z.toFixed(2)}`);
    }
}

// ---- 42. destination resolution: intent-preserving local edge law ----------------------------------
// R&D collateral for engine/destination.js + the input.js click-layer hook.
// Resolution is disarmed by default (canonical click path proven by the
// whole suite above); these pins cover the gated set, raw identity, the
// circle law (null budget: actor-radius forgiveness circle, no threshold),
// the legacy explicit-budget path (A/B baseline), corner ambiguity,
// bounds, determinism, and the disarmed click-layer default.
{
    const dst = await import('../../src/space/geometry/destination.js');
    const inputMod = await import('../../src/space/geometry/input.js');
    check('destination methods are the gated set',
        JSON.stringify(dst.DESTINATION_METHODS) === JSON.stringify(['A', 'B', 'C']));
    {
        const id = 'DST/YBX/y45/p020/b050/MC';
        const spec = { ...dst.parseDst(id), shape: 'YBX' };
        check('destination case identity round-trips', dst.formatDst(spec) === id, id);
        const idR = 'DST/YBX/y45/p020/bR/MC';
        const specR = { ...dst.parseDst(idR), shape: 'YBX' };
        check('destination circle id round-trips (null budget)',
            specR.budget === null && dst.formatDst(specR) === idR, idR);
    }
    const wallRoom = () => ({
        formatVersion: 2,
        space: { footprint: [[-12, -12], [12, -12], [12, 12], [-12, 12]], height: 6, wallThickness: 0.4, floorSurface: 'floor-stone', wallSurface: 'wall-plaster' },
        playerSpawn: { position: { x: 0, y: 0.85, z: 0 }, yaw: 0, scale: 1 },
        solids: [{ id: 'wall', kind: 'box', transform: { position: { x: 2, y: 1, z: 0 }, yaw: 0, scale: 1 }, size: { x: 1, y: 2, z: 24 }, surfaceId: 'wall-plaster' }],
        entities: [],
    });
    resetEntityIds();
    const rig = buildWorld(wallRoom());
    const actor = { x: 0, z: 0 };
    const legal = (x, z) => rig.world.isPoseFree(rig.player, { x, y: 0.85, z }, 0.35, 0);
    // Raw legal passes through bit-identically (circle law).
    {
        const r = dst.resolveDestination(rig.world, rig.player, actor, { x: 0, z: 3 }, { method: 'C', budget: null });
        check('destination raw legal is identity',
            r.status === 'RAW LEGAL' && r.mag === 0 && r.resolved.x === 0 && r.resolved.z === 3, r.status);
    }
    // 20mm inside the west expanded face (x=1.15): all methods edge out.
    for (const m of ['A', 'B', 'C']) {
        const r = dst.resolveDestination(rig.world, rig.player, actor, { x: 1.17, z: 0 }, { method: m, budget: null });
        check(`destination 20mm face resolves (M${m})`,
            r.status === 'RESOLVED LOCAL' && Math.abs(r.mag - 0.02) < 0.002
            && Math.abs(r.resolved.x - 1.15) < 0.002 && legal(r.resolved.x, r.resolved.z)
            && r.requested.x === 1.17 && r.requested.z === 0,
            `${r.status} mag=${(r.mag * 1000).toFixed(1)}mm`);
    }
    // Circle law across the radius: 300mm inside resolves, 400mm refuses,
    // deep centre refuses — no threshold, only the circle decides.
    {
        const near = dst.resolveDestination(rig.world, rig.player, actor, { x: 1.45, z: 0 }, { method: 'C', budget: null });
        check('destination circle resolves inside the radius',
            near.status === 'RESOLVED LOCAL' && Math.abs(near.mag - 0.3) < 0.002 && legal(near.resolved.x, near.resolved.z),
            `${near.status} mag=${(near.mag * 1000).toFixed(0)}mm`);
        const far = dst.resolveDestination(rig.world, rig.player, actor, { x: 1.55, z: 0 }, { method: 'C', budget: null });
        check('destination circle refuses beyond the radius',
            far.status === 'UNRESOLVED' && far.resolved === null, far.status);
        const d = dst.resolveDestination(rig.world, rig.player, actor, { x: 2, z: 0 }, { method: 'C', budget: null });
        check('destination deep inside is unresolved, never heroic',
            d.status === 'UNRESOLVED' && d.resolved === null, d.status);
    }
    // Legacy explicit-budget path (A/B baseline): 5mm budget refuses the
    // same 20mm click with OVER BUDGET, never a point.
    {
        const r = dst.resolveDestination(rig.world, rig.player, actor, { x: 1.17, z: 0 }, { method: 'C', budget: 0.005 });
        check('destination over budget refuses without a point',
            r.status === 'OVER BUDGET' && r.resolved === null && Math.abs(r.mag - 0.02) < 0.002, r.status);
    }
    // Corner: diagonal click inside the expanded corner refuses a side.
    {
        const boxRoom = () => ({
            formatVersion: 2,
            space: { footprint: [[-12, -12], [12, -12], [12, 12], [-12, 12]], height: 6, wallThickness: 0.4, floorSurface: 'floor-stone', wallSurface: 'wall-plaster' },
            playerSpawn: { position: { x: 0, y: 0.85, z: 0 }, yaw: 0, scale: 1 },
            solids: [{ id: 'box', kind: 'box', transform: { position: { x: 0, y: 1, z: 0 }, yaw: 0, scale: 1 }, size: { x: 1.7, y: 2, z: 1.7 }, surfaceId: 'wall-plaster' }],
            entities: [],
        });
        resetEntityIds();
        const brig = buildWorld(boxRoom());
        // (1.09,1.09): corner distance 0.339 < R so truly illegal, with
        // equal 110mm escapes off both faces.
        const r = dst.resolveDestination(brig.world, brig.player, { x: -3, z: -3 }, { x: 1.09, z: 1.09 }, { method: 'A', budget: null });
        check('destination corner symmetry is ambiguous, not invented',
            r.status === 'AMBIGUOUS' && r.resolved === null, `${r.status} ${r.reason ?? ''}`);
    }
    // Bounds: 10mm past the walkable centre-edge resolves at the wall's
    // inner expanded face (the floor-edge fallback only fires outside
    // every expanded frame); past the footprint entirely it refuses.
    {
        const r = dst.resolveDestination(rig.world, rig.player, { x: 0, z: 8 }, { x: 0, z: 11.46 }, { method: 'C', budget: null });
        check('destination bounds edge resolves locally',
            r.status === 'RESOLVED LOCAL' && r.reason === 'expanded-face' && Math.abs(r.resolved.z - 11.45) < 0.002, `${r.status} ${r.reason ?? ''}`);
        const f = dst.resolveDestination(rig.world, rig.player, { x: 0, z: 8 }, { x: 0, z: 14 }, { method: 'C', budget: null });
        check('destination far outside is unresolved', f.status === 'UNRESOLVED' && f.resolved === null, f.status);
    }
    // Determinism: identical calls agree exactly.
    {
        const a = dst.resolveDestination(rig.world, rig.player, actor, { x: 1.17, z: 0 }, { method: 'C', budget: null });
        const b = dst.resolveDestination(rig.world, rig.player, actor, { x: 1.17, z: 0 }, { method: 'C', budget: null });
        check('destination resolution is deterministic', JSON.stringify(a) === JSON.stringify(b));
    }
    // Click layer disarmed by default: canonical path untouched.
    {
        const inp = new inputMod.InputSystem({ getPlayer: () => null, world: null, intentSystem: null, interactionSystem: null, observation: () => {} });
        check('destination resolution disarmed by default',
            inp.destinationMode === null && inp.lastDestinationResolution === null);
    }
}

// ---- 43. ledge human-intent validation: Room-04 mesa north edge -----------------------------------
// R&D collateral for the actor-radius circle law on a long clean ledge.
// Fixture: mesa-4 north face; actor-centre legal edge z=-2.35 for
// x in [2.0,5.0] (measured, geometry untouched). Pins cover interior,
// boundary, the 1mm..350mm ladder, the 351mm refusal, the C50 split,
// ledge-end obviousness, latest-wins replacement, and an ordinary-movement
// arrival with no Correction/Recovery involvement.
{
    const dst = await import('../../src/space/geometry/destination.js');
    const map04 = JSON.parse(readFileSync(new URL('../../src/space/geometry/rooms/room-04.json', import.meta.url), 'utf8'));
    resetEntityIds();
    const rig = buildWorld(map04);
    const actor = { x: 3.5, z: -3.1 };
    const legal = (x, z) => rig.world.isPoseFree(rig.player, { x, y: 0.85, z }, 0.35, 0);
    check('ledge actor start is legal', legal(actor.x, actor.z));
    // Interior + exact boundary are RAW LEGAL identity.
    for (const [name, z] of [['interior', -2.9], ['near-edge', -2.4], ['boundary', -2.35]]) {
        const r = dst.resolveDestination(rig.world, rig.player, actor, { x: 3.5, z }, { method: 'C', budget: null });
        check(`ledge ${name} is raw identity`,
            r.status === 'RAW LEGAL' && r.mag === 0 && r.resolved.x === 3.5 && r.resolved.z === z, `${r.status} z=${z}`);
    }
    // Ladder: 1mm..350mm resolve to the edge; 351mm refuses.
    for (const d of [0.001, 0.01, 0.05, 0.1, 0.25, 0.35]) {
        const r = dst.resolveDestination(rig.world, rig.player, actor, { x: 3.5, z: -2.35 + d }, { method: 'C', budget: null });
        check(`ledge resolves ${(d * 1000).toFixed(0)}mm beyond`,
            r.status === 'RESOLVED LOCAL' && Math.abs(r.mag - d) < 0.002
            && Math.abs(r.resolved.x - 3.5) < 1e-9 && Math.abs(r.resolved.z + 2.35) < 1e-9
            && legal(r.resolved.x, r.resolved.z),
            `${r.status} mag=${(r.mag * 1000).toFixed(1)}mm`);
    }
    {
        const r = dst.resolveDestination(rig.world, rig.player, actor, { x: 3.5, z: -2.35 + 0.351 }, { method: 'C', budget: null });
        check('ledge 351mm beyond is unresolved', r.status === 'UNRESOLVED' && r.resolved === null, r.status);
    }
    // A/B on the identical 100mm click: circle resolves, C50 refuses.
    {
        const raw = { x: 3.5, z: -2.25 };
        const c = dst.resolveDestination(rig.world, rig.player, actor, raw, { method: 'C', budget: null });
        const b = dst.resolveDestination(rig.world, rig.player, actor, raw, { method: 'C', budget: 0.05 });
        check('ledge A/B split on identical click',
            c.status === 'RESOLVED LOCAL' && b.status === 'OVER BUDGET' && b.resolved === null,
            `circle=${c.status} c50=${b.status}`);
    }
    // Ledge ends stay obvious under C (no side invention).
    {
        const w = dst.resolveDestination(rig.world, rig.player, { x: 2.0, z: -3.0 }, { x: 1.95, z: -2.30 }, { method: 'C', budget: null });
        check('ledge west end resolves on-face',
            w.status === 'RESOLVED LOCAL' && Math.abs(w.resolved.x - 1.95) < 0.002 && Math.abs(w.resolved.z + 2.35) < 0.002,
            `${w.status} ${w.resolved ? `(${w.resolved.x.toFixed(2)},${w.resolved.z.toFixed(2)})` : 'null'}`);
    }
    // Latest wins: a second resolve from the new pose replaces the first.
    {
        const first = dst.resolveDestination(rig.world, rig.player, actor, { x: 2.8, z: -2.33 }, { method: 'C', budget: null });
        const second = dst.resolveDestination(rig.world, rig.player, { x: 2.8, z: -2.46 }, { x: 3.3, z: -2.6 }, { method: 'C', budget: null });
        check('ledge latest click replaces cleanly',
            first.status === 'RESOLVED LOCAL' && second.status === 'RAW LEGAL'
            && second.resolved.x === 3.3 && second.resolved.z === -2.6,
            `${first.status} -> ${second.status}`);
    }
    // Ordinary movement arrival: 100mm case arrives, no penetration, no
    // Correction accept, no Recovery attempts (disarmed by default).
    {
        resetEntityIds();
        const driv = buildEngine(map04);
        driv.player.transform.position = { x: 3.5, y: 0.85, z: -3.1 };
        const res = dst.resolveDestination(driv.world, driv.player, actor, { x: 3.5, z: -2.25 }, { method: 'C', budget: null });
        driv.engine.movementSystem.moveTo(driv.player, { x: res.resolved.x, y: 0.85, z: res.resolved.z }, { arrivalRadius: 0.15 });
        let pen = false;
        for (let t = 0; t < 400; t++) {
            driv.engine.update(1 / 60);
            const q = driv.player.transform.position;
            if (!driv.world.isPoseFree(driv.player, { x: q.x, y: 0.85, z: q.z }, 0.35, 0)) pen = true;
            if (!driv.engine.movementSystem.isMoving(driv.player)) break;
        }
        const q = driv.player.transform.position;
        const err = Math.hypot(q.x - res.resolved.x, q.z - res.resolved.z);
        const kc = driv.engine.movementSystem.lastCorrectionFor(driv.player.id);
        const rc = driv.engine.movementSystem.lastRecoveryFor(driv.player.id);
        check('ledge ordinary arrival without experiments',
            err < 0.25 && !pen && (kc?.accepted ?? false) === false && (rc?.attempts ?? 0) === 0,
            `err=${err.toFixed(3)} pen=${pen} corr=${kc?.accepted ?? false} recAtt=${rc?.attempts ?? 0}`);
    }
}

// ---- 44. arrival precision + movement observer ----------------------------------------------------
// R&D collateral for the arrival investigation + engine/observer.js.
// Arrival default stays 0.1 (every existing pin above depends on it);
// these pins cover the 25mm candidate's stability, the observer's
// bounded history, factual termination reasons, zero-authority
// (muted-vs-recording identity), the click-path override plumbing, and
// interaction-range separateness.
{
    const obs = await import('../../src/space/geometry/observer.js');
    const inputMod = await import('../../src/space/geometry/input.js');
    const { attuneInteraction } = await import('../../src/space/geometry/content/interactions.js');
    const map04 = JSON.parse(readFileSync(new URL('../../src/space/geometry/rooms/room-04.json', import.meta.url), 'utf8'));
    const drive = (radius, actor, target, maxSteps = 600) => {
        resetEntityIds();
        const rig = buildEngine(map04);
        rig.player.transform.position = { x: actor.x, y: 0.85, z: actor.z };
        rig.engine.movementSystem.moveTo(rig.player, { x: target.x, y: 0.85, z: target.z }, { arrivalRadius: radius });
        let away = 0, prev = Math.hypot(actor.x - target.x, actor.z - target.z), ticks = 0;
        for (let t = 0; t < maxSteps; t++) {
            if (!rig.engine.movementSystem.isMoving(rig.player)) break;
            rig.engine.update(1 / 60);
            ticks++;
            const q = rig.player.transform.position;
            const d = Math.hypot(q.x - target.x, q.z - target.z);
            if (d - prev > 0.001) away++;
            prev = d;
        }
        const q = rig.player.transform.position;
        return { rig, final: Math.hypot(q.x - target.x, q.z - target.z), away, ticks };
    };
    // Default envelope unchanged: moveTo without opts keeps 0.1.
    {
        resetEntityIds();
        const rig = buildEngine(map04);
        rig.engine.movementSystem.moveTo(rig.player, { x: 0, y: 0.85, z: 0 });
        check('arrival default envelope stays 0.1',
            rig.player.components.movement.arrivalRadius === 0.1);
    }
    // 25mm candidate: exact on the ledge, no oscillation.
    {
        const { rig, final, away, ticks } = drive(0.025, { x: 3.5, z: -3.1 }, { x: 3.5, z: -2.35 });
        const rec = rig.engine.movementSystem.observer.last();
        check('arrival 25mm lands exact without oscillation',
            final < 0.01 && away === 0 && ticks < 30
            && rec?.termination === 'ARRIVED' && rec?.threshold === 0.025,
            `err=${(final * 1000).toFixed(1)}mm away=${away} ticks=${ticks} term=${rec?.termination}`);
    }
    // 5mm still terminates (no endless approach).
    {
        const { final } = drive(0.005, { x: -4.8, z: 3.0 }, { x: -4.8, z: 0.5 });
        check('arrival 5mm terminates on open floor', final < 0.06, `err=${(final * 1000).toFixed(1)}mm`);
    }
    // Bounded history: 40 moves keep the last 32 with rising ids.
    {
        resetEntityIds();
        const rig = buildEngine(map04);
        for (let i = 0; i < 40; i++) {
            rig.player.transform.position = { x: 0, y: 0.85, z: -3 };
            rig.engine.movementSystem.moveTo(rig.player, { x: 0, y: 0.85, z: -2.9 }, { arrivalRadius: 0.1 });
            for (let t = 0; t < 60; t++) {
                if (!rig.engine.movementSystem.isMoving(rig.player)) break;
                rig.engine.update(1 / 60);
            }
        }
        const h = rig.engine.movementSystem.observer.history();
        check('observer history is bounded at 32',
            h.length === 32 && h[31].id === 40 && h[0].id === 9
            && h.every((r) => obs.TERMINATION_REASONS.includes(r.termination)), `len=${h.length}`);
    }
    // Replacement is factual: a second moveTo closes the first as replaced.
    {
        resetEntityIds();
        const rig = buildEngine(map04);
        rig.player.transform.position = { x: 0, y: 0.85, z: -3 };
        rig.engine.movementSystem.moveTo(rig.player, { x: 0, y: 0.85, z: 3 }, { arrivalRadius: 0.1 });
        rig.engine.update(1 / 60);
        rig.engine.movementSystem.moveTo(rig.player, { x: 1, y: 0.85, z: -3 }, { arrivalRadius: 0.1 });
        const h = rig.engine.movementSystem.observer.history();
        check('observer reports target replacement',
            h.length === 1 && h[0].termination === 'TARGET_REPLACED' && h[0].dropped === true,
            `term=${h[0]?.termination} dropped=${h[0]?.dropped}`);
    }
    // Zero authority: muted vs recording trajectories are identical.
    {
        const run = (muted) => {
            resetEntityIds();
            const rig = buildEngine(map04);
            rig.engine.movementSystem.observer.muted = muted;
            rig.player.transform.position = { x: 3.5, y: 0.85, z: -3.1 };
            rig.engine.movementSystem.moveTo(rig.player, { x: 3.5, y: 0.85, z: -2.35 }, { arrivalRadius: 0.025 });
            for (let t = 0; t < 200; t++) {
                if (!rig.engine.movementSystem.isMoving(rig.player)) break;
                rig.engine.update(1 / 60);
            }
            const q = rig.player.transform.position;
            return `${q.x.toFixed(6)},${q.z.toFixed(6)}`;
        };
        check('observer muted-vs-recording trajectories identical', run(true) === run(false), run(false));
    }
    // Click-path override plumbing: intent carries arrivalRadius; facts stage.
    {
        const seen = {};
        const fakeObs = { stageRequest(info) { seen.staged = info; } };
        const inp = new inputMod.InputSystem({
            getPlayer: () => null, world: null, intentSystem: { setIntent: (id, i) => { seen.intent = i; } },
            interactionSystem: null, observation: () => {},
        });
        inp.observer = fakeObs;
        inp.arrivalRadiusOverride = 0.025;
        inp.lastRequestedDestination = { x: 1, z: 2 };
        inp.lastDestinationResolution = { status: 'RESOLVED LOCAL', resolved: { x: 1, z: 2.05 }, mag: 0.05 };
        inp._commandLeg({ id: 'p', transform: { position: { x: 0, y: 0.85, z: 0 } } }, { x: 1, z: 2.05 });
        check('click intent carries arrival override + staged facts',
            seen.intent?.arrivalRadius === 0.025 && seen.staged?.resolutionMag === 0.05
            && seen.staged?.requested?.x === 1,
            `arr=${seen.intent?.arrivalRadius} mag=${seen.staged?.resolutionMag}`);
        inp.arrivalRadiusOverride = null;
        inp._commandLeg({ id: 'p', transform: { position: { x: 0, y: 0.85, z: 0 } } }, { x: 1, z: 2 });
        check('click intent omits arrivalRadius when disarmed', seen.intent?.arrivalRadius === undefined);
    }
    // Interaction range is a separate concept (2.5 * 0.9, not 0.1).
    {
        check('interaction arrival stays separate from movement arrival',
            attuneInteraction.range * 0.9 === 2.25 && 2.25 !== 0.1,
            `interact-arr=${attuneInteraction.range * 0.9}`);
    }
}

// ---- 45. contact-slide local projection candidate -------------------------------------------------
// R&D collateral for movement.js _trySlide (?projection=slide) + the
// flow.js contactNormals collector. Default stays null (canonical axis
// fallback exactly); these pins cover the disarmed default, the
// boundary-equilibrium escape, the head-on stop law, the concave stop,
// normal quality, and the observer cheat vectors.
{
    const flow = await import('../../src/space/geometry/flow.js');
    const map04 = JSON.parse(readFileSync(new URL('../../src/space/geometry/rooms/room-04.json', import.meta.url), 'utf8'));
    const slideDrive = (mode, actor, ay, target, arrival = 0.025, maxSteps = 200) => {
        resetEntityIds();
        const rig = buildEngine(map04);
        rig.engine.movementSystem.projectionMode = mode;
        rig.player.transform.position = { x: actor.x, y: ay, z: actor.z };
        rig.engine.movementSystem.moveTo(rig.player, { x: target.x, y: ay, z: target.z }, { arrivalRadius: arrival });
        let path = 0, prev = { ...actor }, pen = false;
        for (let t = 0; t < maxSteps; t++) {
            if (!rig.engine.movementSystem.isMoving(rig.player)) break;
            rig.engine.update(1 / 60);
            const q = rig.player.transform.position;
            const stepped = Math.hypot(q.x - prev.x, q.z - prev.z);
            path += stepped;
            prev = { ...q };
            // Sample only poses movement accepted (teleported starts are
            // the fixture's, not movement's, responsibility).
            if (stepped > 1e-9 && !rig.world.isPoseFree(rig.player, { x: q.x, y: ay, z: q.z }, 0.35, 0)) pen = true;
        }
        const q = rig.player.transform.position;
        return { rig, path, pen, final: { x: q.x, z: q.z } };
    };
    // Disarmed default: canonical axis fallback exactly (fresh system).
    {
        resetEntityIds();
        const rig = buildEngine(map04);
        check('projection disarmed by default', rig.engine.movementSystem.projectionMode === null);
    }
    // A baseline: boundary equilibrium stalls instantly (the freeze the
    // candidate addresses — documented, not fixed, when disarmed).
    {
        const { path, pen } = slideDrive(null, { x: 3.0, z: -0.8 }, 2.85, { x: 3.6, z: -0.7 });
        check('canonical stalls at boundary equilibrium', path < 1e-9 && pen === false, `path=${path.toFixed(3)}`);
    }
    // B: slide escapes along the boundary with no penetration.
    {
        const { rig, path, pen, final } = slideDrive('slide', { x: 3.0, z: -0.8 }, 2.85, { x: 3.6, z: -0.7 });
        check('slide escapes boundary equilibrium without penetration',
            path > 0.5 && pen === false && rig.world.isPoseFree(rig.player, { x: final.x, y: 2.85, z: final.z }, 0.35, 0),
            `path=${path.toFixed(3)} pen=${pen}`);
        const pj = rig.engine.movementSystem.lastProjectionFor(rig.player.id);
        check('slide records debug vectors', Array.isArray(pj?.des) && Array.isArray(pj?.normals) && pj.normals.length >= 1);
    }
    // Head-on stays stopped (deadband — no side invented).
    {
        const { path, pen, final } = slideDrive('slide', { x: 3.5, z: -3.0 }, 0.85, { x: 3.5, z: -2.0 });
        // RE-RECORDED (2026-11-04): |x - 3.5| < 1e-9 was the world-axis
        // snap pinning x onto the target line; awareness's own 0.28deg
        // shaping now shows as 0.13 mm. Still stopped, no side invented
        // (under 0.2 mm), no penetration.
        check('slide stops head-on without penetration',
            pen === false && Math.abs(final.x - 3.5) < 2e-4 && final.z < -2.35, `final=(${final.x.toFixed(4)},${final.z.toFixed(2)})`);
    }
    // Concave pocket stops (dual-contact remainder vanishes), no pen.
    {
        const pocket = {
            formatVersion: 2,
            space: { footprint: [[-12, -12], [12, -12], [12, 12], [-12, 12]], height: 6, wallThickness: 0.4, floorSurface: 'floor-stone', wallSurface: 'wall-plaster' },
            playerSpawn: { position: { x: 0, y: 0.85, z: 0 }, yaw: 0, scale: 1 },
            solids: [
                { id: 'w1', kind: 'box', transform: { position: { x: 0, y: 1, z: 2 }, yaw: 0, scale: 1 }, size: { x: 0.4, y: 2, z: 4 }, surfaceId: 'wall-plaster' },
                { id: 'w2', kind: 'box', transform: { position: { x: 2, y: 1, z: 0 }, yaw: 0, scale: 1 }, size: { x: 4, y: 2, z: 0.4 }, surfaceId: 'wall-plaster' },
            ],
            entities: [],
        };
        resetEntityIds();
        const rig = buildEngine(pocket);
        rig.engine.movementSystem.projectionMode = 'slide';
        rig.player.transform.position = { x: 1.5, y: 0.85, z: -1.5 };
        rig.engine.movementSystem.moveTo(rig.player, { x: 0, y: 0.85, z: 1.5 }, { arrivalRadius: 0.025 });
        let pen = false;
        for (let t = 0; t < 300; t++) {
            if (!rig.engine.movementSystem.isMoving(rig.player)) break;
            rig.engine.update(1 / 60);
            const q = rig.player.transform.position;
            if (!rig.world.isPoseFree(rig.player, { x: q.x, y: 0.85, z: q.z }, 0.35, 0)) pen = true;
        }
        check('slide stops in concave pocket without penetration',
            pen === false && !rig.engine.movementSystem.isMoving(rig.player));
    }
    // Normal quality: stone normal at the T6 pose points actor-ward, unit.
    {
        resetEntityIds();
        const rig = buildWorld(map04);
        rig.player.transform.position = { x: 3.0, y: 2.85, z: -0.8 };
        const ns = flow.contactNormals(rig.world, rig.player, 3.0, -0.8, 2.0, 0.35, 2);
        const n = ns[0];
        check('contact normal is unit and actor-ward',
            n && Math.abs(Math.hypot(n.nx, n.nz) - 1) < 1e-9 && (n.nx * (3.0 - 3.5) + n.nz * (-0.8 - 0)) > 0,
            n ? `(${n.nx.toFixed(3)},${n.nz.toFixed(3)}) d=${n.d.toFixed(3)}` : 'none');
    }
    // Observer cheat vectors are wired through a march.
    {
        const { rig } = slideDrive('slide', { x: 3.0, z: -0.8 }, 2.85, { x: 3.6, z: -0.7 });
        const rec = rig.engine.movementSystem.observer.last();
        check('observer carries per-tick cheat vectors',
            rec?.lastVec && Array.isArray(rec.lastVec.des) && Array.isArray(rec.lastVec.shp) && rec.lastVec.accepted !== undefined,
            `acc=${rec?.lastVec?.accepted}`);
    }
}

// ---- 46. current-intent click pulse: bounded direction memory + click-drive pins ---
// R&D lab (?intent=pulse): engine/pulse.js holds cross-click DIRECTION only
// (dir + lastTick; no queue, no history, no strength). These pins cover the
// unit continuity law, the wiring offer to movement (null unless armed;
// movement keeps destination/arrival ownership), and the measured
// click-drive suite (lab/sweep-intent.mjs): the pulse never alters a
// trajectory while its refused-step fallback never engages (A/D identity
// tripwire), edge refusal holds, spam latest-wins, and no penetration.
{
    const pulse = await import('../../src/space/geometry/pulse.js');
    const inputMod = await import('../../src/space/geometry/input.js');
    const map04 = JSON.parse(readFileSync(new URL('../../src/space/geometry/rooms/room-04.json', import.meta.url), 'utf8'));
    // -- unit continuity law (ticks are integer engine ticks) --
    {
        const fresh = pulse.updatePulse(null, { x: 0, z: 0 }, { x: 3, z: 4 }, 10);
        check('pulse fresh click sets exact unit intent',
            Math.abs(fresh.dir.x - 0.6) < 1e-12 && Math.abs(fresh.dir.z - 0.8) < 1e-12 && fresh.lastTick === 10,
            `(${fresh.dir.x.toFixed(3)},${fresh.dir.z.toFixed(3)})`);
        const cont = pulse.updatePulse({ dir: { x: 1, z: 0 }, lastTick: 100 }, { x: 0, z: 0 }, { x: 1, z: 0.2 }, 110);
        check('pulse aligned click bends toward latest',
            cont.lastTick === 110 && cont.dir.x > 0.99 && cont.dir.z > 0.05,
            `(${cont.dir.x.toFixed(4)},${cont.dir.z.toFixed(4)})`);
        const repl = pulse.updatePulse({ dir: { x: 1, z: 0 }, lastTick: 100 }, { x: 0, z: 0 }, { x: -1, z: 0.05 }, 110);
        check('pulse misaligned click replaces direction',
            repl.lastTick === 110 && repl.dir.x < -0.99, `(${repl.dir.x.toFixed(3)},${repl.dir.z.toFixed(3)})`);
        const stale = pulse.updatePulse({ dir: { x: 1, z: 0 }, lastTick: 100 }, { x: 0, z: 0 }, { x: 5, z: 0 }, 146);
        check('pulse stale click replaces even when aligned',
            stale.lastTick === 146 && stale.dir.x === 1 && stale.dir.z === 0);
        const prev = { dir: { x: 0, z: 1 }, lastTick: 50 };
        check('pulse self-click carries no direction',
            pulse.updatePulse(prev, { x: 2, z: 3 }, { x: 2, z: 3 }, 60) === prev);
        const s = { dir: { x: 1, z: 0 }, lastTick: 100 };
        check('pulse alive inside window, dead past it, null dead',
            pulse.pulseAlive(s, 145) === true && pulse.pulseAlive(s, 146) === false && pulse.pulseAlive(null, 100) === false);
        check('pulse fallback fires only strictly toward the target',
            pulse.PULSE_FALLBACK_COS === 0 && pulse.PULSE_WINDOW === 45 && pulse.PULSE_CONT_COS === 0.7);
    }
    // -- wiring: live direction offered to movement, released after window --
    if (!globalThis.window) globalThis.window = { addEventListener: () => {}, removeEventListener: () => {} };
    const W = 960, H = 600;
    const groundToScreen = (camera, target, gx, gy, gz) => {
        const M = multiply(camera.projectionMatrix(), camera.viewMatrix(target));
        const cx = M[0] * gx + M[4] * gy + M[8] * gz + M[12];
        const cy = M[1] * gx + M[5] * gy + M[9] * gz + M[13];
        const cw = M[3] * gx + M[7] * gy + M[11] * gz + M[15];
        if (!(cw > 1e-9)) return null;
        return { x: (cx / cw * 0.5 + 0.5) * W, y: (1 - (cy / cw * 0.5 + 0.5)) * H };
    };
    const clickDrive = (actor, ay, clicks, { proj = null, intent = null } = {}) => {
        resetEntityIds();
        const reg = new ContentRegistry(); registerGameContent(reg);
        const { world, player } = buildWorldFromMapData(JSON.parse(JSON.stringify(map04)),
            { entities: reg, surfaces: makeSurfaceRegistry() }, createPlayer);
        const eng = new Engine(world); registerGameInteractions(eng.interactionSystem);
        eng.movementSystem.projectionMode = proj;
        player.transform.position = { x: actor.x, y: ay, z: actor.z };
        const camera = new Camera({ smoothing: 0, offset: { x: 0, y: 4.2, z: 4.8 } });
        camera.setViewport(W, H);
        const listeners = {};
        const canvas = {
            addEventListener: (t, f) => { (listeners[t] ??= []).push(f); },
            removeEventListener: () => {},
            getBoundingClientRect: () => ({ left: 0, top: 0, width: W, height: H }),
        };
        const input = new inputMod.InputSystem({
            getPlayer: () => world.getEntity('player'), world,
            intentSystem: eng.intentSystem, interactionSystem: eng.interactionSystem,
            observation: () => {}, camera, canvas,
            getCameraTarget: () => world.getEntity('player')?.transform.position ?? { x: 0, y: 0, z: 0 },
        });
        input.destinationMode = { method: 'C', budget: null };
        input.intentMode = intent;
        input.movement = eng.movementSystem;
        input.observer = eng.movementSystem.observer;
        input.attach();
        const byTick = new Map(clicks.map((c, i) => [c.at, { ...c, i }]));
        const end = Math.max(...clicks.map((c) => c.at)) + 200;
        let zero = 0, path = 0, pen = false, prev = { ...actor, y: ay }, maxDrop = 0;
        for (let t = 0; t <= end; t++) {
            const c = byTick.get(t);
            if (c) {
                const q0 = player.transform.position;
                camera.follow({ x: q0.x, y: q0.y, z: q0.z }, 1 / 60);
                const s = groundToScreen(camera, { x: q0.x, y: q0.y, z: q0.z }, c.x, 0, c.z);
                if (s) for (const f of listeners.mousedown ?? []) f({ button: 0, clientX: s.x, clientY: s.y, preventDefault: () => {} });
            }
            input.update();
            eng.update(1 / 60);
            const q = player.transform.position;
            const d = Math.hypot(q.x - prev.x, q.z - prev.z);
            if (d < 1e-9) zero++;
            else {
                path += d;
                if (!world.isPoseFree(player, { x: q.x, y: q.y, z: q.z }, 0.35, 0)) pen = true;
            }
            maxDrop = Math.max(maxDrop, prev.y - q.y);
            prev = { ...q };
        }
        const q = player.transform.position;
        const recs = eng.movementSystem.observer.history();
        return {
            final: { x: q.x, y: q.y, z: q.z }, zero, path, pen, maxDrop,
            terms: [...new Set(recs.map((r) => r.termination))],
            replaced: recs.filter((r) => r.termination === 'TARGET_REPLACED').length,
        };
    };
    // Live direction offered, then released with no clicks.
    {
        const stubs = makeClickStubs();
        try {
            resetEntityIds();
            const rig = buildEngine(map04);
            rig.player.transform.position = { x: 3.5, y: 0.85, z: 3.0 };
            const cam = new Camera({ smoothing: 0, offset: { x: 0, y: 4.2, z: 4.8 } });
            cam.setViewport(960, 600);
            cam.follow(rig.player.transform.position, 1 / 60);
            const input = new inputMod.InputSystem({
                getPlayer: () => rig.player, world: rig.world,
                intentSystem: rig.engine.intentSystem, interactionSystem: rig.engine.interactionSystem,
                observation: () => {}, camera: cam, canvas: stubs.canvas,
                getCameraTarget: () => rig.player.transform.position,
            });
            input.destinationMode = { method: 'C', budget: null };
            input.intentMode = 'pulse';
            input.movement = rig.engine.movementSystem;
            input.observer = rig.engine.movementSystem.observer;
            input.attach();
            const found = scanHit(cam, rig.player.transform.position, rig.world, inputMod.resolveWorldHit, 'space',
                (h) => h.position.x > 3.6 && h.position.z > 2.4 && h.position.z < 3.4
                    && rig.world.isPoseFree(rig.player,
                        { x: h.position.x, y: h.position.y + World.entityHalfHeight(rig.player), z: h.position.z }, 0.35));
            check('pulse wiring finds a legal floor pixel', found !== null);
            if (found) {
                stubs.fireAt(found.px, found.py);
                input.update(); rig.engine.update(1 / 60);
                const want = { x: found.hit.position.x - 3.5, z: found.hit.position.z - 3.0 };
                const wl = Math.hypot(want.x, want.z);
                const got = rig.engine.movementSystem.intentDir;
                const dot = got ? (got.x * want.x / wl + got.z * want.z / wl) : -2;
                check('pulse offers live click direction to movement',
                    !!got && dot > 0.999, `dot=${dot.toFixed(4)}`);
                for (let t = 0; t < 60; t++) { input.update(); rig.engine.update(1 / 60); }
                check('pulse releases direction after window with no clicks',
                    rig.engine.movementSystem.intentDir === null && input.intent === null);
            }
        } finally { stubs.restore(); }
    }
    // RUB: floor-strip chain, canonical vs pulse+slide must match exactly
    // (tripwire: the fallback never engages, so the pulse must change nothing).
    const rubClicks = [2.6, 3.1, 3.6, 4.1].map((x, i) => ({ x, z: 2.4, at: 10 + i * 30 }));
    const rubA = clickDrive({ x: 3.5, z: 3.0 }, 0.85, rubClicks);
    const rubD = clickDrive({ x: 3.5, z: 3.0 }, 0.85, rubClicks, { proj: 'slide', intent: 'pulse' });
    check('pulse never alters a floor-strip trajectory (finals identical)',
        Math.abs(rubA.final.x - rubD.final.x) < 1e-9 && Math.abs(rubA.final.z - rubD.final.z) < 1e-9,
        `A=(${rubA.final.x.toFixed(3)},${rubA.final.z.toFixed(3)}) D=(${rubD.final.x.toFixed(3)},${rubD.final.z.toFixed(3)})`);
    check('pulse never alters a floor-strip trajectory (paths identical)',
        Math.abs(rubA.path - rubD.path) < 1e-9, `path=${rubD.path.toFixed(3)}`);
    check('floor-strip chain lands on the last click, arrived, never penetrates',
        Math.hypot(rubD.final.x - 4.1, rubD.final.z - 2.4) < 0.15
        && rubD.terms.includes('ARRIVED') && rubD.pen === false,
        `fin=(${rubD.final.x.toFixed(3)},${rubD.final.z.toFixed(3)}) terms=${rubD.terms}`);
    // Spam latest-wins through the real click path.
    const spam = clickDrive({ x: 3.5, z: 3.0 }, 0.85,
        Array.from({ length: 5 }, (_, i) => ({ x: 2.6 + i * 0.45, z: 2.4, at: 10 + i * 5 })),
        { proj: 'slide', intent: 'pulse' });
    check('click spam latest-wins and lands, never penetrates',
        spam.replaced >= 1 && spam.terms.includes('ARRIVED')
        && Math.hypot(spam.final.x - 4.4, spam.final.z - 2.4) < 0.2 && spam.pen === false,
        `repl=${spam.replaced} fin=(${spam.final.x.toFixed(3)},${spam.final.z.toFixed(3)})`);
    // CLIFF: mesa-top approach holds the support edge, never falls.
    const cliff = clickDrive({ x: 4.0, z: 1.0 }, 2.85,
        [10, 50, 90].map((at) => ({ x: 4.0, z: 3.0, at })), { proj: 'slide', intent: 'pulse' });
    // RE-RECORDED under "click freely" (2026-11-04): was "hold the edge"
    // (final z < 2, still on the mesa at y 2.85). The floor below is a
    // clear target (reachable by the ramp), so the click now walks the
    // long way down the ramp: never a fall (no tick drops more than a
    // stride), no penetration.
    check('mesa-top floor clicks walk down the ramp without falling',
        cliff.maxDrop <= 3.2 / 60 + 1e-6 && cliff.final.y < 2.85 && cliff.path > 0.5 && cliff.pen === false,
        `fin=(${cliff.final.x.toFixed(3)},${cliff.final.y.toFixed(3)},${cliff.final.z.toFixed(3)}) path=${cliff.path.toFixed(3)} maxDrop=${cliff.maxDrop.toFixed(4)}`);
    // Single off-edge click from the mesa corner: hold, no fall, no pen.
    const top = clickDrive({ x: 5.0, z: 2.0 }, 2.85, [{ x: 5.6, z: 2.0, at: 10 }]);
    check('off-edge click from the mesa top holds position',
        top.path < 0.05 && Math.abs(top.final.y - 2.85) < 0.02 && top.pen === false,
        `path=${top.path.toFixed(4)}`);
}

// ---- 47. continuous intent: cross-click destination chaining (lab only) ----
// R&D lab (?chain=ahead): engine/input.js decideChainCommand (pure) +
// _mergeChainLegs (route merge). The live click-route is continuing
// intent; its head leg is the current destination. A new click while
// click-controlled motion is live appends (continuation, ahead cone) or
// replaces (correction, canonical retarget). movement.js is untouched:
// arrival still completes each head destination; _advanceRoute promotes
// the next leg the same frame input runs before movement. These pins
// cover the pure decision law, the merge (append/replace/dedupe/
// overflow cap), disarmed identity (null chain keeps latest-wins
// exactly), WASD takeover, restart/load freshness, diagnostics purity,
// and a real-click A/B through the production click path.
{
    const inputMod = await import('../../src/space/geometry/input.js');
    const { snapshotLiveWorld } = await import('../../src/space/geometry/content/storage.js');
    const { decideChainCommand, CHAIN_COS, CHAIN_MAX_LEGS, CHAIN_METHODS, CHAIN_SELF_EPS } = inputMod;
    // -- constants --
    check('chain law constants pinned (45-degree cone, 8-leg cap)',
        CHAIN_COS === Math.SQRT1_2 && CHAIN_MAX_LEGS === 8
        && Array.isArray(CHAIN_METHODS) && CHAIN_METHODS.join(',') === 'ahead'
        && CHAIN_SELF_EPS === 0.002);
    // -- pure decision law --
    const P = (x, z) => ({ x, z });
    check('chain disarmed starts fresh (no-live-route)',
        decideChainCommand({ chainArmed: false, routeLive: true, moving: true, actorPos: P(0, 0), headLeg: P(1, 0), facingYaw: 0, newFinal: P(2, 0) }).action === 'started');
    check('chain idle starts fresh even when armed',
        decideChainCommand({ chainArmed: true, routeLive: false, moving: false, actorPos: P(0, 0), headLeg: P(1, 0), facingYaw: 0, newFinal: P(2, 0) }).reason === 'no-live-route');
    check('chain stalled route starts fresh (moving false)',
        decideChainCommand({ chainArmed: true, routeLive: true, moving: false, actorPos: P(0, 0), headLeg: P(1, 0), facingYaw: 0, newFinal: P(2, 0) }).action === 'started');
    check('chain straight-ahead continues',
        decideChainCommand({ chainArmed: true, routeLive: true, moving: true, actorPos: P(0, 0), headLeg: P(1, 0), facingYaw: 0, newFinal: P(2, 0.1) }).action === 'chained');
    {
        const deg = (d) => ({ x: Math.cos(d * Math.PI / 180), z: Math.sin(d * Math.PI / 180) });
        const ahead44 = decideChainCommand({ chainArmed: true, routeLive: true, moving: true, actorPos: P(0, 0), headLeg: P(1, 0), facingYaw: 0, newFinal: deg(44) });
        const aside46 = decideChainCommand({ chainArmed: true, routeLive: true, moving: true, actorPos: P(0, 0), headLeg: P(1, 0), facingYaw: 0, newFinal: deg(46) });
        check('chain cone boundary: 44 degrees chains, 46 retargets',
            ahead44.action === 'chained' && aside46.action === 'retargeted');
    }
    {
        const rev = decideChainCommand({ chainArmed: true, routeLive: true, moving: true, actorPos: P(0, 0), headLeg: P(1, 0), facingYaw: 0, newFinal: P(-2, 0) });
        check('chain hard reversal retargets as correction',
            rev.action === 'retargeted' && rev.reason.startsWith('correction:'));
    }
    {
        const self = decideChainCommand({ chainArmed: true, routeLive: true, moving: true, actorPos: P(1, 1), headLeg: P(2, 1), facingYaw: 0, newFinal: P(1.0005, 1.0005) });
        check('chain self-click retargets (stop gesture preserved)',
            self.action === 'retargeted' && self.reason === 'self-click-stop');
    }
    {
        // Degenerate head (actor sitting on the waypoint): facing rules.
        const via = decideChainCommand({ chainArmed: true, routeLive: true, moving: true, actorPos: P(0, 0), headLeg: P(0, 0), facingYaw: Math.PI / 2, newFinal: P(2, 0) });
        const against = decideChainCommand({ chainArmed: true, routeLive: true, moving: true, actorPos: P(0, 0), headLeg: P(0, 0), facingYaw: -Math.PI / 2, newFinal: P(2, 0) });
        check('chain degenerate head falls back to facing',
            via.action === 'chained' && against.action === 'retargeted');
    }
    // -- merge: fresh InputSystem rig (no DOM attach; _commandLeg needs
    // only intentSystem + optional observers) --
    const mkChainRig = () => {
        resetEntityIds();
        const rig = buildEngine4();
        const input = new inputMod.InputSystem({
            getPlayer: () => rig.player, world: rig.world,
            intentSystem: rig.engine.intentSystem, interactionSystem: rig.engine.interactionSystem,
            observation: () => {}, camera: null, canvas: null,
            getCameraTarget: () => rig.player.transform.position,
        });
        return { rig, input };
    };
    const liveTarget = (rig, x, z) => {
        rig.player.components.movement.target = { x, y: 0.85, z };
    };
    // Disarmed merge replaces exactly (canonical latest-wins, no record).
    {
        const { rig, input } = mkChainRig();
        input._route = { legs: [{ x: 1, z: 1 }], seq: 1 };
        liveTarget(rig, 1, 1);
        const seqBefore = input._clickSeq;
        const cmd = input._mergeChainLegs(rig.player, [{ x: 2, z: 2 }],
            { action: 'started', reason: 'no-live-route' }, null);
        const intent = rig.engine.intentSystem.getIntent(rig.player.id);
        check('chain disarmed merge replaces route and commands head',
            cmd && cmd.x === 2 && input._route.legs.length === 1 && input._route.seq === seqBefore + 1
            && input.lastChainDecision === null && intent?.type === 'moveTo');
    }
    // Armed append: no new command, live head stands, tail grows.
    {
        const { rig, input } = mkChainRig();
        input.chainMode = 'ahead';
        input._route = { legs: [{ x: 1, z: 0 }] , seq: 1 };
        liveTarget(rig, 1, 0);
        const cmd = input._mergeChainLegs(rig.player, [{ x: 2, z: 0.1 }],
            { action: 'chained', reason: 'ahead-cone:0.995' }, null);
        check('chain append grows tail without a new command',
            cmd === null && input._route.legs.length === 2
            && rig.player.components.movement.target.x === 1
            && rig.engine.intentSystem.getIntent(rig.player.id) === null
            && input.lastChainDecision.action === 'chained' && input.lastRoute.length === 2);
    }
    // Adjacent duplicates drop (re-clicking the committed point is a no-op).
    {
        const { rig, input } = mkChainRig();
        input.chainMode = 'ahead';
        input._route = { legs: [{ x: 1, z: 0 }], seq: 1 };
        liveTarget(rig, 1, 0);
        const cmd = input._mergeChainLegs(rig.player, [{ x: 1.0005, z: 0 }],
            { action: 'chained', reason: 'ahead-cone:1.000' }, null);
        check('chain dedupes adjacent duplicate legs',
            cmd === null && input._route.legs.length === 1);
    }
    // Overflow replaces the whole route: newest intent always wins, legs bounded.
    {
        const { rig, input } = mkChainRig();
        input.chainMode = 'ahead';
        input._route = { legs: Array.from({ length: 7 }, (_, i) => ({ x: i + 1, z: 0 })), seq: 1 };
        liveTarget(rig, 1, 0);
        const fresh = [{ x: 9, z: 0 }, { x: 10, z: 0 }, { x: 11, z: 0 }];
        const cmd = input._mergeChainLegs(rig.player, fresh, { action: 'chained', reason: 'ahead-cone:1.000' }, null);
        check('chain overflow retargets: newest honored, legs bounded',
            input.lastChainDecision.action === 'retargeted'
            && input.lastChainDecision.reason.startsWith('chain-overflow')
            && input._route.legs.length === 3 && cmd && cmd.x === 9);
    }
    // WASD takeover clears the chain (existing debug-steering law).
    {
        const { rig, input } = mkChainRig();
        input.chainMode = 'ahead';
        input._route = { legs: [{ x: 1, z: 0 }, { x: 2, z: 0 }], seq: 1 };
        input._held.add('KeyW');
        input.update();
        const intent = rig.engine.intentSystem.getIntent(rig.player.id);
        check('chain WASD takes over and clears the route',
            input._route === null && intent?.type === 'move');
        input._held.delete('KeyW');
    }
    // Freshness by construction: restart/load rebuild InputSystem; the
    // save snapshot is world-only and carries no chain state.
    {
        const { input } = mkChainRig();
        const snap = JSON.stringify(snapshotLiveWorld(mkChainRig().rig.world, makeStores().entities));
        check('chain restart/load fresh: new input holds no chain, snapshot carries none',
            input.chainMode === null && input._route === null && input.lastChainDecision === null
            && input.getChainState() === null && !snap.includes('chain') && !snap.includes('_route'));
    }
    // Diagnostics purity: reads never move, command, or observe.
    {
        const { rig, input } = mkChainRig();
        input.chainMode = 'ahead';
        input._route = { legs: [{ x: 1, z: 0 }], seq: 1 };
        const before = { ...rig.player.transform.position };
        const a = input.getChainState(), b = input.getChainState();
        a.legs.push({ x: 9, z: 9 });
        check('chain diagnostics are read-only copies',
            input._route.legs.length === 1 && b.legs.length === 1
            && rig.player.transform.position.x === before.x
            && rig.engine.intentSystem.getIntent(rig.player.id) === null);
    }
    check('chain disarmed diagnostics stay null',
        mkChainRig().input.getChainState() === null);
    // -- real-click A/B: rapid ahead-train on the room-04 floor strip --
    if (!globalThis.window) globalThis.window = { addEventListener: () => {}, removeEventListener: () => {} };
    {
        const W = 960, H = 600;
        const drive = (chain) => {
            const stubs = makeClickStubs();
            try {
                resetEntityIds();
                const rig = buildEngine4();
                rig.player.transform.position = { x: 2.0, y: 0.85, z: 2.6 };
                const cam = new Camera({ smoothing: 0, offset: { x: 0, y: 4.2, z: 4.8 } });
                cam.setViewport(W, H);
                const input = new inputMod.InputSystem({
                    getPlayer: () => rig.player, world: rig.world,
                    intentSystem: rig.engine.intentSystem, interactionSystem: rig.engine.interactionSystem,
                    observation: () => {}, camera: cam, canvas: stubs.canvas,
                    getCameraTarget: () => rig.player.transform.position,
                });
                input.destinationMode = { method: 'C', budget: null };
                input.chainMode = chain;
                input.movement = rig.engine.movementSystem;
                input.observer = rig.engine.movementSystem.observer;
                input.attach();
                const rect = { left: 0, top: 0, width: W, height: H };
                const toPx = (gx, gz) => {
                    const t = rig.player.transform.position;
                    cam.follow({ x: t.x, y: t.y, z: t.z }, 1 / 60);
                    const M = multiply(cam.projectionMatrix(), cam.viewMatrix({ x: t.x, y: t.y, z: t.z }));
                    const cw = M[3] * gx + M[7] * 0 + M[11] * gz + M[15];
                    if (!(cw > 1e-9)) return null;
                    return {
                        x: ((M[0] * gx + M[8] * gz + M[12]) / cw * 0.5 + 0.5) * W,
                        y: (1 - ((M[1] * gx + M[9] * gz + M[13]) / cw * 0.5 + 0.5)) * H,
                    };
                };
                const clicks = [2.5, 3.0, 3.5, 4.0].map((x, i) => ({ x, at: 10 + i * 6 }));
                const byTick = new Map(clicks.map((c, i) => [c.at, { ...c, i }]));
                let pen = false, prev = { x: 2.0, z: 2.6 };
                const visited = [];
                let prevDec = input.lastChainDecision;
                for (let t = 0; t <= 260; t++) {
                    const c = byTick.get(t);
                    if (c) {
                        const s = toPx(c.x, 2.6);
                        if (s) stubs.fireAt(s.x, s.y);
                        // Every armed click records a fresh decision object
                        // (chained appends skip _clickSeq, so decisions —
                        // not the counter — mark successful resolutions).
                        if (input.lastChainDecision !== prevDec && input.lastResolvedDestination) {
                            prevDec = input.lastChainDecision;
                            visited.push({ ...input.lastResolvedDestination, min: Infinity });
                        }
                    }
                    input.update();
                    rig.engine.update(1 / 60);
                    const q = rig.player.transform.position;
                    for (const v of visited) v.min = Math.min(v.min, Math.hypot(q.x - v.x, q.z - v.z));
                    if (Math.hypot(q.x - prev.x, q.z - prev.z) > 1e-9
                        && !rig.world.isPoseFree(rig.player, { x: q.x, y: q.y, z: q.z }, 0.35, 0)) pen = true;
                    prev = { x: q.x, z: q.z };
                }
                const q = rig.player.transform.position;
                return {
                    final: { x: q.x, z: q.z }, pen,
                    visited: visited.map((v) => v.min),
                    lastDec: input.lastChainDecision ? { ...input.lastChainDecision } : null,
                };
            } finally { stubs.restore(); }
        };
        const trainA = drive(null);
        const trainB = drive('ahead');
        check('chain candidate visits every rapid-train destination',
            trainB.visited.length === 4 && trainB.visited.every((v) => v < 0.15) && trainB.pen === false,
            `visited=${trainB.visited.map((v) => v.toFixed(3))}`);
        check('chain candidate chains through the production click path',
            trainB.lastDec?.action === 'chained', JSON.stringify(trainB.lastDec));
        check('chain disarmed leaves no chain record (production unchanged)',
            trainA.lastDec === null);
        check('chain candidate lands on the final train destination',
            Math.hypot(trainB.final.x - 4.0, trainB.final.z - 2.6) < 0.15 && trainB.pen === false,
            `fin=(${trainB.final.x.toFixed(3)},${trainB.final.z.toFixed(3)})`);
    }
}

// ---- 48. responsive continuous intent (lab only) + proving ground ----
// R&D lab (?intent=responsive): engine/input.js responsive ledger — a
// READ-ONLY account of the intent/destination/locomotion lifecycle
// (request/end/resume + zero-motion-while-live). Newest click stays
// authoritative on the IDENTICAL production click path (no queue, no
// movement change), so armed kinematics are disarmed kinematics by
// construction. These pins cover: the proving-ground map contract,
// A-vs-C kinematic identity across rapid/correction/arrival-race
// fixtures, triple-click newest-wins authority, ledger request/end/
// resume/idle accounting, disarmed null-ness, and diagnostics purity.
{
    const inputMod = await import('../../src/space/geometry/input.js');
    const pgDoc = JSON.parse(readFileSync(new URL('../../src/space/geometry/rooms/room-proving-ground.json', import.meta.url), 'utf8'));
    // -- proving-ground contract --
    {
        let built = null, threw = null;
        try {
            resetEntityIds();
            built = buildWorld(pgDoc);
        } catch (err) { threw = err; }
        check('proving ground loads strict with 11 authored solids', !!built && built.world.authoredSolids.length === 11, threw ? String(threw?.message ?? threw).slice(0, 120) : '');
        if (built) {
            const { world, player } = built;
            const stone = world.getEntity('stone-pg');
            check('proving ground keeps one DORMANT stone on the mesa',
                stone?.state === 'DORMANT' && Math.abs(stone.transform.position.y - 2.9) < 1e-9
                && Math.abs(world.resolveSupport(8, -5, 10)?.topY - 2.0) < 1e-9);
            const sp = player.transform.position;
            check('proving ground spawn exact in the west hall',
                Math.abs(sp.x + 11.5) < 1e-9 && Math.abs(sp.y - 0.85) < 1e-9 && Math.abs(sp.z + 6) < 1e-9);
            const free = (x, z) => world.isPoseFree(player, { x, y: 0.85, z }, 0.35, 0);
            check('proving ground areas: hall/slalom-lane/corridor free, solids block',
                free(-8, 0) && free(-6, 0) && free(0, 6) && free(9, 6.7) && free(0, -8)
                && !free(-10, 1.5) && !free(5, -1.5) && !free(8, -5));
            const rampLow = world.resolveSupport(1, -5, 10)?.topY ?? -1;
            const rampHigh = world.resolveSupport(6, -5, 10)?.topY ?? -1;
            check('proving ground ramp support rises into the mesa top',
                rampLow > 0 && rampLow < rampHigh && rampHigh < 2.0
                && Math.abs(world.resolveSupport(8, -5, 10)?.topY - 2.0) < 1e-9,
                `low=${rampLow.toFixed(2)} high=${rampHigh.toFixed(2)}`);
        }
    }
    // -- compact A-vs-C drive on the proving ground --
    if (!globalThis.window) globalThis.window = { addEventListener: () => {}, removeEventListener: () => {} };
    const drivePG = (actor, clicks, intent, totalTicks) => {
        const stubs = makeClickStubs();
        try {
            resetEntityIds();
            const { world, player } = buildWorld(pgDoc);
            const engine = new Engine(world);
            registerGameInteractions(engine.interactionSystem);
            player.transform.position = { x: actor.x, y: 0.85, z: actor.z };
            const cam = new Camera({ smoothing: 0, offset: { x: 0, y: 4.2, z: 4.8 } });
            cam.setViewport(960, 600);
            const input = new inputMod.InputSystem({
                getPlayer: () => player, world,
                intentSystem: engine.intentSystem, interactionSystem: engine.interactionSystem,
                observation: () => {}, camera: cam, canvas: stubs.canvas,
                getCameraTarget: () => player.transform.position,
            });
            input.intentMode = intent;
            input.movement = engine.movementSystem;
            input.observer = engine.movementSystem.observer;
            input.attach();
            const toPx = (gx, gz) => {
                const t = player.transform.position;
                cam.follow({ x: t.x, y: t.y, z: t.z }, 1 / 60);
                const M = multiply(cam.projectionMatrix(), cam.viewMatrix({ x: t.x, y: t.y, z: t.z }));
                const cw = M[3] * gx + M[7] * 0 + M[11] * gz + M[15];
                if (!(cw > 1e-9)) return null;
                return {
                    x: ((M[0] * gx + M[8] * gz + M[12]) / cw * 0.5 + 0.5) * 960,
                    y: (1 - ((M[1] * gx + M[9] * gz + M[13]) / cw * 0.5 + 0.5)) * 600,
                };
            };
            const byTick = new Map(clicks.map((c, i) => [c.at, { ...c, i }]));
            const end = totalTicks ?? (Math.max(...clicks.map((c) => c.at)) + 300);
            let path = 0, pen = false, prev = { ...actor };
            let wasMoving = false;
            const arrivalTicks = [];
            for (let t = 0; t <= end; t++) {
                const c = byTick.get(t);
                if (c) {
                    const s = toPx(c.x, c.z);
                    if (s) stubs.fireAt(s.x, s.y);
                }
                input.update();
                engine.update(1 / 60);
                const q = player.transform.position;
                const moving = !!player.components.movement?.target;
                if (wasMoving && !moving) arrivalTicks.push(t);
                wasMoving = moving;
                const d = Math.hypot(q.x - prev.x, q.z - prev.z);
                if (d >= 1e-9) {
                    path += d;
                    if (!world.isPoseFree(player, { x: q.x, y: q.y, z: q.z }, 0.35, 0)) pen = true;
                }
                prev = { ...q };
            }
            const q = player.transform.position;
            return {
                final: { x: q.x, z: q.z }, path, pen, arrivalTicks,
                resp: input.getResponsiveState(), input,
            };
        } finally { stubs.restore(); }
    };
    const sameMotion = (a, b, tag) => check(`responsive armed kinematics identical (${tag})`,
        Math.abs(a.final.x - b.final.x) < 1e-9 && Math.abs(a.final.z - b.final.z) < 1e-9
        && Math.abs(a.path - b.path) < 1e-9 && a.pen === b.pen
        && JSON.stringify(a.arrivalTicks) === JSON.stringify(b.arrivalTicks),
        `A=(${a.final.x.toFixed(3)},${a.final.z.toFixed(3)}) C=(${b.final.x.toFixed(3)},${b.final.z.toFixed(3)})`);
    // Rapid triple: newest must win immediately in both.
    {
        const clicks = [
            { x: -8, z: -4, at: 10 }, { x: -5, z: -4, at: 20 }, { x: -2, z: -2, at: 30 },
        ];
        const a = drivePG({ x: -11, z: -4 }, clicks, null);
        const c = drivePG({ x: -11, z: -4 }, clicks, 'responsive');
        sameMotion(a, c, 'rapid triple');
        check('triple ends at the newest request, never penetrates',
            Math.hypot(c.final.x + 2, c.final.z + 2) < 0.15 && c.pen === false,
            `fin=(${c.final.x.toFixed(3)},${c.final.z.toFixed(3)})`);
        const reqs = c.resp.entries.filter((e) => e.k === 'request');
        check('ledger records every request with supersede flags',
            reqs.length === 3 && reqs[0].superseded === false
            && reqs[1].superseded === true && reqs[2].superseded === true
            && c.resp.stoppedLive === 0);
    }
    // Hard reversal mid-flight.
    {
        const clicks = [{ x: -2, z: -4, at: 10 }, { x: -10, z: -4, at: 40 }];
        const a = drivePG({ x: -10, z: -4 }, clicks, null);
        const c = drivePG({ x: -10, z: -4 }, clicks, 'responsive');
        sameMotion(a, c, 'hard reversal');
        check('reversal returns to start, arrived, never penetrates',
            Math.hypot(c.final.x + 10, c.final.z + 4) < 0.15 && c.pen === false
            && c.arrivalTicks.length === 1);
    }
    // Arrival race: click one tick before arrival.
    {
        const probe = drivePG({ x: -11, z: -4 }, [{ x: -4, z: -4, at: 10 }], null);
        const tArr = probe.arrivalTicks[0] ?? 60;
        const clicks = [{ x: -4, z: -4, at: 10 }, { x: 0, z: -4, at: tArr - 1 }];
        const a = drivePG({ x: -11, z: -4 }, clicks, null);
        const c = drivePG({ x: -11, z: -4 }, clicks, 'responsive');
        sameMotion(a, c, `arrival race pre-${tArr}`);
        check('arrival race transitions with zero stopped-live ticks',
            c.resp.stoppedLive === 0 && c.arrivalTicks.length === 1
            && Math.hypot(c.final.x - 0, c.final.z + 4) < 0.15);
    }
    // Late click after arrival: end[arrived] + resume with the human gap.
    {
        const first = drivePG({ x: -11, z: -8 }, [{ x: 0, z: -8, at: 10 }], null);
        const tArr = first.arrivalTicks[0] ?? 60;
        const gap = 90;
        const c = drivePG({ x: -11, z: -8 }, [
            { x: 0, z: -8, at: 10 }, { x: -5, z: -8, at: tArr + gap },
        ], 'responsive');
        const ends = c.resp.entries.filter((e) => e.k === 'end');
        const resumes = c.resp.entries.filter((e) => e.k === 'resume');
        check('ledger links arrival-complete to resume with the idle gap',
            ends.length === 2 && ends.every((e) => e.reached === true)
            && resumes.length === 2 && resumes[0].idle === null
            && resumes[1].idle === (tArr + gap + 2) - (tArr + 2),
            `ends=${JSON.stringify(ends.map((e) => e.tick))} resumes=${JSON.stringify(resumes.map((e) => `${e.idle}@${e.tick}`))}`);
    }
    // Disarmed null-ness + freshness.
    {
        resetEntityIds();
        const { player } = buildWorld(pgDoc);
        const fresh = new inputMod.InputSystem({
            getPlayer: () => player, world: player ? null : null,
            intentSystem: null, interactionSystem: null,
            observation: () => {}, camera: null, canvas: null,
            getCameraTarget: () => ({ x: 0, y: 0, z: 0 }),
        });
        check('responsive disarmed diagnostics stay null, ledger fresh',
            fresh.getResponsiveState() === null && fresh.responsiveLedger === null);
    }
    // Diagnostics purity: reads never move, command, or observe.
    {
        const c = drivePG({ x: -11, z: -4 }, [{ x: -8, z: -4, at: 10 }], 'responsive', 120);
        const before = c.resp.entries.length;
        const s1 = c.input.getResponsiveState();
        s1.entries.push({ k: 'request', tick: -1 });
        s1.entries[0].tick = -999;
        const s2 = c.input.getResponsiveState();
        check('responsive diagnostics are read-only copies',
            s2.entries.length === before && s2.entries.every((e) => e.tick !== -999 && e.tick !== -1));
    }
}

// ---- 49. input capture/replay + collapsed-resolution refusal ----
// Lab capture (?capture=movement) records each click (pointer, ray,
// actor state, hit, requested, resolved, support, accepted + reason)
// for deterministic ray-replay; the collapsed-resolution repair refuses
// single-leg commands that resolve to the actor's own footing while
// the request lies beyond arrival range (silent fake arrival before).
// These pins cover capture determinism/shape, disarmed silence,
// restart freshness, live-vs-replay equivalence, the refusal (+ its
// reason, + stop-gesture and near-approach preservation), ledge
// traversal truth, and margin geometry facts.
{
    const inputMod = await import('../../src/space/geometry/input.js');
    const pgDoc = JSON.parse(readFileSync(new URL('../../src/space/geometry/rooms/room-proving-ground.json', import.meta.url), 'utf8'));
    if (!globalThis.window) globalThis.window = { addEventListener: () => {}, removeEventListener: () => {} };
    // Compact world-target drive on a doc with optional capture.
    const driveCap = (doc, actor, ay, targets, { capture = false, totalTicks = null } = {}) => {
        const stubs = makeClickStubs();
        try {
            resetEntityIds();
            const { world, player } = buildWorld(doc);
            const engine = new Engine(world);
            registerGameInteractions(engine.interactionSystem);
            player.transform.position = { x: actor.x, y: ay, z: actor.z };
            const cam = new Camera({ smoothing: 0, offset: { x: 0, y: 4.2, z: 4.8 } });
            cam.setViewport(960, 600);
            const input = new inputMod.InputSystem({
                getPlayer: () => player, world,
                intentSystem: engine.intentSystem, interactionSystem: engine.interactionSystem,
                observation: () => {}, camera: cam, canvas: stubs.canvas,
                getCameraTarget: () => player.transform.position,
            });
            if (capture) input.captureMode = 'movement';
            input.movement = engine.movementSystem;
            input.observer = engine.movementSystem.observer;
            input.attach();
            const toPx = (gx, gy, gz) => {
                const t = player.transform.position;
                cam.follow({ x: t.x, y: t.y, z: t.z }, 1 / 60);
                const M = multiply(cam.projectionMatrix(), cam.viewMatrix({ x: t.x, y: t.y, z: t.z }));
                const cw = M[3] * gx + M[7] * gy + M[11] * gz + M[15];
                if (!(cw > 1e-9)) return null;
                return {
                    x: ((M[0] * gx + M[4] * gy + M[8] * gz + M[12]) / cw * 0.5 + 0.5) * 960,
                    y: (1 - ((M[1] * gx + M[5] * gy + M[9] * gz + M[13]) / cw * 0.5 + 0.5)) * 600,
                };
            };
            const byTick = new Map(targets.map((c) => [c.at, c]));
            const end = totalTicks ?? (Math.max(...targets.map((c) => c.at)) + 240);
            let path = 0, pen = false, prev = { ...actor };
            for (let t = 0; t <= end; t++) {
                const c = byTick.get(t);
                if (c) {
                    const s = toPx(c.x, c.y ?? 0, c.z);
                    if (s) stubs.fireAt(s.x, s.y);
                }
                input.update();
                engine.update(1 / 60);
                const q = player.transform.position;
                const d = Math.hypot(q.x - prev.x, q.z - prev.z);
                if (d >= 1e-9) {
                    path += d;
                    if (!world.isPoseFree(player, { x: q.x, y: q.y, z: q.z }, 0.35, 0)) pen = true;
                }
                prev = { ...q };
            }
            const q = player.transform.position;
            const recs = engine.movementSystem.observer.history();
            return {
                final: { x: q.x, y: q.y, z: q.z }, path, pen,
                terms: [...new Set(recs.map((r) => r.termination))],
                capture: capture ? input.exportCapture({ map: 'x', modes: {}, actorStart: { ...actor } }) : null,
            };
        } finally { stubs.restore(); }
    };
    // -- collapse repair --
    {
        // Near-stone click on the mesa: request far, resolution at self.
        const bad = driveCap(pgDoc, { x: 7.1, z: -4.7 }, 2.85, [{ x: 7.5, z: -4.7, y: 2, at: 10 }]);
        check('collapsed resolution refuses instead of fake-arriving',
            bad.path === 0 && bad.pen === false && !bad.terms.includes('ARRIVED')
            && bad.final.x.toFixed(2) === '7.10' && bad.final.z.toFixed(2) === '-4.70');
    }
    {
        // Stop gesture (request itself within arrival range) still commands.
        const stop = driveCap(pgDoc, { x: 7, z: -4.5 }, 2.85, [{ x: 7.02, z: -4.5, y: 2, at: 10 }]);
        check('self-click stop gesture still commands and arrives',
            stop.terms.includes('ARRIVED') && stop.path < 0.05);
    }
    {
        // Genuine near approach (boundary ahead, beyond arrival radius).
        const pgNear = driveCap(pgDoc, { x: 7, z: -4.5 }, 2.85, [{ x: 7.3, z: -4.5, y: 2, at: 10 }]);
        check('near-boundary approach still moves and arrives',
            pgNear.path > 0.01 && pgNear.terms.includes('ARRIVED') && pgNear.pen === false,
            `path=${pgNear.path.toFixed(3)}`);
    }
    // -- ledge traversal truth (maintained subset; full matrix in lab) --
    {
        const climb = driveCap(pgDoc, { x: 0, z: -5 }, 0.85, [{ x: 7, z: -4, y: 2, at: 10 }], { totalTicks: 420 });
        check('ledge climb ramp-to-mesa moves, arrives on top, never penetrates',
            climb.path > 5 && Math.abs(climb.final.y - 2.85) < 0.05 && climb.pen === false
            && climb.terms.includes('ARRIVED'), `path=${climb.path.toFixed(2)} y=${climb.final.y.toFixed(2)}`);
        const down = driveCap(pgDoc, { x: 7, z: -4.5 }, 2.85, [{ x: 0, z: -5, y: 0, at: 10 }], { totalTicks: 420 });
        check('ledge descent mesa-to-floor moves, arrives grounded, never penetrates',
            down.path > 5 && Math.abs(down.final.y - 0.85) < 0.05 && down.pen === false
            && down.terms.includes('ARRIVED'), `path=${down.path.toFixed(2)} y=${down.final.y.toFixed(2)}`);
        const diag = driveCap(pgDoc, { x: 7, z: -4.5 }, 2.85, [{ x: 9, z: -3.5, y: 2, at: 10 }]);
        check('mesa diagonal traverses without penetration',
            diag.path > 1.5 && diag.pen === false && diag.terms.includes('ARRIVED'));
    }
    // -- margin geometry facts behind the collapse --
    {
        resetEntityIds();
        const { world, player } = buildWorld(pgDoc);
        player.transform.position = { x: 7.1, y: 2.85, z: -4.7 };
        const halfH = World.entityHalfHeight(player);
        check('near-stone request fits a point but not the actor (margin truth)',
            world.isPoseFree(player, { x: 7.4, y: 2 + halfH, z: -4.7 }, 0.05, 0) === true
            && world.isPoseFree(player, { x: 7.4, y: 2 + halfH, z: -4.7 }, 0.35, 0) === false);
        const march = world.resolveFurthestReachable(player, { x: 7.5, z: -4.7 }, { actorRadius: 0.35 });
        check('near-stone march dies at the actor footing (not exact)',
            march !== null && march.exact === false
            && Math.hypot(march.x - 7.1, march.z + 4.7) <= 0.1);
    }
    // -- capture shape, determinism, silence, freshness, equivalence --
    {
        const run = (withCap) => driveCap(pgDoc, { x: 7, z: -4.5 }, 2.85, [
            { x: 9, z: -3.5, y: 2, at: 10 }, { x: 7, z: -6.5, y: 2, at: 90 },
        ], { capture: withCap, totalTicks: 380 });
        const c1 = run(true);
        const c2 = run(true);
        const plain = run(false);
        check('capture is deterministic across identical runs',
            JSON.stringify(c1.capture) === JSON.stringify(c2.capture)
            && c1.capture.clicks.length === 2
            && c1.capture.clicks.every((c) => c.accepted === true && typeof c.tick === 'number'
                && c.ray && c.actor && c.requested && c.resolved && c.support));
        check('capture schema carries version, header, ray, support',
            c1.capture.version === 2 && inputMod.CAPTURE_VERSION === 2 && c1.capture.tickHz === 60
            && c1.capture.clicks[0].hit?.source === 'mesa-pg'
            && c1.capture.clicks[0].support?.sourceId === 'mesa-pg');
        check('capture does not alter the trajectory it records',
            Math.abs(c1.path - plain.path) < 1e-9
            && Math.abs(c1.final.x - plain.final.x) < 1e-9
            && Math.abs(c1.final.z - plain.final.z) < 1e-9);
        // Live-vs-ray-replay equivalence: fresh rig, recorded rays/ticks.
        const replayOnce = () => {
            resetEntityIds();
            const { world, player } = buildWorld(pgDoc);
            const engine = new Engine(world);
            registerGameInteractions(engine.interactionSystem);
            player.transform.position = { x: 7, y: 2.85, z: -4.5 };
            const input = new inputMod.InputSystem({
                getPlayer: () => player, world,
                intentSystem: engine.intentSystem, interactionSystem: engine.interactionSystem,
                observation: () => {}, camera: null, canvas: null,
                getCameraTarget: () => player.transform.position,
            });
            input.movement = engine.movementSystem;
            input.observer = engine.movementSystem.observer;
            const byTick = new Map(c1.capture.clicks.map((c) => [c.tick, c]));
            const end = Math.max(...c1.capture.clicks.map((c) => c.tick)) + 380 - 90;
            let path = 0, prev = { x: 7, z: -4.5 };
            for (let t = 0; t <= end; t++) {
                const c = byTick.get(t);
                if (c) {
                    input._resolveClick(
                        { origin: { ...c.ray.origin }, direction: { ...c.ray.direction } },
                        c.pointer.x, c.pointer.y,
                        { left: 0, top: 0, width: c.rect.width ?? 960, height: c.rect.height ?? 600 });
                }
                input.update();
                engine.update(1 / 60);
                const q = player.transform.position;
                path += Math.hypot(q.x - prev.x, q.z - prev.z);
                prev = { ...q };
            }
            const q = player.transform.position;
            return { final: { x: q.x, z: q.z }, path };
        };
        const r1 = replayOnce();
        check('ray-replay reproduces the captured trajectory exactly',
            Math.abs(r1.final.x - c1.final.x) < 1e-9 && Math.abs(r1.final.z - c1.final.z) < 1e-9
            && Math.abs(r1.path - c1.path) < 1e-9,
            `live=(${c1.final.x.toFixed(3)},${c1.final.z.toFixed(3)}) replay=(${r1.final.x.toFixed(3)},${r1.final.z.toFixed(3)})`);
    }
    {
        // Disarmed drive records nothing; fresh input is empty.
        const stubs = makeClickStubs();
        try {
            resetEntityIds();
            const { player } = buildWorld(pgDoc);
            const quiet = new inputMod.InputSystem({
                getPlayer: () => player, world: null,
                intentSystem: null, interactionSystem: null,
                observation: () => {}, camera: null, canvas: null,
                getCameraTarget: () => ({ x: 0, y: 0, z: 0 }),
            });
            check('no capture when lab mode disabled; restart state fresh',
                quiet.getCaptureState() === null && quiet.captureRecords.length === 0
                && quiet.captureSeq === 0);
        } finally { stubs.restore(); }
    }
}

// ---- 50. refusal preserves the live valid intention ----
// Newest-VALID authority: a refused NEW request ("I cannot honour
// this target") must not destroy the previous valid destination the
// actor is still executing. Refusal clears the route only when no
// movement target is live; otherwise target and route legs persist,
// motion continues, and the next valid click still wins immediately.
// No queue: refusals add no legs, advance no sequence, defer nothing.
{
    const inputMod = await import('../../src/space/geometry/input.js');
    const pgDoc = JSON.parse(readFileSync(new URL('../../src/space/geometry/rooms/room-proving-ground.json', import.meta.url), 'utf8'));
    if (!globalThis.window) globalThis.window = { addEventListener: () => {}, removeEventListener: () => {} };
    // Narrow-corridor rig: walk east low, fire lateral wall clicks.
    const bootCorridor = () => {
        const stubs = makeClickStubs();
        resetEntityIds();
        const { world, player } = buildWorld(pgDoc);
        const engine = new Engine(world);
        registerGameInteractions(engine.interactionSystem);
        player.transform.position = { x: 7.8, y: 0.85, z: 6.7 };
        const cam = new Camera({ smoothing: 0, offset: { x: 0, y: 4.2, z: 4.8 } });
        cam.setViewport(960, 600);
        const input = new inputMod.InputSystem({
            getPlayer: () => player, world,
            intentSystem: engine.intentSystem, interactionSystem: engine.interactionSystem,
            observation: () => {}, camera: cam, canvas: stubs.canvas,
            getCameraTarget: () => player.transform.position,
        });
        input.movement = engine.movementSystem;
        input.observer = engine.movementSystem.observer;
        input.attach();
        const fireWx = (gx, gy, gz) => {
            const t = player.transform.position;
            cam.follow({ x: t.x, y: t.y, z: t.z }, 1 / 60);
            const M = multiply(cam.projectionMatrix(), cam.viewMatrix({ x: t.x, y: t.y, z: t.z }));
            const cw = M[3] * gx + M[7] * gy + M[11] * gz + M[15];
            if (!(cw > 1e-9)) return false;
            // Full pinhole projection: gy enters the numerators (M[4]/M[5])
            // as well as cw — dropping it mis-aims elevated clicks while
            // leaving ground (gy=0) clicks bit-identical.
            stubs.fireAt(
                ((M[0] * gx + M[4] * gy + M[8] * gz + M[12]) / cw * 0.5 + 0.5) * 960,
                (1 - ((M[1] * gx + M[5] * gy + M[9] * gz + M[13]) / cw * 0.5 + 0.5)) * 600);
            return true;
        };
        return { stubs, world, player, engine, input, fireWx, cam };
    };
    const targetXZ = (rig) => {
        const t = rig.player.components.movement?.target ?? null;
        return t ? { x: t.x, z: t.z } : null;
    };
    // -- moving + collapsed refusal: target and route legs persist --
    {
        const rig = bootCorridor();
        try {
            rig.fireWx(10.5, 0, 6.5);
            let fired = false, before = null, stoppedLive = 0;
            for (let t = 0; t < 320 && !fired; t++) {
                const q = rig.player.transform.position;
                if (targetXZ(rig) && q.z <= 6.55) {
                    before = {
                        target: { ...targetXZ(rig) },
                        legs: JSON.stringify(rig.input._route?.legs ?? null),
                        seq: rig.input._clickSeq,
                    };
                    rig.fireWx(q.x, 0, 5.9);
                    fired = {
                        invalid: rig.input.lastInvalidClickReason,
                        target: targetXZ(rig),
                        legs: JSON.stringify(rig.input._route?.legs ?? null),
                        seq: rig.input._clickSeq,
                    };
                }
                rig.input.update();
                rig.engine.update(1 / 60);
            }
            check('moving refusal is refused-collapsed, target and route persist',
                fired && fired.invalid === 'collapsed'
                && JSON.stringify(fired.target) === JSON.stringify(before.target)
                && fired.legs === before.legs && fired.seq === before.seq,
                JSON.stringify(fired));
            // Motion continues to the preserved head and arrives.
            // Live-while-motionless counts only ticks where the target
            // is STILL live after the step (the arrival pin itself is a
            // genuine stop, not a continuity violation).
            for (let t = 0; t < 200 && targetXZ(rig); t++) {
                const p0 = { ...rig.player.transform.position };
                rig.input.update();
                rig.engine.update(1 / 60);
                const q = rig.player.transform.position;
                if (targetXZ(rig) && Math.hypot(q.x - p0.x, q.z - p0.z) < 1e-9) stoppedLive++;
            }
            const q = rig.player.transform.position;
            check('preserved intent completes: arrives, never stopped-live',
                stoppedLive === 0 && Math.hypot(q.x - 10.5, q.z - 6.5) < 0.15,
                `stop=${stoppedLive} fin=(${q.x.toFixed(2)},${q.z.toFixed(2)})`);
            // Next valid click wins immediately (no queue, no residue):
            // west along the open narrow lane (jog-clear line). The click
            // commands a moveTo intent synchronously while movement promotes
            // it to a live target on the next step, so assert the intent
            // (not the not-yet-promoted target) plus the fresh route. The
            // invalid reason must be untouched: a stale pre-fire reason is
            // expected, a NEW refusal is not.
            const invBefore = rig.input.lastInvalidClickReason;
            rig.fireWx(9, 0, 6.7);
            const intent2 = rig.engine.intentSystem.getIntent(rig.player.id);
            check('next valid click immediately replaces after refusal',
                intent2?.type === 'moveTo'
                && Math.hypot(intent2.position.x - 9, intent2.position.z - 6.7) < 0.15
                && rig.input._route?.legs.length === 1
                && rig.input.lastInvalidClickReason === invBefore,
                `intent=${JSON.stringify(intent2?.position)} res=${JSON.stringify(rig.input.lastResolvedDestination)} invalid=${rig.input.lastInvalidClickReason}`);
        } finally { rig.stubs.restore(); }
    }
    // -- mid-detour refusal preserves the multi-leg route --
    // Walk an envelope detour, then fire a genuinely collapsing click
    // mid-detour. The refused request must lose while the live head, the
    // remaining legs, and the click sequence stand — and the detour must
    // then complete at the original final.
    // RE-RECORDED under "click freely" (2026-11-04): the proving-ground
    // scenario (detour round obstacle-open, pillar-margin graze) no longer
    // offers a collapsing click — wedge route frames now take the short
    // way up the ramp, and near-face / raised-top resolution accept the
    // grazes. Same law, scenario rebuilt so the refusal is certain: the
    // detour hugs a gate 0.81 m from the north wall, and the refused click
    // is a ray to the floor beyond that wall (outside the room, no
    // near-face point, march head 0.05 m away).
    {
        resetEntityIds();
        const { world, player } = buildWorld({
            formatVersion: 2,
            space: { footprint: [[-8, -6], [8, -6], [8, 6], [-8, 6]], height: 6, wallThickness: 0.4, floorSurface: 'floor-stone', wallSurface: 'wall-plaster' },
            playerSpawn: { position: { x: -4, y: 0.85, z: 5.2 }, yaw: 0, scale: 1 },
            solids: [{ id: 'gate', kind: 'box', transform: { position: { x: 0, y: 1, z: 3.99 }, yaw: 0, scale: 1 }, size: { x: 4, y: 2, z: 2 }, surfaceId: 'wall-plaster' }],
            entities: [],
        });
        const engine = new Engine(world);
        registerGameInteractions(engine.interactionSystem);
        const input = new inputMod.InputSystem({
            getPlayer: () => player, world,
            intentSystem: engine.intentSystem, interactionSystem: engine.interactionSystem,
            observation: () => {}, camera: null, canvas: null,
            getCameraTarget: () => player.transform.position,
        });
        input.movement = engine.movementSystem;
        input.observer = engine.movementSystem.observer;
        const rig = { player, engine, input };
        const down = (x, z) => input._resolveClick({ origin: { x, y: 10, z }, direction: { x: 0, y: -1, z: 0 } },
            0, 0, { left: 0, top: 0, width: 960, height: 600 });
        down(4, 5.2);
        check('detour click builds a multi-leg route',
            (input._route?.legs.length ?? 0) >= 2,
            `legs=${JSON.stringify(input._route?.legs)}`);
        let fired = null, stopLive = 0;
        for (let t = 0; t < 600 && !fired; t++) {
            const q = player.transform.position;
            const legs = input._route?.legs ?? [];
            const live = targetXZ(rig);
            if (live && legs.length >= 2 && Math.abs(q.x) < 1.5) {
                const tb = JSON.stringify(live), lb = JSON.stringify(legs), sb = input._clickSeq;
                down(q.x, 6.4);
                fired = {
                    tick: t,
                    invalid: input.lastInvalidClickReason,
                    tgtSame: JSON.stringify(targetXZ(rig)) === tb,
                    legsSame: JSON.stringify(input._route?.legs) === lb,
                    seqSame: input._clickSeq === sb,
                };
                break;
            }
            input.update();
            engine.update(1 / 60);
        }
        check('mid-detour refusal keeps head, legs, and sequence',
            fired && fired.invalid === 'collapsed' && fired.tgtSame && fired.legsSame && fired.seqSame,
            JSON.stringify(fired));
        for (let t = 0; t < 600 && targetXZ(rig); t++) {
            const p0 = { ...player.transform.position };
            input.update();
            engine.update(1 / 60);
            const q2 = player.transform.position;
            if (targetXZ(rig) && Math.hypot(q2.x - p0.x, q2.z - p0.z) < 1e-9) stopLive++;
        }
        const qf = player.transform.position;
        check('detour completes after refusal, never stopped-live',
            !targetXZ(rig) && Math.hypot(qf.x - 4, qf.z - 5.2) < 0.15 && stopLive === 0,
            `fin=(${qf.x.toFixed(2)},${qf.z.toFixed(2)}) stop=${stopLive}`);
    }
    // -- repeated lateral clicks while moving never corrupt state --
    // Fixed-tick lateral fires across the corridor walk: the first meets
    // live motion (divert or refusal), later ones meet the divert-arrived
    // idle actor (refusal). Each fire either commands (route replaced,
    // newest wins) or refuses-collapsed (target and legs preserved —
    // including the both-null idle case). Synchronous signals only: the
    // movement target promotes on the next step, and the invalid reason
    // persists across clicks, so refusal is detected by resolution
    // null-ness PLUS a fresh invalid-click count, never by the reason
    // string or the not-yet-promoted target.
    {
        const rig = bootCorridor();
        try {
            rig.fireWx(10.5, 0, 6.5);
            const fires = [];
            let stopLive = 0, pen = false;
            const fireTicks = new Set([12, 24, 36, 48, 60, 72, 84]);
            for (let t = 0; t < 200; t++) {
                const q = rig.player.transform.position;
                if (fireTicks.has(t)) {
                    const liveBefore = targetXZ(rig) !== null;
                    const tgtBefore = JSON.stringify(targetXZ(rig));
                    const legsBefore = JSON.stringify(rig.input._route?.legs ?? null);
                    const seqBefore = rig.input._clickSeq;
                    const countBefore = rig.input.invalidClickCount;
                    const fired = rig.fireWx(q.x, 0, 5.9);
                    const hit = rig.input.lastWorldHit != null;
                    const res = rig.input.lastResolvedDestination;
                    const refusedNow = fired && hit && res === null
                        && rig.input.invalidClickCount === countBefore + 1;
                    const commandedNow = fired && hit && res !== null;
                    // Preserved = the live movement target survives; the leg
                    // record survives with it. An idle refusal (no live
                    // target) legitimately drops a stale post-arrival route.
                    const entry = {
                        wasRefused: refusedNow,
                        wasCommanded: commandedNow,
                        invalid: rig.input.lastInvalidClickReason,
                        kept: JSON.stringify(targetXZ(rig)) === tgtBefore
                            && (!liveBefore
                                || JSON.stringify(rig.input._route?.legs ?? null) === legsBefore),
                        replaced: rig.input._clickSeq === seqBefore + 1
                            && (rig.input._route?.legs.length ?? 0) >= 1,
                    };
                    if (refusedNow || commandedNow) fires.push(entry);
                    else fires.push({ ...entry, unclassified: true });
                }
                const p0 = { ...rig.player.transform.position };
                rig.input.update();
                rig.engine.update(1 / 60);
                const q2 = rig.player.transform.position;
                if (targetXZ(rig) && Math.hypot(q2.x - p0.x, q2.z - p0.z) < 1e-9) stopLive++;
                if (Math.hypot(q2.x - p0.x, q2.z - p0.z) >= 1e-9
                    && !rig.world.isPoseFree(rig.player, { x: q2.x, y: q2.y, z: q2.z }, 0.35, 0)) pen = true;
            }
            const refused = fires.filter((f) => f.wasRefused);
            const diverted = fires.filter((f) => f.wasCommanded);
            check('repeated lateral clicks: refused-kept or diverted-newest, never corrupt',
                fires.length === 7 && diverted.length >= 1 && refused.length >= 1
                && !fires.some((f) => f.unclassified)
                && refused.every((f) => f.kept === true && f.invalid === 'collapsed')
                && diverted.every((f) => f.replaced === true)
                && stopLive === 0 && pen === false,
                JSON.stringify(fires.map((f) => `${f.wasRefused ? 'REF' : 'div'}:${f.invalid}:kept=${f.kept}:repl=${f.replaced}`)));
            for (let t = 0; t < 200 && targetXZ(rig); t++) {
                const p0 = { ...rig.player.transform.position };
                rig.input.update();
                rig.engine.update(1 / 60);
                const q2 = rig.player.transform.position;
                if (targetXZ(rig) && Math.hypot(q2.x - p0.x, q2.z - p0.z) < 1e-9) stopLive++;
            }
            check('post-click journey arrives legally with a live-or-arrived end',
                !targetXZ(rig) && pen === false && stopLive === 0);
        } finally { rig.stubs.restore(); }
    }
    // -- idle refusal stays idle; stop gesture still stops --
    {
        const rig = bootCorridor();
        try {
            rig.player.transform.position = { x: 7.1, y: 2.85, z: -4.7 };
            rig.fireWx(7.5, 2, -4.7);
            const q0 = { ...rig.player.transform.position };
            for (let t = 0; t < 60; t++) {
                rig.input.update();
                rig.engine.update(1 / 60);
            }
            const q = rig.player.transform.position;
            check('idle plus refused click stays idle at the same pose',
                rig.input.lastInvalidClickReason === 'collapsed' && !targetXZ(rig)
                && Math.hypot(q.x - q0.x, q.z - q0.z) < 1e-9);
            rig.fireWx(7.02, 2, -4.5);
            check('stop gesture after refusal still commands',
                rig.engine.intentSystem.getIntent(rig.player.id)?.type === 'moveTo');
        } finally { rig.stubs.restore(); }
    }
    // -- restart clears transient intent --
    {
        const rig = bootCorridor();
        let liveBefore = false;
        try {
            rig.fireWx(10.5, 0, 6.5);
            for (let t = 0; t < 10; t++) {
                rig.input.update();
                rig.engine.update(1 / 60);
            }
            liveBefore = !!targetXZ(rig);
        } finally { rig.stubs.restore(); }
        const rig2 = bootCorridor();
        try {
            check('restart rebuilds input with no route, target, or intent',
                liveBefore === true && rig2.input._route === null
                && rig2.engine.intentSystem.getIntent(rig2.player.id) == null);
        } finally { rig2.stubs.restore(); }
    }
    // -- synthetic-capture replay determinism (real-capture files replay
    // identically when provided; stand-ins prove the machinery) --
    {
        const doc = JSON.parse(readFileSync(new URL('./captures/synth-organic-block-cw.json', import.meta.url), 'utf8'));
        const replayFinal = () => {
            resetEntityIds();
            const { world, player } = buildWorld(pgDoc);
            const engine = new Engine(world);
            registerGameInteractions(engine.interactionSystem);
            player.transform.position = { ...doc.header.actorStart };
            const input = new inputMod.InputSystem({
                getPlayer: () => player, world,
                intentSystem: engine.intentSystem, interactionSystem: engine.interactionSystem,
                observation: () => {}, camera: null, canvas: null,
                getCameraTarget: () => player.transform.position,
            });
            input.movement = engine.movementSystem;
            input.observer = engine.movementSystem.observer;
            const byTick = new Map(doc.clicks.map((c) => [c.tick, c]));
            const end = Math.max(...doc.clicks.map((c) => c.tick)) + 300;
            for (let t = 0; t <= end; t++) {
                const c = byTick.get(t);
                if (c) {
                    input._resolveClick(
                        { origin: { ...c.ray.origin }, direction: { ...c.ray.direction } },
                        c.pointer.x, c.pointer.y,
                        { left: 0, top: 0, width: c.rect.width ?? 960, height: c.rect.height ?? 600 });
                }
                input.update();
                engine.update(1 / 60);
            }
            const q = player.transform.position;
            return [q.x, q.z];
        };
        const f1 = replayFinal(), f2 = replayFinal();
        check('capture replay is deterministic across runs',
            Math.abs(f1[0] - f2[0]) < 1e-9 && Math.abs(f1[1] - f2[1]) < 1e-9,
            `(${f1[0].toFixed(3)},${f1[1].toFixed(3)})`);
    }
    // -- §51 collapse-boundary visualisation V0 (diagnostic-only) --
    // collapseBoundaryDiag recomputes the accept/collapsed boundary from
    // production march/detour law (read-only); KeyV reaches onCommand
    // through the game composition's commandKeys. Neither moves the
    // actor: verdicts must equal the live click path on the recorded
    // human rays (seq 51/52/53), and computing the diagnostic must not
    // perturb replay by a single ulp.
    {
        const cap54 = JSON.parse(readFileSync(new URL('./captures/ethereal-capture-room-proving-ground-54.json', import.meta.url), 'utf8'));
        const bySeq = new Map(cap54.clicks.map((c) => [c.seq, c]));
        const diagFor = (seq, arrivalR = 0.1) => {
            resetEntityIds();
            const { world, player } = buildWorld(pgDoc);
            const rec = bySeq.get(seq);
            player.transform.position = { x: rec.actor.x, y: rec.actor.y, z: rec.actor.z };
            return inputMod.collapseBoundaryDiag(world, player, rec.requested, { actorRadius: 0.35, arrivalR });
        };
        const d51 = diagFor(51), d52 = diagFor(52), d53 = diagFor(53);
        check('diag seq51 collapses at footing like production',
            d51.verdict === 'collapsed' && d51.marchHead !== null && d51.headDist <= 0.1
            && bySeq.get(51).accepted === false && bySeq.get(51).reason === 'collapsed',
            `verdict=${d51.verdict} head=${d51.headDist}`);
        check('diag seq52 accepts ~1mm past arrival like production',
            d52.verdict === 'accept' && d52.headDist > 0.1 && d52.headDist < 0.11
            && bySeq.get(52).accepted === true,
            `head=${d52.headDist}`);
        check('diag seq53 clears to a far approach like production',
            d53.verdict === 'accept' && d53.headDist > 3 && bySeq.get(53).accepted === true,
            `head=${d53.headDist}`);
        // The arrival radius is the live law value, not a baked constant:
        // seq52's 0.101m head collapses under an 0.11m radius.
        check('diag arrival radius flows from the live value',
            diagFor(52, 0.11).verdict === 'collapsed' && diagFor(52, 0.09).verdict === 'accept',
            `head=${d52.headDist}`);
        // Verdict equality vs the live click path on the same human rays.
        const liveVerdict = (seq) => {
            resetEntityIds();
            const { world, player } = buildWorld(pgDoc);
            const engine = new Engine(world);
            registerGameInteractions(engine.interactionSystem);
            const rec = bySeq.get(seq);
            player.transform.position = { x: rec.actor.x, y: rec.actor.y, z: rec.actor.z };
            const input = new inputMod.InputSystem({
                getPlayer: () => player, world,
                intentSystem: engine.intentSystem, interactionSystem: engine.interactionSystem,
                observation: () => {}, camera: null, canvas: null,
                getCameraTarget: () => player.transform.position,
            });
            input.movement = engine.movementSystem;
            input.observer = engine.movementSystem.observer;
            input._resolveClick(
                { origin: { ...rec.ray.origin }, direction: { ...rec.ray.direction } },
                rec.pointer.x, rec.pointer.y,
                { left: 0, top: 0, width: rec.rect.width ?? 960, height: rec.rect.height ?? 600 });
            return {
                accepted: input.lastResolvedDestination !== null,
                reason: input.lastInvalidClickReason,
            };
        };
        const lv = [51, 52, 53].map(liveVerdict);
        check('diag verdicts equal live click-path outcomes on seq 51/52/53',
            lv[0].accepted === false && lv[0].reason === 'collapsed'
            && lv[1].accepted === true && lv[2].accepted === true,
            JSON.stringify(lv));
        // Zero movement effect: replay seq 51-54 with the diagnostic
        // recomputed every tick (as the overlay does) vs without — the
        // trajectories and per-click outcomes must be bit-identical.
        const replaySubset = (withDiag) => {
            resetEntityIds();
            const { world, player } = buildWorld(pgDoc);
            const engine = new Engine(world);
            registerGameInteractions(engine.interactionSystem);
            const rec0 = bySeq.get(51);
            player.transform.position = { x: rec0.actor.x, y: rec0.actor.y, z: rec0.actor.z };
            const input = new inputMod.InputSystem({
                getPlayer: () => player, world,
                intentSystem: engine.intentSystem, interactionSystem: engine.interactionSystem,
                observation: () => {}, camera: null, canvas: null,
                getCameraTarget: () => player.transform.position,
            });
            input.movement = engine.movementSystem;
            input.observer = engine.movementSystem.observer;
            const out = [];
            const t0 = bySeq.get(51).tick, t1 = bySeq.get(54).tick + 60;
            for (let t = t0; t <= t1; t++) {
                const rec = cap54.clicks.find((c) => c.tick === t);
                if (rec) {
                    input._resolveClick(
                        { origin: { ...rec.ray.origin }, direction: { ...rec.ray.direction } },
                        rec.pointer.x, rec.pointer.y,
                        { left: 0, top: 0, width: rec.rect.width ?? 960, height: rec.rect.height ?? 600 });
                    out.push(`${rec.seq}:${input.lastResolvedDestination !== null ? 'ok' : input.lastInvalidClickReason}`);
                }
                if (withDiag && input.lastRequestedDestination) {
                    inputMod.collapseBoundaryDiag(world, player, input.lastRequestedDestination, { actorRadius: 0.35, arrivalR: 0.1 });
                }
                input.update();
                engine.update(1 / 60);
                if (withDiag && input.lastRequestedDestination) {
                    inputMod.collapseBoundaryDiag(world, player, input.lastRequestedDestination, { actorRadius: 0.35, arrivalR: 0.1 });
                }
            }
            const q = player.transform.position;
            return `${out.join(',')}|${q.x},${q.z}`;
        };
        check('collapse diagnostic has zero movement effect on replay',
            replaySubset(false) === replaySubset(true),
            replaySubset(false).slice(-40));
        // V diagnostic wiring: KeyV queues through commandKeys exactly
        // once and never becomes held steering state.
        const gotV = [];
        const inpV = new inputMod.InputSystem({
            getPlayer: () => null, world: null, intentSystem: null, interactionSystem: null,
            observation: () => {}, commandKeys: ['KeyR', 'KeyP', 'KeyL', 'KeyV'],
            onCommand: (c) => gotV.push(c),
        });
        inpV._onKeyDown({ code: 'KeyV', preventDefault: () => {} });
        inpV.update();
        check('KeyV reaches onCommand once via commandKeys, never held',
            gotV.length === 1 && gotV[0] === 'KeyV' && !inpV._held.has('KeyV'),
            JSON.stringify(gotV));
        // Default composition path unchanged: existing rigs (no
        // commandKeys override) never queue KeyV.
        const gotV2 = [];
        const inpV2 = new inputMod.InputSystem({
            getPlayer: () => null, world: null, intentSystem: null, interactionSystem: null,
            observation: () => {}, onCommand: (c) => gotV2.push(c),
        });
        inpV2._onKeyDown({ code: 'KeyV', preventDefault: () => {} });
        inpV2.update();
        check('default commandKeys leave KeyV unqueued (existing rigs unchanged)',
            gotV2.length === 0, JSON.stringify(gotV2));
    }
    // -- §52 Boundary Intent Stability V1 (input-space, lab-gated) --
    // interpretBoundaryStability holds the anchored request while a raw
    // march head sits microscopically across the collapse boundary;
    // movement law, arrival radius, and geometry evaluate unchanged.
    // Forensic finding pinned here: from the LIVE (unmoved) pose the
    // frozen seq53 head is 0.1034m — the same graze as seq52 (0.1010m),
    // not the far transition (which needed frozen-52's motion). Under
    // hold, 51/52/53 all collapse with zero invisible flips; release is
    // by band exit, detour, far jump, or stop gesture — never by tuning.
    {
        const cap54b = JSON.parse(readFileSync(new URL('./captures/ethereal-capture-room-proving-ground-54.json', import.meta.url), 'utf8'));
        const seqOf = new Map(cap54b.clicks.map((c) => [c.seq, c]));
        const bootStab = (mode, actor) => {
            resetEntityIds();
            const { world, player } = buildWorld(pgDoc);
            const engine = new Engine(world);
            registerGameInteractions(engine.interactionSystem);
            player.transform.position = { x: actor.x, y: actor.y, z: actor.z };
            const input = new inputMod.InputSystem({
                getPlayer: () => player, world,
                intentSystem: engine.intentSystem, interactionSystem: engine.interactionSystem,
                observation: () => {}, camera: null, canvas: null,
                getCameraTarget: () => player.transform.position,
            });
            input.movement = engine.movementSystem;
            input.observer = engine.movementSystem.observer;
            input.stabilityMode = mode;
            return { world, player, engine, input };
        };
        const fireRec = (rig, seq) => {
            const rec = seqOf.get(seq);
            rig.input._resolveClick(
                { origin: { ...rec.ray.origin }, direction: { ...rec.ray.direction } },
                rec.pointer.x, rec.pointer.y,
                { left: 0, top: 0, width: rec.rect.width ?? 960, height: rec.rect.height ?? 600 });
            const st = rig.input.lastStability();
            const out = {
                accepted: rig.input.lastResolvedDestination !== null,
                reason: rig.input.lastInvalidClickReason,
                held: st?.held ?? null,
                presented: st ? { ...st.presented } : null,
            };
            rig.input.update();
            rig.engine.update(1 / 60);
            return out;
        };
        // Frozen probe contrast (the report's core evidence): seq53's
        // head from the frozen-52-moved pose clears to 3.43m, but from
        // the live unmoved pose it grazes at 0.1034m — 2.4mm past seq52.
        const headFrom = (actor, seq) => {
            resetEntityIds();
            const { world, player } = buildWorld(pgDoc);
            player.transform.position = { x: actor.x, y: actor.y, z: actor.z };
            const m = world.resolveFurthestReachable(player, seqOf.get(seq).requested, { actorRadius: 0.35 });
            return Math.hypot(m.x - actor.x, m.z - actor.z);
        };
        const h53moved = headFrom(seqOf.get(53).actor, 53);
        const h53live = headFrom(seqOf.get(51).actor, 53);
        check('frozen-53 transition needed frozen-52 motion (3.43m vs 0.1034m graze)',
            h53moved > 3 && h53live > 0.1 && h53live < 0.11,
            `moved=${h53moved.toFixed(3)} live=${h53live.toFixed(4)}`);
        // Armed probe: 51 collapses, 52 holds (no 1mm flip), 53 holds
        // too (same graze from the live pose — stable, no flip).
        const armed = bootStab('hold', seqOf.get(51).actor);
        const a51 = fireRec(armed, 51), a52 = fireRec(armed, 52), a53 = fireRec(armed, 53);
        check('armed seq51 collapses, anchors (held=false, first of run)',
            a51.accepted === false && a51.reason === 'collapsed' && a51.held === false,
            JSON.stringify(a51));
        check('armed seq52 holds: collapse, no invisible 1mm flip',
            a52.accepted === false && a52.reason === 'collapsed' && a52.held === true
            && Math.hypot(a52.presented.x - seqOf.get(51).requested.x, a52.presented.z - seqOf.get(51).requested.z) < 1e-9,
            JSON.stringify(a52));
        check('armed seq53 holds too: same graze from live pose, stable',
            a53.accepted === false && a53.reason === 'collapsed' && a53.held === true,
            JSON.stringify(a53));
        // Release: seq54's pointer drifted 0.68m from the anchor
        // (beyond locality) so it presents raw and accepts — the hold
        // releases on materially intentional moves, never traps.
        const rel = fireRec(armed, 54);
        check('seq54 releases on locality: raw presented, accepted',
            rel.accepted === true && armed.input.lastStability()?.held === false
            && Math.hypot(armed.input.lastStability().presented.x - seqOf.get(54).requested.x,
                armed.input.lastStability().presented.z - seqOf.get(54).requested.z) < 1e-9,
            JSON.stringify(rel));
        const farRig = bootStab('hold', seqOf.get(51).actor);
        fireRec(farRig, 51);
        farRig.input._resolveClick(
            { origin: { x: -9, y: 5, z: 6 }, direction: { x: 0, y: -0.5, z: -0.5 } },
            100, 100, { left: 0, top: 0, width: 960, height: 600 });
        const farStab = farRig.input.lastStability();
        check('far jump releases to raw (no trap on anchor)',
            farStab && farStab.held === false
            && Math.hypot(farStab.presented.x - farStab.raw.x, farStab.presented.z - farStab.raw.z) < 1e-9,
            JSON.stringify(farStab));
        // Arrival radius stays authoritative: under a 0.05m override the
        // seq52 head (0.101m) sits outside (0.05, 0.075] → raw accept.
        const over = bootStab('hold', seqOf.get(51).actor);
        over.input.arrivalRadiusOverride = 0.05;
        fireRec(over, 51);
        // RE-RECORDED (2026-11-04): under the 0.05 override seq51 accepts
        // and fireRec's one tick moves the actor; the old world-axis snap
        // happened to leave seq52's head outside the band from there, the
        // frame-free step does not. Restore the recorded (unmoved) pose so
        // seq52 meets the 0.101 m head this check is about.
        { const a51 = seqOf.get(51).actor; over.player.transform.position = { x: a51.x, y: a51.y, z: a51.z }; }
        const o52 = fireRec(over, 52);
        check('arrival radius authoritative: 0.05 override releases seq52 to accept',
            o52.accepted === true && o52.held === false,
            JSON.stringify(o52));
        // No accumulation, no ratchet, no invention: 20 alternating
        // jitters keep one anchor, present only raw-or-anchor.
        const jit = bootStab('hold', seqOf.get(51).actor);
        const j51 = fireRec(jit, 51);
        const anchor0 = JSON.stringify(jit.input._stabPrev);
        let invented = 0, verdicts = new Set();
        for (let i = 0; i < 20; i++) {
            const o = fireRec(jit, i % 2 === 0 ? 52 : 51);
            verdicts.add(o.accepted ? 'accepted' : o.reason);
            const st = jit.input.lastStability();
            const isRaw = Math.hypot(st.presented.x - st.raw.x, st.presented.z - st.raw.z) < 1e-9;
            const isAnchor = Math.hypot(st.presented.x - seqOf.get(51).requested.x, st.presented.z - seqOf.get(51).requested.z) < 1e-9;
            if (!isRaw && !isAnchor) invented++;
        }
        check('20 jitters: single anchor, no invention, all collapsed',
            JSON.stringify(jit.input._stabPrev) === anchor0 && invented === 0
            && verdicts.size === 1 && verdicts.has('collapsed'),
            `anchorStable=${JSON.stringify(jit.input._stabPrev) === anchor0} invented=${invented}`);
        // Unit edges of the pure decision (no engine needed).
        const U = inputMod.interpretBoundaryStability;
        const base = {
            prev: { request: { x: 0, z: 0 }, verdict: 'collapsed' },
            raw: { x: 0.3, z: 0 }, detour: null, actorPos: { x: 0, z: 0 }, arrivalR: 0.1,
        };
        const uHold = U({ ...base, direct: { x: 0.11, z: 0 } });
        const uFar = U({ ...base, direct: { x: 0.2, z: 0 } });
        const uIn = U({ ...base, direct: { x: 0.09, z: 0 } });
        const uDet = U({ ...base, direct: { x: 0.11, z: 0 }, detour: [{ x: 1, z: 1 }] });
        const uLoc = U({ ...base, direct: { x: 0.11, z: 0 }, raw: { x: 50, z: 0 } });
        const uNoPrev = U({ ...base, prev: null, direct: { x: 0.11, z: 0 } });
        const uStop = U({ ...base, direct: { x: 0.11, z: 0 }, raw: { x: 0.05, z: 0 } });
        const uAcc = U({
            prev: { request: { x: 0, z: 0 }, verdict: 'accepted' },
            raw: { x: 0.3, z: 0 }, direct: { x: 0.09, z: 0 }, detour: null,
            actorPos: { x: 0, z: 0 }, arrivalR: 0.1,
        });
        check('unit: band/detour/locality/first-click/stop/accept edges',
            uHold.hold === true && uFar.hold === false && uIn.hold === false
            && uDet.hold === false && uLoc.hold === false && uNoPrev.hold === false
            && uStop.hold === false && uAcc.hold === true,
            `hold=${uHold.hold} far=${uFar.hold} in=${uIn.hold} acc=${uAcc.hold}`);
        // Open-space parity: armed vs disarmed replay of the full human
        // 256-capture is bit-identical (heads never enter the band).
        const replay256 = (mode) => {
            const cap = JSON.parse(readFileSync(new URL('./captures/ethereal-capture-room-proving-ground-256.json', import.meta.url), 'utf8'));
            resetEntityIds();
            const { world, player } = buildWorld(pgDoc);
            const engine = new Engine(world);
            registerGameInteractions(engine.interactionSystem);
            const first = cap.clicks[0];
            player.transform.position = { x: first.actor.x, y: first.actor.y, z: first.actor.z };
            const input = new inputMod.InputSystem({
                getPlayer: () => player, world,
                intentSystem: engine.intentSystem, interactionSystem: engine.interactionSystem,
                observation: () => {}, camera: null, canvas: null,
                getCameraTarget: () => player.transform.position,
            });
            input.movement = engine.movementSystem;
            input.observer = engine.movementSystem.observer;
            input.stabilityMode = mode;
            const out = [], held = [], rows = [];
            for (const c of cap.clicks) {
                input._resolveClick(
                    { origin: { ...c.ray.origin }, direction: { ...c.ray.direction } },
                    c.pointer.x, c.pointer.y,
                    { left: 0, top: 0, width: c.rect.width ?? 960, height: c.rect.height ?? 600 });
                if (input.lastStability()?.held) held.push(c.seq);
                const q = player.transform.position;
                const verdict = input.lastResolvedDestination !== null ? 'ok' : input.lastInvalidClickReason;
                const wh = input.lastWorldHit;
                rows.push({
                    seq: c.seq, verdict, held: !!input.lastStability()?.held,
                    clear: wh ? isClearTarget(world, player, wh.position.x, wh.position.z) : false,
                });
                out.push(`${c.seq}:${verdict}@${q.x},${q.z}`);
                input.update();
                engine.update(1 / 60);
            }
            return { out, held, rows };
        };
        const rOff = replay256(null), rOn = replay256('hold');
        // RE-RECORDED under "click freely" (2026-11-04): was "armed
        // 256-replay identical to disarmed" (heads never entered the band).
        // With the fixed click path the rapid replay reaches a collapsed
        // boundary at seq 683 and hold engages for 684-690. Pinned: hold
        // changes nothing before its first held click; it holds only
        // targets that are not clear (a hold can never cause a dead click);
        // and the verdict divergence is the held seq 684 plus seq 691, the
        // first unheld click, met from the pose the hold kept (the actor
        // stayed put instead of taking seq 684's step). Every diverging
        // verdict is on a non-clear target.
        const firstHeld = rOn.held.length ? rOn.out.findIndex((r) => r.startsWith(`${rOn.held[0]}:`)) : rOn.out.length;
        const divergedAt = rOn.rows.map((r, k) => k).filter((k) => rOn.rows[k].verdict !== rOff.rows[k].verdict);
        const diverged = divergedAt.map((k) => rOn.rows[k]);
        // Final review (finding 1): seq 631 (a slalom-post top) now walks
        // to the post's near side, so the rollout meets the boundary three
        // clicks later: hold engages for 687-691, divergence at 687 + 692.
        check('open-space parity: armed 256-replay identical to disarmed until hold engages (687-691)',
            rOn.held.join(',') === '687,688,689,690,691'
            && rOff.out.slice(0, firstHeld).join(',') === rOn.out.slice(0, firstHeld).join(','),
            `held=${rOn.held.join(',')} firstHeld=${firstHeld}`);
        check('stability hold only ever holds non-clear targets',
            rOn.rows.filter((r) => r.held).every((r) => r.clear === false),
            rOn.rows.filter((r) => r.held && r.clear).map((r) => r.seq).join(','));
        check('hold divergence: verdicts differ only at held seq 687 and seq 692 (met from the held pose), all non-clear',
            diverged.map((r) => r.seq).join(',') === '687,692'
            && divergedAt.every((k) => !rOn.rows[k].clear && !rOff.rows[k].clear),
            diverged.map((r) => `${r.seq}:${r.verdict}${r.held ? 'H' : ''}`).join(','));
        // Fresh rigs start anchorless (no cross-session trap).
        const fresh = bootStab('hold', seqOf.get(51).actor);
        check('fresh input carries no stability anchor',
            fresh.input._stabPrev === null && fresh.input.lastStability() === null);
    }
}

// ---- 53. contextual projection V1: the shipped default under the gate ----
// Production arms Contextual Projection V1 ('local', game/main.js) while
// the engine default stays null, so §1–§52 exercise the BASELINE click
// path. These pins cover the SHIPPED path: the default spelling, the
// composition-root wiring (source pin — main.js is browser-only, as in
// §22/§25), engine neutrality, and one tick-faithful replay of the real
// 256-click human capture under 'local': recorded rays injected at their
// recorded ticks through the production click path. Values frozen at
// 6734196 (docs/contextual-projection-v1.md). A red pin here is a signal
// to review deliberately, like the §46 tripwire — never a reason to
// adapt the engine until it passes.
{
    const inputMod = await import('../../src/space/geometry/input.js');
    const { resolveProjectMode } = await import('../../src/space/geometry/projection.js');
    check('projection mode: absent/empty/unknown/local -> local, face compares, off disables',
        resolveProjectMode(null) === 'local' && resolveProjectMode('') === 'local'
        && resolveProjectMode('local') === 'local' && resolveProjectMode('banana') === 'local'
        && resolveProjectMode('face') === 'face' && resolveProjectMode('off') === null);
    const mainSrc = readFileSync(join(ROOT, 'validation', 'geometry', 'fixtures', 'main.js'), 'utf8');
    check('composition root defaults projection to local',
        /\nlet projectMode = 'local';/.test(mainSrc));
    check('composition root resolves ?project through resolveProjectMode',
        /projectMode = resolveProjectMode\(params\.get\('project'\)\);/.test(mainSrc));
    check('composition root arms every session input with projectMode',
        /input\.projectMode = projectMode;/.test(mainSrc));
    check('projection markers draw only on an explicit ?project flag',
        /projectMarkers = params\.get\('project'\) === 'face' \|\| params\.get\('project'\) === 'local';/.test(mainSrc));

    const cap = JSON.parse(readFileSync(join(ROOT, 'validation', 'geometry', 'captures', 'ethereal-capture-room-proving-ground-256.json'), 'utf8'));
    const pgDoc = JSON.parse(readFileSync(join(ROOT, 'src', 'space', 'geometry', 'rooms', 'room-proving-ground.json'), 'utf8'));
    resetEntityIds();
    const { world, player } = buildWorld(pgDoc);
    const engine = new Engine(world);
    registerGameInteractions(engine.interactionSystem);
    const first = cap.clicks[0];
    player.transform.position = { x: first.actor.x, y: first.actor.y, z: first.actor.z };
    player.transform.yaw = first.actor.yaw;
    const input = new inputMod.InputSystem({
        getPlayer: () => player, world,
        intentSystem: engine.intentSystem, interactionSystem: engine.interactionSystem,
        observation: () => {}, camera: null, canvas: null,
        getCameraTarget: () => player.transform.position,
    });
    input.movement = engine.movementSystem;
    input.observer = engine.movementSystem.observer;
    check('engine default stays neutral: projection disarmed, no record',
        input.projectMode === null && input.lastProjection() === null);
    input.projectMode = 'local'; // exactly what the composition root arms

    const R = inputMod.CLICK_MARGIN, ARRIVAL = 0.1;
    const byTick = new Map();
    for (const c of cap.clicks) {
        if (!byTick.has(c.tick)) byTick.set(c.tick, []);
        byTick.get(c.tick).push(c);
    }
    const fired = [], lawless = [], rawBroken = [], preFire = [], verdictDiff = [];
    let firing = false, rec485 = null, poseBad = 0, maxStep = 0;
    let prev = { ...player.transform.position };
    const lastTick = cap.clicks[cap.clicks.length - 1].tick;
    for (let t = first.tick; t <= lastTick + 300; t++) {
        for (const c of byTick.get(t) ?? []) {
            const A = { ...player.transform.position };
            input._resolveClick(
                { origin: { ...c.ray.origin }, direction: { ...c.ray.direction } },
                c.pointer.x, c.pointer.y,
                { left: 0, top: 0, width: c.rect.width ?? 960, height: c.rect.height ?? 600 });
            const verdict = input.lastResolvedDestination !== null ? 'ok' : input.lastInvalidClickReason;
            const recorded = c.accepted ? 'ok' : c.reason;
            const st = input.lastProjection();
            if (st.fired) firing = true;
            // Before the first firing the rollout must BE the recorded
            // (baseline) session: same pose met, same verdict.
            if (!firing) {
                preFire.push({
                    seq: c.seq, verdict, recorded,
                    poseOk: Math.hypot(A.x - c.actor.x, A.y - c.actor.y, A.z - c.actor.z) <= 1e-9,
                });
            }
            if (verdict !== recorded) verdictDiff.push(`${c.seq}:${verdict}`);
            if (c.seq === 485) rec485 = { fired: st.fired, reason: st.reason, verdict };
            if (st.fired) {
                fired.push(c.seq);
                const P = st.projected;
                const lawful = st.route?.local === true && st.route.reason === 'single-same-boundary'
                    && world.isPoseFree(player, { x: P.x, y: A.y, z: P.z }, R, 0)
                    && Math.hypot(P.x - st.raw.x, P.z - st.raw.z) <= R + 1e-9
                    && Math.hypot(P.x - A.x, P.z - A.z) > ARRIVAL
                    && !!world.resolveFurthestReachable(player, P, { actorRadius: R })
                    && verdict === 'ok';
                if (!lawful) lawless.push(c.seq);
            } else if (st.projected.x !== st.raw.x || st.projected.z !== st.raw.z) {
                rawBroken.push(c.seq);
            }
        }
        input.update();
        engine.update(1 / 60);
        const q = player.transform.position;
        maxStep = Math.max(maxStep, Math.hypot(q.x - prev.x, q.z - prev.z));
        if (!world.isPoseFree(player, { x: q.x, y: q.y, z: q.z }, R, 0)) poseBad++;
        prev = { ...q };
    }
    // RE-RECORDED under "click freely" (2026-11-04): was "every
    // pre-firing click meets its recorded pose and verdict". The first
    // click (seq 439, actor stranded on the ramp edge, clear floor target)
    // was a refused-clear click and now walks down the ramp, so the
    // rollout leaves the recording at once. Pinned instead: the rollout
    // meets the recorded pose up to its first verdict delta, and every
    // pre-firing delta only turns a recorded refusal into an acceptance.
    const firstDelta = preFire.findIndex((r) => r.verdict !== r.recorded);
    const preDeltas = preFire.filter((r) => r.verdict !== r.recorded);
    check('tick-faithful replay: recorded pose up to the first delta; pre-firing deltas only accept recorded refusals',
        fired.length > 0 && firstDelta === 0 && preFire[0].poseOk
        && preDeltas.every((r) => r.verdict === 'ok' && r.recorded !== 'ok'),
        `firstDelta=${firstDelta} deltas=${preDeltas.map((r) => `${r.seq}:${r.recorded}->${r.verdict}`).join(',')}`);
    // RE-RECORDED (2026-11-04): fired '494,520' -> '485,494,520' (the
    // rollout meets seq 485 from a different pose; see the 485 pin).
    check('shipped local projection fires exactly at the three route-local continuations',
        fired.join(',') === '485,494,520', `fired ${fired.join(',')}`);
    check('every firing lawful: same boundary, legal pose, within actor radius, motion, re-marches, commands',
        lawless.length === 0, `lawless ${lawless.join(',')}`);
    check('every non-firing click keeps the raw request untouched',
        rawBroken.length === 0, `rewritten ${rawBroken.join(',')}`);
    // RE-RECORDED (2026-11-04): was "seq 485 stays collapsed
    // (route:added-detour)". The rollout now reaches seq 485 from a
    // different pose (the fixed seq 439-467 clicks walked off the ramp),
    // where the projection is route-local and lawful (see the lawful pin).
    check('seq 485 from the fixed rollout: route-local projection fires and is accepted',
        rec485?.fired === true && rec485.reason === 'projected-stable' && rec485.verdict === 'ok',
        JSON.stringify(rec485));
    check('movement law intact under projection: lawful pose every tick, no teleport',
        poseBad === 0 && maxStep <= 0.15, `illegal ticks ${poseBad}, max step ${maxStep}`);
    check('frozen: verdict deltas vs the recording',
        // RE-RECORDED (2026-11-04): was '590:ok,591:collapsed,604:collapsed,605:ok,624:collapsed'.
        // Fix round 1: + '688:ok' (an outside-room click, not clear).
        // Final review: - '688:ok', - '691:collapsed' (seq 631's post-top
        // click walks to the near side; both are outside-room clicks).
        verdictDiff.join(',') === '439:ok,440:ok,441:ok,442:ok,443:ok,448:ok,449:ok,450:ok,451:ok,452:ok,453:ok,454:ok,455:ok,456:ok,457:ok,458:ok,461:ok,462:ok,463:ok,464:ok,465:ok,466:ok,467:ok,485:ok,488:ok,531:ok,532:ok,555:ok,579:ok,580:ok,589:ok,613:ok,618:collapsed,620:ok,621:ok,623:ok,637:collapsed,639:ok,641:ok,642:ok,643:ok,644:ok,692:collapsed,693:collapsed,694:collapsed',
        verdictDiff.join(','));
    const qf = player.transform.position;
    check('frozen: final pose of the shipped 256 rollout',
        // RE-RECORDED (2026-11-04): was (-12.392658797283355, 0.85, 2.5549329970156127);
        // fix round 1 (seq 688 now accepted): (-12.37981172487236, 0.85, 0.7653735724651348);
        // final review (seq 631 walks to the post's near side): (-12.407003347914655, 0.85, 0.7772922611088826) -> below.
        Math.abs(qf.x - -12.407639694995444) <= 1e-9 && Math.abs(qf.y - 0.85) <= 1e-9
        && Math.abs(qf.z - 0.7791916839434074) <= 1e-9,
        `(${qf.x}, ${qf.y}, ${qf.z})`);
}

// ---- 54. capture provenance + collapse-diagnostic truthfulness ----
// Evidence integrity only — movement untouched. Version 2 captures carry
// the effective Contextual Projection mode (header.modes.project,
// required) and per-click `evaluated`; replay arms the recorded mode
// (replayProjectionMode). Version 1 (legacy) follows
// captureProjectionProvenance: no per-click projection record => 'off'
// (projection provably evaluated no click); records => a declaration is
// required, never assumed; other versions are refused. The collapse
// diagnostic evaluates the point the click path actually evaluated
// (lastRequestChain().evaluated), keeping requested + projected
// alongside. Live sessions drive real human rays (256 capture, seq
// 485–500) from rest at seq 485's recorded pose: local fires at 494,
// face at 485 and 494, off at neither — so every mode is distinguishable.
{
    const inputMod = await import('../../src/space/geometry/input.js');
    const cap256 = JSON.parse(readFileSync(join(ROOT, 'validation', 'geometry', 'captures', 'ethereal-capture-room-proving-ground-256.json'), 'utf8'));
    const cap54 = JSON.parse(readFileSync(join(ROOT, 'validation', 'geometry', 'captures', 'ethereal-capture-room-proving-ground-54.json'), 'utf8'));
    const pgDoc = JSON.parse(readFileSync(join(ROOT, 'src', 'space', 'geometry', 'rooms', 'room-proving-ground.json'), 'utf8'));
    const seqOf = (cap, seq) => cap.clicks.find((c) => c.seq === seq);
    const rig = (actor) => {
        resetEntityIds();
        const { world, player } = buildWorld(JSON.parse(JSON.stringify(pgDoc)));
        const engine = new Engine(world);
        registerGameInteractions(engine.interactionSystem);
        player.transform.position = { x: actor.x, y: actor.y, z: actor.z };
        const input = new inputMod.InputSystem({
            getPlayer: () => player, world,
            intentSystem: engine.intentSystem, interactionSystem: engine.interactionSystem,
            observation: () => {}, camera: null, canvas: null,
            getCameraTarget: () => player.transform.position,
        });
        input.movement = engine.movementSystem;
        input.observer = engine.movementSystem.observer;
        return { world, player, engine, input };
    };
    const fire = (input, c) => input._resolveClick(
        { origin: { ...c.ray.origin }, direction: { ...c.ray.direction } },
        c.pointer.x, c.pointer.y,
        { left: 0, top: 0, width: c.rect.width ?? 960, height: c.rect.height ?? 600 });
    // Per-click outcome, independent of seq numbering (a new capture
    // numbers its own clicks from 1).
    const row = (input) => ({
        ok: input.lastResolvedDestination !== null,
        reason: input.lastResolvedDestination !== null ? null : input.lastInvalidClickReason,
        evaluated: input.lastEvaluatedRequest, resolved: input.lastResolvedDestination,
        fired: !!input.lastProjection()?.fired,
    });
    const SETTLE = 200;
    const win = cap256.clicks.filter((c) => c.seq >= 485 && c.seq <= 500);
    const start = { ...win[0].actor };
    // Live session under `mode` (clicks at re-based ticks, so the
    // recorded tick of each click equals its loop index).
    const runLive = (mode, capture) => {
        const r = rig(start);
        r.input.projectMode = mode;
        if (capture) r.input.captureMode = 'movement';
        const byT = new Map(win.map((c) => [c.tick - win[0].tick + 1, c]));
        const end = win[win.length - 1].tick - win[0].tick + 1 + SETTLE;
        const rows = [], firedSeqs = [];
        for (let t = 0; t <= end; t++) {
            const c = byT.get(t);
            if (c) {
                fire(r.input, c);
                rows.push(row(r.input));
                if (r.input.lastProjection()?.fired) firedSeqs.push(c.seq);
            }
            r.input.update();
            r.engine.update(1 / 60);
        }
        return {
            rows: JSON.stringify(rows), fired: firedSeqs.join(','),
            final: { ...r.player.transform.position },
            capture: capture ? r.input.exportCapture({
                map: 'room-proving-ground',
                modes: { chain: null, intent: null, arrival: null, destination: null },
                actorStart: { ...start },
            }) : null,
        };
    };
    // Replay exactly as lab/replay-capture.mjs does: actorStart, recorded
    // rays at recorded ticks, projection armed from provenance.
    const replayCap = (capture, declared) => {
        const prov = inputMod.replayProjectionMode(capture, declared);
        const r = rig(capture.header.actorStart);
        r.input.projectMode = prov.mode;
        const byT = new Map(capture.clicks.map((c) => [c.tick, c]));
        const end = Math.max(...capture.clicks.map((c) => c.tick)) + SETTLE;
        const rows = [];
        for (let t = 0; t <= end; t++) {
            const c = byT.get(t);
            if (c) { fire(r.input, c); rows.push(row(r.input)); }
            r.input.update();
            r.engine.update(1 / 60);
        }
        return { rows: JSON.stringify(rows), final: { ...r.player.transform.position }, prov };
    };
    // A provenance refusal must surface as a FAIL, never abort the gate.
    const tryReplay = (capture, declared) => {
        try { return replayCap(capture, declared); } catch (err) { return { error: err.message }; }
    };
    const samePose = (a, b) => Math.abs(a.x - b.x) <= 1e-12 && Math.abs(a.y - b.y) <= 1e-12 && Math.abs(a.z - b.z) <= 1e-12;

    const live = {
        local: runLive('local', true), face: runLive('face', true), off: runLive(null, true),
    };
    // RE-RECORDED under "click freely" (2026-11-04): was "...; three
    // distinct finals". Near-face resolution is now the click default in
    // every mode, so off resolves seq 494 to the same face point local
    // projects, and seq 485's near-face point is accepted in all three:
    // the finals coincide. The modes stay distinguishable by their
    // projection records (fired lists unchanged).
    check('probe window discriminates modes by projection record: local fires 494, face 485+494, off none',
        live.local.fired === '494' && live.face.fired === '485,494' && live.off.fired === ''
        && samePose(live.local.final, live.face.final) && samePose(live.local.final, live.off.final),
        `local[${live.local.fired}] face[${live.face.fired}] off[${live.off.fired}]`);
    check('capture does not alter the local session it records',
        (() => { const plain = runLive('local', false); return plain.rows === live.local.rows && samePose(plain.final, live.local.final); })());
    for (const [name, lv] of Object.entries(live)) {
        const rp = tryReplay(lv.capture);
        check(`${name} capture records project=${name} and replays under ${name}, reproducing the live session`,
            !rp.error && lv.capture.version === 2 && lv.capture.header.modes.project === name
            && lv.capture.clicks.every((c) => Object.prototype.hasOwnProperty.call(c, 'evaluated'))
            && rp.prov.name === name && rp.prov.source === 'recorded'
            && rp.rows === lv.rows && samePose(rp.final, lv.final),
            `header=${lv.capture.header.modes.project} ${rp.error ?? `prov=${JSON.stringify(rp.prov)}`}`);
    }
    {
        // What replay did before provenance: the harness never armed
        // projection, so a local capture replayed on the baseline path.
        const rp = tryReplay(live.local.capture, 'off');
        // RE-RECORDED (2026-11-04): the final pose no longer diverges
        // (near-face default, see the probe-window pin); the replayed
        // records still do (no projection fires on the baseline path).
        check('baseline replay of a local capture diverges in its records (the pre-provenance defect); override is labelled',
            !rp.error && rp.prov.source === 'override' && rp.rows !== live.local.rows,
            rp.error ?? '');
    }
    {
        const r = rig(start);
        r.input.projectMode = 'local';
        const stampedCap = r.input.exportCapture({ modes: { project: 'face' } });
        const stamped = stampedCap.header.modes?.project;
        const plain = rig(start).input.exportCapture({}).header.modes?.project;
        check('export writes version 2 and stamps the effective mode; callers cannot misreport or omit it',
            stampedCap.version === 2 && stamped === 'local' && plain === 'off');
    }
    // Legacy rule.
    {
        const p256 = inputMod.captureProjectionProvenance(cap256);
        const p54 = inputMod.captureProjectionProvenance(cap54);
        const m256 = inputMod.replayProjectionMode(cap256);
        check('legacy v1 fixtures (no projection records) resolve legacy-disarmed -> off',
            cap256.version === 1 && cap54.version === 1
            && p256.recorded === 'off' && p256.source === 'legacy-disarmed'
            && p54.recorded === 'off' && p54.source === 'legacy-disarmed'
            && m256.mode === null && m256.source === 'legacy-disarmed');
        // The rule is faithful: from rest at seq 494 the legacy-resolved
        // mode reproduces the recorded human session (pose + verdict per
        // click), where 'local' would project seq 494.
        const lw = cap256.clicks.filter((c) => c.seq >= 494 && c.seq <= 505);
        const r = rig(lw[0].actor);
        r.input.projectMode = m256.mode;
        const byT = new Map(lw.map((c) => [c.tick, c]));
        // RE-RECORDED under "click freely" (2026-11-04): pose tolerance
        // was 1e-9. The step law changed (frame-free direct step, no
        // world-axis snap), so poses drift from the recording by up to
        // 4.6 cm over the window; every verdict still reproduces.
        const bad = [];
        let maxPoseErr = 0;
        for (let t = lw[0].tick; t <= lw[lw.length - 1].tick; t++) {
            const c = byT.get(t);
            if (c) {
                const p = r.player.transform.position;
                const poseErr = Math.hypot(p.x - c.actor.x, p.y - c.actor.y, p.z - c.actor.z);
                maxPoseErr = Math.max(maxPoseErr, poseErr);
                fire(r.input, c);
                const verdict = r.input.lastResolvedDestination !== null ? 'ok' : r.input.lastInvalidClickReason;
                if (poseErr > 0.05 || verdict !== (c.accepted ? 'ok' : c.reason)) bad.push(c.seq);
            }
            r.input.update();
            r.engine.update(1 / 60);
        }
        check('legacy-disarmed replay reproduces the recorded human session (seq 494–505): every verdict, poses within 5 cm',
            bad.length === 0 && lw.length === 12, `mismatch at ${bad.join(',')} maxPoseErr=${maxPoseErr}`);
        const attempt = (fn) => { try { return { value: fn() }; } catch (err) { return { error: err.message }; } };
        // A genuine v1 capture of an ARMED session: projection records,
        // no header mode, no `evaluated` (the live local capture reduced
        // to the v1 shape).
        const asV1 = (capture) => {
            const v1 = JSON.parse(JSON.stringify(capture));
            v1.version = 1;
            delete v1.header.modes.project;
            for (const c of v1.clicks) delete c.evaluated;
            return v1;
        };
        const legacyArmed = asV1(live.local.capture);
        const pu = attempt(() => inputMod.captureProjectionProvenance(legacyArmed));
        const undeclared = attempt(() => inputMod.replayProjectionMode(legacyArmed));
        const declared = tryReplay(legacyArmed, 'local');
        check('v1 capture with projection records: legacy-unknown, refused undeclared, replays when declared',
            !pu.error && pu.value.recorded === null && pu.value.source === 'legacy-unknown'
            && !!undeclared.error && !declared.error
            && declared.prov.source === 'declared' && declared.prov.mode === 'local'
            && declared.rows === live.local.rows && samePose(declared.final, live.local.final),
            pu.error ?? declared.error ?? '');
        // Version 1 is never read as 'local': a stray header `project` is
        // not part of the v1 contract, so evidence alone decides.
        const withStray = (capture) => ({
            ...capture, header: { ...capture.header, modes: { ...capture.header.modes, project: 'local' } },
        });
        const sa = attempt(() => inputMod.replayProjectionMode(withStray(legacyArmed)));
        const sq = attempt(() => inputMod.replayProjectionMode(withStray(cap256)));
        check('version 1 is never read as local (stray header project ignored; evidence decides)',
            !!sa.error && !sq.error && sq.value.mode === null && sq.value.source === 'legacy-disarmed');
        // The format boundary refuses rather than reinterprets.
        const v2missing = JSON.parse(JSON.stringify(live.local.capture));
        delete v2missing.header.modes.project;
        const v2bad = JSON.parse(JSON.stringify(live.local.capture));
        v2bad.header.modes.project = 'banana';
        const refusals = [
            attempt(() => inputMod.captureProjectionProvenance(v2missing)),
            attempt(() => inputMod.captureProjectionProvenance(v2bad)),
            attempt(() => inputMod.replayProjectionMode(cap256, 'banana')),
            ...[0, 3, undefined, '2', null].map((v) => attempt(() => inputMod.captureProjectionProvenance({ ...cap256, version: v }))),
        ];
        check('refused, never reinterpreted: v2 missing/malformed mode, bad declaration, unsupported versions',
            refusals.every((x) => !!x.error), refusals.map((x) => (x.error ? 'refused' : 'ACCEPTED')).join(','));
    }
    // Collapse diagnostic: the evaluated point, with requested + projected.
    {
        const c494 = seqOf(cap256, 494);
        const r = rig(c494.actor);
        r.input.projectMode = 'local';
        fire(r.input, c494);
        const ch = r.input.lastRequestChain();
        const st = r.input.lastProjection();
        const dg = inputMod.collapseChainDiag(r.world, r.player, ch, { actorRadius: inputMod.CLICK_MARGIN, arrivalR: 0.1 });
        const old = inputMod.collapseBoundaryDiag(r.world, r.player, ch.requested, { actorRadius: inputMod.CLICK_MARGIN, arrivalR: 0.1 });
        const cmd = r.input.lastResolvedDestination;
        check('fired projection: chain names requested (raw), projected, and evaluated = projected',
            st.fired && ch.requested.x === r.input.lastRequestedDestination.x && ch.requested.z === r.input.lastRequestedDestination.z
            && ch.projected.x === st.projected.x && ch.projected.z === st.projected.z
            && ch.evaluated.x === ch.projected.x && ch.evaluated.z === ch.projected.z
            && (ch.requested.x !== ch.evaluated.x || ch.requested.z !== ch.evaluated.z));
        check('diagnostic evaluates the projected point: verdict and march head match the live command',
            dg.requested.x === ch.evaluated.x && dg.requested.z === ch.evaluated.z
            && dg.verdict === 'accept' && cmd !== null
            && dg.marchHead.x === cmd.x && dg.marchHead.z === cmd.z
            && dg.chain.requested.x === ch.requested.x && dg.chain.projected.x === ch.projected.x,
            `head=${JSON.stringify(dg.marchHead)} cmd=${JSON.stringify(cmd)}`);
        check('raw-point diagnosis (the previous overlay) describes a different march than the one commanded',
            Math.hypot(old.marchHead.x - cmd.x, old.marchHead.z - cmd.z) > 0.01,
            `raw head=${JSON.stringify(old.marchHead)} cmd=${JSON.stringify(cmd)}`);
        const off = rig(c494.actor);
        fire(off.input, c494);
        const cho = off.input.lastRequestChain();
        const dgo = inputMod.collapseChainDiag(off.world, off.player, cho, { actorRadius: inputMod.CLICK_MARGIN, arrivalR: 0.1 });
        // RE-RECORDED under "click freely" (2026-11-04): was "evaluated =
        // requested, diagnosis identical to the previous overlay". Seq 494
        // lies inside the actor margin of a face, so the near-face default
        // evaluates the nearest clear point; the diagnostic follows the
        // evaluated point exactly.
        const nfo = off.input.lastNearFace;
        const refe = inputMod.collapseBoundaryDiag(off.world, off.player, cho.evaluated, { actorRadius: inputMod.CLICK_MARGIN, arrivalR: 0.1 });
        check('projection off: evaluated = near-face point, diagnosis of the evaluated point',
            cho.projected === null && nfo !== null
            && cho.evaluated.x === nfo.resolved.x && cho.evaluated.z === nfo.resolved.z
            && JSON.stringify({ ...dgo, chain: undefined }) === JSON.stringify({ ...refe, chain: undefined }));
        const c485 = seqOf(cap256, 485);
        const rr = rig(c485.actor);
        rr.input.projectMode = 'local';
        fire(rr.input, c485);
        const chr = rr.input.lastRequestChain();
        const dgr = inputMod.collapseChainDiag(rr.world, rr.player, chr, { actorRadius: inputMod.CLICK_MARGIN, arrivalR: 0.1 });
        // RE-RECORDED under "click freely" (2026-11-04), research-rule
        // override: was "evaluated = requested, verdict matches live
        // refusal (collapsed)". The projection's route gate still refuses
        // (route:added-detour), but seq 485 is a near-face click (0.32 m
        // from a clear point), so the near-face default resolves it and the
        // click routes round the post instead of refusing.
        const nfr = rr.input.lastNearFace;
        check('refused projection (seq 485): projected null; near-face default evaluates and accepts',
            rr.input.lastProjection().fired === false && rr.input.lastProjection().reason === 'route:added-detour'
            && chr.projected === null && nfr !== null
            && chr.evaluated.x === nfr.resolved.x && chr.evaluated.z === nfr.resolved.z
            && dgr.verdict === 'accept' && rr.input.lastResolvedDestination !== null);
        // Stability hold: evaluated is the held point (what the overlay
        // already diagnosed via lastStability().presented).
        const s51 = seqOf(cap54, 51), s52 = seqOf(cap54, 52);
        const sh = rig(s51.actor);
        sh.input.stabilityMode = 'hold';
        fire(sh.input, s51);
        sh.input.update();
        sh.engine.update(1 / 60);
        fire(sh.input, s52);
        const stb = sh.input.lastStability();
        const chs = sh.input.lastRequestChain();
        check('stability hold: evaluated = held point (unchanged diagnosis)',
            stb.held === true && chs.evaluated.x === stb.presented.x && chs.evaluated.z === stb.presented.z
            && (chs.evaluated.x !== chs.requested.x || chs.evaluated.z !== chs.requested.z));
        const rec = live.local.capture.clicks.find((c) => c.projection?.fired) ?? null;
        const ng = rig(start);
        ng.input.captureMode = 'movement';
        ng.input._resolveClick({ origin: { x: 0, y: 5, z: 0 }, direction: { x: 0, y: 1, z: 0 } }, 0, 0,
            { left: 0, top: 0, width: 960, height: 600 });
        check('capture records carry the evaluated point; no-ground clicks carry none',
            rec !== null
            && rec.evaluated.x === rec.projection.projected.x && rec.evaluated.z === rec.projection.projected.z
            && (rec.requested.x !== rec.evaluated.x || rec.requested.z !== rec.evaluated.z)
            // RE-RECORDED (2026-11-04): was "off clicks evaluated =
            // requested". Off now evaluates near-face clicks (seq 485, 494)
            // at their nearest clear point: exactly where local evaluates.
            && live.off.capture.clicks.every((c, i) => !!c.evaluated
                && c.evaluated.x === live.local.capture.clicks[i].evaluated.x
                && c.evaluated.z === live.local.capture.clicks[i].evaluated.z)
            && live.off.capture.clicks.some((c) => c.evaluated.x !== c.requested.x || c.evaluated.z !== c.requested.z)
            && ng.input.lastRequestChain() === null && ng.input.captureRecords[0].evaluated === null);
    }
    // Wiring in browser-only / script code (source pins, as §22/§25/§53).
    {
        const mainSrc = readFileSync(join(ROOT, 'validation', 'geometry', 'fixtures', 'main.js'), 'utf8');
        const harness = readFileSync(join(ROOT, 'validation', 'geometry', 'fixtures', 'replay-capture.mjs'), 'utf8');
        check('overlay diagnoses the evaluated chain; reclick refuses a projection-mode mismatch',
            /collapseChainDiag\(world, live, input\.lastRequestChain\(\)/.test(mainSrc)
            && !/lastCap\?\.requested/.test(mainSrc)
            && /replayProjectionMode\(cap,/.test(mainSrc)
            && /prov\.mode !== sess\.input\.projectMode/.test(mainSrc));
        check('replay harness arms the capture provenance (or an explicit --project declaration)',
            /PROJ = replayProjectionMode\(cap, projectArg\)/.test(harness)
            && /input\.projectMode = PROJ\.mode/.test(harness));
    }
}

// ---- 55. cylinder solid: load, collision, support, ray, routing ----
// A round solid ('cylinder', size.x = size.z = diameter) goes through
// the same functions boxes use: loader, isPoseFree, support, rayHitTop
// and the click router (circle route frames). Roundness is proven on the
// diagonal, where the square bounding box would still block.
{
    const geo = await import('../../src/space/geometry/geometry.js');
    const pillar = (over = {}) => ({
        id: 'pillar', kind: 'cylinder',
        transform: { position: { x: -0.8, y: 1.5, z: 0 }, yaw: 0, scale: 1 },
        size: { x: 1.2, y: 3, z: 1.2 }, surfaceId: 'wall-plaster', ...over,
    });
    const withPillar = () => { const d = loadRoom(); d.solids.push(pillar()); return d; };
    let built = null;
    try { built = buildWorld(withPillar()); } catch (err) { built = { err }; }
    const ok = built && !built.err;
    const solid = ok ? built.world.authoredSolids.find((s) => s.id === 'pillar') : null;
    check('cylinder: loader accepts a cylinder solid', ok && solid?.kind === 'cylinder' && built.warnings.length === 0,
        ok ? JSON.stringify(built.warnings) : (built?.err instanceof MapLoadError ? issueText(built.err.issues) : String(built?.err)));
    check('cylinder: serializer round-trips kind and size',
        ok && JSON.stringify(serializeWorld(built.world, makeStores().entities).solids.find((s) => s.id === 'pillar'))
            === JSON.stringify(pillar()));
    expectLoadReject('cylinder: rejects size.x != size.z', (d) => { d.solids.push(pillar({ size: { x: 1.2, y: 3, z: 0.8 } })); }, ['solids[0].size', 'cylinder']);
    expectLoadReject('cylinder: rejects slope on a cylinder', (d) => { d.solids.push(pillar({ slope: { axis: 'x', lowTop: 0, highTop: 1 } })); }, ['solids[0].slope']);
    const r = 0.6, cx = -0.8, cz = 0;
    const freeAt = (dist, ang) => ok && built.world.isPoseFree(built.player,
        { x: cx + Math.cos(ang) * dist, y: 0.85, z: cz + Math.sin(ang) * dist });
    const angles = [0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4, Math.PI, -Math.PI / 4];
    check('cylinder: pose at r + 0.30 from the axis is blocked (every direction)',
        ok && angles.every((a) => freeAt(r + 0.30, a) === false));
    check('cylinder: pose at r + 0.40 from the axis is free (every direction, diagonal included)',
        ok && angles.every((a) => freeAt(r + 0.40, a) === true));
    check('cylinder: distanceSquaredSegmentToCylinder is exact (radial gap squared, vertical gap)',
        typeof geo.distanceSquaredSegmentToCylinder === 'function' && ok
        && Math.abs(geo.distanceSquaredSegmentToCylinder(cx + 1.0, cz, 0.35, 1.7, solid) - 0.16) < 1e-12
        && geo.distanceSquaredSegmentToCylinder(cx + 0.3, cz, 0.35, 1.7, solid) === 0
        && Math.abs(geo.distanceSquaredSegmentToCylinder(cx, cz, 3.5, 4.0, solid) - 0.25) < 1e-12);
    const topIn = ok ? built.world.resolveSupport(cx + 0.3, cz + 0.2, 100) : null;
    const cornerOut = ok ? built.world.resolveSupport(cx + 0.55, cz + 0.55, 100) : null;
    check('cylinder: support on top at y = top inside the disc; bbox corner outside the disc is floor',
        ok && topIn?.sourceId === 'pillar' && topIn.topY === 3
        && cornerOut?.sourceId === 'space' && cornerOut.topY === 0
        && solidTopAt(solid, cx, cz) === 3 && solidTopAt(solid, cx + 0.55, cz + 0.55) === null
        && solidMaxTop(solid) === 3);
    const down = { x: 0, y: -1, z: 0 };
    const hit = ok ? rayHitTop({ x: cx + 0.2, y: 10, z: cz - 0.3 }, down, built.world.authoredSolids) : null;
    const miss = ok ? rayHitTop({ x: cx + 0.55, y: 10, z: cz + 0.55 }, down, built.world.authoredSolids) : null;
    check('cylinder: rayHitTop hits the top disc and misses the bbox corner',
        hit?.solidId === 'pillar' && hit.topY === 3 && Math.abs(hit.t - 7) < 1e-12 && miss === null);
    const frames = ok ? built.world._routeCandidateFrames(built.player) : [];
    const plain = buildWorld(loadRoom());
    check('cylinder: route frames carry shape (circle for the pillar, box elsewhere)',
        frames.length >= 1 && frames[0].shape === 'circle' && frames[0].r === r
        && frames[0].center.x === cx && frames[0].center.z === cz
        && frames.slice(1).every((f) => f.shape === 'box')
        && plain.world._routeCandidateFrames(plain.player).every((f) => f.shape === 'box'),
        JSON.stringify(frames));
    if (ok) {
        const { world, player } = built;
        player.transform.position = { x: -3, y: 0.85, z: 0 };
        const dest = { x: 1.2, z: 0.05 };
        const direct = world.resolveFurthestReachable(player, dest, { actorRadius: 0.35 });
        const wps = world.resolveLocalDetour(player, dest, direct, { actorRadius: 0.35 });
        let legal = Array.isArray(wps) && wps.length > 0;
        let feet = 0, px = -3, pz = 0;
        if (legal) {
            for (const w of [...wps, dest]) {
                const m = world.marchReachable(px, pz, feet, 0.85, player, w, { actorRadius: 0.35 });
                if (!m || !m.exact) { legal = false; break; }
                feet = m.topY; px = w.x; pz = w.z;
            }
        }
        const clearOfPillar = Array.isArray(wps) && wps.every((w) => Math.hypot(w.x - cx, w.z - cz) >= r + 0.35);
        check('cylinder: resolveLocalDetour routes round a pillar on the direct line (every leg marches exactly)',
            !!direct && !direct.exact && legal && clearOfPillar,
            `direct=${JSON.stringify(direct)} wps=${JSON.stringify(wps)}`);
    } else {
        check('cylinder: resolveLocalDetour routes round a pillar on the direct line (every leg marches exactly)', false, 'room did not build');
    }
}

// ---- Task 5: visible "can't go there" ---------------------------------------------------------------
{
    const stubs = makeClickStubs();
    try {
        const inputModule = await import('../../src/space/geometry/input.js');
        const pulseModule = await import('../../src/space/geometry/clickResponse.js');
        const { ClickPulseList, CLICK_PULSE_LIFETIME, pulseRadius, refusedPulseRadius } = pulseModule;
        const list = new ClickPulseList();
        const h = { position: { x: 1, y: 0, z: 1 }, source: 'space' };
        check('refused: add(hit,{refused:true}) marks the record; default is accepted',
            list.add(h, { refused: true }).refused === true && list.add(h).refused === false);
        check('refused: pulse shrinks from 0.45 to 0.15 over the same lifetime, distinct from accepted',
            Math.abs(refusedPulseRadius(0) - 0.45) < 1e-12
            && Math.abs(refusedPulseRadius(CLICK_PULSE_LIFETIME) - 0.15) < 1e-12
            && refusedPulseRadius(CLICK_PULSE_LIFETIME / 2) < refusedPulseRadius(0)
            && refusedPulseRadius(0) !== pulseRadius(0));
        const { world, engine, player } = buildEngine4();
        const cam = new Camera({ smoothing: 0 });
        cam.setViewport(960, 600);
        cam.follow(player.transform.position);
        const worlds = [], refusals = [];
        const input = new inputModule.InputSystem({
            getPlayer: () => player, world, intentSystem: engine.intentSystem,
            interactionSystem: engine.interactionSystem, observation: () => {},
            onWorldHit: (hit) => worlds.push(hit),
            onClickRefused: (hit, reason) => refusals.push({ hit, reason, worldsSoFar: worlds.length }),
            camera: cam, canvas: stubs.canvas, getCameraTarget: () => player.transform.position,
        });
        input.attach();
        const found = scanHit(cam, player.transform.position, world, inputModule.resolveWorldHit, 'space',
            (hh) => world.isPoseFree(player,
                { x: hh.position.x, y: hh.position.y + World.entityHalfHeight(player), z: hh.position.z }, 0.35));
        check('refused: test setup finds a floor pixel', found !== null);
        if (found) {
            stubs.fireAt(found.px, found.py);
            check('refused: an accepted click never calls onClickRefused; onWorldHit fires once',
                refusals.length === 0 && worlds.length === 1);
            const real = world.resolveFurthestReachable;
            world.resolveFurthestReachable = () => null;
            try { stubs.fireAt(found.px, found.py); } finally { world.resolveFurthestReachable = real; }
            check('refused: a refused click calls onClickRefused exactly once, after onWorldHit, with the same hit',
                refusals.length === 1 && refusals[0].reason === 'unreachable'
                && worlds.length === 2 && refusals[0].worldsSoFar === 2 && refusals[0].hit === worlds[1],
                JSON.stringify(refusals.map((r) => r.reason)));
        }
        input.detach();
    } finally {
        stubs.restore();
    }
}

// ---- Click freely proofs ---------------------------------------------------------------------------
// The Owner's law: a short, sensible click on a clear target is never dead,
// never refused, and never clips. Each proof is a human-like session in
// game/maps/room-click-proofs.json (see validation/click-proofs.js).
{
    for (const project of [null, 'local']) {
        const tag = project ? ' (project=local)' : '';
        for (const [name, proof] of Object.entries(PROOFS)) {
            const r = runProof(name, { project, ...(proof.rapid ? { restBetween: false } : {}) });
            if (proof.beside) {
                // A raised top the actor cannot climb: the click walks
                // beside it, a short walk on the actor's own side.
                const c = r.clicks[0];
                check(`click-freely proof ${name}${tag}: walks beside on the actor's side (path <= ${BESIDE_MAX_PATH} m), no clip`,
                    r.clipTicks === 0 && r.refusedClear === 0 && c.accepted && !!c.beside
                        && c.path <= BESIDE_MAX_PATH && proof.beside.side(c.end),
                    `clip=${r.clipTicks} accepted=${c.accepted} path=${c.path.toFixed(2)} end=(${c.end.x.toFixed(3)}, ${c.end.z.toFixed(3)})`);
            } else {
                check(`click-freely proof ${name}${tag}: no clip ticks, no dead clicks, no refused clear targets`,
                    r.clipTicks === 0 && r.deadClicks === 0 && r.refusedClear === 0,
                    `clip=${r.clipTicks} dead=${r.deadClicks} refusedClear=${r.refusedClear}`);
            }
        }
        // Left/right symmetry law on the beside retarget.
        const a = runProof('mid-ledge-top', { project }).clicks[0].end;
        const b = runProof('mid-ledge-top-mirrored', { project }).clicks[0].end;
        const e = reflectAcrossLedge(a);
        check(`click-freely proof mid-ledge-top${tag}: mirrored session ends at the mirror image`,
            Math.hypot(e.x - b.x, e.z - b.z) < 1e-6, `delta=${Math.hypot(e.x - b.x, e.z - b.z)}`);
    }

    // Click cost (finding 3, final review): every march a click spends
    // (verdict marches, Projection V1, local detour, tangent graph,
    // raised-top candidates) is charged to one per-click allowance. March
    // counts are deterministic; wall clock is reported, not asserted.
    {
        const COST_CLICKS = [
            [{ x: 9, z: 3.5 }, { x: 9, z: 8.3 }], [{ x: 9, z: 3.5 }, { x: 9.6, z: 7.1 }], [{ x: 9, z: 3.5 }, { x: 10.2, z: 8.3 }],
            [{ x: 3, z: 6 }, { x: 3, z: 6.6 }], [{ x: 3, z: 6 }, { x: 8, z: 3 }], [{ x: -3, z: 6 }, { x: 1, z: 8.3 }],
            [{ x: 6, z: 0.5 }, { x: 5, z: -3.5 }], [{ x: 3, z: -1 }, { x: 4, z: -5 }], [{ x: -7.5, z: 0 }, { x: -7.5, z: -3 }],
        ];
        for (const project of [null, 'local']) {
            let worst = 0, worstMs = 0, allAccepted = true;
            for (const [s, t] of COST_CLICKS) {
                const ctx = freshRoom(PROVING_GROUND);
                if (project) ctx.input.projectMode = project;
                ctx.player.transform.position = { x: s.x, y: 0.85, z: s.z };
                const m0 = ctx.world.marchCount ?? 0, t0 = performance.now();
                clickGround(ctx.input, t.x, t.z);
                worstMs = Math.max(worstMs, performance.now() - t0);
                worst = Math.max(worst, (ctx.world.marchCount ?? 0) - m0);
                if (ctx.input.lastResolvedDestination === null) allAccepted = false;
            }
            console.log(`  (click cost${project ? ' local' : ' off'}: worst ${worst} marches, worst ${worstMs.toFixed(1)} ms wall clock)`);
            check(`click cost${project ? ' (project=local)' : ''}: every proving-ground cost click accepted within ${CLICK_MARCH_BUDGET} marches`,
                allAccepted && worst <= CLICK_MARCH_BUDGET, `worst=${worst} accepted=${allAccepted}`);
        }
    }

    // Independent hand-known fixture for World.reachableSurfaceIds: the
    // proof room's floor and climbable wedge, plus a 1.2 m box post with
    // no ramp, which must NOT be reachable.
    const postDoc = JSON.parse(JSON.stringify(ROOM));
    postDoc.solids.push({ id: 'post', kind: 'box', transform: { position: { x: 0, y: 0.6, z: 5 }, yaw: 0, scale: 1 },
        size: { x: 1, y: 1.2, z: 1 }, surfaceId: 'wall-plaster' });
    const reach = freshRoom(postDoc).world.reachableSurfaceIds();
    check('reachableSurfaceIds: floor and the climbable wedge are reachable', reach.has('space') && reach.has('ledge-wedge'));
    check('reachableSurfaceIds: a 1.2 m post with no ramp is not reachable', !reach.has('post'));
    check('reachableSurfaceIds: the 3 m pillar and the thin ledge are not reachable', !reach.has('pillar') && !reach.has('ledge-angled'));

    // Beside behaviour (real room, no stubs): clicking the top of an
    // unreachable post walks the actor to its side, never a refusal.
    {
        const ctx = freshRoom(postDoc); const refs = [];
        ctx.input.onClickRefused = (hit, reason) => refs.push(reason);
        ctx.player.transform.position = { x: 0, y: 0.85, z: 2 };
        clickGround(ctx.input, 0, 5);
        check('click on an unreachable post top walks beside it, no refusal',
            ctx.input.lastResolvedDestination !== null && refs.length === 0);
    }

    // A genuine geometric refusal: the actor sealed in a pocket, already
    // hard against the wall, clicks the floor beyond it. The first click
    // walks to the wall; the second collapses onto the actor's own spot
    // and is refused exactly once, with the hit and reason, no stubbing.
    {
        const box = (id, x, z, sx, sz, h) => ({ id, kind: 'box', transform: { position: { x, y: h / 2, z }, yaw: 0, scale: 1 },
            size: { x: sx, y: h, z: sz }, surfaceId: 'wall-plaster' });
        const pocket = JSON.parse(JSON.stringify(ROOM));
        pocket.solids = [box('n', 0, 1, 3, 0.5, 3), box('s', 0, -1, 3, 0.5, 3), box('w', -1.25, 0, 0.5, 2.5, 3), box('e', 1.25, 0, 0.5, 2.5, 3)];
        const ctx = freshRoom(pocket); const refs = [];
        ctx.input.onClickRefused = (hit, reason) => refs.push({ hit, reason });
        ctx.player.transform.position = { x: 0, y: 0.85, z: 0 };
        const settle = () => { for (let i = 0; i < 900; i++) { ctx.input.update(); ctx.engine.update(1 / 60); if (!ctx.player.components.movement?.target) break; } };
        clickGround(ctx.input, 0, 5); settle();
        check('pocket: first click walks to the wall without a refusal', refs.length === 0 && ctx.input.lastResolvedDestination !== null);
        clickGround(ctx.input, 0, 5); settle();
        check('pocket: clicking beyond the wall while against it is refused exactly once, with the hit',
            refs.length === 1 && refs[0].reason === 'collapsed' && !!refs[0].hit && ctx.input.lastResolvedDestination === null,
            JSON.stringify(refs.map((r) => r.reason)));
    }
}

// ---- Units mode ------------------------------------------------------------------------------------
// Select and command several units with the click-freely laws, and the
// player-standard limit: only what the camera shows can be selected or
// described (validation/units.js).
for (const [name, run] of Object.entries(UNIT_CHECKS)) {
    const { ok, extra } = run();
    check(`units ${name}`, ok, extra);
}

// ---- summary --------------------------------------------------------------------------------------

console.log(`\nDone. Pass: ${pass}, Fail: ${fail}`);
process.exit(fail === 0 ? 0 : 1);
