// projection.js — CONTEXTUAL PROJECTION V1, Route-Preserving Local Intent.
// PRODUCTION DEFAULT since 6734196: game/main.js arms 'local' (the engine
// default stays null). See docs/contextual-projection-v1.md.
//
// Question: when raw requested movement expresses clear continuing intent
// but the exact requested point lies within a microscopic
// boundary-instability region, can that intent be projected to a nearby
// lawful reachable point so movement remains legible — without changing
// the movement law?
//
// Answer (V1): only through the pre-existing approach-preserving
// destination circle law (resolveDestination method C, bound = the actor
// radius, the movement law's own clearance) PLUS verification by
// re-march under the unchanged authoritative law. This module is the
// pure decision half: given the circle-law resolution and the re-march
// outcome, decide whether the projected point replaces the raw request.
//
// Firing requires ALL of:
//   - the circle law resolved locally (RAW LEGAL and every refusal pass
//     the raw request through untouched);
//   - the re-march reaches (exact) or approaches (far head, or a detour
//     route: multi-leg routes are exempt from collapse exactly as in
//     production);
//   - the re-march does not collapse and is not unreachable;
//   - motion-or-release: the projected point lies beyond arrival range
//     of the actor (a projection that commands our own footing gains no
//     motion and would churn true-stop collapse verdicts into arrivals).
//
// Zero new constants: the circle bound is the caller-supplied actor
// radius, the motion bound is the caller-supplied arrival radius, and
// collapse is the production formula. Pure: same inputs, same output,
// no state, no sequence dependence, no accumulation, no bias.

/**
 * Decide whether a circle-law projected point replaces the raw request.
 * @param {object} args
 * @param {{x,z}} args.raw requested point (marchDest entering the layer).
 * @param {{x,z}} args.actorPos live actor XZ (authoritative).
 * @param {number} args.arrivalR authoritative arrival radius.
 * @param {object} args.resolution resolveDestination result
 *   { status, resolved|null }.
 * @param {{x,z}|null} args.marchHead re-march head of the projected
 *   point under the unchanged law (null when the march fails).
 * @param {boolean} args.marchExact re-march reached the projected point.
 * @param {boolean} args.hasDetour a detour/fallback route exists for the
 *   projected point (multi-leg: collapse-exempt, as in production).
 * Returns { fire, projected:{x,z}, reason } — projected === raw values
 * whenever fire is false.
 */
export function decideBoundaryProjection({
    raw, actorPos, arrivalR, resolution, marchHead, marchExact, hasDetour,
}) {
    const passthrough = (reason) => ({
        fire: false, projected: { x: raw.x, z: raw.z }, reason,
    });
    if (!resolution || resolution.status !== 'RESOLVED LOCAL' || !resolution.resolved) {
        const s = resolution?.status ?? 'no-resolution';
        if (s === 'RAW LEGAL') return passthrough('raw-legal');
        if (s === 'UNRESOLVED') return passthrough('unresolved');
        if (s === 'AMBIGUOUS') return passthrough('ambiguous');
        if (s === 'OVER BUDGET') return passthrough('over-budget');
        return passthrough(`passthrough-${String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`);
    }
    const P = { x: resolution.resolved.x, z: resolution.resolved.z };
    // The projected point must itself pass the ordinary movement law:
    // unreachable or would-collapse under the production formula
    // releases to the raw request.
    if (!marchHead) return passthrough('verify-unreachable');
    const headDist = Math.hypot(marchHead.x - actorPos.x, marchHead.z - actorPos.z);
    const reqDist = Math.hypot(P.x - actorPos.x, P.z - actorPos.z);
    void marchExact;
    if (!hasDetour && headDist <= arrivalR && reqDist > arrivalR) {
        return passthrough('verify-collapse');
    }
    // Motion-or-release (single-leg only): commanding our own footing
    // gains no movement. Multi-leg routes are exempt like production: a
    // head at the actor promotes instantly and motion follows on the
    // subsequent legs, so the projected final stands.
    if (!hasDetour && reqDist <= arrivalR) return passthrough('projected-at-feet');
    return { fire: true, projected: P, reason: 'projected-stable' };
}

/**
 * Production wiring (pure): resolve the ?project query value to a
 * projection mode. Local continuation is the production default — the
 * normal player gets it with no flag. Explicit values: 'off' disables
 * projection (baseline behaviour, for lab/debug), 'face' arms the
 * un-gated V1 for comparison, 'local' is the default spelled out.
 * Absent or unknown values follow the production default.
 */
export function resolveProjectMode(param) {
    if (param === 'off') return null;
    if (param === 'face') return 'face';
    return 'local';
}

/**
 * Exact predicate: ids of the actor-expanded envelopes containing a
 * point (solid frames + blocking sphere entities, boundary-inclusive).
 * Deterministic, threshold-free: containment is exact geometry, and the
 * radius is the caller-supplied actor clearance, never a fitted number.
 */
export function expandedFramesContaining(world, point, radius) {
    const out = [];
    let i = 0;
    for (const s of world.allSolids()) {
        const f = world.constructor.solidFrame(s);
        if (s.kind === 'cylinder') {
            // Round solid: exact disc envelope (radius + clearance).
            if (Math.hypot(point.x - f.center.x, point.z - f.center.z) <= f.halfExtents.x + radius) {
                out.push(s.id ?? `solid#${i}`);
            }
            i++;
            continue;
        }
        const hx = f.halfExtents.x + radius, hz = f.halfExtents.z + radius;
        const c = Math.cos(f.yaw), sn = Math.sin(f.yaw);
        const ox = point.x - f.center.x, oz = point.z - f.center.z;
        const lx = c * ox - sn * oz, lz = sn * ox + c * oz;
        if (Math.abs(lx) <= hx && Math.abs(lz) <= hz) {
            out.push(s.id ?? `solid#${i}`);
        }
        i++;
    }
    let j = 0;
    for (const e of world.entitiesWithComponent('collision')) {
        const cc = e.components.collision;
        if (!cc?.blocksMovement) { j++; continue; }
        if (cc.shape === 'sphere') {
            const o = e.transform.position;
            const Rr = cc.radius * (e.transform.scale ?? 1) + radius;
            if (Math.hypot(point.x - o.x, point.z - o.z) <= Rr) {
                out.push(e.id ?? `orb#${j}`);
            }
        }
        j++;
    }
    return [...new Set(out)].sort();
}

/**
 * ROUTE-CONSEQUENCE AUDIT (pure): does the projected request preserve
 * the route/approach the raw request implied? Compares the unchanged
 * authoritative route evidence for actor -> raw against actor ->
 * projected. Pure: same inputs, same output, no state, no history, no
 * thresholds — detour parity is an exact boolean and boundary identity
 * is exact envelope containment.
 *
 * LOCAL CONTINUATION iff the route character matches (both single-leg)
 * and the raw march's first contact shares an expanded envelope with
 * the raw request itself: the click sits in the margin of the obstacle
 * that stops its march (same boundary approached; the projected point
 * is already circle- and cone-bound near the request). Request-side
 * envelopes are used deliberately: the projected point lies exactly on
 * a recomputed surface edge, so its membership is 1-ulp fragile across
 * arithmetics, while the request and the bisection contact sit robustly
 * interior. Everything else refuses:
 * - added-detour: raw goes nowhere/single, projection routes
 *   (AMPLIFICATION — a detour raw intent did not imply);
 * - removed-detour: raw routes, projection shortcuts (AMBIGUOUS);
 * - both-detoured-ambiguous: two detours cannot be equated locally;
 * - frameless-ambiguous: contact or request names no envelope (room
 *   bounds carry no frame identity — conservative refusal);
 * - boundary-mismatch: different evidenced boundary (AMPLIFICATION);
 * - no-raw-contact: defensive (the V1 domain never yields an exact
 *   raw march for an illegal request).
 */
export function decideRouteContinuation({
    rawExact, rawBlockedFrames, rawDetoured, projDetoured, rawFrames,
}) {
    if (rawDetoured && projDetoured) return { local: false, reason: 'both-detoured-ambiguous' };
    if (!rawDetoured && projDetoured) return { local: false, reason: 'added-detour' };
    if (rawDetoured && !projDetoured) return { local: false, reason: 'removed-detour' };
    if (rawExact) return { local: false, reason: 'no-raw-contact' };
    const blockerSet = rawBlockedFrames ?? [];
    const reqSet = rawFrames ?? [];
    if (blockerSet.length === 0 || reqSet.length === 0) {
        return { local: false, reason: 'frameless-ambiguous' };
    }
    const same = blockerSet.some((f) => reqSet.includes(f));
    return same
        ? { local: true, reason: 'single-same-boundary' }
        : { local: false, reason: 'boundary-mismatch' };
}
