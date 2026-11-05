// R3 Gate B — Movement-Reached Resolution.
//
// An explicitly opted-in autonomous body (movement.announcesOutcome) reports
// the terminal truth of its movement attempt — ARRIVED or BLOCKED — and R3
// resolves the authored world moment against the World as it is then.
// Movement owns only that movement truth. Every ordinary body, the player
// included, must move exactly as the pre-Gate-B reference traces recorded.
//
// Proof target: the Artillery R3 route (top-down, planar travel), not the game.
// Fixtures are validation-local.

import '../src/content/entities.js';
import { createPlayer } from '../src/content/entities.js';
import { registerEntityDefinition } from '../src/content/ContentRegistry.js';
import { createEntity } from '../src/world/Entity.js';
import { World } from '../src/world/World.js';
import { buildWorldFromMapData, serializeWorld } from '../src/content/MapSerializer.js?v=geometry-maps-1';
import { Engine } from '../src/engine/Engine.js?v=space-seam-2';
import { ObservationSystem } from '../src/observation/ObservationSystem.js';
import { WORLD_MOMENT_TRIGGERS } from '../src/world-moment/WorldMomentResolver.js';
import { PlayMode } from '../src/map/PlayMode.js?v=space-seam-2';
import { CanvasRenderer } from '../src/rendering/CanvasRenderer.js';
import { runMovementReferenceScenarios } from './r3-movement-reference.js';

const DT = 1 / 60;
const resultEl = document.getElementById('result');
const lines = [];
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
    try { fn(); } finally { console.warn = original; }
    return messages;
}

// ---- validation-local fixture -------------------------------------------

registerEntityDefinition({
    id: 'r3-test-marker', label: 'R3 test marker', category: 'entity',
    create: (position, id) => createEntity({ id, type: 'r3-test-marker', position, state: 'IDLE', tags: ['r3-test-marker'], components: { renderable: { shape: 'circle', radius: 10 } } }),
});
registerEntityDefinition({
    id: 'r3-test-gate', label: 'R3 test gate', category: 'entity',
    create: (position, id) => createEntity({ id, type: 'r3-test-gate', position, state: 'OPEN', tags: ['r3-test-gate'], components: { renderable: { shape: 'rect', width: 8, height: 32 }, collision: { blocksMovement: false } } }),
});
const SHELL_SPEED = 240;
function shellComponents(target, speed = SHELL_SPEED) {
    return { renderable: { shape: 'circle', radius: 4 }, movement: { speed, target, arrivalRadius: 2, announcesOutcome: true } };
}
// Registered so a runtime snapshot reloads a shell honestly (inert, no target).
registerEntityDefinition({
    id: 'r3-test-shell', label: 'R3 test shell', category: 'entity',
    create: (position, id) => createEntity({ id, type: 'r3-test-shell', position, state: 'FLYING', tags: ['r3-test-shell'], components: shellComponents(null) }),
});

const set = (targetId, state) => ({ type: 'changeEntityState', targetId, state });
const removeSubject = { type: 'removeEntity', targetId: '@subject' };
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
    { id: 'plain', check: null, met: [set('@subject', 'PLAIN')], unmet: [] },
];

function fixtureMap({ playerSpawn = { x: 95, y: 200 } } = {}) {
    const marker = (id, x, y, state) => ({ definition: 'r3-test-marker', id, position: { x, y }, initialState: state });
    return {
        formatVersion: 1,
        size: { width: 24, height: 14 },
        tiles: Array.from({ length: 14 }, () => Array(24).fill('grass')),
        playerSpawn,
        entities: [
            marker('sling-1', 120, 200, 'READY'),
            marker('target-1', 420, 200, 'STANDING'),
            { definition: 'r3-test-gate', id: 'gate-1', position: { x: 304, y: 200 }, initialState: 'OPEN' },
            marker('m1', 96, 352, 'IDLE'),
        ],
        sceneId: null, sceneDefinition: null, particleDefinitions: [], manaicDefinition: null, eyePerformanceDefinition: null,
        compounds: [],
        worldMomentDefinitions: structuredClone(ARTILLERY),
    };
}

// Release: player-owned aim (pouch offset) and release. The landing point is
// computed once from the pull; the outcome is NOT predicted here.
function releaseInteraction(options) {
    return {
        id: 'r3-test-release', label: 'Release', targetTags: ['r3-test-never-discovered'],
        requirements: [{ type: 'targetStateIn', states: ['READY'] }], range: 100000, duration: 0,
        getEffects: (ctx) => {
            const sling = ctx.target;
            const pull = { x: sling.position.x - ctx.actor.position.x, y: sling.position.y - ctx.actor.position.y };
            const landing = { x: sling.position.x + pull.x * 12, y: sling.position.y + pull.y * 12 };
            let n = 1;
            while (ctx.world.getEntity(`r3-test-shell-${n}`)) n++; // lowest free id, as the Map editor allocates
            const id = `r3-test-shell-${n}`;
            const origin = { ...sling.position };
            return [
                set(sling.id, 'FIRING'),
                { type: 'spawnEntity', factory: () => {
                    const components = shellComponents(landing, options.speed);
                    if (options.wrapMovement) components.movement = options.wrapMovement(components.movement);
                    return createEntity({ id, type: 'r3-test-shell', position: origin, state: 'FLYING', tags: ['r3-test-shell'], components });
                } },
                { type: 'armWorldMoment', momentId: 'shell-landed', subjectId: id, on: 'ARRIVED', cause: 'release' },
                { type: 'armWorldMoment', momentId: 'shell-impact', subjectId: id, on: 'BLOCKED', cause: 'release' },
            ];
        },
    };
}

function instrument(engine, world) {
    const resolver = engine.worldMoments;
    const observation = new ObservationSystem();
    const observed = [];
    observation.subscribe('*', (record) => observed.push(record));
    resolver.observationSystem = observation;
    const seen = new Set();
    const trace = [];
    const collect = () => { for (const entry of resolver.getDiagnostics()) if (!seen.has(entry)) { seen.add(entry); trace.push(entry); } };
    const outcomes = [];
    const originalTake = engine.movementSystem.takeOutcomes?.bind(engine.movementSystem);
    if (originalTake) {
        engine.movementSystem.takeOutcomes = () => {
            const list = originalTake();
            for (const outcome of list) outcomes.push({ entityId: outcome.entityId, fact: outcome.fact });
            return list;
        };
    }
    return { resolver, observation, observed, trace, collect, outcomes };
}

function headless({ playerSpawn, speed = SHELL_SPEED, wrapMovement = null } = {}) {
    const { world, player } = buildWorldFromMapData(fixtureMap({ playerSpawn }));
    const engine = new Engine(world);
    const options = { speed, wrapMovement };
    engine.interactionSystem.register(releaseInteraction(options));
    const probes = instrument(engine, world);
    const step = (n = 1) => { for (let i = 0; i < n; i++) { engine.update(DT); probes.collect(); } };
    const apply = (effects) => { engine.effectSystem.apply(effects); probes.collect(); };
    const release = () => engine.intentSystem.setIntent('player', { type: 'interact', targetId: 'sling-1', interactionId: 'r3-test-release' });
    const move = (x, y) => engine.intentSystem.setIntent('player', { type: 'move', position: { x, y } });
    const shells = () => [...world.allEntities()].filter((entity) => entity.type === 'r3-test-shell');
    const resolved = () => probes.trace.filter((entry) => entry.type === 'resolved');
    const resolvedObservations = () => probes.observed.filter((record) => record.type === 'world.moment.resolved');
    const runUntilQuiet = (limit = 1200) => { for (let i = 0; i < limit && (shells().length || probes.resolver.inspectPending().length); i++) step(); };
    return { world, player, engine, options, ...probes, step, apply, release, move, shells, resolved, resolvedObservations, runUntilQuiet };
}

function makePlay(map) {
    const { world: authoredWorld } = buildWorldFromMapData(map);
    const canvas = document.getElementById('play-canvas');
    const play = new PlayMode({ canvas, renderer: new CanvasRenderer(canvas), hostElement: document.getElementById('play-host'),
        getEditorWorld: () => authoredWorld, editorObservation: new ObservationSystem() });
    const start = () => { play.start(); play.loop.stop(); play.engine.interactionSystem.register(releaseInteraction({ speed: SHELL_SPEED })); return play; };
    const step = (n = 1) => { for (let i = 0; i < n; i++) play.engine.update(DT); };
    return { play, start, step, authoredBytes: () => json(serializeWorld(authoredWorld)), authoredCount: () => [...authoredWorld.allEntities()].length };
}

// The Artillery route scenarios used by several checks.
function controlShot(session) {
    session.release();
    session.step();
    session.move(95, 330);           // the player does something else during flight
    session.runUntilQuiet();
}

async function run() {
    // B01 — ordinary movement is step-for-step identical to the pre-Gate-B reference.
    {
        const golden = await (await fetch('r3-movement-reference.golden.json', { cache: 'no-store' })).json();
        const now = runMovementReferenceScenarios({ World, Engine, createEntity, createPlayer });
        const mismatched = Object.keys(golden).filter((name) => json(golden[name]) !== json(now[name]));
        const fullStall = now.fullStall.trace.slice(20).every((row) => row[0][2] === true && row[0][0] === now.fullStall.trace[20][0][0]);
        const backstop = now.approachTimeout.events.find((event) => event[0] === 'failed');
        check(mismatched.length === 0 && Object.keys(golden).length === 10 && fullStall
            && backstop?.[1] === 480 && backstop?.[2] === 'could not reach target',
            'B01 ordinary movement (player and unflagged bodies) matches the pre-Gate-B reference traces exactly across 10 scenarios; the full stall keeps its target; the approach backstop still fails at step 480',
            json({ mismatched, backstop }));
    }

    // B02 — flagged bodies announce exactly one terminal truth; unflagged never do.
    {
        const kinds = Array.from({ length: 14 }, () => Array(24).fill('stone'));
        for (let ty = 2; ty <= 11; ty++) kinds[ty][12] = 'wall';
        for (let tx = 4; tx <= 12; tx++) kinds[11][tx] = 'wall';
        const world = new World(24, 14, null, kinds);
        world.spawnEntity(createPlayer({ x: 40, y: 40 }));
        const bodies = {
            arrive: [{ x: 100, y: 420 }, { x: 200, y: 420 }],
            perpendicular: [{ x: 360, y: 200 }, { x: 600, y: 200 }],
            corner: [{ x: 360, y: 300 }, { x: 420, y: 400 }],
            slideThenArrive: [{ x: 370, y: 100 }, { x: 450, y: 30 }],
            finalStepBlocked: [{ x: 382.9, y: 100 }, { x: 385, y: 100 }],
        };
        for (const [name, [from, to]] of Object.entries(bodies)) {
            for (const flagged of [true, false]) {
                world.spawnEntity(createEntity({ id: `${name}-${flagged ? 'flagged' : 'plain'}`, type: 'r3-test-body', position: { ...from },
                    components: { movement: { speed: 130, target: { ...to }, arrivalRadius: 2, ...(flagged ? { announcesOutcome: true } : {}) } } }));
            }
        }
        const engine = new Engine(world);
        const probes = instrument(engine, world);
        const positions = {};
        for (let i = 0; i < 300; i++) {
            engine.update(DT);
            for (const name of Object.keys(bodies)) {
                for (const suffix of ['flagged', 'plain']) {
                    const entity = world.getEntity(`${name}-${suffix}`);
                    (positions[`${name}-${suffix}`] ??= []).push([entity.position.x, entity.position.y, !!entity.components.movement.target]);
                }
            }
        }
        const factsFor = (id) => probes.outcomes.filter((outcome) => outcome.entityId === id).map((outcome) => outcome.fact);
        const expected = { arrive: 'ARRIVED', perpendicular: 'BLOCKED', corner: 'BLOCKED', slideThenArrive: 'ARRIVED', finalStepBlocked: 'BLOCKED' };
        const failed = [];
        for (const [name, fact] of Object.entries(expected)) {
            const facts = factsFor(`${name}-flagged`);
            if (json(facts) !== json([fact])) failed.push(`${name}: ${json(facts)}`);
            if (factsFor(`${name}-plain`).length) failed.push(`${name} plain announced`);
            const flaggedTrace = positions[`${name}-flagged`];
            const plainTrace = positions[`${name}-plain`];
            const end = flaggedTrace.findIndex((row) => !row[2]);
            // Up to termination the flagged body moved exactly like its ordinary twin (sliding preserved).
            if (json(flaggedTrace.slice(0, end).map((row) => row.slice(0, 2))) !== json(plainTrace.slice(0, end).map((row) => row.slice(0, 2)))) failed.push(`${name} diverged before termination`);
            if (!flaggedTrace.slice(end).every((row) => !row[2] && row[0] === flaggedTrace[end][0] && row[1] === flaggedTrace[end][1])) failed.push(`${name} kept moving after its outcome`);
        }
        const perpendicularPlainStalls = positions['perpendicular-plain'].at(-1)[2] === true;
        check(failed.length === 0 && perpendicularPlainStalls,
            'B02 each flagged attempt ends exactly once (ARRIVED, or BLOCKED by zero progress / an existing give-up branch) after sliding exactly like its ordinary twin; ordinary twins announce nothing and the ordinary perpendicular body still stalls',
            failed.join('; '));
    }

    // B03 — Movement owns no consequence.
    {
        const world = new World(24, 14);
        world.spawnEntity(createPlayer({ x: 40, y: 40 }));
        world.spawnEntity(createEntity({ id: 'lone', type: 'r3-test-body', position: { x: 100, y: 100 }, state: 'IDLE',
            components: { movement: { speed: 130, target: { x: 160, y: 100 }, arrivalRadius: 2, announcesOutcome: true } } }));
        const engine = new Engine(world);
        const probes = instrument(engine, world);
        const emitted = [];
        let inMovement = false;
        const originalEmit = engine.eventBus.emit.bind(engine.eventBus);
        engine.eventBus.emit = (name, payload) => { if (inMovement) emitted.push(name); return originalEmit(name, payload); };
        const originalUpdate = engine.movementSystem.update.bind(engine.movementSystem);
        engine.movementSystem.update = (...args) => { inMovement = true; try { return originalUpdate(...args); } finally { inMovement = false; } };
        const states = () => json([...world.allEntities()].map((entity) => [entity.id, entity.state]));
        const before = states();
        for (let i = 0; i < 60; i++) { engine.update(DT); probes.collect(); }
        const unclaimed = probes.trace.filter((entry) => entry.type === 'unclaimed-movement-outcome');
        check(json(probes.outcomes) === json([{ entityId: 'lone', fact: 'ARRIVED' }]) && unclaimed.length === 1 && unclaimed[0].fact === 'ARRIVED'
            && states() === before && emitted.length === 0 && probes.observed.length === 0,
            'B03 Movement reports only movement truth: an outcome with nothing armed is an unclaimed diagnostic, emits no event or Observation, and changes no World state',
            json({ outcomes: probes.outcomes, unclaimed, emitted }));
    }

    // B04 — movement-trigger arming guards.
    {
        const session = headless();
        session.apply([{ type: 'spawnEntity', factory: () => createEntity({ id: 'idle-body', type: 'r3-test-body', position: { x: 200, y: 300 },
            components: { movement: { speed: 100, target: null, arrivalRadius: 2, announcesOutcome: true } } }) }]);
        session.apply([{ type: 'spawnEntity', factory: () => createEntity({ id: 'plain-body', type: 'r3-test-body', position: { x: 220, y: 300 },
            components: { movement: { speed: 100, target: { x: 400, y: 300 }, arrivalRadius: 2 } } }) }]);
        const cases = [
            [{ momentId: 'plain', subjectId: 'player', on: 'ARRIVED' }, 'movement-subject-not-autonomous'],
            [{ momentId: 'plain', subjectId: 'plain-body', on: 'ARRIVED' }, 'movement-subject-not-autonomous'],
            [{ momentId: 'plain', subjectId: 'idle-body', on: 'BLOCKED' }, 'movement-attempt-inactive'],
            [{ momentId: 'plain', subjectId: 'm1', on: 'LANDED' }, 'invalid-trigger'],
        ];
        const failed = [];
        for (const [effect, reason] of cases) {
            const warnings = captureWarnings(() => session.apply([{ type: 'armWorldMoment', ...effect }]));
            const last = session.trace.at(-1);
            if (last?.reason !== reason || warnings.length !== 1) failed.push(`${reason}: ${json(last)}`);
        }
        // Outcome lists cannot carry `on` (normalization drops them); prove the
        // runtime guard too by resolving an injected raw definition (white-box).
        session.resolver._definitions.set('raw-outcome-on', { id: 'raw-outcome-on', check: null,
            met: [{ type: 'armWorldMoment', momentId: 'plain', subjectId: 'm1', on: 'ARRIVED' }], unmet: [] });
        captureWarnings(() => { session.apply([{ type: 'armWorldMoment', momentId: 'raw-outcome-on', subjectId: 'm1', after: 0.1 }]); session.step(10); });
        const outcomeGuard = session.trace.some((entry) => entry.reason === 'outcome-movement-trigger');
        check(failed.length === 0 && outcomeGuard && session.resolver.inspectPending().length === 0
            && json(WORLD_MOMENT_TRIGGERS) === json(['time', 'ARRIVED', 'BLOCKED']),
            'B04 movement-reached arming is rejected for actors (the player), ordinary bodies, inactive attempts, unknown facts and from inside an outcome; triggers are exactly time | ARRIVED | BLOCKED',
            failed.join('; '));
    }

    // B05 — the Artillery hit route.
    let controlRecord = null;
    {
        const session = headless();
        session.release();
        session.step();
        const shell = session.world.getEntity('r3-test-shell-1');
        const pending = session.resolver.inspectPending();
        const intentBefore = session.engine.intentSystem.getIntent('player');
        session.move(95, 330);
        const playerIntent = session.engine.intentSystem.getIntent('player');
        session.runUntilQuiet();
        const resolved = session.resolved();
        const observations = session.resolvedObservations().map(stripTimestamp);
        controlRecord = json({ observations, states: ['target-1', 'sling-1', 'player'].map((id) => session.world.getEntity(id)?.state) });
        check(shell?.components.movement.announcesOutcome === true && pending.length === 2
            && json(pending.map((record) => [record.trigger, record.subjectId, record.subjectBound])) === json([['ARRIVED', 'r3-test-shell-1', true], ['BLOCKED', 'r3-test-shell-1', true]])
            && intentBefore.type === 'interact' && session.engine.intentSystem.getIntent('player') === playerIntent
            && session.player.position.y > 300
            && resolved.length === 1 && resolved[0].trigger === 'ARRIVED' && resolved[0].outcome === 'met'
            && session.trace.some((entry) => entry.type === 'terminated' && entry.reason === 'superseded' && entry.seq === 2)
            && json(observations) === json([{ category: 'world', type: 'world.moment.resolved', entityId: 'r3-test-shell-1', momentId: 'shell-landed', trigger: 'ARRIVED', outcome: 'met' }])
            && session.world.getEntity('target-1').state === 'HIT' && session.world.getEntity('sling-1').state === 'READY'
            && !session.world.getEntity('r3-test-shell-1') && session.resolver.inspectPending().length === 0,
            'B05 release spawns an opted-in shell with ARRIVED/BLOCKED moments; it flies while the player walks away; ARRIVED resolves once against the target (HIT, sling READY, shell removed), BLOCKED is superseded, one resolution Observation',
            json({ pending, resolved, observations }));
    }

    // B06 / B07 — the World changing during flight changes the resolution; nothing is predicted at release.
    const withStepHook = (session, hooks) => {
        session.release();
        for (let i = 1; i < 1200 && (i < 2 || session.shells().length || session.resolver.inspectPending().length); i++) {
            session.step();
            hooks[i]?.(session);
        }
    };
    let gateRecord = null;
    {
        // (a) target removed mid-flight.
        const removed = headless();
        withStepHook(removed, { 30: (s) => s.apply([{ type: 'removeEntity', targetId: 'target-1' }]) });
        const a = removed.resolved()[0];
        // (b) the player walks into the lane mid-flight (slow shell) vs walks beside it.
        const intercept = (finalY) => {
            const session = headless({ speed: 60 });
            withStepHook(session, {
                1: (s) => s.move(95, 140),
                30: (s) => s.move(330, 140),
                140: (s) => s.move(330, finalY),
            });
            return session;
        };
        const blockedByPlayer = intercept(200);
        const besideLane = intercept(140);
        const b = blockedByPlayer.resolved()[0];
        const bControl = besideLane.resolved()[0];
        // (c) a gate closes mid-flight.
        const gated = headless();
        withStepHook(gated, { 10: (s) => s.apply([set('gate-1', 'CLOSED'), { type: 'changeCollision', targetId: 'gate-1', blocksMovement: true }]) });
        const c = gated.resolved()[0];
        gateRecord = json({ observations: gated.resolvedObservations().map(stripTimestamp), states: ['target-1', 'sling-1', 'player'].map((id) => gated.world.getEntity(id)?.state) });
        check(a?.trigger === 'ARRIVED' && a.outcome === 'unmet' && a.check?.otherMissing === true
            && b?.trigger === 'BLOCKED' && b.outcome === 'met' && blockedByPlayer.player.state === 'HIT' && blockedByPlayer.world.getEntity('target-1').state === 'STANDING'
            && bControl?.trigger === 'ARRIVED' && bControl.outcome === 'met' && besideLane.player.state !== 'HIT' && besideLane.world.getEntity('target-1').state === 'HIT'
            && c?.trigger === 'BLOCKED' && c.outcome === 'unmet' && gated.world.getEntity('target-1').state === 'STANDING'
            && gated.world.getEntity('sling-1').state === 'READY' && gated.shells().length === 0,
            'B06 World changes during flight change the resolution: target removed → ARRIVED unmet (otherMissing); player steps into the lane → BLOCKED met (player HIT) vs beside it → ARRIVED met; gate closed → BLOCKED unmet, no HIT',
            json({ a, b, bControl, c }));
        // B07: a controlled pair — identical through release and the first nine
        // steps, differing only by a later gate change.
        const pair = [false, true].map((closeGate) => {
            const session = headless();
            const releaseEffects = [];
            const original = session.engine.effectSystem.apply.bind(session.engine.effectSystem);
            session.engine.effectSystem.apply = (effects) => { releaseEffects.push(json(effects.map(({ factory, ...rest }) => rest))); return original(effects); };
            withStepHook(session, closeGate ? { 10: (s) => s.apply([{ type: 'changeCollision', targetId: 'gate-1', blocksMovement: true }]) } : {});
            return { releaseEffects: releaseEffects[0], resolved: session.resolved()[0], target: session.world.getEntity('target-1').state };
        });
        check(pair[0].releaseEffects === pair[1].releaseEffects
            && pair[0].resolved?.trigger === 'ARRIVED' && pair[0].resolved.outcome === 'met' && pair[0].target === 'HIT'
            && pair[1].resolved?.trigger === 'BLOCKED' && pair[1].resolved.outcome === 'unmet' && pair[1].target === 'STANDING'
            && controlRecord !== gateRecord,
            'B07 two runs with identical release effects diverge only by a later gate change and resolve differently (ARRIVED met vs BLOCKED unmet): nothing is decided at release',
            json(pair));
    }

    // B08 — sling/control returns exactly once per shot; release is unavailable in flight.
    {
        const session = headless();
        const slingReady = [];
        const failedReleases = [];
        session.engine.eventBus.on('entity:stateChanged', (p) => { if (p.entityId === 'sling-1' && p.next === 'READY') slingReady.push(p); });
        session.engine.eventBus.on('action:failed', (p) => failedReleases.push(p.reason));
        session.release();
        session.step(10);
        session.release();                 // retry while FIRING
        session.step();
        const shellsInFlight = session.shells().length;
        session.runUntilQuiet();
        check(slingReady.length === 1 && shellsInFlight === 1 && failedReleases.some((reason) => reason.includes('not in [READY]'))
            && session.world.getEntity('sling-1').state === 'READY',
            'B08 the sling becomes READY exactly once per shot; a release attempted while FIRING is rejected by the ordinary requirement and creates no shell',
            json({ slingReady: slingReady.length, failedReleases, shellsInFlight }));
    }

    // B09 — ARRIVED and BLOCKED alternatives are exclusive.
    {
        const session = headless();
        session.release();
        session.step();
        const shell = session.world.getEntity('r3-test-shell-1');
        session.resolver.resolveStep(DT, [
            { entity: shell, entityId: shell.id, fact: 'ARRIVED' },
            { entity: shell, entityId: shell.id, fact: 'BLOCKED' },
        ]);
        session.collect();
        const resolved = session.resolved();
        check(resolved.length === 1 && resolved[0].trigger === 'ARRIVED'
            && session.trace.some((entry) => entry.type === 'terminated' && entry.reason === 'superseded' && entry.seq === 2)
            && session.trace.some((entry) => entry.type === 'unclaimed-movement-outcome' && entry.fact === 'BLOCKED')
            && session.resolvedObservations().length === 1 && session.resolver.inspectPending().length === 0,
            'B09 a forced double report for one attempt resolves exactly one alternative (the first reported); the other is superseded and the extra fact is only an unclaimed diagnostic',
            json(session.trace));
    }

    // B10 — runtime identity: the exact ID-reuse sequence.
    {
        // Sequence across steps.
        const session = headless();
        session.release();                                                  // 1. shell A created
        session.step();
        const shellA = session.world.getEntity('r3-test-shell-1');
        const armedA = session.resolver.inspectPending().map((record) => record.seq);   // 2. A arms ARRIVED/BLOCKED
        session.step(5);
        session.apply([{ type: 'removeEntity', targetId: 'r3-test-shell-1' }]);        // 3. A disappears
        session.step();
        const orphanedA = session.trace.filter((entry) => entry.type === 'terminated' && entry.reason === 'orphaned').map((entry) => entry.seq);
        const idFree = !session.world.getEntity('r3-test-shell-1');                    // 4. id available
        session.apply([set('sling-1', 'READY')]);
        session.release();                                                  // 5. shell B receives the same id
        session.step();
        const shellB = session.world.getEntity('r3-test-shell-1');
        session.runUntilQuiet();
        const resolvedSeqs = session.resolved().map((entry) => entry.seq);
        // Same-window variant: A removed and B created before any orphan scan.
        const window = headless();
        window.release();
        window.step(6);
        const firstA = window.world.getEntity('r3-test-shell-1');
        window.apply([{ type: 'removeEntity', targetId: 'r3-test-shell-1' }, set('sling-1', 'READY')]);
        window.release();
        window.step();
        const secondB = window.world.getEntity('r3-test-shell-1');
        window.runUntilQuiet();
        const windowResolved = window.resolved().map((entry) => entry.seq);
        const windowOrphaned = window.trace.filter((entry) => entry.reason === 'orphaned').map((entry) => entry.seq);
        check(json(armedA) === json([1, 2]) && json(orphanedA) === json([1, 2]) && idFree && shellB && shellB !== shellA
            && json(resolvedSeqs) === json([3]) && session.resolved()[0].subjectId === 'r3-test-shell-1'
            && secondB && secondB !== firstA && json(windowOrphaned) === json([1, 2]) && json(windowResolved) === json([3]),
            'B10 shell A arms, disappears and its id is reused by shell B: A\'s ARRIVED/BLOCKED moments are orphaned and never resolve against B; B resolves only its own moment (also when A is replaced inside one step)',
            json({ armedA, orphanedA, resolvedSeqs, windowOrphaned, windowResolved }));
    }

    // B11 — 20 shots leak nothing.
    {
        const session = headless();
        const baseline = [...session.world.allEntities()].length;
        const ids = [];
        let clean = true;
        for (let i = 0; i < 20; i++) {
            session.release();
            session.step();
            ids.push(session.shells()[0]?.id);
            session.runUntilQuiet();
            if ([...session.world.allEntities()].length !== baseline || session.resolver.inspectPending().length !== 0) clean = false;
        }
        const unexpected = session.trace.filter((entry) => !['resolved'].includes(entry.type) && !(entry.type === 'terminated' && entry.reason === 'superseded'));
        check(clean && ids.every((id) => id === 'r3-test-shell-1') && session.resolvedObservations().length === 20
            && session.resolved().length === 20 && unexpected.length === 0,
            'B11 twenty consecutive shots: each reuses the lowest free id, resolves once, and leaves the entity count and pending moments at baseline; only expected supersession diagnostics',
            json({ ids, unexpected }));
    }

    // B12 — STOP mid-flight and repeated PLAY/STOP leak nothing.
    {
        const harness = makePlay(fixtureMap());
        const authoredBefore = harness.authoredBytes();
        let ok = true;
        const details = [];
        for (let i = 0; i < 5; i++) {
            const play = harness.start();
            if ([...play.world.allEntities()].length !== harness.authoredCount() || play.engine.worldMoments.inspectPending().length !== 0) ok = false;
            play.engine.intentSystem.setIntent('player', { type: 'interact', targetId: 'sling-1', interactionId: 'r3-test-release' });
            harness.step(20);
            const inFlight = [...play.world.allEntities()].some((entity) => entity.type === 'r3-test-shell');
            const resolver = play.engine.worldMoments;
            play.stop();
            const stopped = resolver.getDiagnostics().filter((entry) => entry.reason === 'stopped').length;
            details.push({ inFlight, stopped });
            if (!inFlight || stopped !== 2 || resolver.inspectPending().length !== 0 || harness.authoredBytes() !== authoredBefore) ok = false;
        }
        check(ok, 'B12 STOP during flight ends both shell moments as stopped; five PLAY/STOP cycles start clean (no shell, nothing pending) and keep authored bytes identical',
            json(details));
    }

    // B13 — direct movement target: body-owned, Movement-consumed, never player Intent.
    {
        const writes = [];
        let inMovement = false;
        const session = headless({ wrapMovement: (movement) => new Proxy(movement, {
            set(target, property, value) { writes.push([property, inMovement]); target[property] = value; return true; },
        }) });
        const originalUpdate = session.engine.movementSystem.update.bind(session.engine.movementSystem);
        session.engine.movementSystem.update = (...args) => { inMovement = true; try { return originalUpdate(...args); } finally { inMovement = false; } };
        const commits = [];
        session.engine.eventBus.on('movement:committed', (p) => commits.push(p.sourceId));
        session.release();
        session.step();
        const shellId = 'r3-test-shell-1';
        const shell = session.world.getEntity(shellId);
        const playerIntent = session.engine.intentSystem.getIntent('player');
        let neverAction = true;
        for (let i = 0; i < 120 && session.world.getEntity(shellId); i++) {
            session.step();
            if (session.engine.actionSystem.getCurrentAction(shellId)) neverAction = false;
        }
        const resetSession = headless();
        resetSession.release();
        resetSession.step(5);
        const flying = resetSession.world.getEntity(shellId);
        resetSession.engine.movementSystem.reset(resetSession.world);
        check(!('actor' in shell.components) && writes.length >= 1 && writes.every(([property, inside]) => property === 'target' && inside)
            && neverAction && session.engine.intentSystem.getIntent(shellId) === null && commits.every((id) => id !== shellId)
            && session.engine.intentSystem.getIntent('player') === playerIntent && flying.components.movement.target === null,
            'B13 the shell\'s birth target is body-owned movement data mutated only inside MovementSystem; the shell is never an actor, Action or Intent, emits no movement:committed, and MovementSystem.reset still clears it',
            json({ writes, commits }));
    }

    // B14 — time and movement moments due in one step resolve by seq.
    {
        const arrivalStep = (() => { const s = headless(); s.release(); let i = 0; while (s.resolved().length === 0 && i < 400) { s.step(); i++; } return s.resolved()[0].step; })();
        const timeFirst = headless();
        timeFirst.apply([{ type: 'armWorldMoment', momentId: 'plain', subjectId: 'm1', after: (arrivalStep - 0.5) * DT }]);
        timeFirst.release();
        timeFirst.runUntilQuiet();
        const orderA = timeFirst.resolved().map((entry) => [entry.step, entry.trigger]);
        const movementFirst = headless();
        movementFirst.release();
        movementFirst.step();
        movementFirst.apply([{ type: 'armWorldMoment', momentId: 'plain', subjectId: 'm1', after: (arrivalStep - 1.5) * DT }]);
        movementFirst.runUntilQuiet();
        const orderB = movementFirst.resolved().map((entry) => [entry.step, entry.trigger]);
        check(json(orderA) === json([[arrivalStep, 'time'], [arrivalStep, 'ARRIVED']]) && json(orderB) === json([[arrivalStep, 'ARRIVED'], [arrivalStep, 'time']]),
            `B14 a scheduled and a movement-reached moment due in the same step (${arrivalStep}) resolve in arming order, whichever source announced them`,
            json({ orderA, orderB }));
    }

    // B15 — deterministic replay and expression irrelevance for the Artillery route.
    {
        const scripted = () => {
            const results = [];
            for (const variant of ['control', 'gate', 'remove']) {
                const session = headless();
                withStepHook(session, variant === 'control' ? { 1: (s) => s.move(95, 330) }
                    : variant === 'gate' ? { 10: (s) => s.apply([{ type: 'changeCollision', targetId: 'gate-1', blocksMovement: true }]) }
                        : { 30: (s) => s.apply([{ type: 'removeEntity', targetId: 'target-1' }]) });
                results.push({ observations: session.resolvedObservations().map(stripTimestamp), trace: session.trace, world: serializeWorld(session.world) });
            }
            return json(results);
        };
        const first = scripted();
        const originalNow = performance.now.bind(performance);
        let frozen = null;
        try { performance.now = () => 1234; frozen = scripted(); } finally { delete performance.now; }
        const second = scripted();
        const viaPlay = (breakExpression) => {
            const harness = makePlay(fixtureMap());
            const play = harness.start();
            if (breakExpression) {
                const fail = () => { throw new Error('expression failure (intentional)'); };
                play.audio.trigger = fail; play.audio.startLoop = fail; play.particles.triggerBurst = fail; play.light.fireLightning = fail;
            }
            const records = [];
            play.observation.subscribe('world', (record) => { if (record.type === 'world.moment.resolved') records.push(stripTimestamp(record)); });
            play.engine.intentSystem.setIntent('player', { type: 'interact', targetId: 'sling-1', interactionId: 'r3-test-release' });
            harness.step();
            play.engine.intentSystem.setIntent('player', { type: 'move', position: { x: 95, y: 330 } });
            harness.step(200);
            const out = json({ records, states: ['target-1', 'sling-1'].map((id) => play.world.getEntity(id).state) });
            play.stop();
            return out;
        };
        const playNormal = viaPlay(false);
        const playBroken = viaPlay(true);
        const headlessControl = (() => { const s = headless(); controlShot(s); return json({ records: s.resolvedObservations().map(stripTimestamp), states: ['target-1', 'sling-1'].map((id) => s.world.getEntity(id).state) }); })();
        check(first === second && first === frozen && playNormal === playBroken && playNormal === headlessControl,
            'B15 the Artillery route replays identically (also with performance.now frozen) and resolves the same headless, in Map PLAY, and in Map PLAY with audio, particles and lightning failing',
            json({ playNormal, playBroken, headlessControl }));
        void originalNow;
    }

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
