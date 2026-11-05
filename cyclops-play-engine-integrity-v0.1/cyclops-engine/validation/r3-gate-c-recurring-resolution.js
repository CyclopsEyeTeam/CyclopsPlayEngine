// R3 Gate C — Recurring Closed-Loop Resolution.
//
// Proves that an R3 consequence may arm a later scheduled world moment, so a
// world process continues from current authoritative state — using only the
// capability established by Gates A and B. This page adds validation content
// only; no engine or runtime file changes for Gate C.
//
// Proof target: the Aquarium Keeper R3 route (discrete hunger moments), not
// the game. No swimming, destinations, gradual drift, sluggishness or AI.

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
    try { return fn(); } finally { console.warn = original; void messages; }
}
// Same arithmetic as World._updateTimers: decrement, then fire at <= 0.
function stepsUntilDue(after) {
    let time = after;
    let steps = 0;
    for (;;) { steps++; time -= DT; if (time <= 0) return steps; }
}
const D6 = stepsUntilDue(6);
const D4 = stepsUntilDue(4);

// ---- validation-local fixture: the Aquarium R3 case ----------------------

registerEntityDefinition({
    id: 'r3-test-marker', label: 'R3 test marker', category: 'entity',
    create: (position, id) => createEntity({ id, type: 'r3-test-marker', position, state: 'IDLE', tags: ['r3-test-marker'], components: { renderable: { shape: 'circle', radius: 10 } } }),
});
const set = (targetId, state) => ({ type: 'changeEntityState', targetId, state });
// Discrete, meaningful moments: a hunger check every 6 s while fed, every 4 s
// once hungry. Each consequence arms the next moment from the state it left.
const AQUARIUM = [{
    id: 'fish-hunger',
    check: { kind: 'stateIn', states: ['FED'] },
    met: [set('@subject', 'PECKISH'), { type: 'armWorldMoment', momentId: 'fish-hunger', subjectId: '@subject', after: 6 }],
    unmet: [set('@subject', 'HUNGRY'), { type: 'armWorldMoment', momentId: 'fish-hunger', subjectId: '@subject', after: 4 }],
}];

function fixtureMap({ definitions = AQUARIUM } = {}) {
    const map = {
        formatVersion: 1,
        size: { width: 24, height: 14 },
        tiles: Array.from({ length: 14 }, () => Array(24).fill('grass')),
        playerSpawn: { x: 100, y: 260 },
        entities: [
            { definition: 'r3-test-marker', id: 'tank-1', position: { x: 200, y: 120 }, initialState: 'DARK' },
            { definition: 'r3-test-marker', id: 'fish-1', position: { x: 260, y: 160 }, initialState: 'FED' },
        ],
        sceneId: null, sceneDefinition: null, particleDefinitions: [], manaicDefinition: null, eyePerformanceDefinition: null,
        compounds: [],
    };
    if (definitions !== null) map.worldMomentDefinitions = structuredClone(definitions);
    return map;
}

// Code-registered authoritative keeper interactions (the V1 arming path).
function registerKeeper(interactionSystem) {
    const base = { targetTags: ['r3-test-never-discovered'], range: 100000, duration: 0 };
    interactionSystem.register({ ...base, id: 'r3-test-switch-on', label: 'Switch on', requirements: [],
        getEffects: () => [set('tank-1', 'LIT'), { type: 'armWorldMoment', momentId: 'fish-hunger', subjectId: 'fish-1', after: 6, cause: 'switch-on' }] });
    interactionSystem.register({ ...base, id: 'r3-test-feed', label: 'Feed', requirements: [{ type: 'targetStateIn', states: ['LIT'] }],
        getEffects: () => [set('fish-1', 'FED')] });
    interactionSystem.register({ ...base, id: 'r3-test-net-fish', label: 'Net fish', requirements: [],
        getEffects: () => [{ type: 'removeEntity', targetId: 'fish-1' }] });
}

function headless({ definitions } = {}) {
    const { world, player } = buildWorldFromMapData(fixtureMap({ definitions }));
    const engine = new Engine(world);
    registerKeeper(engine.interactionSystem);
    const resolver = engine.worldMoments;
    const observation = new ObservationSystem();
    const observed = [];
    observation.subscribe('*', (record) => observed.push(record));
    resolver.observationSystem = observation;
    const seen = new Set();
    const trace = [];
    const collect = () => { for (const entry of resolver.getDiagnostics()) if (!seen.has(entry)) { seen.add(entry); trace.push(entry); } };
    let stepCount = 0;
    const step = (n = 1) => { for (let i = 0; i < n; i++) { engine.update(DT); stepCount++; collect(); } };
    const stepTo = (target) => step(target - stepCount);
    const apply = (effects) => { engine.effectSystem.apply(effects); collect(); };
    const act = (interactionId) => engine.intentSystem.setIntent('player', { type: 'interact', targetId: 'tank-1', interactionId });
    const move = (x, y) => engine.intentSystem.setIntent('player', { type: 'move', position: { x, y } });
    const resolved = () => trace.filter((entry) => entry.type === 'resolved');
    return { world, player, engine, resolver, observation, observed, trace, collect, step, stepTo, apply, act, move, resolved, steps: () => stepCount };
}

// Steps at which each scheduled hunger moment is due, given its outcomes.
function expectedSteps(outcomes) {
    const steps = [];
    let at = D6; // switch-on arms during step 1's Action phase
    for (const outcome of outcomes) {
        steps.push(at);
        at += outcome === 'met' ? D6 : D4;
    }
    return steps;
}

function makePlay(map) {
    const { world: authoredWorld } = buildWorldFromMapData(map);
    const canvas = document.getElementById('play-canvas');
    const play = new PlayMode({ canvas, renderer: new CanvasRenderer(canvas), hostElement: document.getElementById('play-host'),
        getEditorWorld: () => authoredWorld, editorObservation: new ObservationSystem() });
    const start = () => { play.start(); play.loop.stop(); registerKeeper(play.engine.interactionSystem); return play; };
    const step = (n = 1) => { for (let i = 0; i < n; i++) play.engine.update(DT); };
    return { play, start, step, authoredBytes: () => json(serializeWorld(authoredWorld)) };
}

async function run() {
    // C01 — the chain continues on its own, deterministically, with no input.
    {
        const session = headless();
        session.act('r3-test-switch-on');
        session.stepTo(1 + D6 + D6 + 3 * D4);
        const got = session.resolved().map((entry) => [entry.step, entry.outcome, entry.subjectId]);
        const outcomes = ['met', 'unmet', 'unmet', 'unmet'];
        const want = expectedSteps(outcomes).map((step, index) => [step, outcomes[index], 'fish-1']);
        check(json(got.slice(0, 4)) === json(want) && session.world.getEntity('fish-1').state === 'HUNGRY'
            && session.observed.filter((record) => record.type === 'world.moment.resolved').length === got.length
            && session.resolver.inspectPending().length === 1,
            `C01 after one switch-on and no further input, the hunger process recurs on its own: met at step ${want[0][0]} (6 s), then unmet at ${want[1][0]}, ${want[2][0]}, ${want[3][0]} — one pending moment at a time`,
            json({ got, want }));
    }

    // C02 — feeding before the moment changes what the moment does (inverts probe Q3).
    let fedRun = null;
    {
        const run = (feedAt) => {
            const session = headless();
            session.act('r3-test-switch-on');
            if (feedAt) { session.stepTo(feedAt - 1); session.act('r3-test-feed'); }
            session.stepTo(1500);
            return session;
        };
        const notFed = run(null);
        const fedBefore = run(14 * 60);          // between the 12 s and 16 s moments
        const fedAfter = run(17 * 60);           // just after the 16 s moment
        fedRun = fedBefore;
        const outcomesOf = (session) => session.resolved().map((entry) => [entry.step, entry.outcome]);
        const s3 = expectedSteps(['met', 'unmet', 'unmet'])[2];
        const nf = outcomesOf(notFed);
        const fb = outcomesOf(fedBefore);
        const fa = outcomesOf(fedAfter);
        check(nf[2][0] === s3 && nf[2][1] === 'unmet'
            && fb[2][0] === s3 && fb[2][1] === 'met' && fb[3][0] === s3 + D6 && fb[3][1] === 'unmet'
            && nf[3][0] === s3 + D4
            && fa[2][1] === 'unmet' && fa[3][0] === s3 + D4 && fa[3][1] === 'met',
            `C02 the 16 s moment reads the World at its own step: unfed → unmet (HUNGRY, next in 4 s); fed at 14 s → met (PECKISH, next in 6 s); fed at 17 s → still unmet at 16 s, and the following moment sees FED`,
            json({ notFed: nf.slice(0, 5), fedBefore: fb.slice(0, 5), fedAfter: fa.slice(0, 5) }));
    }

    // C03 — each consequence arms a new pending instance from the resulting state.
    {
        const session = headless();
        session.act('r3-test-switch-on');
        const steps = expectedSteps(['met', 'unmet', 'unmet']);
        const pendingAfter = [];
        for (const at of steps) {
            session.stepTo(at);
            pendingAfter.push(session.resolver.inspectPending().map((record) => ({ seq: record.seq, armedBy: record.armedBy, after: record.after, armedStep: record.armedStep, dueSimTime: record.dueSimTime })));
        }
        const resolvedSeqs = session.resolved().map((entry) => entry.seq);
        const firstPending = pendingAfter[0][0];
        check(json(resolvedSeqs) === json([1, 2, 3])
            && pendingAfter.every((list, index) => list.length === 1 && list[0].seq === index + 2 && list[0].armedBy === `moment:${index + 1}` && list[0].armedStep === steps[index])
            && pendingAfter[0][0].after === 6 && pendingAfter[1][0].after === 4 && pendingAfter[2][0].after === 4
            && Math.abs(firstPending.dueSimTime - (steps[0] * DT + 6)) < 1e-9,
            'C03 every resolution arms a new pending instance (seq 2, 3, 4 …) armed by the moment that just resolved; its delay follows the resulting state (6 s after PECKISH, 4 s after HUNGRY)',
            json({ resolvedSeqs, pendingAfter }));
    }

    // C04 — exactly one resolution per moment; no same-step recursion; bounded pending.
    {
        const session = headless();
        session.act('r3-test-switch-on');
        let maxPending = 0;
        let sameStepViolation = false;
        for (let i = 0; i < 7200; i++) {
            const before = session.resolved().length;
            session.step();
            const fresh = session.resolved().slice(before);
            const pending = session.resolver.inspectPending();
            maxPending = Math.max(maxPending, pending.length);
            if (fresh.length > 1) sameStepViolation = true;
            if (fresh.length === 1 && !(pending.length === 1 && pending[0].state === 'PENDING' && pending[0].armedStep === fresh[0].step)) sameStepViolation = true;
        }
        const seqs = session.resolved().map((entry) => entry.seq);
        const observations = session.observed.filter((record) => record.type === 'world.moment.resolved').length;
        check(!sameStepViolation && maxPending === 1 && new Set(seqs).size === seqs.length && observations === seqs.length && seqs.length >= 25,
            `C04 over a 120 s chain (${seqs.length} moments) each moment resolves exactly once, at most one per step, its successor still PENDING at the end of the arming step; pending never exceeds 1`,
            json({ seqs: seqs.length, observations, maxPending }));
    }

    // C05 — the P1 boundary.
    {
        const audit = [];
        for (const definition of AQUARIUM) {
            for (const effect of [...definition.met, ...definition.unmet]) {
                if (effect.type === 'armWorldMoment' && !(effect.after > DT)) audit.push(definition.id);
            }
        }
        const session = headless();
        let reads = 0;
        const originalRead = session.resolver._read.bind(session.resolver);
        session.resolver._read = (...args) => { reads++; return originalRead(...args); };
        let inResolve = false;
        const originalResolveStep = session.resolver.resolveStep.bind(session.resolver);
        session.resolver.resolveStep = (...args) => { inResolve = true; try { return originalResolveStep(...args); } finally { inResolve = false; } };
        const written = new Set();
        session.engine.eventBus.on('entity:stateChanged', (p) => { if (inResolve) written.add(`${p.entityId}:${typeof p.next}:${p.next}`); });
        const fishComponents = json(session.world.getEntity('fish-1').components);
        session.act('r3-test-switch-on');
        session.step(7200);
        const steps = session.resolved().map((entry) => entry.step);
        const minGap = Math.min(...steps.slice(1).map((step, index) => step - steps[index]));
        check(json(WORLD_MOMENT_TRIGGERS) === json(['time', 'ARRIVED', 'BLOCKED']) && audit.length === 0
            && reads === steps.length && minGap >= D4
            && [...written].every((entry) => /^fish-1:string:(PECKISH|HUNGRY)$/.test(entry))
            && json(session.world.getEntity('fish-1').components) === fishComponents,
            `C05 P1 stays unavailable: no per-step trigger; no definition re-arms within one step; the World is read only when a moment is due (${reads} reads for ${steps.length} moments, closest ${minGap} steps apart); only discrete string states change and no numeric component evolves`,
            json({ audit, reads, moments: steps.length, minGap, written: [...written] }));
    }

    // C06 — removing the subject ends the chain explicitly; a reused id inherits nothing.
    {
        const removed = headless();
        removed.act('r3-test-switch-on');
        removed.stepTo(499);
        removed.act('r3-test-net-fish');
        removed.step();                                             // removal (Action) and orphan scan (final phase) in step 500
        const orphaned = removed.trace.find((entry) => entry.type === 'terminated' && entry.reason === 'orphaned');
        const pendingAfterRemoval = removed.resolver.inspectPending().length;
        removed.stepTo(800);
        const stale = removed.trace.find((entry) => entry.type === 'stale-announcement');
        removed.apply([{ type: 'spawnEntity', factory: () => createEntity({ id: 'fish-1', type: 'r3-test-marker', position: { x: 260, y: 160 }, state: 'FED', tags: ['r3-test-marker'], components: { renderable: { shape: 'circle', radius: 10 } } }) }]);
        removed.stepTo(3000);
        const replacement = removed.world.getEntity('fish-1');

        const swapped = headless();
        swapped.act('r3-test-switch-on');
        swapped.stepTo(500);
        swapped.apply([
            { type: 'removeEntity', targetId: 'fish-1' },
            { type: 'spawnEntity', factory: () => createEntity({ id: 'fish-1', type: 'r3-test-marker', position: { x: 260, y: 160 }, state: 'FED', tags: ['r3-test-marker'], components: { renderable: { shape: 'circle', radius: 10 } } }) },
        ]);
        const unbound = swapped.resolver.inspectPending()[0];
        swapped.stepTo(3000);
        check(orphaned?.step === 500 && orphaned.seq === 2 && pendingAfterRemoval === 0 && stale?.seq === 2
            && removed.resolved().length === 1 && replacement.state === 'FED' && removed.resolver.inspectPending().length === 0
            && unbound?.subjectBound === false && swapped.resolved().length === 1 && swapped.world.getEntity('fish-1').state === 'FED'
            && swapped.trace.some((entry) => entry.reason === 'orphaned' && entry.seq === 2),
            'C06 netting the fish orphans its pending moment in that step (diagnostic, not gameplay cancellation); the timer later only records a stale announcement; a replacement fish-1 — later or in the same window — never inherits the chain',
            json({ orphaned, stale, unbound }));
    }

    // C07 — no timer-handle entities and no hidden player request.
    {
        const session = headless();
        session.act('r3-test-switch-on');
        session.step();
        const ids = json([...session.world.allEntities()].map((entity) => entity.id).sort());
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
        let idsStable = true;
        let actionSeen = false;
        for (let i = 0; i < 7200; i++) {
            session.step();
            if (session.engine.actionSystem.getCurrentAction('player')) actionSeen = true;
            if (i % 600 === 0 && json([...session.world.allEntities()].map((entity) => entity.id).sort()) !== ids) idsStable = false;
        }
        check(idsStable && json([...session.world.allEntities()].map((entity) => entity.id).sort()) === ids
            && session.engine.intentSystem.getIntent('player') === intent && json(intent) === intentJson
            && violations.length === 0 && !actionSeen && session.resolved().length >= 25,
            'C07 the chain uses no timer-handle entity (entity ids constant for 120 s) and no hidden player request (Intent unchanged, no Action, no setIntent/clearIntent/moveTo/stop from R3)',
            json({ violations, actionSeen }));
    }

    // C08 — deterministic replay, independent of the render clock.
    {
        const scripted = () => {
            const session = headless();
            const script = { 0: () => session.act('r3-test-switch-on'), 840: () => session.act('r3-test-feed'), 1500: () => session.move(300, 300), 3000: () => session.act('r3-test-feed') };
            const snapshots = [];
            let count = 0;
            for (let i = 0; i < 7200; i++) {
                script[i]?.();
                session.step();
                if (session.resolved().length !== count) { count = session.resolved().length; snapshots.push(json(serializeWorld(session.world))); }
            }
            return json({ observations: session.observed.filter((record) => record.type === 'world.moment.resolved').map(stripTimestamp), trace: session.trace, snapshots });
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
        const parsed = JSON.parse(first);
        check(first === second && first === frozen && first === jumping && parsed.observations.length >= 25
            && parsed.observations.some((record) => record.outcome === 'met') && parsed.observations.some((record) => record.outcome === 'unmet'),
            `C08 a 120 s chain with two feedings and keeper movement replays identically (${parsed.observations.length} resolutions, Observations, diagnostics and World snapshots), also with performance.now frozen or jumping ±10 s`);
    }

    // C09 — STOP mid-chain.
    {
        const harness = makePlay(fixtureMap());
        const authoredBefore = harness.authoredBytes();
        let ok = true;
        const details = [];
        for (let i = 0; i < 3; i++) {
            const play = harness.start();
            const freshClean = play.engine.worldMoments.inspectPending().length === 0 && play.world.getEntity('fish-1').state === 'FED' && play.world.getEntity('tank-1').state === 'DARK';
            const records = [];
            play.observation.subscribe('world', (record) => { if (record.type === 'world.moment.resolved') records.push(record); });
            play.engine.intentSystem.setIntent('player', { type: 'interact', targetId: 'tank-1', interactionId: 'r3-test-switch-on' });
            harness.step(900);                         // two moments resolved, the third pending
            const beforeStop = records.length;
            const resolver = play.engine.worldMoments;
            const oldEngine = play.engine;
            const fishAtStop = oldEngine.world.getEntity('fish-1').state;
            play.stop();
            const stopped = resolver.getDiagnostics().filter((entry) => entry.reason === 'stopped').length;
            for (let s = 0; s < 2400; s++) oldEngine.update(DT);
            const lateRecords = records.length - beforeStop;
            details.push({ freshClean, beforeStop, stopped, lateRecords, fishAtStop, fishAfter: oldEngine.world.getEntity('fish-1').state, pendingAfter: resolver.inspectPending().length });
            if (!freshClean || beforeStop !== 2 || stopped !== 1 || lateRecords !== 0 || oldEngine.world.getEntity('fish-1').state !== fishAtStop
                || resolver.inspectPending().length !== 0 || harness.authoredBytes() !== authoredBefore) ok = false;
        }
        check(ok, 'C09 STOP mid-chain ends the pending moment (stopped); stepping the old runtime for 40 s applies nothing; each fresh PLAY starts with no inherited chain; authored bytes stay identical across three cycles',
            json(details));
    }

    // C10 — save/reload keeps the definition, never the running chain.
    {
        const map = fixtureMap();
        const bytes1 = json(serializeWorld(buildWorldFromMapData(map).world));
        const bytes2 = json(serializeWorld(buildWorldFromMapData(JSON.parse(bytes1)).world));
        const definitionKept = json(JSON.parse(bytes1).worldMomentDefinitions) === json(AQUARIUM);
        const live = headless();
        live.act('r3-test-switch-on');
        live.stepTo(900);
        const snapshot = json(serializeWorld(live.world));
        const noRuntime = !/"seq"|"dueSimTime"|"armedBy"|"armedStep"|"pending"/.test(snapshot) && JSON.parse(snapshot).worldMomentDefinitions.length === 1;
        const { world: reloaded } = buildWorldFromMapData(JSON.parse(snapshot));
        const reloadedEngine = new Engine(reloaded);
        let reloadedResolutions = 0;
        reloadedEngine.worldMoments.observationSystem = { emit: (record) => { if (record.type === 'world.moment.resolved') reloadedResolutions++; } };
        const pendingOnReload = reloadedEngine.worldMoments.inspectPending().length;
        for (let i = 0; i < 2400; i++) reloadedEngine.update(DT);
        const harness = makePlay(JSON.parse(bytes1));
        const play = harness.start();
        const authoredPlay = play.engine.worldMoments.inspectPending().length === 0 && play.world.getEntity('fish-1').state === 'FED' && play.world.getEntity('tank-1').state === 'DARK';
        play.stop();
        check(bytes1 === bytes2 && definitionKept && noRuntime && pendingOnReload === 0 && reloadedResolutions === 0 && authoredPlay,
            'C10 the authored hunger definition round-trips byte-identically; a mid-chain snapshot carries no pending moment and, reloaded, never resumes the chain; PLAY from the reloaded authored map begins from authored truth',
            json({ definitionKept, noRuntime, pendingOnReload, reloadedResolutions, authoredPlay }));
    }

    // C11 — exclusions hold and ordinary Movement is still the golden reference.
    {
        const keeperTrace = (definitions) => {
            const session = captureWarnings(() => headless({ definitions }));
            const script = { 0: () => session.act('r3-test-switch-on'), 200: () => session.move(400, 300), 700: () => session.move(120, 80), 1100: () => session.act('r3-test-feed'), 1300: () => session.move(500, 400) };
            const trace = [];
            const fishPositions = new Set();
            captureWarnings(() => {
                for (let i = 0; i < 2400; i++) {
                    script[i]?.();
                    session.step();
                    trace.push([session.player.position.x, session.player.position.y]);
                    const fish = session.world.getEntity('fish-1');
                    fishPositions.add(`${fish.position.x},${fish.position.y}`);
                }
            });
            return { trace: json(trace), fishPositions: fishPositions.size, fishHasMovement: 'movement' in session.world.getEntity('fish-1').components, resolutions: session.resolved().length };
        };
        const withR3 = keeperTrace(AQUARIUM);
        const withoutR3 = keeperTrace(null);
        const golden = await (await fetch('r3-movement-reference.golden.json', { cache: 'no-store' })).text();
        const now = json(runMovementReferenceScenarios({ World, Engine, createEntity, createPlayer }));
        check(withR3.resolutions >= 5 && withR3.trace === withoutR3.trace && withR3.fishPositions === 1 && !withR3.fishHasMovement
            && now === golden,
            'C11 exclusions hold: the fish never moves and has no movement (no swimming or destinations); the keeper\'s movement is identical with and without the R3 chain (no R4); ordinary Movement still matches the golden reference byte for byte',
            json({ resolutions: withR3.resolutions, sameKeeper: withR3.trace === withoutR3.trace, fishPositions: withR3.fishPositions, golden: now === golden }));
    }

    void fedRun;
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
