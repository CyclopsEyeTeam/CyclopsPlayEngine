// R3 Gate A — Scheduled Resolution Foundation.
//
// Proves the World-Timed Resolution resolver on its own (time trigger only),
// before Movement is touched. Proof target: the Dodge Dojo R3 case — a
// world-scheduled strike reads where the player actually is at the strike
// moment. Fixtures are validation-local; no game content is added.
//
// Headless checks drive Engine.update(1/60) directly. Map-path checks use
// PlayMode (stepped manually) and the real map.html.

import '../src/content/entities.js';
import { registerEntityDefinition } from '../src/content/ContentRegistry.js';
import { createEntity } from '../src/world/Entity.js';
import { buildWorldFromMapData, serializeWorld } from '../src/content/MapSerializer.js?v=geometry-maps-1';
import { Engine } from '../src/engine/Engine.js?v=space-seam-2';
import { ObservationSystem } from '../src/observation/ObservationSystem.js';
import { normalizeWorldMomentDefinitions } from '../src/world-moment/WorldMomentDefinition.js';
import { MAX_PENDING_WORLD_MOMENTS, WORLD_MOMENT_TRIGGERS } from '../src/world-moment/WorldMomentResolver.js';
import { validateAuthoredMapData } from '../src/content/AuthoringReferenceValidator.js';
import { evaluateRequirement } from '../src/interaction/RequirementEvaluator.js';
import { PlayMode } from '../src/map/PlayMode.js?v=space-seam-2';
import { CanvasRenderer } from '../src/rendering/CanvasRenderer.js';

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

// ---- validation-local fixture -------------------------------------------

registerEntityDefinition({
    id: 'r3-test-marker',
    label: 'R3 test marker',
    category: 'entity',
    create: (position, id) => createEntity({
        id,
        type: 'r3-test-marker',
        position,
        state: 'IDLE',
        tags: ['r3-test-marker'],
        components: { renderable: { shape: 'circle', radius: 10, color: '#c8a2c8' } },
    }),
});

const set = (targetId, state) => ({ type: 'changeEntityState', targetId, state });
const armAfter = (momentId, subjectId, after) => ({ type: 'armWorldMoment', momentId, subjectId, after });

// Proof content: the Dodge Dojo R3 case (non-default authored values).
const DOJO = [
    {
        id: 'dojo-strike',
        check: { kind: 'withinDistance', other: 'player', distance: 24 },
        met: [set('player', 'BRUISED'), set('@subject', 'STRUCK')],
        unmet: [set('@subject', 'MISSED')],
    },
    {
        id: 'dojo-strike-chained',
        check: { kind: 'withinDistance', other: 'player', distance: 24 },
        met: [set('@subject', 'STRUCK'), armAfter('dojo-strike', 'strike-b', 0.5)],
        unmet: [set('@subject', 'MISSED'), armAfter('dojo-strike', 'strike-b', 0.5)],
    },
];
// Invariant probes (not proof content; never audited as game content).
const PROBES = [
    { id: 'chain-1', check: null, met: [set('@subject', 'CHAINED'), armAfter('chain-2', 'm2', 1e-9)], unmet: [] },
    { id: 'chain-2', check: null, met: [set('@subject', 'CHAINED'), armAfter('chain-3', 'm3', 1e-9)], unmet: [] },
    { id: 'chain-3', check: null, met: [set('@subject', 'CHAINED'), armAfter('chain-4', 'm4', 1e-9)], unmet: [] },
    { id: 'chain-4', check: null, met: [set('@subject', 'CHAINED'), armAfter('chain-5', 'm5', 1e-9)], unmet: [] },
    { id: 'chain-5', check: null, met: [set('@subject', 'CHAINED')], unmet: [] },
    { id: 'first', check: null, met: [set('strike-b', 'FLAGGED')], unmet: [] },
    { id: 'second', check: { kind: 'stateIn', states: ['FLAGGED'] }, met: [set('@subject', 'SECOND-MET')], unmet: [set('@subject', 'SECOND-UNMET')] },
    { id: 'reads-open-loop', check: { kind: 'stateIn', states: ['OPENED'] }, met: [set('@subject', 'SAW-OPENED')], unmet: [set('@subject', 'MISSED-OPENED')] },
    { id: 'probe-other', check: { kind: 'withinDistance', other: 'strike-b', distance: 500 }, met: [set('@subject', 'OTHER-NEAR')], unmet: [set('@subject', 'OTHER-ABSENT')] },
    { id: 'plain', check: null, met: [set('@subject', 'PLAIN')], unmet: [] },
];
const ALL_DEFINITIONS = [...DOJO, ...PROBES];

const MARKERS = [
    ['sensei-1', 96, 64, 'READY'],
    ['strike-a', 320, 160, 'IDLE'],
    ['strike-b', 448, 160, 'IDLE'],
    ['m1', 96, 352, 'IDLE'], ['m2', 160, 352, 'IDLE'], ['m3', 224, 352, 'IDLE'], ['m4', 288, 352, 'IDLE'], ['m5', 352, 352, 'IDLE'],
];

function fixtureMap({ definitions = ALL_DEFINITIONS, playerSpawn = { x: 200, y: 260 }, markerType = 'r3-test-marker', extraMarkers = 0 } = {}) {
    const entities = MARKERS.map(([id, x, y, state]) => ({ definition: markerType, id, position: { x, y }, initialState: state }));
    for (let i = 0; i < extraMarkers; i++) {
        entities.push({ definition: markerType, id: `extra-${i + 1}`, position: { x: 40 + (i % 18) * 40, y: 420 }, initialState: 'IDLE' });
    }
    const map = {
        formatVersion: 1,
        size: { width: 24, height: 14 },
        tiles: Array.from({ length: 14 }, () => Array(24).fill('grass')),
        playerSpawn,
        entities,
        sceneId: null,
        sceneDefinition: null,
        particleDefinitions: [],
        manaicDefinition: null,
        eyePerformanceDefinition: null,
        compounds: [],
    };
    // `null` means a legacy map with no worldMomentDefinitions field at all.
    if (definitions !== null) map.worldMomentDefinitions = structuredClone(definitions);
    return map;
}

const bowInteraction = {
    id: 'r3-test-bow',
    label: 'Bow',
    targetTags: ['r3-test-never-discovered'],
    requirements: [],
    range: 100000,
    duration: 0,
    getEffects: () => [
        set('sensei-1', 'TRAINING'),
        set('strike-a', 'WINDING'),
        { type: 'armWorldMoment', momentId: 'dojo-strike', subjectId: 'strike-a', after: 1.2, cause: 'bow' },
    ],
};

// Same arithmetic as World._updateTimers: decrement, then fire at <= 0.
function stepsUntilDue(after) {
    let time = after;
    let steps = 0;
    for (;;) {
        steps++;
        time -= DT;
        if (time <= 0) return steps;
    }
}

function headless({ definitions, playerSpawn, extraMarkers, observe = true } = {}) {
    const { world, player } = buildWorldFromMapData(fixtureMap({ definitions, playerSpawn, extraMarkers }));
    const engine = new Engine(world);
    engine.interactionSystem.register(bowInteraction);
    const observation = new ObservationSystem();
    const observed = [];
    if (observe) {
        observation.subscribe('*', (record) => observed.push(record));
        engine.worldMoments.observationSystem = observation;
    }
    const resolver = engine.worldMoments;
    const seen = new Set();
    const trace = [];
    const collect = () => {
        for (const entry of resolver.getDiagnostics()) {
            if (!seen.has(entry)) { seen.add(entry); trace.push(entry); }
        }
    };
    const step = (n = 1) => { for (let i = 0; i < n; i++) { engine.update(DT); collect(); } };
    const apply = (effects) => { engine.effectSystem.apply(effects); collect(); };
    const arm = (momentId, subjectId, after, extra = {}) => apply([{ type: 'armWorldMoment', momentId, subjectId, after, ...extra }]);
    const resolvedObservations = () => observed.filter((record) => record.type === 'world.moment.resolved');
    const resolvedTrace = () => trace.filter((entry) => entry.type === 'resolved');
    const runUntilIdle = (limit = 2000) => { for (let i = 0; i < limit && resolver.inspectPending().length > 0; i++) step(); };
    return { world, player, engine, resolver, observation, observed, trace, step, apply, arm, resolvedObservations, resolvedTrace, runUntilIdle, collect };
}

function captureWarnings(fn) {
    const original = console.warn;
    const messages = [];
    console.warn = (...args) => messages.push(args.join(' '));
    try { fn(); } finally { console.warn = original; }
    return messages;
}

const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));

function makePlay(map) {
    const { world: authoredWorld } = buildWorldFromMapData(map);
    const canvas = document.getElementById('play-canvas');
    const play = new PlayMode({
        canvas,
        renderer: new CanvasRenderer(canvas),
        hostElement: document.getElementById('play-host'),
        getEditorWorld: () => authoredWorld,
        editorObservation: new ObservationSystem(),
    });
    const start = () => { play.start(); play.loop.stop(); return play; };
    const step = (n = 1) => { for (let i = 0; i < n; i++) play.engine.update(DT); };
    return { play, authoredWorld, start, step, authoredBytes: () => json(serializeWorld(authoredWorld)) };
}

// A deterministic scripted session used by replay / clock / expression checks.
function scriptedSession(driver) {
    const log = { 0: () => driver.bow(), 30: () => driver.move(330, 160), 130: () => driver.bow(), 140: () => driver.move(330, 160),
        150: () => driver.arm('dojo-strike-chained', 'm1', 0.75), 260: () => driver.move(600, 160), 400: () => driver.bow() };
    const snapshots = [];
    let resolvedCount = 0;
    for (let i = 0; i <= 600; i++) {
        log[i]?.();
        driver.step();
        const count = driver.resolvedCount();
        if (count !== resolvedCount) {
            resolvedCount = count;
            snapshots.push(json(serializeWorld(driver.world())));
        }
    }
    return snapshots;
}

async function run() {
    // A01 — inert without definitions.
    {
        const session = headless({ definitions: null });
        const before = json(serializeWorld(session.world));
        session.step(300);
        check(session.resolver.getDiagnostics().length === 0
            && session.resolvedObservations().length === 0
            && session.resolver.inspectPending().length === 0
            && json(serializeWorld(session.world)) === before,
            'A01 with no world-moment definitions the resolver is inert: no diagnostics, Observations or World change over 300 steps');
    }

    // A02 — normalization keeps valid definitions and drops invalid ones whole.
    {
        const normalized = normalizeWorldMomentDefinitions(structuredClone(ALL_DEFINITIONS));
        const variants = [
            ['unknown check kind', { id: 'x', check: { kind: 'near', other: 'player', distance: 5 }, met: [], unmet: [] }],
            ['negative distance', { id: 'x', check: { kind: 'withinDistance', other: 'player', distance: -1 }, met: [], unmet: [] }],
            ['NaN distance', { id: 'x', check: { kind: 'withinDistance', other: 'player', distance: NaN }, met: [], unmet: [] }],
            ['@subject as other', { id: 'x', check: { kind: 'withinDistance', other: '@subject', distance: 5 }, met: [], unmet: [] }],
            ['empty states', { id: 'x', check: { kind: 'stateIn', states: [] }, met: [], unmet: [] }],
            ['emitEvent outcome', { id: 'x', check: null, met: [{ type: 'emitEvent', eventName: 'move-control:requested', payload: {} }], unmet: [] }],
            ['giveItem outcome', { id: 'x', check: null, met: [{ type: 'giveItem', actorId: 'player', itemId: 'log' }], unmet: [] }],
            ['changeCollision outcome', { id: 'x', check: null, met: [{ type: 'changeCollision', targetId: 'm1', blocksMovement: true }], unmet: [] }],
            ['scheduleAfter outcome', { id: 'x', check: null, met: [{ type: 'scheduleAfter', delaySeconds: 1, effects: [] }], unmet: [] }],
            ['spawnEntity outcome', { id: 'x', check: null, met: [{ type: 'spawnEntity', factory: () => null }], unmet: [] }],
            ['on inside outcome', { id: 'x', check: null, met: [{ type: 'armWorldMoment', momentId: 'plain', subjectId: 'm1', on: 'ARRIVED' }], unmet: [] }],
            ['after 0 inside outcome', { id: 'x', check: null, met: [armAfter('plain', 'm1', 0)], unmet: [] }],
            ['after -1 inside outcome', { id: 'x', check: null, met: [armAfter('plain', 'm1', -1)], unmet: [] }],
            ['missing id', { check: null, met: [], unmet: [] }],
        ];
        const failed = [];
        for (const [label, variant] of variants) {
            const warnings = captureWarnings(() => {
                const result = normalizeWorldMomentDefinitions([variant]);
                if (result !== null) failed.push(`${label} kept`);
            });
            if (!warnings.some((message) => message.includes('[WorldMoment]'))) failed.push(`${label} not warned`);
        }
        let duplicate = null;
        const duplicateWarnings = captureWarnings(() => { duplicate = normalizeWorldMomentDefinitions([DOJO[0], DOJO[0]]); });
        check(json(normalized) === json(ALL_DEFINITIONS) && failed.length === 0
            && duplicate?.length === 1 && duplicateWarnings.length === 1
            && normalizeWorldMomentDefinitions([]) === null,
            `A02 normalization keeps the valid fixture exactly and drops each of ${variants.length} invalid variants whole with a warning (duplicate ids too)`,
            failed.join('; '));
    }

    // A03 — reference validation for R3 definitions only.
    {
        const valid = fixtureMap();
        const original = json(valid);
        const validIssues = validateAuthoredMapData(valid);
        const expectations = [
            ['missing other entity', (m) => { m.worldMomentDefinitions[0].check.other = 'ghost'; }, 'missing-entity'],
            ['missing target entity', (m) => { m.worldMomentDefinitions[0].met[0].targetId = 'ghost'; }, 'missing-entity'],
            ['missing arm subject', (m) => { m.worldMomentDefinitions[1].met[1].subjectId = 'ghost'; }, 'missing-entity'],
            ['negative distance', (m) => { m.worldMomentDefinitions[0].check.distance = -1; }, 'invalid-world-moment-check'],
            ['empty states', (m) => { m.worldMomentDefinitions[8].check.states = []; }, 'invalid-world-moment-check'],
            ['emitEvent outcome', (m) => { m.worldMomentDefinitions[0].met.push({ type: 'emitEvent', eventName: 'x' }); }, 'invalid-world-moment-effect'],
            ['on inside outcome', (m) => { m.worldMomentDefinitions[1].met[1] = { type: 'armWorldMoment', momentId: 'dojo-strike', subjectId: 'strike-b', on: 'ARRIVED' }; }, 'invalid-world-moment-effect'],
            ['unknown armed moment', (m) => { m.worldMomentDefinitions[1].met[1].momentId = 'nope'; }, 'missing-world-moment'],
            ['duplicate id', (m) => { m.worldMomentDefinitions.push(structuredClone(m.worldMomentDefinitions[0])); }, 'duplicate-world-moment-id'],
            ['not an array', (m) => { m.worldMomentDefinitions = { id: 'x' }; }, 'invalid-world-moment-definitions'],
        ];
        const failed = [];
        for (const [label, mutate, code] of expectations) {
            const broken = structuredClone(valid);
            mutate(broken);
            if (!validateAuthoredMapData(broken).some((issue) => issue.code === code)) failed.push(label);
        }
        const withNetwork = structuredClone(valid);
        withNetwork.worldMomentDefinitions[0].check.other = 'ghost';
        withNetwork.moveNetworkDefinition = { id: 'n', initialMoveId: 'ghost-move', moves: [], links: [] };
        const both = validateAuthoredMapData(withNetwork).map((issue) => issue.code);
        const legacyIssues = validateAuthoredMapData(fixtureMap({ definitions: null }));
        check(validIssues.length === 0 && json(valid) === original && failed.length === 0
            && both.includes('missing-entity') && both.includes('missing-move') && legacyIssues.length === 0,
            'A03 reference validation passes the fixture unmutated, reports every broken R3 reference with its code, and still runs the Move Network block',
            `${json(validIssues)} ${failed.join('; ')} ${json(both)}`);
    }

    // A04 — arming through a code-registered authoritative interaction.
    {
        const session = headless();
        session.engine.intentSystem.setIntent('player', { type: 'interact', targetId: 'sensei-1', interactionId: 'r3-test-bow' });
        session.step();
        const pending = session.resolver.inspectPending();
        const record = pending[0];
        check(pending.length === 1 && record.momentId === 'dojo-strike' && record.trigger === 'time'
            && record.subjectId === 'strike-a' && record.subjectBound === true && record.after === 1.2
            && Math.abs(record.dueSimTime - 1.2) < 1e-12 && record.armedBy === 'bow' && record.armedStep === 1
            && record.state === 'PENDING' && session.world.getEntity('strike-a').state === 'WINDING',
            'A04 a code-registered Bow interaction arms exactly one PENDING scheduled moment, visible through read-only inspection',
            json(pending));
    }

    // A05 — every arming rejection is visible, recorded and creates nothing.
    {
        const session = headless();
        const cases = [
            [{ momentId: 'nope', subjectId: 'strike-a', after: 1 }, 'unknown-moment'],
            [{ momentId: 'dojo-strike', subjectId: 'ghost', after: 1 }, 'subject-missing'],
            [{ momentId: 'dojo-strike', subjectId: '@subject', after: 1 }, 'subject-token-outside-resolution'],
            [{ momentId: 'dojo-strike', subjectId: 'strike-a' }, 'invalid-trigger'],
            [{ momentId: 'dojo-strike', subjectId: 'strike-a', after: 1, on: 'ARRIVED' }, 'invalid-trigger'],
            [{ momentId: 'dojo-strike', subjectId: 'strike-a', after: 0 }, 'invalid-after'],
            [{ momentId: 'dojo-strike', subjectId: 'strike-a', after: -1 }, 'invalid-after'],
            [{ momentId: 'dojo-strike', subjectId: 'strike-a', after: NaN }, 'invalid-after'],
            [{ momentId: 'dojo-strike', subjectId: 'strike-a', after: Infinity }, 'invalid-after'],
            // Gate B made movement triggers available; a non-autonomous subject is rejected.
            [{ momentId: 'dojo-strike', subjectId: 'strike-a', on: 'ARRIVED' }, 'movement-subject-not-autonomous'],
        ];
        const failed = [];
        for (const [effect, reason] of cases) {
            const warnings = captureWarnings(() => session.apply([{ type: 'armWorldMoment', ...effect }]));
            const last = session.trace.at(-1);
            if (last?.type !== 'rejected-arm' || last.reason !== reason || warnings.length !== 1 || session.resolver.inspectPending().length !== 0) {
                failed.push(`${reason}: ${json(last)}`);
            }
        }
        session.arm('dojo-strike', 'strike-a', 5);
        const firstSeq = session.resolver.inspectPending()[0]?.seq;
        captureWarnings(() => session.arm('dojo-strike', 'strike-a', 5));
        const alreadyPending = session.trace.at(-1)?.reason === 'already-pending'
            && session.resolver.inspectPending().length === 1 && session.resolver.inspectPending()[0].seq === firstSeq;

        const budget = headless({ extraMarkers: 40 });
        for (let i = 1; i <= MAX_PENDING_WORLD_MOMENTS; i++) budget.arm('plain', `extra-${i}`, 30);
        const before = json(budget.resolver.inspectPending().map((record) => [record.seq, record.subjectId]));
        let limitWarnings = [];
        limitWarnings = captureWarnings(() => budget.arm('plain', `extra-${MAX_PENDING_WORLD_MOMENTS + 1}`, 30));
        const limitHeld = budget.trace.at(-1)?.reason === 'pending-limit' && limitWarnings.length === 1
            && budget.resolver.inspectPending().length === MAX_PENDING_WORLD_MOMENTS
            && json(budget.resolver.inspectPending().map((record) => [record.seq, record.subjectId])) === before;
        check(failed.length === 0 && alreadyPending && limitHeld && MAX_PENDING_WORLD_MOMENTS === 32,
            'A05 rejections are visible and deterministic (unknown-moment, subject-missing, token outside resolution, invalid-trigger, invalid-after, movement trigger on a non-autonomous subject, already-pending, pending-limit 32) and never drop or replace a pending moment',
            failed.join('; '));
    }

    // A06 — due on simulation time.
    {
        const session = headless();
        session.arm('dojo-strike', 'strike-a', 1.2);
        const due = stepsUntilDue(1.2);
        session.step(due - 1);
        const stillPending = session.resolver.inspectPending().length === 1 && session.resolvedTrace().length === 0;
        session.step();
        const first = session.resolvedTrace()[0];
        session.step(10);
        session.arm('plain', 'm1', 0.75);
        const armedAt = session.resolver.inspectPending()[0];
        const due2 = due + 10 + stepsUntilDue(0.75);
        session.runUntilIdle();
        const second = session.resolvedTrace()[1];
        check(stillPending && first?.step === due && second?.step === due2 && armedAt.armedStep === due + 11,
            `A06 a scheduled moment resolves exactly in the simulation step its World timer fires (step ${due} for 1.2 s; step ${due2} for 0.75 s armed at step ${due + 10}), never earlier`,
            json({ first, second, armedAt }));
    }

    // A07 — same-step Movement is visible to the strike (Dodge Dojo).
    {
        const due = stepsUntilDue(1.2);
        const stride = 130 * DT;
        const scenario = (x0, targetX) => {
            const session = headless({ playerSpawn: { x: x0, y: 160 } });
            session.arm('dojo-strike', 'strike-a', 1.2);
            session.engine.intentSystem.setIntent('player', { type: 'move', position: { x: targetX, y: 160 } });
            const distances = [];
            for (let i = 1; i <= due; i++) {
                session.step();
                distances[i] = Math.abs(session.player.position.x - 320);
            }
            return { session, before: distances[due - 1], at: distances[due], outcome: session.resolvedTrace()[0]?.outcome, step: session.resolvedTrace()[0]?.step };
        };
        const leaving = scenario(344 - (due - 1) * stride - stride / 2, 760);
        const entering = scenario(344 + (due - 1) * stride + stride / 2, 10);
        check(leaving.before <= 24 && leaving.at > 24 && leaving.outcome === 'unmet' && leaving.step === due
            && leaving.session.world.getEntity('strike-a').state === 'MISSED' && leaving.session.player.state !== 'BRUISED'
            && entering.before > 24 && entering.at <= 24 && entering.outcome === 'met' && entering.step === due
            && entering.session.player.state === 'BRUISED',
            'A07 the strike sees movement completed in its own step: leaving the lane in the strike step misses, entering it in the strike step is hit',
            json({ leaving: { before: leaving.before, at: leaving.at, outcome: leaving.outcome }, entering: { before: entering.before, at: entering.at, outcome: entering.outcome } }));
    }

    // A08 — current World is read, with the one existing range meaning.
    {
        const session = headless({ playerSpawn: { x: 100, y: 260 } });
        const strike = session.world.getEntity('strike-a');
        const offsets = [[30, 0], [10, 0], [24, 0], [0, 24], [23.999, 0], [24.001, 0], [14.4, 19.2], [16.97, 16.97], [-24, 0], [0, -24.000001]];
        const failed = [];
        let index = 0;
        const expectByOffset = { '30,0': 'unmet', '10,0': 'met', '24,0': 'met' };
        for (const [dx, dy] of offsets) {
            session.player.position.x = 320 + dx;
            session.player.position.y = 160 + dy;
            session.arm('dojo-strike', 'strike-a', 0.1);
            session.runUntilIdle();
            const outcome = session.resolvedTrace()[index++]?.outcome;
            const reference = evaluateRequirement({ type: 'inRange', range: 24 }, { actor: strike, target: session.player }).ok ? 'met' : 'unmet';
            if (outcome !== reference) failed.push(`${dx},${dy}: ${outcome} vs inRange ${reference}`);
            const expected = expectByOffset[`${dx},${dy}`];
            if (expected && expected !== outcome) failed.push(`${dx},${dy}: expected ${expected}`);
        }
        check(failed.length === 0,
            'A08 the strike reads the current World (outside → unmet, inside → met, exact boundary → met) and agrees with RequirementEvaluator inRange on every probe position',
            failed.join('; '));
    }

    // A09 — a missing `other` is a defined unmet read.
    {
        const session = headless();
        session.arm('probe-other', 'strike-a', 0.5);
        session.step(5);
        session.apply([{ type: 'removeEntity', targetId: 'strike-b' }]);
        session.runUntilIdle();
        const resolved = session.resolvedTrace()[0];
        check(resolved?.outcome === 'unmet' && resolved.check?.otherMissing === true
            && session.world.getEntity('strike-a').state === 'OTHER-ABSENT',
            'A09 a removed `other` makes the check unmet and is recorded as otherMissing, never a silent no-op',
            json(resolved));
    }

    // A10 — consequences go through the existing EffectSystem unchanged.
    {
        const session = headless({ playerSpawn: { x: 320, y: 160 } });
        const applied = [];
        const originalApply = session.engine.effectSystem.apply.bind(session.engine.effectSystem);
        let inResolve = false;
        const originalResolveStep = session.resolver.resolveStep.bind(session.resolver);
        session.resolver.resolveStep = (...args) => { inResolve = true; try { return originalResolveStep(...args); } finally { inResolve = false; } };
        session.engine.effectSystem.apply = (effects) => { if (inResolve) applied.push(structuredClone(effects)); return originalApply(effects); };
        const changes = [];
        session.engine.eventBus.on('entity:stateChanged', (payload) => { if (inResolve) changes.push(`${payload.entityId}:${payload.next}`); });
        session.arm('dojo-strike', 'strike-a', 0.5);
        session.runUntilIdle();
        check(applied.length === 1 && json(applied[0]) === json([set('player', 'BRUISED'), set('strike-a', 'STRUCK')])
            && json(changes) === json(['player:BRUISED', 'strike-a:STRUCK']),
            'A10 the met consequence is applied once through the existing EffectSystem with @subject substituted; state changes are ordinary entity:stateChanged occurrences',
            json({ applied, changes }));
    }

    // A11 — exactly once.
    {
        const counts = [];
        for (const subscribers of [0, 1, 3]) {
            const session = headless({ observe: false });
            const observation = new ObservationSystem();
            const received = Array.from({ length: subscribers }, () => []);
            received.forEach((list) => observation.subscribe('*', (record) => list.push(record)));
            session.resolver.observationSystem = observation;
            session.arm('plain', 'm1', 0.5);
            session.runUntilIdle();
            const recent = observation.getRecent().filter((record) => record.type === 'world.moment.resolved').length;
            counts.push({ subscribers, recent, each: received.map((list) => list.filter((record) => record.type === 'world.moment.resolved').length) });
        }
        const forced = headless();
        forced.arm('plain', 'm1', 0.5);
        forced.runUntilIdle();
        const seq = forced.resolvedTrace()[0].seq;
        forced.resolver._announced.add(seq); // white-box: force a duplicate announcement
        forced.step(3);
        const duplicateIgnored = forced.resolvedObservations().length === 1
            && forced.trace.some((entry) => entry.type === 'stale-announcement' && entry.seq === seq);

        const bows = headless();
        for (let i = 0; i < 10; i++) {
            bows.engine.intentSystem.setIntent('player', { type: 'interact', targetId: 'sensei-1', interactionId: 'r3-test-bow' });
            bows.step();
            bows.runUntilIdle();
        }
        const seqs = bows.resolvedTrace().map((entry) => entry.seq);
        check(counts.every((entry) => entry.recent === 1 && entry.each.every((n) => n === 1)) && duplicateIgnored
            && bows.resolvedObservations().length === 10 && json(seqs) === json([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]),
            'A11 one resolution Observation per resolved moment with 0, 1 or 3 subscribers; a forced duplicate announcement is only a stale diagnostic; 10 bows give 10',
            json({ counts, duplicateIgnored, seqs }));
    }

    // A12 — Observation order in Map PLAY: consequences first, then resolution.
    {
        const harness = makePlay(fixtureMap({ playerSpawn: { x: 320, y: 160 } }));
        const play = harness.start();
        const wired = play.engine.worldMoments.observationSystem === play.observation;
        const sequence = [];
        let worldAtResolution = null;
        play.observation.subscribe('*', (record) => {
            sequence.push({ category: record.category, type: record.type, entityId: record.entityId ?? null, next: record.next ?? null });
            if (record.type === 'world.moment.resolved') {
                worldAtResolution = { player: play.world.getEntity('player').state, strike: play.world.getEntity('strike-a').state };
            }
        });
        play.engine.effectSystem.apply([armAfter('dojo-strike', 'strike-a', 0.5)]);
        sequence.length = 0;
        harness.step(stepsUntilDue(0.5));
        play.stop();
        const resolvedIndex = sequence.findIndex((record) => record.type === 'world.moment.resolved');
        const playerChange = sequence.findIndex((record) => record.type === 'stateChanged' && record.entityId === 'player' && record.next === 'BRUISED');
        const strikeChange = sequence.findIndex((record) => record.type === 'stateChanged' && record.entityId === 'strike-a' && record.next === 'STRUCK');
        const consequenceRecords = sequence.filter((record, index) => index < resolvedIndex && (record.entityId === 'player' || record.entityId === 'strike-a'));
        check(wired && resolvedIndex >= 0 && playerChange >= 0 && strikeChange > playerChange && resolvedIndex > strikeChange
            && sequence.slice(resolvedIndex + 1).every((record) => record.type !== 'world.moment.resolved')
            && worldAtResolution?.player === 'BRUISED' && worldAtResolution?.strike === 'STRUCK'
            && consequenceRecords.length >= 2,
            'A12 Map PLAY records the consequences first (player BRUISED, strike-a STRUCK, plus any twins) and world.moment.resolved after them; the World already shows both when it is observed',
            json(sequence));
    }

    // A13 — player Intent is untouched by R3.
    {
        const session = headless({ playerSpawn: { x: 120, y: 160 } });
        session.engine.intentSystem.setIntent('player', { type: 'move', position: { x: 700, y: 160 } });
        const intent = session.engine.intentSystem.getIntent('player');
        const intentJson = json(intent);
        let inResolve = false;
        const originalResolveStep = session.resolver.resolveStep.bind(session.resolver);
        session.resolver.resolveStep = (...args) => { inResolve = true; try { return originalResolveStep(...args); } finally { inResolve = false; } };
        const violations = [];
        for (const [owner, method] of [[session.engine.intentSystem, 'setIntent'], [session.engine.intentSystem, 'clearIntent'],
            [session.engine.movementSystem, 'moveTo'], [session.engine.movementSystem, 'stop']]) {
            const original = owner[method].bind(owner);
            owner[method] = (...args) => { if (inResolve) violations.push(method); return original(...args); };
        }
        session.arm('dojo-strike', 'strike-a', 1.0);
        session.arm('plain', 'm2', 1.5);
        session.arm('dojo-strike-chained', 'm1', 0.4);
        let identical = true;
        for (let i = 0; i < 240; i++) {
            session.step();
            const now = session.engine.intentSystem.getIntent('player');
            if (now !== intent || json(now) !== intentJson) identical = false;
        }
        check(identical && violations.length === 0 && session.resolvedTrace().length >= 4,
            'A13 across every resolution the player Intent keeps the same object and JSON (timestamp included); R3 makes no setIntent, clearIntent, moveTo or stop call',
            json({ violations, resolved: session.resolvedTrace().length }));
    }

    // A14 — same-step invariant: a moment armed while resolving waits for a later step.
    {
        const session = headless();
        session.arm('chain-1', 'm1', 0.5);
        const perStep = new Map();
        const pendingAfter = [];
        for (let i = 0; i < 120; i++) {
            const before = session.resolvedTrace().length;
            session.step();
            const fresh = session.resolvedTrace().slice(before);
            if (fresh.length) {
                perStep.set(fresh[0].step, fresh.map((entry) => entry.momentId));
                pendingAfter.push(session.resolver.inspectPending().map((record) => [record.momentId, record.armedStep, record.state]));
            }
        }
        const steps = [...perStep.keys()];
        const consecutive = steps.length === 5 && steps.every((value, index) => index === 0 || value === steps[index - 1] + 1);
        const onePerStep = [...perStep.values()].every((ids) => ids.length === 1);
        const nextWasPending = pendingAfter.slice(0, 4).every((pending, index) =>
            pending.length === 1 && pending[0][0] === `chain-${index + 2}` && pending[0][1] === steps[index] && pending[0][2] === 'PENDING');
        check(consecutive && onePerStep && nextWasPending,
            'A14 a moment armed while resolving never resolves in that step: a five-link chain with after = 1e-9 resolves once per consecutive step, each successor PENDING at the end of its arming step',
            json({ steps, perStep: [...perStep], pendingAfter }));
    }

    // A15 — seq order, read-after-write, and open-loop timer visibility.
    {
        const forward = headless();
        forward.apply([armAfter('first', 'strike-a', 0.5), armAfter('second', 'strike-b', 0.5)]);
        forward.runUntilIdle();
        const forwardTrace = forward.resolvedTrace();
        const reversed = headless();
        reversed.apply([armAfter('second', 'strike-b', 0.5), armAfter('first', 'strike-a', 0.5)]);
        reversed.runUntilIdle();
        const reversedTrace = reversed.resolvedTrace();
        const openLoop = headless();
        openLoop.apply([
            armAfter('reads-open-loop', 'strike-a', 0.5),
            { type: 'scheduleAfter', delaySeconds: 0.5, effects: [set('strike-a', 'OPENED')] },
        ]);
        openLoop.runUntilIdle();
        check(forwardTrace.length === 2 && forwardTrace[0].step === forwardTrace[1].step
            && forwardTrace[0].momentId === 'first' && forwardTrace[1].outcome === 'met'
            && reversedTrace[0].momentId === 'second' && reversedTrace[0].outcome === 'unmet'
            && openLoop.resolvedTrace()[0]?.outcome === 'met' && openLoop.world.getEntity('strike-a').state === 'SAW-OPENED',
            'A15 moments due in one step resolve in arming (seq) order and later ones read earlier consequences; an existing open-loop timer change in the same step is visible to the R3 read',
            json({ forwardTrace, reversedTrace }));
    }

    // A16 / A17 — deterministic replay, independent of the render clock.
    const runScripted = () => {
        const session = headless({ playerSpawn: { x: 300, y: 160 } });
        const snapshots = scriptedSession({
            bow: () => session.engine.intentSystem.setIntent('player', { type: 'interact', targetId: 'sensei-1', interactionId: 'r3-test-bow' }),
            move: (x, y) => session.engine.intentSystem.setIntent('player', { type: 'move', position: { x, y } }),
            arm: (momentId, subjectId, after) => captureWarnings(() => session.arm(momentId, subjectId, after)),
            step: () => session.step(),
            resolvedCount: () => session.resolvedObservations().length,
            world: () => session.world,
        });
        return json({
            observations: session.observed.filter((record) => record.type === 'world.moment.resolved').map(stripTimestamp),
            trace: session.trace,
            snapshots,
        });
    };
    const baselineRun = runScripted();
    const baselineParsed = JSON.parse(baselineRun);
    {
        const second = runScripted();
        check(second === baselineRun && baselineParsed.observations.length >= 3,
            `A16 two runs of one input log give identical resolution Observations, diagnostics and runtime World snapshots (${baselineParsed.observations.length} resolutions)`);
    }
    {
        const originalNow = performance.now.bind(performance);
        let frozen = null;
        let jumping = null;
        try {
            performance.now = () => 1000;
            frozen = runScripted();
            let tick = 0;
            performance.now = () => 5000 + ((tick++ % 2) ? 10000 : -10000);
            jumping = runScripted();
        } finally {
            delete performance.now;
            if (performance.now() === 1000) performance.now = originalNow;
        }
        check(frozen === baselineRun && jumping === baselineRun,
            'A17 the same results hold with performance.now frozen and jumping ±10 s: R3 depends only on simulation steps');
    }

    // A18 — orphaned subject: explicit, no consequence.
    {
        const session = headless({ playerSpawn: { x: 320, y: 160 } });
        session.arm('dojo-strike', 'strike-a', 1.2);
        session.step(10);
        session.apply([{ type: 'removeEntity', targetId: 'strike-a' }]);
        session.step();
        const orphaned = session.trace.find((entry) => entry.type === 'terminated' && entry.reason === 'orphaned');
        session.step(stepsUntilDue(1.2));
        const stale = session.trace.find((entry) => entry.type === 'stale-announcement');
        check(orphaned?.step === 11 && session.resolver.inspectPending().length === 0 && stale
            && session.resolvedObservations().length === 0 && session.player.state !== 'BRUISED',
            'A18 a removed subject terminates its moment as orphaned in the next step; its timer later records a stale announcement; no consequence or Observation',
            json({ orphaned, stale }));
    }

    // A19 — runtime identity: a reused id never inherits a pending moment.
    {
        const session = headless({ playerSpawn: { x: 320, y: 160 } });
        session.arm('dojo-strike', 'strike-a', 1.2);
        session.step(5);
        session.apply([
            { type: 'removeEntity', targetId: 'strike-a' },
            { type: 'spawnEntity', factory: () => createEntity({ id: 'strike-a', type: 'r3-test-marker', position: { x: 320, y: 160 }, state: 'IDLE', tags: ['r3-test-marker'], components: { renderable: { shape: 'circle', radius: 10 } } }) },
        ]);
        const unbound = session.resolver.inspectPending()[0];
        session.step();
        const orphaned = session.trace.find((entry) => entry.type === 'terminated' && entry.reason === 'orphaned');
        session.step(stepsUntilDue(1.2));
        const replacementUntouched = session.world.getEntity('strike-a').state === 'IDLE' && session.resolvedObservations().length === 0;
        session.arm('dojo-strike', 'strike-a', 0.5);
        session.runUntilIdle();
        const ownMoment = session.resolvedTrace()[0];
        check(unbound?.subjectBound === false && orphaned?.seq === 1 && replacementUntouched
            && ownMoment?.seq === 2 && session.world.getEntity('strike-a').state === 'STRUCK',
            'A19 when strike-a is replaced by another instance with the same id, the old moment is orphaned (subjectBound false) and never resolves against the new instance; the new instance resolves its own moment',
            json({ unbound, orphaned, ownMoment }));
    }

    // A20 — STOP removes pending runtime moments; repeated PLAY/STOP is exact.
    {
        const disposeSession = headless();
        disposeSession.arm('plain', 'm1', 3);
        disposeSession.arm('plain', 'm2', 3);
        const disposed = disposeSession.resolver.dispose();

        const harness = makePlay(fixtureMap({ playerSpawn: { x: 320, y: 160 } }));
        const authoredBefore = harness.authoredBytes();
        const play = harness.start();
        play.engine.effectSystem.apply([armAfter('dojo-strike', 'strike-a', 1.2), armAfter('plain', 'strike-b', 1.0), armAfter('plain', 'm1', 2.0)]);
        harness.step(10);
        const oldEngine = play.engine;
        const oldResolver = play.engine.worldMoments;
        play.stop();
        const stopped = oldResolver.getDiagnostics().filter((entry) => entry.type === 'terminated' && entry.reason === 'stopped').length;
        for (let i = 0; i < 200; i++) oldEngine.update(DT);
        const noLateConsequence = oldResolver.getDiagnostics().every((entry) => entry.type !== 'resolved')
            && oldEngine.world.getEntity('strike-a').state === 'IDLE' && oldEngine.world.getEntity('player').state !== 'BRUISED';
        let repeatsExact = true;
        let freshSeq = null;
        for (let i = 0; i < 5; i++) {
            harness.start();
            if (harness.play.engine.worldMoments.inspectPending().length !== 0) repeatsExact = false;
            harness.play.engine.effectSystem.apply([armAfter('plain', 'm1', 0.3)]);
            if (i === 0) freshSeq = harness.play.engine.worldMoments.inspectPending()[0]?.seq;
            harness.step(5);
            harness.play.stop();
            if (harness.authoredBytes() !== authoredBefore) repeatsExact = false;
        }
        check(disposed.stopped === 2 && disposeSession.resolver.inspectPending().length === 0
            && stopped === 3 && oldResolver.inspectPending().length === 0 && noLateConsequence
            && freshSeq === 1 && repeatsExact && harness.authoredBytes() === authoredBefore,
            'A20 STOP terminates every pending moment (stopped, no later consequence even if the old engine keeps stepping); fresh PLAY starts empty at seq 1; PLAY/STOP ×5 keeps authored bytes identical',
            json({ disposed, stopped, noLateConsequence, freshSeq, repeatsExact }));
    }

    // A21 — save/reload keeps definitions, never live progress; legacy bytes unchanged.
    {
        const map = fixtureMap();
        const bytes1 = json(serializeWorld(buildWorldFromMapData(map).world));
        const bytes2 = json(serializeWorld(buildWorldFromMapData(JSON.parse(bytes1)).world));
        const definitionsKept = json(JSON.parse(bytes1).worldMomentDefinitions) === json(ALL_DEFINITIONS);

        const live = headless();
        live.arm('dojo-strike', 'strike-a', 5);
        live.arm('plain', 'm1', 5);
        live.step(30);
        const snapshot = json(serializeWorld(live.world));
        const noLiveState = snapshot.includes('worldMomentDefinitions')
            && !/"seq"|"dueSimTime"|"armedBy"|"armedStep"|"pending"|"stale-announcement"/.test(snapshot)
            && JSON.parse(snapshot).worldMomentDefinitions.length === ALL_DEFINITIONS.length;

        const legacyKeys = ['formatVersion', 'size', 'tiles', 'playerSpawn', 'entities', 'sceneId', 'sceneDefinition', 'particleDefinitions', 'manaicDefinition', 'eyePerformanceDefinition', 'compounds'];
        const legacy = serializeWorld(buildWorldFromMapData(fixtureMap({ definitions: null })).world);
        const emptied = serializeWorld(buildWorldFromMapData(fixtureMap({ definitions: [] })).world);

        // The real Map editor path: map.html → main.js → MapSerializer / PlayMode.
        const iframe = document.createElement('iframe');
        iframe.src = `../map.html?r3-gate-a=${Date.now()}`;
        document.body.appendChild(iframe);
        await new Promise((resolve) => iframe.addEventListener('load', resolve, { once: true }));
        const win = iframe.contentWindow;
        for (let i = 0; i < 150 && !win.__cyclopsMap; i++) await delay(win, 20);
        const api = win.__cyclopsMap;
        const mapForEditor = fixtureMap({ markerType: 'workshop-repair-far-pier' });
        api.loadMap(structuredClone(mapForEditor));
        const editorBytes = json(api.serializeCurrent());
        api.loadMap(JSON.parse(editorBytes));
        const editorRoundTrip = json(api.serializeCurrent()) === editorBytes
            && json(JSON.parse(editorBytes).worldMomentDefinitions) === json(ALL_DEFINITIONS);
        iframe.contentDocument.querySelector('#map-header .cyclops-map-btn--play').click();
        const editorPlay = api.playMode;
        const editorWired = editorPlay.active && !!editorPlay.engine?.worldMoments
            && editorPlay.engine.worldMoments.observationSystem === editorPlay.observation;
        editorPlay.engine.effectSystem.apply([armAfter('plain', 'm1', 5)]);
        const editorResolver = editorPlay.engine.worldMoments;
        iframe.contentDocument.querySelector('#map-header .cyclops-map-btn--stop').click();
        const editorStopped = editorResolver.inspectPending().length === 0 && json(api.serializeCurrent()) === editorBytes;
        iframe.remove();

        check(bytes1 === bytes2 && definitionsKept && noLiveState
            && json(Object.keys(legacy)) === json(legacyKeys) && !('worldMomentDefinitions' in emptied)
            && editorRoundTrip && editorWired && editorStopped,
            'A21 non-default definitions round-trip byte-identically (headless and through the real Map editor); runtime snapshots hold no pending state; maps without definitions keep the exact legacy key shape',
            json({ bytesEqual: bytes1 === bytes2, definitionsKept, noLiveState, legacyKeys: Object.keys(legacy), editorRoundTrip, editorWired, editorStopped }));
    }

    // A22 — expression systems are irrelevant to R3 outcomes.
    {
        const script = (driver) => {
            driver.arm('dojo-strike', 'strike-a', 0.6);
            driver.arm('dojo-strike-chained', 'm1', 0.9);
            driver.move(320, 160);
            for (let i = 0; i < 240; i++) driver.step();
            return json({
                records: driver.records().map(({ entityId, momentId, trigger, outcome }) => ({ entityId, momentId, trigger, outcome })),
                states: ['player', 'strike-a', 'strike-b', 'm1'].map((id) => driver.world().getEntity(id)?.state ?? null),
            });
        };
        const headlessDriver = () => {
            const session = headless({ playerSpawn: { x: 300, y: 160 } });
            return {
                arm: (m, s, a) => session.arm(m, s, a),
                move: (x, y) => session.engine.intentSystem.setIntent('player', { type: 'move', position: { x, y } }),
                step: () => session.step(),
                records: () => session.resolvedObservations(),
                world: () => session.world,
            };
        };
        const playDriver = (breakExpression) => {
            const harness = makePlay(fixtureMap({ playerSpawn: { x: 300, y: 160 } }));
            const play = harness.start();
            if (breakExpression) {
                const fail = () => { throw new Error('expression failure (intentional)'); };
                play.audio.trigger = fail;
                play.audio.startLoop = fail;
                play.particles.triggerBurst = fail;
                play.light.fireLightning = fail;
            }
            const records = [];
            play.observation.subscribe('world', (record) => { if (record.type === 'world.moment.resolved') records.push(record); });
            return {
                arm: (m, s, a) => play.engine.effectSystem.apply([armAfter(m, s, a)]),
                move: (x, y) => play.engine.intentSystem.setIntent('player', { type: 'move', position: { x, y } }),
                step: () => harness.step(),
                records: () => records,
                world: () => play.world,
                stop: () => play.stop(),
            };
        };
        const a = script(headlessDriver());
        const bDriver = playDriver(false);
        const b = script(bDriver);
        bDriver.stop();
        const cDriver = playDriver(true);
        const c = script(cDriver);
        cDriver.stop();
        check(a === b && b === c && JSON.parse(a).records.length === 3,
            'A22 identical R3 outcomes headless (no expression), in Map PLAY, and in Map PLAY with audio, particles and lightning failing',
            json({ a, b, c }));
    }

    // A23 — inspection is read-only and bounded.
    {
        const session = headless();
        session.arm('plain', 'm1', 5);
        const view = session.resolver.inspectPending();
        let threw = 0;
        try { view[0].seq = 99; } catch { threw++; }
        try { view.push({}); } catch { threw++; }
        const unchanged = session.resolver.inspectPending()[0].seq === 1 && session.resolver.inspectPending().length === 1;
        captureWarnings(() => { for (let i = 0; i < 40; i++) session.arm('nope', 'm1', 1); });
        const diagnostics = session.resolver.getDiagnostics();
        let diagnosticsFrozen = false;
        try { diagnostics[0].type = 'x'; } catch { diagnosticsFrozen = true; }
        check(Object.isFrozen(view) && Object.isFrozen(view[0]) && threw === 2 && unchanged
            && diagnostics.length === 24 && diagnosticsFrozen,
            'A23 inspection and diagnostics are frozen copies (mutation throws, resolver state unchanged); diagnostics are bounded to 24');
    }

    // A24 — P1 audit and structural scope.
    {
        const audit = [];
        for (const definition of DOJO) {
            for (const effect of [...definition.met, ...definition.unmet]) {
                if (effect.type === 'armWorldMoment' && effect.subjectId === '@subject' && effect.after <= DT) audit.push(definition.id);
            }
        }
        const session = headless();
        let reads = 0;
        const originalRead = session.resolver._read.bind(session.resolver);
        session.resolver._read = (...args) => { reads++; return originalRead(...args); };
        session.arm('dojo-strike', 'strike-a', 1.2);
        session.step(stepsUntilDue(1.2) - 1);
        const readsBeforeDue = reads;
        session.step();
        check(json(WORLD_MOMENT_TRIGGERS) === json(['time', 'ARRIVED', 'BLOCKED']) && audit.length === 0 && readsBeforeDue === 0 && reads === 1,
            'A24 P1 audit: triggers are exactly time | ARRIVED | BLOCKED (no per-step trigger); no Dodge Dojo proof definition re-arms its own subject within one step; no World read happens until a moment is due',
            json({ triggers: WORLD_MOMENT_TRIGGERS, audit, readsBeforeDue, reads }));
    }

    resultEl.textContent = [...lines, `Checks: ${checks}`, `Failures: ${failures}`].join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__r3GateA = { baseline: baselineParsed };
}

run().catch((error) => {
    failures++;
    resultEl.textContent = [...lines, `[ERROR] ${error.stack ?? error.message}`, `Checks: ${checks}`, `Failures: ${failures}`].join('\n');
    resultEl.className = 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
});
