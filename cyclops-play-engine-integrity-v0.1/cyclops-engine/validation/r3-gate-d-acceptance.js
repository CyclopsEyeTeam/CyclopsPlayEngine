// R3 Gate D — Integrated R3 Acceptance Battery.
//
// Acceptance, integration and adversarial validation only: this page adds no
// R3 capability and changes no engine or runtime file. One integrated World
// carries the three independently demonstrated routes together:
//   scheduled          — a strike armed by a bow reads where the player is;
//   movement-reached   — a released shell resolves on its own ARRIVED/BLOCKED;
//   recurring closed-loop — a hunger moment re-arms itself from what it found.
// It also reproduces the original failure shapes of R1, R2, R4 and P1. Their
// continued failure is success for R3's smallness. Fixtures are
// validation-local; nothing here is game content.

import '../src/content/entities.js';
import { registerEntityDefinition } from '../src/content/ContentRegistry.js';
import { createEntity } from '../src/world/Entity.js';
import { World } from '../src/world/World.js';
import { createPlayer } from '../src/content/entities.js';
import { buildWorldFromMapData, serializeWorld } from '../src/content/MapSerializer.js?v=geometry-maps-1';
import { Engine } from '../src/engine/Engine.js?v=space-seam-2';
import { ObservationSystem } from '../src/observation/ObservationSystem.js';
import {
    normalizeWorldMomentDefinitions, WORLD_MOMENT_CHECK_KINDS, WORLD_MOMENT_OUTCOME_EFFECTS, WORLD_MOMENT_SUBJECT,
} from '../src/world-moment/WorldMomentDefinition.js';
import { MAX_PENDING_WORLD_MOMENTS, WORLD_MOMENT_TRIGGERS, WorldMomentResolver } from '../src/world-moment/WorldMomentResolver.js';
import { validateAuthoredMapData } from '../src/content/AuthoringReferenceValidator.js';
import { PlayMode } from '../src/map/PlayMode.js?v=space-seam-2';
import { CanvasRenderer } from '../src/rendering/CanvasRenderer.js';
import { runMovementReferenceScenarios } from './r3-movement-reference.js';

const DT = 1 / 60;
const resultEl = document.getElementById('result');
const lines = [];
const evidence = {};
let checks = 0;
let failures = 0;
function check(ok, label, detail = '') {
    checks++;
    if (!ok) failures++;
    lines.push(`${ok ? '[PASS]' : '[FAIL]'} ${label}${!ok && detail ? ` — ${detail}` : ''}`);
}
const json = (value) => JSON.stringify(value);
const stripTimestamp = ({ timestamp, ...rest }) => rest;
function captureWarnings(fn) {
    const original = console.warn;
    const messages = [];
    console.warn = (...args) => messages.push(args.join(' '));
    let result;
    try { result = fn(); } finally { console.warn = original; }
    return { result, messages };
}
// Same arithmetic as World._updateTimers: decrement, then fire at <= 0.
function stepsUntilDue(after) {
    let time = after;
    let steps = 0;
    for (;;) { steps++; time -= DT; if (time <= 0) return steps; }
}
const STRIKE_AFTER = 2.5;
const S25 = stepsUntilDue(STRIKE_AFTER);
const D6 = stepsUntilDue(6);
const D4 = stepsUntilDue(4);
const STRIDE = 130 * DT;

// ---- validation-local fixture: one World, three routes ---------------------

registerEntityDefinition({
    id: 'r3-test-marker', label: 'R3 test marker', category: 'entity',
    create: (position, id) => createEntity({ id, type: 'r3-test-marker', position, state: 'IDLE', tags: ['r3-test-marker'], components: { renderable: { shape: 'circle', radius: 10 } } }),
});
registerEntityDefinition({
    id: 'r3-test-gate', label: 'R3 test gate', category: 'entity',
    create: (position, id) => createEntity({ id, type: 'r3-test-gate', position, state: 'OPEN', tags: ['r3-test-gate'], components: { renderable: { shape: 'rect', width: 8, height: 32 }, collision: { blocksMovement: false } } }),
});
const SHELL_SPEED = 240;
const shellComponents = (target) => ({ renderable: { shape: 'circle', radius: 4 }, movement: { speed: SHELL_SPEED, target, arrivalRadius: 2, announcesOutcome: true } });
// Registered so a runtime snapshot reloads a shell honestly (inert, no target).
registerEntityDefinition({
    id: 'r3-test-shell', label: 'R3 test shell', category: 'entity',
    create: (position, id) => createEntity({ id, type: 'r3-test-shell', position, state: 'FLYING', tags: ['r3-test-shell'], components: shellComponents(null) }),
});

const set = (targetId, state) => ({ type: 'changeEntityState', targetId, state });
const armAfter = (momentId, subjectId, after, extra = {}) => ({ type: 'armWorldMoment', momentId, subjectId, after, ...extra });
const removeSubject = { type: 'removeEntity', targetId: '@subject' };

// Proof content (non-default authored values).
const DOJO = [{
    id: 'dojo-strike',
    check: { kind: 'withinDistance', other: 'player', distance: 24 },
    met: [set('player', 'BRUISED'), set('@subject', 'STRUCK')],
    unmet: [set('@subject', 'MISSED')],
}];
const ARTILLERY = [
    {
        id: 'shell-landed',
        check: { kind: 'withinDistance', other: 'target-1', distance: 16 },
        met: [set('target-1', 'HIT'), set('sling-1', 'READY'), removeSubject],
        unmet: [set('sling-1', 'READY'), removeSubject],
    },
    {
        id: 'shell-impact',
        check: { kind: 'withinDistance', other: 'player', distance: 48 },
        met: [set('player', 'HIT'), set('sling-1', 'READY'), removeSubject],
        unmet: [set('sling-1', 'READY'), removeSubject],
    },
    {
        id: 'shell-nets-fish',
        check: { kind: 'withinDistance', other: 'fish-1', distance: 16 },
        met: [{ type: 'removeEntity', targetId: 'fish-1' }, set('sling-1', 'READY'), removeSubject],
        unmet: [set('sling-1', 'READY'), removeSubject],
    },
];
const AQUARIUM = [{
    id: 'fish-hunger',
    check: { kind: 'stateIn', states: ['FED'] },
    met: [set('@subject', 'PECKISH'), armAfter('fish-hunger', '@subject', 6)],
    unmet: [set('@subject', 'HUNGRY'), armAfter('fish-hunger', '@subject', 4)],
}];
const PROOF = [...DOJO, ...ARTILLERY, ...AQUARIUM];
// Invariant probes (not proof content; never audited as game content).
const PROBES = [
    { id: 'plain', check: null, met: [set('@subject', 'PLAIN')], unmet: [] },
    { id: 'echo-arm', check: null, met: [set('@subject', 'ECHOED'), armAfter('plain', 'm2', 1e-9)], unmet: [] },
];
const ALL_DEFINITIONS = [...PROOF, ...PROBES];
const ROUTE_OF_MOMENT = { 'dojo-strike': 'scheduled', 'shell-landed': 'movement', 'shell-impact': 'movement', 'shell-nets-fish': 'movement', 'fish-hunger': 'recurring' };
const routeOfEntity = (id) => (['sensei-1', 'strike-a', 'player'].includes(id) ? 'scheduled'
    : (['sling-1', 'target-1', 'gate-1'].includes(id) || String(id).startsWith('r3-test-shell')) ? 'movement'
        : ['tank-1', 'fish-1'].includes(id) ? 'recurring' : 'other');

const POS = {
    spawn: { x: 95, y: 200 }, sensei: { x: 96, y: 64 }, strike: { x: 330, y: 330 }, sling: { x: 120, y: 200 },
    gate: { x: 304, y: 200 }, target: { x: 420, y: 200 }, tank: { x: 600, y: 80 }, fish: { x: 660, y: 120 },
};
const EXTRAS = 32;

function fixtureMap({ definitions = ALL_DEFINITIONS, playerSpawn = POS.spawn, markerType = 'r3-test-marker', gateType = 'r3-test-gate' } = {}) {
    const marker = (id, position, state) => ({ definition: markerType, id, position: { ...position }, initialState: state });
    const entities = [
        marker('sensei-1', POS.sensei, 'READY'),
        marker('strike-a', POS.strike, 'IDLE'),
        marker('sling-1', POS.sling, 'READY'),
        { definition: gateType, id: 'gate-1', position: { ...POS.gate }, initialState: 'OPEN' },
        marker('target-1', POS.target, 'STANDING'),
        marker('tank-1', POS.tank, 'DARK'),
        marker('fish-1', POS.fish, 'FED'),
        marker('m1', { x: 96, y: 420 }, 'IDLE'), marker('m2', { x: 160, y: 420 }, 'IDLE'), marker('m3', { x: 224, y: 420 }, 'IDLE'),
    ];
    for (let i = 1; i <= EXTRAS; i++) entities.push(marker(`extra-${i}`, { x: 300 + ((i - 1) % 12) * 36, y: i <= 12 ? 384 : i <= 24 ? 408 : 432 }, 'IDLE'));
    const map = {
        formatVersion: 1,
        size: { width: 24, height: 14 },
        tiles: Array.from({ length: 14 }, () => Array(24).fill('grass')),
        playerSpawn: { ...playerSpawn },
        entities,
        sceneId: null, sceneDefinition: null, particleDefinitions: [], manaicDefinition: null, eyePerformanceDefinition: null,
        compounds: [],
    };
    // `null` means a legacy map with no worldMomentDefinitions field at all.
    if (definitions !== null) map.worldMomentDefinitions = structuredClone(definitions);
    return map;
}

function nextShellId(world) {
    let n = 1;
    while (world.getEntity(`r3-test-shell-${n}`)) n++; // lowest free id, as the Map editor allocates
    return `r3-test-shell-${n}`;
}
// The authoritative release effects: a body that owns its own destination,
// and its two alternative movement moments. No outcome is predicted here.
function fireAt(world, landing, { landedMoment = 'shell-landed', cause = 'release', wrapMovement = null, id = nextShellId(world) } = {}) {
    return [
        set('sling-1', 'FIRING'),
        { type: 'spawnEntity', factory: () => {
            const components = shellComponents({ ...landing });
            if (wrapMovement) components.movement = wrapMovement(components.movement);
            return createEntity({ id, type: 'r3-test-shell', position: { ...POS.sling }, state: 'FLYING', tags: ['r3-test-shell'], components });
        } },
        { type: 'armWorldMoment', momentId: landedMoment, subjectId: id, on: 'ARRIVED', cause },
        { type: 'armWorldMoment', momentId: 'shell-impact', subjectId: id, on: 'BLOCKED', cause },
    ];
}

// Code-registered authoritative player interactions (the V1 arming path).
function registerRoutes(interactionSystem, { wrapMovement = null } = {}) {
    const base = { targetTags: ['r3-test-never-discovered'], range: 100000, duration: 0 };
    interactionSystem.register({ ...base, id: 'r3-test-bow', label: 'Bow', requirements: [],
        getEffects: () => [set('sensei-1', 'TRAINING'), set('strike-a', 'WINDING'), armAfter('dojo-strike', 'strike-a', STRIKE_AFTER, { cause: 'bow' })] });
    interactionSystem.register({ ...base, id: 'r3-test-release', label: 'Release', requirements: [{ type: 'targetStateIn', states: ['READY'] }],
        getEffects: (ctx) => {
            const sling = ctx.target;
            const pull = { x: sling.position.x - ctx.actor.position.x, y: sling.position.y - ctx.actor.position.y };
            return fireAt(ctx.world, { x: sling.position.x + pull.x * 12, y: sling.position.y + pull.y * 12 }, { wrapMovement });
        } });
    interactionSystem.register({ ...base, id: 'r3-test-switch-on', label: 'Switch on', requirements: [],
        getEffects: () => [set('tank-1', 'LIT'), armAfter('fish-hunger', 'fish-1', 6, { cause: 'switch-on' })] });
    interactionSystem.register({ ...base, id: 'r3-test-feed', label: 'Feed', requirements: [{ type: 'targetStateIn', states: ['LIT'] }],
        getEffects: () => [set('fish-1', 'FED')] });
    interactionSystem.register({ ...base, id: 'r3-test-brace', label: 'Brace', requirements: [], duration: 0.5,
        getEffects: () => [set('sensei-1', 'BRACED')] });
}

function makePlay(map) {
    const { world: authoredWorld } = buildWorldFromMapData(map);
    const canvas = document.getElementById('play-canvas');
    const play = new PlayMode({ canvas, renderer: new CanvasRenderer(canvas), hostElement: document.getElementById('play-host'),
        getEditorWorld: () => authoredWorld, editorObservation: new ObservationSystem() });
    const start = () => { play.start(); play.loop.stop(); registerRoutes(play.engine.interactionSystem); return play; };
    const step = (n = 1) => { for (let i = 0; i < n; i++) play.engine.update(DT); };
    return { play, authoredWorld, start, step, authoredBytes: () => json(serializeWorld(authoredWorld)), authoredCount: () => [...authoredWorld.allEntities()].length };
}

// One runtime, headless (no expression at all) or Map PLAY (stepped manually).
function makeRuntime({ kind = 'headless', map = fixtureMap(), observe = true, subscribers = 0, renderFrames = false, wrapMovement = null, prepare = null } = {}) {
    let engine;
    let world;
    let play = null;
    let observation = null;
    if (kind === 'headless') {
        ({ world } = buildWorldFromMapData(map));
        engine = new Engine(world);
        if (observe) {
            observation = new ObservationSystem();
            engine.worldMoments.observationSystem = observation;
        }
        registerRoutes(engine.interactionSystem, { wrapMovement });
    } else {
        const harness = makePlay(map);
        play = harness.start();
        engine = play.engine;
        world = play.world;
        observation = play.observation;
    }
    prepare?.({ engine, world, play });
    const resolver = engine.worldMoments;
    const rt = { kind, engine, world, play, observation, resolver, player: world.getEntity('player'),
        observed: [], trace: [], events: [], positions: [], steps: 0, inStep: false };
    rt.at = () => (rt.inStep ? rt.steps + 1 : rt.steps + 0.5);
    if (observation) {
        for (let i = 0; i < subscribers; i++) observation.subscribe('*', () => {});
        observation.subscribe('*', (record) => rt.observed.push({ at: rt.at(), record }));
    }
    for (const name of ['entity:stateChanged', 'entity:spawned', 'entity:removed']) {
        engine.eventBus.on(name, (payload) => rt.events.push({ at: rt.at(), name, ...payload }));
    }
    const seen = new Set();
    rt.collect = () => { for (const entry of resolver.getDiagnostics()) if (!seen.has(entry)) { seen.add(entry); rt.trace.push(entry); } };
    rt.step = (n = 1) => {
        for (let i = 0; i < n; i++) {
            rt.inStep = true;
            try { engine.update(DT); } finally { rt.inStep = false; }
            rt.steps++;
            rt.collect();
            rt.positions.push([rt.player.position.x, rt.player.position.y]);
            if (renderFrames) play.loop.render();
        }
    };
    rt.apply = (effects) => { engine.effectSystem.apply(effects); rt.collect(); };
    rt.act = (interactionId, targetId) => engine.intentSystem.setIntent('player', { type: 'interact', targetId, interactionId });
    rt.move = (x, y) => engine.intentSystem.setIntent('player', { type: 'move', position: { x, y } });
    rt.resolved = () => rt.trace.filter((entry) => entry.type === 'resolved');
    rt.resolvedObservations = () => rt.observed.map(({ record }) => record).filter((record) => record.type === 'world.moment.resolved');
    rt.states = () => Object.fromEntries([...world.allEntities()].map((entity) => [entity.id, entity.state]));
    rt.stop = () => { if (play?.active) play.stop(); };
    return rt;
}

// ---- the integrated script ---------------------------------------------------

const TOTAL = 1500;
const actBow = (rt) => rt.act('r3-test-bow', 'sensei-1');
const actRelease = (rt) => rt.act('r3-test-release', 'sling-1');
const actSwitchOn = (rt) => rt.act('r3-test-switch-on', 'tank-1');
const actFeed = (rt) => rt.act('r3-test-feed', 'tank-1');
const closeGate = (rt) => rt.apply([set('gate-1', 'CLOSED'), { type: 'changeCollision', targetId: 'gate-1', blocksMovement: true }]);
const openGate = (rt) => rt.apply([set('gate-1', 'OPEN'), { type: 'changeCollision', targetId: 'gate-1', blocksMovement: false }]);
// Each route's own authoritative causes, by script index (applied before step index+1).
const ROUTE_SCRIPTS = {
    scheduled: { 0: [actBow], 200: [actBow] },
    movement: { 1: [actRelease], 340: [actRelease], 350: [closeGate], 450: [openGate] },
    recurring: { 2: [actSwitchOn], 840: [actFeed] },
};
// The player's own movement, identical in every run: to the strike lane, back
// behind the sling (so the second release is aimed the same way), then away.
const PLAYER_SCRIPT = { 3: [(rt) => rt.move(POS.strike.x, POS.strike.y)], 210: [(rt) => rt.move(POS.spawn.x, POS.spawn.y)], 900: [(rt) => rt.move(200, 420)] };
const ALL_ROUTES = ['scheduled', 'movement', 'recurring'];

function compose(routes, { feed = true, extra = null } = {}) {
    const script = {};
    const add = (table) => { for (const [index, fns] of Object.entries(table ?? {})) (script[index] ??= []).push(...fns); };
    for (const route of routes) {
        const table = { ...ROUTE_SCRIPTS[route] };
        if (route === 'recurring' && !feed) delete table[840];
        add(table);
    }
    add(PLAYER_SCRIPT);
    add(extra);
    return script;
}
function runScript(rt, script, total = TOTAL, afterStep = null) {
    while (rt.steps < total) {
        for (const fn of script[rt.steps] ?? []) fn(rt);
        rt.step();
        afterStep?.(rt);
    }
    return rt;
}
function routeView(rt, route) {
    const withoutSeq = ({ seq, ...rest }) => rest;
    return json({
        diagnostics: rt.trace.filter((entry) => ROUTE_OF_MOMENT[entry.momentId] === route).map(withoutSeq),
        events: rt.events.filter((event) => routeOfEntity(event.entityId) === route),
        observations: rt.resolvedObservations().filter((record) => ROUTE_OF_MOMENT[record.momentId] === route).map(stripTimestamp),
    });
}
const project = (entries) => entries.map((entry) => [entry.step, entry.momentId, entry.subjectId, entry.trigger, entry.outcome]);
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const SHELL_ID = 'r3-test-shell-1';

async function run() {
    const runFor = (routes, options = {}) => runScript(makeRuntime(options.runtime), compose(routes, options), options.total ?? TOTAL, options.afterStep);

    // ---- D01: each route on its own in the integrated World -----------------
    const fishPending = [];
    const independent = {
        scheduled: runFor(['scheduled']),
        movement: runFor(['movement']),
        recurring: runFor(['recurring'], { afterStep: (rt) => {
            const fresh = rt.resolved().filter((entry) => entry.momentId === 'fish-hunger' && entry.step === rt.steps);
            if (fresh.length) fishPending.push({ step: rt.steps, fresh: fresh.length, pending: rt.resolver.inspectPending().map((record) => [record.seq, record.armedStep, record.armedBy, record.state]) });
        } }),
    };
    const recurringUnfed = runFor(['recurring'], { feed: false });
    {
        const sch = independent.scheduled;
        const strikes = project(sch.resolved());
        const pendingAtArm = (() => { const rt = makeRuntime(); runScript(rt, compose(['scheduled']), 1); const a = rt.resolver.inspectPending(); runScript(rt, compose(['scheduled']), 120); return { a, b: rt.resolver.inspectPending() }; })();
        const scheduledOk = json(strikes) === json([[S25, 'dojo-strike', 'strike-a', 'time', 'met'], [200 + S25, 'dojo-strike', 'strike-a', 'time', 'unmet']])
            && distance({ x: sch.positions[S25 - 1][0], y: sch.positions[S25 - 1][1] }, POS.strike) <= 24
            && distance({ x: sch.positions[200 + S25 - 1][0], y: sch.positions[200 + S25 - 1][1] }, POS.strike) > 24
            && sch.events.some((event) => event.entityId === 'player' && event.next === 'BRUISED' && event.at === S25)
            && sch.world.getEntity('strike-a').state === 'MISSED'
            && sch.resolvedObservations().length === 2
            && json(pendingAtArm.a.map(({ subjectBound, ...rest }) => rest)) === json(pendingAtArm.b.map(({ subjectBound, ...rest }) => rest))
            && pendingAtArm.a[0]?.armedBy === 'bow' && pendingAtArm.a[0]?.after === STRIKE_AFTER;

        const mov = independent.movement;
        const shells = project(mov.resolved());
        const shotOne = mov.resolved()[0];
        const shotTwo = mov.resolved()[1];
        const slingReady = mov.events.filter((event) => event.entityId === 'sling-1' && event.next === 'READY');
        const spawned = mov.events.filter((event) => event.name === 'entity:spawned').length;
        const removed = mov.events.filter((event) => event.name === 'entity:removed').length;
        const superseded = mov.trace.filter((entry) => entry.type === 'terminated' && entry.reason === 'superseded').length;
        const playerTravelInFlight = distance({ x: mov.positions[1][0], y: mov.positions[1][1] }, { x: mov.positions[shotOne.step - 1][0], y: mov.positions[shotOne.step - 1][1] });
        const movementOk = json(shells.map((row) => row.slice(1))) === json([['shell-landed', SHELL_ID, 'ARRIVED', 'met'], ['shell-impact', SHELL_ID, 'BLOCKED', 'unmet']])
            && shotOne.step < 100 && shotTwo.step > 350 && shotTwo.step < 400
            && json(slingReady.map((event) => event.at)) === json([shotOne.step, shotTwo.step])
            && spawned === 2 && removed === 2 && superseded === 2
            && playerTravelInFlight > 100
            && mov.world.getEntity('target-1').state === 'HIT' && !mov.world.getEntity(SHELL_ID)
            && json(mov.resolvedObservations().map((record) => record.trigger)) === json(['ARRIVED', 'BLOCKED']);

        const rec = independent.recurring;
        const fish = project(rec.resolved()).map((row) => [row[0], row[4]]);
        const fishUnfed = project(recurringUnfed.resolved()).map((row) => [row[0], row[4]]);
        const fed = [[2 + D6, 'met'], [2 + 2 * D6, 'unmet'], [2 + 2 * D6 + D4, 'met'], [2 + 3 * D6 + D4, 'unmet']];
        const unfed = [[2 + D6, 'met'], [2 + 2 * D6, 'unmet'], [2 + 2 * D6 + D4, 'unmet'], [2 + 2 * D6 + 2 * D4, 'unmet'], [2 + 2 * D6 + 3 * D4, 'unmet']];
        const successorsPending = fishPending.every((row) => row.fresh === 1 && row.pending.length === 1 && row.pending[0][1] === row.step && row.pending[0][3] === 'PENDING');
        const recurringOk = json(fish) === json(fed) && json(fishUnfed) === json(unfed) && successorsPending && fishPending.length === 4;

        evidence.independent = { strikes, shells, fish, fishUnfed, slingReady: slingReady.map((event) => event.at), playerTravelInFlight: Number(playerTravelInFlight.toFixed(2)), fishPending };
        check(scheduledOk && movementOk && recurringOk,
            `D01 each route alone in the integrated World: strikes resolve at ${S25} (met, player in lane → BRUISED) and ${200 + S25} (unmet, player gone); shells resolve ARRIVED met at ${shotOne?.step} and BLOCKED unmet at ${shotTwo?.step} (sling READY exactly once per shot, siblings superseded, player walking meanwhile); the hunger chain recurs 363/724/965/1326 and the 14 s feeding turns the 965 moment met`,
            json({ scheduledOk, movementOk, recurringOk, strikes, shells, fish, fishUnfed }));
    }

    // ---- D02: all three routes concurrently --------------------------------
    const concurrent = runFor(ALL_ROUTES);
    const concurrentUnfed = runFor(ALL_ROUTES, { feed: false });
    {
        const sameRoutes = ALL_ROUTES.every((route) => routeView(concurrent, route) === routeView(independent[route], route));
        const unfedScheduledMovement = ['scheduled', 'movement'].every((route) => routeView(concurrentUnfed, route) === routeView(concurrent, route))
            && routeView(concurrentUnfed, 'recurring') === routeView(recurringUnfed, 'recurring');
        const trajectories = [independent.scheduled, independent.movement, independent.recurring, concurrentUnfed].every((rt) => json(rt.positions) === json(concurrent.positions));
        const terminatedReasons = [...new Set(concurrent.trace.filter((entry) => entry.type === 'terminated').map((entry) => entry.reason))];
        const otherDiagnostics = concurrent.trace.filter((entry) => !['resolved', 'terminated'].includes(entry.type));
        const lastSeq = concurrent.resolver._nextSeq - 1; // white-box read: total arms
        const accounted = [...concurrent.trace.filter((entry) => ['resolved', 'terminated'].includes(entry.type)).map((entry) => entry.seq),
            ...concurrent.resolver.inspectPending().map((record) => record.seq)].sort((a, b) => a - b);
        const everySeqOnce = json(accounted) === json(Array.from({ length: lastSeq }, (_, index) => index + 1));
        const seqRoutes = concurrent.resolved().map((entry) => [entry.seq, ROUTE_OF_MOMENT[entry.momentId]]);
        const perStepOrdered = Object.values(Object.groupBy(concurrent.resolved(), (entry) => entry.step)).every((group) => group.every((entry, index) => index === 0 || entry.seq > group[index - 1].seq));
        evidence.concurrent = { resolved: project(concurrent.resolved()), seqRoutes, terminatedReasons, lastSeq };
        check(sameRoutes && unfedScheduledMovement && trajectories && json(terminatedReasons) === json(['superseded'])
            && otherDiagnostics.length === 0 && everySeqOnce && perStepOrdered && concurrent.resolved().length === 8,
            `D02 all three routes in one World resolve exactly as each did alone (per-route diagnostics, state changes and Observations identical apart from shared seq numbering); the player trajectory is identical in every run; no route steals, cancels, orphans or reorders another's moment (only shell siblings are superseded; all ${lastSeq} seqs accounted for once); feeding changes only the recurring route`,
            json({ sameRoutes, unfedScheduledMovement, trajectories, terminatedReasons, otherDiagnostics, everySeqOnce, seqRoutes }));
    }

    // ---- D03: ordering battery ---------------------------------------------
    const arrivalStep = (() => {
        const rt = makeRuntime();
        rt.apply(fireAt(rt.world, POS.target));
        while (rt.resolved().length === 0 && rt.steps < 400) rt.step();
        return rt.resolved()[0].step;
    })();
    function orderingRun(order) {
        const S = arrivalStep;
        const x0 = POS.strike.x + 24 + (S - 1) * STRIDE + STRIDE / 2;
        const rt = makeRuntime({ kind: 'play', map: fixtureMap({ playerSpawn: { x: x0, y: POS.strike.y } }) });
        const engine = rt.engine;
        const log = [];
        const push = (text) => log.push({ step: rt.steps + (rt.inStep ? 1 : 0), text });
        const wrap = (owner, method, before, after) => {
            const original = owner[method].bind(owner);
            owner[method] = (...args) => { before?.(...args); try { return original(...args); } finally { after?.(...args); } };
        };
        wrap(engine.actionSystem, 'update', () => push('phase:action'));
        wrap(engine.movementSystem, 'update', () => push('phase:movement'), () => {
            for (const outcome of engine.movementSystem._outcomes) push(`movement:recorded ${outcome.entityId} ${outcome.fact}`); // read-only peek
            push(`movement:player-distance ${distance(rt.player.position, POS.strike).toFixed(3)}`);
        });
        wrap(engine.world, 'update', () => push('phase:timers'));
        const take = engine.movementSystem.takeOutcomes.bind(engine.movementSystem);
        engine.movementSystem.takeOutcomes = () => { const list = take(); for (const outcome of list) push(`r3:handed ${outcome.entityId} ${outcome.fact}`); return list; };
        wrap(rt.resolver, 'resolveStep', () => push('phase:resolve'), () => push('phase:end'));
        const schedule = engine.world.scheduleAfter.bind(engine.world);
        engine.world.scheduleAfter = (delay, callback) => {
            const seq = rt.resolver._nextSeq - 1; // white-box: the seq being armed
            return schedule(delay, () => { push(`timer:fired seq=${seq}`); callback(); });
        };
        engine.eventBus.on('entity:stateChanged', ({ entityId, previous, next }) => push(`event:stateChanged ${entityId} ${previous}->${next}`));
        engine.eventBus.on('entity:removed', ({ entityId }) => push(`event:removed ${entityId}`));
        rt.observation.subscribe('world', (record) => push(record.type === 'world.moment.resolved'
            ? `obs:world.moment.resolved ${record.entityId} ${record.momentId} ${record.trigger} ${record.outcome}`
            : `obs:world/${record.type} ${record.entityId}${record.next ? ` ${record.next}` : ''}`));
        const arm = {
            recurring: () => rt.apply([armAfter('fish-hunger', 'fish-1', (S - 0.5) * DT, { cause: 'ordering' })]),
            movement: () => rt.apply(fireAt(rt.world, POS.target, { cause: 'ordering' })),
            scheduled: () => rt.apply([armAfter('dojo-strike', 'strike-a', (S - 0.5) * DT, { cause: 'ordering' })]),
            probe: () => rt.apply([armAfter('echo-arm', 'm1', (S - 0.5) * DT, { cause: 'ordering' })]),
        };
        for (const name of order) arm[name]();
        rt.move(10, POS.strike.y);
        rt.step(S - 1);
        const before = distance(rt.player.position, POS.strike);
        rt.step();
        const pendingAfterS = rt.resolver.inspectPending().map((record) => [record.seq, record.momentId, record.subjectId, record.armedStep, record.armedBy, record.state]);
        rt.step();
        rt.stop();
        const stepLog = (step) => log.filter((entry) => entry.step === step).map((entry) => entry.text);
        return { S, before, logS: stepLog(S), logNext: stepLog(S + 1), pendingAfterS, trace: rt.trace, resolved: rt.resolved() };
    }
    {
        const A = orderingRun(['recurring', 'movement', 'scheduled', 'probe']);
        const B = orderingRun(['scheduled', 'movement', 'probe', 'recurring']);
        const skeleton = (entries) => entries.filter((text) => /^(phase:|timer:|r3:handed|movement:recorded|obs:world\.moment)/.test(text));
        const expectA = [
            'phase:action', 'phase:movement', `movement:recorded ${SHELL_ID} ARRIVED`, 'phase:timers',
            'timer:fired seq=1', 'timer:fired seq=4', 'timer:fired seq=5', `r3:handed ${SHELL_ID} ARRIVED`, 'phase:resolve',
            'obs:world.moment.resolved fish-1 fish-hunger time met',
            `obs:world.moment.resolved ${SHELL_ID} shell-landed ARRIVED met`,
            'obs:world.moment.resolved strike-a dojo-strike time met',
            'obs:world.moment.resolved m1 echo-arm time met',
            'phase:end',
        ];
        const expectB = [
            'phase:action', 'phase:movement', `movement:recorded ${SHELL_ID} ARRIVED`, 'phase:timers',
            'timer:fired seq=1', 'timer:fired seq=4', 'timer:fired seq=5', `r3:handed ${SHELL_ID} ARRIVED`, 'phase:resolve',
            'obs:world.moment.resolved strike-a dojo-strike time met',
            `obs:world.moment.resolved ${SHELL_ID} shell-landed ARRIVED met`,
            'obs:world.moment.resolved m1 echo-arm time met',
            'obs:world.moment.resolved fish-1 fish-hunger time met',
            'phase:end',
        ];
        // Each resolution's consequence records sit between the previous
        // resolution Observation and its own.
        const groups = (entries) => {
            const result = [];
            let current = [];
            let started = false;
            for (const text of entries) {
                if (text === 'phase:resolve') { started = true; continue; }
                if (!started || text === 'phase:end') continue;
                if (text.startsWith('obs:world.moment.resolved')) { result.push({ resolved: text, before: current }); current = []; } else current.push(text);
            }
            return result;
        };
        // Within one consequence the Map PLAY stateChanged Observation is
        // recorded by a listener registered before this page's event log.
        const gA = groups(A.logS);
        const consequencesOk = gA.length === 4
            && json(gA[0].before) === json(['obs:world/stateChanged fish-1 PECKISH', 'event:stateChanged fish-1 FED->PECKISH'])
            && json(gA[1].before) === json(['obs:world/stateChanged target-1 HIT', 'event:stateChanged target-1 STANDING->HIT',
                'obs:world/stateChanged sling-1 READY', 'event:stateChanged sling-1 FIRING->READY', `event:removed ${SHELL_ID}`])
            && json(gA[2].before) === json(['obs:world/stateChanged player BRUISED', 'event:stateChanged player IDLE->BRUISED', 'obs:world/stateChanged strike-a STRUCK', 'event:stateChanged strike-a IDLE->STRUCK'])
            && json(gA[3].before) === json(['obs:world/stateChanged m1 ECHOED', 'event:stateChanged m1 IDLE->ECHOED']);
        const resolvedSeqsS = A.resolved.filter((entry) => entry.step === A.S).map((entry) => entry.seq);
        const supersededS = A.trace.find((entry) => entry.type === 'terminated' && entry.reason === 'superseded');
        const armedInS = json(A.pendingAfterS) === json([[6, 'fish-hunger', 'fish-1', A.S, 'moment:1', 'PENDING'], [7, 'plain', 'm2', A.S, 'moment:5', 'PENDING']]);
        const nextSkeleton = skeleton(A.logNext);
        const nextOk = json(nextSkeleton) === json(['phase:action', 'phase:movement', 'phase:timers', 'timer:fired seq=7', 'phase:resolve', 'obs:world.moment.resolved m2 plain time met', 'phase:end']);
        const lastDistance = Number(A.logS.find((text) => text.startsWith('movement:player-distance')).split(' ')[1]);
        evidence.ordering = { S: A.S, playerDistanceBefore: Number(A.before.toFixed(3)), playerDistanceAtS: lastDistance, A: { step: A.logS, next: A.logNext, pendingAfterS: A.pendingAfterS }, B: { step: B.logS } };
        check(json(skeleton(A.logS)) === json(expectA) && json(skeleton(B.logS)) === json(expectB) && consequencesOk
            && A.before > 24 && lastDistance <= 24 && json(resolvedSeqsS) === json([1, 2, 4, 5]) && supersededS?.seq === 3 && supersededS.step === A.S
            && armedInS && nextOk,
            `D03 one step (${A.S}) pins the order: Action → Movement (player crosses into the strike lane, ${A.before.toFixed(2)} → ${lastDistance.toFixed(2)}; shell records ARRIVED) → World timers (seqs 1, 4, 5 fire) → R3 resolves 1, 2, 4, 5 by arming order (3 superseded), each consequence recorded before its own world.moment.resolved; reversing the arming order reverses resolution order; moments armed by consequences (seqs 6, 7) wait, 7 resolving in step ${A.S + 1}`,
            json({ skeletonA: skeleton(A.logS), skeletonB: skeleton(B.logS), gA, resolvedSeqsS, pendingAfterS: A.pendingAfterS, nextSkeleton }));
    }

    // ---- D04: Observation battery ------------------------------------------
    const playNormal = runScript(makeRuntime({ kind: 'play', renderFrames: true }), compose(ALL_ROUTES));
    playNormal.stop();
    {
        const records = playNormal.resolvedObservations();
        const resolvedDiagnostics = playNormal.resolved();
        const oneEach = records.length === resolvedDiagnostics.length
            && records.every((record, index) => record.entityId === resolvedDiagnostics[index].subjectId && record.momentId === resolvedDiagnostics[index].momentId
                && record.trigger === resolvedDiagnostics[index].trigger && record.outcome === resolvedDiagnostics[index].outcome);
        const triggers = [...new Set(records.map((record) => record.trigger))].sort();
        const outcomes = [...new Set(records.map((record) => record.outcome))].sort();
        const shapeOk = records.every((record) => json(Object.keys(record).sort()) === json(['category', 'entityId', 'momentId', 'outcome', 'timestamp', 'trigger', 'type'])
            && record.category === 'world' && typeof record.entityId === 'string' && ALL_DEFINITIONS.some((definition) => definition.id === record.momentId));
        // Consequence Observations stay distinct records, before their resolution.
        const worldRecords = playNormal.observed.map(({ record }) => record).filter((record) => record.category === 'world');
        let distinct = true;
        let cursor = 0;
        for (const [index, entry] of resolvedDiagnostics.entries()) {
            const at = worldRecords.indexOf(records[index]);
            const window = worldRecords.slice(cursor, at);
            for (const consequence of entry.consequences.filter((c) => c.type === 'changeEntityState' && !entry.missingTargets.includes(c.targetId))) {
                if (!window.some((record) => record.type === 'stateChanged' && record.entityId === consequence.targetId)) distinct = false;
            }
            cursor = at + 1;
        }
        distinct = distinct && worldRecords.every((record) => (record.type === 'world.moment.resolved') === ('momentId' in record) && !(record.type === 'world.moment.resolved' && ('next' in record || 'previous' in record)));

        // Subscriber count and tampering subscribers never change resolution.
        const traceOf = (rt) => json({ trace: rt.trace, world: serializeWorld(rt.world), events: rt.events });
        const control = traceOf(concurrent);
        const counts = [];
        const sameAcrossSubscribers = [0, 1, 5].every((subscribers) => {
            const rt = runScript(makeRuntime({ subscribers }), compose(ALL_ROUTES));
            counts.push(rt.resolvedObservations().length);
            return traceOf(rt) === control;
        }) && traceOf(runScript(makeRuntime({ observe: false }), compose(ALL_ROUTES))) === control;
        const tampered = runScript(makeRuntime({ prepare: ({ engine }) => {
            const observation = new ObservationSystem();
            observation.subscribe('world', (record) => {
                if (record.type !== 'world.moment.resolved') return;
                record.outcome = 'tampered'; record.entityId = 'ghost'; record.momentId = 'nope'; record.trigger = 'STEP';
            });
            engine.worldMoments.observationSystem = observation;
        }, observe: false }), compose(ALL_ROUTES));
        const tamperIgnored = traceOf(tampered) === control;

        // Duplicate, stale and unclaimed announcements in mixed activity.
        const adversarial = makeRuntime();
        const take = adversarial.engine.movementSystem.takeOutcomes.bind(adversarial.engine.movementSystem);
        adversarial.engine.movementSystem.takeOutcomes = () => {
            const list = take();
            if (adversarial.steps + 1 === 346) {
                const shell = adversarial.world.getEntity(SHELL_ID);
                list.push({ entity: shell, entityId: shell.id, fact: 'ARRIVED' }, { entity: shell, entityId: shell.id, fact: 'BLOCKED' });
            }
            return list;
        };
        runScript(adversarial, compose(ALL_ROUTES, { extra: {
            10: [(rt) => rt.apply([{ type: 'spawnEntity', factory: () => createEntity({ id: 'drifter', type: 'r3-test-body', position: { x: 500, y: 300 },
                components: { movement: { speed: 130, target: { x: 560, y: 300 }, arrivalRadius: 2, announcesOutcome: true } } }) }])],
            50: [(rt) => rt.apply([armAfter('plain', 'm3', 1, { cause: 'adversarial' })])],
            55: [(rt) => rt.apply([{ type: 'removeEntity', targetId: 'm3' }])],
            100: [(rt) => rt.resolver._announced.add(rt.resolved().find((entry) => entry.momentId === 'shell-landed').seq)], // white-box duplicate announcement
        } }));
        const aRecords = adversarial.resolvedObservations();
        const aResolved = adversarial.resolved();
        const stale = adversarial.trace.filter((entry) => entry.type === 'stale-announcement');
        const unclaimed = adversarial.trace.filter((entry) => entry.type === 'unclaimed-movement-outcome');
        const orphaned = adversarial.trace.filter((entry) => entry.reason === 'orphaned');
        const supersededSeqs = adversarial.trace.filter((entry) => entry.reason === 'superseded').map((entry) => entry.seq);
        const resolvedSeqs = aResolved.map((entry) => entry.seq);
        const duplicateSeq = stale[0]?.seq;
        const adversarialOk = aRecords.length === aResolved.length
            && new Set(resolvedSeqs).size === resolvedSeqs.length
            && resolvedSeqs.filter((seq) => seq === duplicateSeq).length === 1
            && !resolvedSeqs.some((seq) => orphaned.some((entry) => entry.seq === seq) || supersededSeqs.includes(seq))
            && aRecords.every((record, index) => record.momentId === aResolved[index].momentId && record.entityId === aResolved[index].subjectId)
            && json(stale.map((entry) => entry.step)) === json([101, 50 + stepsUntilDue(1)])
            && json(unclaimed.map((entry) => [entry.entityId, entry.fact])) === json([['drifter', 'ARRIVED'], [SHELL_ID, 'BLOCKED']])
            && orphaned.length === 1 && orphaned[0].step === 56 && supersededSeqs.length === 2;

        evidence.observation = { count: records.length, triggers, outcomes, counts, stale: stale.map((entry) => [entry.step, entry.seq]), unclaimed: unclaimed.map((entry) => [entry.step, entry.entityId, entry.fact]), orphaned: orphaned.map((entry) => [entry.step, entry.seq]), supersededSeqs };
        check(oneEach && json(triggers) === json(['ARRIVED', 'BLOCKED', 'time']) && json(outcomes) === json(['met', 'unmet']) && shapeOk && distinct
            && sameAcrossSubscribers && counts.every((count) => count === 8) && tamperIgnored && adversarialOk,
            `D04 across mixed routes in Map PLAY: exactly one world.moment.resolved per resolution (${records.length}), trigger ∈ time|ARRIVED|BLOCKED, outcome ∈ met|unmet, identity fields only, consequence stateChanged records distinct and earlier; 0/1/5 subscribers, no ObservationSystem, or a subscriber rewriting delivered records leave resolution identical; duplicate, stale (orphaned timer), unclaimed and superseded announcements produce no resolution Observation`,
            json({ oneEach, triggers, outcomes, shapeOk, distinct, sameAcrossSubscribers, counts, tamperIgnored, adversarialOk, stale, unclaimed, orphaned, supersededSeqs }));
    }

    // ---- D05: PLAY / STOP × 10 ---------------------------------------------
    {
        const harness = makePlay(fixtureMap());
        const authoredBefore = harness.authoredBytes();
        const authoredCount = harness.authoredCount();
        const kinds = ['scheduled', 'movement', 'recurring', 'mixed', 'scheduled', 'movement', 'recurring', 'mixed', 'mixed', 'mixed'];
        const details = [];
        let ok = true;
        for (const kind of kinds) {
            const play = harness.start();
            const resolver = play.engine.worldMoments;
            const freshStates = ['sling-1', 'tank-1', 'fish-1', 'strike-a', 'target-1'].map((id) => play.world.getEntity(id).state);
            const fresh = resolver.inspectPending().length === 0 && resolver.getDiagnostics().length === 0
                && [...play.world.allEntities()].length === authoredCount && ![...play.world.allEntities()].some((entity) => entity.type === 'r3-test-shell')
                && json(freshStates) === json(['READY', 'DARK', 'FED', 'IDLE', 'STANDING']);
            let disposed = null;
            const originalDispose = resolver.dispose.bind(resolver);
            resolver.dispose = () => (disposed = originalDispose());
            let lateResolutions = 0;
            let stopped = false;
            const originalResolve = resolver._resolve.bind(resolver);
            resolver._resolve = (record) => { if (stopped) lateResolutions++; return originalResolve(record); };
            const lateRecords = [];
            play.observation.subscribe('world', (record) => { if (stopped && record.type === 'world.moment.resolved') lateRecords.push(record); });
            const intent = (interactionId, targetId) => play.engine.intentSystem.setIntent('player', { type: 'interact', targetId, interactionId });
            let firstSeq = null;
            const noteFirst = () => { firstSeq ??= resolver.inspectPending()[0]?.seq ?? null; };
            if (kind === 'scheduled') { intent('r3-test-bow', 'sensei-1'); harness.step(1); noteFirst(); harness.step(30); }
            if (kind === 'movement') { intent('r3-test-release', 'sling-1'); harness.step(1); noteFirst(); harness.step(20); }
            if (kind === 'recurring') { intent('r3-test-switch-on', 'tank-1'); harness.step(1); noteFirst(); harness.step(D6 + 40); }
            if (kind === 'mixed') {
                intent('r3-test-switch-on', 'tank-1'); harness.step(1); noteFirst(); harness.step(D6);
                intent('r3-test-bow', 'sensei-1'); harness.step(1);
                intent('r3-test-release', 'sling-1'); harness.step(20);
            }
            const pendingBefore = resolver.inspectPending().map((record) => record.trigger);
            const oldEngine = play.engine;
            const oldWorld = play.world;
            const statesAtStop = json([...oldWorld.allEntities()].map((entity) => [entity.id, entity.state]));
            play.stop();
            stopped = true;
            const pendingAfter = resolver.inspectPending().length;
            for (let i = 0; i < 600; i++) oldEngine.update(DT);
            const statesAfter = json([...oldWorld.allEntities()].map((entity) => [entity.id, entity.state]));
            const authoredNow = harness.authoredBytes();
            const row = { kind, pendingBefore, stopped: disposed?.stopped, pendingAfter, lateResolutions, lateRecords: lateRecords.length, firstSeq, fresh };
            details.push(row);
            const expectedPending = { scheduled: 1, movement: 2, recurring: 1, mixed: 4 }[kind];
            if (!fresh || firstSeq !== 1 || pendingBefore.length !== expectedPending || disposed?.stopped !== expectedPending || pendingAfter !== 0
                || lateResolutions !== 0 || lateRecords.length !== 0 || statesAfter !== statesAtStop || authoredNow !== authoredBefore || authoredNow.includes('r3-test-shell')) ok = false;
        }
        evidence.playStop = details;
        check(ok && details.length === 10,
            'D05 ten PLAY/STOP cycles, stopping with a strike pending, a shell in flight, a hunger chain mid-recurrence, or all of them at once: every pending moment ends as stopped, nothing remains pending, 600 more steps of the old runtime apply no consequence and emit no Observation, each fresh PLAY starts clean (authored states, no shell, seq 1), and authored bytes never change',
            json(details));
    }

    // ---- D06: save / reload integration ------------------------------------
    {
        const map = fixtureMap();
        const bytes1 = json(serializeWorld(buildWorldFromMapData(map).world));
        const bytes2 = json(serializeWorld(buildWorldFromMapData(JSON.parse(bytes1)).world));
        const definitionsKept = json(JSON.parse(bytes1).worldMomentDefinitions) === json(ALL_DEFINITIONS);
        const legacyKeys = ['formatVersion', 'size', 'tiles', 'playerSpawn', 'entities', 'sceneId', 'sceneDefinition', 'particleDefinitions', 'manaicDefinition', 'eyePerformanceDefinition', 'compounds'];
        const legacy = serializeWorld(buildWorldFromMapData(fixtureMap({ definitions: null })).world);
        const emptied = serializeWorld(buildWorldFromMapData(fixtureMap({ definitions: [] })).world);

        // Mid-run runtime snapshots: strike pending (345) and shell in flight + chain mid-recurrence (370).
        const live = makeRuntime();
        runScript(live, compose(ALL_ROUTES), 345);
        const pendingAt345 = live.resolver.inspectPending().map((record) => record.momentId);
        const snapshot345 = json(serializeWorld(live.world));
        runScript(live, compose(ALL_ROUTES), 370);
        const pendingAt370 = live.resolver.inspectPending().map((record) => record.momentId);
        const snapshot370 = json(serializeWorld(live.world));
        const runtimeFree = (text) => !/"seq"|"dueSimTime"|"armedBy"|"armedStep"|"pending"|"announcesOutcome"|"target"\s*:\s*\{/.test(text);
        const reloadRuns = [snapshot345, snapshot370].map((text) => {
            const { world } = buildWorldFromMapData(JSON.parse(text));
            const engine = new Engine(world);
            let resolutions = 0;
            engine.worldMoments.observationSystem = { emit: (record) => { if (record.type === 'world.moment.resolved') resolutions++; } };
            const pending = engine.worldMoments.inspectPending().length;
            const shell = world.getEntity(SHELL_ID);
            const before = json([...world.allEntities()].map((entity) => [entity.id, entity.state]));
            let outcomes = 0;
            for (let i = 0; i < 1200; i++) { engine.update(DT); outcomes += engine.movementSystem.takeOutcomes().length; }
            return { pending, resolutions, outcomes, shellTarget: shell ? shell.components.movement.target : 'absent', unchanged: before === json([...world.allEntities()].map((entity) => [entity.id, entity.state])) };
        });
        // Map PLAY with a shell in flight leaves the authored map untouched; PLAY from the reloaded map starts at authored truth.
        const harness = makePlay(JSON.parse(bytes1));
        const authoredBefore = harness.authoredBytes();
        const play = harness.start();
        const startClean = play.engine.worldMoments.inspectPending().length === 0
            && json(['sling-1', 'tank-1', 'fish-1', 'strike-a'].map((id) => play.world.getEntity(id).state)) === json(['READY', 'DARK', 'FED', 'IDLE']);
        play.engine.intentSystem.setIntent('player', { type: 'interact', targetId: 'sling-1', interactionId: 'r3-test-release' });
        harness.step(20);
        play.stop();
        const authoredAfter = harness.authoredBytes();

        // The real Map editor path: map.html → main.js → MapSerializer / PlayMode.
        const iframe = document.createElement('iframe');
        iframe.src = `../map.html?r3-gate-d=${Date.now()}`;
        document.body.appendChild(iframe);
        await new Promise((resolve) => iframe.addEventListener('load', resolve, { once: true }));
        const win = iframe.contentWindow;
        for (let i = 0; i < 150 && !win.__cyclopsMap; i++) await new Promise((resolve) => win.setTimeout(resolve, 20));
        const api = win.__cyclopsMap;
        const editorMap = fixtureMap({ markerType: 'workshop-repair-far-pier', gateType: 'workshop-repair-far-pier' });
        api.loadMap(structuredClone(editorMap));
        const editorBytes = json(api.serializeCurrent());
        api.loadMap(JSON.parse(editorBytes));
        const editorRoundTrip = json(api.serializeCurrent()) === editorBytes && json(JSON.parse(editorBytes).worldMomentDefinitions) === json(ALL_DEFINITIONS);
        iframe.remove();

        evidence.saveReload = { pendingAt345, pendingAt370, reloadRuns, bytes: bytes1.length };
        check(bytes1 === bytes2 && definitionsKept && json(Object.keys(legacy)) === json(legacyKeys) && !('worldMomentDefinitions' in emptied)
            && pendingAt345.length === 4 && pendingAt370.length === 3 && runtimeFree(snapshot345) && runtimeFree(snapshot370)
            && reloadRuns.every((r) => r.pending === 0 && r.resolutions === 0 && r.outcomes === 0 && r.unchanged)
            && reloadRuns[1].shellTarget === null
            && startClean && authoredAfter === authoredBefore && !authoredAfter.includes('r3-test-shell') && editorRoundTrip,
            'D06 a Map carrying all three routes\' definitions (non-default values) round-trips byte-identically, also through the real Map editor; maps without definitions keep the legacy key shape; runtime snapshots taken mid-strike, mid-flight and mid-chain carry no pending moment, no shell destination and no chain position, and reloaded they never resume (an inert shell, 0 resolutions in 20 s); PLAY never writes runtime shells into the authored map and starts from authored truth',
            json({ bytes: bytes1 === bytes2, definitionsKept, pendingAt345, pendingAt370, reloadRuns, startClean, editorRoundTrip }));
    }

    // ---- D07: runtime identity stress under mixed activity ------------------
    {
        const spawnMarker = (id, position, state) => ({ type: 'spawnEntity', factory: () => createEntity({ id, type: 'r3-test-marker', position: { ...position }, state, tags: ['r3-test-marker'], components: { renderable: { shape: 'circle', radius: 10 } } }) });
        const dueAt = (index, step) => (step - index - 0.5) * DT; // armed before step index+1, due at `step`
        const stress = (fishOrphanStep, unrelatedOnly = false) => {
            const unrelated = {
                5: [(rt) => rt.apply([armAfter('plain', 'm1', dueAt(5, 61), { cause: 'unrelated' })])],
                6: [(rt) => rt.apply([armAfter('plain', 'm2', dueAt(6, 31), { cause: 'unrelated' })])],
                7: [(rt) => rt.apply([armAfter('plain', 'm3', dueAt(7, fishOrphanStep ?? 600), { cause: 'unrelated' })])],
                90: [(rt) => rt.apply([armAfter('plain', 'm1', dueAt(90, 101), { cause: 'unrelated' })])],
            };
            if (unrelatedOnly) return runScript(makeRuntime(), unrelated, 1300);
            const swaps = {
                30: [(rt) => {
                    rt.apply([{ type: 'removeEntity', targetId: SHELL_ID }, ...fireAt(rt.world, POS.target, { cause: 'reload', id: SHELL_ID })]);
                    rt.windows.shellSwap = rt.resolver.inspectPending().filter((record) => record.subjectId === SHELL_ID).map((record) => [record.seq, record.subjectBound]);
                }],
                60: [(rt) => rt.apply([{ type: 'removeEntity', targetId: 'strike-a' }])],
                100: [(rt) => rt.apply([spawnMarker('strike-a', POS.strike, 'IDLE')])],
                420: [(rt) => rt.apply(fireAt(rt.world, POS.fish, { landedMoment: 'shell-nets-fish', cause: 'lob' }))],
                600: [(rt) => rt.apply([spawnMarker('fish-1', POS.fish, 'FED')])],
                800: [actSwitchOn],
            };
            const merged = { ...unrelated };
            for (const [index, fns] of Object.entries(swaps)) (merged[index] ??= []).push(...fns);
            const rt = makeRuntime();
            rt.windows = {};
            return runScript(rt, compose(ALL_ROUTES, { extra: merged }), 1300);
        };
        const dry = stress(null);
        const netted = dry.resolved().find((entry) => entry.momentId === 'shell-nets-fish');
        const fishOrphanStep = (netted?.step ?? 0) + 1;
        const rt = stress(fishOrphanStep);
        const control = stress(fishOrphanStep, true);
        const terminated = rt.trace.filter((entry) => entry.type === 'terminated');
        const orphaned = terminated.filter((entry) => entry.reason === 'orphaned').map((entry) => [entry.step, entry.seq, entry.momentId, entry.subjectId]);
        const resolvedBy = (momentId) => rt.resolved().filter((entry) => entry.momentId === momentId).map((entry) => [entry.step, entry.seq, entry.trigger, entry.outcome]);
        const orphanSeqs = new Set(orphaned.map((row) => row[1]));
        const neverResolvedOrphans = !rt.resolved().some((entry) => orphanSeqs.has(entry.seq));
        const strikes = resolvedBy('dojo-strike');
        const landed = resolvedBy('shell-landed');
        const netting = resolvedBy('shell-nets-fish');
        const fish = resolvedBy('fish-hunger');
        const replacementChainFirst = rt.trace.find((entry) => entry.type === 'resolved' && entry.momentId === 'fish-hunger' && entry.step > 600);
        const unrelatedView = (session) => json(session.resolved().filter((entry) => entry.momentId === 'plain').map((entry) => [entry.step, entry.subjectId, entry.outcome]));
        const stale = rt.trace.filter((entry) => entry.type === 'stale-announcement').map((entry) => [entry.step, entry.seq]);
        evidence.identity = { orphaned, strikes, landed, netting, fish, stale, shellSwap: rt.windows.shellSwap, unrelated: JSON.parse(unrelatedView(rt)) };
        const strikeOrphan = orphaned.find((row) => row[2] === 'dojo-strike');
        const shellOrphans = orphaned.filter((row) => row[3] === SHELL_ID && row[0] === 31);
        const fishOrphan = orphaned.find((row) => row[2] === 'fish-hunger');
        check(strikeOrphan?.[0] === 61 && stale.some((row) => row[0] === S25 && row[1] === strikeOrphan[1])
            && json(strikes.map((row) => [row[0], row[3]])) === json([[200 + S25, 'unmet']]) && strikes[0][1] > strikeOrphan[1]
            && shellOrphans.length === 2 && json(rt.windows.shellSwap?.map((row) => row[1])) === json([false, false, true, true])
            && landed.length === 1 && landed[0][3] === 'met' && !shellOrphans.some((row) => row[1] === landed[0][1])
            && netting.length === 1 && netting[0][3] === 'met' && fishOrphan?.[0] === fishOrphanStep
            && fish.length >= 2 && fish[0][0] === 2 + D6 && replacementChainFirst?.step === 800 + D6 && replacementChainFirst.seq > fishOrphan[1]
            && neverResolvedOrphans && unrelatedView(rt) === unrelatedView(control) && JSON.parse(unrelatedView(rt)).length === 4,
            `D07 under mixed activity, removed subjects never pass a pending moment to a replacement with the same id: strike-a removed before its strike (orphaned at 61, stale timer at ${S25}) and replaced later; the in-flight shell swapped for a new shell-1 inside one window (old ARRIVED/BLOCKED orphaned, the new instance resolves only its own); fish-1 netted by another route's consequence (orphaned at ${fishOrphanStep}) and replaced (its own chain starts only from its own switch-on); unrelated moments on m1-m3, including ones due in the orphaning steps, resolve exactly as in a quiet run`,
            json({ orphaned, strikes, landed, netting, fish: fish.slice(0, 4), stale, shellSwap: rt.windows.shellSwap, unrelated: unrelatedView(rt), control: unrelatedView(control) }));
    }

    // ---- D08: pending-limit integration -------------------------------------
    {
        const limitRun = () => {
            const rt = makeRuntime();
            runScript(rt, { 0: [actSwitchOn], 1: [actRelease], 2: [actBow] }, 3); // fish, shell ARRIVED/BLOCKED, strike
            for (let i = 1; i <= 28; i++) rt.apply([armAfter('plain', `extra-${i}`, 30 + i * 0.25, { cause: 'fill' })]);
            const full = json(rt.resolver.inspectPending().map((record) => [record.seq, record.momentId, record.subjectId, record.trigger]));
            const warnings = captureWarnings(() => {
                rt.apply([armAfter('plain', 'extra-29', 5, { cause: 'overflow' })]);
                rt.apply([{ type: 'spawnEntity', factory: () => createEntity({ id: 'runner', type: 'r3-test-body', position: { x: 500, y: 300 },
                    components: { movement: { speed: 130, target: { x: 600, y: 300 }, arrivalRadius: 2, announcesOutcome: true } } }) },
                { type: 'armWorldMoment', momentId: 'plain', subjectId: 'runner', on: 'ARRIVED', cause: 'overflow' }]);
                rt.act('r3-test-switch-on', 'tank-1'); // third overflow via the interaction path (fish already pending → already-pending first)
                rt.step();
            }).messages;
            const afterReject = json(rt.resolver.inspectPending().map((record) => [record.seq, record.momentId, record.subjectId, record.trigger]));
            // Let the shell and the strike resolve, refill to 32, and let the
            // hunger moment resolve at the limit: it frees its own slot first.
            runScript(rt, {}, 2 + S25 + 5);
            const freed = rt.resolver.inspectPending().length;
            for (let i = 29; i < 29 + (MAX_PENDING_WORLD_MOMENTS - freed); i++) rt.apply([armAfter('plain', `extra-${i}`, 40, { cause: 'refill' })]);
            const beforeFish = rt.resolver.inspectPending().length;
            runScript(rt, {}, D6 + 2);
            const fishNext = rt.resolver.inspectPending().find((record) => record.momentId === 'fish-hunger');
            const afterFish = rt.resolver.inspectPending().length;
            const lateWarnings = captureWarnings(() => rt.apply([armAfter('plain', 'm1', 1, { cause: 'late' })])).messages;
            const rejections = rt.trace.filter((entry) => entry.type === 'rejected-arm').map((entry) => [entry.step, entry.reason, entry.momentId, entry.subjectId]);
            return { rt, full, afterReject, freed, beforeFish, afterFish, fishNext, rejections, warnings: warnings.length + lateWarnings.length };
        };
        const first = limitRun();
        const second = limitRun();
        // STOP clears a full mixed set in Map PLAY.
        const harness = makePlay(fixtureMap());
        const play = harness.start();
        let disposed = null;
        const resolver = play.engine.worldMoments;
        const originalDispose = resolver.dispose.bind(resolver);
        resolver.dispose = () => (disposed = originalDispose());
        play.engine.intentSystem.setIntent('player', { type: 'interact', targetId: 'tank-1', interactionId: 'r3-test-switch-on' });
        harness.step();
        play.engine.intentSystem.setIntent('player', { type: 'interact', targetId: 'sling-1', interactionId: 'r3-test-release' });
        harness.step();
        play.engine.intentSystem.setIntent('player', { type: 'interact', targetId: 'sensei-1', interactionId: 'r3-test-bow' });
        harness.step();
        for (let i = 1; i <= 28; i++) play.engine.effectSystem.apply([armAfter('plain', `extra-${i}`, 30)]);
        const fullInPlay = resolver.inspectPending().length;
        play.stop();
        const { rt } = first;
        const resolvedKinds = rt.resolved().map((entry) => [entry.momentId, entry.trigger]);
        evidence.pendingLimit = { rejections: first.rejections, freed: first.freed, beforeFish: first.beforeFish, afterFish: first.afterFish, fishNext: first.fishNext && [first.fishNext.seq, first.fishNext.armedBy], stoppedInPlay: disposed?.stopped };
        check(JSON.parse(first.full).length === 32 && first.full === first.afterReject
            && json(first.rejections.slice(0, 3).map((row) => row[1])) === json(['pending-limit', 'pending-limit', 'already-pending'])
            && first.rejections.at(-1)[1] === 'pending-limit' && first.warnings === 4
            && resolvedKinds.some(([m, t]) => m === 'shell-landed' && t === 'ARRIVED') && resolvedKinds.some(([m]) => m === 'dojo-strike')
            && first.beforeFish === 32 && first.afterFish === 32 && first.fishNext?.armedBy?.startsWith('moment:')
            && json(first.rejections) === json(second.rejections) && json(first.rt.trace) === json(second.rt.trace)
            && MAX_PENDING_WORLD_MOMENTS === 32 && fullInPlay === 32 && disposed?.stopped === 32 && resolver.inspectPending().length === 0,
            'D08 with strike, shell and hunger moments plus fillers at 32 pending, the 33rd (scheduled) and 34th (movement-reached) arms are rejected as pending-limit, deterministically and visibly, without dropping or replacing any of the 32; the shell and strike still resolve; refilled to 32, the hunger moment resolves at the limit and re-arms into its own freed slot; STOP in Map PLAY ends all 32',
            json({ full: JSON.parse(first.full).length, rejections: first.rejections, freed: first.freed, beforeFish: first.beforeFish, afterFish: first.afterFish, stopped: disposed?.stopped }));
    }

    // ---- D09: reference validation and runtime arming rejections -------------
    {
        const valid = fixtureMap();
        const original = json(valid);
        const validIssues = validateAuthoredMapData(valid);
        const at = (id) => valid.worldMomentDefinitions.findIndex((definition) => definition.id === id);
        const cases = [
            ['scheduled: missing other', (m) => { m.worldMomentDefinitions[at('dojo-strike')].check.other = 'ghost'; }, 'missing-entity', '.check.other'],
            ['scheduled: negative distance', (m) => { m.worldMomentDefinitions[at('dojo-strike')].check.distance = -5; }, 'invalid-world-moment-check', '.check'],
            ['scheduled: emitEvent outcome', (m) => { m.worldMomentDefinitions[at('dojo-strike')].met.push({ type: 'emitEvent', eventName: 'move-control:requested' }); }, 'invalid-world-moment-effect', '.met[2]'],
            ['movement: missing consequence target', (m) => { m.worldMomentDefinitions[at('shell-landed')].met[0].targetId = 'ghost'; }, 'missing-entity', '.met[0].targetId'],
            ['movement: unknown check kind', (m) => { m.worldMomentDefinitions[at('shell-impact')].check.kind = 'near'; }, 'invalid-world-moment-check', '.check'],
            ['movement: spawn outcome', (m) => { m.worldMomentDefinitions[at('shell-impact')].unmet.push({ type: 'spawnEntity' }); }, 'invalid-world-moment-effect', '.unmet[2]'],
            ['recurring: unknown re-armed moment', (m) => { m.worldMomentDefinitions[at('fish-hunger')].met[1].momentId = 'fish-hungr'; }, 'missing-world-moment', '.met[1].momentId'],
            ['recurring: after 0', (m) => { m.worldMomentDefinitions[at('fish-hunger')].unmet[1].after = 0; }, 'invalid-world-moment-effect', '.unmet[1]'],
            ['recurring: movement trigger in outcome', (m) => { m.worldMomentDefinitions[at('fish-hunger')].met[1] = { type: 'armWorldMoment', momentId: 'fish-hunger', subjectId: '@subject', on: 'ARRIVED' }; }, 'invalid-world-moment-effect', '.met[1]'],
            ['recurring: empty states', (m) => { m.worldMomentDefinitions[at('fish-hunger')].check.states = []; }, 'invalid-world-moment-check', '.check'],
            ['recurring: missing arm subject', (m) => { m.worldMomentDefinitions[at('fish-hunger')].met[1].subjectId = 'ghost'; }, 'missing-entity', '.met[1].subjectId'],
            ['duplicate id', (m) => { m.worldMomentDefinitions.push(structuredClone(m.worldMomentDefinitions[at('fish-hunger')])); }, 'duplicate-world-moment-id', '.id'],
            ['definition without id', (m) => { delete m.worldMomentDefinitions[at('plain')].id; }, 'invalid-world-moment-definitions', '.id'],
            ['not an array', (m) => { m.worldMomentDefinitions = { id: 'fish-hunger' }; }, 'invalid-world-moment-definitions', ''],
        ];
        const failed = [];
        const codesSeen = new Set();
        const loadDropped = [];
        for (const [label, mutate, code, pathSuffix] of cases) {
            const broken = structuredClone(valid);
            mutate(broken);
            const issues = validateAuthoredMapData(broken);
            const hit = issues.find((issue) => issue.code === code && issue.path.startsWith('worldMomentDefinitions') && issue.path.endsWith(pathSuffix));
            if (!hit) failed.push(`${label}: ${json(issues)}`); else codesSeen.add(code);
            // Structural faults are also dropped visibly at load, before PLAY.
            if (code !== 'missing-entity' && code !== 'missing-world-moment') {
                const { messages, result } = captureWarnings(() => buildWorldFromMapData(structuredClone(broken)).world);
                const keptIds = (result.worldMomentDefinitions ?? []).map((definition) => definition.id);
                loadDropped.push([label, messages.some((message) => message.includes('[WorldMoment]')), keptIds.length]);
                if (!messages.some((message) => message.includes('[WorldMoment]'))) failed.push(`${label}: no load warning`);
            }
        }
        // Validator behaviour with no Move Network (the fixture has none) and with one.
        const withNetwork = structuredClone(valid);
        withNetwork.worldMomentDefinitions[at('shell-landed')].check.other = 'ghost';
        withNetwork.moveNetworkDefinition = { id: 'n', initialMoveId: 'ghost-move', moves: [], links: [] };
        const both = validateAuthoredMapData(withNetwork).map((issue) => issue.code);
        const legacyIssues = validateAuthoredMapData(fixtureMap({ definitions: null }));
        // A dropped definition is visibly unavailable at runtime; a broken
        // reference that is structurally valid surfaces in diagnostics.
        const dropped = structuredClone(valid);
        dropped.worldMomentDefinitions[at('dojo-strike')].check.distance = -5;
        const droppedRt = captureWarnings(() => makeRuntime({ map: dropped })).result;
        const droppedWarn = captureWarnings(() => droppedRt.apply([armAfter('dojo-strike', 'strike-a', 1)])).messages;
        const missingTargetMap = structuredClone(valid);
        missingTargetMap.worldMomentDefinitions[at('shell-landed')].met[0].targetId = 'ghost';
        const missingRt = runScript(makeRuntime({ map: missingTargetMap }), { 1: [actRelease] }, 120);

        // Every runtime arming rejection, in one mixed session.
        const session = makeRuntime();
        runScript(session, { 0: [actSwitchOn], 1: [actRelease], 2: [actBow] }, 3);
        session.apply([{ type: 'spawnEntity', factory: () => createEntity({ id: 'idle-body', type: 'r3-test-body', position: { x: 500, y: 300 },
            components: { movement: { speed: 100, target: null, arrivalRadius: 2, announcesOutcome: true } } }) }]);
        const runtimeCases = [
            [{ momentId: 'nope', subjectId: 'strike-a', after: 1 }, 'unknown-moment'],
            [{ momentId: 'dojo-strike', subjectId: 'ghost', after: 1 }, 'subject-missing'],
            [{ momentId: 'fish-hunger', subjectId: WORLD_MOMENT_SUBJECT, after: 1 }, 'subject-token-outside-resolution'],
            [{ momentId: 'plain', subjectId: 'm1' }, 'invalid-trigger'],
            [{ momentId: 'plain', subjectId: SHELL_ID, on: 'LANDED' }, 'invalid-trigger'],
            [{ momentId: 'plain', subjectId: 'player', on: 'ARRIVED' }, 'movement-subject-not-autonomous'],
            [{ momentId: 'plain', subjectId: 'idle-body', on: 'BLOCKED' }, 'movement-attempt-inactive'],
            [{ momentId: 'plain', subjectId: 'm1', after: 0 }, 'invalid-after'],
            [{ momentId: 'dojo-strike', subjectId: 'strike-a', after: 1 }, 'already-pending'],
            [{ momentId: 'shell-landed', subjectId: SHELL_ID, on: 'ARRIVED' }, 'already-pending'],
        ];
        const runtimeFailed = [];
        for (const [effect, reason] of runtimeCases) {
            const { messages } = captureWarnings(() => session.apply([{ type: 'armWorldMoment', ...effect }]));
            if (session.trace.at(-1)?.reason !== reason || messages.length !== 1) runtimeFailed.push(`${reason}: ${json(session.trace.at(-1))}`);
        }
        session.resolver._definitions.set('raw-outcome-on', { id: 'raw-outcome-on', check: null, met: [{ type: 'armWorldMoment', momentId: 'plain', subjectId: SHELL_ID, on: 'ARRIVED' }], unmet: [] }); // white-box: normalization never lets this through
        captureWarnings(() => { session.apply([armAfter('raw-outcome-on', 'm1', 0.05)]); session.step(5); });
        const outcomeGuard = session.trace.some((entry) => entry.reason === 'outcome-movement-trigger');
        for (let i = session.resolver.inspectPending().length + 1; i <= MAX_PENDING_WORLD_MOMENTS; i++) session.apply([armAfter('plain', `extra-${i}`, 60)]);
        captureWarnings(() => session.apply([armAfter('plain', 'm3', 60)]));
        const limitGuard = session.trace.at(-1)?.reason === 'pending-limit';
        const reasons = [...new Set(session.trace.filter((entry) => entry.type === 'rejected-arm').map((entry) => entry.reason))].sort();
        evidence.validation = { codes: [...codesSeen].sort(), loadDropped, runtimeReasons: reasons, both };
        check(validIssues.length === 0 && json(valid) === original && failed.length === 0
            && json([...codesSeen].sort()) === json(['duplicate-world-moment-id', 'invalid-world-moment-check', 'invalid-world-moment-definitions', 'invalid-world-moment-effect', 'missing-entity', 'missing-world-moment'])
            && both.includes('missing-entity') && both.includes('missing-move') && legacyIssues.length === 0
            && droppedRt.world.worldMomentDefinitions.every((definition) => definition.id !== 'dojo-strike') && droppedWarn.some((m) => m.includes('unknown-moment'))
            && json(missingRt.resolved()[0]?.missingTargets) === json(['ghost'])
            && runtimeFailed.length === 0 && outcomeGuard && limitGuard && reasons.length === 10,
            'D09 the valid three-route Map validates clean and unmutated (no Move Network); each of the five R3 validator codes plus missing-entity is reproduced from every route with its path, also beside a Move Network; structural faults are also dropped with a warning at load, so their arming is visibly unknown-moment; a structurally valid broken target surfaces as missingTargets; all ten runtime arming rejections are reproduced in one mixed session',
            json({ validIssues, failed, codes: [...codesSeen], both, runtimeFailed, outcomeGuard, limitGuard, reasons }));
    }

    // ---- D10: expression independence --------------------------------------
    {
        const outcomeOf = (rt) => json({
            resolved: rt.resolved().map((entry) => [entry.step, entry.seq, entry.momentId, entry.subjectId, entry.trigger, entry.outcome, entry.consequences, entry.missingTargets]),
            terminated: rt.trace.filter((entry) => entry.type !== 'resolved'),
            observations: rt.resolvedObservations().map(stripTimestamp),
            states: rt.states(),
            positions: rt.positions,
        });
        const headless = outcomeOf(concurrent);
        const normal = outcomeOf(playNormal);
        const muted = runScript(makeRuntime({ kind: 'play', prepare: ({ play }) => play.audio.setMasterMuted(true) }), compose(ALL_ROUTES));
        muted.stop();
        const failing = runScript(makeRuntime({ kind: 'play', renderFrames: true, prepare: ({ play }) => {
            const fail = () => { throw new Error('expression failure (intentional)'); };
            play.audio.trigger = fail; play.audio.startLoop = fail; play.particles.triggerBurst = fail; play.light.fireLightning = fail;
        } }), compose(ALL_ROUTES));
        failing.stop();
        const presentationRecords = playNormal.observed.filter(({ record }) => record.category === 'presentation').length;
        check(headless === normal && normal === outcomeOf(muted) && normal === outcomeOf(failing) && presentationRecords > 0,
            `D10 the mixed three-route run gives identical resolutions, seq order, Observations, World states and player trajectory headless (no expression systems), in Map PLAY with every expression system updating each frame (${presentationRecords} presentation records), with audio muted and frames not rendered, and with audio, particles and lightning throwing`,
            json({ normal: normal.length, headless: headless.length }));
    }

    // ---- D11: R1 — Contested Resolution remains unavailable -------------------
    {
        const r1Map = (definitions) => ({
            formatVersion: 1, size: { width: 24, height: 14 }, tiles: Array.from({ length: 14 }, () => Array(24).fill('grass')),
            playerSpawn: { x: 100, y: 320 },
            entities: [
                { definition: 'r3-test-marker', id: 'wind-1', position: { x: 400, y: 100 }, initialState: 'CALM' },
                { definition: 'r3-test-marker', id: 'post-1', position: { x: 300, y: 320 }, initialState: 'IDLE' },
            ],
            sceneId: null, sceneDefinition: null, particleDefinitions: [], manaicDefinition: null, eyePerformanceDefinition: null, compounds: [],
            worldMomentDefinitions: definitions,
        });
        const R1_DEFINITIONS = [
            { id: 'gust', check: { kind: 'stateIn', states: ['CALM'] }, met: [set('@subject', 'GUSTING'), armAfter('gust', '@subject', 0.25)], unmet: [set('@subject', 'CALM'), armAfter('gust', '@subject', 0.25)] },
            { id: 'at-post', check: { kind: 'withinDistance', other: 'player', distance: 2 }, met: [set('@subject', 'REACHED'), armAfter('at-post', '@subject', 0.5)], unmet: [set('@subject', 'AWAY'), armAfter('at-post', '@subject', 0.5)] },
        ];
        const pushSquare = (withR3) => {
            const rt = makeRuntime({ map: r1Map(R1_DEFINITIONS) });
            if (withR3) rt.apply([armAfter('gust', 'wind-1', 0.25), armAfter('at-post', 'post-1', 0.5)]);
            const sent = rt.engine.intentSystem.setIntent('player', { type: 'move', position: { x: 300, y: 320 } });
            const sentJson = json(sent);
            rt.step(180);
            const arrived = { ...rt.player.position };
            const postBefore = rt.world.getEntity('post-1').state;
            // Q5 shape: the body is displaced after arrival. This direct World
            // write stands in for the probe's Spatial Commit shove (−40 px).
            rt.player.position.x -= 40;
            rt.step(600);
            const intent = rt.engine.intentSystem.getIntent('player');
            return { rt, sent, sentJson, intent, arrived, final: { ...rt.player.position }, postBefore, postAfter: rt.world.getEntity('post-1').state, resolutions: rt.resolved().length };
        };
        const a = pushSquare(true);
        const b = pushSquare(false);
        const pressureOutcomes = [
            { type: 'changeCollision', targetId: 'player', blocksMovement: true },
            { type: 'emitEvent', eventName: 'move-control:requested', payload: { x: -40 } },
            { type: 'scheduleAfter', delaySeconds: 0.1, effects: [] },
            { type: 'spawnEntity', factory: null },
            { type: 'giveItem', actorId: 'player', itemId: 'push' },
            { type: 'moveEntity', targetId: 'player', dx: -40 },
            { type: 'setPosition', targetId: 'player', x: 259 },
            { type: 'applyForce', targetId: 'player', x: -1 },
            { type: 'contribute', targetId: 'player', contribution: -40 },
            { type: 'setIntent', actorId: 'player' },
        ];
        const pressureRejected = pressureOutcomes.every((effect) => {
            const { result, messages } = captureWarnings(() => normalizeWorldMomentDefinitions([{ id: 'pressure', check: null, met: [effect], unmet: [] }]));
            const issues = validateAuthoredMapData(r1Map([{ id: 'pressure', check: null, met: [effect], unmet: [] }]));
            return result === null && messages.length === 1 && issues.some((issue) => issue.code === 'invalid-world-moment-effect');
        });
        evidence.r1 = { arrived: a.arrived, final: a.final, intent: a.intent.position, postBefore: a.postBefore, postAfter: a.postAfter, resolutions: a.resolutions };
        check(json(a.rt.positions) === json(b.rt.positions) && a.resolutions >= 60 && b.resolutions === 0
            && a.intent === a.sent && json(a.intent) === a.sentJson && Math.abs(a.arrived.x - 300) <= 2
            && a.final.x === a.arrived.x - 40 && b.final.x === a.final.x && a.intent.position.x === 300 && a.rt.player.components.movement.target === null
            && a.postBefore === 'REACHED' && a.postAfter === 'AWAY'
            && json(WORLD_MOMENT_OUTCOME_EFFECTS) === json(['changeEntityState', 'removeEntity', 'armWorldMoment']) && pressureRejected,
            `D11 R1 not solved (Push Square Q1/Q2/Q5 reproduced): with ${a.resolutions} R3 resolutions around the moving player the per-step trajectory is identical to a run without R3, Intent stays the same object; after a −40 px displacement Intent (300) and position (${a.final.x.toFixed(2)}) disagree for 600 steps — an R3 moment can read the disagreement (post AWAY) but no outcome can contribute to position; every position, collision, event, force, contribution or Intent outcome is refused by normalization and the validator`,
            json({ arrived: a.arrived, final: a.final, b: b.final, postBefore: a.postBefore, postAfter: a.postAfter, pressureRejected }));
    }

    // ---- D12: R2 — Retained Motion remains unavailable ------------------------
    {
        const rt = makeRuntime();
        runScript(rt, { 0: [actSwitchOn] }, 1); // a recurring chain keeps resolving throughout
        const body = (id, y, target, flagged) => ({ type: 'spawnEntity', factory: () => createEntity({ id, type: 'r3-test-body', position: { x: 100, y },
            components: { movement: { speed: 130, target, arrivalRadius: 2, ...(flagged ? { announcesOutcome: true } : {}) } } }) });
        rt.apply([body('roller', 240, { x: 500, y: 240 }, true), { type: 'armWorldMoment', momentId: 'plain', subjectId: 'roller', on: 'ARRIVED', cause: 'r2' }]);
        rt.apply([body('marble', 300, null, false), body('roller-2', 360, { x: 600, y: 360 }, true), { type: 'armWorldMoment', momentId: 'plain', subjectId: 'roller-2', on: 'ARRIVED', cause: 'r2' }]);
        const roller = rt.world.getEntity('roller');
        const marble = rt.world.getEntity('marble');
        const roller2 = rt.world.getEntity('roller-2');
        rt.engine.movementSystem.moveTo(marble, { x: 600, y: 300 }); // T2 is diagnostic: it hands Movement a target directly
        const xs = { roller: [], marble: [], roller2: [] };
        let reversal = null;
        for (let i = 0; i < 600; i++) {
            if (i === 30) {
                const before = { marble: marble.position.x, roller2: roller2.position.x };
                rt.engine.movementSystem.moveTo(marble, { x: 40, y: 300 });   // behind the body
                rt.engine.movementSystem.moveTo(roller2, { x: 40, y: 360 }); // white-box, like T2
                rt.step();
                reversal = { marble: marble.position.x - before.marble, roller2: roller2.position.x - before.roller2 };
            } else rt.step();
            xs.roller.push(roller.position.x); xs.marble.push(marble.position.x); xs.roller2.push(roller2.position.x);
        }
        // Arrival ends the attempt at the first position within arrivalRadius
        // (or on the target when the last stride reaches it): it never passes it.
        const dx = xs.roller.map((x, index) => x - (index ? xs.roller[index - 1] : 100));
        const stopX = xs.roller.at(-1);
        const arrivalIndex = xs.roller.indexOf(stopX);
        const constant = dx.slice(0, arrivalIndex).every((value) => Math.abs(value - STRIDE) < 1e-9) && dx[arrivalIndex] > 0 && dx[arrivalIndex] <= STRIDE + 1e-9;
        const neverPast = Math.max(...xs.roller) <= 500 && Math.abs(stopX - 500) <= 2 && xs.roller.slice(arrivalIndex).every((x) => x === stopX);
        const rollerResolved = rt.resolved().filter((entry) => entry.subjectId === 'roller').map((entry) => [entry.step, entry.trigger]);
        const roller2Resolved = rt.resolved().filter((entry) => entry.subjectId === 'roller-2').map((entry) => [entry.step, entry.trigger]);
        const fishResolutions = rt.resolved().filter((entry) => entry.momentId === 'fish-hunger').length;
        const keys = json(Object.keys(roller.components.movement).sort());
        evidence.r2 = { speeds: [dx[0], dx[9], dx[29]].map((value) => Number((value / DT).toFixed(3))), stopX, maxX: Math.max(...xs.roller), reversal, keys, rollerResolved, roller2Resolved, finals: [marble.position.x, roller2.position.x] };
        check(constant && neverPast && rollerResolved.length === 1 && rollerResolved[0][1] === 'ARRIVED'
            && Math.abs(reversal.marble + STRIDE) < 1e-9 && Math.abs(reversal.roller2 + STRIDE) < 1e-9
            && roller2Resolved.length === 1 && Math.abs(roller2.position.x - 40) <= 2 && Math.abs(marble.position.x - 40) <= 2
            && keys === json(['announcesOutcome', 'arrivalRadius', 'speed', 'target']) && fishResolutions >= 1,
            `D12 R2 not solved (Tilt Marble T2 reproduced while R3 moments resolve): an opted-in body moves at a constant ${(STRIDE / DT).toFixed(1)} px/s (no acceleration), ends its attempt within arrivalRadius of its destination without passing it (x ${stopX.toFixed(2)} ≤ 500) and stays there; a mid-flight destination change reverses within one step (${reversal?.marble.toFixed(2)} px) for ordinary and opted-in bodies alike; movement holds speed/target/arrivalRadius/announcesOutcome only — no velocity`,
            json({ constant, neverPast, rollerResolved, reversal, keys, roller2Resolved }));
    }

    // ---- D13: R4 — State-Shaped Resolution remains unavailable ---------------
    {
        const dodge = (bruised) => {
            const rt = makeRuntime({ map: fixtureMap({ playerSpawn: { ...POS.strike } }) });
            rt.apply([armAfter('dojo-strike', bruised ? 'strike-a' : 'm1', 0.5, { cause: 'r4' })]);
            rt.step(60);
            const state = rt.player.state;
            const start = rt.steps;
            rt.move(POS.strike.x + 150, POS.strike.y - 100); // the same later dodge request
            rt.step(120);
            const trace = rt.positions.slice(start);
            const firstMove = trace.findIndex((row) => row[0] !== POS.strike.x || row[1] !== POS.strike.y);
            rt.act('r3-test-brace', 'sensei-1');
            let braceSteps = 0;
            while (rt.world.getEntity('sensei-1').state !== 'BRACED' && braceSteps < 200) { rt.step(); braceSteps++; }
            return { state, trace: json(trace), firstMove, final: trace.at(-1), braceSteps, movement: json(rt.player.components.movement), resolvedOutcome: rt.resolved()[0]?.outcome };
        };
        const bruised = dodge(true);
        const clean = dodge(false);
        evidence.r4 = { bruised: bruised.state, clean: clean.state, firstMove: [bruised.firstMove, clean.firstMove], final: [bruised.final, clean.final], braceSteps: [bruised.braceSteps, clean.braceSteps] };
        check(bruised.state === 'BRUISED' && clean.state !== 'BRUISED' && bruised.resolvedOutcome === 'met' && clean.resolvedOutcome === 'unmet'
            && bruised.trace === clean.trace && bruised.firstMove === clean.firstMove && json(bruised.final) === json(clean.final)
            && bruised.braceSteps === clean.braceSteps && bruised.braceSteps > 0 && bruised.movement === clean.movement,
            `D13 R4 not solved (bruised dodge D2 reproduced): a player made BRUISED by an R3 consequence resolves the identical later dodge step-for-step like a clean player (same first-move step, same ${bruised.trace ? JSON.parse(bruised.trace).length : 0}-step trace, same final position), and a timed Action takes the same ${bruised.braceSteps} steps; speed, responsiveness and precision ignore persistent state`,
            json({ bruised: { state: bruised.state, firstMove: bruised.firstMove, final: bruised.final, brace: bruised.braceSteps }, clean: { state: clean.state, firstMove: clean.firstMove, final: clean.final, brace: clean.braceSteps } }));
    }

    // ---- D14: P1 — Continuous Numeric Evolution remains unavailable -----------
    {
        const perStepTriggers = ['STEP', 'TICK', 'EVERY_STEP', 'CONTINUOUS', 'frame'];
        const triggerSession = makeRuntime();
        const triggerRejected = perStepTriggers.every((on) => {
            captureWarnings(() => triggerSession.apply([{ type: 'armWorldMoment', momentId: 'plain', subjectId: 'm1', on }]));
            return triggerSession.trace.at(-1)?.reason === 'invalid-trigger';
        });
        const numericOutcomes = [
            set('@subject', 3), set('@subject', 0.5),
            { type: 'changeEntityState', targetId: '@subject', state: 'WARM', amount: 0.1 },
            { type: 'giveItem', actorId: 'player', itemId: 'warmth', amount: 1 },
            { type: 'armWorldMoment', momentId: 'plain', subjectId: '@subject', after: '0.016' },
        ];
        const numericNormalized = numericOutcomes.map((effect) => captureWarnings(() => normalizeWorldMomentDefinitions([{ id: 'numeric', check: null, met: [effect], unmet: [] }])).result);
        const numericRefused = numericNormalized.every((result, index) => (index === 2 ? json(result?.[0]?.met[0]) === json(set('@subject', 'WARM')) : result === null));

        // The integrated run: R3 changes only discrete state or removes, and reads only when due.
        const snapshot = (world) => new Map([...world.allEntities()].map((entity) => [entity.id, { state: entity.state, body: json({ position: entity.position, orientation: entity.orientation, components: entity.components }) }]));
        const violations = [];
        let reads = 0;
        const readSteps = new Set();
        const rt = makeRuntime({ prepare: ({ engine }) => {
            const resolver = engine.worldMoments;
            const originalRead = resolver._read.bind(resolver);
            resolver._read = (...args) => { reads++; readSteps.add(resolver._step); return originalRead(...args); };
            const originalResolveStep = resolver.resolveStep.bind(resolver);
            resolver.resolveStep = (...args) => {
                const before = snapshot(engine.world);
                const result = originalResolveStep(...args);
                const after = snapshot(engine.world);
                for (const [id, entry] of after) {
                    if (!before.has(id)) violations.push(`added ${id}`);
                    else if (before.get(id).body !== entry.body) violations.push(`numeric/positional change ${id}`);
                    else if (before.get(id).state !== entry.state && typeof entry.state !== 'string') violations.push(`non-string state ${id}`);
                }
                return result;
            };
        } });
        runScript(rt, compose(ALL_ROUTES));
        const resolvedSteps = new Set(rt.resolved().map((entry) => entry.step));
        const removedByR3 = rt.events.filter((event) => event.name === 'entity:removed').map((event) => event.entityId);
        const proofAudit = [];
        for (const definition of PROOF) {
            for (const effect of [...definition.met, ...definition.unmet]) {
                if (effect.type === 'armWorldMoment' && !(effect.after >= 1)) proofAudit.push(definition.id);
            }
        }
        const minRecurrenceGap = (() => {
            const steps = rt.resolved().filter((entry) => entry.momentId === 'fish-hunger').map((entry) => entry.step);
            return Math.min(...steps.slice(1).map((step, index) => step - steps[index]));
        })();
        evidence.p1 = { reads, resolutions: rt.resolved().length, readSteps: [...readSteps], minRecurrenceGap, violations, removedByR3 };
        check(json(WORLD_MOMENT_TRIGGERS) === json(['time', 'ARRIVED', 'BLOCKED']) && triggerRejected && numericRefused
            && violations.length === 0 && reads === rt.resolved().length && json([...readSteps].sort((x, y) => x - y)) === json([...resolvedSteps].sort((x, y) => x - y))
            && readSteps.size < 15 && proofAudit.length === 0 && minRecurrenceGap >= D4
            && removedByR3.every((id) => id.startsWith('r3-test-shell')),
            `D14 P1 not solved: triggers are only time | ARRIVED | BLOCKED (per-step triggers are rejected); numeric states, amounts, items and string delays are refused or stripped; across the 1500-step mixed run R3 read the World ${reads} times, only in the ${readSteps.size} steps where a moment was due, and never changed a position, orientation or component — only string states and shell removal; no proof definition re-arms faster than 1 s (closest recurrence ${minRecurrenceGap} steps); the 1e-9 echo probe is an invariant probe, not proof content`,
            json({ triggerRejected, numericNormalized, violations, reads, readSteps: [...readSteps], proofAudit, minRecurrenceGap }));
    }

    // ---- D15: determinism across routes; inspection read-only -------------------
    {
        const scripted = () => {
            const rt = makeRuntime();
            const snapshots = [];
            let count = 0;
            runScript(rt, compose(ALL_ROUTES), TOTAL, (session) => {
                if (session.resolved().length !== count) { count = session.resolved().length; snapshots.push(json(serializeWorld(session.world))); }
            });
            return json({ observations: rt.resolvedObservations().map(stripTimestamp), trace: rt.trace, events: rt.events, positions: rt.positions, snapshots });
        };
        const first = scripted();
        const second = scripted();
        let frozen = null;
        let jumping = null;
        try {
            performance.now = () => 1000;
            frozen = scripted();
            let tick = 0;
            performance.now = () => 5000 + ((tick++ % 2) ? 10000 : -10000);
            jumping = scripted();
        } finally {
            delete performance.now;
        }
        const rt = makeRuntime();
        runScript(rt, compose(ALL_ROUTES), 30);
        const view = rt.resolver.inspectPending();
        const triggers = view.map((record) => record.trigger).sort();
        let threw = 0;
        try { view[0].seq = 99; } catch { threw++; }
        try { view.push({}); } catch { threw++; }
        try { view[0].armedBy = 'x'; } catch { threw++; }
        const unchanged = json(rt.resolver.inspectPending()) === json(view);
        const diagnostics = rt.resolver.getDiagnostics();
        runScript(rt, compose(ALL_ROUTES), 200);
        const diagnosticsAfter = rt.resolver.getDiagnostics();
        let diagnosticsFrozen = false;
        try { diagnosticsAfter[0].type = 'x'; } catch { diagnosticsFrozen = true; }
        check(first === second && first === frozen && first === jumping
            && json(triggers) === json(['ARRIVED', 'BLOCKED', 'time', 'time']) && Object.isFrozen(view) && view.every(Object.isFrozen) && threw === 3 && unchanged
            && Object.isFrozen(diagnostics) && diagnosticsFrozen && diagnosticsAfter.length > 0,
            'D15 the mixed three-route run replays identically (resolutions, Observations, diagnostics, events, player trajectory, World snapshots) with performance.now normal, frozen or jumping ±10 s; inspection with strike, shell and hunger moments pending together is a frozen copy (mutation throws, resolver unchanged), as are diagnostics');
    }

    // ---- D16: structural audit and Movement golden ----------------------------
    {
        const fetchText = async (path) => (await fetch(path, { cache: 'no-store' })).text();
        const resolverSource = await fetchText('../src/world-moment/WorldMomentResolver.js');
        const definitionSource = await fetchText('../src/world-moment/WorldMomentDefinition.js');
        const coreSources = await Promise.all(['../src/engine/Engine.js', '../src/movement/MovementSystem.js', '../src/content/MapSerializer.js'].map(fetchText));
        const imports = [resolverSource, definitionSource].flatMap((source) => [...source.matchAll(/^import\s[^;]*?from\s+['"]([^'"]+)['"]/gm)].map((match) => match[1])).sort();
        const forbidden = imports.filter((path) => /scene|manaic|presentation|move-network|spatial|zilo|audio|particle|light|observation/i.test(path));
        const gameWords = /dojo|strike|shell|sling|artiller|aquarium|fish|tank|lantern|marble|dodge/i;
        const wordHits = [resolverSource, definitionSource, ...coreSources].filter((source) => gameWords.test(source)).length;
        const publicMethods = Object.getOwnPropertyNames(WorldMomentResolver.prototype).filter((name) => !name.startsWith('_')).sort();
        const golden = await fetchText('r3-movement-reference.golden.json');
        const now = json(runMovementReferenceScenarios({ World, Engine, createEntity, createPlayer }));
        evidence.audit = { imports, publicMethods, wordHits, golden: now === golden, goldenBytes: golden.length };
        check(json(imports) === json(['../interaction/RequirementEvaluator.js', './WorldMomentDefinition.js']) && forbidden.length === 0 && wordHits === 0
            && json(publicMethods) === json(['constructor', 'dispose', 'getDiagnostics', 'inspectPending', 'resolveStep'])
            && json(WORLD_MOMENT_CHECK_KINDS) === json(['withinDistance', 'stateIn'])
            && json(WORLD_MOMENT_OUTCOME_EFFECTS) === json(['changeEntityState', 'removeEntity', 'armWorldMoment'])
            && json(WORLD_MOMENT_TRIGGERS) === json(['time', 'ARRIVED', 'BLOCKED']) && MAX_PENDING_WORLD_MOMENTS === 32
            && now === golden,
            'D16 structure stays small after integration: src/world-moment imports only RequirementEvaluator (untagged) and its own definition module; no game words in the resolver, definitions, Engine, MovementSystem or MapSerializer; resolver API is resolveStep / dispose / inspectPending / getDiagnostics; vocabulary is two check kinds, three outcome effects, three triggers, limit 32; ordinary Movement still matches the frozen golden reference byte for byte',
            json({ imports, forbidden, wordHits, publicMethods, golden: now === golden }));
    }

    window.__r3GateD = evidence;
    resultEl.textContent = [...lines, `Checks: ${checks}`, `Failures: ${failures}`].join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
}

run().catch((error) => {
    failures++;
    resultEl.textContent = [...lines, `[ERROR] ${error.stack ?? error.message}`, `Checks: ${checks}`, `Failures: ${failures}`].join('\n');
    resultEl.className = 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
});
