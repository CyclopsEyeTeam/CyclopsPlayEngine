// MovementSystem — steering toward a target point on the XZ plane.
//
// Deliberately not pathfinding: straight-line seeking with axis-separated
// collision resolution (via World.tryMove), so actors slide along walls
// instead of sticking.
//
// Vertical Support V1 + Transition V1: every step re-resolves support
// from the actor's current feet and requires continuity — then pins Y
// to support + clearance. The stride rule: support may vary along a
// substep by at most that substep's horizontal length (plus EPS), so
// an incline is traversed smoothly while gaps, walls and off-edge
// steps are refused like walls. No implicit jumping, no invisible
// bridging, no automatic floor switching, no endpoint snaps: Y only
// ever follows resolved support. Same-support movement behaves
// exactly as before (flat tops vary by zero).
//
// `arrivalRadius` makes one mechanism serve "walk here" (small radius)
// and "walk into interaction range" (radius = interaction range).

import { World, SUPPORT_EPS } from './world.js';
import { suggestAwareness, collectAwarenessFrames, AWARENESS_RADIUS, AWARENESS_MAX_DEG } from './awareness.js';
import { suggestFlow, flowNormalAt, contactNormals, FLOW_DEADBAND } from './flow.js';
import { applyRecovery, holdClearance, holdClearanceProportional } from './recovery.js';
import { attemptCorrection, createIntentHistory, noteIntent, intentConfidence, CORRECTION_METHODS, CORRECTION_MANIFESTS } from './correction.js';
import { MovementObserver } from './observer.js';
import { PULSE_FALLBACK_COS } from './pulse.js';

export class MovementSystem {
    constructor({ observation = null } = {}) {
        this.observe = observation;
        // Last awareness suggestion per entity id (debug only): the
        // desired/suggested step pair the collision debug overlay draws.
        this._aware = new Map();
        // Locomotion transition state per entity id, transient and never
        // serialized: 'idle' | 'free' | 'sliding' | 'blocked' | 'arrived'.
        // Events emit ONLY on entry into arrived/blocked/sliding — holding
        // a direction into a wall reports ONE blocked, not sixty per
        // second. A genuinely new destination (moveTo) re-arms the
        // transitions; continuous held steering (steer) does not.
        this._loco = new Map();
        // Manual feel-test hook: the awareness suggestion layer can be
        // switched off at runtime (?awareness=off). Default ON. OFF passes
        // desired direction through untouched; tryMove/collision law is
        // identical either way.
        this.awarenessEnabled = true;
        // LAB ONLY (?recovery=<A|B|C|A+C|C+A|B+C>): sub-stride contact
        // recovery R&D. Default null = canonical path exactly (the import
        // above is then never consulted). Gated hooks only; destination,
        // route, arrival, and collision ownership are untouched.
        this.recoveryMode = null;
        // LAB ONLY (?correction=<A|B|C|D><budgetMm>[v|s|d]): intent-
        // preserving movement correction R&D. correctionMode = method
        // letter (null = off), correctionBudget = metres of physical
        // authority, correctionManifest = vector|snap|decay. Default off.
        this.correctionMode = null;
        this.correctionBudget = 0;
        this.correctionManifest = 'vector';
        // Bounded intent history per entity (confidence source) + last
        // correction outcome (lab/debug only).
        this._intent = new Map();
        this._correction = new Map();
        // LAB ONLY (?projection=slide): contact-slide local projection
        // R&D. Null = canonical axis fallback exactly. 'slide' replaces
        // the X-only/Z-only fallback with contact-normal-derived tangent
        // preservation (single + dual contact, shortened strides). Direct
        // steps, Flow, Awareness, arrival, and the stall rule are
        // untouched; tryStep still gates every candidate (no clipping).
        this.projectionMode = null;
        // LAB ONLY (?intent=pulse): current-intent fallback direction,
        // pushed per tick by input (null unless armed — canonical
        // movement never reads a field that stays null).
        this.intentDir = null;
        // Last projection record per entity id (lab/debug only).
        this._projection = new Map();
        // Per-tick step provenance for lab instrumentation (always
        // maintained, cheap): 'direct' | 'x' | 'z' | 'recovery:<kind>' |
        // null when the tick stalled. Debug accessor below.
        this._stepPath = new Map();
        // Position at the start of the previous tick, per entity, with
        // the target it was stepping toward (period-2 stall detection).
        this._prevPos = new Map();
        // Last recovery outcome per entity (lab/debug only).
        this._recovery = new Map();
        // Same hook for the flow layer (?flow=off). Default ON. Flow
        // preserves the legal component of immediate intent; OFF restores
        // the pre-Flow proposal path exactly.
        this.flowEnabled = true;
        // R&D/debug-only continuous movement observer. Always running,
        // zero authority: it records why movements end and never reads
        // back into any law (muted skips even the writes; trajectories
        // are identical either way, pinned in validation §44).
        this.observer = new MovementObserver(32);
    }

    moveTo(entity, targetPosition, { arrivalRadius = 0.1 } = {}) {
        const movement = entity.components.movement;
        if (!movement) return;
        movement.target = { x: targetPosition.x, y: targetPosition.y, z: targetPosition.z };
        movement.arrivalRadius = arrivalRadius;
        this._loco.set(entity.id, 'idle');
        this._noteRequest(entity);
        const p0 = entity.transform.position;
        this.observer.open(entity.id, 'moveTo', movement.target, arrivalRadius, { at: { x: p0.x, z: p0.z } });
    }

    // Continuous held steering: same target field, but NOT a new
    // destination — transition tracking carries across steps.
    steer(entity, targetPosition, { arrivalRadius = 0.1 } = {}) {
        const movement = entity.components.movement;
        if (!movement) return;
        movement.target = { x: targetPosition.x, y: targetPosition.y, z: targetPosition.z };
        movement.arrivalRadius = arrivalRadius;
        this._noteRequest(entity);
        const p1 = entity.transform.position;
        this.observer.open(entity.id, 'steer', movement.target, arrivalRadius, { at: { x: p1.x, z: p1.z } });
    }

    // LAB ONLY (?projection=slide): contact-slide local projection R&D.
    // When the shaped direct step is refused, preserve the legal
    // tangential remainder instead of the X/Z axis fallback:
    //   1. collect up to two nearest blocking-surface normals (canonical
    //      geometry, same suppliers Flow uses);
    //   2. remove only the inward normal components of the shaped step
    //      (head-on remainder below the Flow deadband stops — no side
    //      is ever invented; the tangential sign follows intent);
    //   3. try the remainder at full, half, quarter stride through the
    //      SAME tryStep gate (support + collision: no clipping, no
    //      clearance weakening, no tunneling).
    // Returns 'slide:<stride>' or null. The stall rule below is
    // untouched: genuinely nothing remaining still stops. Records every
    // run for the projection debug draw + observer cheat vectors.
    _trySlide(entity, { world, p, feet, actorRadius, step, tryStep, dx, dz }) {
        const dl = Math.hypot(dx, dz) || 1;
        const des = [dx / dl, dz / dl];
        const normals = contactNormals(world, entity, p.x, p.z, feet, actorRadius, 2)
            .filter((n) => des[0] * n.nx + des[1] * n.nz < -1e-9);
        const info = {
            at: [p.x, p.z],
            des: [des[0], des[1]],
            normals: normals.map((n) => [n.nx, n.nz, n.d]),
            slide: null, blocked: null, accepted: null,
        };
        if (!normals.length) {
            // No opposing contact (wedge contact has no normal): the
            // projection has nothing to derive from — refuse, exactly as
            // if no tangent survived. Canonical axis law stays available
            // only when disarmed.
            this._projection.set(entity.id, info);
            return null;
        }
        let vx = des[0], vz = des[1];
        for (const n of normals.slice(0, 2)) {
            const dot = vx * n.nx + vz * n.nz;
            if (dot < 0) { vx -= n.nx * dot; vz -= n.nz * dot; }
        }
        const vl = Math.hypot(vx, vz);
        info.blocked = [des[0] - vx, des[1] - vz];
        if (vl < FLOW_DEADBAND) {
            this._projection.set(entity.id, info);
            return null;
        }
        const sx = vx / vl, sz = vz / vl;
        info.slide = [sx, sz, vl];
        for (const k of [1, 0.5, 0.25]) {
            const L = step * k;
            if (L < 0.001) break;
            if (tryStep(p.x + sx * L, p.z + sz * L)) {
                info.accepted = k;
                this._projection.set(entity.id, info);
                return `slide:${k}`;
            }
        }
        this._projection.set(entity.id, info);
        return null;
    }

    // LAB ONLY: record one movement request in the bounded intent history
    // (confidence source for Movement Correction; zero gameplay effect).
    _noteRequest(entity) {
        const movement = entity.components.movement;
        if (!movement?.target) return;
        let hist = this._intent.get(entity.id);
        if (!hist) {
            hist = createIntentHistory();
            this._intent.set(entity.id, hist);
        }
        const p = entity.transform.position;
        noteIntent(hist, movement.target, p, hist.ring.length);
    }

    // LAB ONLY: one bounded intent-preserving correction attempt. Returns
    // a stepPath string on movement, null otherwise (recovery/stall own
    // the tick). Records the full outcome for lab instrumentation.
    _tryCorrection(entity, s) {
        const mode = this.correctionMode;
        const budget = this.correctionBudget;
        const manifest = CORRECTION_MANIFESTS.includes(this.correctionManifest)
            ? this.correctionManifest : 'vector';
        let probes = 0;
        const fail = (reason, extra = {}) => {
            this._correction.set(entity.id, {
                mode, budget, manifest, accepted: false, reason,
                mag: 0, dirX: 0, dirZ: 0, confidence: extra.confidence ?? 0,
                cumulative: extra.cumulative ?? 0, rx: s.nx, rz: s.nz, x: null, z: null,
                probes,
            });
            return null;
        };
        if (!CORRECTION_METHODS.includes(mode) || !(budget > 0)) {
            return fail('disarmed');
        }
        let hist = this._intent.get(entity.id);
        if (!hist) {
            hist = createIntentHistory();
            this._intent.set(entity.id, hist);
        }
        // Decay manifestation: drain half the pending residual per refused
        // tick (set by a previous decay accept; abandoned on new intent).
        if (hist.residual) {
            const rx = hist.residual.x * 0.5, rz = hist.residual.z * 0.5;
            if (Math.hypot(rx, rz) < 1e-4) {
                hist.residual = null;
            } else if (s.tryStep(s.px + rx, s.pz + rz)) {
                hist.residual = { x: hist.residual.x - rx, z: hist.residual.z - rz };
                hist.cumulative += Math.hypot(rx, rz);
                this._correction.set(entity.id, {
                    mode, budget, manifest, accepted: true, reason: 'decay-drain',
                    mag: Math.hypot(rx, rz), dirX: rx / (Math.hypot(rx, rz) || 1),
                    dirZ: rz / (Math.hypot(rx, rz) || 1), confidence: intentConfidence(hist),
                    cumulative: hist.cumulative, rx: s.nx, rz: s.nz,
                    x: entity.transform.position.x, z: entity.transform.position.z,
                    snapDelta: null,
                });
                return `correction:${mode}`;
            } else {
                hist.residual = null;
            }
        }
        // Normal: Flow's decomposition first, else the awareness nearest.
        let normal = null;
        if (s.flowed?.active && s.flowed.normal) {
            normal = { nx: s.flowed.normal.nx, nz: s.flowed.normal.nz };
        } else if (s.shaped?.nearest) {
            normal = { nx: s.shaped.nearest.nx, nz: s.shaped.nearest.nz };
        }
        // Signed tangent from the user's own desire (Flow convention).
        let tangent = null;
        if (s.flowed?.tangent) {
            const t = s.flowed.tangent;
            tangent = { tx: t.tx, tz: t.tz, s: s.ux * t.tx + s.uz * t.tz };
        }
        // Recent intent = mean of the history ring (confidence source).
        let recentIntent = null;
        if (hist.ring.length > 0) {
            let ax = 0, az = 0;
            for (const r of hist.ring) { ax += r.ux; az += r.uz; }
            const al = Math.hypot(ax, az) || 1;
            recentIntent = { ux: ax / al, uz: az / al };
        }
        const isLegal = (x, z) => {
            probes++;
            const stride = Math.hypot(x - s.p.x, z - s.p.z);
            const g = s.grounded(x, z, stride);
            if (!g) return false;
            return s.world.isPoseFree(entity, { x, y: g.topY + s.halfH, z }, s.actorRadius, stride);
        };
        const out = attemptCorrection(mode, {
            px: s.px, pz: s.pz, rx: s.nx, rz: s.nz,
            desired: { ux: s.ux, uz: s.uz }, normal, tangent, recentIntent,
            currentDir: { ux: s.ux, uz: s.uz },
            budget, manifest, stride: s.step,
            confidence: intentConfidence(hist), cumulative: hist.cumulative,
            isLegal,
        });
        if (!out.accepted) {
            return fail(out.reason, { confidence: out.confidence, cumulative: hist.cumulative });
        }
        let moved = false;
        if (manifest === 'snap') {
            // Snap teleports to the full candidate (measures position delta;
            // compare against vector for snap-feel cost).
            const sx = out.cx ?? out.x, sz = out.cz ?? out.z;
            const g = s.grounded(sx, sz, Math.hypot(sx - s.px, sz - s.pz));
            moved = !!g && s.world.isPoseFree(
                entity, { x: sx, y: g.topY + s.halfH, z: sz }, s.actorRadius, s.step)
                && !!s.world.tryMove(
                    entity, { x: sx, y: g.topY + s.halfH, z: sz }, s.actorRadius, s.step);
        } else if (manifest === 'decay') {
            // Decay spreads the candidate over ticks: move half the
            // remaining candidate vector now (stride-capped), rest drains
            // on later refused ticks (abandoned on new intent).
            const cdx = (out.cx ?? out.x) - s.px, cdz = (out.cz ?? out.z) - s.pz;
            const cdl = Math.hypot(cdx, cdz);
            const part = Math.min(cdl * 0.5, s.step);
            const ex = s.px + (cdx / (cdl || 1)) * part, ez = s.pz + (cdz / (cdl || 1)) * part;
            moved = cdl > 1e-9 && s.tryStep(ex, ez);
            if (moved) {
                hist.residual = {
                    x: (out.cx ?? out.x) - entity.transform.position.x,
                    z: (out.cz ?? out.z) - entity.transform.position.z,
                };
            }
        } else {
            moved = s.tryStep(out.x, out.z);
        }
        if (!moved) return fail('execution-refused', { confidence: out.confidence, cumulative: hist.cumulative });
        hist.cumulative += out.mag;
        this._correction.set(entity.id, {
            mode, budget, manifest, accepted: true, reason: out.reason,
            mag: out.mag, dirX: out.dirX, dirZ: out.dirZ, confidence: out.confidence,
            cumulative: hist.cumulative, rx: s.nx, rz: s.nz,
            x: entity.transform.position.x, z: entity.transform.position.z,
            snapDelta: out.snapDelta ?? null, probes,
        });
        return `correction:${mode}`;
    }

    stop(entity) {
        const movement = entity.components.movement;
        if (!movement) return;
        movement.target = null;
        this._loco.set(entity.id, 'idle');
        this.observer.close(entity.id, 'ROUTE_CANCELLED', { by: 'stop' });
    }

    isMoving(entity) {
        return !!entity.components.movement?.target;
    }

    // Debug accessor for the collision overlay: the most recent
    // awareness suggestion for an entity, or null when none shaped.
    lastAwarenessFor(entityId) {
        return this._aware.get(entityId) ?? null;
    }

    // Lab/debug accessors: per-tick step provenance and last recovery
    // outcome (null when the tick stalled or no recovery ran).
    lastStepPathFor(entityId) {
        return this._stepPath.get(entityId) ?? null;
    }
    lastRecoveryFor(entityId) {
        return this._recovery.get(entityId) ?? null;
    }

    // Lab/debug accessor: last movement-correction outcome (null when the
    // tick needed no correction or correction is disarmed).
    lastCorrectionFor(entityId) {
        return this._correction.get(entityId) ?? null;
    }

    // Lab/debug accessor: last contact-slide projection record for an
    // entity (null when projection never ran or is disarmed).
    lastProjectionFor(entityId) {
        return this._projection.get(entityId) ?? null;
    }

    update(dt, world, actorRadius = 0.35) {
        // Awareness frames are identical for every mover this update;
        // collect once. Shaping below never owns destination, intent,
        // or legality — tryMove/slide/stop law is untouched.
        const frames = collectAwarenessFrames(world);
        // Stall memory belongs to live entities only: drop records of
        // entities removed from the world (no unbounded growth).
        for (const id of this._prevPos.keys()) {
            if (!world.getEntity(id)) this._prevPos.delete(id);
        }
        for (const entity of world.entitiesWithComponent('movement')) {
            const movement = entity.components.movement;
            if (!movement.target) continue;
            const p = entity.transform.position;
            this.observer.trackPos(entity.id, p);
            const dx = movement.target.x - p.x;
            const dz = movement.target.z - p.z;
            const dist = Math.sqrt(dx * dx + dz * dz);
            const arrivalRadius = movement.arrivalRadius ?? 0.1;
            // Transition-tracked outcomes: report entry into a terminal or
            // constrained state, never the per-step fact of being in one.
            const was = this._loco.get(entity.id) ?? 'idle';
            const enter = (state) => this._loco.set(entity.id, state);
            const say = (type, extra = {}) => this.observe?.({
                category: 'movement', type, actorId: entity.id, ...extra,
            });
            // Support continuity: the candidate XZ must resolve to a
            // support within `allowance` of the actor's current feet —
            // one stride's worth of continuous variation at most. A gap
            // means no continuous supported route: refused, never
            // bridged. Returns the support or null.
            const halfH = World.entityHalfHeight(entity);
            const feet = p.y - halfH;
            const step = movement.speed * dt;
            const grounded = (x, z, allowance) => {
                const s = world.resolveSupportWithin(x, z, feet, allowance);
                if (!s || Math.abs(s.topY - feet) > allowance + SUPPORT_EPS) return null;
                return s;
            };

            if (dist <= arrivalRadius) {
                // No travel remains: allow one stride of settling so
                // arrival on a continuous slope pins Y smoothly. When the
                // target's support differs beyond a stride, this is NOT
                // arrival — fall through and keep seeking XZ instead:
                // range and completion stay owned upstream (an elevated
                // interact target is approached, never teleported to),
                // and the exact-destination branch below terminates the
                // truly unreachable.
                const s = grounded(movement.target.x, movement.target.z, step);
                if (s) {
                    movement.target = null;
                    this.observer.close(entity.id, 'ARRIVED', { branch: 'within-radius' });
                    // Pin to the CURRENT footing within a stride, not the
                    // destination top: on a slope the two differ, and the
                    // destination value can sit below the local surface
                    // (arriving short while descending), embedding the
                    // actor so its own support no longer resolves. The
                    // destination verdict above still gates arrival; only
                    // the rest height comes from underfoot, falling back
                    // to the destination top when nothing is.
                    const footing = grounded(p.x, p.z, step) ?? s;
                    if (world.tryMove(entity, { x: p.x, y: footing.topY + halfH, z: p.z }, actorRadius, step)) {
                        if (was !== 'arrived') say('arrived', { position: { x: p.x, z: p.z } });
                        enter('arrived');
                    } else {
                        this.observer.close(entity.id, 'BLOCKED_DESTINATION', { branch: 'within-radius-unpinned' });
                        if (was !== 'blocked') say('blocked', { position: { x: p.x, z: p.z }, reason: 'destination-blocked' });
                        enter('blocked');
                    }
                    continue;
                }
            }

            if (step >= dist) {
                const dest = { x: movement.target.x, z: movement.target.z };
                const s = grounded(dest.x, dest.z, dist);
                const reached = s ? world.tryMove(
                    entity,
                    { x: dest.x, y: s.topY + halfH, z: dest.z },
                    actorRadius,
                    dist,
                ) : false;
                // Arrived-or-blocked both clear the target: no pathfinding,
                // never push through a wall, never stall forever.
                movement.target = null;
                if (reached) {
                    this.observer.close(entity.id, 'ARRIVED', { branch: 'step-snap' });
                    if (was !== 'arrived') say('arrived', { position: dest });
                    enter('arrived');
                } else {
                    this.observer.close(entity.id, 'BLOCKED_DESTINATION', { branch: 'step-snap-refused' });
                    if (was !== 'blocked') say('blocked', { position: { x: p.x, z: p.z }, reason: 'destination-blocked' });
                    enter('blocked');
                }
                continue;
            }

            // Local movement flow FIRST: preserve the legal component of
            // the raw desired direction (ladder-shrunk normal, kept
            // tangent, head-on deadband). Then awareness shapes the
            // FLOW OUTPUT — ordering desired -> Flow -> Awareness ->
            // tryMove is structural here, never swapped. tryMove below
            // remains the sole legality authority (click and hold share
            // this path; their intents stay distinct upstream).
            const ux = dx / dist, uz = dz / dist;
            const probe = (x, z) => world.isPoseFree(entity, { x, y: p.y, z }, actorRadius, step);
            const normalAt = (x, z) => flowNormalAt(world, entity, x, z, feet, actorRadius);
            const flowed = this.flowEnabled === false
                ? { mx: ux, mz: uz, rung: null, active: false, normal: null, tangent: null, angleDeg: 0 }
                : suggestFlow(p.x, p.z, ux, uz, step, probe, normalAt);
            // Local movement awareness: shape the flow-manifested step
            // direction within a bounded cone. approachDist suppresses
            // shaping near the commanded head so arrival always wins.
            let shaped = this.awarenessEnabled === false
                ? { sx: flowed.mx, sz: flowed.mz, angleDeg: 0, relevant: false, nearest: null }
                : suggestAwareness(
                    p.x, p.z, feet, flowed.mx, flowed.mz,
                    movement.speed, frames, { approachDist: dist });
            // LAB ONLY (candidate B): pre-step clearance holding. Null mode
            // skips this entirely — canonical shaping stands exactly.
            let held = false;
            if (typeof this.recoveryMode === 'string' && this.recoveryMode.includes('B')) {
                const ctx = {
                    clearance: (shaped.nearest?.d ?? Infinity) - actorRadius,
                    step, flowed, awareNearest: shaped.nearest,
                };
                const held_ = this.recoveryMode.includes('B2')
                    ? holdClearanceProportional(shaped, ctx)
                    : holdClearance(shaped, ctx);
                shaped = { ...shaped, sx: held_.sx, sz: held_.sz };
                held = held_.held;
            }
            // Observer accumulation (zero authority): Flow ticks,
            // minimum clearance, cheat vectors. Position/path tracked
            // at loop top.
            this.observer.noteTick(entity.id, {
                flow: flowed.active,
                clearance: shaped.nearest ? (shaped.nearest.d ?? Infinity) - actorRadius : Infinity,
                vec: {
                    des: [ux, uz],
                    flow: [flowed.mx, flowed.mz, flowed.rung, flowed.active],
                    shp: [shaped.sx, shaped.sz, shaped.angleDeg],
                },
            });
            if (this.awarenessEnabled === false) this._aware.delete(entity.id);
            else this._aware.set(entity.id, {
                radius: AWARENESS_RADIUS, maxDeg: AWARENESS_MAX_DEG,
                px: p.x, pz: p.z,
                dx: ux, dz: uz,
                fx: flowed.mx, fz: flowed.mz,
                fang: flowed.angleDeg, frung: flowed.rung, fActive: flowed.active,
                fnx: flowed.normal?.nx ?? null, fnz: flowed.normal?.nz ?? null,
                ftx: flowed.tangent?.tx ?? null, ftz: flowed.tangent?.tz ?? null,
                sx: shaped.sx, sz: shaped.sz,
                angleDeg: shaped.angleDeg, nearest: shaped.nearest,
            });
            // tryMove validates every candidate step, so a snap into a wall
            // is simply rejected, never tunneled.
            // The direct step is the shaped stride itself, never snapped
            // per world axis: a per-axis snap fires in one frame and not
            // in its mirror image (a non-axis-aligned approach), which
            // broke the left/right symmetry law. Final approach is the
            // frame-free `step >= dist` snap above. The axis fallback
            // (already world-axis) slides one full stride along its axis
            // toward the target line and snaps onto it within a stride,
            // so a wall slide reaches the line in finitely many ticks and
            // stalls there, instead of creeping toward it asymptotically
            // (a creep the stall check below could never observe).
            const nx = p.x + shaped.sx * step;
            const nz = p.z + shaped.sz * step;
            const ax = Math.abs(dx) <= step ? movement.target.x : p.x + Math.sign(dx) * step;
            const az = Math.abs(dz) <= step ? movement.target.z : p.z + Math.sign(dz) * step;
            const px = p.x, pz = p.z;
            // Each candidate is gated by support continuity AND collision;
            // Y pins to the resolved support. The allowance is this
            // substep's own horizontal length: flat tops vary by zero
            // (legacy behaviour), inclines by at most one stride.
            // Axis fallback preserves wall sliding along same-support
            // edges.
            const strideOf = (x, z) => Math.hypot(x - p.x, z - p.z);
            const tryStep = (x, z) => {
                const stride = strideOf(x, z);
                const s = grounded(x, z, stride);
                if (!s) return false;
                return world.tryMove(entity, { x, y: s.topY + halfH, z }, actorRadius, stride);
            };
            // Canonical order: full step, X-only, Z-only. The provenance
            // feeds lab instrumentation; recovery below runs ONLY when a
            // lab mode is armed, otherwise this block is the legacy path.
            // LAB ONLY (?projection=slide): the X/Z fallback is replaced
            // by contact-slide projection (direct steps unchanged).
            const recArmed = typeof this.recoveryMode === 'string' && !!this.recoveryMode;
            let stepPath = null;
            if (tryStep(nx, nz)) stepPath = 'direct';
            else if (this.projectionMode === 'slide') {
                stepPath = this._trySlide(entity, {
                    world, p, feet, actorRadius, step, tryStep,
                    dx: shaped.sx, dz: shaped.sz,
                });
            } else {
                if (tryStep(ax, p.z)) stepPath = 'x';
                else if (tryStep(p.x, az)) stepPath = 'z';
            }
            // LAB ONLY (?intent=pulse): current-intent fallback. When the
            // primary acceptance refused AND a live target exists AND the
            // held human direction points strictly toward that target, a
            // legal full-stride step along the intent preserves continuing
            // motion instead of stalling. Never fires without a live
            // target (no phantom movement), never away from it (no side
            // invention, no orbit), same stride (no speed change), same
            // tryStep gate (no clipping, support authoritative).
            if (!stepPath && this.intentDir && movement.target) {
                const tx = movement.target.x - p.x, tz = movement.target.z - p.z;
                const tl = Math.hypot(tx, tz);
                if (tl > 1e-9
                    && (this.intentDir.x * tx + this.intentDir.z * tz) / tl > PULSE_FALLBACK_COS
                    && step >= 0.001
                    && tryStep(p.x + this.intentDir.x * step, p.z + this.intentDir.z * step)) {
                    stepPath = 'intent';
                }
            }
            // LAB ONLY: a sub-epsilon displacement is not progress. The
            // axis fallback can "succeed" with a degenerate micro-step
            // (shaped component ~0 along that axis) that moves nothing yet
            // masks the wedge from recovery and delays the stall verdict
            // by a tick. Canonical (unarmed) semantics are untouched.
            const labArmed = recArmed || (typeof this.correctionMode === 'string' && !!this.correctionMode);
            if (labArmed && stepPath !== null
                && Math.hypot(entity.transform.position.x - px, entity.transform.position.z - pz) < 1e-9) {
                stepPath = null;
            }
            // LAB ONLY: intent-preserving movement correction. Runs BEFORE
            // recovery (smallest intervention first): a refused near-legal
            // step gets one bounded local realization, else control falls
            // through to recovery/stall law untouched.
            if (stepPath === null && typeof this.correctionMode === 'string' && this.correctionMode) {
                stepPath = this._tryCorrection(entity, {
                    world, p, px, pz, ux, uz, step, flowed, shaped,
                    feet, halfH, actorRadius, grounded, tryStep,
                });
            }
            if (stepPath === null && recArmed) {
                const rec = applyRecovery(this.recoveryMode, {
                    px: p.x, pz: p.z, step, shaped, flowed,
                    desired: { ux, uz }, tryStep,
                });
                this._recovery.set(entity.id, {
                    mode: this.recoveryMode, held,
                    kind: rec?.kind ?? null, stride: rec?.stride ?? 0,
                    attempts: rec?.attempts ?? 0, moved: rec?.moved ?? false,
                    dx: rec?.dx ?? 0, dz: rec?.dz ?? 0,
                });
                if (rec?.moved) stepPath = `recovery:${rec.kind}`;
            }
            this._stepPath.set(entity.id, stepPath);
            this.observer.noteAccepted(entity.id, stepPath,
                Math.hypot(entity.transform.position.x - px, entity.transform.position.z - pz) * 1000);
            // No-progress law, frame-free: a step that leaves the actor
            // where it stood (period 1) or returns it exactly to where it
            // stood one tick earlier (period 2: a shaped step and its
            // reflection alternating) gains nothing and is a stall.
            const back = this._prevPos.get(entity.id);
            const cycled = !!back && back.target === movement.target
                && entity.transform.position.x === back.x && entity.transform.position.z === back.z;
            this._prevPos.set(entity.id, { target: movement.target, x: px, z: pz });
            if ((entity.transform.position.x === px && entity.transform.position.z === pz) || cycled) {
                movement.target = null; // stalled with nowhere to slide; give up (no pathfinding)
                this.observer.close(entity.id, 'BLOCKED_STALLED', { stepPath });
                if (was !== 'blocked') say('blocked', { position: { x: p.x, z: p.z }, reason: 'stalled' });
                enter('blocked');
            } else if (entity.transform.position.x !== nx || entity.transform.position.z !== nz) {
                // Progress, but not the requested step: the wall constrained
                // us onto an axis. One report per destination, not per step.
                if (was !== 'sliding') say('sliding', { position: { x: entity.transform.position.x, z: entity.transform.position.z } });
                enter('sliding');
            } else {
                enter('free');
            }
            // Facing follows motion. Yaw-only by V0 design.
            entity.transform.yaw = Math.atan2(dx, dz);
        }
    }
}
