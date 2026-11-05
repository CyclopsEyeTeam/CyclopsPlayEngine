// Goblin Bell Slingshot — creation-level validation.
//
// The saved Map is the game. These checks play it through the player's own
// Intents (walk, release), the way a person would, and prove the creation's
// ownership: the player owns aim/pull/release; after release the World owns
// the stone, its planar flight, its ARRIVED/BLOCKED truth and the outcome,
// resolved by the Map's authored R3 world moments against the World as it is
// then. No engine file is touched by this creation.

import '../src/content/entities.js';
import { GOBLIN_BELL, HELD_RELEASE_INTERACTION, bodyOf, holdProperties, reachOf, registerGoblinBellHeldRelease, solveSling, stonesIn } from '../src/content/goblinBellContent.js';
import { GOBLIN_BELL_BUILD, HOLD_STEP, advanceHold, aroundSling, armStrength, bandLimit, holdPossibility, holdStrain, holdTurning, resolveSling, restingHold, settleHold, slingFrame } from '../src/content/goblinBellSling.js';
import { createGoblinBellHold, grabReach } from '../src/content/goblinBellHold.js';
import { SETTLE_MS, SNAP_MS, considerRelease, createGoblinBellThink, forksOf, snapShare } from '../src/content/goblinBellThink.js';
import { createEntity } from '../src/world/Entity.js';
import { World } from '../src/world/World.js';
import { buildWorldFromMapData, serializeWorld } from '../src/content/MapSerializer.js?v=geometry-maps-1';
import { Engine } from '../src/engine/Engine.js?v=space-seam-2';
import { MovementSystem } from '../src/movement/MovementSystem.js?v=space-seam-2';
import { ObservationSystem } from '../src/observation/ObservationSystem.js';
import { validateAuthoredMapData } from '../src/content/AuthoringReferenceValidator.js';
import { getEntityDefinition } from '../src/content/ContentRegistry.js';
import { PlayMode } from '../src/map/PlayMode.js?v=space-seam-2';
import { CanvasRenderer } from '../src/rendering/CanvasRenderer.js';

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
const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));

const MAP_URL = '../src/content/seed/goblin-bell-slingshot.map.json';
const MAP_TEXT = await (await fetch(MAP_URL, { cache: 'no-store' })).text();
const MAP = JSON.parse(MAP_TEXT);
const AUTHORED_STONES = stonesIn({ state: MAP.entities.find((entry) => entry.id === 'pouch-1').initialState });
const BELL_IDS = ['bell-1', 'bell-2', 'bell-3', 'bell-4'];
const position = (id) => MAP.entities.find((entry) => entry.id === id).position;

function makePlay(map, { canvas = document.getElementById('play-canvas'), hostElement = document.getElementById('play-host') } = {}) {
    const { world: authoredWorld } = buildWorldFromMapData(structuredClone(map));
    const play = new PlayMode({ canvas, renderer: new CanvasRenderer(canvas), hostElement,
        getEditorWorld: () => authoredWorld, editorObservation: new ObservationSystem() });
    const start = () => { play.start(); play.loop.stop(); return play; };
    return { play, start, authoredWorld, authoredBytes: () => json(serializeWorld(authoredWorld)) };
}

// One session, headless (no expression at all) or Map PLAY (stepped manually).
function session({ kind = 'headless', map = MAP, renderFrames = false, prepare = null, onStep = null, surface = undefined, standAt = null } = {}) {
    let engine;
    let world;
    let play = null;
    let observation;
    let authoredBytes = null;
    if (kind === 'headless') {
        ({ world } = buildWorldFromMapData(structuredClone(map)));
        engine = new Engine(world);
        observation = new ObservationSystem();
        engine.worldMoments.observationSystem = observation;
    } else {
        const made = makePlay(map, surface);
        play = made.start();
        ({ authoredBytes } = made);
        ({ engine, world, observation } = play);
    }
    prepare?.({ engine, world, play });
    // Validation-local placement: the player already standing somewhere (as G14 and G16 place them).
    if (standAt) { world.getEntity('player').position.x = standAt.x; world.getEntity('player').position.y = standAt.y; }
    // This run's held release (the page registers it per run; a headless round lets go of holds too).
    registerGoblinBellHeldRelease(engine.interactionSystem, engine.intentSystem);
    const rt = { kind, engine, world, play, observation, authoredBytes, resolver: engine.worldMoments, player: world.getEntity('player'),
        trace: [], events: [], observed: [], failed: [], steps: 0, inStep: false, stonePath: [] };
    rt.at = () => (rt.inStep ? rt.steps + 1 : rt.steps + 0.5);
    observation.subscribe('*', (record) => rt.observed.push(record));
    for (const name of ['entity:stateChanged', 'entity:spawned', 'entity:removed']) engine.eventBus.on(name, (payload) => rt.events.push({ at: rt.at(), name, ...payload }));
    engine.eventBus.on('action:failed', (payload) => rt.failed.push(payload.reason));
    const seen = new Set();
    rt.collect = () => { for (const entry of rt.resolver.getDiagnostics()) if (!seen.has(entry)) { seen.add(entry); rt.trace.push(entry); } };
    rt.step = (n = 1) => {
        for (let i = 0; i < n; i++) {
            rt.inStep = true;
            try { engine.update(DT); } finally { rt.inStep = false; }
            rt.steps++;
            rt.collect();
            const stone = world.getEntity('stone-1');
            rt.stonePath.push(stone ? [stone.position.x, stone.position.y] : null);
            if (renderFrames) play.loop.render();
            onStep?.(rt);
        }
    };
    rt.apply = (effects) => { engine.effectSystem.apply(effects); rt.collect(); };
    rt.move = (x, y) => engine.intentSystem.setIntent('player', { type: 'move', position: { x, y } });
    rt.release = () => { engine.intentSystem.setIntent('player', { type: 'interact', targetId: 'sling-1', interactionId: 'goblin-bell:release' }); rt.step(); };
    rt.state = (id) => world.getEntity(id)?.state ?? null;
    rt.states = () => Object.fromEntries([...world.allEntities()].map((entity) => [entity.id, entity.state]));
    rt.resolved = () => rt.trace.filter((entry) => entry.type === 'resolved');
    rt.resolvedObservations = () => rt.observed.filter((record) => record.type === 'world.moment.resolved');
    rt.stones = () => [...world.allEntities()].filter((entity) => entity.type === 'goblin-stone');
    rt.stop = () => { if (play?.active) play.stop(); };
    return rt;
}

// ---- the player's own moves -------------------------------------------------

// The sling resolves every release (goblinBellSling.js). A "pull" here is how
// far the pouch is drawn back: the pouch is held at sling − pull.
const SLING_BODY = getEntityDefinition('goblin-sling').create(position('sling-1'), 'sling-1');
const solveFor = (pull) => solveSling(SLING_BODY, { x: -pull.x, y: -pull.y });
// The pull whose resolved release lands exactly on `target`: Newton's method on the sling itself.
function pullFor(target) {
    const sling = position('sling-1');
    let pull = { x: (target.x - sling.x) / 1.9, y: (target.y - sling.y) / 1.9 };
    for (let i = 0; i < 60; i++) {
        const at = solveFor(pull).landing;
        const error = { x: at.x - target.x, y: at.y - target.y };
        if (Math.hypot(error.x, error.y) < 1e-10) break;
        const h = 1e-6;
        const ax = solveFor({ x: pull.x + h, y: pull.y }).landing;
        const ay = solveFor({ x: pull.x, y: pull.y + h }).landing;
        const j = [[(ax.x - at.x) / h, (ay.x - at.x) / h], [(ax.y - at.y) / h, (ay.y - at.y) / h]];
        const det = j[0][0] * j[1][1] - j[0][1] * j[1][0];
        pull = { x: pull.x - (j[1][1] * error.x - j[0][1] * error.y) / det, y: pull.y - (-j[1][0] * error.x + j[0][0] * error.y) / det };
    }
    return pull;
}
// Whether the arm from `body` to `hand` (offsets from the sling's centre) passes through the sling's
// frame: an independent restatement of the frame's geometry (the sling stands upright, 30 px tall, at
// its own centre), not the hold's code. A hand on the frame, or an arm past a fork end, does not.
function armThroughFrame(body, hand) {
    if (!(body.x * hand.x < 0) || Math.abs(body.x) <= 1e-9 || Math.abs(hand.x) <= 1e-9) return false;
    const t = body.x / (body.x - hand.x);
    return Math.abs(body.y + (hand.y - body.y) * t) < 15 - 1e-9;
}
// The player as the engine creates it: its drawn body, and the reach derived from it.
const PLAYER = getEntityDefinition('player').create({ x: 0, y: 0 });
const REACH = reachOf(PLAYER);
const PROPS = holdProperties(PLAYER);
// Where the player's body is, as the hold sees it (no grip): an offset from the sling's centre.
const bodyAt = (rt) => ({ x: (rt.play?.player ?? rt.player).position.x - SLING_BODY.position.x, y: (rt.play?.player ?? rt.player).position.y - SLING_BODY.position.y });
const SPAWN_BODY = { x: MAP.playerSpawn.x - position('sling-1').x, y: MAP.playerSpawn.y - position('sling-1').y };
// A step inside the player's reach, straight behind the sling: where a player stands to take hold of it.
const GRAB_BODY = { x: -0.75 * REACH, y: 0 };
const GRAB_STANCE = { x: position('sling-1').x + GRAB_BODY.x, y: position('sling-1').y + GRAB_BODY.y };
// The bands' limit, from the sling's frame and its authored bandMaxStretch: the most a band can stretch,
// and how far straight back the pouch is with both bands that far (the hardest a sling can be drawn).
const LIMIT = bandLimit(SLING_BODY, PROPS);
// What holds the pouch still at `pouch` with the body at `body` (offsets from the sling): there the hand
// pulls exactly against the bands' resultant, its grip giving resultant / grip, and the pointer leads the
// hand just far enough for the arm, at that reach, to pull that hard (half its strength one reach ahead).
// null where the arm cannot hold the pouch there.
function heldFor(pouch, body) {
    const { resultant, pullStrength } = solveSling(SLING_BODY, pouch);
    const hand = { x: pouch.x - resultant.x / GOBLIN_BELL.gripStiffness, y: pouch.y - resultant.y / GOBLIN_BELL.gripStiffness };
    if (pullStrength === 0) return { hand, request: hand, strain: 0 };
    const along = { x: -resultant.x / pullStrength, y: -resultant.y / pullStrength };
    const strain = pullStrength / armStrength(hand, body, along, PROPS);
    if (!(strain < 1) || Math.hypot(hand.x - body.x, hand.y - body.y) > REACH) return null;
    const lead = (REACH * strain) / (1 - strain);
    return { hand, request: { x: hand.x + along.x * lead, y: hand.y + along.y * lead }, strain };
}
// The pointer request (an offset) that holds the pouch at sling − pull, from where the body stands.
const aimFor = (pull, body = GRAB_BODY) => heldFor({ x: -pull.x, y: -pull.y }, body).request;
// Where a player stands still to draw the pouch to sling − pull: a step inside their reach of the sling
// (where they take hold, as GRAB_BODY), on the line the pouch is drawn along. `stance` is a World point.
// Nothing about the shot comes from walking: the player stands there, takes hold, draws and lets go.
function stanceFor(pouch, distance = 0.75 * REACH) {
    const r = Math.hypot(pouch.x, pouch.y);
    const out = r > 1e-9 ? { x: pouch.x / r, y: pouch.y / r } : { x: -1, y: 0 };
    return { x: out.x * distance, y: out.y * distance };
}
// How a player at the drawn scale holds the pouch at sling − pull, standing still: their body at
// stanceFor, their hand where it holds the pouch, the pointer where it asks the hand to be.
function heldPlan(pull, distance = 0.75 * REACH) {
    const pouch = { x: -pull.x, y: -pull.y };
    const body = stanceFor(pouch, distance);
    const held = heldFor(pouch, body);
    const { resultant } = solveSling(SLING_BODY, pouch);
    const hand = held?.hand ?? { x: pouch.x - resultant.x / GOBLIN_BELL.gripStiffness, y: pouch.y - resultant.y / GOBLIN_BELL.gripStiffness };
    return { pull, pouch, hand, body, stance: { x: position('sling-1').x + body.x, y: position('sling-1').y + body.y }, request: held?.request ?? null, strain: held?.strain ?? null };
}
function walkTo(rt, point) {
    rt.move(point.x, point.y);
    rt.step();
    for (let i = 0; i < 900 && rt.player.components.movement.target; i++) rt.step();
}
function untilReady(rt) { for (let i = 0; i < 900 && rt.state('sling-1') !== 'READY'; i++) rt.step(); }
function waitFor(rt, id, state) { for (let i = 0; i < 900 && rt.state(id) !== state; i++) rt.step(); }
// A shot at the drawn scale: the player walks up to the stance they draw `target` from (a step inside
// their reach of the sling, on the line of the draw) — `aim` — and, standing there, lets go — `letGo` —
// with the release Intent a hold commits: the pouch and the hand holding it. The release's own defence
// re-checks that such a hold could exist where the player stands. (The standing release, the body
// drawing the pouch in to itself, reaches no bell.)
function aim(rt, target) {
    const plan = heldPlan(pullFor(typeof target === 'string' ? position(target) : target));
    walkTo(rt, plan.stance);
    rt.aimed = plan;
    return plan;
}
function letGo(rt) {
    const engine = rt.engine;
    if (!engine.interactionSystem.getDefinition(HELD_RELEASE_INTERACTION)) registerGoblinBellHeldRelease(engine.interactionSystem, engine.intentSystem);
    engine.intentSystem.setIntent('player', { type: 'interact', targetId: 'sling-1', interactionId: HELD_RELEASE_INTERACTION, pouch: { ...rt.aimed.pouch }, hand: { ...rt.aimed.hand } });
    rt.step();
}
// The opening shot: straight down the range into grass.
const OPENING_TARGET = solveSling(SLING_BODY, { x: -30, y: 0 }).landing;
function openingShot(rt) { aim(rt, OPENING_TARGET); letGo(rt); untilReady(rt); }
// A complete round: opening shot, then each bell; pit bells are let go of as their lid opens.
function solve(rt) {
    openingShot(rt);
    for (const id of ['bell-1', 'bell-2']) { aim(rt, id); letGo(rt); untilReady(rt); }
    for (const [id, lid] of [['bell-3', 'lid-3'], ['bell-4', 'lid-4']]) {
        aim(rt, id);
        waitFor(rt, lid, 'SHUT');
        waitFor(rt, lid, 'OPEN');
        letGo(rt);
        untilReady(rt);
    }
    rt.step(30);
    return rt;
}
const movementResolutions = (rt) => rt.resolved().filter((entry) => entry.trigger !== 'time');

async function run() {
    // G01 — AUTHOR → SAVE → RELOAD → PLAY.
    {
        const bytes = json(serializeWorld(buildWorldFromMapData(structuredClone(MAP)).world));
        const pretty = `${JSON.stringify(serializeWorld(buildWorldFromMapData(JSON.parse(MAP_TEXT)).world), null, 2)}\n`;
        const reloaded = json(serializeWorld(buildWorldFromMapData(JSON.parse(bytes)).world));
        const issues = validateAuthoredMapData(MAP);
        const defaults = {
            pouch: getEntityDefinition('goblin-pouch').create({ x: 0, y: 0 }, 'x').state,
        };
        const rt = session({ kind: 'play' });
        const atPlay = ['pouch-1', 'drum-1', 'lid-3', 'lid-4', 'banner-1', ...BELL_IDS].map((id) => rt.state(id));
        rt.stop();
        check(pretty === MAP_TEXT && reloaded === bytes && issues.length === 0
            && MAP.worldMomentDefinitions.length === 18 && MAP.particleDefinitions.length === 3
            && MAP.entities.find((entry) => entry.id === 'pouch-1').initialState === 'STONES-7' && defaults.pouch === 'STONES-5'
            && json(atPlay) === json(['STONES-7', 'SILENT', 'OPEN', 'OPEN', 'RAISED', 'HUNG', 'HUNG', 'HUNG', 'HUNG']),
            'G01 the saved Map is genuine serializer output and reloads byte-identically; it validates clean (18 authored world moments, 3 authored particle bursts); PLAY starts from its non-default authored values (7 stones, where the definition default is 5)',
            json({ issues, atPlay, defaults }));
    }

    // G02 — release: one World-owned stone; the player stays free.
    {
        const still = session({ standAt: GRAB_STANCE });       // standing within reach of the sling
        const sent = still.engine.intentSystem.setIntent('player', { type: 'interact', targetId: 'sling-1', interactionId: 'goblin-bell:release' });
        const pull = { x: position('sling-1').x - still.player.position.x, y: position('sling-1').y - still.player.position.y };
        still.step();
        const stone = still.world.getEntity('stone-1');
        const launched = stone && { target: { ...stone.components.movement.target }, speed: stone.components.movement.speed, actor: 'actor' in stone.components };
        const expected = solveSling(SLING_BODY, settleHold(SLING_BODY, { x: -pull.x, y: -pull.y }, { x: -pull.x, y: -pull.y }, PROPS).pouch);
        const intentAfter = still.engine.intentSystem.getIntent('player');
        untilReady(still);
        const walking = session({ standAt: GRAB_STANCE });
        walking.release();
        walking.move(260, 520);                  // the player walks off while the stone flies
        const startedAt = { ...walking.player.position };
        untilReady(walking);
        const stoneTrack = (rt) => json(rt.stonePath.filter(Boolean));
        check(still.stones().length === 0 && launched && !launched.actor
            && launched.target.x === expected.landing.x && launched.target.y === expected.landing.y && launched.speed === expected.speed
            && Math.abs(expected.distance - expected.speed * GOBLIN_BELL.flightSeconds) < 1e-9
            && intentAfter === sent && still.engine.intentSystem.getIntent('stone-1') === null
            && still.events.filter((event) => event.name === 'entity:spawned').length === 1
            && Math.hypot(walking.player.position.x - startedAt.x, walking.player.position.y - startedAt.y) > 60
            && stoneTrack(walking) === stoneTrack(still) && walking.resolved().length === still.resolved().length,
            'G02 a release creates exactly one stone that owns its own planar destination and speed, exactly as the sling resolved them for where the body holds the pouch (landing = speed × 0.8 s); it is not an actor and has no Intent; the player\'s release Intent is left as sent; a player who walks away mid-flight leaves the stone\'s flight and resolution identical',
            json({ expected: { landing: expected.landing, speed: expected.speed }, launched, moved: walking.player.position }));
    }

    // G03 — ARRIVED and BLOCKED each resolve once; one shot never resolves both.
    {
        const landed = session();
        openingShot(landed);
        const arrivedRows = movementResolutions(landed).map((entry) => [entry.momentId, entry.trigger]);
        const arrivedSuperseded = landed.trace.filter((entry) => entry.reason === 'superseded').map((entry) => entry.momentId);
        // A validation-local wall across the lane, met head-on by the same opening shot.
        const walled = structuredClone(MAP);
        for (const row of [11, 12, 13]) walled.tiles[row][14] = 'wall';
        const blocked = session({ map: walled });
        openingShot(blocked);
        const blockedRows = movementResolutions(blocked).map((entry) => [entry.momentId, entry.trigger, entry.outcome]);
        const blockedSuperseded = blocked.trace.filter((entry) => entry.reason === 'superseded').map((entry) => entry.momentId);
        const lastStone = blocked.stonePath.filter(Boolean).at(-1);
        check(json(arrivedRows) === json([['stone-lands', 'ARRIVED']]) && json(arrivedSuperseded) === json(['stone-blocked'])
            && json(blockedRows) === json([['stone-blocked', 'BLOCKED', 'unmet']]) && json(blockedSuperseded) === json(['stone-lands'])
            && lastStone[0] < 448 && blocked.state('sling-1') === 'READY' && blocked.stones().length === 0
            && landed.resolvedObservations().filter((record) => record.trigger !== 'time').length === 1
            && blocked.resolvedObservations().filter((record) => record.trigger !== 'time').length === 1,
            'G03 a landing resolves ARRIVED once (its BLOCKED alternative superseded); the same shot met head-on by a wall resolves BLOCKED once (its ARRIVED alternative superseded), the stone stopping at the wall; each shot produces exactly one movement-reached resolution',
            json({ arrivedRows, blockedRows, lastStone }));
    }

    // G04 — the World at resolution decides (the property that earned R3).
    {
        const pitShot = (phase) => {
            const rt = session();
            openingShot(rt);                       // wakes the camp
            aim(rt, 'bell-3');
            if (phase === 'just-opened') { waitFor(rt, 'lid-3', 'SHUT'); waitFor(rt, 'lid-3', 'OPEN'); }
            if (phase === 'about-to-shut') { waitFor(rt, 'lid-3', 'SHUT'); waitFor(rt, 'lid-3', 'OPEN'); rt.step(Math.round(1.45 / DT)); }
            if (phase === 'about-to-open') { waitFor(rt, 'lid-3', 'OPEN'); waitFor(rt, 'lid-3', 'SHUT'); rt.step(Math.round(0.8 / DT)); }
            const atRelease = rt.state('lid-3');
            const observed = [];
            const original = rt.resolver._read.bind(rt.resolver);
            rt.resolver._read = (check, subject) => { if (subject.id === 'lid-3') observed.push(subject.state); return original(check, subject); }; // read-only witness
            letGo(rt);
            const stone = rt.world.getEntity('stone-1');
            const target = stone ? json(stone.components.movement.target) : null;
            untilReady(rt);
            const ring = rt.resolved().find((entry) => entry.momentId === 'ring-bell-3');
            return { atRelease, atRead: observed[0], outcome: ring?.outcome, bell: rt.state('bell-3'), lid: rt.state('lid-3'), target };
        };
        const a = pitShot('just-opened');
        const b = pitShot('about-to-shut');
        const c = pitShot('about-to-open');
        evidence.currentWorld = { a, b, c };
        check(a.atRelease === 'OPEN' && a.atRead === 'OPEN' && a.outcome === 'met' && a.bell === 'RUNG' && a.lid === 'BROKEN'
            && b.atRelease === 'OPEN' && b.atRead === 'SHUT' && b.outcome === 'unmet' && b.bell === 'HUNG'
            && c.atRelease === 'SHUT' && c.atRead === 'OPEN' && c.outcome === 'met' && c.bell === 'RUNG'
            && a.target === b.target && b.target === c.target,
            'G04 three identically aimed stones at a pit bell resolve by the lid as it is when the stone lands, not at release: open→open rings it; open at release but shut at landing clonks (bell still hanging); shut at release but open at landing rings it',
            json({ a, b, c }));
    }

    // G05 — hit changes authoritative state; miss does not; sling returns once; stones count down once.
    const round = solve(session());
    {
        const readyEvents = round.events.filter((event) => event.entityId === 'sling-1' && event.next === 'READY').length;
        const pouchStates = round.events.filter((event) => event.entityId === 'pouch-1').map((event) => event.next);
        const releases = round.events.filter((event) => event.name === 'entity:spawned').length;
        const missStates = (() => {
            const rt = session();
            const before = rt.states();
            openingShot(rt);
            const after = rt.states();
            return Object.keys(before).filter((id) => before[id] !== after[id] && !['sling-1', 'pouch-1', 'drum-1', 'lid-3', 'lid-4'].includes(id));
        })();
        evidence.round = { stonesUsed: AUTHORED_STONES - stonesIn({ state: round.state('pouch-1') }), resolutions: round.resolved().map((entry) => [entry.step, entry.momentId, entry.outcome]).filter((row) => !row[1].startsWith('pit-')) };
        check(json(BELL_IDS.map(round.state)) === json(['RUNG', 'RUNG', 'RUNG', 'RUNG']) && round.state('lid-3') === 'BROKEN' && round.state('lid-4') === 'BROKEN'
            && missStates.length === 0
            && releases === 5 && readyEvents === 5 && json(pouchStates) === json(['STONES-6', 'STONES-5', 'STONES-4', 'STONES-3', 'STONES-2']),
            'G05 hits make bells RUNG (pit lids BROKEN) through the authored consequences; a miss changes no bell, lid or banner; the sling returns READY exactly once per stone; the pouch counts down exactly once per release (7 → 2 over a five-stone round)',
            json({ readyEvents, pouchStates, missStates }));
    }

    // G06 — the release is unavailable while a stone flies, with an empty pouch, and when too close.
    {
        const rt = session({ standAt: GRAB_STANCE });
        rt.release();
        rt.release();                                    // second click while FIRING
        const inFlight = rt.stones().length;
        untilReady(rt);
        const empty = session({ standAt: GRAB_STANCE, map: (() => { const m = structuredClone(MAP); m.entities.find((entry) => entry.id === 'pouch-1').initialState = 'STONES-0'; return m; })() });
        empty.release();
        const close = session();
        walkTo(close, { x: position('sling-1').x - 5, y: position('sling-1').y });
        close.release();
        check(inFlight === 1 && rt.failed.some((reason) => reason.includes('not in [READY]'))
            && empty.stones().length === 0 && empty.failed.some((reason) => reason.includes('the stone pouch is empty'))
            && close.stones().length === 0 && close.failed.some((reason) => reason.includes('pull the sling back further'))
            && rt.state('pouch-1') === 'STONES-6',
            'G06 a release is refused (visibly, through the ordinary Action failure) while a stone is still flying, with an empty pouch, and when the player stands too close to pull; refusals spend no stone',
            json({ inFlight, failed: [rt.failed, empty.failed, close.failed] }));
    }

    // G07 — a full pouch of stones leaks nothing.
    {
        const rt = session();
        const authoredCount = [...rt.world.allEntities()].length;
        const targets = [[560, 300], [420, 520], [600, 420], [540, 380], [640, 260], [520, 470], [680, 360]];
        let clean = true;
        const ids = [];
        for (const [x, y] of targets) {
            aim(rt, { x, y });
            letGo(rt);
            ids.push(rt.stones()[0]?.id);
            untilReady(rt);
            rt.step(10);
            if (rt.stones().length !== 0 || [...rt.world.allEntities()].length !== authoredCount) clean = false;
        }
        rt.step(400);
        const pending = rt.resolver.inspectPending();
        const odd = rt.trace.filter((entry) => ['stale-announcement', 'unclaimed-movement-outcome', 'rejected-arm'].includes(entry.type) || entry.reason === 'orphaned');
        check(clean && ids.every((id) => id === 'stone-1') && rt.state('pouch-1') === 'STONES-0'
            && pending.every((record) => record.momentId.startsWith('pit-')) && pending.length <= 2 && odd.length === 0,
            'G07 seven stones in a row: each is stone-1 and is gone once its shot completes; the entity count returns to authored after every shot; nothing stays pending except the goblins\' own lid rhythm; no stale, orphaned, unclaimed or rejected moment',
            json({ ids, pending: pending.map((record) => record.momentId), odd }));
    }

    // G08 — numeric id reuse cannot transfer an old shot.
    {
        const rt = session({ standAt: GRAB_STANCE });
        rt.release();
        rt.step(10);
        const first = rt.world.getEntity('stone-1');
        // Harness intervention (not gameplay): the in-flight stone vanishes and the sling is reset.
        rt.apply([{ type: 'removeEntity', targetId: 'stone-1' }, { type: 'changeEntityState', targetId: 'sling-1', state: 'READY' }]);
        rt.release();
        const second = rt.world.getEntity('stone-1');
        untilReady(rt);
        const orphaned = rt.trace.filter((entry) => entry.reason === 'orphaned').map((entry) => entry.seq);
        const resolvedSeqs = movementResolutions(rt).map((entry) => entry.seq);
        check(first && second && first !== second && orphaned.length === 2 && !resolvedSeqs.some((seq) => orphaned.includes(seq))
            && resolvedSeqs.length === 1 && rt.stones().length === 0,
            'G08 when an in-flight stone-1 disappears and a new stone-1 is released, the old stone\'s ARRIVED/BLOCKED moments end as orphaned and never resolve against the new stone, which resolves only its own',
            json({ orphaned, resolvedSeqs }));
    }

    // G09 — success is authoritative World truth, declared by the World.
    {
        const bannerChanges = round.events.filter((event) => event.entityId === 'banner-1');
        const chain = round.resolved().filter((entry) => entry.momentId.startsWith('all-rung-'));
        const lastRing = round.resolved().filter((entry) => entry.momentId.startsWith('ring-bell-')).at(-1);
        const declared = chain.find((entry) => entry.momentId === 'all-rung-4' && entry.outcome === 'met');
        const earlierChains = chain.filter((entry) => entry.step < lastRing.step).every((entry) => entry.momentId !== 'all-rung-4' || entry.outcome !== 'met');
        round.release();
        check(json(bannerChanges.map((event) => event.next)) === json(['FALLEN']) && declared && bannerChanges[0].at === declared.step
            && declared.step > lastRing.step && earlierChains && round.failed.some((reason) => reason.includes('every bell has already rung'))
            && round.stones().length === 0,
            `G09 the banner falls exactly once, in step ${declared?.step}, by the authored success moments reading every bell after the fourth rang (step ${lastRing?.step}); no earlier shot could declare it; afterwards the sling refuses further stones`,
            json({ bannerChanges, chain: chain.map((entry) => [entry.step, entry.momentId, entry.outcome]) }));
    }

    // G10 — expression absence, disablement and graceful failure change nothing.
    {
        const outcome = (rt) => json({ resolved: rt.resolved().map((entry) => [entry.step, entry.seq, entry.momentId, entry.subjectId, entry.trigger, entry.outcome]),
            observations: rt.resolvedObservations().map(stripTimestamp), states: rt.states(), stones: rt.stonePath });
        const headless = outcome(solve(session()));
        const normal = solve(session({ kind: 'play', renderFrames: true }));
        normal.stop();
        const muted = solve(session({ kind: 'play', prepare: ({ play }) => play.audio.setMasterMuted(true) }));
        muted.stop();
        // The expression systems' own failure modes: Web Audio unavailable
        // (AudioSystem's designed no-op path), particles off, light flash off.
        let audio = null;
        const degraded = solve(session({ kind: 'play', renderFrames: true, prepare: ({ play }) => {
            audio = play.audio;
            audio.available = false;
            play.particles.triggerBurst = () => null;
            play.light.fireLightning = () => null;
        } }));
        audio.available = true; // let STOP close the context it really opened
        degraded.stop();
        const presentation = normal.observed.filter((record) => record.category === 'presentation').length;
        const differs = (rt) => Object.keys(JSON.parse(headless)).filter((key) => json(JSON.parse(outcome(rt))[key]) !== json(JSON.parse(headless)[key]));
        const firstDiff = (rt, key) => { const a = JSON.parse(headless)[key]; const b = JSON.parse(outcome(rt))[key]; if (Array.isArray(a)) { const i = a.findIndex((row, index) => json(row) !== json(b[index])); return [i, a[i], b[i], a.length, b.length]; } return Object.keys({ ...a, ...b }).filter((k) => a[k] !== b[k]).map((k) => [k, a[k], b[k]]); };
        evidence.expressionDiff = { normal: differs(normal), muted: differs(muted), degraded: differs(degraded), detail: differs(normal).map((key) => [key, firstDiff(normal, key)]) };
        check(outcome(normal) === headless && outcome(muted) === headless && outcome(degraded) === headless && presentation > 0,
            `G10 a complete round resolves identically headless (no expression systems), in Map PLAY with every expression system rendering each frame (${presentation} presentation records: lob, sparks, clangs, flashes), with audio muted, and with Web Audio unavailable, particles off and light flashes off`, json(evidence.expressionDiff));
    }

    // G11 — deterministic replay, independent of the render clock.
    {
        const scripted = () => { const rt = solve(session()); return json({ trace: rt.trace, events: rt.events, observations: rt.resolvedObservations().map(stripTimestamp), stones: rt.stonePath, world: serializeWorld(rt.world) }); };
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
        check(first === second && first === frozen && first === jumping,
            'G11 a complete round replays identically (resolutions, events, Observations, stone paths, final World) with performance.now normal, frozen, or jumping ±10 s');
    }

    // G12 — PLAY / STOP × 10.
    {
        const harness = makePlay(MAP);
        const authoredBefore = harness.authoredBytes();
        const authoredCount = [...harness.authoredWorld.allEntities()].length;
        const stops = ['in-flight', 'lids-cycling', 'after-victory', 'in-flight', 'idle', 'lids-cycling', 'in-flight', 'after-victory', 'lids-cycling', 'in-flight'];
        const details = [];
        let ok = true;
        for (const when of stops) {
            const play = harness.start();
            const fresh = play.engine.worldMoments.inspectPending().length === 0 && [...play.world.allEntities()].length === authoredCount
                && json(['pouch-1', 'drum-1', 'lid-3', 'banner-1', 'bell-3'].map((id) => play.world.getEntity(id).state)) === json(['STONES-7', 'SILENT', 'OPEN', 'RAISED', 'HUNG']);
            const rt = { engine: play.engine, world: play.world, player: play.player, resolver: play.engine.worldMoments, steps: 0, collect() {}, trace: [], events: [], stonePath: [], failed: [],
                step(n = 1) { for (let i = 0; i < n; i++) play.engine.update(DT); }, move(x, y) { play.engine.intentSystem.setIntent('player', { type: 'move', position: { x, y } }); },
                release() { play.engine.intentSystem.setIntent('player', { type: 'interact', targetId: 'sling-1', interactionId: 'goblin-bell:release' }); this.step(); },
                state: (id) => play.world.getEntity(id)?.state ?? null, resolved: () => [] };
            if (when === 'in-flight') { aim(rt, OPENING_TARGET); letGo(rt); rt.step(12); }
            if (when === 'lids-cycling') { openingShot(rt); rt.step(90); }
            if (when === 'after-victory') solve(rt);
            const resolver = play.engine.worldMoments;
            let disposed = null;
            const originalDispose = resolver.dispose.bind(resolver);
            resolver.dispose = () => (disposed = originalDispose());
            const pendingBefore = resolver.inspectPending().length;
            const oldEngine = play.engine;
            const oldWorld = play.world;
            const statesAtStop = json([...oldWorld.allEntities()].map((entity) => [entity.id, entity.state]));
            play.stop();
            for (let i = 0; i < 300; i++) oldEngine.update(DT);
            const statesAfter = json([...oldWorld.allEntities()].map((entity) => [entity.id, entity.state]));
            details.push({ when, fresh, pendingBefore, stopped: disposed?.stopped });
            if (!fresh || disposed?.stopped !== pendingBefore || resolver.inspectPending().length !== 0 || statesAfter !== statesAtStop
                || harness.authoredBytes() !== authoredBefore) ok = false;
        }
        check(ok, 'G12 ten PLAY/STOP cycles — stopping with a stone in flight, with the goblins working the lids, after victory, or idle — end every pending moment as stopped, leave the discarded runtime unable to change any state, restart from the authored range (7 stones, silent drum, open lids, raised banner) and never change authored bytes',
            json(details));
    }

    // G13 — the game adds no R1, R2, R4, P1, physics, AI or engine code.
    {
        const rt = session();
        const writes = [];
        let inResolve = false;
        const originalResolveStep = rt.resolver.resolveStep.bind(rt.resolver);
        rt.resolver.resolveStep = (...args) => {
            const snapshot = () => new Map([...rt.world.allEntities()].map((entity) => [entity.id, json({ position: entity.position, components: entity.components })]));
            const before = snapshot();
            inResolve = true;
            try { return originalResolveStep(...args); } finally {
                inResolve = false;
                for (const [id, body] of snapshot()) if (before.get(id) !== body) writes.push(id);
            }
        };
        const lidChangesOutsideResolve = [];
        rt.engine.eventBus.on('entity:stateChanged', (payload) => { if (payload.entityId.startsWith('lid-') && !inResolve) lidChangesOutsideResolve.push(payload); });
        const intentCalls = [];
        for (const method of ['setIntent', 'clearIntent']) {
            const original = rt.engine.intentSystem[method].bind(rt.engine.intentSystem);
            rt.engine.intentSystem[method] = (...args) => { if (inResolve) intentCalls.push(method); return original(...args); };
        }
        solve(rt);
        // R2: a stone seeks its destination at constant speed and stops without passing it.
        const path = rt.stonePath.filter(Boolean).slice(0, 40);
        const steps = path.slice(1).map((point, index) => Math.hypot(point[0] - path[index][0], point[1] - path[index][1]));
        const constant = steps.slice(0, 20).every((value) => Math.abs(value - steps[0]) < 1e-9);
        const stoneKeys = json(Object.keys(getEntityDefinition('goblin-stone').create({ x: 0, y: 0 }, 's').components.movement).sort());
        // R4: the same pull launches the same stone whatever the pouch holds.
        const launch = (stones) => {
            const m = structuredClone(MAP);
            m.entities.find((entry) => entry.id === 'pouch-1').initialState = `STONES-${stones}`;
            const s = session({ map: m, standAt: GRAB_STANCE });
            s.release();
            return json(s.world.getEntity('stone-1').components.movement);
        };
        // Engine sources stay free of this game.
        const fetchText = async (path) => (await fetch(path, { cache: 'no-store' })).text();
        const engineFiles = ['../src/world-moment/WorldMomentResolver.js', '../src/world-moment/WorldMomentDefinition.js', '../src/engine/Engine.js', '../src/movement/MovementSystem.js',
            '../src/content/MapSerializer.js', '../src/world/World.js', '../src/effects/EffectSystem.js', '../src/action/ActionSystem.js', '../src/intent/IntentSystem.js', '../src/map/PlayMode.js'];
        const sources = await Promise.all(engineFiles.map(fetchText));
        const gameWords = sources.filter((source) => /goblin|sling|bell|pouch|banner/i.test(source)).length;
        check(writes.every((id) => id === 'stone-1') && lidChangesOutsideResolve.length === 0 && intentCalls.length === 0
            && constant && Math.max(...steps) <= steps[0] + 1e-9 && stoneKeys === json(['announcesOutcome', 'arrivalRadius', 'speed', 'target'])
            && launch(7) === launch(1) && gameWords === 0,
            'G13 no capability leaks in: R3 resolution never moves or re-components anything except removing stones and never touches Intent (no R1); stones fly at constant speed with no velocity field (no R2, no physics); a nearly empty pouch launches the identical stone (no R4); the goblin lids change only inside discrete R3 resolutions (no P1, no AI); ten engine sources contain no game word',
            json({ writes: [...new Set(writes)], lidChangesOutsideResolve, intentCalls, stoneKeys, gameWords }));
    }

    // G14 — the shipped field has no glancing-contact obstacle (the recorded contact-response gap).
    {
        const { world } = buildWorldFromMapData(structuredClone(MAP));
        const movement = new MovementSystem();
        const sling = position('sling-1');
        // The furthest the sling can throw: both bands stretched to their limit (the hilltop's reach).
        const fieldReach = solveSling(SLING_BODY, { x: -LIMIT.draw, y: 0 }).distance;
        let aims = 0;
        let late = 0;
        let blockedAims = 0;
        const limit = LIMIT.length;
        const spacing = 1.5;
        for (let px = sling.x - limit; px <= sling.x + limit; px += spacing) {
            for (let py = sling.y - limit; py <= sling.y + limit; py += spacing) {
                const solution = solveSling(SLING_BODY, { x: px - sling.x, y: py - sling.y });
                if (!solution.releasable || solution.bands.some((band) => band.extension > LIMIT.extension)) continue;    // every pouch position the bands can hold that releases
                const { landing, speed } = solution;
                world.getEntity('player').position.x = px; // the player stands where the pull is
                world.getEntity('player').position.y = py;
                world.spawnEntity(createEntity({ id: 'probe-stone', type: 'probe', position: { ...sling }, components: { movement: { speed, target: landing, arrivalRadius: 2, announcesOutcome: true } } }));
                let fact = null;
                let steps = 0;
                while (!fact && steps < 600) { movement.update(DT, world); steps++; fact = movement.takeOutcomes()[0]?.fact ?? null; }
                world.removeEntity('probe-stone');
                aims++;
                if (fact !== 'ARRIVED') blockedAims++;
                if (steps > Math.ceil(GOBLIN_BELL.flightSeconds / DT) + 1) late++;
            }
        }
        // Evidence for the deferred obstacle design: a glancing wall keeps a stone skating.
        const walled = structuredClone(MAP);
        for (const row of [9, 10, 11, 12, 13]) walled.tiles[row][16] = 'wall';
        const glancing = session({ map: walled });
        aim(glancing, { x: 614.4, y: 358.4 });   // the same long, shallow shot as before the relational sling
        letGo(glancing);
        let flightSteps = 0;
        while (glancing.state('sling-1') !== 'READY' && flightSteps < 1200) { glancing.step(); flightSteps++; }
        // Standing still at the very edge of the player's reach, the pointer as far as it goes: never past what the bands hold.
        const edge = { x: -(REACH - 1), y: 0 };
        const fromEdge = solveSling(SLING_BODY, settleHold(SLING_BODY, { x: -1e7, y: 0 }, edge, PROPS).pouch);
        evidence.contact = { aims, blockedAims, late, glancingSeconds: Number((flightSteps / 60).toFixed(2)), fieldReach: +fieldReach.toFixed(2),
            standingStillAtTheEdgeOfReach: { stance: -edge.x, throws: +fromEdge.distance.toFixed(2) } };
        check(aims > 900 && blockedAims === 0 && late === 0 && flightSteps > 2 * Math.ceil(GOBLIN_BELL.flightSeconds / DT) && fieldReach > 345 && fieldReach < 355
            && fromEdge.distance <= fieldReach + 1e-6,
            `G14 every one of ${aims} sampled pouch positions (${spacing} px apart) the bands can hold — none stretched past ${LIMIT.extension} px (${GOBLIN_BELL.bandMaxStretch} × their ${LIMIT.length - LIMIT.extension} px resting length), at most a ${fieldReach.toFixed(1)} px throw, the hilltop's reach — releases onto the shipped hilltop and lands cleanly within the 0.8 s flight (standing still at the edge of its ${REACH} px reach, the player draws a ${fromEdge.distance.toFixed(1)} px throw); the deferred obstacle design is pinned as evidence: a validation-local wall met at a glancing angle keeps the stone skating along it for ${(flightSteps / 60).toFixed(1)} s before its shot completes (Movement's walker contact response — the recorded gap)`,
            json(evidence.contact));
    }

    // G15 — the real creation page and the real Map editor both play it.
    {
        const frame = (src) => new Promise((resolve) => {
            const iframe = document.createElement('iframe');
            // Rendered (barely visible) so the page's own frame loop keeps running.
            iframe.style.cssText = 'position:fixed;left:0;top:0;width:1280px;height:860px;opacity:0.01;pointer-events:none;z-index:-1';
            iframe.src = src;
            iframe.addEventListener('load', () => resolve(iframe), { once: true });
            document.body.appendChild(iframe);
        });
        const pageFrame = await frame(`../goblin-bell.html?goblin-bell-validation=${Date.now()}`);
        const pageWin = pageFrame.contentWindow;
        for (let i = 0; i < 200 && !pageWin.__goblinBell?.play?.active; i++) await delay(pageWin, 25);
        const pagePlay = pageWin.__goblinBell.play;
        pagePlay.loop.stop();
        for (let i = 0; i < 80 && pageWin.document.getElementById('stones').textContent !== '7'; i++) await delay(pageWin, 25);
        const hudBefore = pageWin.document.getElementById('stones').textContent;
        // The Release never walks the player: asked from the spawn point (out of reach) it is refused there.
        const walkIn = (play) => {
            play.engine.intentSystem.setIntent('player', { type: 'move', position: { ...GRAB_STANCE } });
            for (let i = 0; i < 300 && (i === 0 || play.player.components.movement.target); i++) play.engine.update(DT);
        };
        const fromSpawn = { at: { ...pagePlay.player.position } };
        pagePlay.engine.intentSystem.setIntent('player', { type: 'interact', targetId: 'sling-1', interactionId: 'goblin-bell:release' });
        for (let i = 0; i < 60; i++) pagePlay.engine.update(DT);
        Object.assign(fromSpawn, { moved: Math.hypot(pagePlay.player.position.x - fromSpawn.at.x, pagePlay.player.position.y - fromSpawn.at.y), stones: pageWin.document.getElementById('stones').textContent });
        walkIn(pagePlay);
        pagePlay.engine.intentSystem.setIntent('player', { type: 'interact', targetId: 'sling-1', interactionId: 'goblin-bell:release' });
        for (let i = 0; i < 120; i++) pagePlay.engine.update(DT);
        for (let i = 0; i < 40 && pageWin.document.getElementById('stones').textContent !== '6'; i++) await delay(pageWin, 25);
        const hudAfter = pageWin.document.getElementById('stones').textContent;
        const pageNarration = pageWin.document.getElementById('last').textContent;
        pageWin.__goblinBell.restart();
        pagePlay.loop.stop();
        for (let i = 0; i < 40 && pageWin.document.getElementById('stones').textContent !== '7'; i++) await delay(pageWin, 25);
        const hudRestart = pageWin.document.getElementById('stones').textContent;
        pagePlay.stop();
        pageFrame.remove();

        const mapFrame = await frame(`../map.html?goblin-bell-validation=${Date.now()}`);
        const mapWin = mapFrame.contentWindow;
        for (let i = 0; i < 200 && !mapWin.__cyclopsMap; i++) await delay(mapWin, 25);
        const api = mapWin.__cyclopsMap;
        api.loadMap(structuredClone(MAP));
        const editorBytes = json(api.serializeCurrent());
        mapFrame.contentDocument.querySelector('#map-header .cyclops-map-btn--play').click();
        const editorPlay = api.playMode;
        editorPlay.loop.stop();
        const sling = editorPlay.world.getEntity('sling-1');
        const offeredAtSpawn = editorPlay.engine.interactionSystem.discover(editorPlay.player, sling, editorPlay.world).find((entry) => entry.id === 'goblin-bell:release');
        walkIn(editorPlay);
        const offered = editorPlay.engine.interactionSystem.getDefaultInteraction(editorPlay.player, sling, editorPlay.world);
        editorPlay.engine.intentSystem.setIntent('player', { type: 'interact', targetId: 'sling-1', interactionId: offered?.id });
        for (let i = 0; i < 120; i++) editorPlay.engine.update(DT);
        const editorShot = { pouch: editorPlay.world.getEntity('pouch-1').state, sling: editorPlay.world.getEntity('sling-1').state, drum: editorPlay.world.getEntity('drum-1').state };
        mapFrame.contentDocument.querySelector('#map-header .cyclops-map-btn--stop').click();
        const editorRestored = json(api.serializeCurrent()) === editorBytes;
        mapFrame.remove();
        check(hudBefore === '7' && fromSpawn.moved === 0 && fromSpawn.stones === '7' && hudAfter === '6' && /grass|BOOM/.test(pageNarration) && hudRestart === '7'
            && json(JSON.parse(editorBytes).worldMomentDefinitions) === json(MAP.worldMomentDefinitions)
            && offeredAtSpawn && !offeredAtSpawn.available && json(offeredAtSpawn.reasons) === json(['the sling is out of reach'])
            && offered?.id === 'goblin-bell:release' && offered.label === 'Release (7 stones left)'
            && json(editorShot) === json({ pouch: 'STONES-6', sling: 'READY', drum: 'BEATING' }) && editorRestored,
            'G15 the creation page boots the saved Map into PLAY; asked from the spawn point (out of reach) the Release neither walks the player nor spends a stone; walked up to the sling, it counts a released stone (7 → 6), narrates its resolution and restarts clean; the real Map editor loads the same Map, shows Release unavailable at the spawn point ("the sling is out of reach"), offers "Release (7 stones left)" on the sling in PLAY once the player has walked up, resolves the shot, and STOP restores its authored bytes',
            json({ hudBefore, fromSpawn, hudAfter, pageNarration, hudRestart, offeredAtSpawn: offeredAtSpawn && { available: offeredAtSpawn.available, reasons: offeredAtSpawn.reasons }, offered: offered && { id: offered.id, label: offered.label }, editorShot, editorRestored }));
    }

    // ---- THINK: the drawn pre-commit aiming guide (expression only) ----------
    //
    // THINK draws the landing point the current pull would request if released
    // now. It must own nothing, and its endpoint must be the release's own.
    const overlay = () => Object.assign(document.createElement('canvas'), { width: 768, height: 480 });
    const thinkOn = (rt, canvas = overlay()) => createGoblinBellThink({ overlay: canvas, play: rt.play });
    const inked = (canvas) => {
        const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
        let count = 0;
        for (let i = 3; i < data.length; i += 4) if (data[i]) count++;
        return count;
    };
    // The sling's own rig is always drawn now; the request is the landing marker.
    // Alpha of the overlay at the marker (the last drawn one by default; 0 when off the overlay).
    const markerInk = (think, canvas, at = think.frame?.landing?.screen) => {
        if (!at || at.x < 0 || at.y < 0 || at.x >= canvas.width || at.y >= canvas.height) return 0;
        return canvas.getContext('2d').getImageData(Math.floor(at.x), Math.floor(at.y), 1, 1).data[3];
    };
    const SLING = position('sling-1');
    const around = (degrees, radius) => ({ x: SLING.x + Math.cos((degrees * Math.PI) / 180) * radius, y: SLING.y + Math.sin((degrees * Math.PI) / 180) * radius });
    const stand = (rt, point) => { rt.player.position.x = point.x; rt.player.position.y = point.y; };   // validation-local placement, as in G14
    const truth = (rt) => json({ world: serializeWorld(rt.world), intent: rt.engine.intentSystem.getIntent('player'), pending: rt.resolver.inspectPending(),
        events: rt.events.length, observed: rt.observed.length, failed: rt.failed.length });
    const newStone = (rt, before) => rt.stones().find((stone) => !before.includes(stone.id)) ?? null;

    const brokenOverlay = () => ({ width: 768, height: 480, getContext: () => new Proxy({}, { get() { throw new Error('validation: THINK expression failure'); } }) });
    // The pointer held at sling − pull (no grip offset), and at an offset from the sling.
    const pointFor = (pull) => ({ x: SLING.x - pull.x, y: SLING.y - pull.y });
    const pointAt = (offset) => ({ x: SLING.x + offset.x, y: SLING.y + offset.y });
    // Pouch pulls whose resolved landing sits on each bell.
    const PULLS = Object.fromEntries(BELL_IDS.map((id) => [id, pullFor(position(id))]));
    const OPENING = { x: 30, y: 0 };           // the opening shot: straight down the range
    // The shortest straight pull the sling releases: where the stone first clears the sling's own frame.
    const THRESHOLD = (() => { let lo = 0; let hi = 60; for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2; if (solveFor({ x: mid, y: 0 }).releasable) hi = mid; else lo = mid; } return hi; })();
    // Pointer requests (offsets from the sling) for holds made where the player takes hold: one within the
    // arm's reach (VALID), one well beyond it (CONSTRAINED).
    const NEAR_REQUEST = { x: -58, y: 6 };
    const FAR_REQUEST = { x: -160, y: 10 };
    const NEAR_PULL = { x: 28, y: -3 };
    const lidOpens = (rt, lid, late = 0) => () => { waitFor(rt, lid, 'SHUT'); waitFor(rt, lid, 'OPEN'); if (late) rt.step(Math.round(late / DT)); };
    // G16 — THINK appears exactly while a click on the sling would release now.
    {
        const rt = session({ kind: 'play' });
        const canvas = overlay();
        const think = thinkOn(rt, canvas);
        const cases = {};
        const seen = (name) => { cases[name] = [!!think.draw(), markerInk(think, canvas) > 0]; };
        seen('atSpawn');
        stand(rt, around(180, 5)); seen('tooClose');
        stand(rt, around(180, 9)); seen('justDrawn');
        stand(rt, around(180, REACH - 1)); seen('fullyDrawn');
        stand(rt, around(180, REACH + 5)); seen('outOfReach');
        stand(rt, around(200, 0.75 * REACH));
        rt.release(); seen('stoneInTheAir');
        untilReady(rt); seen('readyAgain');
        rt.apply([{ type: 'changeEntityState', targetId: 'pouch-1', state: 'STONES-0' }]); seen('pouchEmpty');
        rt.apply([{ type: 'changeEntityState', targetId: 'pouch-1', state: 'STONES-3' }]); seen('pouchRefilled');
        rt.apply([{ type: 'changeEntityState', targetId: 'banner-1', state: 'FALLEN' }]); seen('allBellsRung');
        rt.stop(); seen('stopped');
        const expected = { atSpawn: false, tooClose: false, justDrawn: true, fullyDrawn: true, outOfReach: false, stoneInTheAir: false, readyAgain: true,
            pouchEmpty: false, pouchRefilled: true, allBellsRung: false, stopped: false };
        evidence.thinkCases = cases;
        check(Object.entries(expected).every(([name, shown]) => cases[name][0] === shown && cases[name][1] === shown),
            `G16 THINK is drawn exactly while a click on the sling would release now (READY sling, within the arm's ${REACH} px reach — the spawn point, 72 px away, is not — drawn far enough to throw the stone clear of the sling, stones left, bells still hanging) and is cleared otherwise: too close, out of reach, stone in the air, empty pouch, every bell rung, PLAY stopped; it returns as soon as the sling is READY again`,
            json(cases));
    }

    // G17 — walking changes the request live; the guide follows the player's own moves.
    {
        const rt = session({ kind: 'play', standAt: around(205, 0.95 * REACH) });     // within reach, behind the sling
        const think = thinkOn(rt);
        const seen = [];
        const goal = around(150, 0.9 * REACH);
        rt.move(goal.x, goal.y);
        for (let i = 0; i < 240; i++) {
            rt.step();
            const thought = think.draw();
            if (thought) seen.push({ ...thought, body: { x: rt.player.position.x - SLING.x, y: rt.player.position.y - SLING.y } });
            if (!rt.player.components.movement.target) break;
        }
        const distinct = new Set(seen.map((thought) => json(thought.landing))).size;
        // Each guide is the sling resolved for where the body stands, thrown away from the body.
        const mirrored = seen.every(({ body, landing }) => json(landing) === json(solveSling(SLING_BODY, settleHold(SLING_BODY, body, body, PROPS).pouch).landing)
            && (landing.x - SLING.x) * body.x + (landing.y - SLING.y) * body.y < 0);
        const last = seen.at(-1);
        const hand = last && { x: SLING.x + last.body.x, y: SLING.y + last.body.y };
        const followsPlayer = !!last && hand.x === rt.player.position.x && hand.y === rt.player.position.y;
        rt.stop();
        check(distinct >= 10 && mirrored && followsPlayer && Math.hypot(hand.x - goal.x, hand.y - goal.y) < 8,
            `G17 walking round behind the sling within reach moves the drawn landing point live (${distinct} distinct landing points over one short walk), each the sling as the player\'s own arm draws it in to their body standing there (the held pull, settled), thrown away from them`,
            json({ distinct, mirrored, followsPlayer, last: last?.landing }));
    }

    // G18 — THINK owns nothing: no World, Intent, entity, moment, stone, event or Observation changes.
    {
        const rt = session({ kind: 'play', standAt: GRAB_STANCE });
        const think = thinkOn(rt);
        const quiet = (label) => {
            const before = truth(rt);
            const intent = rt.engine.intentSystem.getIntent('player');
            for (let i = 0; i < 200; i++) {
                think.draw();
                considerRelease({ world: rt.world, player: rt.player, interactionSystem: rt.engine.interactionSystem });
            }
            return { label, same: truth(rt) === before, sameIntent: rt.engine.intentSystem.getIntent('player') === intent };
        };
        const rows = [quiet('aiming')];
        const goal = around(160, 0.75 * REACH);
        rt.move(goal.x, goal.y);
        rt.step(3);
        rows.push(quiet('walking'));
        untilReady(rt);
        rt.release();
        rows.push(quiet('stone in the air'));
        const stones = rt.stones().length;
        const pending = rt.resolver.inspectPending().map((record) => record.momentId);
        rt.stop();
        check(rows.every((row) => row.same && row.sameIntent) && stones === 1 && pending.includes('stone-lands'),
            'G18 four hundred THINK readings each while aiming, while walking (a live move Intent) and with a stone in the air change nothing: the same World bytes, the same Intent object, no entity, no stone spent, no world moment armed, no event, no Observation — only a real release spawns the one stone and arms its moments',
            json({ rows, stones, pending }));
    }

    // G19 — the endpoint drawn just before release is exactly the landing target the release fixes.
    {
        const aims = [];
        for (let degrees = 0; degrees < 360; degrees += 30) for (const radius of [22, 30, REACH - 2]) aims.push(around(degrees, radius));
        const rows = [];
        let rt = null;
        let think = null;
        let canvas = null;
        for (const [index, point] of aims.entries()) {
            if (index % 6 === 0) {
                rt?.stop();
                rt = session({ kind: 'play', renderFrames: true });
                canvas = overlay();
                think = thinkOn(rt, canvas);
            }
            untilReady(rt);
            stand(rt, point);
            rt.play.loop.render();                       // the camera follows the player, as on screen
            const thought = think.draw();
            const marker = thought && rt.play.camera.worldToScreen(thought.landing.x, thought.landing.y);
            const onScreen = !!marker && marker.x >= 0 && marker.y >= 0 && marker.x < canvas.width && marker.y < canvas.height;
            const markerInked = onScreen ? canvas.getContext('2d').getImageData(Math.floor(marker.x), Math.floor(marker.y), 1, 1).data[3] > 0 : null;
            const before = rt.stones().map((stone) => stone.id);
            rt.release();
            const stone = newStone(rt, before);
            const target = stone ? { ...stone.components.movement.target } : null;
            rows.push({ point, landing: thought?.landing ?? null, target, exact: !!thought && !!target && target.x === thought.landing.x && target.y === thought.landing.y,
                markerInked, clearedOnRelease: think.draw() === null && !think.frame.landing && (!onScreen || markerInk(think, canvas, marker) === 0) });
        }
        rt.stop();
        const visible = rows.filter((row) => row.markerInked !== null);
        evidence.thinkEndpoints = { aims: rows.length, onScreen: visible.length };
        check(rows.length === 36 && rows.every((row) => row.exact && row.clearedOnRelease) && visible.length >= 12 && visible.every((row) => row.markerInked),
            `G19 at ${rows.length} pulls around the sling (12 directions × 3 strengths), the landing point THINK drew immediately before release equals the stone's fixed landing target exactly (===, not approximately); the drawn marker sits on that point (${visible.length} on screen); the release clears the guide`,
            json(rows.filter((row) => !row.exact || !row.clearedOnRelease || row.markerInked === false).slice(0, 4)));
    }

    // G20 — release removes the guide at once; it returns when the sling is READY and the player still aims.
    {
        const rt = session({ kind: 'play', standAt: GRAB_STANCE });
        const canvas = overlay();
        const think = thinkOn(rt, canvas);
        const aimed = think.draw();
        const aimedAt = think.frame.landing.screen;
        const inkAimed = markerInk(think, canvas);
        rt.release();
        const onRelease = { thought: think.draw(), ink: markerInk(think, canvas, aimedAt) };
        const flying = [];
        while (rt.state('sling-1') !== 'READY' && flying.length < 900) { rt.step(); flying.push(!!think.draw() || !!think.frame.landing || markerInk(think, canvas, aimedAt) > 0); }
        const back = think.draw();
        const inkBack = markerInk(think, canvas);
        rt.stop();
        const afterStop = { thought: think.draw(), ink: inked(canvas) };
        check(!!aimed && inkAimed > 0 && onRelease.thought === null && onRelease.ink === 0 && flying.length > 10 && flying.slice(0, -1).every((shown) => !shown)
            && !!back && inkBack > 0 && json(back.landing) === json(aimed.landing) && afterStop.thought === null && afterStop.ink === 0,
            `G20 the step that releases clears the guide; it stays away for the whole flight and resolution (${flying.length - 1} steps) and returns, on the same request, the moment the sling is READY again; STOP clears it`,
            json({ inkAimed, onRelease, flightSteps: flying.length, back: back?.landing }));
    }

    // G21 — THINK expresses the request, not the World's answer: the same drawn landing can ring or clonk.
    // (At the drawn scale only a hold reaches a bell: the guide is the held one, drawn while holding.)
    const pitShot = (bellId, lidId, lateSeconds) => (late) => {
        const rt = gestureSession();
        slingWith(rt, OPENING); rt.step(); untilReady(rt);     // the first stone wakes the camp: the lids start moving
        let lidAtRelease = null;
        const drawn = slingWith(rt, PULLS[bellId], 4, 2.5, { beforeRelease: () => { lidOpens(rt, lidId, late ? lateSeconds : 0)(); lidAtRelease = rt.state(lidId); } });
        const before = rt.stones().map((stone) => stone.id);
        rt.step();
        const stone = newStone(rt, before);
        const target = stone ? { ...stone.components.movement.target } : null;
        untilReady(rt);
        const result = { landing: drawn?.landing ?? null, target, lidAtRelease, bell: rt.state(bellId), ring: rt.resolved().filter((entry) => entry.momentId === `ring-${bellId}`).map((entry) => entry.outcome) };
        rt.dispose();
        return result;
    };
    {
        const shot = pitShot('bell-3', 'lid-3', 1.5);              // this lid stays open 1.9 s: it will shut 0.4 s into the 0.8 s flight
        const early = shot(false);
        const late = shot(true);
        evidence.thinkAnswer = { early, late };
        check(!!early.landing && json(early.landing) === json(late.landing) && json(early.target) === json(early.landing) && json(late.target) === json(late.landing)
            && early.lidAtRelease === 'OPEN' && late.lidAtRelease === 'OPEN'
            && early.bell === 'RUNG' && json(early.ring) === json(['met']) && late.bell === 'HUNG' && json(late.ring) === json(['unmet']),
            'G21 the same drawn landing on the open pit bell, held and let go twice: let go early, the lid is still open on arrival and the bell rings; let go late, the goblins shut the lid mid-flight and R3 answers "Clonk" — THINK never predicted the hit; the World decided on arrival',
            json(evidence.thinkAnswer));
    }

    // G22 — THINK absent, drawing every step, or failing: the round plays out identically.
    {
        const outcome = (rt) => json({ resolved: rt.resolved().map((entry) => [entry.step, entry.seq, entry.momentId, entry.subjectId, entry.trigger, entry.outcome]),
            observations: rt.resolvedObservations().map(stripTimestamp), events: rt.events, states: rt.states(), stones: rt.stonePath, world: serializeWorld(rt.world) });
        const without = solve(session({ kind: 'play' }));
        let drawing = null;
        let drawn = 0;
        const withThink = solve(session({ kind: 'play', prepare: ({ play }) => { drawing = createGoblinBellThink({ overlay: overlay(), play }); },
            onStep: () => { drawing.draw(); if (drawing.frame) drawn++; } }));
        const broken = { width: 768, height: 480, getContext: () => new Proxy({}, { get() { throw new Error('validation: THINK expression failure'); } }) };
        let failing = null;
        let failingDrawn = 0;
        const withFailure = solve(session({ kind: 'play', prepare: ({ play }) => { failing = createGoblinBellThink({ overlay: broken, play }); },
            onStep: () => { failing.draw(); if (failing.frame) failingDrawn++; } }));
        const same = outcome(withThink) === outcome(without) && outcome(withFailure) === outcome(without);
        const rung = without.states();
        for (const rt of [without, withThink, withFailure]) rt.stop();
        check(same && drawn > 100 && failingDrawn === 0 && !!failing.failure && rung['banner-1'] === 'FALLEN',
            `G22 a complete round (every bell rung) resolves identically with no THINK, with THINK drawn after every step (${drawn} frames drawn) and with a THINK whose drawing throws (it switches itself off: ${failing.failure ? 'failure recorded' : 'no failure'}, 0 drawn) — same resolutions, Observations, events, states, stone paths and World bytes`,
            json({ same, drawn, failingDrawn }));
    }

    // G23 — repeated aim / release / STOP / PLAY with THINK leaks nothing and saves nothing.
    {
        const run = (withThink) => {
            const made = makePlay(MAP);
            const authored = made.authoredBytes();
            const canvas = overlay();
            const think = withThink ? createGoblinBellThink({ overlay: canvas, play: made.play }) : null;
            const play = made.start();
            const step = () => { play.engine.update(DT); think?.draw(); };
            const snapshots = [];
            const cycles = [];
            for (let cycle = 0; cycle < 3; cycle++) {
                const fresh = { pouch: play.world.getEntity('pouch-1').state, drum: play.world.getEntity('drum-1').state, pending: play.engine.worldMoments.inspectPending().length,
                    stones: [...play.world.allEntities()].filter((entity) => entity.type === 'goblin-stone').length, thought: think ? !!think.draw() : null };
                const shots = [];
                for (let shot = 0; shot < 3; shot++) {
                    const point = around(130 + 35 * shot + 10 * cycle, 22 + 7 * shot);     // within reach
                    play.player.position.x = point.x;
                    play.player.position.y = point.y;
                    const thought = think?.draw() ?? null;
                    play.engine.intentSystem.setIntent('player', { type: 'interact', targetId: 'sling-1', interactionId: 'goblin-bell:release' });
                    step();
                    const stone = [...play.world.allEntities()].find((entity) => entity.type === 'goblin-stone');
                    shots.push({ exact: !think || (thought && json(stone?.components.movement.target) === json(thought.landing)), clearedInFlight: !think || think.current === null });
                    for (let i = 0; i < 900 && play.world.getEntity('sling-1').state !== 'READY'; i++) step();
                    step();
                    snapshots.push(json(serializeWorld(play.world)));
                }
                play.stop();
                const stopped = { thought: think ? think.draw() : null, ink: think ? inked(canvas) : 0, authored: made.authoredBytes() === authored };
                play.start();
                play.loop.stop();
                cycles.push({ fresh, shots, stopped });
            }
            play.stop();
            return { snapshots, cycles, authored: made.authoredBytes() === authored, savedThink: snapshots.some((text) => /think/i.test(text)) };
        };
        const a = run(true);
        const b = run(false);
        const cleanCycles = a.cycles.every((cycle) => cycle.fresh.pouch === 'STONES-7' && cycle.fresh.drum === 'SILENT' && cycle.fresh.pending === 0 && cycle.fresh.stones === 0
            && cycle.fresh.thought === false && cycle.shots.every((shot) => shot.exact && shot.clearedInFlight)
            && cycle.stopped.thought === null && cycle.stopped.ink === 0 && cycle.stopped.authored);
        check(cleanCycles && json(a.snapshots) === json(b.snapshots) && a.authored && b.authored && !a.savedThink,
            'G23 three PLAY runs of three aimed releases each, with THINK drawn every step: every run starts fresh (7 stones, silent drum, nothing pending, no stone; no guide, the spawn point being out of the player\'s reach); every release matches its guide and clears it; STOP clears the guide and restores the authored bytes; every runtime snapshot is byte-identical to the same runs without THINK, and nothing of THINK is ever saved',
            json({ cycles: a.cycles, sameSnapshots: json(a.snapshots) === json(b.snapshots) }));
    }

    // ---- the hold: the mouse as the player's hand on the sling ------------------
    //
    // Pointer input is delivered as a browser delivers it: a cancelled
    // pointerdown suppresses the compatibility mouse events (mousedown,
    // mousemove, mouseup) until pointerup, so the ordinary click input only
    // sees a press the hold left alone.
    function pointerDriver(canvas, camera, win = window) {
        let suppressed = false;
        let last = null;                            // where the pointer last was, on screen
        const at = (point) => {
            const rect = canvas.getBoundingClientRect();
            const screen = camera().worldToScreen(point.x, point.y);
            return { clientX: rect.left + (screen.x * rect.width) / canvas.width, clientY: rect.top + (screen.y * rect.height) / canvas.height };
        };
        const fire = (type, client, { button = 0 } = {}) => {
            const buttons = type === 'pointerup' ? 0 : button === 2 ? 2 : 1;
            const init = { pointerId: 1, pointerType: 'mouse', isPrimary: true, bubbles: true, cancelable: true, button, buttons, ...client };
            last = client;
            const passed = canvas.dispatchEvent(new win.PointerEvent(type, init));
            const mouse = { pointerdown: 'mousedown', pointermove: 'mousemove', pointerup: 'mouseup' }[type];
            if (type === 'pointerdown') suppressed = !passed;
            if (mouse && !suppressed) canvas.dispatchEvent(new win.MouseEvent(mouse, { bubbles: true, cancelable: true, button, buttons, clientX: init.clientX, clientY: init.clientY }));
            if (type === 'pointerup') suppressed = false;
            return passed;
        };
        return {
            at,
            down: (point, options) => fire('pointerdown', at(point), options),
            move: (point) => fire('pointermove', at(point)),
            up: (point, options) => fire('pointerup', at(point), options),
            moveClient: (client) => fire('pointermove', client),
            upClient: (client) => fire('pointerup', client),
            upWhereItWas: () => fire('pointerup', last),
            cancel: () => { canvas.dispatchEvent(new win.PointerEvent('pointercancel', { pointerId: 1, bubbles: true })); suppressed = false; },
            lose: () => canvas.dispatchEvent(new win.PointerEvent('lostpointercapture', { pointerId: 1, bubbles: true })),
        };
    }
    // A session with the page's own pieces: its own canvas (only its input listens),
    // this run's held release, the hold gesture and THINK.
    function gestureSession({ withThink = true, brokenThink = false, drawEveryStep = false, renderFrames = false, shownAt = 1, standAt = GRAB_STANCE } = {}) {
        const host = document.createElement('div');
        host.style.cssText = `position:fixed;left:-4000px;top:0;width:${768 * shownAt}px;height:${480 * shownAt}px;overflow:hidden`;
        const canvas = Object.assign(document.createElement('canvas'), { width: 768, height: 480 });
        canvas.style.cssText = `display:block;width:${768 * shownAt}px;height:${480 * shownAt}px`;
        host.append(canvas);
        document.body.append(host);
        // The player starts a step inside reach of the sling (the spawn point is out of reach at the drawn scale).
        const rt = session({ kind: 'play', renderFrames, standAt, surface: { canvas, hostElement: host }, onStep: drawEveryStep ? (r) => { if (r.think?.draw()) r.drawn++; } : null });
        registerGoblinBellHeldRelease(rt.engine.interactionSystem, rt.engine.intentSystem);
        Object.assign(rt, { host, canvas, notes: [], intents: [], completed: [], drawn: 0 });
        rt.engine.eventBus.on('intent:changed', ({ intent }) => rt.intents.push(intent));
        rt.engine.eventBus.on('action:completed', (payload) => rt.completed.push(payload.interactionId));
        rt.clockMs = 0;
        rt.hold = createGoblinBellHold({ canvas, play: rt.play, onMessage: (text) => { if (text) rt.notes.push(text); }, clock: () => rt.clockMs });
        // One page frame of the held pull: time passes; the hand follows the pointer as far as the arm lets it, the pouch yields to the hand.
        rt.tick = (frames = 1) => { for (let i = 0; i < frames; i++) { rt.clockMs += 1000 / 60; rt.hold.update(); } };
        rt.hold.attach();
        rt.overlay = overlay();
        rt.think = withThink ? createGoblinBellThink({ overlay: brokenThink ? brokenOverlay() : rt.overlay, play: rt.play, hold: rt.hold }) : null;
        rt.pointer = pointerDriver(canvas, () => rt.play.camera);
        rt.spawned = () => rt.events.filter((event) => event.name === 'entity:spawned').length;
        rt.interacts = () => rt.intents.filter((intent) => intent.type === 'interact');
        rt.dispose = () => { rt.hold.detach(); rt.stop(); host.remove(); };
        return rt;
    }
    // A shot as a player at the drawn scale makes it with the mouse: walk up to the stance the draw is made
    // from (their own move Intent; a step inside their reach of the sling), and there, standing still, take
    // hold, point where the hand will hold the pouch at `pull`, keep pulling until it settles (`seconds`),
    // and let go (after `beforeRelease`, e.g. waiting for a lid). Returns what THINK drew just before
    // letting go. Uses the PLAY run current now (a test may have restarted it).
    function walkPlayer(rt, to, each = null) {
        const engine = rt.play.engine;
        const advance = () => (engine === rt.engine ? rt.step() : engine.update(DT));
        engine.intentSystem.setIntent('player', { type: 'move', position: { ...to } });
        for (let i = 0; i < 900; i++) { advance(); each?.(); if (!rt.play.player.components.movement.target) break; }
    }
    function slingWith(rt, pull, moves = 4, seconds = 2.5, { beforeRelease = null } = {}) {
        const plan = heldPlan(pull);
        const near = rt.play.player.position;
        if (Math.hypot(near.x - plan.stance.x, near.y - plan.stance.y) > 0.5) walkPlayer(rt, plan.stance);
        const request = heldFor(plan.pouch, bodyAt(rt))?.request ?? plan.request;
        rt.pointer.down(SLING);
        for (let i = 1; i <= moves; i++) { rt.pointer.move(pointAt({ x: (request.x * i) / moves, y: (request.y * i) / moves })); rt.tick(6); }
        rt.tick(Math.round(seconds * 60));
        beforeRelease?.();
        const drawn = rt.think?.draw() ?? null;
        rt.pointer.up(pointAt(request));
        return drawn;
    }
    // A shot made where the player stands, within reach: take hold, point at `request` (an offset), pull, let go.
    function slingHere(rt, request, ticks = 90) {
        rt.pointer.down(SLING);
        rt.pointer.move(pointAt(request));
        rt.tick(ticks);
        const drawn = rt.think?.draw() ?? null;
        rt.pointer.up(pointAt(request));
        return drawn;
    }
    function solveHeld(rt) {
        slingWith(rt, OPENING); rt.step(); untilReady(rt);
        for (const id of ['bell-1', 'bell-2']) { slingWith(rt, PULLS[id]); rt.step(); untilReady(rt); }
        for (const [id, lid] of [['bell-3', 'lid-3'], ['bell-4', 'lid-4']]) {
            slingWith(rt, PULLS[id], 4, 2.5, { beforeRelease: lidOpens(rt, lid) }); rt.step(); untilReady(rt);
        }
        rt.step(30);
        return rt;
    }

    // G24 — the real page: take hold, drag, let go; the stone lands where the guide pointed.
    {
        const iframe = await new Promise((resolve) => {
            const element = document.createElement('iframe');
            element.style.cssText = 'position:fixed;left:0;top:0;width:1280px;height:860px;opacity:0.01;pointer-events:none;z-index:-1';
            element.src = `../goblin-bell.html?goblin-bell-think=${Date.now()}`;
            element.addEventListener('load', () => resolve(element), { once: true });
            document.body.appendChild(element);
        });
        const pageWin = iframe.contentWindow;
        const pageDoc = iframe.contentDocument;
        for (let i = 0; i < 200 && !(pageWin.__goblinBell?.play?.active && pageWin.__goblinBell.think?.frame); i++) await delay(pageWin, 25);
        const { play, think, hold } = pageWin.__goblinBell;
        const guide = pageDoc.getElementById('think-canvas');
        const text = (id) => pageDoc.getElementById(id).textContent;
        const pointer = pointerDriver(pageDoc.getElementById('range-canvas'), () => play.camera, pageWin);
        const intents = [];
        const listen = () => play.engine.eventBus.on('intent:changed', ({ intent }) => intents.push(`${intent.type}:${intent.interactionId ?? ''}`));
        listen();
        const atBoot = { held: think.current?.held ?? null, ink: inked(guide), aim: text('aim') };
        // From the spawn point the sling is out of the player's reach: pointing at it grants no grip.
        const fromSpawn = { claimed: !pointer.down(SLING), holding: hold.holding };
        pointer.up(SLING);
        await delay(pageWin, 60);
        fromSpawn.aim = text('aim');
        // The player walks up (their own move Intent), then takes hold.
        play.engine.intentSystem.setIntent('player', { type: 'move', position: { ...GRAB_STANCE } });
        for (let i = 0; i < 200 && (play.player.components.movement.target || Math.hypot(play.player.position.x - GRAB_STANCE.x, play.player.position.y - GRAB_STANCE.y) > 0.5); i++) await delay(pageWin, 20);
        const request = { x: -110, y: 12 };
        const pressed = !pointer.down(SLING);
        for (let i = 1; i <= 5; i++) { pointer.move(pointAt({ x: (request.x * i) / 5, y: (request.y * i) / 5 })); await delay(pageWin, 60); }
        await delay(pageWin, 1500);                      // keep pulling: the page's own frames resolve the pouch
        const holding = { holding: hold.holding, held: think.current?.held ?? null, ink: inked(guide), aim: text('aim'), current: text('current'), stones: text('stones') };
        const considered = think.current;
        const consideredAt = think.frame.landing.screen;
        const lagged = think.frame.gap;
        const build = { text: pageDoc.getElementById('build').textContent, state: pageDoc.getElementById('build').dataset.state };
        pointer.up(pointAt(request));
        for (let i = 0; i < 120 && !play.world.getEntity('stone-1'); i++) await delay(pageWin, 10);
        const fired = play.world.getEntity('stone-1');
        const target = fired ? { ...fired.components.movement.target } : { x: NaN, y: NaN };
        await delay(pageWin, 120);
        const inFlight = { drawn: !!think.current || !!think.frame?.landing, holding: hold.holding, ink: markerInk(think, guide, consideredAt), aim: text('aim'), stones: text('stones') };
        for (let i = 0; i < 200 && !think.current; i++) await delay(pageWin, 25);
        // A tap on the sling is too short a pull: nothing fires, and the panel says why.
        pointer.down(SLING);
        pointer.up(SLING);
        await delay(pageWin, 80);
        const tap = { stones: text('stones'), stone: !!play.world.getEntity('stone-2'), aim: text('aim') };
        pageDoc.getElementById('restart').click();
        for (let i = 0; i < 80 && text('stones') !== '7'; i++) await delay(pageWin, 25);
        await delay(pageWin, 60);
        const newRound = { drawn: !!think.current, holding: hold.holding, stones: text('stones') };
        play.stop();
        iframe.remove();
        const interacts = intents.filter((intent) => intent.startsWith('interact:'));
        evidence.holdPage = { atBoot, fromSpawn, pressed, holding, considered: considered?.landing, target, lagged, build, inFlight, tap, newRound, intents };
        check(atBoot.held === null && atBoot.ink > 0 && fromSpawn.claimed && !fromSpawn.holding && /Walk up to the sling/.test(fromSpawn.aim)
            && pressed && holding.holding && holding.held === true && holding.ink > 0 && /^Strain \d+% · throw \d+ px · aiming/.test(holding.aim)
            && holding.current === 'Holding the sling. Pull further to draw it: the more it is drawn and the further your arm reaches, the less it gives, and the slower it turns. Let go to shoot.' && holding.stones === '7'
            && json(target) === json(considered.landing) && lagged > 5
            && build.state === 'current' && build.text.includes(GOBLIN_BELL_BUILD)
            && !inFlight.drawn && !inFlight.holding && inFlight.ink === 0 && inFlight.aim === '' && inFlight.stones === '6'
            && tap.stones === '6' && !tap.stone && /Too short a pull/.test(tap.aim) && !newRound.drawn && !newRound.holding && newRound.stones === '7'
            && json(interacts) === json(['interact:goblin-bell:release-held']) && !think.failure,
            'G24 on the real page (which shows its build, current with the server): from the spawn point the sling is out of the little player\'s reach — pressing on it grabs nothing and the panel says to walk up; walked up, a press on the sling takes hold (no click-to-walk); pulling and holding, the page\'s own frames carry the hand after the pointer and let the pouch yield against the bands, the pointer visibly ahead of it under load; letting go fires one stone whose landing target is exactly the point drawn; the guide is gone in flight and returns on READY; a tap fires nothing and says why; "New round" starts again at the spawn point, with no hold and no guide',
            json(evidence.holdPage));
    }

    // G25 — taking hold alone spends nothing, creates nothing, arms nothing, asks for nothing.
    {
        const rt = gestureSession();
        const control = session({ kind: 'play', standAt: GRAB_STANCE });
        const before = truth(rt);
        const prevented = !rt.pointer.down(SLING);
        const onPress = { holding: rt.hold.holding, think: rt.think.draw(), ink: inked(rt.overlay), unchanged: truth(rt) === before };
        rt.step(30);
        control.step(30);
        const facts = { ...onPress, prevented, intents: rt.intents.length, pouch: rt.state('pouch-1'), stones: rt.stones().length, pending: rt.resolver.inspectPending().length,
            spawned: rt.spawned(), sameWorld: json(serializeWorld(rt.world)) === json(serializeWorld(control.world)), stillHolding: rt.hold.holding };
        rt.pointer.cancel();
        rt.dispose();
        control.stop();
        check(facts.prevented && facts.holding && facts.stillHolding && facts.think === null && facts.ink > 0 && facts.unchanged && facts.sameWorld
            && facts.intents === 0 && facts.pouch === 'STONES-7' && facts.stones === 0 && facts.pending === 0 && facts.spawned === 0,
            'G25 a press on the READY sling takes hold (the press is claimed: no click input sees it) and draws only the hold; held for half a second it spends no stone, creates no stone, arms no moment and sets no Intent — the World is byte-identical to a run with no hold',
            json(facts));
    }

    // G26 — dragging changes only THINK: no World consequence, the player's Intent untouched.
    {
        const rt = gestureSession();
        const control = session({ kind: 'play', standAt: GRAB_STANCE });
        const goal = around(180, 90);
        for (const r of [rt, control]) { r.move(goal.x, goal.y); r.step(2); }        // the player is walking (a live move Intent)
        const intent = rt.engine.intentSystem.getIntent('player');
        const intentCount = rt.intents.length;
        rt.pointer.down(SLING);
        const seen = [];
        for (let i = 1; i <= 20; i++) {
            const pull = { x: 30 + 3 * i, y: -40 + 4 * i };
            rt.pointer.move(pointFor(pull));
            rt.tick(3);
            const thought = rt.think.draw();
            seen.push({ pull, landing: thought?.landing ?? null, held: thought?.held ?? null, resolved: rt.hold.resolvedPouch() });
            if (i % 4 === 0) { rt.step(); control.step(); }
        }
        const facts = {
            sameIntent: rt.engine.intentSystem.getIntent('player') === intent && rt.intents.length === intentCount,
            sameWorld: json(serializeWorld(rt.world)) === json(serializeWorld(control.world)),
            distinct: new Set(seen.map((row) => json(row.landing))).size,
            shared: seen.every((row) => row.held === true && json(row.landing) === json(solveSling(SLING_BODY, row.resolved).landing)),
            pouch: rt.state('pouch-1'), stones: rt.stones().length, pending: rt.resolver.inspectPending().length, spawned: rt.spawned(),
        };
        rt.pointer.cancel();
        rt.dispose();
        control.stop();
        check(facts.sameIntent && facts.sameWorld && facts.distinct === 20 && facts.shared && facts.pouch === 'STONES-7' && facts.stones === 0 && facts.pending === 0 && facts.spawned === 0,
            'G26 twenty drag moves (the player walking meanwhile) move the drawn landing point twenty times as the pouch yields, each exactly the sling resolved for where the pouch has actually got to; the player\'s move Intent stays the same object, no Intent is set, and the World stays byte-identical to the same walk with no hold',
            json(facts));
    }

    // G27 — a press that begins on the sling belongs to the sling; a press on the grass still walks.
    {
        const rt = gestureSession();
        slingWith(rt, PULLS['bell-1']);
        const gesture = rt.interacts().map((intent) => `${intent.type}:${intent.interactionId ?? ''}`);
        rt.step();
        const counted = rt.intents.length;
        rt.pointer.down(SLING);                     // during the flight: the sling is FIRING, so no hold…
        rt.pointer.move(pointFor(PULLS['bell-2']));
        rt.pointer.up(pointFor(PULLS['bell-2']));
        const refused = { intents: rt.intents.length - counted, holding: rt.hold.holding, notes: rt.notes.slice(-1) };  // …and no walk or click release either
        untilReady(rt);
        const before = rt.intents.length;
        const standing = { ...rt.player.position };
        const grass = { x: 300, y: 470 };
        const passed = rt.pointer.down(grass);
        rt.pointer.up(grass);
        const walk = { passed, holding: rt.hold.holding, intents: rt.intents.slice(before).map((intent) => intent.type) };
        rt.step(10);
        walk.moved = Math.hypot(rt.player.position.x - standing.x, rt.player.position.y - standing.y) > 5;
        rt.dispose();
        evidence.holdOwnership = { gesture, refused, walk };
        check(json(gesture) === json([`interact:${HELD_RELEASE_INTERACTION}`]) && refused.intents === 0 && !refused.holding && refused.notes.length === 1
            && walk.passed && !walk.holding && json(walk.intents) === json(['move']) && walk.moved,
            'G27 one gesture, one meaning: a hold on the sling issues only its held release (never a move — the walking around it is the player\'s own); a press on the sling while it is FIRING is refused and issues nothing at all (no walk, no click release); a press on the grass is left to the ordinary input and walks',
            json(evidence.holdOwnership));
    }

    // G28 — one meaning of pull: the mouse drawing the hand in to the body and the body's own release are one pull.
    {
        // Stances all round the sling within the player's reach, near and at the edge of it (behind,
        // beside and in front: a reverse shot).
        const stances = [[180, 0.95], [150, 0.9], [210, 0.85], [120, 0.95], [240, 0.9], [90, 0.95], [0, 0.9], [180, 0.6]].map(([degrees, share]) => around(degrees, share * REACH));
        const rows = stances.map((spot) => {
            const held = gestureSession({ standAt: spot });
            // The mouse asks the hand for what the body release asks: the pouch drawn in to where the player stands.
            held.pointer.down(SLING);
            for (let i = 1; i <= 4; i++) { held.pointer.move({ x: SLING.x + ((spot.x - SLING.x) * i) / 4, y: SLING.y + ((spot.y - SLING.y) * i) / 4 }); held.tick(6); }
            held.tick(7 * 60);
            const drawn = held.think.draw();
            const heldSolved = held.think.frame.solution;
            held.pointer.up(spot);
            held.step();
            const heldStone = held.world.getEntity('stone-1');
            const heldShot = heldStone && { target: { ...heldStone.components.movement.target }, speed: heldStone.components.movement.speed, states: held.states(), pending: held.resolver.inspectPending().map((record) => record.momentId) };
            held.dispose();
            const body = session({ kind: 'play', standAt: spot });
            const bodyThink = thinkOn(body);
            const bodyGuide = bodyThink.draw();
            body.release();
            const bodyStone = body.world.getEntity('stone-1');
            const bodyShot = bodyStone && { target: { ...bodyStone.components.movement.target }, speed: bodyStone.components.movement.speed, states: body.states(), pending: body.resolver.inspectPending().map((record) => record.momentId) };
            body.stop();
            const standsWithin = Math.hypot(spot.x - SLING.x, spot.y - SLING.y);
            if (!heldShot || !bodyShot) return { spot, standsWithin, fired: { held: !!heldShot, body: !!bodyShot } };
            const close = (a, b) => Math.abs(a - b) < 1e-5;
            const same = close(heldShot.target.x, bodyShot.target.x) && close(heldShot.target.y, bodyShot.target.y) && close(heldShot.speed, bodyShot.speed)
                && json(heldShot.states) === json(bodyShot.states) && json(heldShot.pending) === json(bodyShot.pending);
            const exact = json(drawn?.landing) === json(heldShot.target) && json(heldSolved.landing) === json(heldShot.target) && heldSolved.speed === heldShot.speed
                && json(bodyGuide?.landing) === json(bodyShot.target);
            return { standsWithin, throws: +Math.hypot(bodyShot.target.x - SLING.x, bodyShot.target.y - SLING.y).toFixed(1), same, exact };
        });
        evidence.onePull = rows;
        check(rows.every((row) => row.same && row.exact && row.standsWithin <= REACH),
            `G28 standing at ${rows.length} places round the sling within the player's ${REACH} px reach (behind, beside and in front), the mouse drawing the hand in to the body for 7 s and the body's own release give the same release — landing target and speed within 1e-5, identical states and armed moments (throws of ${Math.min(...rows.map((row) => row.throws ?? 0)).toFixed(0)}–${Math.max(...rows.map((row) => row.throws ?? 0)).toFixed(0)} px); on each route the drawn guide and the released stone are exactly the same numbers: one hold, one solver for every release`,
            json(rows.filter((row) => !row.same || !row.exact || !(row.standsWithin <= REACH))));
    }

    // G29 — letting go releases exactly once: one stone spent, one stone made, landing where THINK pointed.
    {
        const rt = gestureSession();
        const pull = PULLS['bell-2'];
        const drawn = slingWith(rt, pull, 6);
        const drawnAt = rt.think.frame.landing.screen;
        const atUp = { holding: rt.hold.holding, pouch: rt.state('pouch-1'), spawned: rt.spawned() };
        rt.step();
        const stone = rt.world.getEntity('stone-1');
        const release = { pouch: rt.state('pouch-1'), spawned: rt.spawned(), completed: rt.completed.slice(), target: stone && { ...stone.components.movement.target },
            think: rt.think.draw(), ink: markerInk(rt.think, rt.overlay, drawnAt), commits: rt.hold.commits };
        rt.pointer.up(pointFor(pull));               // a stray second pointerup
        rt.pointer.up(pointFor(pull));
        rt.step(5);
        const later = { spawned: rt.spawned(), intents: rt.interacts().length, completed: rt.completed.length };
        rt.dispose();
        check(!atUp.holding && atUp.pouch === 'STONES-7' && atUp.spawned === 0 && release.pouch === 'STONES-6' && release.spawned === 1
            && json(release.completed) === json([HELD_RELEASE_INTERACTION]) && json(release.target) === json(drawn.landing) && release.think === null && release.ink === 0
            && release.commits === 1 && later.spawned === 1 && later.intents === 1 && later.completed === 1,
            'G29 letting go is one commitment: nothing changes until the next step, which spends exactly one stone (7 → 6), creates exactly one stone whose landing target is exactly the endpoint THINK drew before letting go, and clears the guide; stray pointerups afterwards fire nothing',
            json({ atUp, release: { ...release, think: undefined }, later, drawn: drawn?.landing }));
    }

    // G30 — a hold that ends without letting go fires nothing.
    {
        const pull = PULLS['bell-1'];
        const rows = [
            ['pointercancel', (rt) => rt.pointer.cancel()],
            ['lost pointer capture', (rt) => rt.pointer.lose()],
            ['Escape', () => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' }))],
        ].map(([name, end]) => {
            const rt = gestureSession();
            rt.pointer.down(SLING);
            rt.pointer.move(pointAt(NEAR_REQUEST));
            rt.tick(90);
            const heldBefore = rt.think.draw()?.held === true;
            end(rt);
            const after = { holding: rt.hold.holding, held: rt.think.draw()?.held ?? null };
            rt.pointer.up(pointFor(pull));             // the button comes up later
            rt.step(60);
            const row = { name, heldBefore, ...after, intents: rt.intents.length, spawned: rt.spawned(), pouch: rt.state('pouch-1'), notes: rt.notes.length };
            rt.dispose();
            return row;
        });
        check(rows.every((row) => row.heldBefore && !row.holding && row.held !== true && row.intents === 0 && row.spawned === 0 && row.pouch === 'STONES-7' && row.notes === 1),
            'G30 a hold ended by pointercancel, by losing pointer capture or by Escape is abandoned: the guide goes back to the standing guide, the later pointerup fires nothing, and after a second of play no Intent, stone or spent stone exists',
            json(rows));
    }

    // G31 — invalid pulls and refused holds fire nothing.
    {
        const rt = gestureSession();
        const results = {};
        const attempt = (name, pull, between = null) => {
            const intents = rt.intents.length;
            const spawned = rt.spawned();
            const took = !rt.pointer.down(SLING) && rt.hold.holding;
            const request = aimFor(pull, GRAB_BODY);
            rt.pointer.move(pointAt(request));
            rt.tick(150);
            between?.();
            rt.tick(1);
            rt.pointer.up(pointAt(request));
            rt.step(5);
            results[name] = { took, fired: rt.intents.length - intents + (rt.spawned() - spawned), note: rt.notes.at(-1) ?? '' };
        };
        attempt('tap', { x: 0, y: 0 });
        attempt('too short', { x: THRESHOLD - 5, y: 0 });
        attempt('just short', { x: THRESHOLD - 0.001, y: 0 });
        attempt('walked out of reach while holding', NEAR_PULL, () => stand(rt, around(0, 230)));
        attempt('pressed while out of reach', NEAR_PULL);
        stand(rt, GRAB_STANCE);
        rt.apply([{ type: 'changeEntityState', targetId: 'pouch-1', state: 'STONES-0' }]);
        attempt('empty pouch', NEAR_PULL);
        rt.apply([{ type: 'changeEntityState', targetId: 'pouch-1', state: 'STONES-7' }, { type: 'changeEntityState', targetId: 'banner-1', state: 'FALLEN' }]);
        attempt('every bell rung', NEAR_PULL);
        rt.apply([{ type: 'changeEntityState', targetId: 'banner-1', state: 'RAISED' }]);
        attempt('just enough', { x: THRESHOLD + 0.001, y: 0 });
        rt.dispose();
        const nothing = Object.entries(results).filter(([name]) => name !== 'just enough');
        const atThreshold = solveFor({ x: THRESHOLD, y: 0 });
        evidence.releaseThreshold = { straightPull: +THRESHOLD.toFixed(3), throws: +atThreshold.distance.toFixed(3), clearance: atThreshold.clearance };
        check(nothing.every(([, row]) => row.fired === 0) && results.tap.took && results['too short'].took && results['walked out of reach while holding'].took
            && !results['pressed while out of reach'].took && !results['empty pouch'].took && !results['every bell rung'].took
            && /Too short a pull/.test(results['just short'].note) && /Walk up to the sling/.test(results['pressed while out of reach'].note)
            && /lost your grip on the sling: it was out of your reach/.test(results['walked out of reach while holding'].note)
            && results['just enough'].took && results['just enough'].fired === 2 && Math.abs(atThreshold.distance - atThreshold.clearance) < 1e-6,
            `G31 there is no 40 px rule: the sling releases only when its stored pull throws the stone clear of its own frame (${atThreshold.clearance} px), which a straight pull first does at ${THRESHOLD.toFixed(2)} px; a tap, a pull just short of that, stepping beyond the arm\'s reach mid-hold (the grip is lost at once), pressing from out of reach, an empty pouch or every bell rung fire nothing (each says why); just past it, it fires — the same rule as the body release`,
            json(results));
    }

    // G32 — repeated holds never double-fire.
    {
        const rt = gestureSession();
        const pulls = [OPENING, { x: 12, y: 22 }, { x: 12, y: -22 }, { x: 22, y: 18 }, { x: 8, y: 26 }, { x: 16, y: -24 }];
        const shots = [];
        for (const pull of pulls) {
            const drawn = slingWith(rt, pull);
            rt.pointer.up(pointFor(pull));            // a duplicate pointerup
            rt.step();
            const stone = rt.stones().at(-1);
            rt.pointer.down(SLING);                    // grabbing again during the flight is refused
            rt.pointer.move(pointFor(pull));
            rt.pointer.up(pointFor(pull));
            shots.push({ exact: !!stone && json(stone.components.movement.target) === json(drawn.landing) });
            untilReady(rt);
        }
        // Two complete holds before the World steps: the newest Intent wins, one stone flies.
        walkPlayer(rt, GRAB_STANCE);
        slingHere(rt, { x: -20, y: -50 });
        const second = slingHere(rt, { x: -45, y: 35 });
        rt.step();
        const doubled = { stone: rt.stones().at(-1)?.components.movement.target ?? null, expected: second.landing };
        untilReady(rt);
        const ninth = slingWith(rt, OPENING);       // the pouch is empty now
        rt.step(5);
        const facts = { spawned: rt.spawned(), completed: rt.completed.length, pouch: rt.state('pouch-1'), commits: rt.hold.commits, intents: rt.interacts().length, ninth };
        rt.dispose();
        check(shots.every((shot) => shot.exact) && json(doubled.stone) === json(doubled.expected) && facts.spawned === 7 && facts.completed === 7 && facts.pouch === 'STONES-0'
            && facts.commits === 8 && facts.intents === 8 && facts.ninth === null,
            'G32 seven stones from eight held commits: six holds each fire once (a duplicate pointerup and a grab during the flight fire nothing); two complete holds before the World steps fire once, with the newer pull (the newest Intent wins); with the pouch empty a further hold is refused',
            json({ shots, doubled, facts }));
    }

    // G33 — dragged far outside the field and held: the pointer goes anywhere; the hand stays within the body's reach.
    {
        const rt = gestureSession();
        const standing = { ...rt.player.position };
        const intentBefore = rt.engine.intentSystem.getIntent('player');
        rt.pointer.down(SLING);
        const rect = rt.canvas.getBoundingClientRect();
        const outside = [
            { clientX: rect.left - 3000, clientY: rect.top + 240 }, { clientX: rect.left + 384, clientY: rect.top + 9000 },
            { clientX: rect.right + 5000, clientY: rect.top - 5000 }, { clientX: rect.left - 3000, clientY: rect.top + 240 },
        ];
        const seen = outside.map((client) => {
            rt.pointer.moveClient(client);
            rt.tick(240);                                     // keep pulling for 4 s
            rt.think.draw();
            const f = rt.think.frame;
            return { holding: rt.hold.holding, pointer: Math.hypot(f.request.x - f.body.x, f.request.y - f.body.y), arm: Math.hypot(f.hand.x - f.body.x, f.hand.y - f.body.y),
                pouch: Math.hypot(f.held.x, f.held.y), pouchFromBody: Math.hypot(f.held.x - f.body.x, f.held.y - f.body.y), grip: Math.hypot(f.hand.x - f.held.x, f.hand.y - f.held.y), strain: f.strain, landing: f.landing?.world ?? null };
        });
        const player = { moved: Math.hypot(rt.player.position.x - standing.x, rt.player.position.y - standing.y), sameIntent: rt.engine.intentSystem.getIntent('player') === intentBefore };
        rt.pointer.upClient(outside.at(-1));
        rt.step();
        const stone = rt.world.getEntity('stone-1');
        const target = stone ? { ...stone.components.movement.target } : { x: NaN, y: NaN, why: rt.notes.at(-1), failed: rt.failed };
        rt.dispose();
        evidence.farPointer = seen.map((row) => ({ pointerFromBody: Math.round(row.pointer), handFromBody: +row.arm.toFixed(1), pouch: +row.pouch.toFixed(1), pouchFromBody: +row.pouchFromBody.toFixed(1), strain: +row.strain.toFixed(3) }));
        check(seen.every((row) => row.holding && row.pointer > 3000 && row.arm <= REACH + 1e-9 && row.pouchFromBody <= row.arm + row.grip + 1e-9 && row.strain < 1 && row.landing)
            && player.moved === 0 && player.sameIntent && json(target) === json(seen.at(-1).landing),
            `G33 dragged thousands of pixels outside the field in every direction (the pointer ${Math.round(Math.min(...seen.map((row) => row.pointer)))} px and more from the player) and held 4 s each, the hold stays held; the hand stays within the little player's reach (at most ${Math.max(...seen.map((row) => row.arm)).toFixed(1)} of ${REACH} px from its centre) and the pouch with it, at most ${Math.max(...seen.map((row) => row.pouch)).toFixed(0)} px from the sling; the player is not moved and their Intent untouched; let go out there, it fires once, landing exactly where THINK drew it (${Math.hypot(target.x - SLING.x, target.y - SLING.y).toFixed(1)} px beyond the sling)`,
            json({ seen: evidence.farPointer, player, target }));
    }

    // G34 — the World still decides: the same held aim at the other open pit rings, or clonks if the lid shuts mid-flight.
    {
        const shot = pitShot('bell-4', 'lid-4', 1.0);              // this lid stays open 1.4 s: it will shut 0.4 s into the flight
        const early = shot(false);
        const late = shot(true);
        check(!!early.landing && json(early.landing) === json(late.landing) && json(early.target) === json(early.landing) && json(late.target) === json(late.landing)
            && early.lidAtRelease === 'OPEN' && late.lidAtRelease === 'OPEN' && early.bell === 'RUNG' && json(early.ring) === json(['met']) && late.bell === 'HUNG' && json(late.ring) === json(['unmet']),
            'G34 at the other pit too, THINK expresses the held request and the World answers on arrival: the same held aim at the open pit bell rings it when let go early and clonks when the goblins shut the lid mid-flight',
            json({ early, late }));
    }

    // G35 — the standing (body) control still works beside the hold, through the sling's own menu.
    {
        const rt = gestureSession();
        const guide = rt.think.draw();
        const passed = rt.pointer.down(SLING, { button: 2 });    // a right press is not a hold: the ordinary menu opens
        rt.pointer.up(SLING, { button: 2 });
        const item = [...rt.host.querySelectorAll('.cyclops-context-menu__item')].find((button) => button.textContent.startsWith('Release'));
        item?.click();
        rt.step();
        const stone = rt.world.getEntity('stone-1');
        const facts = { passed, menu: item?.textContent ?? null, held: guide?.held ?? null, holding: rt.hold.holding, intents: rt.intents.map((intent) => intent.interactionId ?? intent.type),
            target: stone && { ...stone.components.movement.target }, guide: guide?.landing ?? null, pouch: rt.state('pouch-1') };
        rt.dispose();
        check(facts.passed && facts.menu === 'Release (7 stones left)' && facts.held === false && !facts.holding && json(facts.intents) === json(['goblin-bell:release'])
            && json(facts.target) === json(facts.guide) && json(facts.target) === json(solveSling(SLING_BODY, settleHold(SLING_BODY, GRAB_BODY, GRAB_BODY, PROPS).pouch).landing) && facts.pouch === 'STONES-6',
            'G35 the standing control is kept as the alternate: with no hold, THINK draws the quieter standing guide; the sling\'s right-click menu still offers "Release (7 stones left)", which fires the body\'s own release exactly where that guide pointed',
            json(facts));
    }

    // G36 — THINK absent, drawn every step, or failing: a held round plays out identically.
    {
        const outcome = (rt) => json({ resolved: rt.resolved().map((entry) => [entry.step, entry.seq, entry.momentId, entry.subjectId, entry.trigger, entry.outcome]),
            observations: rt.resolvedObservations().map(stripTimestamp), events: rt.events, states: rt.states(), stones: rt.stonePath, world: serializeWorld(rt.world) });
        const runs = [gestureSession({ withThink: false }), gestureSession({ drawEveryStep: true }), gestureSession({ brokenThink: true, drawEveryStep: true })].map(solveHeld);
        const [none, drawing, failing] = runs;
        const facts = { same: outcome(drawing) === outcome(none) && outcome(failing) === outcome(none), drawn: drawing.drawn, failingDrawn: failing.drawn,
            failure: !!failing.think.failure, banner: none.state('banner-1'), commits: runs.map((rt) => rt.hold.commits) };
        for (const rt of runs) rt.dispose();
        check(facts.same && facts.drawn > 100 && facts.failingDrawn === 0 && facts.failure && facts.banner === 'FALLEN' && json(facts.commits) === json([5, 5, 5]),
            `G36 a complete round played by holds alone (five held shots, every bell rung, the player never moving) resolves identically with no THINK, with THINK drawn every step (${facts.drawn} guides) and with a THINK that throws and switches itself off`,
            json(facts));
    }

    // G37 — STOP in the middle of a hold leaves nothing behind; PLAY again starts with no hold.
    {
        const rt = gestureSession();
        const authored = rt.authoredBytes();
        const pull = PULLS['bell-4'];
        rt.pointer.down(SLING);
        rt.pointer.move(pointAt(NEAR_REQUEST));
        rt.tick(90);
        const heldBeforeStop = rt.think.draw()?.held === true;
        rt.play.stop();
        const stopped = { holding: rt.hold.holding, pull: rt.hold.resolvedPouch(), think: rt.think.draw(), ink: inked(rt.overlay), authored: rt.authoredBytes() === authored };
        rt.pointer.upWhereItWas();                   // the button comes up after STOP
        rt.play.start();
        rt.play.loop.stop();
        registerGoblinBellHeldRelease(rt.play.engine.interactionSystem, rt.play.engine.intentSystem);
        const intents = [];
        rt.play.engine.eventBus.on('intent:changed', ({ intent }) => intents.push(intent.interactionId ?? intent.type));
        const world = rt.play.world;
        const fresh = { holding: rt.hold.holding, pull: rt.hold.resolvedPouch(), held: rt.think.draw()?.held ?? null, pouch: world.getEntity('pouch-1').state, pending: rt.play.engine.worldMoments.inspectPending().length,
            stones: [...world.allEntities()].filter((entity) => entity.type === 'goblin-stone').length };
        rt.pointer.upWhereItWas();                   // another late pointerup from the old hold
        for (let i = 0; i < 5; i++) rt.play.engine.update(DT);
        const quiet = { intents: intents.length, pouch: world.getEntity('pouch-1').state };
        const drawn = slingWith(rt, pull);
        rt.play.engine.update(DT);
        const stone = world.getEntity('stone-1');
        const again = { target: stone && { ...stone.components.movement.target }, pouch: world.getEntity('pouch-1').state, intents: intents.slice() };
        rt.dispose();
        check(heldBeforeStop && !stopped.holding && stopped.pull === null && stopped.think === null && stopped.ink === 0 && stopped.authored
            && !fresh.holding && fresh.pull === null && fresh.held === null && fresh.pouch === 'STONES-7' && fresh.pending === 0 && fresh.stones === 0
            && quiet.intents === 0 && quiet.pouch === 'STONES-7' && json(again.target) === json(drawn.landing) && again.pouch === 'STONES-6' && json(again.intents.filter((intent) => intent !== 'move')) === json([HELD_RELEASE_INTERACTION]),
            'G37 STOP in the middle of a hold ends it: no hold, no guide, authored bytes restored, and the button coming up later fires nothing; PLAY again starts with no hold (7 stones, nothing pending), a stale pointerup still fires nothing, and a new hold fires normally',
            json({ stopped: { ...stopped, think: undefined }, fresh, quiet, again }));
    }

    // ---- the physical sling: forks, bands and pouch under the hand ------------
    const near = (a, b, tolerance = 1e-9) => !!a && !!b && Math.abs(a.x - b.x) <= tolerance && Math.abs(a.y - b.y) <= tolerance;
    const alphaAt = (canvas, at) => (at.x < 0 || at.y < 0 || at.x >= canvas.width || at.y >= canvas.height ? 0
        : canvas.getContext('2d').getImageData(Math.floor(at.x), Math.floor(at.y), 1, 1).data[3]);
    const offsetOf = (f) => ({ x: f.pointer.x - f.pouch.screen.x, y: f.pointer.y - f.pouch.screen.y });

    // G38 — untouched, the pouch rests at the sling; taking hold attaches it where it was touched.
    {
        const rt = gestureSession();
        rt.think.draw();
        const rest = rt.think.frame;
        const forks = forksOf(rt.world.getEntity('sling-1'));
        const restFacts = { state: rest.state, onSling: near(rest.pouch.world, SLING, 0), loaded: rest.loaded, pouchInk: alphaAt(rt.overlay, rest.pouch.screen),
            forks: near(rest.forks[0].world, forks[0], 0) && near(rest.forks[1].world, forks[1], 0) && forks[0].y < SLING.y && forks[1].y > SLING.y, bandsCool: rest.bands.every((band) => band.load === 0), pull: rest.solution.pullStrength };
        const grip = { x: 9, y: -6 };                // the hand takes hold a little off the pouch's centre
        rt.pointer.down({ x: SLING.x + grip.x, y: SLING.y + grip.y });
        rt.think.draw();
        const held = rt.think.frame;
        const attach = { holding: rt.hold.holding, grip: rt.hold.grip, state: held.state, status: held.status, noJump: near(held.pouch.world, SLING, 1e-9), handOffset: offsetOf(held), pull: held.held, hand: held.hand, request: held.request,
            handDrawnOnPouch: near(held.places.hand.world, SLING, 1e-9) };
        rt.pointer.cancel();
        rt.dispose();
        check(restFacts.state === 'rest' && restFacts.onSling && restFacts.loaded && restFacts.pouchInk > 0 && restFacts.forks && restFacts.bandsCool && restFacts.pull === 0
            && attach.holding && near(attach.grip, grip) && attach.state === 'held' && attach.noJump && near(attach.handOffset, grip) && near(attach.pull, { x: 0, y: 0 }) && near(attach.hand, { x: 0, y: 0 })
            && near(attach.request, { x: 0, y: 0 }, 1e-9) && attach.handDrawnOnPouch && attach.status === 'VALID',
            'G38 untouched, the pouch rests loaded at the sling\'s centre between its two fixed forks (no tension); a press 11 px off the pouch takes hold of it where it was touched — the pouch does not jump to the pointer: it stays at rest with the hand on it (drawn there), the pointer\'s request (the pointer less that grip) exactly where the hand is, a VALID hold',
            json({ restFacts, attach }));
    }

    // G39 — light near rest, heavier as it draws: drawn slowly, the pointer gets steadily further ahead of the pouch.
    {
        const rt = gestureSession();
        const grip = { x: -7, y: 5 };
        const start = { x: SLING.x + grip.x, y: SLING.y + grip.y };
        rt.pointer.down(start);
        const forks = forksOf(rt.world.getEntity('sling-1'));
        const rows = [];
        for (let i = 1; i <= 240; i++) {                    // the pointer draws straight back at 60 px/s for 4 s
            const pointer = { x: start.x - i, y: start.y };
            rt.pointer.move(pointer);
            rt.tick();
            if (i % 10 !== 0) continue;
            rt.think.draw();
            const f = rt.think.frame;
            rows.push({
                pointer: i, gap: f.gap, lead: f.lead, grip: Math.hypot(f.hand.x - f.held.x, f.hand.y - f.held.y), strain: f.strain,
                forksFixed: near(f.forks[0].world, forks[0], 0) && near(f.forks[1].world, forks[1], 0),
                bandsEndAtPouch: f.bands.every((band, k) => near(band.to, f.pouch.screen, 0) && near(band.from, f.forks[k].screen, 0)),
                bandsDrawn: f.bands.every((band) => alphaAt(rt.overlay, { x: (band.from.x + band.to.x) / 2, y: (band.from.y + band.to.y) / 2 }) > 0),
                pouchIsResolved: near(f.solution.pouch, rt.hold.resolvedPouch(), 0) && near({ x: f.pouch.world.x - SLING.x, y: f.pouch.world.y - SLING.y }, f.solution.pouch, 1e-9),
            });
        }
        rt.pointer.cancel();
        rt.dispose();
        const light = rows.filter((row) => row.pointer <= REACH / 2);
        const heavy = rows.filter((row) => row.strain > 0.5);
        const growing = rows.every((row, i) => i === 0 || (row.gap >= rows[i - 1].gap - 1e-9 && row.strain >= rows[i - 1].strain - 1e-9));
        evidence.slowDraw = rows.map((row) => ({ pointer: row.pointer, pointerAheadOfPouch: +row.gap.toFixed(1), ofWhichAheadOfHand: +row.lead.toFixed(1), handAheadOfPouch: +row.grip.toFixed(1), strain: +row.strain.toFixed(2) }));
        check(rows.every((row) => row.forksFixed && row.bandsEndAtPouch && row.bandsDrawn && row.pouchIsResolved) && growing
            && light.length > 0 && light.every((row) => row.gap < 8 && row.grip < 3) && heavy.length > 0 && Math.min(...heavy.map((row) => row.gap)) > 8 * Math.max(...light.map((row) => row.gap))
            && heavy.every((row) => row.lead > 2 * row.grip),
            `G39 drawn straight back at a steady 60 px/s, the pouch keeps close to the pointer near rest (within ${Math.max(...light.map((row) => row.gap)).toFixed(1)} px over the first ${REACH / 2} px, half the player's reach, the hand on it within ${Math.max(...light.map((row) => row.grip)).toFixed(1)} px), and falls steadily further behind as the strain grows (${Math.min(...heavy.map((row) => row.gap)).toFixed(0)} px and more above half the arm's strength — over eight times the light gap, most of it the pointer ahead of a hand that cannot follow) — never closer again while drawing; the forks stay fixed and both bands run to the pouch where it has actually got to`,
            json({ draw: evidence.slowDraw.filter((row, i) => i % 3 === 0), growing, flags: rows.filter((row) => !(row.forksFixed && row.bandsEndAtPouch && row.bandsDrawn && row.pouchIsResolved)).slice(0, 2) }));
    }

    // G40 — the most it can be drawn emerges where the bands' pull meets what the arm can pull at that reach — no clamp.
    {
        const rows = [];
        for (const degrees of [0, 75, 150, 225, 300]) {
            const rt = gestureSession();
            rt.pointer.down(SLING);
            const a = (degrees * Math.PI) / 180;
            rt.pointer.move({ x: SLING.x - Math.cos(a) * 600, y: SLING.y - Math.sin(a) * 600 });     // far beyond anything the arm allows
            const reach = [];
            let crossed = false;
            for (let tenth = 0; tenth < 20; tenth++) {
                for (let k = 0; k < 6; k++) { rt.tick(); crossed ||= armThroughFrame(rt.hold.body(), rt.hold.reachableHand()); }
                reach.push(Math.hypot(rt.hold.resolvedPouch().x, rt.hold.resolvedPouch().y));
            }
            rt.think.draw();
            const f = rt.think.frame;
            // Each tenth of a second draws less than the one before (to within a thousandth of a pixel as it settles).
            rows.push({ degrees, reach: reach.map((r) => +r.toFixed(2)), strain: f.strain, arm: Math.hypot(f.hand.x - f.body.x, f.hand.y - f.body.y), throws: f.solution.distance, crossed, status: f.status, reason: f.reason, hand: f.hand,
                slowing: reach.every((r, i) => i < 2 || r - reach[i - 1] <= reach[i - 1] - reach[i - 2] + 1e-3),
                keeps: reach.every((r, i) => i === 0 || r >= reach[i - 1] - 1e-3) });
            rt.pointer.cancel();
            rt.dispose();
        }
        evidence.maximumDraw = rows.map((row) => ({ degrees: row.degrees, pouch: row.reach.at(-1), handFromBody: +row.arm.toFixed(1), strain: +row.strain.toFixed(3), throws: +row.throws.toFixed(1), status: row.status, reason: row.reason, slowing: row.slowing, keeps: row.keeps, crossed: row.crossed, hand: row.hand }));
        const back = rows.find((row) => row.degrees === 0);
        const forward = rows.filter((row) => row.degrees === 150 || row.degrees === 225);
        check(rows.every((row) => row.slowing && row.keeps && row.strain < 1 && row.arm <= REACH + 1e-9 && !row.crossed && row.status === 'CONSTRAINED' && row.reach.at(-1) <= back.reach.at(-1) + 1e-9)
            && forward.every((row) => row.reach.at(-1) < 0.7 * back.reach.at(-1) && (row.hand.x <= 1e-9 || Math.abs(row.hand.y) > 15)),
            `G40 pulled hard (pointer 600 px out) in five directions and held for 2 s, the pouch keeps drawing — each tenth of a second less than the one before — as far as the hand can reach (${rows.map((row) => `${row.reach.at(-1).toFixed(1)} px at ${row.degrees}°`).join(', ')}, every hold CONSTRAINED, the pointer beyond the little player's reach); pulled back past the player it draws furthest; asked forward from behind, the hand stops against the frame or only just gets round a fork end, so the pouch barely leaves the sling; the arm never passes through the sling or past its reach`,
            json(evidence.maximumDraw));
    }

    // G41 — a moving camera never separates hand, pouch, forks and their drawing.
    {
        const rt = gestureSession({ renderFrames: true });
        rt.play.loop.render();                         // the camera centres on the player, as on screen
        const grip = { x: 6, y: -4 };
        const start = { x: SLING.x + grip.x, y: SLING.y + grip.y };
        rt.pointer.down(start);
        rt.pointer.move({ x: start.x - 50, y: start.y - 10 });
        rt.tick(30);
        const forks = forksOf(rt.world.getEntity('sling-1'));
        const goal = { x: 320, y: 420 };
        rt.move(goal.x, goal.y);                       // the player walks while holding: the camera follows
        const rows = [];
        for (let i = 0; i < 40; i++) {
            rt.step();
            rt.tick();
            rt.think.draw();
            const f = rt.think.frame;
            const camera = rt.play.camera;
            if (!f?.request || !f.pointer) { rows.push({ camera: { x: camera.x, y: camera.y }, held: false, sling: camera.worldToScreen(SLING.x, SLING.y), pull: { x: 0, y: 0 } }); continue; }
            rows.push({
                held: true,
                camera: { x: camera.x, y: camera.y },
                sameCamera: f.camera.x === camera.x && f.camera.y === camera.y,
                handLocked: near(f.request, { x: camera.screenToWorld(f.pointer.x, f.pointer.y).x - grip.x - SLING.x, y: camera.screenToWorld(f.pointer.x, f.pointer.y).y - grip.y - SLING.y }, 1e-9)
                    && Math.hypot(f.hand.x - f.body.x, f.hand.y - f.body.y) <= REACH + 1e-9,
                forksPinned: f.forks.every((fork, k) => near(fork.world, forks[k], 0) && near(fork.screen, camera.worldToScreen(fork.world.x, fork.world.y), 0)),
                pouchPinned: near(f.pouch.screen, camera.worldToScreen(f.pouch.world.x, f.pouch.world.y), 0),
                sling: camera.worldToScreen(SLING.x, SLING.y),
                pull: f.solution.pouch,
            });
        }
        rt.pointer.cancel();
        rt.dispose();
        const moved = Math.hypot(rows.at(-1).camera.x - rows[0].camera.x, rows.at(-1).camera.y - rows[0].camera.y);
        const slid = Math.hypot(rows.at(-1).sling.x - rows[0].sling.x, rows.at(-1).sling.y - rows[0].sling.y);
        const pullChange = Math.hypot(rows.at(-1).pull.x - rows[0].pull.x, rows.at(-1).pull.y - rows[0].pull.y);
        evidence.cameraRelativity = { cameraMoved: +moved.toFixed(2), slingSlidOnScreen: +slid.toFixed(2), pullChanged: +pullChange.toFixed(2) };
        check(rows.every((row) => row.held && row.sameCamera && row.handLocked && row.forksPinned && row.pouchPinned) && moved > 20,
            `G41 while the player walks with the sling held, the camera follows them ${moved.toFixed(1)} px; every frame, the pointer\'s request is the pointer through the same camera the forks and pouch are drawn with, the hand stays within the walking body\'s reach, and the forks and the pouch stay pinned to the World — no drift. What the camera does: it slides the fixed sling ${slid.toFixed(1)} px across the screen beneath the still pointer, so the pointer\'s request moves with the walking body and the hand and pouch follow (${pullChange.toFixed(1)} px)`,
            json(evidence.cameraRelativity));
    }

    // G42 — one held relationship: rendered pouch → THINK request → released stone, at 24 pulls and four grips.
    {
        const grips = [{ x: 0, y: 0 }, { x: 10, y: -5 }, { x: -12, y: 9 }, { x: 3, y: 15 }];
        const rows = [];
        let rt = null;
        for (let i = 0; i < 24; i++) {
            if (i % 6 === 0) { rt?.dispose(); rt = gestureSession(); }
            untilReady(rt);
            const grip = grips[i % 4];
            // Pulls back and across on the player's own side of the sling (from the far side the arm
            // cannot reach through the frame: G68), never straight back through the player at the
            // spawn point (a stone grazing the player's own body skates: the recorded R5 gap).
            const a = ((((i * 47) % 150) - 75) * Math.PI) / 180;
            const r = 30 + ((i * 29) % 160);
            const pull = { x: Math.cos(a) * r, y: Math.sin(a) * r };
            const start = { x: SLING.x + grip.x, y: SLING.y + grip.y };
            const end = { x: start.x - pull.x, y: start.y - pull.y };
            rt.pointer.down(start);
            if (!rt.hold.holding) {
                rows.push({ refused: false, why: rt.notes.at(-1), sling: rt.state('sling-1'), banner: rt.state('banner-1'), pouch: rt.state('pouch-1'), player: { ...rt.player.position } });
                rt.pointer.up(start);
                continue;
            }
            rt.pointer.move({ x: start.x - pull.x / 2, y: start.y - pull.y / 2 });
            rt.tick(6);
            rt.pointer.move(end);
            rt.tick(90);
            rt.think.draw();
            const f = rt.think.frame;
            const before = rt.stones().map((stone) => stone.id);
            const spawned = rt.spawned();
            const resolved = rt.hold.resolvedPouch();
            const reached = rt.hold.reachableHand();
            rt.pointer.up(end);
            rt.step();
            const stone = newStone(rt, before);
            const target = stone && { ...stone.components.movement.target };
            rows.push({
                pouchIsSolved: near(f.pouch.world, { x: SLING.x + f.solution.pouch.x, y: SLING.y + f.solution.pouch.y }, 0),
                requestIsThePointer: near(f.request, { x: -pull.x, y: -pull.y }, 1e-9),
                handIsTheHold: near(f.hand, reached, 0) && Math.hypot(f.hand.x - f.body.x, f.hand.y - f.body.y) <= REACH + 1e-9,
                pouchIsTheHold: near(f.held, resolved, 0) && Math.hypot(f.request.x - f.held.x, f.request.y - f.held.y) > 0,
                requestIsTheSolver: near(f.landing?.world, solveSling(SLING_BODY, f.held).landing, 0),
                oneSolvedState: f.solution === rt.think.current?.solution,
                releaseIsRequest: near(target, f.landing?.world, 0),
                once: rt.spawned() - spawned === 1,
                pouchDrawn: f.pouch.screen.x < 0 || f.pouch.screen.y < 0 || f.pouch.screen.x >= rt.overlay.width || f.pouch.screen.y >= rt.overlay.height
                    || alphaAt(rt.overlay, f.pouch.screen) > 0,
            });
        }
        rt.dispose();
        check(rows.length === 24 && rows.every((row) => Object.values(row).every(Boolean)),
            'G42 at 24 holds (back and across, ±75°, pointer 30–189 px out) with four different grips: the pointer\'s request is its own displacement; the hand is where the arm has got it to, within the body\'s reach; the pouch is where the hold has resolved it (behind the pointer); the drawn pouch, bands and THINK\'s request are one solved state, exactly the sling resolved at that pouch; and the one stone released lands on exactly that request — one live relationship feeds pouch, guide and release',
            json(rows.filter((row) => !Object.values(row).every(Boolean)).slice(0, 3)));
    }

    // G43 — letting go: the release does not wait; the pouch snaps through the forks; the stone departs from the pouch.
    {
        const pull = PULLS['bell-2'];
        const plain = gestureSession({ withThink: false, renderFrames: true });
        const rt = gestureSession({ renderFrames: true });
        for (const r of [plain, rt]) { r.play.loop.render(); r.pointer.down(SLING); r.pointer.move(pointAt(FAR_REQUEST)); r.tick(150); }
        rt.think.draw();
        const pouchAtRelease = rt.think.frame.pouch.world;
        for (const r of [plain, rt]) r.pointer.up(pointAt(FAR_REQUEST));
        // The snap runs in real time: the drawn pouch must sit on its path from the released pouch, exactly as far
        // along it as the time since letting go says (bracketed by the clock before and after the draw).
        const letGoAt = rt.hold.lastRelease?.at ?? NaN;
        const drawnFrom = performance.now();
        rt.think.draw();
        const drawnBy = performance.now();
        const outAtRelease = { x: pouchAtRelease.x - SLING.x, y: pouchAtRelease.y - SLING.y };
        const outDrawn = { x: rt.think.frame.pouch.world.x - SLING.x, y: rt.think.frame.pouch.world.y - SLING.y };
        const share = Math.hypot(outDrawn.x, outDrawn.y) / Math.hypot(outAtRelease.x, outAtRelease.y);
        const sameWay = (outDrawn.x * outAtRelease.x + outDrawn.y * outAtRelease.y) / (Math.hypot(outDrawn.x, outDrawn.y) * Math.hypot(outAtRelease.x, outAtRelease.y));
        const atLetGo = { state: rt.think.frame.state, nearRelease: sameWay > 1 - 1e-9 && share <= snapShare(drawnFrom - letGoAt) + 1e-9 && share >= snapShare(drawnBy - letGoAt) - 1e-9 && share > 0.5 };
        for (const r of [plain, rt]) r.step();         // the very next step releases, mid-snap
        const presented = (r) => { const stone = r.world.getEntity('stone-1'); const state = r.play.presentation.getState(stone, performance.now()); return { x: stone.position.x + state.offsetX, y: stone.position.y + state.offsetY }; };
        // The stone's first presented frame, against the (still snapping) pouch at that same moment.
        const first = presented(rt);
        const firstPlain = presented(plain);
        rt.think.draw();
        const pouchNow = rt.think.frame.pouch.world;
        const release = { spawned: rt.spawned(), pouch: rt.state('pouch-1'), plainSpawned: plain.spawned(), sameWorld: json(serializeWorld(rt.world)) === json(serializeWorld(plain.world)),
            snapStill: rt.think.frame.state };
        const motion = rt.play.presentation.getActiveMotion('stone-1', 'transient');
        await delay(window, SNAP_MS + 30);
        const converged = near(presented(rt), rt.world.getEntity('stone-1').position, 1e-9);
        await delay(window, SETTLE_MS);
        rt.think.draw();
        const settled = { state: rt.think.frame.state, atRest: near(rt.think.frame.pouch.world, SLING, 0), empty: !rt.think.frame.loaded };
        for (const r of [plain, rt]) r.step(10);
        const stillSame = json(serializeWorld(rt.world)) === json(serializeWorld(plain.world));
        plain.dispose();
        rt.dispose();
        const fromPouch = Math.hypot(first.x - pouchNow.x, first.y - pouchNow.y);
        const plainFromPouch = Math.hypot(firstPlain.x - pouchNow.x, firstPlain.y - pouchNow.y);
        evidence.departure = { fromPouch: +fromPouch.toFixed(2), withoutDeparture: +plainFromPouch.toFixed(2), motion: motion?.clip?.id ?? null };
        check(atLetGo.state === 'snap' && atLetGo.nearRelease && release.spawned === 1 && release.plainSpawned === 1 && release.pouch === 'STONES-6' && release.sameWorld && release.snapStill === 'snap'
            && motion?.clip?.id === 'goblin-bell-stone-departure' && fromPouch < 8 && plainFromPouch > 15 && plainFromPouch > 4 * fromPouch && converged && settled.state === 'rest' && settled.atRest && settled.empty && stillSame,
            `G43 letting go starts the snap at the released pouch, and the very next step releases the stone and spends it while the pouch is still snapping (exactly as with no presentation at all: same World bytes); the stone's first presented frame is ${fromPouch.toFixed(1)} px from the snapping pouch (it would be ${plainFromPouch.toFixed(1)} px without the departure), converges exactly onto its World flight within ${SNAP_MS} ms, and its World position is never touched; the pouch snaps through the forks and comes to rest, empty, while the stone flies`,
            json({ atLetGo, release, evidence: evidence.departure, settled, stillSame }));
    }

    // G44 — if the departure presentation fails, the stone still releases identically.
    {
        const outcome = (r) => json({ resolved: r.resolved().map((entry) => [entry.step, entry.seq, entry.momentId, entry.subjectId, entry.trigger, entry.outcome]),
            observations: r.resolvedObservations().map(stripTimestamp), events: r.events, states: r.states(), stones: r.stonePath, world: serializeWorld(r.world) });
        const departures = [];
        const normal = gestureSession({ drawEveryStep: true });
        const play = normal.play.presentation.playMotion.bind(normal.play.presentation);
        normal.play.presentation.playMotion = (id, clip, options) => { if (clip?.id === 'goblin-bell-stone-departure') departures.push(id); return play(id, clip, options); };
        solveHeld(normal);
        const failing = gestureSession({ drawEveryStep: true });
        const keep = failing.play.presentation.playMotion.bind(failing.play.presentation);
        let thrown = 0;
        failing.play.presentation.playMotion = (id, clip, options) => { if (clip?.id === 'goblin-bell-stone-departure') { thrown++; throw new Error('validation: departure presentation failure'); } return keep(id, clip, options); };
        solveHeld(failing);
        const facts = { same: outcome(normal) === outcome(failing), departures: departures.length, thrown, thinkStillDrawing: !failing.think.failure && failing.drawn > 100, banner: failing.state('banner-1') };
        normal.dispose();
        failing.dispose();
        check(facts.same && facts.departures === 5 && facts.thrown === 5 && facts.thinkStillDrawing && facts.banner === 'FALLEN',
            'G44 a complete held round where every stone\'s departure presentation throws (5 of 5) resolves identically to the same round with every departure shown — same resolutions, Observations, events, states, stone paths and World bytes; THINK keeps drawing the sling',
            json(facts));
    }

    // G45 — STOP while held clears the sling's presentation; repeated holds and releases leak nothing.
    {
        const rt = gestureSession({ renderFrames: true });
        rt.play.loop.render();
        const stoneIds = [];
        for (const pull of [OPENING, { x: 12, y: 22 }, { x: 12, y: -22 }, { x: 22, y: 18 }]) {
            slingWith(rt, pull);
            rt.step();
            stoneIds.push(rt.stones().at(-1).id);
            untilReady(rt);
        }
        await delay(window, SNAP_MS + SETTLE_MS + 30);
        rt.step();                                       // renders: finished departures are cleaned up
        rt.think.draw();
        const afterShots = { bindings: rt.think.bindings, state: rt.think.frame.state, loaded: rt.think.frame.loaded, holding: rt.hold.holding,
            departuresLeft: stoneIds.filter((id) => rt.play.presentation.getActiveMotion(id, 'transient')).length };
        // Hold (walked up within reach), then STOP in the middle of the hold.
        walkPlayer(rt, GRAB_STANCE);
        rt.pointer.down(SLING);
        rt.pointer.move(pointFor(PULLS['bell-1']));
        rt.think.draw();
        const heldBefore = rt.think.frame.state;
        rt.play.stop();
        rt.think.draw();
        const stopped = { frame: rt.think.frame, ink: inked(rt.overlay), holding: rt.hold.holding };
        rt.pointer.upWhereItWas();
        rt.play.start();
        rt.play.loop.stop();
        registerGoblinBellHeldRelease(rt.play.engine.interactionSystem, rt.play.engine.intentSystem);
        rt.play.loop.render();
        rt.think.draw();
        const again = { state: rt.think.frame.state, atRest: near(rt.think.frame.pouch.world, SLING, 0), loaded: rt.think.frame.loaded, bindings: rt.think.bindings, lastRelease: rt.hold.lastRelease };
        const drawn = slingWith(rt, PULLS['bell-1']);
        rt.play.engine.update(DT);
        const newStone = rt.play.world.getEntity('stone-1');
        again.departure = rt.play.presentation.getActiveMotion('stone-1', 'transient')?.clip?.id ?? null;
        again.exact = !!newStone && json(newStone.components.movement.target) === json(drawn?.landing);
        rt.dispose();
        check(afterShots.bindings === 1 && afterShots.state === 'rest' && afterShots.loaded && !afterShots.holding && afterShots.departuresLeft === 0
            && heldBefore === 'held' && stopped.frame === null && stopped.ink === 0 && !stopped.holding
            && again.state === 'rest' && again.atRest && again.loaded && again.bindings === 2 && again.lastRelease === null && again.departure === 'goblin-bell-stone-departure' && again.exact,
            'G45 after four holds and releases the sling is back at rest and loaded, bound to its run once, with every stone\'s departure finished and gone; STOP in the middle of a hold clears the whole overlay; PLAY again starts with the pouch at rest, no remembered release, one new binding — and the next hold departs and lands exactly as drawn',
            json({ afterShots, heldBefore, stopped: { ...stopped, frame: stopped.frame && 'present' }, again }));
    }

    // G46 — the real page draws the sling after the World in every frame, also after "New round".
    {
        const iframe = await new Promise((resolve) => {
            const element = document.createElement('iframe');
            element.style.cssText = 'position:fixed;left:0;top:0;width:1280px;height:860px;opacity:0.01;pointer-events:none;z-index:-1';
            element.src = `../goblin-bell.html?goblin-bell-relativity=${Date.now()}`;
            element.addEventListener('load', () => resolve(element), { once: true });
            document.body.appendChild(element);
        });
        const pageWin = iframe.contentWindow;
        const pageDoc = iframe.contentDocument;
        for (let i = 0; i < 200 && !pageWin.__goblinBell?.think?.frame; i++) await delay(pageWin, 25);
        const { play, think } = pageWin.__goblinBell;
        // Validation-only instrumentation: which animation frame each World render belonged to and the
        // camera it used, and what each THINK draw saw. A draw is in order when the World was already
        // rendered earlier in the same animation frame, with the same camera.
        const frameTime = () => pageDoc.timeline.currentTime;
        let lastRender = null;
        const renderFrame = play.renderer.renderFrame.bind(play.renderer);
        play.renderer.renderFrame = (args) => { lastRender = { time: frameTime(), x: args.camera.x, y: args.camera.y }; return renderFrame(args); };
        const draws = [];
        const draw = think.draw;
        think.draw = () => {
            const result = draw();
            const f = think.frame;
            if (f && f.state === 'held') {
                draws.push({ same: !!lastRender && lastRender.time === frameTime() && f.camera.x === lastRender.x && f.camera.y === lastRender.y,
                    locked: (() => { const w = play.camera.screenToWorld(f.pointer.x, f.pointer.y); return Math.hypot(f.request.x - (w.x - think_grip.x - SLING.x), f.request.y - (w.y - think_grip.y - SLING.y)); })() });
            }
            return result;
        };
        let think_grip = { x: 0, y: 0 };
        const walkWhileHolding = async () => {
            // Walk up within reach of the sling first (the spawn point is out of the little player's reach).
            play.engine.intentSystem.setIntent('player', { type: 'move', position: { ...GRAB_STANCE } });
            for (let i = 0; i < 200 && (play.player.components.movement.target || Math.hypot(play.player.position.x - GRAB_STANCE.x, play.player.position.y - GRAB_STANCE.y) > 0.5); i++) await delay(pageWin, 20);
            const pointer = pointerDriver(pageDoc.getElementById('range-canvas'), () => play.camera, pageWin);
            const grip = { x: 5, y: 3 };
            think_grip = grip;
            pointer.down({ x: SLING.x + grip.x, y: SLING.y + grip.y });
            pointer.move({ x: SLING.x + grip.x - 55, y: SLING.y + grip.y - 15 });
            const from = draws.length;
            const startCamera = { x: play.camera.x, y: play.camera.y };
            pageWin.dispatchEvent(new pageWin.KeyboardEvent('keydown', { code: 'KeyW', key: 'w' }));     // walk up with the keyboard, keeping the hand in reach
            await delay(pageWin, 220);
            pageWin.dispatchEvent(new pageWin.KeyboardEvent('keyup', { code: 'KeyW', key: 'w' }));
            await delay(pageWin, 60);
            const moved = Math.hypot(play.camera.x - startCamera.x, play.camera.y - startCamera.y);
            pointer.cancel();
            await delay(pageWin, 40);
            const rows = draws.slice(from);
            return { frames: rows.length, sameCamera: rows.filter((row) => row.same).length, maxDrift: Math.max(...rows.map((row) => row.locked)), moved: +moved.toFixed(1) };
        };
        const first = await walkWhileHolding();
        pageDoc.getElementById('restart').click();     // a new run: a new GameLoop, a new camera
        await delay(pageWin, 120);
        const afterNewRound = await walkWhileHolding();
        play.stop();
        iframe.remove();
        evidence.pageOrdering = { first, afterNewRound };
        check([first, afterNewRound].every((run) => run.frames >= 8 && run.sameCamera === run.frames && run.maxDrift < 1e-6 && run.moved > 10),
            `G46 on the real page, while the player walks (camera following) with the sling held, every frame draws the sling after the World was rendered in that same animation frame, with exactly its camera (${first.sameCamera}/${first.frames} frames), and after "New round" too (${afterNewRound.sameCamera}/${afterNewRound.frames}); the pointer\'s request never drifts from the pointer (largest gap ${Math.max(first.maxDrift, afterNewRound.maxDrift).toExponential(1)} px)`,
            json(evidence.pageOrdering));
    }

    // ---- the relational sling: the shot is derived, live, from the bands ----------
    const props = GOBLIN_BELL;
    const FRAME = slingFrame(SLING_BODY);
    const deg = (v) => (Math.atan2(v.y, v.x) * 180) / Math.PI;
    // The bands' joint gain bound: no hand movement can move the landing faster than this.
    const GAIN_BOUND = props.flightSeconds * Math.sqrt((2 * props.bandStiffness) / props.stoneMass);

    // G47 — the held pull is reproducible from its history, and its history matters while pulling.
    {
        const finalHand = { x: -131.25, y: 47.5 };
        const end = { x: SLING.x + finalHand.x, y: SLING.y + finalHand.y };
        const run = (path, { extraEvents = false, settle = 0 } = {}) => {
            const rt = gestureSession();
            rt.pointer.down(SLING);
            const history = [];
            const pouches = [];
            for (const point of path) {
                if (extraEvents) { rt.pointer.move({ x: (point.x + SLING.x) / 2, y: (point.y + SLING.y) / 2 }); rt.pointer.move({ x: point.x + 3, y: point.y - 2 }); }
                rt.pointer.move(point);
                rt.tick();
                history.push(json(rt.hold.resolvedPouch()));
                pouches.push(rt.hold.resolvedPouch());
            }
            rt.tick(settle);
            rt.think.draw();
            const solution = json(rt.think.frame.solution);
            rt.pointer.up(end);
            rt.step();
            const target = json(rt.world.getEntity('stone-1')?.components.movement.target ?? null);
            const pouch = rt.think.frame.solution.pouch;
            rt.dispose();
            return { history: history.join('|'), solution, target, pouch, pouches };
        };
        const straight = Array.from({ length: 30 }, (_, i) => ({ x: SLING.x + (finalHand.x * (i + 1)) / 30, y: SLING.y + (finalHand.y * (i + 1)) / 30 }));
        const yank = Array.from({ length: 30 }, () => end);
        const a = run(straight);
        const b = run(straight);
        const c = run(straight, { extraEvents: true });
        const quick = run(yank);
        const settledA = run(straight, { settle: 600 });
        const settledB = run(yank, { settle: 600 });
        const apart = Math.max(...a.pouches.map((p, i) => Math.hypot(p.x - quick.pouches[i].x, p.y - quick.pouches[i].y)));
        const together = Math.hypot(settledA.pouch.x - settledB.pouch.x, settledA.pouch.y - settledB.pouch.y);
        evidence.history = { mostApartWhilePulling: +apart.toFixed(2), apartAfterTenSeconds: together };
        check(a.history === b.history && a.solution === b.solution && a.target === b.target && c.history === a.history && c.target === a.target
            && apart > 1 && together < 1e-6,
            `G47 the same pointer requests at the same times resolve the same pouch history, guide and stone exactly; extra pointer events between frames change nothing (only where the pointer is when the hold resolves counts); a different path to the same pointer position is a different pull while it lasts (up to ${apart.toFixed(1)} px apart in the first half second) and settles to the same sling when held (${together.toExponential(0)} px apart after 10 s)`,
            json(evidence.history));
    }

    // G48 — each band, from first principles: length, extension, tension, force; their resultant, energy and the release.
    {
        let samples = 0;
        let worst = 0;
        const bad = [];
        const close = (a, b, label, at) => { const error = Math.abs(a - b) / Math.max(1, Math.abs(b)); worst = Math.max(worst, error); if (!(error < 1e-9)) bad.push({ label, at, a, b }); };
        for (let x = -260; x <= 260; x += 9.5) {
            for (let y = -260; y <= 260; y += 9.5) {
                const solution = solveSling(SLING_BODY, { x, y });
                const pouch = solution.pouch;
                // Independent recomputation from the frame's geometry and the authored properties.
                const forks = [{ x: 0, y: -(SLING_BODY.components.renderable.height / 2 - 1) }, { x: 0, y: SLING_BODY.components.renderable.height / 2 - 1 }];
                const rest = SLING_BODY.components.renderable.height / 2 - 1;
                let rx = 0;
                let ry = 0;
                let energy = 0;
                forks.forEach((fork, i) => {
                    const dx = fork.x - pouch.x;
                    const dy = fork.y - pouch.y;
                    const length = Math.sqrt(dx * dx + dy * dy);
                    const extension = Math.max(0, length - rest);
                    const tension = props.bandStiffness * extension;
                    const band = solution.bands[i];
                    close(band.length, length, 'length', { x, y });
                    close(band.extension, extension, 'extension', { x, y });
                    close(band.tension, tension, 'tension', { x, y });
                    close(band.force.x, (dx / length) * tension, 'force.x', { x, y });
                    close(band.force.y, (dy / length) * tension, 'force.y', { x, y });
                    rx += (dx / length) * tension;
                    ry += (dy / length) * tension;
                    energy += 0.5 * props.bandStiffness * extension * extension;
                });
                const strength = Math.sqrt(rx * rx + ry * ry);
                const speed = Math.sqrt((2 * energy) / props.stoneMass);
                const distance = speed * props.flightSeconds;
                close(solution.resultant.x, rx, 'resultant.x', { x, y });
                close(solution.resultant.y, ry, 'resultant.y', { x, y });
                close(solution.energy, energy, 'energy', { x, y });
                close(solution.speed, speed, 'speed', { x, y });
                close(solution.distance, distance, 'distance', { x, y });
                if (strength > 0) {
                    close(solution.landing.x, SLING.x + (rx / strength) * distance, 'landing.x', { x, y });
                    close(solution.landing.y, SLING.y + (ry / strength) * distance, 'landing.y', { x, y });
                }
                if (solution.releasable !== (strength > 0 && distance >= FRAME.halfLength + props.stoneRadius)) bad.push({ label: 'releasable', at: { x, y } });
                // Left and right swap places when the pouch is mirrored across the line between the forks.
                const mirrored = solveSling(SLING_BODY, { x, y: -y });
                if (mirrored.bands[0].extension !== solution.bands[1].extension || mirrored.bands[1].extension !== solution.bands[0].extension) bad.push({ label: 'mirror', at: { x, y } });
                samples++;
            }
        }
        evidence.bandOracle = { samples, worstRelativeError: worst };
        check(samples > 3000 && bad.length === 0,
            `G48 at ${samples} held positions across and beyond the whole stretch lens, every band's length, extension past rest, tension (stiffness × extension) and force (tension along the band towards its fork), their resultant, the stored energy (½·k·e² per band), the speed (√(2E/m)), the distance (speed × 0.8 s), the landing (along the resultant) and whether it releases match an independent first-principles recomputation (worst relative error ${worst.toExponential(1)}); mirrored across the forks' line, the two bands exactly swap`,
            json(bad.slice(0, 4)));
    }

    // G49 — symmetric pulls pull straight; angled pulls pull the way the bands lean.
    {
        const symmetric = [];
        for (let r = 1; r <= 199; r += 2) {
            const solution = solveSling(SLING_BODY, { x: -r, y: 0 });
            symmetric.push(solution.bands[0].extension === solution.bands[1].extension && solution.resultant.y === 0 && solution.direction.x === 1);
        }
        const mirror = [];
        for (const [x, y] of [[-60, 25], [-140, 90], [-30, 120], [40, -150], [-175, -10]]) {
            const up = solveSling(SLING_BODY, { x, y });
            const down = solveSling(SLING_BODY, { x, y: -y });
            mirror.push(up.resultant.x === down.resultant.x && up.resultant.y === -down.resultant.y && up.distance === down.distance);
        }
        // Sweep the hand once around the sling at three distances: the throw turns with it, never backwards.
        const sweep = {};
        for (const r of [30, 100, 170]) {
            let previous = null;
            let turning = true;
            let lean = 0;
            for (let k = 0; k <= 720; k++) {
                const a = (k / 720) * 2 * Math.PI;
                const held = { x: -Math.cos(a) * r, y: -Math.sin(a) * r };
                const solution = solveSling(SLING_BODY, held);
                const thrown = deg(solution.direction);
                const opposite = deg({ x: -held.x, y: -held.y });
                lean = Math.max(lean, Math.abs((((thrown - opposite) % 360) + 540) % 360 - 180));
                if (previous !== null) {
                    const step = (((thrown - previous) % 360) + 540) % 360 - 180;
                    if (!(step > 0)) turning = false;
                }
                previous = thrown;
            }
            sweep[r] = { turning, leanDegrees: +lean.toFixed(2) };
        }
        evidence.directions = sweep;
        check(symmetric.every(Boolean) && mirror.every(Boolean) && Object.values(sweep).every((row) => row.turning) && sweep[100].leanDegrees < sweep[30].leanDegrees && sweep[170].leanDegrees < sweep[100].leanDegrees,
            `G49 pulled straight back (1–199 px), both bands stretch exactly equally and the resultant points exactly through the sling; mirrored pulls give mirrored resultants and equal throws; swept once around the sling, the throw turns steadily with the hand (never backwards) and leans from straight-opposite only by the bands' own geometry — at most ${sweep[30].leanDegrees}° near the frame (30 px), ${sweep[100].leanDegrees}° at 100 px, ${sweep[170].leanDegrees}° at 170 px`,
            json(sweep));
    }

    // G50 — rest throws nothing; stretching builds the throw continuously, with no steps or jumps.
    {
        const rest = solveSling(SLING_BODY, { x: 0, y: 0 });
        const NEAR = 2;                         // a tenth of the player's drawn width
        const nearRest = Math.max(...Array.from({ length: 72 }, (_, i) => solveSling(SLING_BODY, { x: NEAR * Math.cos(i * 0.0873), y: NEAR * Math.sin(i * 0.0873) }).distance));
        const rays = [];
        for (let k = 0; k < 24; k++) {
            const a = (k / 24) * 2 * Math.PI;
            let previous = null;
            let monotonic = true;
            let bounded = true;
            let flips = 0;
            for (let r = 0; ; r += 0.1) {
                const solution = solveSling(SLING_BODY, { x: -Math.cos(a) * r, y: -Math.sin(a) * r });
                if (solution.bands.some((band) => band.extension > LIMIT.extension)) break;      // as far as the bands can hold it
                if (previous) {
                    if (solution.distance < previous.distance - 1e-9) monotonic = false;
                    if (Math.abs(solution.distance - previous.distance) > GAIN_BOUND * 0.1 + 1e-9) bounded = false;
                    if (solution.releasable !== previous.releasable) flips++;
                }
                previous = solution;
            }
            rays.push({ monotonic, bounded, flips });
        }
        evidence.continuity = { nearRestMaxThrow: +nearRest.toFixed(2), gainBound: +GAIN_BOUND.toFixed(4) };
        const straightNearRest = solveSling(SLING_BODY, { x: -NEAR, y: 0 }).distance;
        evidence.continuity.straightNearRest = +straightNearRest.toFixed(2);
        check(rest.pullStrength === 0 && rest.energy === 0 && rest.distance === 0 && !rest.releasable && nearRest < FRAME.halfLength + props.stoneRadius && straightNearRest < nearRest
            && rays.every((ray) => ray.monotonic && ray.bounded && ray.flips === 1),
            `G50 at rest the bands pull nothing and store nothing (no release); ${NEAR} px from rest the sling never releases — it would throw ${straightNearRest.toFixed(1)} px drawn straight back (both bands barely stretched) and at most ${nearRest.toFixed(1)} px drawn along the frame towards one fork (that band stretches at once); along 24 directions, drawing back from rest to the bands' limit in 0.1 px steps only ever increases the throw, never by more than ${GAIN_BOUND.toFixed(2)} px per px of hand (the bands' own bound — no steps or jumps), and the release becomes possible exactly once and stays possible`,
            json(rays.filter((ray) => !(ray.monotonic && ray.bounded && ray.flips === 1)).slice(0, 3)));
    }

    // G51 — the camera changes where the hand is drawn, never what a World-space hand requests.
    {
        const rt = gestureSession({ renderFrames: true });
        rt.play.loop.render();
        rt.pointer.down(SLING);
        const hand = { x: SLING.x - 120, y: SLING.y + 40 };
        rt.pointer.move(hand);
        const before = { camera: { x: rt.play.camera.x, y: rt.play.camera.y }, request: rt.hold.pointerRequest(), pointer: rt.hold.pointerOnCanvas() };
        rt.move(330, 420);                               // the player walks: the camera follows
        for (let i = 0; i < 30; i++) rt.step();
        rt.pointer.move(hand);                           // the same hand position in the World, under the new camera
        const after = { camera: { x: rt.play.camera.x, y: rt.play.camera.y }, request: rt.hold.pointerRequest(), pointer: rt.hold.pointerOnCanvas() };
        rt.pointer.cancel();
        rt.dispose();
        const moved = Math.hypot(after.camera.x - before.camera.x, after.camera.y - before.camera.y);
        const held = !!(before.request && after.request && before.pointer && after.pointer);
        const onScreen = held ? Math.hypot(after.pointer.x - before.pointer.x, after.pointer.y - before.pointer.y) : NaN;
        const drift = held ? Math.hypot(after.request.x - before.request.x, after.request.y - before.request.y) : NaN;
        check(held && moved > 20 && onScreen > 20 && drift < 1e-9 && resolveSling.length === 3 && advanceHold.length === 6,
            `G51 the same World-space pointer seen through two cameras ${moved.toFixed(1)} px apart (${onScreen.toFixed(1)} px apart on screen) makes the same request (within ${drift.toExponential(0)}); the sling and the held pull take only the sling, the pouch, the request, where the body stands, time and the properties — no camera, no screen`,
            json({ before: before.camera, after: after.camera }));
    }

    // G52 — deterministic replay: a complete round played by holds replays identically.
    {
        const trace = (rt) => json({ trace: rt.trace, events: rt.events, observations: rt.resolvedObservations().map(stripTimestamp), stones: rt.stonePath, world: serializeWorld(rt.world) });
        const a = solveHeld(gestureSession());
        const b = solveHeld(gestureSession());
        const same = trace(a) === trace(b);
        const facts = { same, bannerA: a.state('banner-1'), bannerB: b.state('banner-1') };
        a.dispose();
        b.dispose();
        check(same && facts.bannerA === 'FALLEN',
            'G52 a complete round played by holds alone (five held shots, every bell rung) replays with an identical resolution trace, events, Observations, stone paths and World bytes',
            json(facts));
    }

    // G53 — the relationship, inspectable: why this hand makes this landing; and how sensitive it is.
    {
        const r1 = (n) => +n.toFixed(1);
        const describe = (label, held) => {
            const s = solveSling(SLING_BODY, held);
            return { label, hand: `${r1(Math.hypot(held.x, held.y))} px at ${r1(deg({ x: -held.x, y: -held.y }))}°`, extension: s.bands.map((b) => r1(b.extension)).join(' / '),
                tension: s.bands.map((b) => r1(b.tension)).join(' / '), resultant: `${r1(s.pullStrength)} at ${r1(deg(s.direction))}°`, energy: Math.round(s.energy), speed: r1(s.speed),
                landing: `${r1(s.distance)} px → (${r1(s.landing.x)}, ${r1(s.landing.y)})`, releases: s.releasable };
        };
        const table = [
            describe('near rest', { x: -3, y: 0 }), describe('weak', { x: -12, y: 0 }), describe('weak, angled', { x: -10, y: -7 }),
            describe('medium', { x: -22, y: 0 }), describe('medium, angled', { x: -18, y: 12 }), describe('strong', { x: -33, y: 0 }),
            describe('strong, angled', { x: -26, y: -18 }), describe('full draw', { x: -LIMIT.draw, y: 0 }),
        ];
        // How far the bands let the pouch be drawn along a direction (as far as either band can stretch).
        const lensAlong = (a) => {
            let lo = 0;
            let hi = LIMIT.length + 14;
            for (let i = 0; i < 60; i++) {
                const mid = (lo + hi) / 2;
                if (solveSling(SLING_BODY, { x: -Math.cos(a) * mid, y: -Math.sin(a) * mid }).bands.some((band) => band.extension > LIMIT.extension)) hi = mid; else lo = mid;
            }
            return lo;
        };
        // Sensitivity: how far the landing moves for 1 px of hand, along the pull and across it.
        const gain = (a, r) => {
            const at = (dr, dl) => solveSling(SLING_BODY, { x: -Math.cos(a) * (r + dr) - Math.sin(a) * dl, y: -Math.sin(a) * (r + dr) + Math.cos(a) * dl }).landing;
            const base = at(0, 0);
            const along = at(-0.25, 0);
            const across = at(0, 0.25);
            return { along: Math.hypot(along.x - base.x, along.y - base.y) / 0.25, across: Math.hypot(across.x - base.x, across.y - base.y) / 0.25 };
        };
        const sensitivity = [];
        for (const a of [0, 30, 60, 85]) {
            const extent = lensAlong((a * Math.PI) / 180);
            for (const share of [0.1, 0.25, 0.5, 0.75, 0.97]) {
                const r = share * extent;
                const g = gain((a * Math.PI) / 180, r);
                sensitivity.push({ angle: a, draw: `${Math.round(share * 100)}% of ${r1(extent)} px`, hand: r1(r), perPxOfHand: `${g.along.toFixed(2)} along / ${g.across.toFixed(2)} across`,
                    throw: r1(solveSling(SLING_BODY, { x: -Math.cos((a * Math.PI) / 180) * r, y: -Math.sin((a * Math.PI) / 180) * r }).distance), share, along: g.along });
            }
        }
        evidence.relationshipTable = table;
        evidence.sensitivity = sensitivity.map(({ along, share, ...row }) => row);
        const straight = sensitivity.filter((row) => row.angle === 0);
        const axisLight = sensitivity.find((row) => row.angle === 85 && row.share === 0.1);
        check(table.length === 8 && !table[0].releases && table.slice(1).every((row) => row.releases)
            && straight.every((row, i) => i === 0 || row.along > straight[i - 1].along)
            && straight.at(-1).along > 0.9 * GAIN_BOUND && sensitivity.every((row) => row.along <= GAIN_BOUND + 1e-6),
            `G53 the relationship is inspectable for any hold — hand, each band's extension and tension, the resultant, the stored energy, the speed and the landing (table in evidence) — and its sensitivity emerges from it: drawn straight back the landing moves ${straight.map((row) => row.along.toFixed(2)).join(', ')} px per px of hand at 10%, 25%, 50%, 75% and 97% of the bands' limit, and ${axisLight.along.toFixed(2)} a tenth of the way along the frame (one band at once); never above the bands' bound of ${GAIN_BOUND.toFixed(2)}`,
            json({ table: table.slice(0, 3), straight: straight.map((row) => row.perPxOfHand) }));
    }

    // ---- the held pull resists: light near rest, heavier as it draws; the hand belongs to the body ----
    const hold = (state, request, dt, body = GRAB_BODY) => advanceHold(SLING_BODY, state, request, body, dt, PROPS);
    const drawnOf = (state) => Math.hypot(state.pouch.x, state.pouch.y);
    const strainOf = (state, body = GRAB_BODY) => holdStrain(SLING_BODY, state, body, PROPS);
    const settledAt = (request, body = GRAB_BODY) => ({ ...settleHold(SLING_BODY, request, body, PROPS), carry: 0 });
    // A hold taken where the player takes hold, then walked back (130 px/s) to `stance` with the pointer at
    // `request` all the while, then held still until it settles: how the little player makes a long draw.
    // null if the grip was lost on the way.
    function walkedBack(stance, request) {
        let state = restingHold();
        let body = { ...GRAB_BODY };
        for (let frame = 0; frame < 600; frame++) {
            const gap = Math.hypot(stance.x - body.x, stance.y - body.y);
            const stride = Math.min(gap, 130 / 60);
            if (gap > 0) body = { x: body.x + ((stance.x - body.x) / gap) * stride, y: body.y + ((stance.y - body.y) / gap) * stride };
            state = hold(state, request, 1 / 60, body);
            if (state.status === 'BROKEN') return null;
            if (gap === 0) break;
        }
        for (let frame = 0; frame < 240; frame++) state = hold(state, request, 1 / 60, body);
        return state.status === 'BROKEN' ? null : { state: { ...state, carry: 0 }, body };
    }

    // G54 — the held pull is reproducible from its starting state, the requests, where the body stood and the elapsed time.
    {
        const requests = Array.from({ length: 180 }, (_, i) => ({ x: -Math.min(260, 2.5 * i), y: 30 * Math.sin(i / 20) }));
        const replay = (dts) => { let state = restingHold(); return requests.map((request, i) => { state = hold(state, request, dts(i)); return json(state); }).join('|'); };
        const a = replay(() => 1 / 60);
        const b = replay(() => 1 / 60);
        // The same requests with the time cut differently: whole steps are the same steps.
        let split = restingHold();
        let whole = restingHold();
        for (let i = 0; i < 60; i++) {
            whole = hold(whole, requests[i * 3], 0.05);
            for (let k = 0; k < 3; k++) split = hold(split, requests[i * 3], 1 / 60);
        }
        check(a === b && json(split) === json(whole) && json(restingHold()) === json({ hand: { x: 0, y: 0 }, pouch: { x: 0, y: 0 }, carry: 0 }),
            'G54 the held pull is a pure process: the same pointer requests, with the body in the same place, over the same frame times resolve a byte-identical hand and pouch history; the same time cut into 1/60 s or 1/20 s frames resolves byte-identically (whole fixed steps of 1/240 s); a hold always starts with the hand on the pouch at rest',
            json({ split, whole }));
    }

    // G55 — pulled hard and held, each moment of pulling yields less than the one before: no stages, just growing strain.
    {
        // Standing right up at the sling (the drawn body just clear of its frame), where the arm gives out
        // before the bands do: the whole draw stays inside what is possible (the bands' limit is G70's).
        const CLOSE = { x: -(SLING_BODY.components.renderable.width / 2 + bodyOf(PLAYER).radius), y: 0 };
        let state = restingHold();
        const far = { x: -600, y: 0 };
        const rows = [];
        // Step by step (1/240 s): the hand covers most of the little player's reach within a couple of frames.
        for (let frame = 1; frame <= 960; frame++) {
            const before = drawnOf(state);
            state = hold(state, far, 1 / 240, CLOSE);
            rows.push({ frame, reach: drawnOf(state), yield: drawnOf(state) - before, strain: strainOf(state, CLOSE), status: state.status, reason: state.reason });
        }
        const moving = rows.filter((row) => row.yield > 1e-6);
        const decreasing = moving.every((row, i) => row.frame === i + 1 && (i === 0 || row.yield < moving[i - 1].yield))
            && rows.slice(moving.length).every((row) => Math.abs(row.yield) <= 1e-6);
        // No stages: from one frame to the next the yield shrinks by a share that itself changes only gradually.
        const shares = moving.slice(1).map((row, i) => row.yield / moving[i].yield);
        const smooth = shares.every((share, i) => i === 0 || Math.abs(share - shares[i - 1]) < 0.25);
        const light = rows[0];
        const heavy = rows.find((row) => row.strain > 0.8) ?? { yield: Infinity, strain: NaN };
        evidence.yieldUnderLoad = { lightYieldPerFrame: +light.yield.toFixed(2), lightStrain: +light.strain.toFixed(2), heavyYieldPerFrame: +heavy.yield.toFixed(2), heavyStrain: +heavy.strain.toFixed(2),
            settledStrain: +rows.at(-1).strain.toFixed(3), shares: shares.slice(0, 12).map((share) => +share.toFixed(3)) };
        check(decreasing && smooth && heavy.yield < 0.1 * light.yield && rows.at(-1).strain > 0.85 && rows.at(-1).strain < 1 && !/fully stretched/.test(rows.at(-1).reason ?? '') && rows.at(-1).reach < LIMIT.draw,
            `G55 standing right up at the sling (${-CLOSE.x} px behind it) with the pointer far out and held, the pouch yields less every step (1/240 s) than the step before — ${light.yield.toFixed(1)} px in the first step at ${Math.round(light.strain * 100)}% strain, ${heavy.yield.toFixed(2)} px at ${Math.round(heavy.strain * 100)}% — smoothly (each frame's share of the last changes only gradually: no stages), until it rests where the bands pull as hard as the arm can there (${Math.round(rows.at(-1).strain * 100)}% of it), ${rows.at(-1).reach.toFixed(1)} px back — short of the bands' limit (${LIMIT.draw.toFixed(1)} px)`,
            json(evidence.yieldUnderLoad));
    }

    // G56 — relaxing with the bands is easy; pulling against them is hard.
    {
        const request = aimFor({ x: 30, y: 0 });
        const settled = settledAt(request);
        const outward = hold(settled, { x: request.x - 120, y: request.y }, 1 / 60);
        const inward = hold(settled, { x: request.x + 120, y: request.y }, 1 / 60);
        const out = drawnOf(outward) - drawnOf(settled);
        const back = drawnOf(settled) - drawnOf(inward);
        evidence.relaxing = { pointer: +(-request.x).toFixed(1), strain: +strainOf(settled).toFixed(2), outwardPerFrame: +out.toFixed(3), inwardPerFrame: +back.toFixed(3) };
        check(Math.abs(drawnOf(settled) - 30) < 1e-6 && out > 0 && back > 3 * out,
            `G56 from a hold settled with the pouch 30 px back, taken up close (the pointer ${(-request.x).toFixed(0)} px back, ${Math.round(strainOf(settled) * 100)}% strain), the pointer moving 120 px further out draws the pouch ${out.toFixed(2)} px in a frame, but moving 120 px back in lets it come ${back.toFixed(2)} px — the bands help the pouch home and resist it going out`,
            json(evidence.relaxing));
    }

    // G57 — a fast yank and an immediate release is a weak shot; a sustained pull to the same pointer is a strong one.
    {
        const end = { x: -160, y: 0 };
        const traceOf = (requests, seconds) => {
            let state = restingHold();
            const rows = [];
            for (let frame = 1; frame <= seconds * 60; frame++) {
                const request = requests(frame / 60);
                state = hold(state, request, 1 / 60);
                {
                    const s = solveSling(SLING_BODY, state.pouch);
                    rows.push({ t: frame / 60, pointer: -request.x, hand: -state.hand.x, pouch: -state.pouch.x, extensions: s.bands.map((band) => band.extension), resultant: s.pullStrength,
                        strain: strainOf(state), landing: s.distance, releasable: s.releasable });
                }
            }
            return { rows, state };
        };
        const yank = traceOf(() => end, 1 / 60);                                     // pointer there at once, let go the next frame
        const slow = traceOf((t) => ({ x: Math.max(end.x, -150 * t), y: 0 }), 2.5);  // drawn at 150 px/s, then held
        const settled = solveSling(SLING_BODY, settledAt(end).pouch);
        const stopped = slow.rows.filter((row) => row.t > -end.x / 150 + 1e-9);
        const keepsResolving = stopped.slice(0, 3).every((row, i) => i === 0 || row.pouch > stopped[i - 1].pouch);
        const show = (row) => ({ t: +row.t.toFixed(2), pointer: +row.pointer.toFixed(1), hand: +row.hand.toFixed(1), pouch: +row.pouch.toFixed(1), extensions: row.extensions.map((e) => +e.toFixed(1)).join('/'),
            resultant: Math.round(row.resultant), strain: +row.strain.toFixed(2), landing: +row.landing.toFixed(1), releasable: row.releasable });
        evidence.yankVersusSustained = { yank: yank.rows.map(show), slow: slow.rows.filter((row, i) => i % 6 === 5).map(show), afterStopping: stopped.slice(0, 4).map(show) };
        const yankShot = yank.rows.at(-1);
        const slowShot = slow.rows.at(-1);
        check(yankShot.landing < 0.9 * slowShot.landing && keepsResolving && Math.abs(slowShot.landing - settled.distance) < 0.01,
            `G57 with the pointer at the same point ${-end.x} px back: yanked there and let go the next frame (1/60 s), the hand has only got the pouch to ${yankShot.pouch.toFixed(1)} px and the shot is ${yankShot.landing.toFixed(1)} px; drawn there at 150 px/s and held, the pouch keeps resolving for frames after the pointer stops and the shot is ${slowShot.landing.toFixed(1)} px, the settled hold (traces in evidence)`,
            json({ yank: show(yankShot), slow: show(slowShot) }));
    }

    // G58 — the guide and the release are the pouch where it has got to, never the pointer or the hand; the pointer is never touched.
    {
        const rt = gestureSession();
        let locks = 0;
        const requestPointerLock = Element.prototype.requestPointerLock;
        Element.prototype.requestPointerLock = function lock(...args) { locks++; return requestPointerLock?.apply(this, args); };
        try {
            rt.pointer.down(SLING);
            const pointer = { x: SLING.x - 240, y: SLING.y - 30 };
            rt.pointer.move(pointer);
            rt.tick(20);                                     // a third of a second: the pouch is well behind the pointer
            rt.think.draw();
            const f = rt.think.frame;
            const resolved = rt.hold.resolvedPouch();
            const reached = rt.hold.reachableHand();
            const request = rt.hold.pointerRequest();
            const atPointer = solveSling(SLING_BODY, request);
            const facts = {
                gap: f.gap,
                guideIsPouch: near(f.solution.pouch, resolved, 0) && json(f.landing.world) === json(solveSling(SLING_BODY, resolved).landing),
                notPointer: Math.hypot(f.landing.world.x - atPointer.landing.x, f.landing.world.y - atPointer.landing.y),
                pointerUntouched: near(request, { x: pointer.x - SLING.x, y: pointer.y - SLING.y }, 1e-9),
            };
            rt.pointer.up(pointer);
            rt.step();
            const intent = rt.intents.at(-1);
            const stone = rt.world.getEntity('stone-1');
            facts.committed = json(intent?.pouch) === json(resolved) && !near(intent?.pouch, reached, 1e-6) && !near(intent?.pouch, request, 1e-6);
            facts.target = !!stone && json(stone.components.movement.target) === json(f.landing.world);
            facts.locks = locks;
            rt.dispose();
            check(facts.gap > 20 && facts.guideIsPouch && facts.notPointer > 50 && facts.pointerUntouched && facts.committed && facts.target && facts.locks === 0,
                `G58 a third of a second into a hard pull, the pointer is ${facts.gap.toFixed(0)} px ahead of the pouch; THINK draws the sling at the pouch (its landing would be ${facts.notPointer.toFixed(0)} px away at the pointer); the pointer's request is the pointer exactly; letting go commits the resolved pouch in the Intent — not the hand, not the pointer — and the stone lands where THINK pointed; the pointer is never locked or moved`,
                json(facts));
        } finally {
            Element.prototype.requestPointerLock = requestPointerLock;
        }
    }

    // G59 — STOP clears the held pull; PLAY again and a new hold start at rest.
    {
        const rt = gestureSession();
        rt.pointer.down(SLING);
        rt.pointer.move({ x: SLING.x - 400, y: SLING.y });
        rt.tick(120);
        const loaded = strainOf({ hand: rt.hold.reachableHand(), pouch: rt.hold.resolvedPouch() }, rt.hold.body());
        rt.play.stop();
        const stopped = { request: rt.hold.pointerRequest(), hand: rt.hold.reachableHand(), pouch: rt.hold.resolvedPouch(), body: rt.hold.body(), holding: rt.hold.holding };
        rt.pointer.upWhereItWas();
        rt.play.start();
        rt.play.loop.stop();
        registerGoblinBellHeldRelease(rt.play.engine.interactionSystem, rt.play.engine.intentSystem);
        Object.assign(rt.play.player.position, GRAB_STANCE);     // validation-local: the new run's player stands within reach
        rt.pointer.down(SLING);
        const fresh = { pouch: rt.hold.resolvedPouch(), hand: rt.hold.reachableHand(), request: rt.hold.pointerRequest() };
        rt.tick(1);
        fresh.afterOneFrame = { pouch: rt.hold.resolvedPouch(), hand: rt.hold.reachableHand() };
        rt.pointer.cancel();
        rt.dispose();
        const zero = json({ x: 0, y: 0 });
        check(loaded > 0.75 && stopped.request === null && stopped.hand === null && stopped.pouch === null && stopped.body === null && !stopped.holding
            && json(fresh.pouch) === zero && json(fresh.hand) === zero && near(fresh.request, { x: 0, y: 0 }, 1e-9)
            && json(fresh.afterOneFrame.pouch) === zero && json(fresh.afterOneFrame.hand) === zero,
            `G59 STOP in the middle of a heavy hold (${Math.round(loaded * 100)}% strain) clears the held pull entirely — no request, hand or pouch remain; in the next PLAY a new hold starts with the hand on the pouch at rest, and both stay there while the pointer is at rest — nothing carries over`,
            json({ loaded, stopped, fresh }));
    }

    // ---- reach: the hand belongs to the player's body, in the World ----------------
    const armOf = (row) => Math.hypot(row.hand.x - row.body.x, row.hand.y - row.body.y);
    const REACH_PATH = [{ x: -60, y: 0 }, { x: -150, y: 20 }, { x: -300, y: -40 }, { x: -2400, y: 0 }, { x: -400, y: 300 }, { x: 300, y: -1800 }, { x: -120, y: 10 }];
    function holdAlong(rt, path, frames = 20, each = null) {
        rt.pointer.down(SLING);
        const rows = [];
        path.forEach((point, i) => {
            for (let k = 0; k < frames; k++) { each?.(i * frames + k); rt.pointer.move(pointAt(point)); rt.tick(); }
            rows.push({ request: rt.hold.pointerRequest(), hand: rt.hold.reachableHand(), pouch: rt.hold.resolvedPouch(), body: rt.hold.body() });
        });
        rt.pointer.cancel();
        return rows;
    }

    // G60 — the range shown twice as large resolves the same hold: reach is in the World, not on the screen.
    {
        const runAt = (shownAt) => {
            const rt = gestureSession({ shownAt });
            const width = rt.canvas.getBoundingClientRect().width;
            const rows = holdAlong(rt, REACH_PATH);
            rt.dispose();
            return { width, rows };
        };
        const small = runAt(1);
        const large = runAt(2);
        const farthest = Math.max(...small.rows.map((row) => Math.hypot(row.request.x - row.body.x, row.request.y - row.body.y)));
        const longestArm = Math.max(...small.rows.map(armOf));
        evidence.viewport = { shownWidths: [small.width, large.width], farthestPointer: Math.round(farthest), longestArm: +longestArm.toFixed(1) };
        check(large.width === 2 * small.width && json(large.rows) === json(small.rows) && farthest > 2000 && longestArm <= REACH + 1e-9,
            `G60 the same World pointer requests — near, far (${Math.round(farthest)} px from the player) and back — with the range shown at ${small.width} and at ${large.width} px wide resolve byte-identical requests, hands and pouches: a larger window grants no reach; the hand never gets further than ${longestArm.toFixed(0)} px from the body (the arm reaches ${REACH})`,
            json(evidence.viewport));
    }

    // G61 — the camera alone changes nothing: moved under the same World requests, the hand and the pouch are the same.
    {
        const still = gestureSession();
        const stillRows = holdAlong(still, REACH_PATH);
        still.dispose();
        const moving = gestureSession();
        const base = { x: moving.play.camera.x, y: moving.play.camera.y };
        let travelled = 0;
        const movingRows = holdAlong(moving, REACH_PATH, 20, (n) => {
            // Validation-local: only the camera moves, up to 180 px each way.
            const x = base.x + 180 * Math.sin(n / 7);
            const y = base.y + 120 * Math.cos(n / 5);
            travelled = Math.max(travelled, Math.hypot(x - base.x, y - base.y));
            moving.play.camera.x = x;
            moving.play.camera.y = y;
        });
        moving.dispose();
        const apart = Math.max(...movingRows.flatMap((row, i) => ['request', 'hand', 'pouch', 'body'].map((key) => Math.hypot(row[key].x - stillRows[i][key].x, row[key].y - stillRows[i][key].y))));
        evidence.cameraAlone = { cameraMovedUpTo: +travelled.toFixed(1), largestDifference: apart };
        check(travelled > 150 && movingRows.length === stillRows.length && apart < 1e-6,
            `G61 with the camera swung up to ${travelled.toFixed(0)} px about every frame and nothing else changed, the same World pointer requests resolve the same requests, hands and pouches as under a still camera (within ${apart.toExponential(0)} px — the camera's own rounding, carried through the bands'-limit solve's search): the camera creates and destroys no reach`,
            json(evidence.cameraAlone));
    }

    // G62 — the hand belongs to the body: standing still is full power; walking while holding adds nothing; the hold never moves the player.
    {
        const rt = gestureSession();
        const control = session({ kind: 'play', standAt: GRAB_STANCE });
        rt.pointer.down(SLING);
        rt.pointer.move(pointAt({ x: -600, y: 0 }));        // far back, beyond the arm's reach
        const rows = [];
        const sample = (phase) => {
            if (!rt.hold.holding) { rows.push({ phase, lost: true, body: rt.player.position.x - SLING.x, arm: Infinity, pouch: 0, energy: 0, status: null, reason: null }); return; }
            const hand = rt.hold.reachableHand();
            const body = rt.hold.body();
            rows.push({ phase, body: rt.player.position.x - SLING.x, arm: Math.hypot(hand.x - body.x, hand.y - body.y), pouch: drawnOf({ pouch: rt.hold.resolvedPouch() }),
                energy: solveSling(SLING_BODY, rt.hold.resolvedPouch()).energy, status: rt.hold.status, reason: rt.hold.reason });
        };
        const both = (n) => { for (let i = 0; i < n; i++) { rt.step(); control.step(); rt.tick(); if (i % 5 === 4) sample(phase); } };
        let phase = 'standing';
        const standing = { ...rt.player.position };
        both(120);
        const stood = { moved: Math.hypot(rt.player.position.x - standing.x, rt.player.position.y - standing.y), intent: rt.engine.intentSystem.getIntent('player'), intents: rt.intents.length };
        // Walking back while holding (still within the arm's reach of the hand) adds nothing; walking right in eases it.
        phase = 'away';
        for (const r of [rt, control]) r.move(SLING.x - 80, SLING.y);
        both(120);
        phase = 'towards';
        for (const r of [rt, control]) r.move(SLING.x - 12, SLING.y);
        both(150);
        const samePath = json(rt.player.position) === json(control.player.position);
        const holding = rt.hold.holding;
        rt.pointer.cancel();
        rt.dispose();
        control.stop();
        const towards = rows.filter((row) => row.phase === 'towards');
        const away = rows.filter((row) => row.phase === 'away');
        const stoodRows = rows.filter((row) => row.phase === 'standing');
        const followsBody = (list, sign) => list.every((row, i) => i === 0 || sign * (row.pouch - list[i - 1].pouch) >= -1e-6);
        evidence.walkingWhileHeld = rows.filter((row, i) => i % 4 === 0).map((row) => ({ phase: row.phase, bodyFromSling: +row.body.toFixed(1), handFromBody: +row.arm.toFixed(1), pouch: +row.pouch.toFixed(1), reason: row.reason }));
        const settledStanding = stoodRows.at(-1).pouch;
        const limitEnergy = solveSling(SLING_BODY, { x: -LIMIT.draw, y: 0 }).energy;
        const atLimit = (row) => /fully stretched/.test(row.reason ?? '') && Math.abs(row.energy - limitEnergy) < 1e-6 * limitEnergy;
        check(stood.moved === 0 && stood.intent === null && stood.intents === 0 && holding && samePath && rows.every((row) => row.arm <= REACH)
            && atLimit(stoodRows.at(-1)) && Math.abs(settledStanding - LIMIT.draw) < 1e-6 && away.length > 10 && away.every(atLimit) && Math.min(...away.map((row) => row.body)) < -75
            && followsBody(towards, -1) && towards.at(-1).pouch < LIMIT.draw - 5,
            `G62 held far beyond reach for 2 s where they took hold (${-GRAB_BODY.x} px behind the sling), the player is not moved and no Intent is set — and the bands are already fully stretched (the pouch ${settledStanding.toFixed(1)} px back, all the bands can hold): standing still is full power; walking back while holding (their own move Intents, the same path as with no hold) to ${-Math.min(...away.map((row) => row.body)).toFixed(0)} px behind the sling adds nothing (${away.length} samples, every one at exactly the bands' full stored energy); walking right in eases it (${towards[0].pouch.toFixed(1)} → ${towards.at(-1).pouch.toFixed(1)} px), steadily; the hand always within the arm's reach of the body; the hold holds throughout`,
            json(evidence.walkingWhileHeld.slice(0, 14)));
    }

    // G63 — the same extra pull yields less the more the sling is drawn — continuously — where the player takes hold.
    {
        const ladder = [];
        for (let distance = 0; distance <= 300; distance += 10) {
            const from = settledAt({ x: -distance, y: 0 });
            let state = from;
            for (let frame = 0; frame < 15; frame++) state = hold(state, { x: -distance - 20, y: 0 }, 1 / 60);    // 20 px further out, held for 0.25 s
            const before = solveSling(SLING_BODY, from.pouch);
            const after = solveSling(SLING_BODY, state.pouch);
            ladder.push({ pointer: distance, strain: strainOf(from), throws: before.distance, pouchYield: drawnOf(state) - drawnOf(from), landingYield: after.distance - before.distance,
                atLimit: /fully stretched/.test(from.reason ?? ''), reachesLimit: /fully stretched/.test(state.reason ?? '') });
        }
        // Inside what is possible: until the extra pull would stretch the bands to their limit (G70's one boundary).
        const inside = ladder.filter((row) => !row.atLimit && !row.reachesLimit);
        const limited = ladder.filter((row) => row.atLimit);
        const decreasing = inside.every((row, i) => i === 0 || row.pouchYield < inside[i - 1].pouchYield);
        // No step anywhere inside: each 10 px further on, the same extra pull still yields well over half of what it did.
        const steady = inside.every((row, i) => i === 0 || row.pouchYield > 0.6 * inside[i - 1].pouchYield);
        const landingFalls = inside.filter((row) => row.pointer >= 50).every((row, i, rows) => i === 0 || row.landingYield < rows[i - 1].landingYield);
        const [light, end] = [inside[0], inside.at(-1)];
        evidence.resistanceLadder = ladder.filter((row) => row.pointer % 30 === 0 || row.pointer === 40)
            .map((row) => ({ pointer: row.pointer, strain: +row.strain.toFixed(2), throws: +row.throws.toFixed(1), plus20PointerMovesPouch: +row.pouchYield.toFixed(2), andLanding: +row.landingYield.toFixed(2), fullyStretched: row.atLimit }));
        const fullThrow = solveSling(SLING_BODY, { x: -LIMIT.draw, y: 0 }).distance;
        check(inside.length > 10 && decreasing && steady && landingFalls && light.pouchYield > 0.6 * 20 && end.pouchYield < 0.1 * light.pouchYield && end.landingYield < 0.1 * light.landingYield
            && limited.length > 3 && limited.every((row) => Math.abs(row.pouchYield) < 1e-6 && Math.abs(row.throws - fullThrow) < 1e-4),
            `G63 standing where they took hold (${-GRAB_BODY.x} px behind the sling), from settled holds ${light.pointer}–${end.pointer} px of pointer back, the same 20 px of extra pointer held for 0.25 s draws the pouch less every time, continuously (each 10 px further on, at least 60% of the last): near rest ${light.pouchYield.toFixed(1)} px (the pouch follows most of it), then less and less as the little player's arm runs out of reach (${end.pouchYield.toFixed(2)} px at ${end.pointer} px of pointer — mostly strain); the landing moves ${light.landingYield.toFixed(1)} → ${end.landingYield.toFixed(2)} px for it; from ${limited[0]?.pointer} px of pointer the bands are fully stretched, standing still: further pull adds nothing and the throw is the sling's full ${fullThrow.toFixed(0)} px`,
            json(evidence.resistanceLadder));
    }

    // G64 — combined traces: light, steady medium, strong, far beyond reach, and walking while held.
    {
        const traceRun = (label, { pointer, seconds, walk = null }) => {
            const rt = gestureSession();
            rt.pointer.down(SLING);
            const rows = [];
            const frames = Math.round(seconds * 60);
            for (let frame = 1; frame <= frames; frame++) {
                const t = frame / 60;
                walk?.(rt, t, frame);
                rt.pointer.move(pointAt(pointer(t)));
                rt.step();
                rt.tick();
                if (frame % 6 === 0) {
                    rt.think.draw();
                    const f = rt.think.frame;
                    if (!f?.request || !f.hand || !f.held) { rows.push({ t: +t.toFixed(2), lost: true, player: { x: rt.player.position.x, y: rt.player.position.y }, arm: Infinity, gap: 0, grip: 0, pointerFromBody: 0, drawn: 0, strain: 0, landing: null }); break; }
                    const world = (offset) => ({ x: +(SLING.x + offset.x).toFixed(1), y: +(SLING.y + offset.y).toFixed(1) });
                    rows.push({ t: +t.toFixed(2), player: { x: +rt.player.position.x.toFixed(1), y: +rt.player.position.y.toFixed(1) }, pointer: world(f.request), hand: world(f.hand), pouch: world(f.held),
                        extension: f.solution.bands.map((band) => +band.extension.toFixed(1)).join('/'), resultant: Math.round(f.solution.pullStrength), strain: +f.strain.toFixed(2),
                        landing: f.landing ? { x: +f.landing.world.x.toFixed(1), y: +f.landing.world.y.toFixed(1) } : null,
                        gap: Math.hypot(f.request.x - f.held.x, f.request.y - f.held.y), grip: Math.hypot(f.hand.x - f.held.x, f.hand.y - f.held.y), arm: Math.hypot(f.hand.x - f.body.x, f.hand.y - f.body.y),
                        pointerFromBody: Math.hypot(f.request.x - f.body.x, f.request.y - f.body.y), drawn: Math.hypot(f.held.x, f.held.y) });
                }
            }
            const holding = rt.hold.holding;
            rt.pointer.cancel();
            rt.dispose();
            return { label, rows, holding };
        };
        const ramp = (to, speed) => (t) => ({ x: -Math.min(to, speed * t), y: 0 });
        const light = traceRun('light', { pointer: ramp(REACH / 2, 150), seconds: 1 });
        const medium = traceRun('steady medium', { pointer: ramp(70, 150), seconds: 1.6 });
        const strong = traceRun('strong', { pointer: ramp(280, 200), seconds: 2 });
        const far = traceRun('pointer far beyond reach', { pointer: () => ({ x: -900, y: -60 }), seconds: 1.5 });
        const walking = traceRun('player moving while held', { pointer: () => ({ x: -260, y: 0 }), seconds: 3,
            walk: (rt, t, frame) => { if (frame === 30) rt.move(SLING.x - 12, SLING.y + 6); if (frame === 110) rt.move(SLING.x - 70, SLING.y - 10); } });
        const runs = [light, medium, strong, far, walking];
        const strip = ({ gap, grip, arm, pointerFromBody, drawn, ...row }) => row;
        evidence.combinedTraces = Object.fromEntries(runs.map((run) => [run.label, run.rows.map(strip)]));
        const end = (run) => run.rows.at(-1);
        const playerPath = walking.rows.map((row) => row.player.x);
        const facts = {
            light: { gap: +end(light).gap.toFixed(1), grip: +end(light).grip.toFixed(2) },
            medium: { gap: +end(medium).gap.toFixed(1), strain: end(medium).strain },
            strong: { gap: +end(strong).gap.toFixed(1), strain: end(strong).strain },
            far: { pointerFromBody: Math.round(end(far).pointerFromBody), arm: +end(far).arm.toFixed(1), drawn: +end(far).drawn.toFixed(1), strain: end(far).strain },
            walking: { walked: +(Math.max(...playerPath) - Math.min(...playerPath)).toFixed(1), longestArm: +Math.max(...walking.rows.map((row) => row.arm)).toFixed(1),
                drawn: [Math.min(...walking.rows.map((row) => row.drawn)), Math.max(...walking.rows.map((row) => row.drawn))].map((v) => +v.toFixed(1)) },
        };
        check(runs.every((run) => run.holding && run.rows.every((row) => row.arm <= REACH + 1e-9) && run.rows.at(-1).landing)
            && facts.light.gap < 8 && facts.light.grip < 3 && facts.medium.gap > 25 && facts.strong.strain > 0.6 && facts.strong.gap > 2 * facts.medium.gap
            && facts.far.pointerFromBody > 700 && facts.far.arm <= REACH + 1e-9 && facts.far.strain > 0.9
            && facts.walking.walked > 40 && facts.walking.drawn[1] - facts.walking.drawn[0] > 5 && Math.max(...walking.rows.map((row) => row.drawn)) <= LIMIT.draw + 1e-6,
            `G64 traced every 0.1 s (time, player, pointer request, reachable hand, resolved pouch, both band extensions, resultant, strain, landing — in evidence): light, the pouch ends ${facts.light.gap} px behind the pointer; steady medium, ${facts.medium.gap} px behind at ${Math.round(facts.medium.strain * 100)}% strain; strong, ${facts.strong.gap} px at ${Math.round(facts.strong.strain * 100)}%; the pointer ${facts.far.pointerFromBody} px from the player, the hand ${facts.far.arm} px from the body; walking ${facts.walking.walked} px while held, the hand stays within reach (at most ${facts.walking.longestArm} px) and the draw goes with the body (${facts.walking.drawn[0]}–${facts.walking.drawn[1]} px), never past the bands' limit (${LIMIT.draw.toFixed(1)} px)`,
            json({ ...facts, runs: runs.map((run) => [run.label, run.holding, !!run.rows.at(-1)?.landing, +Math.max(...run.rows.map((row) => row.arm)).toFixed(2)]) }));
    }

    // G65 — authority: before letting go nothing is the World's; letting go commits the resolved pouch; R3 only after; STOP clears.
    {
        const rt = gestureSession();
        const control = session({ kind: 'play', standAt: GRAB_STANCE });
        const standing = { ...rt.player.position };
        rt.pointer.down(SLING);
        rt.pointer.move(pointAt({ x: -800, y: 40 }));       // far beyond reach
        for (let i = 0; i < 180; i++) { rt.step(); control.step(); rt.tick(); }
        const held = {
            sameWorld: json(serializeWorld(rt.world)) === json(serializeWorld(control.world)),
            intent: rt.engine.intentSystem.getIntent('player'), intents: rt.intents.length, moved: Math.hypot(rt.player.position.x - standing.x, rt.player.position.y - standing.y),
            pending: rt.resolver.inspectPending().length, resolved: rt.resolved().length, spawned: rt.spawned(),
        };
        const pouch = rt.hold.resolvedPouch();
        const hand = rt.hold.reachableHand();
        const request = rt.hold.pointerRequest();
        rt.pointer.up(pointAt({ x: -800, y: 40 }));
        const sent = rt.intents.at(-1);
        const beforeStep = { pending: rt.resolver.inspectPending().length, spawned: rt.spawned() };
        rt.step();
        const after = { pending: rt.resolver.inspectPending().map((record) => record.momentId).sort(), spawned: rt.spawned() };
        rt.play.stop();
        const stopped = { holding: rt.hold.holding, pouch: rt.hold.resolvedPouch(), think: rt.think.draw() };
        rt.dispose();
        control.stop();
        check(held.sameWorld && held.intent === null && held.intents === 0 && held.moved === 0 && held.pending === 0 && held.resolved === 0 && held.spawned === 0
            && sent?.interactionId === HELD_RELEASE_INTERACTION && json(sent.pouch) === json(pouch) && !near(sent.pouch, hand, 1e-6) && !near(sent.pouch, request, 1e-6)
            && beforeStep.pending === 0 && beforeStep.spawned === 0 && after.spawned === 1 && json(after.pending) === json(['range-wake', 'stone-blocked', 'stone-lands'])
            && !stopped.holding && stopped.pouch === null && stopped.think === null,
            'G65 held three seconds far beyond reach, the World stays byte-identical to a run with no hold: the player is not moved, no Intent is set, no stone exists and no world moment is armed or resolved; letting go sets one release Intent carrying the resolved pouch (neither the hand nor the pointer); only the next World step spawns the stone and arms its moments (R3 after release, never before); STOP clears the hold and the guide',
            json({ held: { ...held, intent: held.intent && held.intent.type }, sent: sent && { interactionId: sent.interactionId, pouch: sent.pouch }, hand, request: request && { x: Math.round(request.x), y: Math.round(request.y) }, after, stopped }));
    }

    // ---- possibility: what the held relationship can be at all -----------------------
    const TIP = LIMIT.draw;     // straight back, both bands fully stretched
    const LIMIT_SHOT = solveSling(SLING_BODY, { x: -TIP, y: 0 });
    // Hold on, one frame at a time, recording the held relationship until the hold ends (or `frames` pass).
    function heldFrames(rt, frames, each = null, control = null) {
        const rows = [];
        let last = null;
        for (let i = 0; i < frames; i++) {
            each?.(i);
            rt.step();
            control?.step();
            rt.tick();
            const samePlace = control ? json(rt.player.position) === json(control.player.position) : true;
            if (!rt.hold.holding) { rows.push({ i, holding: false, before: last, body: bodyAt(rt), samePlace }); break; }
            last = { hand: rt.hold.reachableHand(), body: rt.hold.body(), pouch: rt.hold.resolvedPouch(), status: rt.hold.status, reason: rt.hold.reason };
            rows.push({ i, holding: true, ...last, arm: armOf(last), through: armThroughFrame(last.body, last.hand), samePlace });
        }
        return rows;
    }
    const neverImpossible = (rows) => rows.filter((row) => row.holding).every((row) => row.arm <= REACH + 1e-9 && !row.through);

    // G66 — asking beyond reach constrains the hand; the pointer stays the player's.
    {
        const rt = gestureSession();
        rt.pointer.down(SLING);
        rt.pointer.move(pointAt({ x: -900, y: 40 }));
        const rows = heldFrames(rt, 120);
        const beyond = { status: rt.hold.status, reason: rt.hold.reason, request: rt.hold.pointerRequest(), hand: rt.hold.reachableHand(), body: rt.hold.body() };
        rt.pointer.move(pointAt(NEAR_REQUEST));
        rt.tick(60);
        const within = { status: rt.hold.status, reason: rt.hold.reason, holding: rt.hold.holding };
        rt.pointer.cancel();
        rt.dispose();
        evidence.reachBoundary = { beyond: { status: beyond.status, reason: beyond.reason, handFromBody: +armOf(beyond).toFixed(1), pointerFromBody: Math.round(Math.hypot(beyond.request.x - beyond.body.x, beyond.request.y - beyond.body.y)) }, within };
        check(rows.length === 120 && rows.every((row) => row.holding && row.status === 'CONSTRAINED' && /beyond reach/.test(row.reason)) && neverImpossible(rows)
            && near(beyond.request, { x: -900, y: 40 }, 1e-9) && armOf(beyond) <= REACH + 1e-9 && within.holding && within.status === 'VALID' && within.reason === null,
            `G66 the pointer ${evidence.reachBoundary.beyond.pointerFromBody} px from the player is CONSTRAINED (beyond reach) every frame: the pointer's request stays exactly the pointer while the hand stays ${evidence.reachBoundary.beyond.handFromBody} px from the body; brought back within reach, the same hold is VALID again`,
            json(evidence.reachBoundary));
    }

    // G67 — walking away while holding: the grip is lost the moment it cannot exist; the player is never held back.
    {
        const rt = gestureSession();
        const control = session({ kind: 'play', standAt: GRAB_STANCE });
        const slingBefore = json(rt.world.getEntity('sling-1').position);
        rt.pointer.down(SLING);
        rt.pointer.move(pointAt(NEAR_REQUEST));
        rt.tick(60);
        const heldBefore = { holding: rt.hold.holding, status: rt.hold.status };
        const notesBefore = rt.notes.length;
        for (const r of [rt, control]) r.move(SLING.x - 520, SLING.y + 20);       // the player's own walk, away from the sling
        const rows = heldFrames(rt, 900, null, control);
        const end = rows.at(-1);
        rt.think.draw();
        const atBreak = { notes: rt.notes.slice(notesBefore), lastBreak: rt.hold.lastBreak?.reason ?? null, think: rt.think.current, state: rt.think.frame.state, loaded: rt.think.frame.loaded,
            hold: [rt.hold.pointerRequest(), rt.hold.reachableHand(), rt.hold.resolvedPouch(), rt.hold.body(), rt.hold.status] };
        for (let i = 0; i < 30; i++) { rt.step(); control.step(); }
        const notesBeforeUp = rt.notes.length;
        rt.pointer.upWhereItWas();                      // the button comes up later
        rt.step(10);
        control.step(10);
        const after = { notesAtUp: rt.notes.length - notesBeforeUp, intents: rt.intents.map((intent) => intent.type), spawned: rt.spawned(), pouch: rt.state('pouch-1'),
            pending: rt.resolver.inspectPending().length, resolved: rt.resolved().length, samePlace: json(rt.player.position) === json(control.player.position),
            sling: json(rt.world.getEntity('sling-1').position) === slingBefore };
        rt.dispose();
        control.stop();
        const held = rows.filter((row) => row.holding);
        // As on the page: the camera follows the player and the mouse stays still, so the pointer's request walks
        // with the body. The arm keeps drawing; the bands stop at their full stretch (no more throw than they hold);
        // the grip is lost once the body is beyond the arm's reach of the hand.
        const walkWithCamera = (goal) => {
            const follow = gestureSession({ renderFrames: true });
            const followControl = session({ kind: 'play', standAt: GRAB_STANCE });
            follow.play.loop.render();
            follow.pointer.down(SLING);
            follow.pointer.move(pointAt(NEAR_REQUEST));
            follow.tick(60);
            for (const r of [follow, followControl]) r.move(goal.x, goal.y);
            const followRows = heldFrames(follow, 900, null, followControl);
            const followEnd = followRows.at(-1);
            const followHeld = followRows.filter((row) => row.holding);
            const fullyStretched = (row) => /fully stretched/.test(row.reason ?? '') && Math.max(...solveSling(SLING_BODY, row.pouch).bands.map((band) => band.extension)) > LIMIT.extension - 1e-6;
            const facts = { lost: !followEnd.holding, reason: follow.hold.lastBreak?.reason ?? null, walked: +Math.hypot(followEnd.body.x - GRAB_BODY.x, followEnd.body.y - GRAB_BODY.y).toFixed(1),
                armAtBreak: followEnd.holding || !followEnd.before ? null : +Math.hypot(followEnd.before.hand.x - followEnd.body.x, followEnd.before.hand.y - followEnd.body.y).toFixed(2),
                stretchedBeforeLosing: followHeld.some(fullyStretched), longestThrow: +Math.max(0, ...followHeld.map((row) => solveSling(SLING_BODY, row.pouch).distance)).toFixed(2),
                possibleThroughout: neverImpossible(followRows), samePath: followRows.every((row) => row.samePlace), spawned: follow.spawned() };
            follow.pointer.upWhereItWas();
            follow.step(3);
            facts.firedAtUp = follow.spawned() - facts.spawned;
            follow.dispose();
            followControl.stop();
            return facts;
        };
        // Down and back, where the hilltop leaves room: the grip is lost.
        const followAway = walkWithCamera({ x: SLING.x - 150, y: SLING.y + 360 });
        // Straight back: the bands stop at their full stretch, and the little player's short arm loses the pouch soon after.
        const followBack = walkWithCamera({ x: SLING.x - 700, y: SLING.y });
        evidence.walkAway = { heldFrames: held.length, lastHeldArm: held.length ? +held.at(-1).arm.toFixed(2) : null, armAtBreak: end.before && +Math.hypot(end.before.hand.x - end.body.x, end.before.hand.y - end.body.y).toFixed(2), atBreak: { ...atBreak, think: !!atBreak.think }, after, cameraFollowingAway: followAway, cameraFollowingStraightBack: followBack };
        check(heldBefore.holding && heldBefore.status === 'VALID' && !end.holding && held.length > 10 && neverImpossible(rows)
            && followAway.lost && followAway.reason === 'out of reach' && followAway.armAtBreak > REACH && followAway.samePath
            && followAway.possibleThroughout && followAway.spawned === 0 && followAway.firedAtUp === 0 && followAway.longestThrow <= LIMIT_SHOT.distance + 1e-6
            && followBack.lost && followBack.reason === 'out of reach' && followBack.stretchedBeforeLosing && followBack.possibleThroughout && followBack.samePath && followBack.longestThrow <= LIMIT_SHOT.distance + 1e-6 && followBack.firedAtUp === 0
            && !!end.before && Math.hypot(end.before.hand.x - end.body.x, end.before.hand.y - end.body.y) > REACH
            && atBreak.lastBreak === 'out of reach' && atBreak.notes.length === 1 && /lost your grip on the sling: it was out of your reach/.test(atBreak.notes[0])
            && atBreak.think === null && atBreak.state === 'grip-lost' && atBreak.loaded && atBreak.hold.every((value) => value === null)
            && rows.every((row) => row.samePlace) && after.samePlace && after.sling && after.notesAtUp === 0 && json(after.intents) === json(['move'])
            && after.spawned === 0 && after.pouch === 'STONES-7' && after.pending === 0 && after.resolved === 0,
            `G67 holding a draw, the player walks away (their own move Intent): for ${held.length} frames the hold stays possible, and in the very frame the hand falls out of the arm's reach (${evidence.walkAway.armAtBreak} px from the body) the grip is lost — "You lost your grip…" at once, the pouch snapping home with its stone, the guide gone; the button coming up later fires nothing and says nothing; no stone is spent or made, no world moment is armed; the player's walk is exactly the walk with no hold, and the sling never moves. As on the page, with the camera following and the mouse still (the pointer's request walking with the body), the arm keeps drawing as the body goes — straight back, until the bands are fully stretched — never more than a ${LIMIT_SHOT.distance.toFixed(1)} px throw (walking down and back, at most ${followAway.longestThrow.toFixed(1)} px), and the grip is lost once the body is beyond the arm's reach of the hand — walking down and back after ${followAway.walked} px, straight back after ${followBack.walked} px`,
            json(evidence.walkAway));
    }

    // G68 — the arm never passes through the sling: walking through it loses the grip; pushing through it is stopped.
    {
        // a) the player walks straight through the sling while holding a draw
        const rt = gestureSession();
        const control = session({ kind: 'play', standAt: GRAB_STANCE });
        rt.pointer.down(SLING);
        rt.pointer.move(pointAt(NEAR_REQUEST));
        rt.tick(60);
        for (const r of [rt, control]) r.move(SLING.x + 140, SLING.y);
        const rows = heldFrames(rt, 900, null, control);
        const end = rows.at(-1);
        const through = { lastBreak: rt.hold.lastBreak?.reason ?? null, note: rt.notes.at(-1) ?? '', bodyAtBreak: end.body, spawned: rt.spawned(), intents: rt.intents.map((intent) => intent.type) };
        rt.pointer.upWhereItWas();
        rt.step(5);
        through.after = { spawned: rt.spawned(), pouch: rt.state('pouch-1'), intents: rt.intents.length };
        rt.dispose();
        control.stop();
        // b) from behind, the pointer asks the hand forward through the sling, then forward and up, round a fork end
        const push = gestureSession();
        push.pointer.down(SLING);
        push.pointer.move(pointAt({ x: 300, y: 8 }));
        const pushRows = heldFrames(push, 120);
        const pushed = { status: push.hold.status, reason: push.hold.reason, hand: push.hold.reachableHand(), pouch: push.hold.resolvedPouch() };
        push.pointer.move(pointAt({ x: 300, y: -300 }));
        const roundRows = heldFrames(push, 180);
        const round = { status: push.hold.status, reason: push.hold.reason, hand: push.hold.reachableHand(), pouch: push.hold.resolvedPouch() };
        push.pointer.cancel();
        push.dispose();
        evidence.crossing = { walkedThrough: { heldFrames: rows.filter((row) => row.holding).length, ...through, bodyAtBreak: { x: +end.body.x.toFixed(1), y: +end.body.y.toFixed(1) } },
            pushedThrough: { ...pushed, hand: { x: +pushed.hand.x.toFixed(3), y: +pushed.hand.y.toFixed(2) } }, roundTheEnd: { status: round.status, reason: round.reason, hand: { x: +round.hand.x.toFixed(1), y: +round.hand.y.toFixed(1) } } };
        check(!end.holding && end.before && end.body.x > 0 && end.before.hand.x < 0 && armThroughFrame(end.body, end.before.hand) && neverImpossible(rows) && rows.every((row) => row.samePlace)
            && through.lastBreak === 'through the frame' && /lost your grip on the sling: your arm cannot reach through it/.test(through.note) && through.spawned === 0 && json(through.intents) === json(['move'])
            && through.after.spawned === 0 && through.after.pouch === 'STONES-7' && through.after.intents === 1
            && pushRows.length === 120 && neverImpossible(pushRows) && pushed.status === 'CONSTRAINED' && /through the frame/.test(pushed.reason) && Math.abs(pushed.hand.x) < 1e-9 && Math.abs(pushed.hand.y) < 15 && pushed.pouch.x <= 1e-9
            && roundRows.length === 180 && neverImpossible(roundRows) && round.hand.x > 0 && Math.abs(round.hand.y) > 15,
            `G68 the player walking straight through the sling while holding a draw (their own walk, unchanged) loses the grip in the frame their arm would pass through the frame — "your arm cannot reach through it" — and nothing fires; from behind, the pointer asking the hand forward through the sling is CONSTRAINED: the hand stops against the frame (${evidence.crossing.pushedThrough.hand.y} px along it) and the pouch stays on the player's side; asked forward and up, the hand goes round a fork end instead; in no held frame of any of these does the arm pass through the frame or beyond the arm's reach`,
            json(evidence.crossing));
    }

    // G69 — reach is not throw power: the shot is the bands' stretch, whatever the body did.
    {
        // a) the same pouch, released by players standing in different places with different hands: the same stone
        const pouch = { x: -33, y: 4 };
        const shotWith = (playerAt, hand) => {
            const s = gestureSession({ withThink: false });
            stand(s, playerAt);
            s.engine.intentSystem.setIntent('player', { type: 'interact', targetId: 'sling-1', interactionId: HELD_RELEASE_INTERACTION, pouch: { ...pouch }, hand });
            s.step();
            const stone = s.world.getEntity('stone-1');
            const shot = stone ? json({ target: stone.components.movement.target, speed: stone.components.movement.speed }) : null;
            s.dispose();
            return shot;
        };
        const shotA = shotWith({ x: SLING.x - 50, y: SLING.y }, { x: -37, y: 4.5 });          // each hand within that body's reach
        const shotB = shotWith({ x: SLING.x - 45, y: SLING.y + 15 }, { x: -36, y: 5 });
        // b) fully stretched from two stances, standing still where each took hold: the same pouch, the same shot
        const stretchFrom = (stance) => {
            const s = gestureSession({ standAt: { x: SLING.x - stance, y: SLING.y } });
            s.pointer.down(SLING);
            s.pointer.move(pointAt({ x: -1200, y: 0 }));
            s.tick(240);
            const held = { status: s.hold.status, reason: s.hold.reason, pouch: s.hold.resolvedPouch() };
            s.pointer.up(pointAt({ x: -1200, y: 0 }));
            s.step();
            const stone = s.world.getEntity('stone-1');
            held.target = stone && { ...stone.components.movement.target };
            s.dispose();
            return held;
        };
        const near120 = stretchFrom(0.75 * REACH);
        const far180 = stretchFrom(REACH - 2);
        // c) every stance, taken hold of where the player stands and walked to holding it, the pointer as far as it
        //    goes: never past the bands' full stretch (beyond the arm's reach of the hand, the grip is simply lost)
        const sweep = [];
        for (const distance of [30, 45, 60, 80, 100, 140, 215]) for (const degrees of [0, 25, -40]) {
            const a = (degrees * Math.PI) / 180;
            const body = { x: -distance * Math.cos(a), y: -distance * Math.sin(a) };
            const walked = walkedBack(body, { x: body.x * 1e3, y: body.y * 1e3 });
            sweep.push({ distance, degrees, lost: !walked, throws: walked ? solveSling(SLING_BODY, walked.state.pouch).distance : 0, reason: walked?.state.reason ?? 'grip lost' });
        }
        const longest = Math.max(...sweep.map((row) => row.throws));
        evidence.reachIsNotPower = { samePouchSameShot: shotA === shotB, fullyStretched: [near120, far180].map((h) => ({ status: h.status, reason: h.reason, pouch: h.pouch && { x: +h.pouch.x.toFixed(6), y: +h.pouch.y.toFixed(6) } })),
            limitShot: +LIMIT_SHOT.distance.toFixed(2), longestFromAnyStance: +longest.toFixed(2), sweep: sweep.filter((row) => row.degrees === 0).map((row) => ({ stance: row.distance, throws: +row.throws.toFixed(2), reason: row.reason })) };
        const atTip = (h) => !!h.pouch && near(h.pouch, { x: -TIP, y: 0 }, 1e-6);
        check(shotA && shotA === shotB && resolveSling.length === 3
            && [near120, far180].every((h) => h.status === 'CONSTRAINED' && /fully stretched/.test(h.reason) && atTip(h) && h.target)
            && Math.hypot(near120.target.x - far180.target.x, near120.target.y - far180.target.y) < 1e-6 && Math.abs(near120.target.x - LIMIT_SHOT.landing.x) < 1e-6
            && sweep.every((row) => row.throws <= LIMIT_SHOT.distance + 1e-6) && longest > LIMIT_SHOT.distance - 1e-3,
            `G69 the same pouch released by players standing in different places, holding it differently, makes the byte-identical stone; drawn fully standing still where they took hold — ${0.75 * REACH} and ${REACH - 2} px behind the sling, no walking — both holds are CONSTRAINED (fully stretched) at the same pouch and throw the same ${LIMIT_SHOT.distance.toFixed(1)} px; from ${sweep.length} stances (30–215 px, three angles), walked to holding it with the pointer as far as it goes, no throw exceeds the bands' full stretch (longest ${longest.toFixed(2)} px; walking further back only loses the grip — the 524 px body-distance throw is impossible); the shot is resolved from the pouch alone`,
            json(evidence.reachIsNotPower));
    }

    // G70 — inside what is possible, resistance stays continuous; the bands' limit is one explicit boundary.
    // (The long draw, as the little player makes it: standing still where they took hold.)
    {
        const stance = GRAB_BODY;
        const ladder = [];
        for (let distance = 100; distance <= 320; distance += 10) {
            const from = settledAt({ x: -distance, y: 0 }, stance);
            let state = from;
            for (let frame = 0; frame < 15; frame++) state = hold(state, { x: -distance - 20, y: 0 }, 1 / 60, stance);
            ladder.push({ pointer: distance, stretched: /fully stretched/.test(from.reason ?? ''), pouchYield: drawnOf(state) - drawnOf(from), reach: drawnOf(from) });
        }
        const inside = ladder.filter((row) => !row.stretched);
        const atLimit = ladder.filter((row) => row.stretched);
        const firstLimit = ladder.findIndex((row) => row.stretched);
        const decreasing = inside.every((row, i) => i === 0 || row.pouchYield < inside[i - 1].pouchYield);
        evidence.limitBoundary = { stance: -stance.x, insideRows: inside.length, limitFromPointer: ladder[firstLimit]?.pointer, yieldsNearLimit: inside.slice(-4).map((row) => +row.pouchYield.toFixed(3)), atLimit: atLimit.slice(0, 3).map((row) => +row.pouchYield.toExponential(1)) };
        // (the last pull before the limit is cut short by it: it ends exactly at the full stretch)
        const lastInside = inside.at(-1);
        check(inside.length >= 3 && atLimit.length > 3 && firstLimit === inside.length && atLimit.every((row) => Math.abs(row.pouchYield) < 1e-6 && Math.abs(row.reach - TIP) < 1e-6) && decreasing
            && !!lastInside && Math.abs(lastInside.reach + lastInside.pouchYield - TIP) < 1e-6,
            `G70 standing still where they took hold (${-stance.x} px behind the sling — the long draw needs no walking), the same 20 px of extra pointer draws the pouch less and less, continuously, up to the bands' full stretch (reached from ${evidence.limitBoundary.limitFromPointer} px of pointer); from there the bands stretch no further — one explicit boundary, CONSTRAINED, not a stage`,
            json(evidence.limitBoundary));
    }

    // G71 — lifecycle: STOP while constrained clears the hold; a lost grip leaves nothing behind; PLAY starts at rest.
    {
        const rt = gestureSession();
        rt.pointer.down(SLING);
        rt.pointer.move(pointAt({ x: -900, y: 0 }));
        rt.tick(90);
        const constrained = rt.hold.status;
        rt.play.stop();
        const accessors = () => [rt.hold.holding, rt.hold.status, rt.hold.reason, rt.hold.pointerRequest(), rt.hold.reachableHand(), rt.hold.resolvedPouch(), rt.hold.body(), rt.hold.grip];
        const stopped = accessors();
        rt.pointer.upWhereItWas();
        const restart = () => { rt.play.start(); rt.play.loop.stop(); registerGoblinBellHeldRelease(rt.play.engine.interactionSystem, rt.play.engine.intentSystem); };
        restart();
        const intents = [];
        rt.play.engine.eventBus.on('intent:changed', ({ intent }) => intents.push(intent.type));
        Object.assign(rt.play.player.position, GRAB_STANCE);     // validation-local: this run's player stands within reach
        rt.pointer.down(SLING);
        rt.pointer.move(pointAt(NEAR_REQUEST));
        rt.tick(30);
        const standNow = (point) => { rt.play.player.position.x = point.x; rt.play.player.position.y = point.y; };     // this run's player
        standNow({ x: SLING.x - 400, y: SLING.y });     // validation-local: the body is suddenly far out of reach
        rt.tick();
        const broken = { accessors: accessors(), lastBreak: rt.hold.lastBreak?.reason ?? null };
        standNow({ x: 312, y: 384 });
        rt.pointer.upWhereItWas();
        for (let i = 0; i < 5; i++) rt.play.engine.update(DT);
        broken.after = { intents: intents.length, pouch: rt.play.world.getEntity('pouch-1').state, stones: [...rt.play.world.allEntities()].filter((entity) => entity.type === 'goblin-stone').length };
        rt.play.stop();
        const afterStop = { lastBreak: rt.hold.lastBreak };
        restart();
        rt.think.draw();
        const fresh = { state: rt.think.frame.state, atRest: near(rt.think.frame.pouch.world, SLING, 0), loaded: rt.think.frame.loaded, lastBreak: rt.hold.lastBreak, lastRelease: rt.hold.lastRelease };
        Object.assign(rt.play.player.position, GRAB_STANCE);
        rt.pointer.down(SLING);
        fresh.status = rt.hold.status;
        fresh.hand = rt.hold.reachableHand();
        fresh.fromSpawn = { holding: rt.hold.holding };
        rt.pointer.cancel();
        rt.dispose();
        const nothing = (list) => list[0] === false && list.slice(1).every((value) => value === null);
        check(constrained === 'CONSTRAINED' && nothing(stopped) && nothing(broken.accessors) && broken.lastBreak === 'out of reach'
            && broken.after.intents === 0 && broken.after.pouch === 'STONES-7' && broken.after.stones === 0 && afterStop.lastBreak === null
            && fresh.state === 'rest' && fresh.atRest && fresh.loaded && fresh.lastBreak === null && fresh.lastRelease === null && fresh.status === 'VALID' && json(fresh.hand) === json({ x: 0, y: 0 }),
            'G71 STOP while CONSTRAINED clears the hold entirely (no status, request, hand, pouch, body or grip); a grip lost mid-hold leaves nothing of the hold behind either — only its presentation, which STOP clears — and its button coming up later fires nothing; the next PLAY starts with the pouch at rest and loaded, and a new hold starts VALID with the hand on the pouch',
            json({ constrained, stopped, broken, fresh }));
    }

    // G72 — the release-time check is only a defence: impossible holds never reach it in play, and it never moves the player.
    {
        // a) forced: the body is moved out of reach and the button comes up before the hold has looked again
        const rt = gestureSession();
        rt.pointer.down(SLING);
        rt.pointer.move(pointAt(NEAR_REQUEST));
        rt.tick(60);
        stand(rt, { x: SLING.x - 400, y: SLING.y });
        rt.pointer.upWhereItWas();
        rt.step(5);
        const guarded = { note: rt.notes.at(-1) ?? '', intents: rt.intents.length, spawned: rt.spawned(), pouch: rt.state('pouch-1'), lastBreak: rt.hold.lastBreak?.reason ?? null };
        rt.dispose();
        // b) a held release asked for while the player stands far from the sling — the engine must not walk them to it:
        //    from 300 px away a hold can still be possible (the hand reaching back to the fully stretched pouch), and
        //    then it fires where they stand; from 400 px away the hand cannot reach it, and it is refused where they stand.
        const forcedFrom = (distance, hand) => {
            const far = gestureSession({ withThink: false });
            const standAt = { x: SLING.x - distance, y: SLING.y };
            stand(far, standAt);
            far.engine.intentSystem.setIntent('player', { type: 'interact', targetId: 'sling-1', interactionId: HELD_RELEASE_INTERACTION, pouch: { x: -TIP, y: 0 }, hand });
            const firstStep = { moved: 0 };
            far.step();
            firstStep.moved = Math.hypot(far.player.position.x - standAt.x, far.player.position.y - standAt.y);
            firstStep.spawned = far.spawned();
            far.step(59);
            const result = { distance, firstStep, moved: Math.hypot(far.player.position.x - standAt.x, far.player.position.y - standAt.y), spawned: far.spawned(), failed: far.failed.slice(), pouch: far.state('pouch-1') };
            far.dispose();
            return result;
        };
        const possibleFar = forcedFrom(TIP + 50, { x: -TIP - 20, y: 0 });     // the hand 30 px from the body, the sling far behind it
        const forced = forcedFrom(400, { x: -TIP - 20, y: 0 });
        evidence.defensiveGuard = { guarded, possibleFar, forced };
        check(/lost your grip on the sling: it was out of your reach/.test(guarded.note) && guarded.intents === 0 && guarded.spawned === 0 && guarded.pouch === 'STONES-7' && guarded.lastBreak === 'out of reach'
            && possibleFar.firstStep.moved === 0 && possibleFar.firstStep.spawned === 1 && possibleFar.moved === 0 && possibleFar.pouch === 'STONES-6'
            && forced.moved === 0 && forced.spawned === 0 && forced.pouch === 'STONES-7' && forced.failed.some((reason) => reason.includes('the sling is out of reach')),
            `G72 the check at letting go is only a defence: in play the grip is already lost when the hold becomes impossible (G67, G68: nothing is said or fired at pointer-up); forced past that — the body moved out of reach and the button released before the hold looks again — letting go is refused as a lost grip and fires nothing; and the engine never walks the player to the sling for a held release: from ${Math.round(TIP + 50)} px behind the sling, where the hand can still reach the fully stretched pouch, letting go fires at once where they stand; from 400 px away it is refused where they stand`,

            json(evidence.defensiveGuard));
    }

    // ---- drawn scale: the little player's digital body ---------------------------------
    // A validation fixture: the same player drawn at another size (only its drawn radius differs).
    const scaledPlayer = (radius) => { const p = getEntityDefinition('player').create({ x: 0, y: 0 }); p.components.renderable.radius = radius; return p; };

    // G73 — the reach is derived from the drawn body, in World pixels, and scales with it.
    {
        const body = bodyOf(PLAYER);
        const drawn = PLAYER.components.renderable.radius;
        const twin = reachOf(getEntityDefinition('player').create({ x: 100, y: 50 }));
        const scaled = [5, 10, 20, 40].map((radius) => ({ radius, reach: reachOf(scaledPlayer(radius)), props: holdProperties(scaledPlayer(radius)).armReach }));
        // A bigger drawn body can take hold from further away; the drawn one cannot from the spawn point.
        const restingFrom = (player, at) => holdPossibility(SLING_BODY, restingHold(), at, holdProperties(player)).status;
        const fromSpawn = { drawn: restingFrom(PLAYER, SPAWN_BODY), twiceAsBig: restingFrom(scaledPlayer(2 * drawn), SPAWN_BODY) };
        // In play: the same hold, then the player walks straight away from the sling (their own move Intent) —
        // the grip holds until the hand is a reach from the body: drawn twice as big, twice as far.
        const handFrom = (radius) => {
            const rt = gestureSession({ withThink: false });
            rt.player.components.renderable.radius = radius;
            rt.pointer.down(SLING);
            rt.pointer.move(pointAt(NEAR_REQUEST));
            rt.tick(60);
            rt.move(SLING.x - 400, SLING.y);
            const held = heldFrames(rt, 900).filter((row) => row.holding);
            rt.pointer.cancel();
            rt.dispose();
            return held.length ? held.at(-1).arm : null;
        };
        const armDrawn = handFrom(drawn);
        const armBig = handFrom(2 * drawn);
        evidence.scale = { drawnRadius: drawn, diameter: body.diameter, reach: REACH, reachInBodyLengths: GOBLIN_BELL.reachInBodyLengths, scaled, fromSpawn, armDrawn: +armDrawn.toFixed(1), armBig: +armBig.toFixed(1) };
        check(body.diameter === 2 * drawn && REACH === body.diameter * GOBLIN_BELL.reachInBodyLengths && !('armReach' in GOBLIN_BELL) && PROPS.armReach === REACH && twin === REACH
            && scaled.every((row) => row.reach === (2 * row.radius) * GOBLIN_BELL.reachInBodyLengths && row.props === row.reach)
            && fromSpawn.drawn === 'BROKEN' && fromSpawn.twiceAsBig === 'VALID' && armDrawn <= REACH + 1e-9 && armDrawn > REACH - 4 && armBig <= 2 * REACH + 1e-9 && armBig > 2 * REACH - 4,
            `G73 the player is drawn as a circle ${body.diameter} px across; its hand reaches ${GOBLIN_BELL.reachInBodyLengths} of its own body lengths from its centre — ${REACH} px, derived, with no standalone pixel reach left in the content; the same drawn body gives the same reach anywhere; drawn at radius 5, 10, 20 and 40 the reach is ${scaled.map((row) => row.reach).join(', ')} px; drawn twice as big the player could take hold from the spawn point (72 px away), and walking away holding it keeps its grip until its hand is ${armBig.toFixed(0)} px from its body instead of ${armDrawn.toFixed(0)}; the range shown at any size changes none of it (G60)`,
            json(evidence.scale));
    }

    // G74 — taking hold needs the body able to reach the pouch; the pointer alone grants nothing.
    {
        const tryFrom = (distance) => {
            const rt = gestureSession({ withThink: false, standAt: around(180, distance) });
            const claimed = !rt.pointer.down(SLING);
            const result = { distance, claimed, holding: rt.hold.holding, note: rt.notes.at(-1) ?? '', intents: rt.intents.length, moved: Math.hypot(rt.player.position.x - around(180, distance).x, rt.player.position.y - around(180, distance).y) };
            rt.step(30);
            result.movedAfter = Math.hypot(rt.player.position.x - around(180, distance).x, rt.player.position.y - around(180, distance).y);
            rt.pointer.cancel();
            rt.dispose();
            return result;
        };
        const inside = tryFrom(REACH - 1);
        const outside = tryFrom(REACH + 1);
        const spawn = tryFrom(72);
        // Where on the sling a press lands: the sling as drawn plus the Play Engine's own picking allowance.
        const grab = grabReach(SLING_BODY);
        const pressAt = (offset) => {
            const rt = gestureSession({ withThink: false });
            const claimed = !rt.pointer.down({ x: SLING.x + offset, y: SLING.y });
            const holding = rt.hold.holding;
            rt.pointer.cancel();
            rt.dispose();
            return { claimed, holding };
        };
        const onEdge = pressAt(0.95 * grab);
        const offEdge = pressAt(1.05 * grab);
        evidence.acquisition = { reach: REACH, inside, outside, spawn, grabReach: grab, sling: { width: SLING_BODY.components.renderable.width, height: SLING_BODY.components.renderable.height }, onEdge, offEdge };
        check(inside.claimed && inside.holding && !outside.holding && outside.claimed && /Walk up to the sling/.test(outside.note) && !spawn.holding && /Walk up to the sling/.test(spawn.note)
            && [inside, outside, spawn].every((row) => row.intents === 0 && row.moved === 0 && row.movedAfter === 0)
            && grab === Math.max(SLING_BODY.components.renderable.width, SLING_BODY.components.renderable.height) / 2 + 6 && onEdge.holding && !offEdge.claimed && !offEdge.holding,
            `G74 pointing at the sling is only a request: standing ${REACH - 1} px from it the player takes hold; at ${REACH + 1} px, or from the spawn point (72 px), nothing is grabbed, the panel says to walk up, no Intent is set and the player is not moved; a press lands on the sling within ${grab} px of its centre — its drawn half-length (15 px) plus the Play Engine's own 6 px click allowance — and not beyond`,
            json(evidence.acquisition));
    }

    // G75 — no auto-walk: the hold never moves the player; nor does the menu's Release, which only releases where the player stands.
    {
        // From the spawn point (out of reach): a press on the sling neither grips nor walks.
        const rt = gestureSession({ standAt: { x: MAP.playerSpawn.x, y: MAP.playerSpawn.y } });
        rt.pointer.down(SLING);
        rt.pointer.move(pointAt({ x: -120, y: 0 }));
        rt.tick(60);
        rt.step(60);
        rt.pointer.up(pointAt({ x: -120, y: 0 }));
        rt.step(30);
        const pressed = { holding: rt.hold.holding, intents: rt.intents.length, moved: Math.hypot(rt.player.position.x - MAP.playerSpawn.x, rt.player.position.y - MAP.playerSpawn.y), stones: rt.stones().length };
        rt.dispose();
        // The right-click Release from the same place: refused where the player stands — the engine does not walk them in.
        const menu = session({ kind: 'play' });
        menu.engine.intentSystem.setIntent('player', { type: 'interact', targetId: 'sling-1', interactionId: 'goblin-bell:release' });
        for (let i = 0; i < 120 && !menu.world.getEntity('stone-1'); i++) { menu.step(); }
        const fromSpawn = { distance: Math.hypot(menu.player.position.x - SLING.x, menu.player.position.y - SLING.y), fired: !!menu.world.getEntity('stone-1'), failed: menu.failed.slice() };
        // Walked up first (their own move Intent), it releases where they stand, and does not move them.
        walkTo(menu, GRAB_STANCE);
        const stood = { ...menu.player.position };
        menu.engine.intentSystem.setIntent('player', { type: 'interact', targetId: 'sling-1', interactionId: 'goblin-bell:release' });
        menu.step();
        const walkedUp = { fired: !!menu.world.getEntity('stone-1'), moved: Math.hypot(menu.player.position.x - stood.x, menu.player.position.y - stood.y),
            expected: json(solveSling(SLING_BODY, settleHold(SLING_BODY, { x: stood.x - SLING.x, y: stood.y - SLING.y }, { x: stood.x - SLING.x, y: stood.y - SLING.y }, PROPS).pouch).landing),
            landing: json(menu.world.getEntity('stone-1')?.components.movement.target ?? null) };
        menu.stop();
        evidence.noAutoWalk = { pressed, fromSpawn, walkedUp };
        check(!pressed.holding && pressed.intents === 0 && pressed.moved === 0 && pressed.stones === 0
            && !fromSpawn.fired && Math.abs(fromSpawn.distance - Math.hypot(SPAWN_BODY.x, SPAWN_BODY.y)) < 1e-9 && json(fromSpawn.failed) === json(['the sling is out of reach'])
            && walkedUp.fired && walkedUp.moved === 0 && walkedUp.landing === walkedUp.expected,
            `G75 from the spawn point, pressing on the sling and dragging grabs nothing, sets no Intent, never moves the player and fires nothing (move close enough, then grab); the right-click Release never walks either: asked from the spawn point it is refused where the player stands ("the sling is out of reach", nothing fired, the player still ${fromSpawn.distance.toFixed(0)} px from the sling); walked up first, it releases there without moving them — the body's own draw, the same arm and bands, so the engine's approach never decides a shot's power`,
            json(evidence.noAutoWalk));
    }

    // G76 — the body and the sling are separate participants: reach adds no throw, the sling adds no reach.
    {
        // The same held pouch let go by players drawn at different sizes (each hand within its own reach): the same stone.
        const pouch = { x: -60, y: 4 };
        const hand = { x: -64, y: 4 };
        const shotBy = (radius) => {
            const s = gestureSession({ withThink: false });
            s.player.components.renderable.radius = radius;
            s.engine.intentSystem.setIntent('player', { type: 'interact', targetId: 'sling-1', interactionId: HELD_RELEASE_INTERACTION, pouch: { ...pouch }, hand: { ...hand } });
            s.step();
            const stone = s.world.getEntity('stone-1');
            const shot = stone ? json({ target: stone.components.movement.target, speed: stone.components.movement.speed }) : null;
            s.dispose();
            return shot;
        };
        const small = shotBy(10);
        const big = shotBy(30);
        // The bands' energy is a function of the pouch alone; the reach a function of the body alone.
        const energy = solveSling(SLING_BODY, pouch).energy;
        const energyWithBigBody = resolveSling(SLING_BODY, pouch, holdProperties(scaledPlayer(30))).energy;
        const biggerSling = getEntityDefinition('goblin-sling').create(position('sling-1'), 'sling-1');
        biggerSling.components.renderable.height = 60;
        const stifferBands = { ...GOBLIN_BELL, bandStiffness: 60, bandMaxStretch: 2 };
        const reachUnmoved = reachOf(PLAYER) === REACH && holdProperties(PLAYER).armReach === REACH
            && holdPossibility(biggerSling, restingHold(), { x: -(REACH - 1), y: 0 }, { ...stifferBands, armReach: reachOf(PLAYER) }).status === 'VALID'
            && holdPossibility(biggerSling, restingHold(), { x: -(REACH + 1), y: 0 }, { ...stifferBands, armReach: reachOf(PLAYER) }).status === 'BROKEN';
        evidence.independence = { sameStone: small === big, energy, energyWithBigBody, reachUnmoved };
        check(small && small === big && energy === energyWithBigBody && reachUnmoved && resolveSling.length === 3,
            'G76 the body and the sling are separate participants: the same held pouch let go by the player drawn at radius 10 and at radius 30 makes the byte-identical stone; the bands store the same energy for the same pouch whatever the body; and a taller sling with stiffer, shorter bands leaves the player\'s reach exactly where the body puts it — the shot emerges only where the two overlap',
            json(evidence.independence));
    }

    // ---- scale reconciliation: the sling built for the little player's body ------------------
    const radians = (degrees) => (degrees * Math.PI) / 180;
    const ratio = (n, digits = 2) => +n.toFixed(digits);
    // Standing right up at the sling: the drawn body just clear of its frame.
    const CLEAR = SLING_BODY.components.renderable.width / 2 + bodyOf(PLAYER).radius;

    // G77 — one scale: body → reach → frame → forks → resting bands → the bands' limit → the draw the arm makes.
    {
        const body = bodyOf(PLAYER);
        const frame = slingFrame(SLING_BODY);
        const { width, height } = SLING_BODY.components.renderable;
        const forkSpacing = Math.hypot(frame.forks[1].x - frame.forks[0].x, frame.forks[1].y - frame.forks[0].y);
        const full = LIMIT_SHOT;
        // The arm's give is its own reach: in a settled hold the arm pulls exactly the pouch's load, at half its
        // strength when the request leads the hand by one reach.
        const settled = settledAt(NEAR_REQUEST);
        const lead = Math.hypot(NEAR_REQUEST.x - settled.hand.x, NEAR_REQUEST.y - settled.hand.y);
        const load = GOBLIN_BELL.gripStiffness * Math.hypot(settled.pouch.x - settled.hand.x, settled.pouch.y - settled.hand.y);
        const toward = { x: (NEAR_REQUEST.x - settled.hand.x) / lead, y: (NEAR_REQUEST.y - settled.hand.y) / lead };
        const pull = armStrength(settled.hand, GRAB_BODY, toward, PROPS) * (lead / (lead + REACH));
        const table = {
            playerDiameter: body.diameter, reach: REACH, reachInBodyLengths: GOBLIN_BELL.reachInBodyLengths,
            frame: `${width} × ${height} (${ratio(width / body.diameter)} × ${ratio(height / body.diameter)} body lengths)`,
            forkSpacing: `${forkSpacing} (${ratio(forkSpacing / body.diameter)} body lengths, ${ratio(forkSpacing / REACH)} reach)`,
            restBand: `${frame.restLength} (${ratio(frame.restLength / REACH)} reach)`,
            bandMaxStretch: GOBLIN_BELL.bandMaxStretch, longestBand: `${LIMIT.length} (${ratio(LIMIT.length / height)} × the sling's height)`,
            maxBandExtension: `${LIMIT.extension} (${ratio(LIMIT.extension / REACH)} reach)`,
            maxPouchDisplacement: `${ratio(LIMIT.draw, 1)} straight back (${ratio(LIMIT.draw / REACH)} reach)`,
            bandStiffness: GOBLIN_BELL.bandStiffness, fullPull: `${ratio(full.pullStrength, 0)} (${ratio(full.pullStrength / GOBLIN_BELL.handStrength)} of the hand's strength)`,
            gripGivesAtFullStrength: `${GOBLIN_BELL.handStrength / GOBLIN_BELL.gripStiffness} px (${ratio(GOBLIN_BELL.handStrength / GOBLIN_BELL.gripStiffness / body.radius)} body radius)`,
            armHalfStrengthLead: `${REACH} px (one reach)`, handSpeed: `${GOBLIN_BELL.handSpeed} px/s (${ratio(GOBLIN_BELL.handSpeed / REACH, 1)} reaches/s)`,
            stoneMass: GOBLIN_BELL.stoneMass, maxThrow: ratio(full.distance, 1), grabReach: grabReach(SLING_BODY),
            bells: Object.fromEntries(BELL_IDS.map((id) => { const d = Math.hypot(position(id).x - SLING.x, position(id).y - SLING.y); return [id, `${ratio(d, 1)} (${ratio(d / full.distance)} of the full throw)`]; })),
        };
        evidence.scaleTable = table;
        check(body.diameter === 20 && REACH === 40 && !('bandExtensionLimit' in GOBLIN_BELL) && !('armGive' in GOBLIN_BELL)
            && LIMIT.length === GOBLIN_BELL.bandMaxStretch * frame.restLength && LIMIT.extension === LIMIT.length - frame.restLength
            && Math.abs(LIMIT.draw - Math.sqrt(LIMIT.length ** 2 - frame.restLength ** 2)) < 1e-12 && Math.abs(LIMIT.draw / REACH - 1) < 0.02
            && Math.abs(full.pullStrength / GOBLIN_BELL.handStrength - 0.5) < 0.01 && GOBLIN_BELL.handStrength / GOBLIN_BELL.gripStiffness === body.radius
            && Math.abs(pull - load) < 1e-6 * load && full.distance > 345 && full.distance < 355,
            `G77 one scale, from the drawn body out: the player is ${body.diameter} px across and reaches ${REACH} px; the sling is drawn ${width} × ${height}, its forks ${forkSpacing} px apart, each band ${frame.restLength} px at rest; a band stretches to at most ${GOBLIN_BELL.bandMaxStretch} × its resting length (${LIMIT.length} px, ${LIMIT.extension} px of extension — no absolute extension limit is authored), so fully stretched straight back the pouch is ${LIMIT.draw.toFixed(1)} px behind the frame (${ratio(LIMIT.draw / REACH)} of the reach) and the bands pull with ${ratio(full.pullStrength / GOBLIN_BELL.handStrength)} of the hand's strength; the grip gives ${body.radius} px (a body radius) under the hand's full strength; the arm's half-strength lead is its own reach (no armGive: a settled hold's arm pulls ${pull.toFixed(1)} against a load of ${load.toFixed(1)}); fully stretched, the stone flies ${full.distance.toFixed(1)} px (scale table in evidence)`,
            json(table));
    }

    // G78 — every V1 bell from a legitimate stationary stance: walk up, stand still, take hold, draw, let go.
    {
        const rt = gestureSession();
        const shots = [];
        const shoot = (label, pull, beforeRelease = null) => {
            const plan = heldPlan(pull);
            walkPlayer(rt, plan.stance);                 // their own walk, before taking hold
            const at = { ...rt.play.player.position };
            const body = bodyAt(rt);
            const request = heldFor(plan.pouch, body).request;
            const intentsBefore = rt.intents.length;
            rt.pointer.down(SLING);
            const took = rt.hold.holding;
            for (let i = 1; i <= 4; i++) { rt.pointer.move(pointAt({ x: (request.x * i) / 4, y: (request.y * i) / 4 })); rt.tick(6); }
            rt.tick(150);
            beforeRelease?.();
            rt.think.draw();
            const frame = rt.think.frame;
            const moved = Math.hypot(rt.play.player.position.x - at.x, rt.play.player.position.y - at.y);
            rt.pointer.up(pointAt(request));
            const during = rt.intents.slice(intentsBefore).filter(Boolean).map((intent) => intent.type);
            rt.step();
            untilReady(rt);
            shots.push({ label, stance: ratio(Math.hypot(body.x, body.y), 1), clearOfFrame: Math.hypot(body.x, body.y) >= CLEAR - 1e-9, took, moved, intentsWhileHolding: during,
                strain: ratio(frame.strain), pointerLead: ratio(Math.hypot(request.x - frame.hand.x, request.y - frame.hand.y), 1), throws: ratio(frame.solution.distance, 1), bell: BELL_IDS.includes(label) ? rt.state(label) : null });
        };
        shoot('opening', OPENING);                     // the first stone wakes the camp: the lids start moving
        shoot('bell-1', PULLS['bell-1']);
        shoot('bell-2', PULLS['bell-2']);
        shoot('bell-3', PULLS['bell-3'], lidOpens(rt, 'lid-3'));
        shoot('bell-4', PULLS['bell-4'], lidOpens(rt, 'lid-4'));
        rt.step(30);
        const banner = rt.state('banner-1');
        // Full power standing still: where they took hold, the pointer as far as it goes.
        const still = gestureSession();
        const stood = { ...still.play.player.position };
        still.pointer.down(SLING);
        still.pointer.move(pointAt({ x: -600, y: 0 }));
        still.tick(150);
        const fullHold = { status: still.hold.status, reason: still.hold.reason, energy: solveSling(SLING_BODY, still.hold.resolvedPouch()).energy, moved: Math.hypot(still.play.player.position.x - stood.x, still.play.player.position.y - stood.y) };
        still.pointer.up(pointAt({ x: -600, y: 0 }));
        still.step();
        const fullStone = still.world.getEntity('stone-1');
        fullHold.throws = fullStone ? ratio(Math.hypot(fullStone.components.movement.target.x - SLING.x, fullStone.components.movement.target.y - SLING.y), 3) : null;
        still.dispose();
        rt.dispose();
        evidence.stationaryRound = { shots, banner, fullHold };
        check(shots.every((shot) => shot.took && shot.moved === 0 && json(shot.intentsWhileHolding) === json(['interact']) && shot.stance <= REACH && shot.clearOfFrame)
            && BELL_IDS.every((id) => shots.find((shot) => shot.label === id).bell === 'RUNG') && banner === 'FALLEN'
            && /fully stretched/.test(fullHold.reason ?? '') && Math.abs(fullHold.energy - LIMIT_SHOT.energy) < 1e-6 * LIMIT_SHOT.energy && fullHold.moved === 0 && Math.abs(fullHold.throws - LIMIT_SHOT.distance) < 1e-3,
            `G78 every V1 bell rings from a legitimate stationary stance — the player walks up (their own move, before taking hold) to ${shots.map((shot) => shot.stance).join(', ')} px from the sling (within their ${REACH} px reach, clear of the frame), stands still, takes hold, draws and lets go: not one px of movement and no Intent but the release while holding (strain at release ${shots.map((shot) => `${Math.round(shot.strain * 100)}%`).join(', ')}); the banner falls; and standing still where they took hold, the pointer as far as it goes, the bands reach full stretch and throw the sling's full ${fullHold.throws} px — full power needs no walking`,
            json(evidence.stationaryRound));
    }

    // G79 — walking adds no energy: nothing the body does while holding draws past what a stationary stance draws.
    {
        // a) standing still, the pointer as far as it goes: the draw from each legitimate stance (three angles)
        const stances = [];
        for (const distance of [CLEAR, 20, 25, 30, 35, REACH - 1]) for (const degrees of [0, 30, -30]) {
            const body = { x: -distance * Math.cos(radians(degrees)), y: -distance * Math.sin(radians(degrees)) };
            const held = settledAt({ x: body.x * 1e3, y: body.y * 1e3 }, body);
            const s = solveSling(SLING_BODY, held.pouch);
            stances.push({ stance: distance, degrees, energy: s.energy, throws: ratio(s.distance, 1), reason: held.reason });
        }
        const stationaryBest = Math.max(...stances.map((row) => row.energy));
        // b) taken hold of where they stand, then walked anywhere holding it, the pointer as far as it goes
        const walks = [];
        for (const distance of [CLEAR, 25, 40, 50, 60, 70, 80, 100]) for (const degrees of [0, 20, -20, 45, -45]) {
            const body = { x: -distance * Math.cos(radians(degrees)), y: -distance * Math.sin(radians(degrees)) };
            const walked = walkedBack(body, { x: body.x * 1e3, y: body.y * 1e3 });
            walks.push({ to: distance, degrees, lost: !walked, energy: walked ? solveSling(SLING_BODY, walked.state.pouch).energy : 0 });
        }
        const walkedBest = Math.max(...walks.map((row) => row.energy));
        // c) the real gesture: drawn fully standing still, and the same hold then walked back 40 px: the same stone
        const release = (walkBack) => {
            const s = gestureSession({ withThink: false });
            s.pointer.down(SLING);
            s.pointer.move(pointAt({ x: -600, y: 0 }));
            s.tick(150);
            if (walkBack) walkPlayer(s, { x: GRAB_STANCE.x - 40, y: GRAB_STANCE.y }, () => s.tick());
            s.tick(60);
            const holding = s.hold.holding;
            s.pointer.up(pointAt({ x: -600, y: 0 }));
            s.step();
            const stone = s.world.getEntity('stone-1');
            const shot = stone && { target: { ...stone.components.movement.target }, speed: stone.components.movement.speed, from: ratio(bodyAt(s).x, 1) };
            s.dispose();
            return { holding, shot };
        };
        const standing = release(false);
        const walkedAway = release(true);
        const sameShot = !!standing.shot && !!walkedAway.shot && near(standing.shot.target, walkedAway.shot.target, 1e-6) && Math.abs(standing.shot.speed - walkedAway.shot.speed) < 1e-6;
        const closest = stances.filter((row) => row.stance === CLEAR && row.degrees === 0)[0];
        evidence.walkingAddsNothing = { limitEnergy: ratio(LIMIT_SHOT.energy, 1), stationaryBest: ratio(stationaryBest, 1), walkedBest: ratio(walkedBest, 1),
            stances: stances.filter((row) => row.degrees === 0).map(({ energy, ...row }) => row), lostWalks: walks.filter((row) => row.lost).length, walks: walks.length,
            gesture: { standing: standing.shot, walkedBack: walkedAway.shot } };
        check(Math.abs(stationaryBest - LIMIT_SHOT.energy) < 1e-6 * LIMIT_SHOT.energy && walks.every((row) => row.energy <= stationaryBest * (1 + 1e-9))
            && stances.filter((row) => row.stance >= 25).every((row) => /fully stretched/.test(row.reason ?? '')) && closest.energy < stationaryBest
            && standing.holding && walkedAway.holding && sameShot && walkedAway.shot.from < standing.shot.from - 30,
            `G79 standing still with the pointer as far as it goes, every stance from 25 px to the edge of reach (three angles) draws the bands to full stretch — the most they hold; right up at the sling (${CLEAR} px, the body just clear of the frame) the arm, reaching out past the body, gets ${closest.throws} px of the full ${ratio(LIMIT_SHOT.distance, 1)}; taken hold of and walked anywhere holding it (${walks.length} walks to 17–100 px behind, five angles; ${evidence.walkingAddsNothing.lostWalks} lose the grip), the bands never hold more than standing still draws; the real gesture drawn fully standing still and the same hold walked 40 px back before letting go make the same stone — walking back adds no energy`,
            json(evidence.walkingAddsNothing));
    }

    // Find the straight-back pointer whose settled hold draws the pouch to `distance`, from `body`.
    const pointerFor = (distance, body = GRAB_BODY) => {
        let lo = 0;
        let hi = 2000;
        for (let i = 0; i < 50; i++) { const mid = (lo + hi) / 2; if (drawnOf(settledAt({ x: -mid, y: 0 }, body)) < distance) lo = mid; else hi = mid; }
        return (lo + hi) / 2;
    };

    // G80 — sensitivity, as it emerges: landing per px of hand and per px of pointer, light to near the bands' limit (reported, not tuned).
    {
        const rows = [];
        for (const share of [0.1, 0.25, 0.5, 0.75, 0.97]) {
            const q = pointerFor(share * LIMIT.draw);
            const at = (p) => { const held = settledAt({ x: -p, y: 0 }); return { held, landing: solveSling(SLING_BODY, held.pouch).distance }; };
            const [a, mid, b] = [at(q - 0.5), at(q), at(q + 0.5)];
            const handMoved = Math.hypot(b.held.hand.x - a.held.hand.x, b.held.hand.y - a.held.hand.y);
            rows.push({ draw: `${Math.round(share * 100)}%`, pouch: ratio(drawnOf(mid.held), 1), pointerFromBody: ratio(q + GRAB_BODY.x, 1), throws: ratio(mid.landing, 1), strain: ratio(strainOf(mid.held), 2),
                landingPerPxOfPointer: ratio(b.landing - a.landing, 2), landingPerPxOfHand: ratio((b.landing - a.landing) / handMoved, 2), handPerPxOfPointer: ratio(handMoved, 3), reason: mid.held.reason });
        }
        evidence.sensitivityByDraw = rows;
        check(rows.every((row, i) => i === 0 || row.strain > rows[i - 1].strain) && rows[0].strain < 0.05 && rows.at(-1).strain > 0.6
            && rows.every((row) => row.landingPerPxOfHand <= GAIN_BOUND + 1e-6) && rows.at(-1).landingPerPxOfPointer < 0.25 * rows[2].landingPerPxOfPointer
            && rows.every((row) => !/fully stretched/.test(row.reason ?? '')),
            `G80 standing where they took hold and drawing straight back, the hold resolves (reported, not tuned): ${rows.map((row) => `${row.draw} of the bands' limit — ${row.throws} px throw, strain ${Math.round(row.strain * 100)}%, ${row.landingPerPxOfHand} px of landing per px of hand and ${row.landingPerPxOfPointer} per px of pointer`).join('; ')}; the hand's own sensitivity rises with the bands' geometry (never above their bound of ${GAIN_BOUND.toFixed(2)}), while under high tension each px of pointer moves the landing ever less — the arm, not a mouse scale, gives the fine control`,
            json(rows));
    }

    // G81 — the natural throw envelope, and where each bell falls in it (classified, not moved).
    {
        const minimum = solveFor({ x: THRESHOLD, y: 0 });
        const comfortablePointer = (() => { let lo = 0; let hi = 2000; for (let i = 0; i < 50; i++) { const mid = (lo + hi) / 2; if (strainOf(settledAt({ x: -mid, y: 0 })) < 0.5) lo = mid; else hi = mid; } return lo; })();
        const comfortable = solveSling(SLING_BODY, settledAt({ x: -comfortablePointer, y: 0 }).pouch).distance;
        const classify = (strainNatural, strainBest) => (strainNatural === null && strainBest === null ? 'unreachable' : strainNatural !== null && strainNatural <= 0.5 ? 'naturally reachable' : 'marginal');
        const targets = [...BELL_IDS, 'drum-1', 'banner-1'].map((id) => {
            const target = position(id);
            const pull = pullFor(target);
            const pouch = { x: -pull.x, y: -pull.y };
            const within = solveSling(SLING_BODY, pouch).bands.every((band) => band.extension <= LIMIT.extension + 1e-9);
            const byStance = [CLEAR, 25, 30, 35, REACH - 1].map((distance) => {
                const held = within ? heldFor(pouch, stanceFor(pouch, distance)) : null;
                return { stance: distance, strain: held ? ratio(held.strain) : null, pointerLead: held ? ratio(Math.hypot(held.request.x - held.hand.x, held.request.y - held.hand.y), 1) : null };
            });
            const natural = byStance.find((row) => row.stance === 0.75 * REACH);
            const best = byStance.filter((row) => row.strain !== null).sort((a, b) => a.strain - b.strain)[0] ?? null;
            // Proved by the hold itself: settled from the natural stance at the planned pointer, it lands on the target.
            const plan = within ? heldPlan(pull) : null;
            const settled = plan?.request ? solveSling(SLING_BODY, settledAt(plan.request, plan.body).pouch).landing : null;
            const radius = getEntityDefinition(MAP.entities.find((entry) => entry.id === id).definition).create({ x: 0, y: 0 }).components.renderable.radius ?? 0;
            return { id, distance: ratio(Math.hypot(target.x - SLING.x, target.y - SLING.y), 1), angle: ratio(deg({ x: target.x - SLING.x, y: target.y - SLING.y }), 1),
                draw: ratio(Math.hypot(pouch.x, pouch.y), 1), withinBands: within, byStance, landsOn: !!settled && Math.hypot(settled.x - target.x, settled.y - target.y) < Math.max(1, radius / 4),
                class: within ? classify(natural?.strain ?? null, best?.strain ?? null) : 'unreachable', bestStance: best?.stance ?? null };
        });
        const bells = targets.filter((row) => BELL_IDS.includes(row.id));
        evidence.throwEnvelope = { minimumUseful: { draw: ratio(THRESHOLD, 2), throws: ratio(minimum.distance, 1) }, comfortable: { upToThrow: ratio(comfortable, 1), pointerFromBody: ratio(comfortablePointer + GRAB_BODY.x, 1) },
            maximum: ratio(LIMIT_SHOT.distance, 1), targets };
        check(bells.every((row) => row.withinBands && row.landsOn && row.class !== 'unreachable') && Math.abs(minimum.distance - minimum.clearance) < 1e-6
            && comfortable > minimum.distance && comfortable < LIMIT_SHOT.distance,
            `G81 the natural throw envelope at the reconciled scale: the least shot that releases is ${minimum.distance.toFixed(0)} px (the stone just clearing the frame, ${THRESHOLD.toFixed(1)} px of draw); comfortable — the arm spending at most half its strength, from where the player takes hold — up to ${comfortable.toFixed(0)} px; heavy beyond that, to the bands' full ${LIMIT_SHOT.distance.toFixed(0)} px. ${bells.map((row) => `${row.id} (${row.distance} px at ${row.angle}°): ${row.class}, ${Math.round(row.byStance.find((s) => s.stance === 0.75 * REACH).strain * 100)}% strain from ${0.75 * REACH} px`).join('; ')} — each proved by the settled hold landing on it; ${targets.filter((row) => !BELL_IDS.includes(row.id)).map((row) => `${row.id} (not a target) ${row.class}`).join(', ')}`,
            json(evidence.throwEnvelope));
    }

    // ---- loaded direction: a loaded sling turns only as freely as its load allows ----------------
    // Which way an offset lies around the sling (aroundSling: 0 straight back), the turn from one bearing to another,
    // a point at a bearing and a distance from the sling's centre.
    const turnOf = (from, to) => ((to - from + 540) % 360) - 180;
    const polarAt = (degrees, r) => ({ x: -r * Math.cos(radians(degrees)), y: r * Math.sin(radians(degrees)) });
    const yieldOf = (state, body = GRAB_BODY) => holdTurning(SLING_BODY, state, body, PROPS).yield;
    const inBands = (pouch) => solveSling(SLING_BODY, pouch).bands.every((band) => band.extension <= LIMIT.extension + 1e-9);
    // A settled hold with the arm spending `strain` of its strength, drawn along `degrees` from where the player
    // stands: the pouch drawn straight along that line (within the bands) until the arm, at that reach, holds that
    // share — and the pointer where it holds it there (heldFor).
    function loadedAt(strain, degrees, body = GRAB_BODY) {
        let lo = 0;
        let hi = LIMIT.draw;
        for (let i = 0; i < 60; i++) {
            const mid = (lo + hi) / 2;
            const held = inBands(polarAt(degrees, mid)) ? heldFor(polarAt(degrees, mid), body) : null;
            if (held && held.strain < strain) lo = mid; else hi = mid;
        }
        const pouch = polarAt(degrees, lo);
        const held = heldFor(pouch, body);
        return { hand: held.hand, pouch, carry: 0, request: held.request, strain: held.strain };
    }
    // The pointer swung round the sling by `degrees` from where it holds `start`, at the same distance from the sling.
    const swung = (start, degrees) => polarAt(aroundSling(start.request) + degrees, Math.hypot(start.request.x, start.request.y));
    // A held pull from `start`, with the pointer at requestAt(frame) each 1/60 s frame: one row per frame.
    function turnTrace(start, requestAt, frames, body = GRAB_BODY) {
        let state = { hand: start.hand, pouch: start.pouch, carry: 0 };
        const rows = [];
        for (let f = 1; f <= frames; f++) {
            const request = requestAt(f);
            state = hold(state, request, 1 / 60, body);
            const s = solveSling(SLING_BODY, state.pouch);
            rows.push({ f, request: aroundSling(request), hand: aroundSling(state.hand), pouch: aroundSling(state.pouch), delta: turnOf(aroundSling(state.pouch), aroundSling(request)),
                tension: s.pullStrength, energy: s.energy, throws: s.distance, landing: s.landing, yield: yieldOf(state, body), status: state.status, reason: state.reason, state });
        }
        return rows;
    }
    // How far a trace has turned towards where it ends up: the first time (s) by which `share` of that turn is made.
    const turnedBy = (start, rows, share) => {
        const total = turnOf(aroundSling(start.pouch), rows.at(-1).pouch);
        const row = rows.find((r) => turnOf(aroundSling(start.pouch), r.pouch) / total >= share);
        return row ? row.f / 60 : null;
    };
    const HEAVY = loadedAt(0.7, 0);                  // drawn hard straight back where the player takes hold (≈ 336 px)
    const LIGHT = loadedAt(0.03, 0);                 // barely drawn

    // G82 — the pointer request stays immediate; a loaded sling trails a fast sweep, and THINK trails with it; nothing else is touched.
    {
        const rt = gestureSession();
        let locks = 0;
        const requestPointerLock = Element.prototype.requestPointerLock;
        Element.prototype.requestPointerLock = function lock(...args) { locks++; return requestPointerLock?.apply(this, args); };
        try {
            const worldBefore = json(serializeWorld(rt.world));
            const intentsBefore = rt.intents.length;
            // One frame of the page: the pointer where it is asked to be, the hold resolved, THINK drawn.
            const frame = (offset) => {
                rt.pointer.move(pointAt(offset));
                rt.tick();
                rt.think.draw();
                const f = rt.think.frame;
                const request = rt.hold.pointerRequest();
                const pouch = rt.hold.resolvedPouch();
                // which way THINK's guide has the sling drawn (opposite its landing), against which way the pointer asks it drawn
                const guideDrawn = f.landing && aroundSling({ x: SLING.x - f.landing.world.x, y: SLING.y - f.landing.world.y });
                return { request: aroundSling(request), immediate: near(request, offset, 1e-9), pouch: aroundSling(pouch), guided: !!f.landing,
                    thinkIsPouch: near(f.solution.pouch, pouch, 0) && (!f.landing || json(f.landing.world) === json(solveSling(SLING_BODY, pouch).landing)),
                    guideBehindPointer: f.landing ? turnOf(aroundSling(request), guideDrawn) : 0, throws: f.solution.distance, yield: f.turning.yield };
            };
            const sweep = (from, frames, settle) => {
                const rows = [];
                for (let i = 0; i < 120; i++) frame(from.request);
                for (let i = 1; i <= frames + settle; i++) rows.push(frame(swung(from, (60 * Math.min(i, frames)) / frames)));
                return rows;
            };
            // a) lightly held, a quick 60° sweep (0.1 s) is followed at once
            rt.pointer.down(SLING);
            const light = sweep(LIGHT, 6, 6);
            rt.pointer.cancel();
            const lightBy = (frameIndex) => turnOf(aroundSling(LIGHT.pouch), light[frameIndex].pouch) / turnOf(aroundSling(LIGHT.pouch), light.at(-1).pouch);
            // b) drawn hard, the same quick sweep runs far ahead of the loaded sling
            rt.pointer.down(SLING);
            const heavy = sweep(HEAVY, 6, 30);
            const afterSweep = heavy.slice(6);
            const trailing = afterSweep.filter((row) => Math.abs(turnOf(row.pouch, row.request)) > 30).length;
            const facts = {
                light: { yield: ratio(yieldOf(LIGHT), 3), turnedByEndOfSweep: ratio(lightBy(5), 2), turnedAfterThreeMore: ratio(lightBy(8), 2) },
                heavy: { yield: ratio(yieldOf(HEAVY), 3), throwsBefore: ratio(solveSling(SLING_BODY, HEAVY.pouch).distance, 0), pouchTurnedByEndOfSweep: ratio(turnOf(aroundSling(HEAVY.pouch), heavy[5].pouch), 1),
                    requestTurned: ratio(turnOf(aroundSling(HEAVY.request), heavy[5].request), 1), framesStillMoreThan30Behind: trailing, mostApart: ratio(Math.max(...heavy.map((row) => Math.abs(turnOf(row.pouch, row.request)))), 1),
                    guideMostAwayFromPointer: ratio(Math.max(...heavy.map((row) => Math.abs(row.guideBehindPointer))), 1), leastThrow: ratio(Math.min(...heavy.map((row) => row.throws)), 0) },
                everyFrame: { immediate: [...light, ...heavy].every((row) => row.immediate), thinkIsPouch: [...light, ...heavy].every((row) => row.thinkIsPouch), guided: [...light, ...heavy].every((row) => row.guided) },
                untouched: { world: json(serializeWorld(rt.world)) === worldBefore, intents: rt.intents.length - intentsBefore, moved: json(rt.play.player.position) !== json(GRAB_STANCE), locks },
            };
            rt.pointer.cancel();
            rt.dispose();
            evidence.loadedSweep = facts;
            check(facts.everyFrame.immediate && facts.everyFrame.thinkIsPouch && facts.everyFrame.guided && facts.light.turnedByEndOfSweep > 0.75 && facts.light.turnedAfterThreeMore > 0.95
                && facts.heavy.requestTurned > 59 && facts.heavy.pouchTurnedByEndOfSweep < 10 && facts.heavy.framesStillMoreThan30Behind >= 10 && facts.heavy.guideMostAwayFromPointer > 45
                && facts.untouched.world && facts.untouched.intents === 0 && !facts.untouched.moved && facts.untouched.locks === 0,
                `G82 on the real page the pointer's request is exactly the pointer in every frame (never smoothed, delayed or moved); lightly held (the turn's yield ${facts.light.yield}), a quick 60° sweep of the pointer (0.1 s) is followed at once — ${Math.round(facts.light.turnedByEndOfSweep * 100)}% of the turn made by the end of the sweep; drawn hard (${facts.heavy.throwsBefore} px, yield ${facts.heavy.yield}), the same sweep runs ahead of the loaded sling — the pointer has turned ${facts.heavy.requestTurned}° while the pouch has turned ${facts.heavy.pouchTurnedByEndOfSweep}°, and it stays more than 30° behind for ${facts.heavy.framesStillMoreThan30Behind} more frames (up to ${facts.heavy.mostApart}° apart); THINK draws the resolved sling every frame, so its guide disagrees with the pointer by up to ${facts.heavy.guideMostAwayFromPointer}°; the World is untouched (no Intent, no move, no pointer lock)`,
                json(facts));
        } finally {
            Element.prototype.requestPointerLock = requestPointerLock;
        }
    }

    // G83 — unloaded it turns freely; the more it carries, the less it turns in the same time — continuously, with no stages; along the line nothing changed.
    {
        // a) the turn's yield along a straight draw, rest to the bands' limit (the settled hold at each draw)
        const ladder = [];
        for (let i = 0; i <= 396; i++) {
            const pouch = { x: -Math.min(LIMIT.draw, i / 10), y: 0 };
            const held = heldFor(pouch, GRAB_BODY);
            if (held) ladder.push({ draw: i / 10, yield: yieldOf({ hand: held.hand, pouch }), strain: held.strain });
        }
        const steps = ladder.slice(1).map((row, i) => ladder[i].yield - row.yield);
        // b) the same request — the pointer swung 30° round the sling — over the same 0.1 s, from holds carrying more and more
        const loads = [0.02, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75];
        const equalTime = loads.map((strain) => {
            const start = loadedAt(strain, 0);
            const rows = turnTrace(start, () => swung(start, 30), 6);
            const whole = turnOf(aroundSling(start.pouch), aroundSling(settleHold(SLING_BODY, swung(start, 30), GRAB_BODY, PROPS).pouch));
            const turned = turnOf(aroundSling(start.pouch), rows.at(-1).pouch);
            return { strain, throws: ratio(solveSling(SLING_BODY, start.pouch).distance, 0), yield: ratio(yieldOf(start), 3), turnedIn100ms: ratio(turned, 2), ofItsTurn: turned / whole };
        });
        // c) along the line the hand moves exactly as before: a straight draw's every step is the arm's pull less the bands' load, at the hand's speed
        let worstAlong = 0;
        for (const pointer of [12, 40, 90, 160, 400]) {
            let state = restingHold();
            for (let i = 0; i < 240; i++) {
                const next = advanceHold(SLING_BODY, state, { x: -pointer, y: 0 }, GRAB_BODY, HOLD_STEP, PROPS);
                const load = GOBLIN_BELL.gripStiffness * (state.pouch.x - state.hand.x);
                const gap = Math.abs(-pointer - state.hand.x);
                const pull = gap > 0 ? -armStrength(state.hand, GRAB_BODY, { x: -1, y: 0 }, PROPS) * (gap / (gap + REACH)) : 0;
                worstAlong = Math.max(worstAlong, Math.abs(next.hand.x - (state.hand.x + (pull + load) * (GOBLIN_BELL.handSpeed * HOLD_STEP) / GOBLIN_BELL.handStrength)), Math.abs(next.hand.y));
                state = next;
            }
        }
        evidence.turnYield = { ladder: ladder.filter((row, i) => i % 40 === 0 || i === ladder.length - 1).map((row) => ({ draw: row.draw, yield: ratio(row.yield, 3), strain: ratio(row.strain, 2) })), largestYieldStep: ratio(Math.max(...steps), 4),
            equalTime: equalTime.map((row) => ({ ...row, ofItsTurn: ratio(row.ofItsTurn, 3) })), worstAlong };
        // A turn all but made in the 0.1 s (99%) counts as made: near rest the arm's own pull, not the load, sets the last of it.
        const made = (row) => Math.min(0.99, row.ofItsTurn);
        check(ladder[0].yield === 1 && steps.every((step) => step > 0) && Math.max(...steps) < 0.01 && ladder.at(-1).yield < 1e-6
            && equalTime.every((row, i) => i === 0 || made(row) <= made(equalTime[i - 1])) && equalTime[0].ofItsTurn > 0.99 && equalTime.at(-1).ofItsTurn < 0.1
            && equalTime.slice(1).every((row, i) => equalTime[i].ofItsTurn - row.ofItsTurn < 0.15)
            && worstAlong < 1e-9,
            `G83 the loaded sling's turn yields continuously with what it carries: drawn straight back from rest to the bands' limit, its yield (the arm's spare share × the bands' spare share) falls from 1 to 0 in ${ladder.length - 1} steps of 0.1 px, strictly, never by more than ${evidence.turnYield.largestYieldStep} a step — no stages; the same request (the pointer swung 30° round the sling from straight back) over the same 0.1 s makes all of a barely drawn sling's turn and ever less of it the more it carries — ${equalTime.map((row) => `${Math.round(row.strain * 100)}% strain (${row.throws} px): ${Math.round(row.ofItsTurn * 100)}%`).join(', ')}; along the line nothing changed: every step of a straight draw is still the arm's pull less the bands' load at the hand's speed (to ${worstAlong.toExponential(0)} px)`,
            json(evidence.turnYield));
    }

    // G84 — the loaded pull's history matters while it moves, and only the requests and the time decide it: fast and slow sweeps differ, then meet.
    {
        const final = swung(HEAVY, 60);
        // a) a fast sweep (0.1 s) and a slow one (1.5 s) to the same pointer, then held there
        const fast = turnTrace(HEAVY, (f) => swung(HEAVY, 60 * Math.min(1, f / 6)), 60 * 14);
        const slow = turnTrace(HEAVY, (f) => swung(HEAVY, 60 * Math.min(1, f / 90)), 60 * 14);
        const apartAt = (seconds) => ratio(Math.abs(turnOf(fast[seconds * 60 - 1].pouch, slow[seconds * 60 - 1].pouch)), 2);
        const met = Math.max(Math.hypot(fast.at(-1).state.pouch.x - slow.at(-1).state.pouch.x, fast.at(-1).state.pouch.y - slow.at(-1).state.pouch.y), Math.hypot(fast.at(-1).state.hand.x - slow.at(-1).state.hand.x, fast.at(-1).state.hand.y - slow.at(-1).state.hand.y));
        const settled = settleHold(SLING_BODY, final, GRAB_BODY, PROPS);
        const toSettled = Math.hypot(fast.at(-1).state.pouch.x - settled.pouch.x, fast.at(-1).state.pouch.y - settled.pouch.y);
        // b) the same requests at the same times replay byte-identically, however the time is cut into frames
        const replay = (dt, seconds) => {
            let state = { hand: HEAVY.hand, pouch: HEAVY.pouch, carry: 0 };
            // the pointer moves every 1/20 s (so every cut sees the same requests at the same times)
            for (let k = 0; k < Math.round(seconds / dt); k++) state = hold(state, swung(HEAVY, 60 * Math.min(1, (Math.floor(k * dt * 20 + 1e-9) + 1) / 10)), dt);
            return state;
        };
        const cuts = [1 / 240, 1 / 60, 1 / 20].map((dt) => json(replay(dt, 1)));
        const again = turnTrace(HEAVY, (f) => swung(HEAVY, 60 * Math.min(1, f / 6)), 120);
        const sameHistory = json(again.map((row) => row.state)) === json(fast.slice(0, 120).map((row) => row.state));
        // c) on the real page, pointer events between frames change nothing: only where the pointer is when the hold resolves counts
        const page = (extra) => {
            const rt = gestureSession({ withThink: false });
            rt.pointer.down(SLING);
            for (let i = 0; i < 120; i++) { rt.pointer.move(pointAt(HEAVY.request)); rt.tick(); }
            const history = [];
            for (let i = 1; i <= 40; i++) {
                if (extra) { rt.pointer.move(pointAt({ x: 90, y: -200 })); rt.pointer.move(pointAt(swung(HEAVY, -50))); }
                rt.pointer.move(pointAt(swung(HEAVY, 60 * Math.min(1, i / 6))));
                rt.tick();
                history.push(json(rt.hold.resolvedPouch()));
            }
            rt.pointer.cancel();
            rt.dispose();
            return history.join('|');
        };
        const facts = { apart: { at025: apartAt(0.25), at05: apartAt(0.5), at1: apartAt(1) }, metAfter14s: met, fromTheSettledHold: toSettled, cutsAgree: cuts.every((cut) => cut === cuts[0]), sameHistory, pageEventsIrrelevant: page(false) === page(true) };
        evidence.fastSlow = facts;
        check(facts.apart.at025 > 5 && facts.apart.at05 > 5 && met < 1e-6 && toSettled < 1e-6 && facts.cutsAgree && sameHistory && facts.pageEventsIrrelevant,
            `G84 from the same hard draw, the pointer swept 60° round the sling fast (0.1 s) or slowly (1.5 s) to the same place makes two different pulls while they move — ${facts.apart.at025}° apart after 0.25 s, ${facts.apart.at05}° after 0.5 s — that meet when held (${met.toExponential(0)} px apart after 14 s, at the hold that pointer settles to); the same requests at the same times replay byte-identically, whether the time is cut into 1/240, 1/60 or 1/20 s frames; on the real page, extra pointer events between frames change nothing`,
            json(facts));
    }

    // G85 — letting go mid-turn commits the sling where it has turned to, at that instant: not the pointer's direction, and without waiting.
    {
        const rt = gestureSession();
        rt.pointer.down(SLING);
        for (let i = 0; i < 120; i++) { rt.pointer.move(pointAt(HEAVY.request)); rt.tick(); }
        const final = swung(HEAVY, 60);
        for (let i = 1; i <= 10; i++) { rt.pointer.move(pointAt(swung(HEAVY, 60 * Math.min(1, i / 6)))); rt.tick(); }
        rt.think.draw();
        const drawn = rt.think.frame;
        const resolved = rt.hold.resolvedPouch();
        const midTurn = { pouch: aroundSling(resolved), request: aroundSling(rt.hold.pointerRequest()) };
        const intentsBefore = rt.intents.length;
        rt.pointer.up(pointAt(final));
        const sent = rt.intents.slice(intentsBefore);
        rt.step();
        const stone = rt.world.getEntity('stone-1');
        const settled = solveSling(SLING_BODY, settleHold(SLING_BODY, final, GRAB_BODY, PROPS).pouch);
        const target = stone && stone.components.movement.target;
        untilReady(rt);
        const resolution = rt.resolved().filter((entry) => entry.trigger !== 'time').map((entry) => [entry.momentId, entry.outcome]);
        const facts = {
            midTurn: { pouch: ratio(midTurn.pouch, 1), request: ratio(midTurn.request, 1), stillToTurn: ratio(turnOf(midTurn.pouch, midTurn.request), 1) },
            committed: sent.length === 1 && json(sent[0].pouch) === json(resolved), stoneIsGuide: !!target && json(target) === json(drawn.landing.world),
            stoneIsResolved: !!target && json(target) === json(solveSling(SLING_BODY, resolved).landing),
            awayFromSettled: target ? ratio(Math.hypot(target.x - settled.landing.x, target.y - settled.landing.y), 1) : null,
            stoneOnNextStep: !!stone, resolution,
        };
        rt.dispose();
        evidence.releaseMidTurn = facts;
        check(facts.midTurn.stillToTurn > 20 && facts.committed && facts.stoneIsGuide && facts.stoneIsResolved && facts.awayFromSettled > 40 && facts.stoneOnNextStep
            && resolution.filter(([id]) => id === 'stone-lands').length === 1 && !resolution.some(([id]) => id === 'stone-blocked'),
            `G85 letting go a sixth of a second into a fast 60° sweep, while the loaded sling is still ${facts.midTurn.stillToTurn}° behind the pointer, commits the sling where it has turned to at that instant: the release Intent carries the resolved pouch, the stone flies to exactly where THINK's guide pointed — ${facts.awayFromSettled} px from where the sling would land had it been allowed to settle at the pointer — on the very next World step (no waiting), and the World resolves it once, as ever (R3)`,
            json(facts));
    }

    // G86 — no free energy from turning: circling the pointer never draws the sling harder than holding it still at that distance.
    {
        // The stationary hold for a pointer at `request` from `body`, found directly: the pouch whose held pull (heldFor:
        // the hand where it holds that pouch, the pointer where it holds that hand) asks exactly `request` — Newton's
        // method from `guess`, in steps of at most 2 px. null where no such hold lies within the bands.
        const stationaryFor = (request, body, guess) => {
            let pouch = { ...guess };
            for (let i = 0; i < 60; i++) {
                const held = inBands(pouch) ? heldFor(pouch, body) : null;
                if (!held) return null;
                const error = { x: held.request.x - request.x, y: held.request.y - request.y };
                if (Math.hypot(error.x, error.y) < 1e-9) return { pouch, energy: solveSling(SLING_BODY, pouch).energy };
                const h = 1e-6;
                const ax = heldFor({ x: pouch.x + h, y: pouch.y }, body)?.request;
                const ay = heldFor({ x: pouch.x, y: pouch.y + h }, body)?.request;
                if (!ax || !ay) return null;
                const j = [[(ax.x - held.request.x) / h, (ay.x - held.request.x) / h], [(ax.y - held.request.y) / h, (ay.y - held.request.y) / h]];
                const det = j[0][0] * j[1][1] - j[0][1] * j[1][0];
                const step = { x: -(j[1][1] * error.x - j[0][1] * error.y) / det, y: -(-j[1][0] * error.x + j[0][0] * error.y) / det };
                const size = Math.hypot(step.x, step.y);
                pouch = { x: pouch.x + (step.x * Math.min(1, 2 / size)), y: pouch.y + (step.y * Math.min(1, 2 / size)) };
            }
            return null;
        };
        // The most a stationary hold within the bands draws with the pointer `distance` from the sling, anywhere round
        // it: from straight back outwards each way in 1° steps (each hold found from the last), then refined.
        const stationaryBest = (distance, body) => {
            let best = null;
            for (const side of [1, -1]) {
                let guess = polarAt(0, Math.min(LIMIT.draw - 1, distance / 4));
                for (let degrees = 0; Math.abs(degrees) <= 88; degrees += side) {
                    const found = stationaryFor(polarAt(degrees, distance), body, guess);
                    if (!found) break;
                    guess = found.pouch;
                    if (!best || found.energy > best.energy) best = { ...found, degrees };
                }
            }
            let lo = best.degrees - 1;
            let hi = best.degrees + 1;
            const at = (degrees) => stationaryFor(polarAt(degrees, distance), body, best.pouch)?.energy ?? 0;
            for (let i = 0; i < 40; i++) { const a = hi - 0.618 * (hi - lo); const b = lo + 0.618 * (hi - lo); if (at(a) >= at(b)) hi = b; else lo = a; }
            const refined = at((lo + hi) / 2);
            // the model's own settled hold there confirms it
            const settled = solveSling(SLING_BODY, settleHold(SLING_BODY, polarAt(best.degrees, distance), body, PROPS).pouch).energy;
            return { energy: Math.max(best.energy, refined), degrees: best.degrees, confirmed: Math.abs(settled - best.energy) / best.energy };
        };
        const rows = [];
        const cases = [[GRAB_BODY, 60], [GRAB_BODY, 100], [GRAB_BODY, 140], [{ x: -25, y: 12 }, 60], [{ x: -25, y: 12 }, 100]];
        for (const [body, distance] of cases) {
            const best = stationaryBest(distance, body);
            for (const [hz, amplitude] of [[0.5, 50], [2, 50], [6, 45], [6, 80]]) {
                let state = { ...settleHold(SLING_BODY, polarAt(0, distance), body, PROPS), carry: 0 };
                let most = 0;
                const frames = Math.round(180 / hz);
                for (let f = 1; f <= frames; f++) {
                    state = hold(state, polarAt(amplitude * Math.sin((2 * Math.PI * hz * f) / 60), distance), 1 / 60, body);
                    most = Math.max(most, solveSling(SLING_BODY, state.pouch).energy);
                }
                rows.push({ body: `${body.x},${body.y}`, distance, hz, amplitude, best: ratio(best.energy, 1), bestAt: best.degrees, confirmed: best.confirmed, most: ratio(most, 1), over: most / best.energy - 1 });
            }
        }
        // At the bands' limit (the pointer 220 px out): circling never passes it.
        let atLimit = 0;
        for (const [hz, amplitude] of [[0.5, 50], [6, 80]]) {
            let state = { ...settleHold(SLING_BODY, polarAt(0, 220), GRAB_BODY, PROPS), carry: 0 };
            for (let f = 1; f <= Math.round(120 / hz); f++) { state = hold(state, polarAt(amplitude * Math.sin((2 * Math.PI * hz * f) / 60), 220), 1 / 60); atLimit = Math.max(atLimit, solveSling(SLING_BODY, state.pouch).energy); }
        }
        // And circling leaves nothing stored: circled, then held still, it settles where holding the pointer there settles.
        const last = polarAt(20, 90);
        let circled = { ...settleHold(SLING_BODY, polarAt(0, 90), GRAB_BODY, PROPS), carry: 0 };
        for (let f = 1; f <= 120; f++) circled = hold(circled, polarAt(50 * Math.sin((2 * Math.PI * 2 * f) / 60), 90), 1 / 60);
        for (let f = 0; f < 900; f++) circled = hold(circled, last, 1 / 60);
        const still = solveSling(SLING_BODY, settleHold(SLING_BODY, last, GRAB_BODY, PROPS).pouch).energy;
        const leftAfter = Math.abs(solveSling(SLING_BODY, circled.pouch).energy - still) / still;
        const worstOver = Math.max(...rows.map((row) => row.over));
        evidence.circling = { worstOverStationary: worstOver, atLimit: ratio(atLimit, 3), leftAfter, rows: rows.map((row) => ({ ...row, over: ratio(row.over, 6), confirmed: ratio(row.confirmed, 9) })) };
        check(rows.every((row) => row.confirmed < 1e-6) && worstOver <= 1e-9 && atLimit <= LIMIT_SHOT.energy * (1 + 1e-9) && leftAfter < 1e-6,
            `G86 circling the pointer round the sling (±45–80° at 0.5–6 circles a second, 60–140 px from it, from where the player takes hold and from a stance off to one side) never draws the bands harder than holding the pointer still somewhere at that distance (at most ${(worstOver * 100).toFixed(4)}% against the best stationary hold, found directly and confirmed by the model's own settled hold); with the pointer 220 px out it never passes the bands' limit; circled and then held still, it settles where holding the pointer there settles (${leftAfter.toExponential(0)}) — turning stores nothing; the throw stays the bands' resolved stretch`,
            json(evidence.circling));
    }

    // G87 — relaxing restores directional freedom: let some go, swing it round, draw again is quicker than swinging it drawn — not scripted, the same hold.
    {
        const start = { ...settleHold(SLING_BODY, polarAt(-20, 140), GRAB_BODY, PROPS), carry: 0 };
        const target = settleHold(SLING_BODY, polarAt(20, 140), GRAB_BODY, PROPS);
        const goal = { angle: aroundSling(target.pouch), energy: solveSling(SLING_BODY, target.pouch).energy };
        const doneAt = (requestAt) => {
            let state = start;
            for (let f = 1; f <= 600; f++) {
                state = hold(state, requestAt(f), 1 / 60);
                if (Math.abs(turnOf(aroundSling(state.pouch), goal.angle)) < 1 && solveSling(SLING_BODY, state.pouch).energy > 0.97 * goal.energy) return f / 60;
            }
            return null;
        };
        const swept = [0, 0.15, 0.3, 0.6].map((seconds) => ({ seconds, done: doneAt((f) => polarAt(-20 + 40 * Math.min(1, seconds ? f / (seconds * 60) : 1), 140)) }));
        const relaxedFirst = [];
        for (const inTo of [20, 40]) for (const relax of [0.05, 0.1]) {
            const a = Math.round(relax * 60);
            relaxedFirst.push({ inTo, relax, done: doneAt((f) => (f <= a ? polarAt(-20, inTo) : f <= a + 9 ? polarAt(-20 + (40 * (f - a)) / 9, inTo) : polarAt(20, 140))) });
        }
        const heavyYield = yieldOf(start);
        let eased = start;
        for (let f = 0; f < 6; f++) eased = hold(eased, polarAt(-20, 40), 1 / 60);
        const facts = { strain: ratio(strainOf(start), 2), throws: ratio(solveSling(SLING_BODY, start.pouch).distance, 0), heavyYield: ratio(heavyYield, 3), yieldAfterEasing: ratio(yieldOf(eased), 3), swept, relaxedFirst };
        evidence.relaxToTurn = facts;
        const fastestSwept = Math.min(...swept.map((row) => row.done ?? Infinity));
        const fastestRelaxed = Math.min(...relaxedFirst.map((row) => row.done ?? Infinity));
        check(swept.every((row) => row.done !== null) && relaxedFirst.every((row) => row.done !== null) && fastestRelaxed < fastestSwept / 3 && facts.yieldAfterEasing > 5 * facts.heavyYield,
            `G87 drawn hard (${facts.throws} px, ${Math.round(facts.strain * 100)}% strain, yield ${facts.heavyYield}) at −20°, the sling takes ${fastestSwept.toFixed(2)}–${Math.max(...swept.map((row) => row.done)).toFixed(2)} s to come round to +20° at the same draw when the pointer is swept there drawn; let some go first (the pointer in to 20–40 px for 0.05–0.1 s: the yield rises to ${facts.yieldAfterEasing}), swing it round and draw again, and it is there in ${fastestRelaxed.toFixed(2)}–${Math.max(...relaxedFirst.map((row) => row.done)).toFixed(2)} s — the same hold, nothing scripted: relaxing is simply what frees it`,
            json(facts));
    }

    // G88 — possibility still rules while it turns; STOP clears it; nothing is the World's before letting go; the World's flight after it is unchanged.
    {
        // a) turning hard against the frame and beyond reach: never an impossible hold, never past the bands' limit
        const push = gestureSession();
        push.pointer.down(SLING);
        for (let i = 0; i < 120; i++) { push.pointer.move(pointAt(HEAVY.request)); push.tick(); }
        const pushedRows = [];
        for (const [degrees, distance] of [[120, 160], [180, 160], [-150, 400], [90, 600]]) {
            push.pointer.move(pointAt(polarAt(degrees, distance)));
            pushedRows.push(...heldFrames(push, 45));
        }
        const pushed = { frames: pushedRows.length, possible: neverImpossible(pushedRows), withinBands: pushedRows.every((row) => !row.holding || inBands(row.pouch)), reasons: [...new Set(pushedRows.map((row) => row.reason).filter(Boolean))] };
        push.pointer.cancel();
        push.dispose();
        // b) walking away mid-turn still loses the grip the moment it cannot exist; nothing fires
        const walk = gestureSession();
        const control = session({ kind: 'play', standAt: GRAB_STANCE });
        walk.pointer.down(SLING);
        for (let i = 0; i < 120; i++) { walk.pointer.move(pointAt(HEAVY.request)); walk.tick(); }
        walk.pointer.move(pointAt(swung(HEAVY, 60)));
        for (const r of [walk, control]) r.move(SLING.x - 150, SLING.y + 360);
        const walkRows = heldFrames(walk, 900, null, control);
        const walked = { lost: !walkRows.at(-1).holding, reason: walk.hold.lastBreak?.reason ?? null, possible: neverImpossible(walkRows), samePath: walkRows.every((row) => row.samePlace) };
        walk.pointer.upWhereItWas();
        walk.step(3);
        walked.spawned = walk.spawned();
        walk.dispose();
        control.stop();
        // c) STOP mid-turn clears it; the next PLAY starts at rest. d) Before letting go the World is untouched; after it, R3 as ever.
        const rt = gestureSession();
        const controlRun = session({ kind: 'play', standAt: GRAB_STANCE });
        rt.pointer.down(SLING);
        for (let i = 0; i < 120; i++) { rt.pointer.move(pointAt(HEAVY.request)); rt.tick(); rt.step(); controlRun.step(); }
        for (let i = 1; i <= 20; i++) { rt.pointer.move(pointAt(swung(HEAVY, 60 * Math.min(1, i / 6)))); rt.tick(); rt.step(); controlRun.step(); }
        const beforeRelease = { sameWorld: json(serializeWorld(rt.world)) === json(serializeWorld(controlRun.world)), intent: rt.engine.intentSystem.getIntent('player'), spawned: rt.spawned(), pending: rt.resolver.inspectPending().length };
        rt.play.stop();
        const stopped = { holding: rt.hold.holding, request: rt.hold.pointerRequest(), hand: rt.hold.reachableHand(), pouch: rt.hold.resolvedPouch(), think: rt.think.draw() };
        rt.pointer.upWhereItWas();
        rt.play.start();
        rt.play.loop.stop();
        registerGoblinBellHeldRelease(rt.play.engine.interactionSystem, rt.play.engine.intentSystem);
        Object.assign(rt.play.player.position, GRAB_STANCE);
        rt.pointer.down(SLING);
        const fresh = { pouch: rt.hold.resolvedPouch(), hand: rt.hold.reachableHand() };
        rt.pointer.cancel();
        rt.dispose();
        controlRun.stop();
        const facts = { pushed, walked, beforeRelease: { ...beforeRelease, intent: beforeRelease.intent && beforeRelease.intent.type }, stopped, fresh };
        evidence.turnPossibility = facts;
        const zero = json({ x: 0, y: 0 });
        check(pushed.possible && pushed.withinBands && pushed.reasons.some((reason) => /through the frame|beyond reach/.test(reason))
            && walked.lost && walked.reason === 'out of reach' && walked.possible && walked.samePath && walked.spawned === 0
            && beforeRelease.sameWorld && beforeRelease.intent === null && beforeRelease.spawned === 0 && beforeRelease.pending === 0
            && !stopped.holding && stopped.request === null && stopped.hand === null && stopped.pouch === null && stopped.think === null
            && json(fresh.pouch) === zero && json(fresh.hand) === zero,
            `G88 turning a hard draw does not loosen possibility: swung round against the frame and beyond reach for ${pushed.frames} frames, the arm never passes through the sling, never leaves the body's reach and the bands never pass their limit (${pushed.reasons.join('; ')}); walking away mid-turn loses the grip the moment the hand is out of reach, the player's walk unchanged, nothing fired; before letting go the World is byte-identical to a run with no hold (no Intent, no stone, nothing armed); STOP mid-turn clears the hold, THINK and its request, and the next PLAY starts at rest (the flight and R3 after a mid-turn release: G85)`,
            json(facts));
    }

    // G89 — six traces: load changing how readily the held sling turns (reported).
    {
        // 1–3: the pointer swept 90° round the sling, from 45° one side of straight back to 45° the other, in 0.3 s,
        // from a relaxed, a medium and a high load at −45° (high: the hardest draw the bands allow that far round).
        const aside = (strain) => loadedAt(strain, -45);
        const ninety = (start) => turnTrace(start, (f) => swung(start, 90 * Math.min(1, f / 18)), 240);
        // 4–6: from the hardest straight-back draw (HEAVY), the pointer swung 60° fast (0.08 s), slowly (2 s), or after
        // letting some go first (the pointer in to where the medium hold is, 0.2 s, swung there, drawn back out).
        const MEDIUM = loadedAt(0.3, 0);
        const outAt = Math.hypot(HEAVY.request.x, HEAVY.request.y);
        const inAt = Math.hypot(MEDIUM.request.x, MEDIUM.request.y);
        const from = aroundSling(HEAVY.request);
        const sixty = (seconds) => turnTrace(HEAVY, (f) => swung(HEAVY, 60 * Math.min(1, f / Math.max(1, Math.round(seconds * 60)))), 240);
        const traces = [
            ['relaxed, 90° in 0.3 s', aside(0.03)], ['medium load, 90° in 0.3 s', aside(0.3)], ['high load, 90° in 0.3 s', aside(0.6)],
        ].map(([label, start]) => [label, start, ninety(start)]);
        traces.push(['high load (straight back), fast: 60° in 0.08 s', HEAVY, sixty(0.08)]);
        traces.push(['high load (straight back), slow: 60° in 2 s', HEAVY, sixty(2)]);
        traces.push(['high load (straight back), partly relaxed first', HEAVY, turnTrace(HEAVY, (f) => (f <= 12 ? polarAt(from, inAt) : f <= 30 ? polarAt(from + (60 * (f - 12)) / 18, inAt) : polarAt(from + 60, outAt)), 240)]);
        const report = traces.map(([label, start, rows]) => ({
            label, strain: ratio(start.strain, 2), throws: ratio(solveSling(SLING_BODY, start.pouch).distance, 0), yieldAtStart: ratio(yieldOf(start), 3),
            turned: { at01s: ratio(turnOf(aroundSling(start.pouch), rows[5].pouch), 1), at025s: ratio(turnOf(aroundSling(start.pouch), rows[14].pouch), 1), at05s: ratio(turnOf(aroundSling(start.pouch), rows[29].pouch), 1), at1s: ratio(turnOf(aroundSling(start.pouch), rows[59].pouch), 1), atEnd: ratio(turnOf(aroundSling(start.pouch), rows.at(-1).pouch), 1) },
            half: turnedBy(start, rows, 0.5), ninetyPercent: turnedBy(start, rows, 0.9), mostBehindPointer: ratio(Math.max(...rows.map((row) => Math.abs(row.delta))), 1),
            leastThrow: ratio(Math.min(...rows.map((row) => row.throws)), 0), endThrow: ratio(rows.at(-1).throws, 0),
            frames: rows.filter((row, i) => i < 6 || i % 10 === 9).map((row) => ({ t: ratio(row.f / 60, 3), request: ratio(row.request, 1), hand: ratio(row.hand, 1), pouch: ratio(row.pouch, 1), delta: ratio(row.delta, 1), tension: ratio(row.tension, 0), energy: ratio(row.energy, 0), yield: ratio(row.yield, 3), throws: ratio(row.throws, 0), landing: { x: ratio(row.landing.x, 1), y: ratio(row.landing.y, 1) }, status: row.status })),
        }));
        evidence.turnTraces = report;
        const [relaxed, medium, high, fast, slow, eased] = report;
        check(relaxed.ninetyPercent < medium.ninetyPercent && medium.ninetyPercent < high.ninetyPercent && relaxed.turned.at01s > medium.turned.at01s && medium.turned.at01s > high.turned.at01s
            && relaxed.yieldAtStart > medium.yieldAtStart && medium.yieldAtStart > high.yieldAtStart && high.yieldAtStart > fast.yieldAtStart
            && fast.turned.at01s < 10 && fast.mostBehindPointer > slow.mostBehindPointer + 30 && slow.ninetyPercent > 1.5 && eased.ninetyPercent < fast.ninetyPercent
            && Math.abs(fast.endThrow - slow.endThrow) < 1 && Math.abs(fast.turned.atEnd - slow.turned.atEnd) < 0.5 && fast.leastThrow >= fast.endThrow - 1,
            `G89 six traces (frames in evidence): ${report.map((row) => `${row.label} — from ${row.throws} px (yield ${row.yieldAtStart}): ${row.turned.at01s}° turned after 0.1 s, 90% of its turn by ${row.ninetyPercent?.toFixed(2)} s, up to ${row.mostBehindPointer}° behind the pointer`).join('; ')}`,
            json(report.map(({ frames, ...row }) => row)));
    }

    window.__goblinBellValidation = evidence;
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
