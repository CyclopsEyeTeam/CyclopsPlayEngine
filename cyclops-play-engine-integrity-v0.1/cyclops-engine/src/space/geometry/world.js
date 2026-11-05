// World — authoritative 3D simulation state.
//
// Owns: the authored Space (footprint + height truth), the solid list
// (authored box solids + derived perimeter walls, same struct), all
// entities, and a small sim-timer list. The World has no knowledge of
// rendering, DOM, or input; it runs headlessly with zero changes.
//
// Geometry vs entity split: solids are physical authored space
// (containment, blocking, depiction source). Entities are game
// objects with state and interaction. Perimeter walls are derived
// from the footprint at construction — never authored, never
// gameplay entities.
//
// Collision: one query (`isPoseFree`), one commit gate (`tryMove`).
// Boxes are oriented (yaw): the probe rotates into the box frame, so
// collision honours the same yaw rendering honours.
//
// Vertical Support V1: geometry may exist at any height, and support
// is a derived consequence of it — never a level id, never hardcoded
// Y=0. `resolveSupport` answers which walkable top lies beneath a
// position; `isPoseFree` probes the entity's full vertical range, so
// a high platform above never interferes and a head-height slab
// still blocks. One uniform actor margin applies in all directions:
// resting contact on a support reads as touching, which the margin
// keeps free.

import { distanceBetween } from './entity.js';
import { circleEnvelopeLoop, circleTangentTouches, containsPoint, cylinderFrame, derivePerimeterWalls, distanceSquaredSegmentToBox, distanceSquaredSegmentToCylinder, distanceSquaredSegmentToWedge, envelopeTangentTouches, expandedBoundaryLoop, nearestDiscPoint, nearestFootprintPoint, segmentBoxDist, segmentCircleDist, solidMaxTop, solidMinTop, solidTopAt, wedgeFrame } from './geometry.js';

// Route envelope offset (metres) above the actor margin: tangent entry
// and envelope-following chords stay march-legal. Chord sagitta at the
// V1 waypoint spacing (0.25) on the tightest arc (R = margin + offset)
// is s^2/(8R) ~= 0.019, under half the offset — so every leg holds
// clearance comfortably above the margin. Derived, not tuned.
const ROUTE_ENVELOPE_OFFSET = 0.06;
// Waypoint spacing (metres) along envelope arcs; see the offset above.
const ROUTE_WAYPOINT_STEP = 0.25;

// Support continuity tolerance (metres): exactness for identical
// authored heights. Gradual change along a continuous surface is
// governed by movement's stride rule, not this epsilon.
export const SUPPORT_EPS = 1e-6;

// Surface reachability (reachableSurfaceIds): rim sample spacing and the
// outward probe distance (metres), and the step a rim may bridge — the
// march's own stride (marchReachable's default marchStep).
const RIM_STEP = 0.05, RIM_OUT = 0.01, RIM_STRIDE = 0.05;
// Hard cap on the tangent graph's marches per call (the historic eager
// graph's bound; callers' per-click budgets are usually tighter).
const TANGENT_GRAPH_MAX_MARCHES = 800;



export class World {
    /**
     * @param {object} space { footprint: [[x,z]...], height,
     *   wallThickness, floorSurface, wallSurface }
     * @param {object[]} authoredSolids [{ id, kind: 'box'|'wedge'|'cylinder', transform,
     *   size: {x,y,z}, surfaceId }] — validated upstream; scale supported.
     */
    constructor(space, authoredSolids = []) {
        this.space = {
            footprint: space.footprint.map(([x, z]) => [x, z]),
            height: space.height,
            wallThickness: space.wallThickness,
            floorSurface: space.floorSurface,
            wallSurface: space.wallSurface,
        };
        this.authoredSolids = authoredSolids;
        this.derivedWalls = derivePerimeterWalls(this.space);
        /** @type {Map<string, object>} */
        this.entities = new Map();
        /** @type {{time:number, callback:Function}[]} */
        this._timers = [];
    }

    /** Every solid the probe respects: authored first, then derived, both by id order. */
    allSolids() {
        // Cached on the solid-set version (see solidsVersion): the pose
        // test asks for this list at every march sample.
        const v = this.solidsVersion();
        if (this._allSolids?.v !== v || this._allSolids.src !== this.authoredSolids) {
            this._allSolids = {
                v, src: this.authoredSolids,
                list: [...this.authoredSolids, ...this.derivedWalls].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
            };
        }
        return this._allSolids.list;
    }

    /**
     * Version key of the solid set, for caches derived from solid
     * geometry (allSolids, reachableSurfaceIds, the march's sure-block
     * list). It changes when solids are added or removed; code that
     * edits a solid in place calls markSolidsChanged().
     */
    solidsVersion() {
        return `${this._solidsEdits ?? 0}:${this.authoredSolids.length}:${this.derivedWalls.length}`;
    }

    markSolidsChanged() {
        this._solidsEdits = (this._solidsEdits ?? 0) + 1;
    }

    /**
     * Horizontal bounding circle of every solid (authored and derived),
     * keyed by the solid object: { cx, cz, r } with r the footprint's
     * half-diagonal (a cylinder's radius) plus a rounding margin. A pure
     * broadphase for the pose and support queries: a point outside a
     * solid's circle by more than the actor radius cannot touch it, and
     * a point outside the circle is outside its footprint, so skipping
     * such solids never changes an answer (it only saves the work).
     */
    _solidBounds() {
        const v = this.solidsVersion();
        if (this._bounds?.v === v && this._bounds.src === this.authoredSolids) return this._bounds.map;
        const map = new Map();
        for (const sd of [...this.authoredSolids, ...this.derivedWalls]) {
            const sc = sd.transform.scale ?? 1;
            const r = sd.kind === 'cylinder'
                ? (sd.size.x / 2) * sc
                : Math.hypot((sd.size.x / 2) * sc, (sd.size.z / 2) * sc);
            map.set(sd, { cx: sd.transform.position.x, cz: sd.transform.position.z, r: r + 1e-6 });
        }
        this._bounds = { v, src: this.authoredSolids, map };
        return map;
    }

    /** Collision frame of a solid: centre, half extents, yaw. */
    static solidFrame(solid) {
        const s = solid.transform.scale;
        return {
            center: { ...solid.transform.position },
            halfExtents: { x: (solid.size.x / 2) * s, y: (solid.size.y / 2) * s, z: (solid.size.z / 2) * s },
            yaw: solid.transform.yaw,
        };
    }

    /**
     * Half the entity's vertical extent (metres, scale-aware): collision
     * truth first, renderable size as fallback, 0 when neither exists.
     * Feet sit at origin.y − this; the head at origin.y + this.
     */
    static entityHalfHeight(entity) {
        const s = entity.transform.scale;
        const c = entity.components.collision;
        if (c?.shape === 'aabb') return c.halfExtents.y * s;
        if (c?.shape === 'sphere') return c.radius * s;
        const r = entity.components.renderable;
        if (r?.size && typeof r.size.y === 'number') return (r.size.y / 2) * s;
        return 0;
    }

    /**
     * Deterministic geometry-owned support query: the highest walkable
     * top at or below `feetY` covering world (x, z), or null when the
     * position is unsupported (void, or above every surface).
     *
     * Candidates are ordinary spatial quantities — the Space floor
     * plane (topY 0, source 'space') and AUTHORED solid tops (source:
     * the solid id), flat or inclined alike: an inclined surface
     * returns height as a geometric consequence of (x, z), never a
     * stored level. Derived perimeter walls are boundary, not walkable,
     * and are excluded. The caller disambiguates overlaps by passing
     * its own feet height, so lower standing never resolves upward.
     */
    resolveSupport(x, z, feetY) {
        return this.resolveSupportWithin(x, z, feetY, 0);
    }

    /**
     * resolveSupport with a mount tolerance: the highest walkable top at
     * or below feetY + tolerance. Movement passes one stride so an
     * incline foot (or a flush joint lip) resolves to the rising surface
     * instead of sinking beneath it; the caller still bounds the chosen
     * height change per substep. Strict queries (loader, settled
     * placement) use tolerance 0 via resolveSupport.
     */
    resolveSupportWithin(x, z, feetY, tolerance) {
        const cap = feetY + tolerance + SUPPORT_EPS;
        let best = null;
        if (containsPoint(this.space.footprint, x, z) && 0 <= cap) {
            best = { topY: 0, sourceId: 'space' };
        }
        const bounds = this._solidBounds();
        for (const solid of this.authoredSolids) {
            const b = bounds.get(solid);
            if (b && (x - b.cx) * (x - b.cx) + (z - b.cz) * (z - b.cz) > b.r * b.r) continue;
            const topY = solidTopAt(solid, x, z);
            if (topY === null || topY > cap) continue;
            if (!best || topY > best.topY) best = { topY, sourceId: solid.id };
        }
        return best;
    }

    /**
     * Surfaces reachable from the floor by lawful steps: 'space' plus every
     * authored solid joined to it through a chain of surfaces whose tops
     * meet within one march stride at a footprint rim (a ramp's low end
     * meets the floor; a mesa the ramp's high end meets flush). Pure
     * geometry, never a route: breadth-first over solids, a solid joining
     * once a point just outside its rim stands on an already-reachable
     * surface within a stride of its own top there. Cached on the solid
     * set's version (solidsVersion). Returns a Set of surface ids.
     */
    reachableSurfaceIds() {
        const sig = this.solidsVersion();
        if (this._reach && this._reach.sig === sig && this._reach.src === this.authoredSolids) return this._reach.ids;
        const reached = new Set(['space']);
        const rims = new Map(this.authoredSolids.map((sd) => [sd.id, rimSamples(sd)]));
        let grew = true;
        while (grew) {
            grew = false;
            for (const sd of this.authoredSolids) {
                if (reached.has(sd.id)) continue;
                const joins = rims.get(sd.id).some(({ inner, outer }) => {
                    const top = solidTopAt(sd, inner.x, inner.z);
                    if (top === null) return false;
                    const u = this.resolveSupportWithin(outer.x, outer.z, top, RIM_STRIDE);
                    return !!u && u.sourceId !== sd.id && reached.has(u.sourceId) && Math.abs(u.topY - top) <= RIM_STRIDE + 1e-9;
                });
                if (joins) { reached.add(sd.id); grew = true; }
            }
        }
        this._reach = { sig, src: this.authoredSolids, ids: reached };
        return reached;
    }

    /**
     * Furthest point ordinary movement can actually occupy along the
     * straight approach A -> D, for click resolution ("go as far over
     * there as the world allows"). Marches the approach in stride-scale
     * increments and applies the SAME acceptance law real movement
     * steps use: support within one substep-length of running feet
     * (via resolveSupportWithin) plus a genuinely free rest pose
     * (via isPoseFree: bounds, collision, actor dimensions). The first
     * failing sample bisects back to the boundary (bounded, exact).
     * Returns { x, z, topY, source, exact } with exact true only when
     * the march reaches D itself, or null when even the actor's own
     * footing fails (fail-closed; callers diagnose, never invent).
     * Strictly one-dimensional along A -> D: never routes around
     * walls, never searches the room — no pathfinding.
     */
    resolveFurthestReachable(entity, dest, opts = {}) {
        const halfH = World.entityHalfHeight(entity);
        const A = entity.transform.position;
        return this.marchReachable(A.x, A.z, A.y - halfH, halfH, entity, dest, opts);
    }

    /**
     * March primitive behind resolveFurthestReachable, exposed for local
     * detour search: validity of the straight approach from an explicit
     * start (position + feet), not necessarily the entity's own. The
     * entity is still passed for identity/scale in pose checks.
     */
    marchReachable(x0, z0, feet0, halfH, entity, dest, { marchStep = 0.05, refineIters = 10, maxMarch = 2000, actorRadius = 0.35, exactOnly = false } = {}) {
        // Running count of marches (click-time cost accounting; read as a
        // delta by callers that share a march budget).
        this.marchCount = (this.marchCount ?? 0) + 1;
        const ax = x0, az = z0;
        let feet = feet0;
        // exactOnly (route legs: only "does it reach D exactly" matters):
        // a leg some sample of which a sure-blocking solid blocks cannot
        // be exact, so it fails without marching. The same samples, the
        // same distance function and threshold as the pose test, so the
        // verdict is the march's own.
        if (exactOnly && this._marchSurelyBlocked(ax, az, feet0, halfH, entity, dest, marchStep, maxMarch, actorRadius)) return null;
        const validAt = (x, z, againstFeet, allowance) => {
            const s = this.resolveSupportWithin(x, z, againstFeet, allowance);
            if (!s || Math.abs(s.topY - againstFeet) > allowance + SUPPORT_EPS) return null;
            // Mount deference matches the march's own stride scale (not
            // the lenient bisection support allowance): the probe may
            // only defer what real movement substeps can climb.
            if (!this.isPoseFree(entity, { x, y: s.topY + halfH, z }, actorRadius, marchStep)) return null;
            return s;
        };
        const dx = dest.x - ax, dz = dest.z - az;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (!(dist > 1e-9)) {
            const s = validAt(ax, az, feet, 0);
            return s ? { x: ax, z: az, topY: s.topY, source: s.sourceId, exact: true, blockedAt: null } : null;
        }
        const steps = Math.min(Math.ceil(dist / marchStep), maxMarch);
        let prevX = ax, prevZ = az;
        let prevTop = null;
        const first = validAt(ax, az, feet, 0);
        if (!first) return null;
        prevTop = first.topY;
        for (let k = 1; k <= steps; k++) {
            const t = Math.min(1, (k * marchStep) / dist);
            const px = ax + dx * t, pz = az + dz * t;
            const allow = Math.hypot(px - prevX, pz - prevZ);
            const s = validAt(px, pz, feet, allow);
            if (!s) {
                // Bisect back to the boundary: lo stays valid, hi fails.
                let loX = prevX, loZ = prevZ, loTop = prevTop;
                let hiX = px, hiZ = pz;
                for (let i = 0; i < refineIters; i++) {
                    const mx = (loX + hiX) / 2, mz = (loZ + hiZ) / 2;
                    const ms = validAt(mx, mz, feet, Math.hypot(mx - loX, mz - loZ) + marchStep);
                    if (ms) { loX = mx; loZ = mz; loTop = ms.topY; }
                    else { hiX = mx; hiZ = mz; }
                }
                return { x: loX, z: loZ, topY: loTop, source: null, exact: false, blockedAt: { x: hiX, z: hiZ } };
            }
            feet = s.topY;
            prevX = px; prevZ = pz; prevTop = s.topY;
            // Report D itself, not the marched reconstruction: the march
            // just validated D, and re-adding the offset can cost an ulp
            // (Sterbenz fails across zero), breaking exactness by noise.
            if (t >= 1) return { x: dest.x, z: dest.z, topY: s.topY, source: s.sourceId, exact: true, blockedAt: null };
        }
        return { x: prevX, z: prevZ, topY: prevTop, source: null, exact: false, blockedAt: null };
    }

    /**
     * Does some sample of the march A -> D land on a pose that a
     * sure-blocking solid blocks? A solid is sure-blocking for this march
     * when, at every feet height the march can reach (the floor, any
     * other solid's top, or its own start), its pose test reduces to the
     * plain horizontal distance: a flat top (box, cylinder, perimeter
     * wall) too tall to mount or count as flush, and a vertical extent
     * the actor's probe always overlaps. Then a sample is blocked exactly
     * when the pose test's distance is under its threshold, which is
     * evaluated here with the same function on the march's own sample
     * points (only those inside the solid's margin-expanded footprint).
     * True means the march cannot be exact; false decides nothing.
     */
    _marchSurelyBlocked(ax, az, feet0, halfH, entity, dest, marchStep, maxMarch, actorRadius) {
        const dx = dest.x - ax, dz = dest.z - az;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (!(dist > 1e-9)) return false;
        const steps = Math.min(Math.ceil(dist / marchStep), maxMarch);
        const radius = actorRadius * entity.transform.scale;
        const blockBelow = radius * radius - 1e-9;
        const { fMin, fMax, joined } = this._marchFeetRange(feet0, marchStep);
        for (const solid of this.allSolids()) {
            if (solid.kind !== 'box' && solid.kind !== 'cylinder') continue;
            if (joined.has(solid)) continue;
            const sc = solid.transform.scale;
            const hy = (solid.size.y / 2) * sc;
            const lo = solid.transform.position.y - hy, hi = solid.transform.position.y + hy;
            // Mount and flush rules never defer it; the probe segment
            // [feet + min(r, halfH), feet + 2 halfH] always overlaps it.
            if (!(hi > fMax + Math.max(marchStep, radius) + 1e-6)) continue;
            if (!(fMin + 2 * halfH >= lo) || !(fMax + Math.min(radius, halfH) <= hi)) continue;
            const mid = (lo + hi) / 2;
            let blockedAt;
            let t0 = 0, t1 = 1;
            if (solid.kind === 'cylinder') {
                const cf = cylinderFrame(solid);
                const e = cf.r + radius;
                for (const [p0, d, c] of [[ax, dx, cf.center.x], [az, dz, cf.center.z]]) {
                    if (Math.abs(d) < 1e-12) { if (Math.abs(p0 - c) > e) { t0 = 1; t1 = 0; } continue; }
                    let ta = (c - e - p0) / d, tb = (c + e - p0) / d;
                    if (ta > tb) [ta, tb] = [tb, ta];
                    t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
                }
                blockedAt = (x, z) => distanceSquaredSegmentToCylinder(x, z, mid, mid, solid) < blockBelow;
            } else {
                const f = World.solidFrame(solid);
                const c = Math.cos(f.yaw), sn = Math.sin(f.yaw);
                const ox = ax - f.center.x, oz = az - f.center.z;
                const lx0 = c * ox - sn * oz, lz0 = sn * ox + c * oz;
                const ldx = c * dx - sn * dz, ldz = sn * dx + c * dz;
                for (const [p0, d, e] of [[lx0, ldx, f.halfExtents.x + radius], [lz0, ldz, f.halfExtents.z + radius]]) {
                    if (Math.abs(d) < 1e-12) { if (Math.abs(p0) > e) { t0 = 1; t1 = 0; } continue; }
                    let ta = (-e - p0) / d, tb = (e - p0) / d;
                    if (ta > tb) [ta, tb] = [tb, ta];
                    t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
                }
                blockedAt = (x, z) => distanceSquaredSegmentToBox(x, z, mid, mid, f.center, f.halfExtents, f.yaw) < blockBelow;
            }
            if (t0 > t1) continue;
            // The march's own sample points (k = 0 is the start), widened
            // by one sample each side against rounding.
            const kLo = Math.max(0, Math.floor((t0 * dist) / marchStep) - 1);
            const kHi = Math.min(steps, Math.ceil((t1 * dist) / marchStep) + 1);
            for (let k = kLo; k <= kHi; k++) {
                let px = ax, pz = az;
                if (k > 0) {
                    const t = Math.min(1, (k * marchStep) / dist);
                    px = ax + dx * t; pz = az + dz * t;
                }
                if (blockedAt(px, pz)) return true;
            }
        }
        return false;
    }

    /**
     * Feet heights a march starting at feet0 can ever stand at: support
     * only resolves to the floor or an authored top, and the march climbs
     * or drops at most one marchStep per sample, so its feet stay in the
     * closure of [feet0] under "a surface whose height range lies within
     * a step of one already reached". Height only (no XZ adjacency), so a
     * superset of the truth, which keeps _marchSurelyBlocked sound.
     * Returns { fMin, fMax, joined: Set of solids in the closure }.
     */
    _marchFeetRange(feet0, marchStep) {
        const v = this.solidsVersion();
        if (this._feetRange?.v !== v || this._feetRange.src !== this.authoredSolids) {
            this._feetRange = { v, src: this.authoredSolids, byKey: new Map() };
        }
        const key = `${feet0}|${marchStep}`;
        const hit = this._feetRange.byKey.get(key);
        if (hit) return hit;
        const ranges = [{ lo: 0, hi: 0, solid: null }]
            .concat(this.authoredSolids.map((sd) => ({ lo: solidMinTop(sd), hi: solidMaxTop(sd), solid: sd })));
        let fMin = feet0, fMax = feet0;
        const reached = [{ lo: feet0, hi: feet0 }];
        const joined = new Set();
        const done = new Array(ranges.length).fill(false);
        let grew = true;
        while (grew) {
            grew = false;
            ranges.forEach((r, i) => {
                if (done[i]) return;
                const meets = reached.some((q) => r.lo <= q.hi + marchStep + SUPPORT_EPS && q.lo <= r.hi + marchStep + SUPPORT_EPS);
                if (!meets) return;
                done[i] = true; grew = true;
                reached.push({ lo: r.lo, hi: r.hi });
                fMin = Math.min(fMin, r.lo); fMax = Math.max(fMax, r.hi);
                if (r.solid) joined.add(r.solid);
            });
        }
        const out = { fMin, fMax, joined };
        if (this._feetRange.byKey.size > 256) this._feetRange.byKey.clear();
        this._feetRange.byKey.set(key, out);
        return out;
    }

    /**
     * Necessary condition for any route to end at `dest`: some walkable
     * top under it (the floor or an authored solid's top) admits a free
     * rest pose under the march's own pose test. Every route's last leg
     * must validate `dest` itself, so when this is false no route exists
     * and the routers return null without marching (pruning: it never
     * changes a route they would have found, given that reachability
     * is the rim-sampled surface connectivity of reachableSurfaceIds).
     */
    _routeEndPossible(entity, dest, actorRadius) {
        const halfH = World.entityHalfHeight(entity);
        // When the actor stands on a floor-reachable surface, a route can
        // only end on one too (reachableSurfaceIds is closed under lawful
        // steps), so unreachable tops (a post) are not candidates.
        const A = entity.transform.position;
        const own = this.resolveSupport(A.x, A.z, A.y - halfH);
        const reach = this.reachableSurfaceIds();
        const onlyReachable = !!own && reach.has(own.sourceId);
        const tops = [];
        if (containsPoint(this.space.footprint, dest.x, dest.z)) tops.push(0);
        for (const solid of this.authoredSolids) {
            if (onlyReachable && !reach.has(solid.id)) continue;
            const t = solidTopAt(solid, dest.x, dest.z);
            if (t !== null) tops.push(t);
        }
        return tops.some((t) => this.isPoseFree(entity, { x: dest.x, y: t + halfH, z: dest.z }, actorRadius, 0.05));
    }

    /**
     * Envelope route search for click-to-move ONLY (never steering):
     * given a blocked direct march, derive clockwise and
     * counter-clockwise candidate routes around the single blocking
     * obstacle's clearance envelope and keep the shortest complete
     * legal route. Each candidate enters the envelope on a tangent
     * from A, follows the envelope (arcs and edges at one stride of
     * offset, so chords stay march-legal), and exits on a tangent to
     * D — continuous entry and exit, no arbitrary corner waypoints.
     * Every leg marches exactly under the same acceptance law real
     * steps obey (via marchReachable); a leg that fails discards its
     * candidate. Returns the intermediate waypoints (callers append D)
     * or null when no envelope route validates — callers then keep the
     * direct fallback. Deterministic: fixed obstacle order, fixed side
     * order, strict improvement keeps the earliest, so ties resolve
     * identically every run. Single-obstacle and local by
     * construction: only obstacles whose margin envelope meets segment
     * A -> D are candidates, and routes never chain. Not a navmesh.
     */
    resolveLocalDetour(entity, dest, direct, { actorRadius = 0.35, budget = null } = {}) {
        if (!direct || direct.exact || !direct.blockedAt) return null;
        if (!this._routeEndPossible(entity, dest, actorRadius)) return null;
        const halfH = World.entityHalfHeight(entity);
        const A = entity.transform.position;
        const feetA = A.y - halfH;
        const dist = Math.hypot(dest.x - A.x, dest.z - A.z);
        if (!(dist > 1e-9)) return null;
        const R = actorRadius + ROUTE_ENVELOPE_OFFSET;
        // `budget` ({ marches, reserve? }): the caller's per-click march
        // allowance, as for the tangent graph. Every leg march is charged
        // before it runs; a route cut short by the allowance is dropped.
        const meter = { left: budget ? Math.max(0, budget.marches - (budget.reserve ?? 0)) : Infinity };
        const startLeft = meter.left;
        let best = null; // { waypoints, length }
        for (const frame of this._routeCandidateFrames(entity)) {
            const gap = frame.shape === 'circle'
                ? segmentCircleDist(A.x, A.z, dest.x, dest.z, frame.center.x, frame.center.z, frame.r)
                : segmentBoxDist(A.x, A.z, dest.x, dest.z,
                    frame.center.x, frame.center.z, frame.hx, frame.hz, frame.yaw);
            if (gap > actorRadius + 1e-9) continue;
            for (const side of [1, -1]) {
                const route = this._envelopeRoute(entity, frame, dest, feetA, halfH, actorRadius, R, side, meter);
                if (route && (!best || route.length < best.length)) best = route;
            }
        }
        if (budget) budget.marches -= startLeft - meter.left;
        return best ? best.waypoints : null;
    }

    /**
     * Tangent-graph fallback for click-to-move ONLY, and ONLY after the
     * local envelope router fails (never instead of it, never steering):
     * joint block shadows no single envelope can bridge. Nodes are
     * geometry-derived transition points only — the actor position, the
     * destination, and each frame's envelope tangent touches from both
     * ends. No free-space sampling, no loop samples, no chained
     * envelopes. An edge exists only when the leg marches exactly under
     * the same acceptance law real steps obey (marchReachable, from the
     * actor's own feet). A* over the implicit graph with a hard march
     * budget bounds click-time work; S/D link freely while other pairs
     * are capped to the K nearest to contain fan-out. Deterministic:
     * fixed node order, strict improvement keeps the earliest, ties
     * resolve identically every run. Returns intermediate waypoints
     * (callers append D) or null — callers then keep the direct
     * fallback. Not a navmesh: it cannot thread free-space corridors
     * (that needs sampled waypoints this method deliberately omits).
     */
    resolveTangentGraphFallback(entity, dest, direct, { actorRadius = 0.35, budget = null } = {}) {
        if (!direct || direct.exact || !direct.blockedAt) return null;
        if (!this._routeEndPossible(entity, dest, actorRadius)) return null;
        const halfH = World.entityHalfHeight(entity);
        const A = entity.transform.position;
        const feetA = A.y - halfH;
        if (!(Math.hypot(dest.x - A.x, dest.z - A.z) > 1e-9)) return null;
        const R = actorRadius + ROUTE_ENVELOPE_OFFSET;
        const nodes = [{ x: A.x, z: A.z }, { x: dest.x, z: dest.z }];
        for (const frame of this._routeCandidateFrames(entity)) {
            for (const P of [A, dest]) {
                const touches = frame.shape === 'circle'
                    ? circleTangentTouches(frame.center.x, frame.center.z, frame.r + R, P.x, P.z)
                    : envelopeTangentTouches(
                        frame.center.x, frame.center.z, frame.hx, frame.hz, frame.yaw || 0, R, P.x, P.z);
                for (const t of touches) nodes.push({ x: t.x, z: t.z });
            }
        }
        // Ramp descent nodes. An actor standing on a wedge cannot leave
        // by a sheer side (more than a stride down), and an envelope
        // tangent from a point inside the footprint does not exist, so
        // the graph gets the wedge's own transition points: the foot of
        // the slope straight down-axis from A and from D (just past the
        // low end, at the route offset), and the four corners of the
        // route-offset rectangle round the footprint. Geometry-derived,
        // no sampling; every edge still marches under the stride law.
        for (const solid of [...this.authoredSolids].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
            if (solid.kind !== 'wedge') continue;
            const f = wedgeFrame(solid);
            const c = Math.cos(f.yaw), sn = Math.sin(f.yaw);
            const toWorld = (lx, lz) => ({ x: f.center.x + c * lx + sn * lz, z: f.center.z - sn * lx + c * lz });
            const toLocal = (p) => {
                const ox = p.x - f.center.x, oz = p.z - f.center.z;
                return { lx: c * ox - sn * oz, lz: sn * ox + c * oz };
            };
            const lowSign = f.lo <= f.hi ? -1 : 1; // low end on the slope axis
            for (const P of [A, dest]) {
                const l = toLocal(P);
                if (f.axis === 'x') {
                    if (Math.abs(l.lz) > f.hz) continue;
                    nodes.push(toWorld(lowSign * (f.hx + R), l.lz));
                } else {
                    if (Math.abs(l.lx) > f.hx) continue;
                    nodes.push(toWorld(l.lx, lowSign * (f.hz + R)));
                }
            }
            for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
                nodes.push(toWorld(sx * (f.hx + R), sz * (f.hz + R)));
            }
        }
        const N = nodes.length;
        // Lazy A*: an edge is marched only when the search pops it as the
        // best way into its far node, never when merely relaxed. Its
        // optimistic weight is the straight length, which is exactly the
        // weight of an edge that marches (and an edge that fails is
        // simply dropped), so the route found is the one eager A* finds,
        // at a fraction of the marches: the click cost (finding 3, final
        // review). Support threads through the graph: an edge marches
        // from the feet height its start node was reached at (A: the
        // actor's own feet), so a route can descend a ramp and carry on
        // across the floor.
        // `budget` ({ marches, reserve? }) is an optional caller-owned
        // per-click allowance: the graph never starts a march that would
        // dip into `reserve` and charges every march it spends, so one
        // click's routing shares one bound.
        const avail = budget ? Math.max(0, budget.marches - (budget.reserve ?? 0)) : Infinity;
        const MARCH_BUDGET = Math.min(TANGENT_GRAPH_MAX_MARCHES, avail), K_NEAREST = 12;
        const h = (i) => Math.hypot(nodes[i].x - dest.x, nodes[i].z - dest.z);
        const dist = new Array(N).fill(Infinity);
        const prev = new Array(N).fill(-1);
        const feetAt = new Array(N).fill(null);
        const closed = new Array(N).fill(false);
        // Binary heap of tentative entries ordered by (f, insertion seq):
        // deterministic, ties keep the earliest-pushed entry.
        const heap = [];
        let seq = 0;
        const less = (p, q) => p.f < q.f || (p.f === q.f && p.seq < q.seq);
        const push = (e) => {
            heap.push(e);
            let i = heap.length - 1;
            while (i > 0) {
                const pi = (i - 1) >> 1;
                if (!less(heap[i], heap[pi])) break;
                [heap[i], heap[pi]] = [heap[pi], heap[i]]; i = pi;
            }
        };
        const pop = () => {
            const top = heap[0], last = heap.pop();
            if (heap.length > 0) {
                heap[0] = last;
                let i = 0;
                for (;;) {
                    const l = 2 * i + 1, r = l + 1;
                    let m = i;
                    if (l < heap.length && less(heap[l], heap[m])) m = l;
                    if (r < heap.length && less(heap[r], heap[m])) m = r;
                    if (m === i) break;
                    [heap[i], heap[m]] = [heap[m], heap[i]]; i = m;
                }
            }
            return top;
        };
        // Neighbours of a node just closed: S/D link to every open node,
        // other pairs only to the K nearest open nodes (fan-out cap).
        const expand = (u) => {
            const fixed = [], scored = [];
            for (let v = 0; v < N; v++) {
                if (closed[v]) continue;
                if (v === 0 || v === 1 || u === 0 || u === 1) { fixed.push(v); continue; }
                const dx = nodes[u].x - nodes[v].x, dz = nodes[u].z - nodes[v].z;
                scored.push([dx * dx + dz * dz, v]);
            }
            scored.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
            for (const v of fixed.concat(scored.slice(0, K_NEAREST).map((c) => c[1]))) {
                const g = dist[u] + Math.hypot(nodes[v].x - nodes[u].x, nodes[v].z - nodes[u].z);
                push({ u, v, g, f: g + h(v), seq: seq++ });
            }
        };
        dist[0] = 0; feetAt[0] = feetA; closed[0] = true;
        expand(0);
        let marches = 0, overBudget = false;
        while (heap.length > 0) {
            const e = pop();
            if (closed[e.v]) continue;
            if (marches >= MARCH_BUDGET) { overBudget = true; break; }
            const a = nodes[e.u], b = nodes[e.v];
            const m = this.marchReachable(a.x, a.z, feetAt[e.u], halfH, entity, { x: b.x, z: b.z }, { actorRadius, exactOnly: true });
            marches++;
            if (!m || !m.exact) continue;
            closed[e.v] = true; dist[e.v] = e.g; prev[e.v] = e.u; feetAt[e.v] = m.topY;
            if (e.v === 1) break;
            expand(e.v);
        }
        if (budget) budget.marches -= marches;
        if (overBudget || !Number.isFinite(dist[1])) return null;
        const chain = [];
        let u = 1, guard = 0;
        while (u !== 0 && guard++ <= N) {
            chain.unshift({ x: nodes[u].x, z: nodes[u].z });
            u = prev[u];
        }
        if (u !== 0 || chain.length < 2) return null;
        chain.pop(); // D itself: callers append the destination.
        return chain;
    }

    /**
     * Single-obstacle routing frames in deterministic order: authored
     * box, wedge and cylinder solids by id, then blocking aabb entities
     * by id. Each frame carries its shape: box and wedge frames
     * { shape: 'box', center, hx, hz, yaw } (a wedge by its footprint),
     * cylinder frames { shape: 'circle', center, r }. Derived perimeter
     * walls are excluded (routing around a wall is a whole-room path,
     * outside V1 local scope), as are spheres (no box frame).
     */
    _routeCandidateFrames(entity) {
        const frames = [];
        const solids = [...this.authoredSolids].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
        for (const solid of solids) {
            if (solid.kind === 'cylinder') {
                const f = cylinderFrame(solid);
                frames.push({ shape: 'circle', center: f.center, r: f.r });
                continue;
            }
            // Wedges route by their XZ footprint (a yawed rectangle, the
            // same envelope as a box): going round a ramp from the floor
            // is the same detour as going round a block. Climbing it is
            // never assumed — every leg still marches under the stride
            // law, so a route that would need the sheer side fails.
            if (solid.kind !== 'box' && solid.kind !== 'wedge') continue;
            const f = World.solidFrame(solid);
            frames.push({ shape: 'box', center: f.center, hx: f.halfExtents.x, hz: f.halfExtents.z, yaw: f.yaw });
        }
        const others = [...this.entities.values()]
            .filter((o) => o.id !== entity.id && o.components.collision?.blocksMovement
                && o.components.collision.shape === 'aabb')
            .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
        for (const other of others) {
            const c = other.components.collision;
            const s = other.transform.scale;
            frames.push({
                shape: 'box',
                center: { ...other.transform.position },
                hx: c.halfExtents.x * s, hz: c.halfExtents.z * s,
                yaw: other.transform.yaw,
            });
        }
        return frames;
    }

    /**
     * One-sided envelope route around a single frame, or null. Entry
     * and exit are the tangent touches with the obstacle on `side`
     * (+1 left of travel, −1 right); the envelope loop is walked
     * keeping the obstacle on that side. Every leg (A -> w1 -> ... ->
     * wk -> D, support threaded throughout) must march exactly.
     */
    _envelopeRoute(entity, frame, dest, feetA, halfH, actorRadius, R, side, meter = { left: Infinity }) {
        const A = entity.transform.position;
        const { center, hx, hz, yaw } = frame;
        const circle = frame.shape === 'circle';
        const touchesFrom = (p) => (circle
            ? circleTangentTouches(center.x, center.z, frame.r + R, p.x, p.z)
            : envelopeTangentTouches(center.x, center.z, hx, hz, yaw, R, p.x, p.z));
        // Entry tangents run A -> touch (side as computed). Exit tangents
        // are computed D -> touch but traversed touch -> D, so the kept
        // side negates. Either end inside the route band (legal pose,
        // closer than R) degrades to the nearest loop point instead of
        // a tangent; march validation below still gates every leg.
        const entries = touchesFrom(A).filter((t) => t.side === side);
        const exits = touchesFrom(dest).filter((t) => t.side === -side);
        const loop = circle
            ? circleEnvelopeLoop(center.x, center.z, frame.r + R, 0.05)
            : expandedBoundaryLoop(center.x, center.z, hx, hz, yaw, R, 0.05);
        const nearestLoop = (p) => {
            let bi = 0, bd = Infinity;
            for (let i = 0; i < loop.length; i++) {
                const d = Math.hypot(loop[i][0] - p.x, loop[i][1] - p.z);
                if (d < bd) { bd = d; bi = i; }
            }
            return { x: loop[bi][0], z: loop[bi][1], index: bi };
        };
        const atLoop = (p) => {
            const n = nearestLoop(p);
            return { x: n.x, z: n.z };
        };
        const entry = entries.length > 0
            ? { x: entries[0].x, z: entries[0].z }
            : atLoop(A);
        const exit = exits.length > 0
            ? { x: exits[0].x, z: exits[0].z }
            : atLoop(dest);
        if (entries.length === 0 && exits.length === 0) return null;
        // Step direction that keeps the obstacle interior on `side`:
        // probe both from the entry index and read the cross product.
        const ei = nearestLoop(entry).index;
        const stepDir = [1, -1].find((d) => {
            const nx = loop[(ei + d + loop.length) % loop.length];
            const cross = (nx[0] - loop[ei][0]) * (center.z - loop[ei][1])
                - (nx[1] - loop[ei][1]) * (center.x - loop[ei][0]);
            return Math.sign(cross) === side;
        });
        if (!stepDir) return null;
        const xi = nearestLoop(exit).index;
        const order = [{ ...entry }];
        let idx = ei, guard = 0;
        while (idx !== xi && guard++ <= loop.length) {
            idx = (idx + stepDir + loop.length) % loop.length;
            order.push({ x: loop[idx][0], z: loop[idx][1] });
        }
        if (idx !== xi) return null;
        // Drop trailing loop points the walk carried past the exit
        // touch: appending the touch behind them would spike out and
        // back. Straightening is safe — the thinned chain below is
        // re-marched leg by leg.
        while (order.length > 1
            && Math.hypot(order[order.length - 1].x - exit.x, order[order.length - 1].z - exit.z)
            < ROUTE_WAYPOINT_STEP * 0.5) {
            order.pop();
        }
        if (Math.hypot(order[order.length - 1].x - exit.x, order[order.length - 1].z - exit.z) > 1e-9) {
            order.push({ ...exit });
        }
        // Thin to waypoint spacing (entry/exit always kept). Loop samples
        // are often exactly ROUTE_WAYPOINT_STEP / k apart, so the
        // accumulated length lands ON the threshold; rounding then picks
        // a different sample in a frame and its mirror image (left/right
        // symmetry law). The tolerance makes the tie resolve the same
        // way in both.
        const waypoints = [order[0]];
        let acc = 0;
        for (let i = 1; i < order.length; i++) {
            acc += Math.hypot(order[i].x - order[i - 1].x, order[i].z - order[i - 1].z);
            if (acc >= ROUTE_WAYPOINT_STEP - 1e-6 || i === order.length - 1) {
                waypoints.push(order[i]);
                acc = 0;
            }
        }
        // Validate the complete chain, threading support tops.
        let feet = feetA, px = A.x, pz = A.z, length = 0;
        const chain = [...waypoints, { ...dest }];
        for (const w of chain) {
            if (meter.left <= 0) return null;
            meter.left -= 1;
            const m = this.marchReachable(px, pz, feet, halfH, entity, w, { actorRadius, exactOnly: true });
            if (!m || !m.exact) return null;
            length += Math.hypot(w.x - px, w.z - pz);
            feet = m.topY; px = w.x; pz = w.z;
        }
        return { waypoints, length };
    }

    // ---- entity lifecycle -------------------------------------------------

    spawnEntity(entity) {
        this.entities.set(entity.id, entity);
        return entity;
    }

    removeEntity(idOrEntity) {
        const id = typeof idOrEntity === 'string' ? idOrEntity : idOrEntity.id;
        return this.entities.delete(id);
    }

    getEntity(id) {
        return this.entities.get(id);
    }

    allEntities() {
        return this.entities.values();
    }

    /** Entities in id order — the deterministic iteration order. */
    orderedEntities() {
        return [...this.entities.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    }

    entitiesWithTag(tag) {
        const result = [];
        for (const e of this.entities.values()) {
            if (e.tags.includes(tag)) result.push(e);
        }
        return result;
    }

    entitiesWithComponent(componentName) {
        const result = [];
        for (const e of this.entities.values()) {
            if (Object.prototype.hasOwnProperty.call(e.components, componentName)) result.push(e);
        }
        return result;
    }

    distance(entityA, entityB) {
        return distanceBetween(entityA, entityB);
    }

    // ---- containment --------------------------------------------------------

    /** Inside the authored footprint and the height band (margin-aware). */
    inBounds(position, margin = 0) {
        if (!containsPoint(this.space.footprint, position.x, position.z)) return false;
        return position.y >= 0 + margin && position.y <= this.space.height - margin;
    }

    // ---- collision ----------------------------------------------------------

    /**
     * Would `entity`'s rest pose at `position` be free — contained and
     * overlapping no blocking solid or entity volume? Pure query:
     * commits nothing. Click-to-move uses this to accept only
     * genuinely walkable ground; tryMove uses it as the commit gate.
     *
     * The probe is the entity's full vertical segment (feet to head),
     * not its origin point: a platform high above never interferes
     * merely because XZ projections overlap, while a head-height slab
     * still blocks. The segment starts one margin above the feet so
     * resting contact on a support stays free; the margin is uniform
     * in every direction. Same-level behaviour is unchanged.
     *
     * `mountAllowance` bounds the mount deference below to what the
     * caller's support continuity can actually climb in this step (one
     * stride-scale allowance): tops within reach defer to support so
     * curbs and flush joints never stall on the margin, while anything
     * taller blocks geometrically instead of ghosting through at floor
     * level. Rest-pose callers pass 0 (pure geometry, no step in
     * progress).
     */
    isPoseFree(entity, position, actorRadius = 0.35, mountAllowance = 0) {
        if (!this.inBounds(position, actorRadius)) return false;
        const radius = actorRadius * entity.transform.scale;
        const radiusSquared = radius * radius;
        // Resting contact on a support lands exactly on the margin
        // boundary in floating point; bias microscopically toward free
        // so support contact is robustly free while genuine overlap
        // (orders of magnitude deeper) still blocks.
        const blockBelow = radiusSquared - 1e-9;
        const halfH = World.entityHalfHeight(entity);
        const feetY = position.y - halfH;
        // Vertical probe segment from the head down to one margin above
        // the feet (support contact reads as touching, which the margin
        // keeps free). The origin always lies on the segment; a probe
        // with no vertical extent degrades to the exact legacy point.
        const y0 = Math.min(position.y - halfH + radius, position.y);
        const y1 = position.y + halfH;
        const bounds = this._solidBounds();
        for (const solid of this.allSolids()) {
            // Broadphase (exact): beyond the bounding circle plus the
            // actor radius, the solid cannot block this pose.
            const b = bounds.get(solid);
            if (b) {
                const dx = position.x - b.cx, dz = position.z - b.cz, reach = b.r + radius;
                if (dx * dx + dz * dz > reach * reach) continue;
            }
            // Stride-bounded mount rule: a solid whose top near this XZ
            // lies within the caller's mount allowance above the feet
            // never collides — support continuity (which climbs at most
            // one stride-scale allowance per step) decides such mounts,
            // so ramp feet, curbs and flush joints never stall on the
            // margin. Anything taller blocks geometrically: without the
            // stride bound, low solids neither mounted (support-bounded)
            // nor blocked (skipped) and ghosted through at floor level.
            // XZ outside the solid falls back to its highest top, so
            // tall side faces always probe.
            const localTop = solidTopAt(solid, position.x, position.z);
            const topNear = localTop !== null ? localTop : solidMaxTop(solid);
            if (topNear <= feetY + mountAllowance + SUPPORT_EPS) continue;
            // Flush-union corner treatment: a top inside the historic
            // margin band that meets the actor's own support surface
            // flush at the contact face is union interior, not an
            // obstacle — flush ramp/mesa junctions board instead of
            // stalling at a sharp edge the capsule cannot round.
            // Anything not flush still blocks geometrically, so the
            // band alone never ghosts again: this rule accepts a strict
            // subset of the old radius-banded skip.
            if (topNear <= feetY + radius + SUPPORT_EPS
                && this.flushWithSupport(solid, position.x, position.z, feetY, mountAllowance)) continue;
            if (solid.kind === 'wedge') {
                if (distanceSquaredSegmentToWedge(position.x, position.z, y0, y1, solid) < blockBelow) {
                    return false;
                }
                continue;
            }
            if (solid.kind === 'cylinder') {
                if (distanceSquaredSegmentToCylinder(position.x, position.z, y0, y1, solid) < blockBelow) {
                    return false;
                }
                continue;
            }
            const frame = World.solidFrame(solid);
            if (distanceSquaredSegmentToBox(position.x, position.z, y0, y1, frame.center, frame.halfExtents, frame.yaw) < blockBelow) {
                return false;
            }
        }
        for (const other of this.entities.values()) {
            if (other.id === entity.id) continue;
            const c = other.components.collision;
            if (!c?.blocksMovement) continue;
            const s = other.transform.scale;
            if (c.shape === 'sphere') {
                const o = other.transform.position;
                const dx = position.x - o.x, dy = position.y - o.y, dz = position.z - o.z;
                const r = c.radius * s + radius;
                if (dx * dx + dy * dy + dz * dz < r * r) return false;
            } else if (c.shape === 'aabb') {
                const o = other.transform.position;
                const frame = {
                    center: { ...o },
                    halfExtents: { x: c.halfExtents.x * s, y: c.halfExtents.y * s, z: c.halfExtents.z * s },
                    yaw: other.transform.yaw,
                };
                // Same stride-bounded mount rule as solids: mountable
                // obstacle tops defer to support continuity.
                if (frame.center.y + frame.halfExtents.y > feetY + mountAllowance + SUPPORT_EPS
                    && distanceSquaredSegmentToBox(position.x, position.z, y0, y1, frame.center, frame.halfExtents, frame.yaw) < blockBelow) {
                    return false;
                }
            }
        }
        return true;
    }

    /**
     * Flush-union test for one obstructing solid: does the actor's own
     * support surface (resolved with the caller's mount allowance) meet
     * this solid's top flush at the contact face? Compares both surface
     * heights at the nearest footprint point — the exact place the two
     * solids meet — so a ramp running flush into a mesa reads as one
     * walkable surface while a curb over void keeps its edge. Space
     * (floor) and self-support never count as flush: floor-adjacent
     * sides probe, and standing-on deference stays owned by the stride
     * rule above (which also keeps poses inside a solid's own volume
     * blocked). Fail-closed: any null or mismatch probes.
     */
    flushWithSupport(solid, x, z, feetY, mountAllowance) {
        const source = this.resolveSupportWithin(x, z, feetY, mountAllowance);
        if (!source || source.sourceId === 'space') return false;
        const other = this.authoredSolids.find((s) => s.id === source.sourceId);
        if (!other || other.id === solid.id) return false;
        const s = solid.transform.scale;
        let face;
        if (solid.kind === 'cylinder') {
            face = nearestDiscPoint(solid.transform.position, cylinderFrame(solid).r, x, z);
        } else {
            const dims = solid.kind === 'wedge'
                ? (() => { const f = wedgeFrame(solid); return { hx: f.hx, hz: f.hz }; })()
                : { hx: (solid.size.x / 2) * s, hz: (solid.size.z / 2) * s };
            face = nearestFootprintPoint(solid.transform.position, dims.hx, dims.hz, solid.transform.yaw, x, z);
        }
        const a = solidTopAt(solid, face.x, face.z);
        const b = solidTopAt(other, face.x, face.z);
        return a !== null && b !== null && Math.abs(a - b) <= 1e-9;
    }

    /**
     * Attempt to place `entity`'s origin at `position`. Returns true and
     * commits when the pose is free (see isPoseFree); otherwise returns
     * false and commits nothing.
     */
    tryMove(entity, position, actorRadius = 0.35, mountAllowance = 0) {
        if (!this.isPoseFree(entity, position, actorRadius, mountAllowance)) return false;
        entity.transform.position.x = position.x;
        entity.transform.position.y = position.y;
        entity.transform.position.z = position.z;
        return true;
    }

    // ---- timers ---------------------------------------------------------------

    /** Schedule `callback` after `delaySeconds` of simulated time. */
    scheduleAfter(delaySeconds, callback) {
        this._timers.push({ time: delaySeconds, callback });
    }

    _updateTimers(dt) {
        if (this._timers.length === 0) return;
        const ready = [];
        this._timers = this._timers.filter((timer) => {
            timer.time -= dt;
            if (timer.time <= 0) {
                ready.push(timer.callback);
                return false;
            }
            return true;
        });
        for (const cb of ready) cb();
    }

    /** Advance world-owned timers. Entity behaviour is driven by systems. */
    update(dt) {
        this._updateTimers(dt);
    }
}

// Rim sample pairs (just inside / just outside a solid's footprint edge)
// for reachableSurfaceIds.
function rimSamples(sd) {
    const f = World.solidFrame(sd);
    const out = [];
    if (sd.kind === 'cylinder') {
        const r = f.halfExtents.x, n = Math.max(16, Math.ceil((2 * Math.PI * r) / RIM_STEP));
        for (let i = 0; i < n; i++) {
            const a = (2 * Math.PI * i) / n, ux = Math.cos(a), uz = Math.sin(a);
            out.push({
                inner: { x: f.center.x + ux * (r - 1e-6), z: f.center.z + uz * (r - 1e-6) },
                outer: { x: f.center.x + ux * (r + RIM_OUT), z: f.center.z + uz * (r + RIM_OUT) },
            });
        }
        return out;
    }
    const c = Math.cos(f.yaw), s = Math.sin(f.yaw);
    const w = (lx, lz) => ({ x: f.center.x + c * lx + s * lz, z: f.center.z - s * lx + c * lz });
    const hx = f.halfExtents.x, hz = f.halfExtents.z;
    for (const [ax, az, len, along] of [[1, 0, hz, 'z'], [-1, 0, hz, 'z'], [0, 1, hx, 'x'], [0, -1, hx, 'x']]) {
        const n = Math.max(2, Math.ceil((2 * len) / RIM_STEP));
        for (let i = 0; i <= n; i++) {
            const t = -len + (2 * len * i) / n;
            const base = along === 'z' ? [ax * hx, t] : [t, az * hz];
            out.push({
                inner: w(base[0] - ax * 1e-6, base[1] - az * 1e-6),
                outer: w(base[0] + ax * RIM_OUT, base[1] + az * RIM_OUT),
            });
        }
    }
    return out;
}
