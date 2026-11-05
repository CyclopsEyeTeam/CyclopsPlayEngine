// GeometrySpace — the 3D implementation of the world's spatial seam.
//
// Implements THE SPACE CONTRACT in TileSpace.js with ownsMovement = true. The
// Play Engine keeps owning entities, intents, actions and interactions; this
// space owns where bodies stand and how they walk, using the copied Ethereal
// engine (space/geometry/, read-only) as its internal world.
//
// One internal Ethereal World + Engine is built from an Ethereal V2 room. Its
// own spawn `player` body is dropped at once: bodies come only from attach(),
// one per Play Engine entity with components.movement, under the same id.
// Each body walks under its own headless click-freely mover (createUnitMover,
// Contextual Projection 'local'): a Play Engine moveTo is exactly one click,
// a straight-down ray onto the target ground point, so every law the 3D world
// proves (detours, near-face resolution, walking beside an unclimbable top,
// refusals) holds here unchanged. moveTo is accepted whenever the mover issued
// a command, a beside retarget included.
//
// Arrival radius (ruling R3: max(0.1 m, pxToM(arrivalRadius))) applies to the
// FINAL destination only. Every leg keeps the mover's canonical 0.1 m (a wide
// radius on a detour waypoint "arrives" at once and strands the route); the
// space stops the body once its straight-line ground distance to the final
// destination is within the wider radius (the tile path's range semantics).
// A refused moveTo leaves a still-live previous command (and its goal) intact,
// as the mover itself does ("newest valid" authority).
//
// reached(entity): the body's last command ended at its final resolved
// destination (the mover's lastResolvedDestination) within that radius.
// MovementSystem asks it before emitting a delegated semantic commit.
//
// The space owns position for movement entities. After each step every
// entity's position is written from its body (feet point, through spaceScale),
// overwriting Play Engine-side writes. A write made between steps (the
// entity's px position differs from the last synced px) is not lost silently:
// the body is re-placed there through attach's placement rule and stopped.
//
// Placement (attach and re-place) never creates an illegal pose: the point is
// used when a default body could stand there (units.js standable: highest
// reachable support, pose free, inside the footprint); otherwise the nearest
// standable point on rings of PLACE_STEP m out to PLACE_MAX m. When none
// exists the entity gets no body (attach) or keeps its body (re-place), with
// a console.warn. Nothing else writes bodies directly.
//
// isMoving is true while the body has a movement target, while an accepted
// command waits for the internal engine to take it up, or while the mover's
// route will act on its next update (promote a reached waypoint, or re-plan a
// stall). A stop is honoured at once.
//
// Play Kit things (G2): every entity with components.kitShape ({ w, d, h }
// metres, set by the kit's makeThing from the kind's size3d) gets a body too.
// A thing with no movement is a static box (content.js createKitBox: the
// blocking-aabb shape the room's standing stones use, so collision, routing
// and sight treat it as they treat them), w x d x h at its point, standing on
// the highest support there, solid exactly when the entity's
// collision.blocksMovement is true (re-read every step, so the kit's `solid`
// effect works). It has no mover and is not in bodies() (movers only). The
// Play Engine still owns its position: a write moves the box there. A kit
// thing with movement keeps the mover path above; its body is sized from
// kitShape and walks at the entity's speed (px/s through spaceScale).
//
// takeOutcomes() returns { entity, entityId, fact: 'ARRIVED'|'BLOCKED' } (the
// shape TileSpace's MovementSystem path gives WorldMomentResolver) for bodies
// whose entity has movement.announcesOutcome === true; other bodies (world3d
// players and units) report nothing. Each command reports once: ARRIVED when
// reached() becomes true; BLOCKED when the mover refuses the command, or when
// the body moves less than PROGRESS_M in STALL_S seconds of game time (the
// body is then stopped). A newer command replaces an unreported one; stop()
// and a re-placement end it silently, as the tile path does.

import { toMetres, toPx, pxToM } from './spaceScale.js';
import { Engine as GeometryEngine } from './geometry/engine.js';
import { World as GeometryWorld } from './geometry/world.js';
import { ContentRegistry } from './geometry/content.js';
import { buildWorldFromMapData } from './geometry/serializer.js';
import { registerGameContent, createPlayer, createKitBox, makeSurfaceRegistry } from './geometry/content/content.js';
import { containsPoint } from './geometry/geometry.js';
import { registerGameInteractions } from './geometry/content/interactions.js';
import { createUnitMover, standable } from './geometry/units.js';

// The mover's own constants (input.js): waypoint promotion radius and the
// canonical click arrival radius, both metres.
const ROUTE_ADVANCE_RADIUS = 0.1;
const MIN_ARRIVAL_M = 0.1;
// Placement search (metres): ring spacing and reach.
const PLACE_STEP = 0.1;
const PLACE_MAX = 3;
const SAME_PX = 1e-6;
// BLOCKED by stall: less than PROGRESS_M metres of travel in STALL_S game seconds.
const PROGRESS_M = 0.05;
const STALL_S = 2;

export class GeometrySpace {
    constructor(room, world) {
        this.kind = 'geometry';
        this.ownsMovement = true;
        this.world = world;
        // Our own copy: the editor and PLAY never share one room object.
        this.room = JSON.parse(JSON.stringify(room));
        room = this.room;
        const entities = new ContentRegistry();
        registerGameContent(entities);
        const built = buildWorldFromMapData(room, { entities, surfaces: makeSurfaceRegistry() }, createPlayer);
        this._world = built.world;
        this._world.removeEntity(built.player.id);
        this._engine = new GeometryEngine(this._world);
        registerGameInteractions(this._engine.interactionSystem);
        // A default body, never spawned: the pose isWalkable tests.
        this._probe = createPlayer({ position: { x: 0, y: 0, z: 0 }, yaw: 0, scale: 1 });
        /** @type {Map<string, {entity, body, mover, awaiting, stopped, goal, armed, arrivalM}>} */
        this._bodies = new Map();
        /** Static kit boxes. @type {Map<string, {entity, body, lastPx}>} */
        this._statics = new Map();
        this._outcomes = [];
    }

    get internalWorld() { return this._world; }
    get internalEngine() { return this._engine; }
    mover(id) { return this._bodies.get(id)?.mover; }
    bodies() { return [...this._bodies.values()].map((s) => s.body); }
    /** Static kit boxes (things with kitShape and no movement). */
    staticBodies() { return [...this._statics.values()].map((s) => s.body); }

    attach(entity) {
        if (!entity?.components) return;
        if (this._bodies.has(entity.id) || this._statics.has(entity.id)) this.detach(entity.id);
        const shape = entity.components.kitShape;
        if (!entity.components.movement) {
            if (shape) this._attachStatic(entity, shape);
            return;
        }
        const m = toMetres(entity.position);
        const body = createPlayer({ position: { x: 0, y: 0, z: 0 }, yaw: 0, scale: 1 });
        body.id = entity.id;
        if (shape) {
            body.components.renderable.size = { x: shape.w, y: shape.h, z: shape.d };
            body.components.collision.halfExtents = { x: shape.w / 2, y: shape.h / 2, z: shape.d / 2 };
            if (entity.components.movement.speed > 0) body.components.movement.speed = pxToM(entity.components.movement.speed);
        }
        const pose = this._placement(m.x, m.z, body);
        if (!pose) {
            console.warn(`GeometrySpace: no standable point within ${PLACE_MAX} m of (${m.x}, ${m.z}) m; ${entity.id} gets no body`);
            return;
        }
        body.transform.position = pose;
        this._world.spawnEntity(body);
        const mover = createUnitMover({ world: this._world, engine: this._engine, unitId: entity.id });
        const s = { entity, body, mover, awaiting: false, stopped: false, goal: null, armed: false, arrivalM: MIN_ARRIVAL_M, lastPx: null, cmd: null };
        this._bodies.set(entity.id, s);
        this._sync(s);
        // Ruling R14: a body spawned with a destination (kit things, goblin-bell
        // stones) walks there through the space; the tile-side target is cleared.
        const movement = entity.components.movement;
        if (movement.target) {
            const target = { x: movement.target.x, y: movement.target.y };
            movement.target = null;
            this.moveTo(entity, target, { arrivalRadius: movement.arrivalRadius ?? 2 });
        }
    }

    // A static kit box at the entity's point, on the highest support there.
    _attachStatic(entity, shape) {
        const body = createKitBox({ position: { x: 0, y: 0, z: 0 }, yaw: 0, scale: 1 }, entity.id, shape,
            { solid: entity.components.collision?.blocksMovement === true });
        const s = { entity, body, lastPx: null };
        if (!this._placeStatic(s)) {
            const m = toMetres(entity.position);
            console.warn(`GeometrySpace: (${m.x}, ${m.z}) m is outside the room; ${entity.id} gets no body`);
            return;
        }
        this._world.spawnEntity(body);
        this._statics.set(entity.id, s);
    }

    // Put a static box at its entity's ground point; false when that is outside the room.
    _placeStatic(s) {
        const m = toMetres(s.entity.position);
        if (!containsPoint(this._world.space.footprint, m.x, m.z)) return false;
        const support = this._world.resolveSupport(m.x, m.z, 100);
        if (!support) return false;
        s.body.transform.position = { x: m.x, y: support.topY + GeometryWorld.entityHalfHeight(s.body), z: m.z };
        this._syncStatic(s);
        return true;
    }

    // A static's ground point stays the Play Engine's own; only its feet height comes from the space.
    _syncStatic(s) {
        s.entity.position = { ...s.entity.position, z: toPx(this._feet(s.body)).z };
        s.lastPx = { x: s.entity.position.x, y: s.entity.position.y };
    }

    // Statics follow the Play Engine: a moved entity moves its box, and solidity is read each time.
    _syncStatics() {
        for (const s of this._statics.values()) {
            const p = s.entity.position, last = s.lastPx;
            if (Math.abs(p.x - last.x) > SAME_PX || Math.abs(p.y - last.y) > SAME_PX) {
                const keep = { ...s.body.transform.position };
                if (!this._placeStatic(s)) {
                    console.warn(`GeometrySpace: ${s.entity.id} moved outside the room; box kept`);
                    s.body.transform.position = keep;
                    s.lastPx = { x: p.x, y: p.y };
                }
            }
            s.body.components.collision.blocksMovement = s.entity.components.collision?.blocksMovement === true;
        }
    }

    // The body-centre pose for a body (default: the default body) at (x, z),
    // or the nearest one on rings around it; null when none lies within PLACE_MAX.
    _placement(x, z, probe = this._probe) {
        const at = (px, pz) => {
            if (!standable(this._world, probe, px, pz)) return null;
            const support = this._world.resolveSupport(px, pz, 100);
            return { x: px, y: support.topY + GeometryWorld.entityHalfHeight(probe), z: pz };
        };
        const here = at(x, z);
        if (here) return here;
        for (let k = 1; k * PLACE_STEP <= PLACE_MAX + 1e-9; k++) {
            const r = k * PLACE_STEP;
            const n = Math.max(8, Math.ceil((2 * Math.PI * r) / PLACE_STEP));
            for (let i = 0; i < n; i++) {
                const a = (i / n) * 2 * Math.PI;
                const p = at(x + r * Math.cos(a), z + r * Math.sin(a));
                if (p) return p;
            }
        }
        return null;
    }

    // A Play Engine-side position write since the last sync re-places the body.
    _adopt(s) {
        const p = s.entity.position, last = s.lastPx;
        if (!last || (Math.abs(p.x - last.x) <= SAME_PX && Math.abs(p.y - last.y) <= SAME_PX)) return;
        const m = toMetres(p);
        const pose = this._placement(m.x, m.z, s.body);
        if (!pose) {
            console.warn(`GeometrySpace: ${s.entity.id} moved to (${m.x}, ${m.z}) m, no standable point near; body kept`);
            this._sync(s);
            return;
        }
        this.stop(s.entity);
        s.goal = null;
        s.body.transform.position = pose;
        this._sync(s);
    }

    detach(id) {
        if (this._statics.delete(id)) {
            this._world.removeEntity(id);
            return;
        }
        if (!this._bodies.has(id)) return;
        this._bodies.delete(id);
        this._engine.intentSystem.clearIntent(id);
        this._world.removeEntity(id);
    }

    moveTo(entity, { x, y }, { arrivalRadius = 2 } = {}) {
        const s = this._bodies.get(entity.id);
        if (!s) return false;
        this._adopt(s);
        const { mover } = s;
        // Ruling R3: never below the proven 0.1 m. The mover keeps the canonical
        // 0.1 m for every leg (a wide radius on a detour waypoint "arrives" at
        // once and strands the route); the wide radius applies to the final
        // destination only, enforced in update().
        const arrivalM = Math.max(MIN_ARRIVAL_M, pxToM(arrivalRadius));
        mover.arrivalRadiusOverride = MIN_ARRIVAL_M;
        const g = toMetres({ x, y });
        mover._resolveClick(
            { origin: { x: g.x, y: this.room.space.height + 1, z: g.z }, direction: { x: 0, y: -1, z: 0 } },
            0, 0, { left: 0, top: 0, width: 0, height: 0 });
        const accepted = mover.lastResolvedDestination !== null;
        if (accepted) {
            s.awaiting = true;
            s.stopped = false;
            s.armed = true;
            s.goal = { ...mover.lastResolvedDestination };
            s.arrivalM = arrivalM;
            // A new command: it reports once (a newer one replaces it unreported).
            s.cmd = this._announces(s) ? { anchor: { ...s.body.transform.position }, still: 0 } : null;
        } else if (!s.awaiting && (s.stopped || !s.body.components.movement?.target)) {
            // Nothing live: the refusal leaves the body at rest.
            s.goal = null;
            s.armed = false;
        }
        // Otherwise the mover kept the live previous command: so does the space.
        if (!accepted && this._announces(s)) {
            // The refused command reports BLOCKED; the one it was meant to replace no longer reports.
            s.cmd = null;
            this._outcome(s, 'BLOCKED');
        }
        return accepted;
    }

    stop(entity) {
        const s = this._bodies.get(entity.id);
        if (!s) return;
        s.cmd = null;
        this._halt(s);
    }

    attemptActive(entity) {
        const s = this._bodies.get(entity?.id);
        return !!s && (s.cmd !== null || this._outcomes.some((o) => o.entity === s.entity));
    }

    _announces(s) { return s.entity.components.movement?.announcesOutcome === true; }
    _outcome(s, fact) { this._outcomes.push({ entity: s.entity, entityId: s.entity.id, fact }); }

    _halt(s) {
        s.mover._route = null;
        s.armed = false;
        s.awaiting = false;
        s.stopped = true;
        this._engine.intentSystem.setIntent(s.entity.id, { type: 'cancel' });
    }

    isMoving(entity) {
        const s = this._bodies.get(entity.id);
        if (!s || s.stopped) return false;
        if (s.awaiting || s.body.components.movement?.target) return true;
        const route = s.mover._route;
        if (!route || route.legs.length === 0) return false;
        const p = s.body.transform.position, head = route.legs[0];
        const toHead = Math.hypot(p.x - head.x, p.z - head.z);
        // _advanceRoute promotes the next leg on the mover's next update.
        if (route.legs.length >= 2 && toHead <= ROUTE_ADVANCE_RADIUS) return true;
        // _replanOnStall re-plans on the mover's next update.
        const arrivalR = s.mover.arrivalRadiusOverride ?? MIN_ARRIVAL_M;
        return !!(route.replan && route.live && route.replan.left > 0
            && toHead > Math.max(arrivalR, ROUTE_ADVANCE_RADIUS));
    }

    update(dt) {
        this._syncStatics();
        for (const s of this._bodies.values()) this._adopt(s);
        for (const s of this._bodies.values()) s.mover.update();
        this._engine.update(dt);
        for (const s of this._bodies.values()) {
            // The internal engine has now taken up every pending command or cancel.
            s.awaiting = false;
            s.stopped = false;
            this._sync(s);
            if (s.armed && s.goal && s.arrivalM > MIN_ARRIVAL_M) {
                const p = s.body.transform.position;
                if (Math.hypot(p.x - s.goal.x, p.z - s.goal.z) <= s.arrivalM) this._halt(s);
            }
            if (s.cmd) this._judge(s, dt);
        }
    }

    // One announcing command's terminal fact, once: ARRIVED, or BLOCKED by stall.
    _judge(s, dt) {
        if (this.reached(s.entity)) {
            s.cmd = null;
            this._outcome(s, 'ARRIVED');
            return;
        }
        const p = s.body.transform.position, a = s.cmd.anchor;
        if (Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z) >= PROGRESS_M) {
            s.cmd.anchor = { ...p };
            s.cmd.still = 0;
            return;
        }
        s.cmd.still += dt;
        if (s.cmd.still >= STALL_S - 1e-9) {
            s.cmd = null;
            this._halt(s);
            this._outcome(s, 'BLOCKED');
        }
    }

    reached(entity) {
        const s = this._bodies.get(entity?.id);
        if (!s?.goal) return false;
        const p = s.body.transform.position;
        return Math.hypot(p.x - s.goal.x, p.z - s.goal.z) <= s.arrivalM + 1e-9;
    }

    reset() {
        for (const s of this._bodies.values()) this.stop(s.entity);
        this._outcomes = [];
    }

    takeOutcomes() {
        const out = this._outcomes;
        this._outcomes = [];
        return out;
    }

    // A default body could stand there: inside the footprint, on support (the
    // highest top under the point, so ramps count), pose free, and on a surface
    // reachable from the floor (unclimbable tops do not count). Bodies never
    // block each other (v1, as in the 3D engine), so ignoreEntityId is unused.
    isWalkable(x, y, _ignoreEntityId = null) {
        this._syncStatics();
        const m = toMetres({ x, y });
        return standable(this._world, this._probe, m.x, m.z);
    }

    // The footprint's bounding box, px (z of the room is ground y).
    bounds() {
        const fp = this.room.space.footprint;
        const xs = fp.map((p) => p[0]), zs = fp.map((p) => p[1]);
        const lo = toPx({ x: Math.min(...xs), y: 0, z: Math.min(...zs) }), hi = toPx({ x: Math.max(...xs), y: 0, z: Math.max(...zs) });
        return { minX: lo.x, minY: lo.y, maxX: hi.x, maxY: hi.y };
    }

    heightOf(entity) {
        const s = this._bodies.get(entity?.id);
        if (!s) return 0;
        return toPx(this._feet(s.body)).z;
    }

    _feet(body) {
        const p = body.transform.position;
        return { x: p.x, y: p.y - GeometryWorld.entityHalfHeight(body), z: p.z };
    }

    _sync(s) {
        s.entity.position = { ...s.entity.position, ...toPx(this._feet(s.body)) };
        s.lastPx = { x: s.entity.position.x, y: s.entity.position.y };
    }
}
