// destination.js — INTENT-PRESERVING DESTINATION RESOLUTION R&D.
// PRODUCTION DEPENDENCY: method C with budget null (the circle law) runs
// on every click as Contextual Projection V1's candidate generator
// (engine/input.js). Methods A/B and the explicit-budget path remain lab
// only (?destination=). See docs/production-lab-boundary.md.
//
// A click means "take me to this requested place as closely as physically
// possible, provided the legal interpretation is immediate, local, and
// unambiguous" — never "find a route for me".
//
// Order: RAW CLICK -> legal? use raw bit-identically : resolve locally ->
// ordinary routing/movement/Flow. Resolution runs on click/retarget, never
// per frame. Collision (isPoseFree) is the sole legality authority; obstacle
// geometry is never modified, the actor never shrunk.
//
// Circle law: the forgiveness authority is the local circle centred on the
// raw click with radius = actor radius. Only points inside that circle are
// inspected; the closest legal one preserving the requested approach
// relationship wins. Nothing beyond the circle is ever selected through
// this law — the circle is forgiveness authority, not navigation authority.
// Pass budget: null (default) for the circle law, or an explicit metre
// budget for the legacy threshold path (A/B comparison baseline only).
//
// Statuses: RAW LEGAL | RESOLVED LOCAL | AMBIGUOUS | OVER BUDGET |
// UNRESOLVED. OVER BUDGET only occurs on the explicit-budget path; the
// circle law answers UNRESOLVED whenever no legal point exists inside the
// circle. Requested vs resolved are both preserved (history honesty).
//
// Candidates (compare A/B/C):
//   A: nearest legal point on actor-expanded geometry (per-frame closest,
//      verified legal; ambiguity across frames).
//   B: approach-ray projection (actor -> raw, walk back to first legal).
//   C: A's candidates constrained by the requested approach relationship
//      (forward cone + no overshoot past the request).

import { nearestFootprintPoint } from './geometry.js';

export const DESTINATION_METHODS = ['A', 'B', 'C'];
// Two surviving candidates with magnitudes within this band and normals
// diverging beyond this angle (or positions far apart) are genuinely
// ambiguous: refuse rather than invent a side.
export const AMBIGUITY_MAG_BAND = 0.001;
export const AMBIGUITY_NORMAL_DEG = 15;
export const AMBIGUITY_SEPARATION = 0.002;
// Approach cone for method C (half-angle): candidates must preserve the
// requested relationship, never cross sides or go behind the actor.
export const APPROACH_CONE_COS = Math.cos((25 * Math.PI) / 180);
// Ray sampling step for method B / bounds fallback.
export const RESOLVE_RAY_STEP = 0.001;

function framesNear(world, raw, budget, actorRadius) {
    const out = [];
    for (const s of world.allSolids()) {
        const f = world.constructor.solidFrame(s);
        if (s.kind === 'cylinder') {
            // Round solid: exact disc push-out (the orb path), never its bbox.
            const R = f.halfExtents.x;
            const d = Math.hypot(raw.x - f.center.x, raw.z - f.center.z);
            if (d < budget + actorRadius + R + 1e-9) out.push({ orb: { x: f.center.x, z: f.center.z, R }, d });
            continue;
        }
        const hx = f.halfExtents.x, hz = f.halfExtents.z;
        const q = nearestFootprintPoint({ x: f.center.x, z: f.center.z }, hx, hz, f.yaw, raw.x, raw.z);
        const d = Math.hypot(raw.x - q.x, raw.z - q.z);
        if (d < budget + actorRadius + Math.max(hx, hz) + 1e-9) out.push({ f, q, d });
    }
    for (const e of world.entitiesWithComponent('collision')) {
        const cc = e.components.collision;
        if (!cc?.blocksMovement || e.id === undefined) continue;
        if (cc.shape === 'sphere') {
            const o = e.transform.position;
            const R = cc.radius * (e.transform.scale ?? 1);
            const d = Math.hypot(raw.x - o.x, raw.z - o.z);
            if (d < budget + actorRadius + R + 1e-9) {
                out.push({ orb: { x: o.x, z: o.z, R }, d });
            }
        }
    }
    return out;
}

function pushOutFromBox(world, f, raw, actorRadius) {
    void world;
    const hx = f.halfExtents.x + actorRadius, hz = f.halfExtents.z + actorRadius;
    const c = Math.cos(f.yaw), s = Math.sin(f.yaw);
    const ox = raw.x - f.center.x, oz = raw.z - f.center.z;
    const lx = c * ox - s * oz, lz = s * ox + c * oz;
    if (Math.abs(lx) < hx && Math.abs(lz) < hz) {
        // Raw inside the expanded frame: push out along the minimum-
        // penetration face (canonical local frame, exact). Near a corner
        // vertex (both pens within the ambiguity band) there is no single
        // obvious face: the caller decides ambiguity. Returns an array.
        const penX = hx - Math.abs(lx), penZ = hz - Math.abs(lz);
        const faces = [];
        const sx = lx >= 0 ? 1 : -1, sz = lz >= 0 ? 1 : -1;
        faces.push({ elx: sx * hx, elz: lz, pen: penX });
        faces.push({ elx: lx, elz: sz * hz, pen: penZ });
        faces.sort((p, q) => p.pen - q.pen);
        const picks = (faces[1].pen - faces[0].pen <= 0.001) ? faces : faces.slice(0, 1);
        return picks.map(({ elx, elz }) => {
            const ex = elx - lx, ez = elz - lz;
            const wx = c * ex + s * ez, wz = -s * ex + c * ez;
            const mag = Math.hypot(wx, wz);
            return { x: raw.x + wx, z: raw.z + wz, nx: wx / (mag || 1), nz: wz / (mag || 1), mag };
        });
    }
    const q = nearestFootprintPoint({ x: f.center.x, z: f.center.z }, hx, hz, f.yaw, raw.x, raw.z);
    const d = Math.hypot(raw.x - q.x, raw.z - q.z);
    if (d < 1e-12) return null;
    const nx = (raw.x - q.x) / d, nz = (raw.z - q.z) / d;
    return { x: q.x, z: q.z, nx, nz, mag: d };
}

function pushOutFromOrb(orb, raw, actorRadius) {
    const dx = raw.x - orb.x, dz = raw.z - orb.z;
    const d = Math.hypot(dx, dz) || 1e-12;
    const surf = orb.R + actorRadius;
    if (d >= surf) return null;
    return { x: orb.x + (dx / d) * surf, z: orb.z + (dz / d) * surf, nx: dx / d, nz: dz / d, mag: surf - d };
}

// Legality at the actor's current elevation (no floor/elevation changes:
// wrong-floor and object-top resolutions are refused by construction).
function makeLegal(world, entity, actorRadius) {
    const y = entity.transform.position.y;
    return (x, z) => world.isPoseFree(entity, { x, y, z }, actorRadius, 0);
}

function footprintCentroid(world) {
    const fp = world.space.footprint;
    let x = 0, z = 0;
    for (const [px, pz] of fp) { x += px; z += pz; }
    return { x: x / fp.length, z: z / fp.length };
}

// Walk from `from` along unit (ux,uz) up to `maxDist`, first legal wins.
// Returns {x, z, mag} (mag = distance walked) or null.
function rayFirstLegal(isLegal, from, ux, uz, maxDist) {
    const n = Math.max(1, Math.ceil(maxDist / RESOLVE_RAY_STEP));
    for (let i = 0; i <= n; i++) {
        const d = Math.min(maxDist, i * RESOLVE_RAY_STEP);
        const x = from.x + ux * d, z = from.z + uz * d;
        if (isLegal(x, z)) return { x, z, mag: d };
    }
    return null;
}

// Ambiguity across surviving candidates: two with magnitudes within the
// band whose normals diverge (or positions separate) -> ambiguous.
function findAmbiguity(cands) {
    for (let i = 0; i < cands.length; i++) {
        for (let j = i + 1; j < cands.length; j++) {
            const a = cands[i], b = cands[j];
            if (Math.abs(a.mag - b.mag) > AMBIGUITY_MAG_BAND) continue;
            const sep = Math.hypot(a.x - b.x, a.z - b.z);
            const dot = (a.nx ?? 0) * (b.nx ?? 0) + (a.nz ?? 0) * (b.nz ?? 0);
            const ang = Math.acos(Math.max(-1, Math.min(1, dot))) * 180 / Math.PI;
            if (sep > AMBIGUITY_SEPARATION || ang > AMBIGUITY_NORMAL_DEG) {
                return { a, b, sep, ang };
            }
        }
    }
    return null;
}

// Top-level resolution. Returns { status, requested, resolved, mag,
// reason, normal }. resolved === requested (same values) on RAW LEGAL.
// actorPos = current actor XZ (approach relationship + bounds fallback).
export function resolveDestination(world, entity, actorPos, raw, { budget = null, method = 'C', actorRadius = 0.35 } = {}) {
    // Circle law: null budget inspects only the actor-radius circle around
    // the raw click. An explicit budget keeps the legacy threshold path.
    const radius = budget ?? actorRadius;
    const requested = { x: raw.x, z: raw.z };
    const isLegal = makeLegal(world, entity, actorRadius);
    if (isLegal(raw.x, raw.z)) {
        return { status: 'RAW LEGAL', requested, resolved: { ...requested }, mag: 0, reason: 'raw-legal', normal: null };
    }
    const near = framesNear(world, raw, radius, actorRadius);
    const cands = [];
    const flatPush = (n) => {
        if (n.orb) {
            const c = pushOutFromOrb(n.orb, raw, actorRadius);
            return c ? [c] : [];
        }
        const r = pushOutFromBox(world, n.f, raw, actorRadius);
        if (!r) return [];
        return Array.isArray(r) ? r : [r];
    };
    if (method === 'A' || method === 'C') {
        for (const n of near) {
            for (const c of flatPush(n)) {
                if (c.mag > radius + 1e-9) continue;
                if (!isLegal(c.x, c.z)) continue;
                cands.push(c);
            }
        }
        // World-bounds fallback: nearest legal toward the floor centroid,
        // ONLY when the raw sits outside every expanded frame. Inside one,
        // the centroid ray would shortcut around the expanded corner and
        // spuriously rival the face the user actually clicked.
        {
            const insideAny = near.some((n) => {
                if (n.orb) return Math.hypot(raw.x - n.orb.x, raw.z - n.orb.z) < n.orb.R + actorRadius;
                const c = Math.cos(n.f.yaw), s = Math.sin(n.f.yaw);
                const ox = raw.x - n.f.center.x, oz = raw.z - n.f.center.z;
                return Math.abs(c * ox - s * oz) < n.f.halfExtents.x + actorRadius
                    && Math.abs(s * ox + c * oz) < n.f.halfExtents.z + actorRadius;
            });
            if (!insideAny) {
                const cen = footprintCentroid(world);
                const bx = cen.x - raw.x, bz = cen.z - raw.z;
                const bl = Math.hypot(bx, bz);
                if (bl > 1e-9) {
                    const hit = rayFirstLegal(isLegal, raw, bx / bl, bz / bl, radius);
                    if (hit) cands.push({ ...hit, nx: bx / bl, nz: bz / bl, bounds: true });
                }
            }
        }
    }
    if (method === 'B') {
        // Approach ray: actor -> raw, walk back from raw to first legal.
        const rx = raw.x - actorPos.x, rz = raw.z - actorPos.z;
        const rl = Math.hypot(rx, rz);
        if (rl > 1e-9) {
            const hit = rayFirstLegal(isLegal, raw, -rx / rl, -rz / rl, radius);
            if (hit) {
                // Normal at the resolved point: direction of travel out.
                cands.push({ ...hit, nx: -rx / rl, nz: -rz / rl });
            }
        }
    }
    if (method === 'C') {
        // Constrain A's survivors to the requested approach relationship:
        // forward cone around actor->raw, and no overshoot past the request
        // (a far-face candidate beyond the click is a different request).
        const rx = raw.x - actorPos.x, rz = raw.z - actorPos.z;
        const rl = Math.hypot(rx, rz) || 1;
        const kept = cands.filter((c) => {
            const cx = c.x - actorPos.x, cz = c.z - actorPos.z;
            const cl = Math.hypot(cx, cz) || 1;
            if ((cx * rx + cz * rz) / (cl * rl) < APPROACH_CONE_COS) return false;
            if (cl > rl + 1e-9) return false;
            return true;
        });
        cands.length = 0;
        cands.push(...kept);
    }
    if (cands.length === 0) {
        // Distinguish over-threshold (a face is near but beyond authority)
        // from unresolved (nothing local at all: deep inside / far field).
        // The circle law has no threshold band: beyond the circle is
        // simply UNRESOLVED. OVER BUDGET survives on the explicit-budget
        // path only (A/B comparison baseline).
        let nearestMag = Infinity;
        for (const n of near) {
            for (const c of flatPush(n)) nearestMag = Math.min(nearestMag, c.mag);
        }
        if (budget !== null && nearestMag < Infinity && nearestMag <= budget * 4) {
            return { status: 'OVER BUDGET', requested, resolved: null, mag: nearestMag, reason: 'nearestbeyond-budget', normal: null };
        }
        return { status: 'UNRESOLVED', requested, resolved: null, mag: nearestMag, reason: 'no-local-candidate', normal: null };
    }
    cands.sort((p, q) => p.mag - q.mag);
    const amb = findAmbiguity(cands);
    if (amb) {
        return {
            status: 'AMBIGUOUS', requested, resolved: null, mag: Math.min(amb.a.mag, amb.b.mag),
            reason: `symmetric-faces sep=${amb.sep.toFixed(4)} ang=${amb.ang.toFixed(1)}`, normal: null,
        };
    }
    const best = cands[0];
    return {
        status: 'RESOLVED LOCAL', requested,
        resolved: { x: best.x, z: best.z }, mag: best.mag,
        reason: best.bounds ? 'floor-edge' : 'expanded-face', normal: { nx: best.nx, nz: best.nz },
    };
}

export function formatDst({ shape = 'YBX', yaw, pen, budget = null, method = 'C' }) {
    const b = budget === null ? 'R' : String(Math.round(budget * 1000)).padStart(3, '0');
    return `DST/${shape}/y${yaw}/p${String(Math.round(pen * 1000)).padStart(3, '0')}/b${b}/M${method}`;
}

export function parseDst(id) {
    const m = /^DST\/([A-Z]+)\/y(-?\d+(?:\.\d+)?)\/p(\d+)\/b(R|\d+)\/M([ABC])$/.exec(id);
    if (!m) throw new Error(`[lab] bad dst id: ${id}`);
    return { shape: m[1], yaw: Number(m[2]), pen: Number(m[3]) / 1000, budget: m[4] === 'R' ? null : Number(m[4]) / 1000, method: m[5] };
}
