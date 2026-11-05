// recovery.js — SUB-STRIDE CONTACT RECOVERY R&D (lab only, never default).
//
// Candidate immediate-step recovery laws for the CASE-A wedge (yawed face +
// sub-stride clearance + tangent clips + axis fallback fails = stall/drop).
// Pure functions behind movement.js's gated hooks; `mode == null` (default)
// runs the canonical path byte-identically. Collision (tryStep callback)
// stays the sole legality authority in every candidate.
//
// Modes: 'A' tangent fallback | 'B' clearance holding | 'C' reduced stride
//   | 'A+C' | 'C+A' | 'B+C'. Unknown modes behave as null (canonical).
//
// Target/destination/route/arrival ownership is untouched: recovery only
// retries the CURRENT step's execution. If it moves, the ordinary
// progress path continues; otherwise the canonical stall/drop stands.

export const RECOVERY_MODES = ['A', 'B', 'B2', 'C', 'A+C', 'C+A', 'B+C', 'B2+C'];
export const RECOVERY_STRIDES = [0.5, 0.25, 0.125];
// Proportional clearance hold (candidate B2): act one stride early.
// Far (clearance >= 2 steps): untouched. Near: cap the inward component so
// the predicted next clearance stays >= HOLD (half a stride); at/below
// HOLD only tangential motion survives. Below the Flow deadband with no
// meaningful tangent, head-on intent is left alone (still stops).
export const HOLD_FRACTION = 0.5;
export const HOLD_LOOKAHEAD_STEPS = 2;

import { FLOW_DEADBAND } from './flow.js';

// Pre-step clearance holding (candidate B): when the actor already sits at
// sub-stride clearance and the shaped direction pushes inward, drop the
// inward component (ride the tangent) instead of pressing closer. Needs a
// trustworthy normal: Flow's decomposition normal first, else the awareness
// nearest normal. No normal (open, orb without frames, head-on deadband) →
// no change: 90° head-on still stops, open space stays identical.
export function holdClearance(shaped, ctx) {
    const { clearance, step, flowed, awareNearest } = ctx;
    if (!(clearance < step)) return { sx: shaped.sx, sz: shaped.sz, held: false };
    let nx = null, nz = null;
    if (flowed?.active && flowed.normal) {
        nx = flowed.normal.nx; nz = flowed.normal.nz;
    } else if (awareNearest) {
        nx = awareNearest.nx; nz = awareNearest.nz;
    }
    if (nx === null || !Number.isFinite(nx + nz)) return { sx: shaped.sx, sz: shaped.sz, held: false };
    const nl = Math.hypot(nx, nz);
    if (!(nl > 1e-9)) return { sx: shaped.sx, sz: shaped.sz, held: false };
    nx /= nl; nz /= nl;
    const inward = -(shaped.sx * nx + shaped.sz * nz);
    if (!(inward > 0)) return { sx: shaped.sx, sz: shaped.sz, held: false };
    // Tangent projection (signed, orientation-free like Flow's).
    const tx = -nz, tz = nx;
    const s = shaped.sx * tx + shaped.sz * tz;
    const tl = Math.hypot(tx * s, tz * s);
    if (!(tl > 1e-9)) return { sx: shaped.sx, sz: shaped.sz, held: false };
    return { sx: (tx * s) / tl, sz: (tz * s) / tl, held: true };
}

// Proportional pre-step hold (candidate B2): same normal sourcing as B,
// but acts from HOLD_LOOKAHEAD_STEPS out and scales the inward component
// instead of dropping it, so contact transitions continuously:
// far → untouched; near → capped so next clearance >= HOLD_FRACTION*step;
// at/below HOLD → pure tangent. Sub-deadband tangent never invents a side.
export function holdClearanceProportional(shaped, ctx) {
    const { clearance, step, flowed, awareNearest } = ctx;
    const HOLD = HOLD_FRACTION * step;
    if (!(clearance < HOLD_LOOKAHEAD_STEPS * step)) return { sx: shaped.sx, sz: shaped.sz, held: false };
    let nx = null, nz = null;
    if (flowed?.active && flowed.normal) {
        nx = flowed.normal.nx; nz = flowed.normal.nz;
    } else if (awareNearest) {
        nx = awareNearest.nx; nz = awareNearest.nz;
    }
    if (nx === null || !Number.isFinite(nx + nz)) return { sx: shaped.sx, sz: shaped.sz, held: false };
    const nl = Math.hypot(nx, nz);
    if (!(nl > 1e-9)) return { sx: shaped.sx, sz: shaped.sz, held: false };
    nx /= nl; nz /= nl;
    const tx = -nz, tz = nx;
    const s = shaped.sx * tx + shaped.sz * tz;
    const inward = -(shaped.sx * nx + shaped.sz * nz);
    if (!(inward > 0)) return { sx: shaped.sx, sz: shaped.sz, held: false };
    if (Math.abs(s) < FLOW_DEADBAND) return { sx: shaped.sx, sz: shaped.sz, held: false };
    const allowed = Math.max(0, (clearance - HOLD) / step);
    const scale = Math.min(1, allowed / inward);
    const o = -inward * scale;
    const cx = tx * s + nx * o, cz = tz * s + nz * o;
    const cl = Math.hypot(cx, cz);
    if (!(cl > 1e-9)) return { sx: shaped.sx, sz: shaped.sz, held: false };
    return { sx: cx / cl, sz: cz / cl, held: scale < 1 };
}

// Post-failure step retry. ctx: { px, pz, step, shaped, flowed, tryStep }.
// tryStep(x, z) runs support+collision and commits. Returns null when
// nothing moved, else { kind, stride, attempts } for instrumentation.
export function applyRecovery(mode, ctx) {
    if (!RECOVERY_MODES.includes(mode)) return null;
    const { px, pz, step, shaped, flowed, desired, tryStep } = ctx;
    let attempts = 0;
    const attempt = (dx, dz, strideScale) => {
        attempts++;
        const ok = tryStep(px + dx * step * strideScale, pz + dz * step * strideScale);
        return ok;
    };
    // Signed tangent: Flow's tangent frame is orientation-arbitrary; the
    // user's side comes from the SIGNED component s = desire·t (the same
    // product Flow's ladder preserves). Sub-deadband |s| means head-on —
    // no tangent exists, never invent one.
    let tangent = null;
    if (flowed?.active && flowed.tangent && desired) {
        const s = desired.ux * flowed.tangent.tx + desired.uz * flowed.tangent.tz;
        if (Math.abs(s) >= FLOW_DEADBAND) {
            const sgn = Math.sign(s);
            tangent = { tx: flowed.tangent.tx * sgn, tz: flowed.tangent.tz * sgn };
        }
    }
    const order = [];
    if (mode === 'A') {
        if (tangent) order.push({ kind: 'A-tangent', dx: tangent.tx, dz: tangent.tz, s: 1 });
    } else if (mode === 'C') {
        for (const s of RECOVERY_STRIDES) order.push({ kind: `C-${s}`, dx: shaped.sx, dz: shaped.sz, s });
    } else if (mode === 'A+C') {
        if (tangent) order.push({ kind: 'A-tangent', dx: tangent.tx, dz: tangent.tz, s: 1 });
        for (const s of RECOVERY_STRIDES) order.push({ kind: `C-shaped-${s}`, dx: shaped.sx, dz: shaped.sz, s });
        if (tangent) for (const s of RECOVERY_STRIDES) order.push({ kind: `C-tangent-${s}`, dx: tangent.tx, dz: tangent.tz, s });
    } else if (mode === 'C+A') {
        for (const s of RECOVERY_STRIDES) order.push({ kind: `C-shaped-${s}`, dx: shaped.sx, dz: shaped.sz, s });
        if (tangent) order.push({ kind: 'A-tangent', dx: tangent.tx, dz: tangent.tz, s: 1 });
    } else if (mode === 'B+C' || mode === 'B2+C') {
        for (const s of RECOVERY_STRIDES) order.push({ kind: `C-shaped-${s}`, dx: shaped.sx, dz: shaped.sz, s });
    }
    // 'B' alone has no post-failure retry (it acts pre-step); B+C reuses C.
    if (order.length === 0) return null;
    for (const o of order) {
        if (attempt(o.dx, o.dz, o.s)) return { moved: true, kind: o.kind, stride: o.s, attempts, dx: o.dx, dz: o.dz };
    }
    return { moved: false, kind: 'none', stride: 0, attempts, dx: 0, dz: 0 };
}
