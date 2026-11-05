// lab/drive.js — deterministic case execution + metrics (R&D only).
//
// Exact state -> exact intent -> exact geometry -> repeated simulation ->
// measurable result. Direct movement.target assignment (hold semantics):
// no clicks, no routing, no mouse. Collision stays authoritative; the
// harness only observes (tryMove wrap counts refusals, never alters).

import { Engine } from '../engine.js';
import { buildWorldFromMapData } from '../serializer.js';
import { ContentRegistry } from '../content.js';
import { registerGameContent, createPlayer, makeSurfaceRegistry } from '../content/content.js';
import { registerGameInteractions } from '../content/interactions.js';
import { resetEntityIds } from '../entity.js';
import { nearestFootprintPoint } from '../geometry.js';
import { ACTOR_RADIUS, wallFrame, setupCase } from './cases.js';

function build(mapData) {
    resetEntityIds();
    const entities = new ContentRegistry();
    registerGameContent(entities);
    return buildWorldFromMapData(
        JSON.parse(JSON.stringify(mapData)), { entities, surfaces: makeSurfaceRegistry() }, createPlayer);
}

// Direct (non-march) clearance of a pose to the lab wall.
function wallClearance(spec, x, z) {
    const f = wallFrame(spec.yaw);
    const q = nearestFootprintPoint({ x: f.cx, z: f.cz }, f.hx, f.hz, f.yaw, x, z);
    return Math.hypot(x - q.x, z - q.z) - ACTOR_RADIUS;
}

export function runCase(spec) {
    let room, start, target, basis;
    try {
        ({ room, start, target, basis } = setupCase(spec));
    } catch (err) {
        return { id: spec.id, illegalSetup: true, reason: String(err?.message ?? err) };
    }
    const { world, player } = build(room);
    // Pre-simulation asserts: legal pose, exact clearance, canonical radius.
    if (!world.isPoseFree(player, { x: start.x, y: 0.85, z: start.z }, ACTOR_RADIUS, 0.05)) {
        return { id: spec.id, illegalSetup: true, reason: 'start pose illegal' };
    }
    const c0 = wallClearance(spec, start.x, start.z);
    if (Math.abs(c0 - spec.clearance) > 1e-6) {
        return { id: spec.id, illegalSetup: true, reason: `clearance ${c0} != ${spec.clearance}` };
    }
    const eng = new Engine(world);
    registerGameInteractions(eng.interactionSystem);
    eng.movementSystem.recoveryMode = spec.law === 'base' ? null : spec.law;
    if (spec.corr) {
        eng.movementSystem.correctionMode = spec.corr.method;
        eng.movementSystem.correctionBudget = spec.corr.budget;
        eng.movementSystem.correctionManifest = spec.corr.manifest;
    }
    player.transform.position = { x: start.x, y: 0.85, z: start.z };
    let refusals = 0;
    const orig = world.tryMove.bind(world);
    world.tryMove = (e, pos, r = 0.35, m = 0) => {
        const ok = orig(e, pos, r, m);
        if (e.id === player.id && !ok) refusals++;
        return ok;
    };
    eng.movementSystem.moveTo(player, { x: target.x, y: 0.85, z: target.z }, { arrivalRadius: 0.1 });
    const d0 = Math.hypot(target.x - start.x, target.z - start.z);
    const m = {
        stalls: 0, minClear: Infinity, maxCorrect: 0, penetration: false,
        corrAccepts: 0, corrMag: 0, corrConfSum: 0, corrRejects: {},
        maxSnap: 0, flowActiveTicks: 0,
    };
    const paths = { direct: 0, x: 0, z: 0 };
    const recKinds = {};
    const corrKinds = {};
    let prev = null, prevCum = 0, prevRej = null, disp = { x: 0, z: 0 };
    for (let t = 0; t < spec.ticks; t++) {
        eng.update(1 / 60);
        const q = player.transform.position;
        if (prev && Math.hypot(q.x - prev.x, q.z - prev.z) < 1e-9) m.stalls++;
        if (prev) { disp.x += q.x - prev.x; disp.z += q.z - prev.z; }
        prev = { ...q };
        const c = wallClearance(spec, q.x, q.z);
        m.minClear = Math.min(m.minClear, c);
        if (c < -1e-9) m.penetration = true;
        const a = eng.movementSystem.lastAwarenessFor(player.id);
        if (a) {
            m.maxCorrect = Math.max(m.maxCorrect, a.angleDeg ?? 0, a.fang ?? 0);
            if (a.fActive) m.flowActiveTicks++;
        }
        const sp = eng.movementSystem.lastStepPathFor(player.id);
        if (sp === 'direct' || sp === 'x' || sp === 'z') paths[sp]++;
        else if (sp && sp.startsWith('recovery:')) {
            const k = sp.slice('recovery:'.length);
            recKinds[k] = (recKinds[k] ?? 0) + 1;
        } else if (sp && sp.startsWith('correction:')) {
            const k = sp.slice('correction:'.length);
            corrKinds[k] = (corrKinds[k] ?? 0) + 1;
        }
        // Fresh correction events via change detection (the record
        // persists; only growth/new keys mark new events).
        const kc = eng.movementSystem.lastCorrectionFor(player.id);
        if (kc) {
            if ((kc.cumulative ?? 0) > prevCum + 1e-12) {
                m.corrAccepts++;
                m.corrMag += (kc.mag ?? 0);
                m.corrConfSum += (kc.confidence ?? 0);
                if (kc.snapDelta) m.maxSnap = Math.max(m.maxSnap, kc.snapDelta);
            }
            prevCum = kc.cumulative ?? prevCum;
            if (!kc.accepted) {
                const rk = `${kc.reason ?? 'unknown'}@${(kc.cumulative ?? 0).toFixed(4)}`;
                if (rk !== prevRej) {
                    m.corrRejects[kc.reason ?? 'unknown'] = (m.corrRejects[kc.reason ?? 'unknown'] ?? 0) + 1;
                    prevRej = rk;
                }
            }
        }
        if (!eng.movementSystem.isMoving(player)) break;
    }
    world.tryMove = orig;
    const q = player.transform.position;
    const d1 = Math.hypot(target.x - q.x, target.z - q.z);
    const rc = eng.movementSystem.lastRecoveryFor(player.id);
    const progress = Math.hypot(disp.x, disp.z);
    return {
        id: spec.id, illegalSetup: false, specIntent: spec.intent,
        progress,
        tangentProgress: disp.x * basis.tx + disp.z * basis.tz,
        destClosing: d0 - d1,
        stalls: m.stalls, refusals, penetration: m.penetration,
        minClear: m.minClear === Infinity ? null : m.minClear,
        maxCorrect: m.maxCorrect,
        targetDropped: !eng.movementSystem.isMoving(player) && d1 > 0.1,
        finalMoving: eng.movementSystem.isMoving(player),
        law: spec.law, stepPaths: paths, recKinds, corrKinds,
        corr: {
            accepts: m.corrAccepts,
            meanMag: m.corrAccepts > 0 ? m.corrMag / m.corrAccepts : 0,
            meanConf: m.corrAccepts > 0 ? m.corrConfSum / m.corrAccepts : null,
            rejects: m.corrRejects, maxSnap: m.maxSnap,
        },
        flowActiveTicks: m.flowActiveTicks,
        recTicks: Object.values(recKinds).reduce((a, b) => a + b, 0),
        recLastAttempts: rc?.attempts ?? 0, recMovedKind: rc?.moved ? rc.kind : null,
    };
}

export function grade(r) {
    if (r.illegalSetup) return 'ILLEGAL SETUP';
    if (r.penetration) return 'ILLEGAL PENETRATION';
    // False correction: head-on intent turned into lateral navigation.
    if (r.specIntent === 90 && Math.abs(r.tangentProgress ?? 0) > 0.05) return 'FALSE CORRECTION';
    if ((r.corr?.accepts ?? 0) > 0 && r.progress >= 3.0) return 'CORRECTED';
    if (!r.targetDropped && r.progress >= 3.0) return 'PASS';
    if (r.targetDropped && r.progress < 1.0) return 'STALL';
    if (r.targetDropped || r.progress < 3.0) return 'DEGRADED';
    return 'PASS';
}
