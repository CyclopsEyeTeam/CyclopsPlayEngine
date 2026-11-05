// Geometry — pure authored-space math. No World, no DOM, no rendering.
//
// The authored footprint polygon is truth. Everything here derives from
// it: validation, containment, perimeter wall runs, render triangles.
// Deterministic, dependency-free, headless-testable.
//
// Conventions: footprint is an array of [x, z] points in order (either
// winding); y-up; yaw rotates about +Y with facing (sin yaw, cos yaw).

/** Signed area (positive = counter-clockwise in XZ). Zero means degenerate. */
export function signedArea(footprint) {
    let sum = 0;
    for (let i = 0; i < footprint.length; i++) {
        const [x1, z1] = footprint[i];
        const [x2, z2] = footprint[(i + 1) % footprint.length];
        sum += x1 * z2 - x2 * z1;
    }
    return sum / 2;
}

function segmentsIntersect(a, b, c, d) {
    const denom = (b.x - a.x) * (d.z - c.z) - (b.z - a.z) * (d.x - c.x);
    if (denom === 0) return false; // parallel (collinear overlap rejected as degenerate elsewhere)
    const t = ((c.x - a.x) * (d.z - c.z) - (c.z - a.z) * (d.x - c.x)) / denom;
    const u = ((c.x - a.x) * (b.z - a.z) - (c.z - a.z) * (b.x - a.x)) / denom;
    return t > 0 && t < 1 && u > 0 && u < 1;
}

/**
 * Validate a footprint polygon. Returns structured issue records
 * (path/problem/expected/actual/hint) — empty means valid. Rejects:
 * non-arrays, fewer than 3 points, non-finite coordinates, duplicate
 * consecutive points, self-intersection, zero area.
 */
export function validateFootprint(footprint, path = 'space.footprint') {
    const issues = [];
    const fail = (problem, expected, actual, hint) => issues.push({ path, problem, expected, actual, hint });
    if (!Array.isArray(footprint)) {
        fail('not-an-array', 'array of [x, z] points', typeof footprint, 'author space.footprint as a point list');
        return issues;
    }
    if (footprint.length < 3) {
        fail('too-few-points', 'at least 3 points', `${footprint.length} points`, 'a room needs 3+ corners');
        return issues;
    }
    footprint.forEach(([x, z], i) => {
        if (typeof x !== 'number' || !Number.isFinite(x) || typeof z !== 'number' || !Number.isFinite(z)) {
            issues.push({
                path: `${path}[${i}]`,
                problem: 'non-finite-coordinate',
                expected: '[finite x, finite z]',
                actual: JSON.stringify(footprint[i]),
                hint: 'use finite numbers for every corner',
            });
        }
    });
    if (issues.length > 0) return issues;
    const pts = footprint.map(([x, z]) => ({ x, z }));
    for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if (a.x === b.x && a.z === b.z) {
            fail('duplicate-consecutive-point', 'distinct consecutive corners', `points ${i} and ${(i + 1) % pts.length} identical`, 'remove the repeated corner');
        }
    }
    for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
            // Adjacent edges (and first/last) share a vertex; skip those pairs.
            if (j === i + 1) continue;
            if (i === 0 && j === pts.length - 1) continue;
            if (segmentsIntersect(pts[i], pts[(i + 1) % pts.length], pts[j], pts[(j + 1) % pts.length])) {
                fail('self-intersection', 'a simple (non-crossing) polygon', `edges ${i} and ${j} cross`, 'reorder corners so edges only meet at neighbours');
            }
        }
    }
    if (signedArea(footprint) === 0) {
        fail('zero-area', 'non-zero enclosed area', 'collinear/degenerate points', 'spread the corners over real area');
    }
    return issues;
}

/** Point-in-polygon on XZ (ray cast). Boundary counts as inside. */
export function containsPoint(footprint, x, z) {
    let inside = false;
    for (let i = 0, j = footprint.length - 1; i < footprint.length; j = i++) {
        const [xi, zi] = footprint[i];
        const [xj, zj] = footprint[j];
        // On-edge check: cross product ~0 and within segment bounds.
        const cross = (x - xi) * (zj - zi) - (z - zi) * (xj - xi);
        if (Math.abs(cross) < 1e-9
            && x >= Math.min(xi, xj) - 1e-9 && x <= Math.max(xi, xj) + 1e-9
            && z >= Math.min(zi, zj) - 1e-9 && z <= Math.max(zi, zj) + 1e-9) {
            return true;
        }
        if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) {
            inside = !inside;
        }
    }
    return inside;
}

/**
 * Derive perimeter wall solids from footprint edges, in winding/index
 * order. Each wall is a yawed box centred on its edge midpoint, length
 * edge + thickness (covers convex corners), full room height.
 * Deterministic ids: perimeter-{edgeIndex}. Marked derived:true —
 * in-memory only, never serialized.
 */
export function derivePerimeterWalls(space) {
    const { footprint, height, wallThickness } = space;
    const walls = [];
    for (let i = 0; i < footprint.length; i++) {
        const [x1, z1] = footprint[i];
        const [x2, z2] = footprint[(i + 1) % footprint.length];
        const dx = x2 - x1, dz = z2 - z1;
        const edgeLen = Math.sqrt(dx * dx + dz * dz);
        // Local X must align with the edge direction: rotY maps
        // (1,0,0) to (cos yaw, 0, -sin yaw).
        const yaw = Math.atan2(-dz, dx);
        walls.push({
            id: `perimeter-${i}`,
            kind: 'box',
            transform: {
                position: { x: (x1 + x2) / 2, y: height / 2, z: (z1 + z2) / 2 },
                yaw,
                scale: 1,
            },
            size: { x: edgeLen + wallThickness, y: height, z: wallThickness },
            surfaceId: space.wallSurface,
            derived: true,
        });
    }
    return walls;
}

/**
 * Nearest world XZ on a yawed box footprint (centre, x/z half extents,
 * yaw) to a query point: the contact-face point. Interior queries
 * return themselves. Pure; used by flush-union corner treatment to
 * compare surface heights exactly where two solids meet.
 */
export function nearestFootprintPoint(center, hx, hz, yaw, x, z) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const ox = x - center.x, oz = z - center.z;
    const lx = Math.max(-hx, Math.min(hx, c * ox - s * oz));
    const lz = Math.max(-hz, Math.min(hz, s * ox + c * oz));
    return { x: center.x + c * lx + s * lz, z: center.z - s * lx + c * lz };
}

/**
 * Ordered world-XZ loop tracing the exact clearance-`margin` envelope
 * (rounded rectangle) around a yawed box footprint: straight runs offset
 * by `margin` from each face joined by quarter-arcs of radius `margin`
 * about the corners. Every returned point sits at clearance `margin` by
 * construction. Pure; validation asserts the invariant, and the
 * DEBUG-ONLY collision overlay draws it. Not closed (caller wraps).
 */
export function expandedBoundaryLoop(cx, cz, hx, hz, yaw, margin, step = 0.008) {
    const local = [];
    const edge = (fixed, from, to, isX) => {
        const n = Math.max(1, Math.ceil(Math.abs(to - from) / step));
        for (let i = 0; i < n; i++) {
            const t = from + ((to - from) * i) / n;
            local.push(isX ? [t, fixed] : [fixed, t]);
        }
    };
    const arc = (qx, qz, a0) => {
        const n = Math.max(1, Math.ceil(((Math.PI / 2) * margin) / step));
        for (let i = 0; i < n; i++) {
            const a = a0 + ((Math.PI / 2) * i) / n;
            local.push([qx * hx + Math.cos(a) * margin, qz * hz + Math.sin(a) * margin]);
        }
    };
    edge(hx + margin, -hz, hz, false);
    arc(1, 1, 0);
    edge(hz + margin, hx, -hx, true);
    arc(-1, 1, Math.PI / 2);
    edge(-hx - margin, hz, -hz, false);
    arc(-1, -1, Math.PI);
    edge(-hz - margin, -hx, hx, true);
    arc(1, -1, -Math.PI / 2);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    return local.map(([lx, lz]) => [cx + c * lx + s * lz, cz - s * lx + c * lz]);
}

/**
 * Exact 2D distance from segment AB to a yawed box footprint. Zero when
 * an endpoint is inside or the segment pierces the boundary; otherwise
 * the minimum over rect corners to the segment and endpoints to the
 * rect (distance between convex sets attains at vertex-edge pairs, so
 * a near-corner graze with far endpoints still measures correctly).
 * Pure; gates envelope-routing candidacy.
 */
export function segmentBoxDist(ax, az, bx, bz, cx, cz, hx, hz, yaw) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const toLocal = (x, z) => {
        const ox = x - cx, oz = z - cz;
        return [c * ox - s * oz, s * ox + c * oz];
    };
    const [p, q] = [toLocal(ax, az), toLocal(bx, bz)];
    const inside = ([x, z]) => Math.abs(x) <= hx && Math.abs(z) <= hz;
    if (inside(p) || inside(q)) return 0;
    const orient = (a, b, d) => (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
    const crosses = (a, b, d, e) => {
        const o1 = orient(a, b, d), o2 = orient(a, b, e), o3 = orient(d, e, a), o4 = orient(d, e, b);
        return ((o1 > 0) !== (o2 > 0) || o1 === 0 || o2 === 0)
            && ((o3 > 0) !== (o4 > 0) || o3 === 0 || o4 === 0);
    };
    const corners = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]];
    for (let i = 0; i < 4; i++) {
        if (crosses(p, q, corners[i], corners[(i + 1) % 4])) return 0;
    }
    const ptSeg = (c0) => {
        const vx = q[0] - p[0], vz = q[1] - p[1];
        const len2 = vx * vx + vz * vz;
        const t = len2 > 0 ? Math.max(0, Math.min(1, ((c0[0] - p[0]) * vx + (c0[1] - p[1]) * vz) / len2)) : 0;
        return Math.hypot(c0[0] - (p[0] + t * vx), c0[1] - (p[1] + t * vz));
    };
    const endDist = ([x, z]) => Math.hypot(Math.max(Math.abs(x) - hx, 0), Math.max(Math.abs(z) - hz, 0));
    return Math.min(endDist(p), endDist(q), ...corners.map(ptSeg));
}

/**
 * Tangent touches from an exterior XZ point to the clearance-R rounded
 * envelope of a yawed box footprint: tangents to the four corner
 * circles (centre = corner, radius R), kept only when the touch point
 * lands on that corner's arc span (a finite point's tangents can only
 * touch arcs, never edge middles). Returns [{x, z, side}] sorted by
 * touch angle, where side = obstacle side relative to travel P→touch
 * (+1 obstacle left, −1 right); the two touches of a strictly exterior
 * point always oppose. Empty when P sits inside the envelope. Pure.
 */
export function envelopeTangentTouches(cx, cz, hx, hz, yaw, R, px, pz) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const toWorld = (lx, lz) => [cx + c * lx + s * lz, cz - s * lx + c * lz];
    const norm = (a) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const out = [];
    const defs = [[1, 1, 0], [1, -1, -Math.PI / 2], [-1, 1, Math.PI / 2], [-1, -1, Math.PI]];
    for (const [qx, qz, a0] of defs) {
        const [ccx, ccz] = toWorld(qx * hx, qz * hz);
        const dx = px - ccx, dz = pz - ccz;
        const L = Math.hypot(dx, dz);
        if (!(L > R + 1e-12)) continue;
        const phi = Math.atan2(dz, dx);
        const gamma = Math.acos(Math.max(-1, Math.min(1, R / L)));
        for (const tt of [phi + gamma, phi - gamma]) {
            // Span membership on the circle: relative angle from the
            // arc start must stay inside the quarter span (wrap-safe
            // via norm).
            const rel = norm(norm(tt + yaw) - norm(a0));
            if (rel > Math.PI / 2 + 1e-9) continue;
            const tx = ccx + R * Math.cos(tt), tz = ccz + R * Math.sin(tt);
            const side = Math.sign((tx - px) * (cz - tz) - (tz - pz) * (cx - tx)) || 0;
            out.push({ x: tx, z: tz, side, angle: norm(tt) });
        }
    }
    out.sort((a, b) => a.angle - b.angle);
    const deduped = [];
    for (const t of out) {
        if (!deduped.some((u) => Math.hypot(u.x - t.x, u.z - t.z) < 1e-9)) deduped.push(t);
    }
    return deduped;
}

/**
 * XZ containment in a yawed box frame: is world (x, z) inside the box's
 * horizontal extent (boundary counts as inside)? Pure; used by support
 * resolution to test solid top faces.
 */
export function containsXZ(center, halfExtents, yaw, x, z, eps = 1e-9) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const ox = x - center.x, oz = z - center.z;
    const lx = c * ox - s * oz;
    const lz = s * ox + c * oz;
    return Math.abs(lx) <= halfExtents.x + eps && Math.abs(lz) <= halfExtents.z + eps;
}

/**
 * Squared distance from a point to a yawed box (OBB). Rotates the offset
 * into the box frame, clamps per axis (full 3D: yawed walls have real
 * height), measures the remainder. Exact — this is what closes the V0
 * yaw lie: the same yaw rendering honours is honoured here.
 */
export function distanceSquaredToBox(point, center, halfExtents, yaw) {
    const ox = point.x - center.x, oy = point.y - center.y, oz = point.z - center.z;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    // World→local is the transpose of rotY(yaw).
    const lx = c * ox - s * oz;
    const ly = oy;
    const lz = s * ox + c * oz;
    const qx = Math.max(Math.abs(lx) - halfExtents.x, 0);
    const qy = Math.max(Math.abs(ly) - halfExtents.y, 0);
    const qz = Math.max(Math.abs(lz) - halfExtents.z, 0);
    return qx * qx + qy * qy + qz * qz;
}

/**
 * Squared distance from a VERTICAL world segment (fixed x/z, y in
 * [y0, y1]) to a yawed box. Yaw rotates about Y, so the segment stays
 * vertical in the box frame: XZ clamps once, Y measures interval gap.
 * Exact. Collision probes an entity's full vertical range with this —
 * a head-height slab blocks, a high platform above does not, and
 * resting contact on a support reads as touching (callers apply the
 * actor margin, which keeps support contact free).
 */
export function distanceSquaredSegmentToBox(x, z, y0, y1, center, halfExtents, yaw) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const ox = x - center.x, oz = z - center.z;
    const lx = c * ox - s * oz;
    const lz = s * ox + c * oz;
    const qx = Math.max(Math.abs(lx) - halfExtents.x, 0);
    const qz = Math.max(Math.abs(lz) - halfExtents.z, 0);
    const lo = center.y - halfExtents.y, hi = center.y + halfExtents.y;
    const qy = y1 < lo ? lo - y1 : y0 > hi ? y0 - hi : 0;
    return qx * qx + qy * qy + qz * qz;
}

/**
 * Wedge slope frame: a wedge is an ordinary yawed bounding box whose
 * top face is a plane varying linearly along one local horizontal
 * axis — general geometry (positions and extents), never stair
 * semantics. `slope` is { axis: 'x'|'z', lowTop, highTop }: top heights
 * ABOVE the bbox bottom at the local −axis and +axis ends. The bottom
 * face stays flat; sides stay vertical below the plane.
 */
export function wedgeFrame(solid) {
    const s = solid.transform.scale;
    const hx = (solid.size.x / 2) * s, hy = (solid.size.y / 2) * s, hz = (solid.size.z / 2) * s;
    return {
        center: { ...solid.transform.position },
        hx, hy, hz,
        yaw: solid.transform.yaw,
        axis: solid.slope.axis,
        lo: solid.slope.lowTop * s,
        hi: solid.slope.highTop * s,
    };
}

/**
 * Cylinder frame: an upright round solid. size.x = size.z = diameter
 * (the loader enforces it), size.y = height; flat top, vertical side,
 * flat bottom. Yaw is depiction-only (the solid is rotationally
 * symmetric).
 */
export function cylinderFrame(solid) {
    const s = solid.transform.scale;
    return { center: { ...solid.transform.position }, r: (solid.size.x / 2) * s, hy: (solid.size.y / 2) * s };
}

/**
 * Squared distance from a VERTICAL world segment to a cylinder solid:
 * radial gap beyond the radius, vertical interval gap. Exact (the
 * nearest point of a vertical segment to an upright cylinder separates
 * into radial and vertical parts).
 */
export function distanceSquaredSegmentToCylinder(x, z, y0, y1, solid) {
    const f = cylinderFrame(solid);
    const qr = Math.max(Math.hypot(x - f.center.x, z - f.center.z) - f.r, 0);
    const lo = f.center.y - f.hy, hi = f.center.y + f.hy;
    const qy = y1 < lo ? lo - y1 : y0 > hi ? y0 - hi : 0;
    return qr * qr + qy * qy;
}

/** Nearest world XZ on a disc footprint (interior queries return themselves). */
export function nearestDiscPoint(center, r, x, z) {
    const dx = x - center.x, dz = z - center.z;
    const d = Math.hypot(dx, dz);
    if (d <= r) return { x, z };
    return { x: center.x + (dx / d) * r, z: center.z + (dz / d) * r };
}

/**
 * Exact 2D distance from segment AB to a disc (centre, radius r): the
 * point-segment distance from the centre less r, floored at zero.
 * Gates circle-frame routing candidacy as segmentBoxDist does for boxes.
 */
export function segmentCircleDist(ax, az, bx, bz, cx, cz, r) {
    const vx = bx - ax, vz = bz - az;
    const len2 = vx * vx + vz * vz;
    const t = len2 > 0 ? Math.max(0, Math.min(1, ((cx - ax) * vx + (cz - az) * vz) / len2)) : 0;
    return Math.max(0, Math.hypot(cx - (ax + t * vx), cz - (az + t * vz)) - r);
}

/**
 * Ordered world-XZ loop on the clearance envelope of a disc: the circle
 * of radius `rho` (disc radius + clearance) about the centre, sampled
 * at arc spacing `step` and never fewer than 32 vertices. Increasing
 * angle in (x, z), the same orientation expandedBoundaryLoop walks.
 * Not closed (caller wraps). Pure.
 */
export function circleEnvelopeLoop(cx, cz, rho, step = 0.008) {
    const n = Math.max(32, Math.ceil((2 * Math.PI * rho) / step));
    const out = [];
    for (let i = 0; i < n; i++) {
        const a = (2 * Math.PI * i) / n;
        out.push([cx + Math.cos(a) * rho, cz + Math.sin(a) * rho]);
    }
    return out;
}

/**
 * Tangent touches from an exterior XZ point to the circle of radius
 * `rho` about (cx, cz): the circle analogue of envelopeTangentTouches,
 * with the same record shape and side convention ([{x, z, side,
 * angle}], side = obstacle side relative to travel P→touch, sorted by
 * touch angle). Empty when P sits on or inside the circle. Pure.
 */
export function circleTangentTouches(cx, cz, rho, px, pz) {
    const norm = (a) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const dx = px - cx, dz = pz - cz;
    const L = Math.hypot(dx, dz);
    if (!(L > rho + 1e-12)) return [];
    const phi = Math.atan2(dz, dx);
    const gamma = Math.acos(Math.max(-1, Math.min(1, rho / L)));
    const out = [];
    for (const tt of [phi + gamma, phi - gamma]) {
        const tx = cx + rho * Math.cos(tt), tz = cz + rho * Math.sin(tt);
        const side = Math.sign((tx - px) * (cz - tz) - (tz - pz) * (cx - tx)) || 0;
        out.push({ x: tx, z: tz, side, angle: norm(tt) });
    }
    out.sort((a, b) => a.angle - b.angle);
    return out;
}

/** Highest absolute top of a solid (bbox top for boxes and cylinders). */
export function solidMaxTop(solid) {
    const s = solid.transform.scale;
    if (solid.kind === 'wedge') {
        const f = wedgeFrame(solid);
        return (f.center.y - f.hy) + Math.max(f.lo, f.hi);
    }
    return solid.transform.position.y + (solid.size.y / 2) * s;
}

/** Lowest absolute top of a solid (a wedge's low end; else its flat top). */
export function solidMinTop(solid) {
    if (solid.kind === 'wedge') {
        const f = wedgeFrame(solid);
        return (f.center.y - f.hy) + Math.min(f.lo, f.hi);
    }
    return solidMaxTop(solid);
}

/** Absolute top Y of a wedge at local slope-axis coordinate u. */
export function wedgeTopAtU(frame, u) {
    const h = frame.axis === 'x' ? frame.hx : frame.hz;
    const frac = (u + h) / (2 * h);
    return (frame.center.y - frame.hy) + frame.lo + frac * (frame.hi - frame.lo);
}

/**
 * Absolute walkable top of a solid at world (x, z), or null when the
 * XZ lies outside the solid's extent. Boxes are constant; wedges
 * evaluate their top plane — support height as geometric consequence
 * of position, never a stored level.
 */
export function solidTopAt(solid, x, z) {
    const s = solid.transform.scale;
    const yaw = solid.transform.yaw;
    if (solid.kind === 'wedge') {
        const f = wedgeFrame(solid);
        const c = Math.cos(yaw), sn = Math.sin(yaw);
        const ox = x - f.center.x, oz = z - f.center.z;
        const lx = c * ox - sn * oz, lz = sn * ox + c * oz;
        if (Math.abs(lx) > f.hx + 1e-9 || Math.abs(lz) > f.hz + 1e-9) return null;
        return wedgeTopAtU(f, f.axis === 'x' ? lx : lz);
    }
    if (solid.kind === 'cylinder') {
        const f = cylinderFrame(solid);
        if (Math.hypot(x - f.center.x, z - f.center.z) > f.r + 1e-9) return null;
        return f.center.y + f.hy;
    }
    const hx = (solid.size.x / 2) * s, hz = (solid.size.z / 2) * s;
    if (!containsXZ(solid.transform.position, { x: hx, z: hz }, yaw, x, z)) return null;
    return solid.transform.position.y + (solid.size.y / 2) * s;
}

/**
 * Squared distance from a VERTICAL world segment to a wedge solid.
 * The segment stays vertical in the yaw-only local frame, so XZ
 * clamps once and Y measures against the sloped top evaluated at the
 * clamped slope-axis coordinate (exact nearest-surface semantics for
 * the convex prism: top plane, vertical faces, flat bottom).
 */
export function distanceSquaredSegmentToWedge(x, z, y0, y1, solid) {
    const f = wedgeFrame(solid);
    const yaw = solid.transform.yaw;
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    const ox = x - f.center.x, oz = z - f.center.z;
    const lx = c * ox - sn * oz, lz = sn * ox + c * oz;
    const qx = Math.max(Math.abs(lx) - f.hx, 0);
    const qz = Math.max(Math.abs(lz) - f.hz, 0);
    const u = f.axis === 'x'
        ? Math.max(-f.hx, Math.min(f.hx, lx))
        : Math.max(-f.hz, Math.min(f.hz, lz));
    const top = wedgeTopAtU(f, u);
    const lo = f.center.y - f.hy;
    const qy = y1 < lo ? lo - y1 : y0 > top ? y0 - top : 0;
    return qx * qx + qy * qy + qz * qz;
}

/**
 * Ray vs wedge top plane (world in/out, local solve). Returns
 * { t, x, z, topY } or null when the ray approaches from anywhere
 * but above, starts inside the body, or lands outside the extent.
 */
export function rayVsWedgeTop(origin, dir, solid, eps = 1e-9) {
    const f = wedgeFrame(solid);
    const yaw = solid.transform.yaw;
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    const ox = origin.x - f.center.x, oy = origin.y - f.center.y, oz = origin.z - f.center.z;
    const lox = c * ox - sn * oz, loz = sn * ox + c * oz;
    const ldx = c * dir.x - sn * dir.z, ldz = sn * dir.x + c * dir.z;
    const h = f.axis === 'x' ? f.hx : f.hz;
    if (h < eps) return null;
    const m = (f.hi - f.lo) / (2 * h);
    const k = -f.hy + f.lo + m * h; // plane value (local y) at u = 0
    const u0 = f.axis === 'x' ? lox : loz;
    const du = f.axis === 'x' ? ldx : ldz;
    if (oy <= m * u0 + k + eps) return null; // origin not above the plane
    const denom = dir.y - m * du;
    if (denom >= -eps) return null; // not descending onto the plane
    const t = (m * u0 + k - oy) / denom;
    if (!(t > eps)) return null;
    const lx = lox + ldx * t, lz = loz + ldz * t;
    if (Math.abs(lx) > f.hx + eps || Math.abs(lz) > f.hz + eps) return null;
    const u = f.axis === 'x' ? lx : lz;
    return { t, x: origin.x + dir.x * t, z: origin.z + dir.z * t, topY: f.center.y + m * u + k };
}

/**
 * Nearest solid top face pierced by a ray, if any. Tests ONLY upward
 * faces (downward ray component, XZ inside the extent at the top),
 * returning { x, z, topY, solidId, t } at the smallest positive t — or
 * null. Boxes and cylinders solve a horizontal plane (cylinders test
 * the disc); wedges solve their top plane.
 * Pure geometry for click projection: the RAY reads authored
 * geometry, never render output; support itself still resolves from
 * canonical World state downstream.
 */
export function rayHitTop(origin, dir, solids, eps = 1e-9) {
    if (dir.y >= -eps) return null;
    let best = null;
    for (const solid of solids) {
        if (solid.kind === 'wedge') {
            const hit = rayVsWedgeTop(origin, dir, solid, eps);
            if (hit && (!best || hit.t < best.t)) best = { ...hit, solidId: solid.id };
            continue;
        }
        if (solid.kind === 'cylinder') {
            const f = cylinderFrame(solid);
            const topY = f.center.y + f.hy;
            const t = (topY - origin.y) / dir.y;
            if (!(t > eps)) continue;
            const x = origin.x + dir.x * t, z = origin.z + dir.z * t;
            if (Math.hypot(x - f.center.x, z - f.center.z) > f.r + eps) continue;
            if (!best || t < best.t) best = { t, x, z, topY, solidId: solid.id };
            continue;
        }
        const s = solid.transform.scale;
        const cx = solid.transform.position.x;
        const cy = solid.transform.position.y;
        const cz = solid.transform.position.z;
        const hx = (solid.size.x / 2) * s, hy = (solid.size.y / 2) * s, hz = (solid.size.z / 2) * s;
        const topY = cy + hy;
        const t = (topY - origin.y) / dir.y;
        if (!(t > eps)) continue;
        const x = origin.x + dir.x * t, z = origin.z + dir.z * t;
        if (!containsXZ({ x: cx, z: cz }, { x: hx, z: hz }, solid.transform.yaw, x, z, eps)) continue;
        if (!best || t < best.t) best = { t, x, z, topY, solidId: solid.id };
    }
    if (!best) return null;
    return { x: best.x, z: best.z, topY: best.topY, solidId: best.solidId, t: best.t };
}

/**
 * Do two yawed boxes overlap? Corner-in-box tests both ways plus face
 * midpoints (covers the edge-crossing case where no corner is inside).
 * Exact for convex boxes at our scale; used only for authoring-time
 * overlap warnings, never in the hot collision path.
 */
export function boxesOverlap(a, b) {
    const corners = (box) => {
        const { center, halfExtents, yaw } = box;
        const c = Math.cos(yaw), s = Math.sin(yaw);
        const pts = [];
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
            const lx = sx * halfExtents.x, ly = sy * halfExtents.y, lz = sz * halfExtents.z;
            pts.push({ x: center.x + c * lx + s * lz, y: center.y + ly, z: center.z - s * lx + c * lz });
        }
        return pts;
    };
    // Face centres via the box frame (avoids corner-pair combinatorics).
    const faceCentres = (box) => {
        const { center, halfExtents, yaw } = box;
        const c = Math.cos(yaw), s = Math.sin(yaw);
        const axes = [
            { x: c * halfExtents.x, y: 0, z: -s * halfExtents.x },
            { x: 0, y: halfExtents.y, z: 0 },
            { x: s * halfExtents.z, y: 0, z: c * halfExtents.z },
        ];
        const mids = [];
        for (const ax of axes) {
            mids.push({ x: center.x + ax.x, y: center.y + ax.y, z: center.z + ax.z });
            mids.push({ x: center.x - ax.x, y: center.y - ax.y, z: center.z - ax.z });
        }
        return mids;
    };
    const inside = (p, box) => distanceSquaredToBox(p, box.center, box.halfExtents, box.yaw) <= 1e-9;
    for (const p of corners(a)) if (inside(p, b)) return true;
    for (const p of corners(b)) if (inside(p, a)) return true;
    for (const p of faceCentres(a)) if (inside(p, b)) return true;
    for (const p of faceCentres(b)) if (inside(p, a)) return true;
    return false;
}

/**
 * Triangulate a simple polygon (ear clipping, XZ plane). Returns index
 * triples into the footprint array. Deterministic. Handles concave
 * (L-shaped) rooms; fans do not.
 */
export function triangulate(footprint) {
    const n = footprint.length;
    const area = signedArea(footprint);
    const ccw = area > 0;
    let remaining = footprint.map((_, i) => i);
    if (!ccw) remaining = remaining.reverse();
    const triangles = [];
    const pt = (i) => {
        const [x, z] = footprint[i];
        return { x, z };
    };
    const isConvex = (a, b, c) => {
        const A = pt(a), B = pt(b), C = pt(c);
        const cross = (B.x - A.x) * (C.z - A.z) - (B.z - A.z) * (C.x - A.x);
        return ccw ? cross > 1e-9 : cross < -1e-9;
    };
    const inTriangle = (p, a, b, c) => {
        const P = pt(p), A = pt(a), B = pt(b), C = pt(c);
        const sign = (p1, p2, p3) => (p1.x - p3.x) * (p2.z - p3.z) - (p2.x - p3.x) * (p1.z - p3.z);
        const d1 = sign(P, A, B), d2 = sign(P, B, C), d3 = sign(P, C, A);
        const hasNeg = d1 < -1e-9 || d2 < -1e-9 || d3 < -1e-9;
        const hasPos = d1 > 1e-9 || d2 > 1e-9 || d3 > 1e-9;
        return !(hasNeg && hasPos);
    };
    let guard = 0;
    while (remaining.length > 3 && guard++ < n * n) {
        let clipped = false;
        for (let k = 0; k < remaining.length; k++) {
            const a = remaining[(k + remaining.length - 1) % remaining.length];
            const b = remaining[k];
            const c = remaining[(k + 1) % remaining.length];
            if (!isConvex(a, b, c)) continue;
            let ear = true;
            for (const p of remaining) {
                if (p === a || p === b || p === c) continue;
                if (inTriangle(p, a, b, c)) { ear = false; break; }
            }
            if (!ear) continue;
            triangles.push([a, b, c]);
            remaining.splice(k, 1);
            clipped = true;
            break;
        }
        if (!clipped) break; // degenerate input; validation rejects these upstream
    }
    if (remaining.length === 3) triangles.push([remaining[0], remaining[1], remaining[2]]);
    return triangles;
}
