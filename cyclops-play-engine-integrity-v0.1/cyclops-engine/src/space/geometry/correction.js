// correction.js — INTENT-PRESERVING MOVEMENT CORRECTION R&D (lab only).
//
// Law: NEVER DECIDE WHERE THE PLAYER SHOULD GO. When ordinary proposed
// movement is refused, find the SMALLEST nearby legal realization that
// still clearly represents the requested movement — or refuse and let
// existing stop/routing law win.
//
// Separation: confidence (from bounded input history) gates WHETHER a
// correction may represent intent; the physical budget caps HOW FAR it may
// reach. Spam can never push authority past the budget. A single click can
// still fix an obvious tiny near-miss (clip <= SINGLE_CLICK_ALLOWANCE).
//
// Symmetry: equally-valid opposite corrections with no intent distinction
// resolve to UNRESOLVED (no correction), never an arbitrary side.
//
// All candidates are pure: legality comes from the caller-supplied
// isLegal(x, z) (canonical collision). Methods differ only in candidate
// generation; ONE scorer ranks them.

import { FLOW_DEADBAND } from './flow.js';

export const CORRECTION_METHODS = ['A', 'B', 'C', 'D'];
export const CORRECTION_MANIFESTS = ['vector', 'snap', 'decay'];
// Single-click near-miss allowance: obvious tiny clips don't need history.
export const SINGLE_CLICK_ALLOWANCE = 0.005;
// Cumulative correction cap per destination (anti-drift: many tinies must
// not become navigation). Exceeded -> refuse, reset on new target.
export const CUMULATIVE_BUDGET_MULTIPLE = 4;
// Bounded input history per entity (requests, not ticks).
export const INTENT_HISTORY_LENGTH = 8;

// --- intent history -------------------------------------------------------
// Ring of recent movement requests {ux, uz, tx, tz, tick}. moveTo/steer push;
// a genuinely new destination (target moved > 0.5m) resets the ring and any
// pending decay residual (latest input wins, no correction debt).
export function createIntentHistory() {
    return { ring: [], lastTarget: null, cumulative: 0, residual: null };
}

export function noteIntent(hist, target, pos, tick) {
    const dx = target.x - pos.x, dz = target.z - pos.z;
    const dl = Math.hypot(dx, dz) || 1;
    if (hist.lastTarget && Math.hypot(target.x - hist.lastTarget.x, target.z - hist.lastTarget.z) > 0.5) {
        hist.ring = [];
        hist.cumulative = 0;
        hist.residual = null;
    }
    hist.lastTarget = { x: target.x, z: target.z };
    hist.ring.push({ ux: dx / dl, uz: dz / dl, tick });
    if (hist.ring.length > INTENT_HISTORY_LENGTH) hist.ring.shift();
}

// Confidence that recent requests express one consistent intent: mean
// resultant length of up to the last 4 request directions (1 = unanimous).
// A single request scores 1 (single click still works); contradictory spam
// collapses toward 0.
export function intentConfidence(hist) {
    const k = Math.min(4, hist.ring.length);
    if (k === 0) return 0;
    let sx = 0, sz = 0;
    for (let i = hist.ring.length - k; i < hist.ring.length; i++) {
        sx += hist.ring[i].ux; sz += hist.ring[i].uz;
    }
    return Math.hypot(sx, sz) / k;
}

// --- candidate generation -------------------------------------------------
// The correction answers "where should this tick's step LAND": landings
// live around the desired landing D* = P + desired·stride, and mag is the
// LATERAL deviation |land − D*| (bounded by budget), never the step length
// (strides stay stride-scale: correction shifts intent, it doesn't shrink
// it). ctx: { px, pz (current), stride, desired {ux,uz}, normal|null,
//   tangent {tx,tz,s}|null, budget, isLegal }. The refused pose travels
// alongside for reporting only.
function genCandidates(method, ctx) {
    const { px, pz, stride, desired, normal, tangent, budget, isLegal } = ctx;
    const dx = px + desired.ux * stride, dz = pz + desired.uz * stride;
    const out = [];
    const fracs = [0, 0.25, 0.5, 1];
    if (method === 'A') {
        // Nearest legal landing backing out along the normal from the
        // desired landing (δ=0 first: the uncorrected step, when legal).
        if (!normal) return out;
        for (const f of fracs) {
            const d = budget * f;
            out.push({ x: dx - normal.nx * d, z: dz - normal.nz * d, mag: d });
        }
    } else if (method === 'B') {
        // Perpendicular-to-normal nudges, both sides (symmetry judged by
        // the scorer, never by generation order).
        if (!normal) return out;
        const tx = -normal.nz, tz = normal.nx;
        for (const f of fracs) {
            const d = budget * f;
            if (f === 0) {
                out.push({ x: dx, z: dz, mag: 0 });
                continue;
            }
            out.push({ x: dx + tx * d, z: dz + tz * d, mag: d, side: 1 });
            out.push({ x: dx - tx * d, z: dz - tz * d, mag: d, side: -1 });
        }
    } else if (method === 'C') {
        // Flow-tangent-informed rotation: stride-scale landings rotating
        // from the desired direction toward the user's own signed tangent
        // side. mag is the lateral landing deviation (stride·sin α), so
        // the budget directly prices direction change: 0.02 buys ~22°,
        // 0.05 buys ~70°. Sub-deadband tangent -> no candidate (head-on
        // sacred).
        if (!tangent || Math.abs(tangent.s) < FLOW_DEADBAND) return out;
        const sgn = Math.sign(tangent.s);
        const tx = tangent.tx * sgn, tz = tangent.tz * sgn;
        out.push({ x: dx, z: dz, mag: 0 });
        for (const deg of [15, 30, 45, 60, 90]) {
            const a = (deg * Math.PI) / 180;
            const vx = desired.ux * Math.cos(a) + tx * Math.sin(a);
            const vz = desired.uz * Math.cos(a) + tz * Math.sin(a);
            out.push({ x: px + vx * stride, z: pz + vz * stride, mag: stride * Math.sin(a) });
        }
    } else if (method === 'D') {
        // Bounded radial samples around the desired landing: 8 directions.
        for (let k = 0; k < 8; k++) {
            const a = (k / 8) * 2 * Math.PI;
            for (const f of [0, 0.5, 1]) {
                const d = budget * f;
                out.push({
                    x: dx + Math.cos(a) * d, z: dz + Math.sin(a) * d, mag: d,
                    side: f === 0 ? 0 : (Math.sign(Math.cos(a) * (-(normal?.nz ?? 0)) + Math.sin(a) * (normal?.nx ?? 0)) || 0),
                });
            }
        }
    }
    return out.filter((c) => isLegal(c.x, c.z));
}

// ONE scorer for every method. Prefers: legality (pre-filtered) ->
// minimum correction magnitude -> maximum requested-forward progress ->
// agreement with recent intent -> continuity (least direction change).
// Returns { cand, reason } or { cand: null, reason }.
export function selectCorrection(method, ctx) {
    const legal = genCandidates(method, ctx);
    if (legal.length === 0) return { cand: null, reason: 'no-legal-candidate' };
    const { desired, recentIntent, currentDir } = ctx;
    const scored = legal.map((c) => {
        const dx = c.x - ctx.px, dz = c.z - ctx.pz;
        const dl = Math.hypot(dx, dz) || 1;
        const fwd = (dx * desired.ux + dz * desired.uz) / dl;
        const agree = recentIntent ? (dx * recentIntent.ux + dz * recentIntent.uz) / dl : 0;
        const cont = currentDir ? (dx * currentDir.ux + dz * currentDir.uz) / dl : 0;
        return { c, mag: c.mag, fwd, agree, cont };
    });
    scored.sort((p, q) =>
        (p.mag - q.mag) || (q.fwd - p.fwd) || (q.agree - p.agree) || (q.cont - p.cont));
    const best = scored[0];
    // Symmetry law: a runner-up that is equally good (same magnitude bin,
    // equal forward) on the opposite side with no intent distinction ->
    // unresolved, never arbitrary.
    if (best.c.side) {
        const rival = scored.find((s) => s.c.side === -best.c.side
            && Math.abs(s.mag - best.mag) < 1e-9 && Math.abs(s.fwd - best.fwd) < 1e-9);
        if (rival && Math.abs(best.agree - rival.agree) < 1e-9) {
            return { cand: null, reason: 'symmetric-ambiguous' };
        }
    }
    // A correction that sacrifices all forward progress is not a
    // realization of the request (prevents sideways inventions).
    if (best.fwd < 0.2) return { cand: null, reason: 'no-forward-progress' };
    return { cand: best.c, reason: 'selected' };
}

// Top-level correction attempt. ctx adds: { budget, confidence,
//   cumulative, manifest, hist }.
// Returns { accepted, x, z, mag, dirX, dirZ, reason, confidence } —
// (x, z) is the execution pose per the manifestation law (see below).
export function attemptCorrection(method, ctx) {
    const conf = ctx.confidence ?? 1;
    const { cand, reason } = selectCorrection(method, ctx);
    if (!cand) return { accepted: false, reason, confidence: conf };
    if (cand.mag > ctx.budget + 1e-9) return { accepted: false, reason: 'over-budget', confidence: conf };
    // Authority gate: consistent history OR an obvious tiny near-miss
    // (single click still works); spam can never widen the budget.
    const historyOk = conf >= 0.7;
    const singleOk = cand.mag <= SINGLE_CLICK_ALLOWANCE;
    if (!historyOk && !singleOk) {
        return { accepted: false, reason: 'low-confidence', confidence: conf };
    }
    if ((ctx.cumulative ?? 0) >= CUMULATIVE_BUDGET_MULTIPLE * ctx.budget) {
        return { accepted: false, reason: 'cumulative-cap', confidence: conf };
    }
    // Manifestation:
    // vector: this tick steps toward the candidate, capped at one stride,
    //   no residual, no snap (preferred: correction as movement).
    // snap: teleport to the candidate now (measures position delta).
    // decay: move half the remaining residual per tick over <=4 ticks
    //   (abandoned on new intent; stored by the caller in hist.residual).
    const dx = cand.x - ctx.px, dz = cand.z - ctx.pz;
    const dl = Math.hypot(dx, dz);
    if (ctx.manifest === 'snap') {
        return { accepted: true, x: cand.x, z: cand.z, mag: cand.mag, dirX: dx / (dl || 1), dirZ: dz / (dl || 1), reason: 'selected', confidence: conf, snapDelta: dl };
    }
    if (ctx.manifest === 'decay') {
        return { accepted: true, x: cand.x, z: cand.z, mag: cand.mag, dirX: dx / (dl || 1), dirZ: dz / (dl || 1), reason: 'selected', confidence: conf, decay: true };
    }
    const reach = Math.min(dl, ctx.stride);
    return {
        accepted: true, x: ctx.px + (dx / (dl || 1)) * reach, z: ctx.pz + (dz / (dl || 1)) * reach,
        mag: cand.mag, dirX: dx / (dl || 1), dirZ: dz / (dl || 1), reason: 'selected', confidence: conf,
        cx: cand.x, cz: cand.z,
    };
}
