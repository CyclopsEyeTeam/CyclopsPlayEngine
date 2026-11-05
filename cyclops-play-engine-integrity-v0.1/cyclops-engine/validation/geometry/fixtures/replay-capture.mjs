// lab/replay-capture.mjs — deterministic capture replay + contact analysis.
//
// Replays a capture file (lab/captures/*.json, see lab/make-capture.mjs
// and ?capture=movement export) against modes A/B/C with the EXACT
// recorded view rays injected at the recorded ticks through the
// production click path (InputSystem._resolveClick — same code the DOM
// path uses, camera-independent). Measures behavior + contact/clip
// evidence per mode, plus mode-independent per-click context
// (clearance, margin, march diagnosis) from the capture record.
//
// Projection provenance: every mode replays under the Contextual
// Projection mode the capture was produced with (version 2:
// header.modes.project; version 1 legacy captures follow
// captureProjectionProvenance in engine/input.js — no per-click
// projection records => 'off'; records => refused until --project=
// declares it). --project= also overrides a recorded mode, reported as an
// OVERRIDE, never silently. Unsupported versions are refused.
//
// Usage: node lab/replay-capture.mjs <capture.json> [--modes=A,B,C] [--dst=C]
//        [--project=local|face|off]
// Writes lab/results-replay.json (uncommitted scratch).

import { writeFileSync, readFileSync } from 'node:fs';
import { Engine } from '../engine/engine.js';
import { buildWorldFromMapData } from '../engine/serializer.js';
import { ContentRegistry } from '../engine/content.js';
import { registerGameContent, createPlayer, makeSurfaceRegistry } from '../game/content.js';
import { registerGameInteractions } from '../game/interactions.js';
import { resetEntityIds } from '../engine/entity.js';
import { InputSystem, CLICK_MARGIN, replayProjectionMode, CAPTURE_SUPPORTED_VERSIONS } from '../engine/input.js';
import { World } from '../engine/world.js';

const args = process.argv.slice(2);
const capPath = args.find((a) => !a.startsWith('--'));
if (!capPath) {
    console.error('usage: node lab/replay-capture.mjs <capture.json> [--modes=A,B,C] [--dst=C] [--project=local|face|off]');
    process.exit(2);
}
const modesArg = (args.find((a) => a.startsWith('--modes=')) ?? '').slice(8);
const dstArg = (args.find((a) => a.startsWith('--dst=')) ?? '').slice(6);
const projectArg = args.find((a) => a.startsWith('--project='))?.slice(10);
const MODES = { A: {}, B: { chain: 'ahead' }, C: { intent: 'responsive' } };
const ACTIVE = modesArg ? modesArg.split(',').filter((m) => MODES[m]) : ['A', 'B', 'C'];

const cap = JSON.parse(readFileSync(capPath, 'utf8'));
if (!CAPTURE_SUPPORTED_VERSIONS.includes(cap.version) || !Array.isArray(cap.clicks)) {
    throw new Error(`[replay] unsupported capture version ${JSON.stringify(cap.version)} or bad shape (supported: ${CAPTURE_SUPPORTED_VERSIONS.join(', ')})`);
}
const mapName = /^[a-z0-9-]+$/.test(cap.header?.map ?? '') ? cap.header.map : null;
if (!mapName) throw new Error('[replay] bad map in capture header');
const DOC = JSON.parse(readFileSync(new URL(`../game/maps/${mapName}.json`, import.meta.url), 'utf8'));
let PROJ;
try {
    PROJ = replayProjectionMode(cap, projectArg);
} catch (err) {
    console.error(`[replay] projection provenance: ${err.message} (pass --project=local|face|off)`);
    process.exit(2);
}

if (!global.window) global.window = { addEventListener: () => {}, removeEventListener: () => {} };

const round3 = (v) => Math.round(v * 1000) / 1000;
const RADIUS = 0.35;

function mkWorld() {
    resetEntityIds();
    const reg = new ContentRegistry(); registerGameContent(reg);
    return buildWorldFromMapData(JSON.parse(JSON.stringify(DOC)), { entities: reg, surfaces: makeSurfaceRegistry() }, createPlayer);
}

// Actor-clearance audit: the largest actor radius with a free pose at
// (x,y,z), via the REAL pose law (isPoseFree: bounds, collision, actor
// dimensions — the same authority movement steps obey). 1.0+ reads as
// open. Footprint-distance math would count the floor under your feet
// as an obstacle; this does not. Deterministic, bounded (8 bisection
// steps from a 1m probe).
function clearanceRadiusAt(world, player, x, y, z) {
    if (!world.isPoseFree(player, { x, y, z }, 1.0, 0)) {
        let lo = 0.0, hi = 1.0;
        for (let i = 0; i < 8; i++) {
            const mid = (lo + hi) / 2;
            if (world.isPoseFree(player, { x, y, z }, mid, 0)) lo = mid;
            else hi = mid;
        }
        return lo;
    }
    return 1.0;
}

// Mode-independent per-click context from the capture record: what the
// human asked for, geometrically. March diagnosis re-runs from a scratch
// world at the recorded actor pose (same acceptance law as movement).
function clickContext(world, player, rec) {
    const req = rec.requested;
    const out = { seq: rec.seq, accepted: rec.accepted, reason: rec.reason };
    if (!req) return out;
    player.transform.position = { x: rec.actor.x, y: rec.actor.y, z: rec.actor.z };
    const halfH = World.entityHalfHeight(player);
    const reqY = (rec.hit?.position.y ?? 0) + halfH;
    out.reqClear = round3(clearanceRadiusAt(world, player, req.x, reqY, req.z));
    out.insideMargin = out.reqClear < RADIUS;
    out.reqPoseFree = world.isPoseFree(player, { x: req.x, y: reqY, z: req.z }, RADIUS, 0);
    const march = world.resolveFurthestReachable(player, req, { actorRadius: RADIUS });
    out.marchExact = march ? march.exact : null;
    out.marchBoundary = march ? [round3(march.x), round3(march.z)] : null;
    out.actorReqDist = round3(Math.hypot(req.x - rec.actor.x, req.z - rec.actor.z));
    out.resolvedReqDist = rec.resolved ? round3(Math.hypot(rec.resolved.x - req.x, rec.resolved.z - req.z)) : null;
    return out;
}

function replay(mode) {
    const { world, player } = mkWorld();
    const eng = new Engine(world); registerGameInteractions(eng.interactionSystem);
    const start = cap.header?.actorStart ?? DOC.playerSpawn.position;
    player.transform.position = { x: start.x, y: start.y, z: start.z };
    const input = new InputSystem({
        getPlayer: () => world.getEntity('player'),
        world,
        intentSystem: eng.intentSystem,
        interactionSystem: eng.interactionSystem,
        observation: () => {},
        camera: null, canvas: null,
        getCameraTarget: () => world.getEntity('player')?.transform.position ?? { x: 0, y: 0, z: 0 },
    });
    input.destinationMode = dstArg === 'C' ? { method: 'C', budget: null } : null;
    input.projectMode = PROJ.mode; // the capture's projection provenance
    if (mode === 'B') input.chainMode = 'ahead';
    if (mode === 'C') input.intentMode = 'responsive';
    input.movement = eng.movementSystem;
    input.observer = eng.movementSystem.observer;
    let refusals = 0;
    const origTry = world.tryMove.bind(world);
    world.tryMove = (e, pos, r = RADIUS, m = 0) => {
        const ok = origTry(e, pos, r, m);
        if (e.id === player.id && !ok) refusals++;
        return ok;
    };
    const byTick = new Map();
    for (const c of cap.clicks) {
        if (!byTick.has(c.tick)) byTick.set(c.tick, []);
        byTick.get(c.tick).push(c);
    }
    const lastTick = Math.max(...cap.clicks.map((c) => c.tick));
    const end = lastTick + 300;
    let zero = 0, stoppedLive = 0, path = 0, disc = 0, pen = false;
    let slideTicks = 0, minClear = Infinity;
    // Click-freely laws: clip tick = default-radius pose not free after a
    // tick; refused-clear = a refused click whose ground hit is a clear
    // target (support resolves, pose free, surface reachable) within 6 m.
    let clipTicks = 0;
    const refusedClearSeqs = [];
    const clipSeqs = new Set();
    const traj = [{ x: start.x, z: start.z }];
    let prev = { x: start.x, z: start.z }, prevDir = null;
    let wasMoving = false;
    const arrivalTicks = [];
    const visits = [];
    for (let t = 0; t <= end; t++) {
        for (const c of byTick.get(t) ?? []) {
            // Exact recorded ray through the production click path.
            input._resolveClick(
                { origin: { ...c.ray.origin }, direction: { ...c.ray.direction } },
                c.pointer.x, c.pointer.y,
                { left: 0, top: 0, width: c.rect.width ?? 1280, height: c.rect.height ?? 800 },
            );
            const hit = input.lastWorldHit;
            if (!input.lastResolvedDestination && hit) {
                const a = player.transform.position;
                const sup = world.resolveSupport(hit.position.x, hit.position.z, 100);
                const clear = !!sup
                    && world.isPoseFree(player, { x: hit.position.x, y: sup.topY + World.entityHalfHeight(player), z: hit.position.z })
                    && (sup.sourceId === 'space' || world.reachableSurfaceIds().has(sup.sourceId));
                if (clear && Math.hypot(hit.position.x - a.x, hit.position.z - a.z) <= 6) refusedClearSeqs.push(c.seq);
            }
            if (input.lastResolvedDestination) {
                visits.push({ seq: c.seq, minRes: Infinity, minReq: Infinity, res: { ...input.lastResolvedDestination } });
            }
        }
        input.update();
        eng.update(1 / 60);
        const q = player.transform.position;
        if (!world.isPoseFree(player, q)) clipTicks++;
        const live = !!player.components.movement?.target || (input._route?.legs.length ?? 0) >= 2;
        const moving = !!player.components.movement?.target;
        if (wasMoving && !moving) arrivalTicks.push(t);
        wasMoving = moving;
        const dx = q.x - prev.x, dz = q.z - prev.z;
        const d = Math.hypot(dx, dz);
        if (d < 1e-9) {
            zero++;
            if (live) stoppedLive++;
        } else {
            path += d;
            const dir = [dx / d, dz / d];
            if (prevDir && dir[0] * prevDir[0] + dir[1] * prevDir[1] < Math.cos(30 * Math.PI / 180)) disc++;
            prevDir = dir;
        }
        minClear = Math.min(minClear, clearanceRadiusAt(world, player, q.x, q.y, q.z));
        const sp = eng.movementSystem.lastStepPathFor(player.id);
        if (sp === 'x' || sp === 'z' || (sp && sp.startsWith('slide:'))) slideTicks++;
        for (const v of visits) {
            v.minRes = Math.min(v.minRes, Math.hypot(q.x - v.res.x, q.z - v.res.z));
        }
        traj.push({ x: q.x, z: q.z });
        prev = { ...q };
        if (d > 1e-9 && !world.isPoseFree(player, { x: q.x, y: q.y, z: q.z }, RADIUS, 0)) pen = true;
    }
    world.tryMove = origTry;
    const q = player.transform.position;
    const recs = eng.movementSystem.observer.history();
    // requested-point visits (what the human wanted, not the command).
    const vv = visits.map((v) => {
        const rec = cap.clicks.find((c) => c.seq === v.seq);
        const minReq = rec?.requested
            ? traj.reduce((m, p) => Math.min(m, Math.hypot(p.x - rec.requested.x, p.z - rec.requested.z)), Infinity)
            : Infinity;
        return { seq: v.seq, minRes: round3(v.minRes), minReq: round3(minReq) };
    });
    return {
        mode,
        final: [round3(q.x), round3(q.y), round3(q.z)],
        zero, stoppedLive, path: round3(path), disc, pen, refusals, clipTicks, refusedClear: refusedClearSeqs.length, refusedClearSeqs, slideTicks,
        minClear: round3(minClear),
        visits: vv,
        arrivalTicks,
        replaced: recs.filter((r) => r.termination === 'TARGET_REPLACED').length,
        terms: [...new Set(recs.map((r) => r.termination))],
    };
}

const ctxWorld = mkWorld();
const contexts = cap.clicks.map((c) => clickContext(ctxWorld.world, ctxWorld.player, c));

const rows = ACTIVE.map(replay);
console.log(`capture: ${capPath} map=${mapName} clicks=${cap.clicks.length} actorStart=${JSON.stringify(cap.header?.actorStart)}`);
console.log(`projection: ${PROJ.name} (${PROJ.source === 'override' ? 'OVERRIDE of the recorded mode' : PROJ.source})`);
for (const c of contexts) {
    console.log(`  click#${c.seq} acc=${c.accepted}${c.reason ? `:${c.reason}` : ''} reqClear=${c.reqClear} insideMargin=${c.insideMargin} poseFree=${c.reqPoseFree} marchExact=${c.marchExact} boundary=${JSON.stringify(c.marchBoundary)} actorReq=${c.actorReqDist} resReqGap=${c.resolvedReqDist}`);
}
for (const r of rows) {
    console.log(`${r.mode} final=${r.final} stoppedLive=${r.stoppedLive} zero=${r.zero} path=${r.path} disc=${r.disc} pen=${r.pen} ref=${r.refusals} clipTicks=${r.clipTicks} refusedClear=${r.refusedClear}${r.refusedClearSeqs.length ? ` seqs=${JSON.stringify(r.refusedClearSeqs)}` : ''} slide=${r.slideTicks} minClear=${r.minClear} arr=${JSON.stringify(r.arrivalTicks)} terms=${JSON.stringify(r.terms)}`);
    for (const v of r.visits) console.log(`   click#${v.seq} visitRes=${v.minRes} visitReq=${v.minReq}`);
}
writeFileSync(new URL('./results-replay.json', import.meta.url), JSON.stringify({
    capture: capPath, map: mapName, projection: { mode: PROJ.name, source: PROJ.source }, contexts, rows,
}));
console.log(`replay: ${rows.length} modes`);
