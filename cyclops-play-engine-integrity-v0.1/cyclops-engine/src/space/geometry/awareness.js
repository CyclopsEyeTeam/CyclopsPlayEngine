// Local movement awareness — a suggestion layer between desired
// immediate direction and canonical movement/collision.
//
// Owns NONE of: destination, route, route legs, click ownership,
// movement intent, collision legality. It maps a desired step direction
// to a suggested step direction using canonical nearby blocking
// geometry, bounded by a small authority cone. Canonical tryMove stays
// the sole legality authority; hold-to-move keeps raw directional
// intent (head-on holds still stall), click-to-move keeps route-owned
// destinations. Stateless per call: no memory, no wall-follow state,
// deterministic. Near-goal arrival suppression (approachDist ramp)
// prevents orbiting the commanded head.

export const AWARENESS_RADIUS = 1.0;
export const AWARENESS_MAX_DEG = 25;
const AWARENESS_LOOKAHEAD = 0.3;
const AWARENESS_PROBE_DIST = 0.5;
const AWARENESS_PROBE_DEG = 40;

import { solidTopAt } from './geometry.js';

// Read-only blocking frames for awareness: authored boxes, derived
// walls, wedge footprints, cylinder discs (frame.r), and movement-blocking aabbs — each with the
// top that decides whether it rises above the actor's footing.
export function collectAwarenessFrames(world, entity) {
    void entity;
    const out = [];
    for (const solid of world.allSolids()) {
        const c = solid.transform.position, s = solid.transform.scale;
        const topY = solid.derived
            ? world.space.height
            : c.y + (solid.size.y / 2) * s;
        const frame = {
            cx: c.x, cz: c.z,
            hx: (solid.size.x / 2) * s, hz: (solid.size.z / 2) * s,
            yaw: solid.transform.yaw || 0, topY, id: solid.id, solid,
        };
        // Round solids measure their disc exactly (frameDistance).
        if (solid.kind === 'cylinder') frame.r = (solid.size.x / 2) * s;
        out.push(frame);
    }
    for (const other of world.entities.values()) {
        const cc = other.components.collision;
        if (!cc?.blocksMovement || cc.shape !== 'aabb') continue;
        const s = other.transform.scale;
        out.push({
            cx: other.transform.position.x, cz: other.transform.position.z,
            hx: cc.halfExtents.x * s, hz: cc.halfExtents.z * s,
            yaw: other.transform.yaw || 0,
            topY: other.transform.position.y + cc.halfExtents.y * s,
            id: other.id,
        });
    }
    return out;
}

function frameDistance(px, pz, f) {
    if (f.r !== undefined) {
        const dx = px - f.cx, dz = pz - f.cz;
        const len = Math.hypot(dx, dz);
        if (len <= f.r) return { d: 0, qx: px, qz: pz };
        return { d: len - f.r, qx: f.cx + (dx / len) * f.r, qz: f.cz + (dz / len) * f.r };
    }
    // Canonical yaw convention (geometry.js / rendering rotY): world->local
    // is the transpose of rotY(yaw): lx = c*ox - s*oz, lz = s*ox + c*oz.
    // Local->world below (c2/s2) already uses rotY(yaw); the forward half
    // previously used -yaw, placing the nearest point in the wrong frame.
    const c = Math.cos(f.yaw || 0), s = Math.sin(f.yaw || 0);
    const lx = c * (px - f.cx) - s * (pz - f.cz);
    const lz = s * (px - f.cx) + c * (pz - f.cz);
    const qx = Math.max(-f.hx, Math.min(f.hx, lx));
    const qz = Math.max(-f.hz, Math.min(f.hz, lz));
    const dx = lx - qx, dz = lz - qz;
    const c2 = Math.cos(f.yaw || 0), s2 = Math.sin(f.yaw || 0);
    return {
        d: Math.hypot(dx, dz),
        qx: f.cx + c2 * qx + s2 * qz,
        qz: f.cz - s2 * qx + c2 * qz,
    };
}

// Suggest an immediate step direction.
// (px, pz, feet): actor footing. (dx, dz): desired direction (any scale;
// returned unchanged — exactly — when nothing is relevant). speed:
// actor speed for the lookahead. frames: collectAwarenessFrames output.
// opts: { radius, maxDeg, approachDist } — approachDist is the distance
// to the commanded head; the correction ramps to zero over [0.1, 0.5]
// so arrival always wins near the goal (default Infinity = no ramp).
// Returns { sx, sz, angleDeg, relevant, nearest } where nearest is the
// closest contributing { id, d, qx, qz, nx, nz } or null.
export function suggestAwareness(px, pz, feet, dx, dz, speed, frames, opts = {}) {
    const radius = opts.radius ?? AWARENESS_RADIUS;
    const maxDeg = opts.maxDeg ?? AWARENESS_MAX_DEG;
    const approach = opts.approachDist ?? Infinity;
    const ramp = Math.max(0, Math.min(1, (approach - 0.1) / 0.4));
    if (ramp <= 0) return { sx: dx, sz: dz, angleDeg: 0, relevant: false, nearest: null };
    const dl = Math.hypot(dx, dz) || 1;
    const des = [dx / dl, dz / dl];
    const look = speed * AWARENESS_LOOKAHEAD + 0.05;
    let cx = 0, cz = 0;
    let nearest = null;
    for (const f of frames) {
        const a = frameDistance(px, pz, f);
        // Height relevance at the NEAREST footprint point, not the max:
        // a ramp's low edge is ankle-height facing even though its high
        // end towers. maxTop only when the nearest point is off-footprint
        // (side faces rise full height) or the frame carries no solid.
        const localTop = f.solid ? solidTopAt(f.solid, a.qx, a.qz) : null;
        const topNear = localTop ?? f.topY ?? Infinity;
        if (topNear <= feet + 0.05) continue;
        if (a.d > radius) {
            if (frameDistance(px + des[0] * look, pz + des[1] * look, f).d > radius) continue;
        }
        const b = frameDistance(px + des[0] * look, pz + des[1] * look, f);
        const m0 = Math.max(0, Math.min(1, (radius - Math.min(a.d, b.d)) / radius));
        if (m0 <= 0) continue;
        const m = m0 * m0;
        let nx = px - a.qx, nz = pz - a.qz;
        const nl = Math.hypot(nx, nz);
        if (nl < 1e-9) { nx = -des[0]; nz = -des[1]; }
        else { nx /= nl; nz /= nl; }
        const dn = des[0] * nx + des[1] * nz;
        // Projection tangent: continuous in the normal, keeps forward
        // progress, vanishes head-on where outward push dominates.
        let tx = des[0] - nx * dn, tz = des[1] - nz * dn;
        const tl = Math.hypot(tx, tz);
        if (tl > 1e-3 && dn > -0.999) { tx /= tl; tz /= tl; }
        else {
            // (Near-)head-on: blend probe sides continuously over a window.
            const pr = AWARENESS_PROBE_DEG * Math.PI / 180;
            const cr = Math.cos(pr), sr = Math.sin(pr);
            const lx = [des[0] * cr - des[1] * sr, des[0] * sr + des[1] * cr];
            const rx = [des[0] * cr + des[1] * sr, -des[0] * sr + des[1] * cr];
            const dl2 = frameDistance(px + lx[0] * AWARENESS_PROBE_DIST, pz + lx[1] * AWARENESS_PROBE_DIST, f).d;
            const dr2 = frameDistance(px + rx[0] * AWARENESS_PROBE_DIST, pz + rx[1] * AWARENESS_PROBE_DIST, f).d;
            const w = Math.max(-1, Math.min(1, (dr2 - dl2) / 0.3));
            tx = rx[0] * (0.5 + w / 2) + lx[0] * (0.5 - w / 2);
            tz = rx[1] * (0.5 + w / 2) + lx[1] * (0.5 - w / 2);
            const bl = Math.hypot(tx, tz) || 1;
            tx /= bl; tz /= bl;
        }
        const wo = Math.max(0, -dn);
        const wt = (0.5 + 0.5 * Math.abs(dn)) * Math.min(1, tl * 3);
        cx += (nx * wo + tx * wt) * m;
        cz += (nz * wo + tz * wt) * m;
        if (!nearest || a.d < nearest.d) nearest = { id: f.id, d: a.d, qx: a.qx, qz: a.qz, nx, nz };
    }
    const cl = Math.hypot(cx, cz);
    if (cl <= 1e-12) return { sx: dx, sz: dz, angleDeg: 0, relevant: false, nearest };
    const k = Math.tan(maxDeg * Math.PI / 180) * Math.min(1, cl) * ramp;
    let sx = des[0] + (cx / cl) * k, sz = des[1] + (cz / cl) * k;
    // Hard authority cone: an opposing component must never push past maxDeg.
    const maxR = maxDeg * Math.PI / 180;
    const along = sx * des[0] + sz * des[1];
    if (along / (Math.hypot(sx, sz) || 1) < Math.cos(maxR)) {
        let rx = sx - des[0] * along, rz = sz - des[1] * along;
        const rl = Math.hypot(rx, rz);
        if (rl > 1e-9) {
            rx /= rl; rz /= rl;
            sx = des[0] * Math.cos(maxR) + rx * Math.sin(maxR);
            sz = des[1] * Math.cos(maxR) + rz * Math.sin(maxR);
        } else { sx = des[0]; sz = des[1]; }
    }
    const sl = Math.hypot(sx, sz) || 1;
    sx /= sl; sz /= sl;
    const angleDeg = Math.acos(Math.max(-1, Math.min(1, sx * des[0] + sz * des[1]))) * 180 / Math.PI;
    return { sx, sz, angleDeg, relevant: true, nearest };
}
