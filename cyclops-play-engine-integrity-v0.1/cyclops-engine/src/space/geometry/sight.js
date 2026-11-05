// Sight — what the camera can actually see. Pure and DOM-free.
//
// The player-standard contract: anything that acts the way a person
// plays (box selection, the agent's view) only ever learns about a
// thing through the camera. A thing is visible when it projects inside
// the view rectangle AND an uninterrupted line of sight from the eye
// reaches some part of its body. Hidden behind a solid, off-screen, or
// behind the camera means not seen — exactly as for a person.
//
// worldToScreen is the exact inverse of input.js screenRay (same eye,
// same basis, same field of view), so a point seen at pixel (x, y) is
// the point a click at (x, y) aims through.

import { World } from './world.js';
import { screenRay, resolveWorldHit } from './input.js';
import { distanceSquaredSegmentToBox, distanceSquaredSegmentToCylinder, distanceSquaredSegmentToWedge } from './geometry.js';

// Sight-line sampling stride (m). Finer than the thinnest authored solid
// in the shipped rooms (0.3 m ledges), so a ledge never hides between
// two samples.
export const SIGHT_STEP = 0.05;

function viewBasis(camera, target) {
    const eye = camera.position;
    const fx = target.x - eye.x, fy = target.y - eye.y, fz = target.z - eye.z;
    const flen = Math.hypot(fx, fy, fz);
    if (flen < 1e-9) return null;
    const f = { x: fx / flen, y: fy / flen, z: fz / flen };
    let right = { x: -f.z, y: 0, z: f.x };
    const rlen = Math.hypot(right.x, right.z);
    right = rlen < 1e-9 ? { x: 1, y: 0, z: 0 } : { x: right.x / rlen, y: 0, z: right.z / rlen };
    const up = {
        x: right.y * f.z - right.z * f.y,
        y: right.z * f.x - right.x * f.z,
        z: right.x * f.y - right.y * f.x,
    };
    return { eye, f, right, up };
}

/**
 * Project a world point to canvas pixels (rect space, like clientX/Y).
 * Returns { x, y, depth } or null when the point is behind the eye or
 * the view is degenerate. Does NOT clip to the rectangle — see onScreen.
 */
export function worldToScreen(camera, target, rect, point) {
    const b = viewBasis(camera, target);
    if (!b || !rect || rect.width <= 0 || rect.height <= 0) return null;
    const vx = point.x - b.eye.x, vy = point.y - b.eye.y, vz = point.z - b.eye.z;
    const depth = vx * b.f.x + vy * b.f.y + vz * b.f.z;
    if (!(depth > camera.near)) return null;
    const tanH = Math.tan(camera.fovY / 2);
    const aspect = camera.viewportWidth / camera.viewportHeight;
    const nx = (vx * b.right.x + vy * b.right.y + vz * b.right.z) / (depth * tanH * aspect);
    const ny = (vx * b.up.x + vy * b.up.y + vz * b.up.z) / (depth * tanH);
    return {
        x: rect.left + ((nx + 1) / 2) * rect.width,
        y: rect.top + ((1 - ny) / 2) * rect.height,
        depth,
    };
}

export function onScreen(rect, p) {
    return !!p && p.x >= rect.left && p.x < rect.left + rect.width && p.y >= rect.top && p.y < rect.top + rect.height;
}

function pointInsideSolid(solid, x, y, z) {
    if (solid.kind === 'wedge') return distanceSquaredSegmentToWedge(x, z, y, y, solid) <= 0;
    if (solid.kind === 'cylinder') return distanceSquaredSegmentToCylinder(x, z, y, y, solid) <= 0;
    const f = World.solidFrame(solid);
    return distanceSquaredSegmentToBox(x, z, y, y, f.center, f.halfExtents, f.yaw) <= 0;
}

function pointInsideBlocker(entity, x, y, z) {
    const c = entity.components.collision;
    const o = entity.transform.position;
    const s = entity.transform.scale ?? 1;
    if (c.shape === 'sphere') {
        const r = c.radius * s;
        return (x - o.x) ** 2 + (y - o.y) ** 2 + (z - o.z) ** 2 <= r * r;
    }
    const h = c.halfExtents;
    return Math.abs(x - o.x) <= h.x * s && Math.abs(y - o.y) <= h.y * s && Math.abs(z - o.z) <= h.z * s;
}

/**
 * True when nothing opaque lies on the segment from `from` to `to`:
 * authored solids, the derived perimeter walls, and blocking entities
 * (stones, pillars) other than `ignoreId` (the thing being looked at).
 * Actors never hide each other — they are not obstacles to movement
 * either.
 */
export function lineOfSightClear(world, from, to, ignoreId = null) {
    const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
    const len = Math.hypot(dx, dy, dz);
    const steps = Math.max(1, Math.ceil(len / SIGHT_STEP));
    const solids = world.allSolids();
    const blockers = [];
    for (const e of world.allEntities()) if (e.components.collision?.blocksMovement && e.id !== ignoreId) blockers.push(e);
    // Skip the last sample: the target point sits on the body's surface
    // and may graze the very floor it stands on.
    for (let k = 1; k < steps; k++) {
        const t = k / steps;
        const x = from.x + dx * t, y = from.y + dy * t, z = from.z + dz * t;
        if (y < 0) return false;
        for (const s of solids) if (pointInsideSolid(s, x, y, z)) return false;
        for (const e of blockers) if (pointInsideBlocker(e, x, y, z)) return false;
    }
    return true;
}

/** Sample points on an entity's body: head, middle, near the feet. */
export function bodySamples(entity) {
    const p = entity.transform.position;
    const hh = World.entityHalfHeight(entity);
    return [
        { x: p.x, y: p.y + hh * 0.85, z: p.z },
        { x: p.x, y: p.y, z: p.z },
        { x: p.x, y: p.y - hh * 0.7, z: p.z },
    ];
}

// Extra pick radius (m) around an actor's body: forgiving, like a person
// clicking "on" a small figure.
export const PICK_PAD = 0.15;

/**
 * The actor a click ray lands on: the nearest body the ray meets before
 * any surface, with clear sight from the eye. Actors in front cover
 * actors behind them, exactly as on screen. Null when none.
 */
export function pickActor(world, ray) {
    const hit = resolveWorldHit(ray, world);
    const o = ray.origin, d = ray.direction;
    const tMax = hit ? Math.hypot(hit.position.x - o.x, hit.position.y - o.y, hit.position.z - o.z) + 0.5 : Infinity;
    let best = null, bestT = Infinity;
    for (const u of world.entitiesWithComponent('actor')) {
        const p = u.transform.position;
        const r = (u.components.collision?.halfExtents?.x ?? 0.3) + PICK_PAD;
        const hh = World.entityHalfHeight(u);
        // Ray vs the body's vertical cylinder: the XZ circle interval,
        // clipped to the height band, entered at its first t.
        const ox = o.x - p.x, oz = o.z - p.z;
        const A = d.x * d.x + d.z * d.z, B = 2 * (ox * d.x + oz * d.z), C = ox * ox + oz * oz - r * r;
        let t0, t1;
        if (A < 1e-12) { if (C > 0) continue; t0 = -Infinity; t1 = Infinity; } else {
            const disc = B * B - 4 * A * C;
            if (disc < 0) continue;
            const q = Math.sqrt(disc);
            t0 = (-B - q) / (2 * A); t1 = (-B + q) / (2 * A);
        }
        const lo = p.y - hh, hi = p.y + hh + PICK_PAD;
        if (Math.abs(d.y) < 1e-12) { if (o.y < lo || o.y > hi) continue; } else {
            let ya = (lo - o.y) / d.y, yb = (hi - o.y) / d.y;
            if (ya > yb) [ya, yb] = [yb, ya];
            t0 = Math.max(t0, ya); t1 = Math.min(t1, yb);
        }
        t0 = Math.max(t0, 0);
        if (t0 > t1 || t0 >= tMax || t0 >= bestT) continue;
        const at = { x: o.x + d.x * t0, y: o.y + d.y * t0, z: o.z + d.z * t0 };
        if (!lineOfSightClear(world, o, at)) continue;
        best = u; bestT = t0;
    }
    return best;
}

/**
 * Where a person sees an entity, or null when they cannot. Returns the
 * pixel of the first body sample (head, middle, feet) in sight — for an
 * actor, the first one a click would actually land on, so a figure half
 * covered by another is aimed at its uncovered part — plus { radius },
 * the body's apparent half-width in pixels.
 */
export function seenAt(world, camera, target, rect, entity) {
    const actor = !!entity.components.actor;
    for (const s of bodySamples(entity)) {
        const px = worldToScreen(camera, target, rect, s);
        if (!onScreen(rect, px)) continue;
        if (!lineOfSightClear(world, camera.position, s, entity.id)) continue;
        if (actor && pickActor(world, screenRay(camera, target, rect, px.x, px.y)) !== entity) continue;
        const tanH = Math.tan(camera.fovY / 2);
        const halfW = entity.components.collision?.halfExtents?.x ?? 0.3;
        return { x: px.x, y: px.y, radius: (halfW / (px.depth * tanH)) * (rect.height / 2) };
    }
    return null;
}
