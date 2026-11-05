// Local movement flow — preserve the legal component of player intent.
//
// Pipeline position: desired immediate direction -> FLOW -> existing
// AWARENESS -> canonical tryMove/collision. Flow owns NONE of:
// destination, route, legs, click ownership, arrival, collision
// legality. It modifies only the immediate local movement proposal.
//
// Law (R&D-proven): when the desired step is legal, output IS the input
// (numerically identical — no wandering, no drag). When illegal,
// decompose desire into tangential + normal components against the
// nearest blocking surface, keep the tangent, and shrink ONLY the
// normal component through rungs [0.5, 0.25, 0.125, 0]; first legal
// rung wins. Dropping the whole inward component at once ratchets
// corridors outward; the ladder preserves hugging.
//
// Autopilot boundary: |tangential| < FLOW_DEADBAND means the user aims
// effectively head-on with no meaningful tangential sign — Flow goes
// inactive and collision refuses. Flow never invents CW or CCW.
//
// Geometry core is rendering-independent and shape-agnostic: legality
// comes from a caller-supplied probe, the surface normal from a
// caller-supplied nearest-normal function. Production supplies both
// from canonical collision (exact sphere normals, exact box-face
// normals); wedges defer to the probe (legality still drives the
// ladder, only the decomposition normal is unavailable).

export const FLOW_DEADBAND = 0.05;
export const FLOW_RUNGS = [0.5, 0.25, 0.125, 0];

// Suggest a manifested step direction.
// (px, pz): actor XZ. (dx, dz): desired direction (any scale; returned
// unchanged — exactly — when Flow is inactive). stepLen: this step's
// stride, the probe horizon. probe(x, z): canonical legality at a
// candidate XZ. normalAt(px, pz): { nx, nz } unit normal from the
// nearest blocking surface toward the actor, or null.
// Returns { mx, mz, rung, active, normal, tangent, angleDeg } where rung
// is the selected normal multiplier (1 = full desire, null = inactive)
// and angleDeg is manifested-vs-desired correction.
export function suggestFlow(px, pz, dx, dz, stepLen, probe, normalAt) {
    const idle = (normal = null, tangent = null) => ({
        mx: dx, mz: dz, rung: null, active: false,
        normal, tangent, angleDeg: 0,
    });
    const dl = Math.hypot(dx, dz) || 1;
    const des = [dx / dl, dz / dl];
    if (probe(px + des[0] * stepLen, pz + des[1] * stepLen)) return idle();
    const n = normalAt(px, pz);
    if (!n) return idle();
    const nl = Math.hypot(n.nx, n.nz);
    if (!(nl > 1e-9)) return idle();
    const nx = n.nx / nl, nz = n.nz / nl;
    // Fixed-orientation tangent; the SIGNED component below makes the
    // preserved direction orientation-free (t -> -t leaves t*s invariant).
    const tx = -nz, tz = nx;
    const s = des[0] * tx + des[1] * tz;
    const o = des[0] * nx + des[1] * nz;
    const surf = { normal: { nx, nz }, tangent: { tx, tz } };
    if (Math.abs(s) < FLOW_DEADBAND) return idle(surf.normal, surf.tangent);
    for (const lam of FLOW_RUNGS) {
        const cx = tx * s + nx * o * lam;
        const cz = tz * s + nz * o * lam;
        const cl = Math.hypot(cx, cz);
        if (cl < 1e-9) continue;
        const mx = cx / cl, mz = cz / cl;
        if (probe(px + mx * stepLen, pz + mz * stepLen)) {
            const angleDeg = Math.acos(Math.max(-1, Math.min(1, mx * des[0] + mz * des[1]))) * 180 / Math.PI;
            return { mx, mz, rung: lam, active: lam < 1, ...surf, angleDeg };
        }
    }
    return idle(surf.normal, surf.tangent);
}

import { World } from './world.js';
import { solidTopAt, solidMaxTop } from './geometry.js';

// Exact radial normal off a cylinder solid's disc, with the same
// height relevance as boxes (top at the nearest footprint point vs
// feet). Null when the side cannot block or the point is inside.
function cylinderNormal(solid, f, px, pz, feetY) {
    const rx = px - f.center.x, rz = pz - f.center.z;
    const len = Math.hypot(rx, rz);
    if (len < 1e-9) return null;
    const R = f.halfExtents.x;
    const top = solidTopAt(solid, f.center.x + (rx / len) * R, f.center.z + (rz / len) * R);
    const topNear = top !== null && top !== undefined ? top : solidMaxTop(solid);
    if (topNear <= feetY + 0.05) return null;
    const d = len - R;
    if (d < 1e-9) return null;
    return { d, nx: rx, nz: rz };
}

// Multi-contact collector for the local-projection candidate (movement
// R&D only — Flow itself stays single-nearest and untouched). Returns up
// to `max` blocking-surface normals nearest the actor, each { nx, nz, d }
// with d the actor-surface distance. Same canonical suppliers as
// flowNormalAt; wedges contribute no normal here either.
export function contactNormals(world, entity, px, pz, feetY, actorRadius = 0.35, max = 2) {
    const halfH = World.entityHalfHeight(entity);
    const found = [];
    const consider = (d, nx, nz) => {
        if (!(d > 0)) return;
        const nl = Math.hypot(nx, nz);
        if (!(nl > 1e-9)) return;
        found.push({ d, nx: nx / nl, nz: nz / nl });
    };
    for (const solid of world.allSolids()) {
        const f = World.solidFrame(solid);
        if (solid.kind === 'cylinder') {
            const n = cylinderNormal(solid, f, px, pz, feetY);
            if (n) consider(n.d, n.nx, n.nz);
            continue;
        }
        const c = Math.cos(f.yaw || 0), s = Math.sin(f.yaw || 0);
        const rx = px - f.center.x, rz = pz - f.center.z;
        const lx = c * rx - s * rz, lz = s * rx + c * rz;
        const qx = Math.max(-f.halfExtents.x, Math.min(f.halfExtents.x, lx));
        const qz = Math.max(-f.halfExtents.z, Math.min(f.halfExtents.z, lz));
        const ex = lx - qx, ez = lz - qz;
        const d = Math.hypot(ex, ez);
        const localTop = solidTopAt(solid, f.center.x + c * qx + s * qz, f.center.z - s * qx + c * qz);
        const topNear = localTop !== null && localTop !== undefined ? localTop : solidMaxTop(solid);
        if (topNear <= feetY + 0.05) continue;
        if (d < 1e-9) continue;
        consider(d, c * ex + s * ez, -s * ex + c * ez);
    }
    for (const other of world.entities.values()) {
        if (other.id === entity.id) continue;
        const cc = other.components.collision;
        if (!cc?.blocksMovement) continue;
        const sc = other.transform.scale;
        const o = other.transform.position;
        if (cc.shape === 'sphere') {
            const R = cc.radius * sc;
            const dy = (feetY + halfH) - o.y;
            if (Math.abs(dy) > R + halfH + 0.1) continue;
            const dx = px - o.x, dz = pz - o.z;
            const len = Math.hypot(dx, dz);
            if (len < 1e-9) continue;
            consider(len - R, dx, dz);
        } else if (cc.shape === 'aabb') {
            const yaw = other.transform.yaw || 0;
            const hx = cc.halfExtents.x * sc, hz = cc.halfExtents.z * sc;
            if (o.y + cc.halfExtents.y * sc <= feetY + 0.05) continue;
            const c = Math.cos(yaw), s = Math.sin(yaw);
            const rx = px - o.x, rz = pz - o.z;
            const lx = c * rx - s * rz, lz = s * rx + c * rz;
            const ex = lx - Math.max(-hx, Math.min(hx, lx));
            const ez = lz - Math.max(-hz, Math.min(hz, lz));
            if (Math.hypot(ex, ez) < 1e-9) continue;
            consider(Math.hypot(ex, ez), c * ex + s * ez, -s * ex + c * ez);
        }
    }
    found.sort((a, b) => a.d - b.d);
    return found.slice(0, Math.max(1, max));
}

// Production normal supplier from canonical collision: exact sphere
// normals where spheres exist, exact yawed box-face normals otherwise.
// Surfaces that cannot block at actor height are skipped (awareness
// parity: top at the nearest footprint point vs feet). Wedges carry no
// cheap normal — the probe still drives rung legality there.
// Returns { nx, nz } or null.
export function flowNormalAt(world, entity, px, pz, feetY, actorRadius = 0.35) {
    const halfH = World.entityHalfHeight(entity);
    let best = null; // { d, nx, nz } by actor-surface distance
    const consider = (d, nx, nz) => {
        if (!(d > 0)) return;
        const nl = Math.hypot(nx, nz);
        if (!(nl > 1e-9)) return;
        if (!best || d < best.d) best = { d, nx: nx / nl, nz: nz / nl };
    };
    for (const solid of world.allSolids()) {
        const f = World.solidFrame(solid);
        if (solid.kind === 'cylinder') {
            const n = cylinderNormal(solid, f, px, pz, feetY);
            if (n) consider(n.d, n.nx, n.nz);
            continue;
        }
        // Canonical yaw convention (geometry.js / rendering rotY):
        // world->local lx = c*rx - s*rz, lz = s*rx + c*rz;
        // local->world wx = cx + c*lx + s*lz, wz = cz - s*lx + c*lz.
        const c = Math.cos(f.yaw || 0), s = Math.sin(f.yaw || 0);
        const rx = px - f.center.x, rz = pz - f.center.z;
        const lx = c * rx - s * rz, lz = s * rx + c * rz;
        const qx = Math.max(-f.halfExtents.x, Math.min(f.halfExtents.x, lx));
        const qz = Math.max(-f.halfExtents.z, Math.min(f.halfExtents.z, lz));
        const ex = lx - qx, ez = lz - qz;
        const d = Math.hypot(ex, ez);
        const localTop = solidTopAt(solid, f.center.x + c * qx + s * qz, f.center.z - s * qx + c * qz);
        const topNear = localTop !== null && localTop !== undefined ? localTop : solidMaxTop(solid);
        if (topNear <= feetY + 0.05) continue;
        if (d < 1e-9) continue;
        // Local offset back to world: rotY(yaw) applied to (ex, ez).
        consider(d, c * ex + s * ez, -s * ex + c * ez);
    }
    for (const other of world.entities.values()) {
        if (other.id === entity.id) continue;
        const cc = other.components.collision;
        if (!cc?.blocksMovement) continue;
        const sc = other.transform.scale;
        const o = other.transform.position;
        if (cc.shape === 'sphere') {
            const R = cc.radius * sc;
            const dy = (feetY + halfH) - o.y;
            if (Math.abs(dy) > R + halfH + 0.1) continue;
            const dx = px - o.x, dz = pz - o.z;
            const len = Math.hypot(dx, dz);
            if (len < 1e-9) continue;
            consider(len - R, dx, dz);
        } else if (cc.shape === 'aabb') {
            const yaw = other.transform.yaw || 0;
            const hx = cc.halfExtents.x * sc, hz = cc.halfExtents.z * sc;
            if (o.y + cc.halfExtents.y * sc <= feetY + 0.05) continue;
            const c = Math.cos(yaw), s = Math.sin(yaw);
            const rx = px - o.x, rz = pz - o.z;
            const lx = c * rx - s * rz, lz = s * rx + c * rz;
            const ex = lx - Math.max(-hx, Math.min(hx, lx));
            const ez = lz - Math.max(-hz, Math.min(hz, lz));
            if (Math.hypot(ex, ez) < 1e-9) continue;
            consider(Math.hypot(ex, ez), c * ex + s * ez, -s * ex + c * ez);
        }
    }
    return best ? { nx: best.nx, nz: best.nz } : null;
}
