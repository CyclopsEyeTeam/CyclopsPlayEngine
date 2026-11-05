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
// space stops the body once it is within the wider radius of the destination.
//
// reached(entity): the body's last command ended at its final resolved
// destination (the mover's lastResolvedDestination) within that radius.
// MovementSystem asks it before emitting a delegated semantic commit.
//
// Sync is one way: after each step every entity's position is written from
// its body (feet point, through spaceScale). Nothing writes bodies directly
// except attach, which places and snaps the feet to support.
//
// isMoving is true while the body has a movement target, while an accepted
// command waits for the internal engine to take it up, or while the mover's
// route will act on its next update (promote a reached waypoint, or re-plan a
// stall). A stop is honoured at once.
//
// takeOutcomes() is always []: ARRIVED / BLOCKED facts for geometry bodies
// (movement.announcesOutcome) are a later step, not part of this space yet.

import { toMetres, toPx, pxToM } from './spaceScale.js';
import { Engine as GeometryEngine } from './geometry/engine.js';
import { World as GeometryWorld } from './geometry/world.js';
import { ContentRegistry } from './geometry/content.js';
import { buildWorldFromMapData } from './geometry/serializer.js';
import { registerGameContent, createPlayer, makeSurfaceRegistry } from './geometry/content/content.js';
import { registerGameInteractions } from './geometry/content/interactions.js';
import { createUnitMover, standable } from './geometry/units.js';

// The mover's own constants (input.js): waypoint promotion radius and the
// canonical click arrival radius, both metres.
const ROUTE_ADVANCE_RADIUS = 0.1;
const MIN_ARRIVAL_M = 0.1;

export class GeometrySpace {
    constructor(room, world) {
        this.kind = 'geometry';
        this.ownsMovement = true;
        this.world = world;
        this.room = room;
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
    }

    get internalWorld() { return this._world; }
    get internalEngine() { return this._engine; }
    mover(id) { return this._bodies.get(id)?.mover; }
    bodies() { return [...this._bodies.values()].map((s) => s.body); }

    attach(entity) {
        if (!entity?.components?.movement) return;
        if (this._bodies.has(entity.id)) this.detach(entity.id);
        const m = toMetres(entity.position);
        const body = createPlayer({ position: { x: m.x, y: 0, z: m.z }, yaw: 0, scale: 1 });
        body.id = entity.id;
        const halfH = GeometryWorld.entityHalfHeight(body);
        const support = this._world.resolveSupport(m.x, m.z, m.y);
        body.transform.position = { x: m.x, y: (support ? support.topY : m.y) + halfH, z: m.z };
        this._world.spawnEntity(body);
        const mover = createUnitMover({ world: this._world, engine: this._engine, unitId: entity.id });
        this._bodies.set(entity.id, { entity, body, mover, awaiting: false, stopped: false, goal: null, armed: false, arrivalM: MIN_ARRIVAL_M });
        this._sync(this._bodies.get(entity.id));
    }

    detach(id) {
        if (!this._bodies.has(id)) return;
        this._bodies.delete(id);
        this._engine.intentSystem.clearIntent(id);
        this._world.removeEntity(id);
    }

    moveTo(entity, { x, y }, { arrivalRadius = 2 } = {}) {
        const s = this._bodies.get(entity.id);
        if (!s) return false;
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
        } else {
            s.goal = null;
        }
        return accepted;
    }

    stop(entity) {
        const s = this._bodies.get(entity.id);
        if (!s) return;
        s.mover._route = null;
        s.armed = false;
        s.awaiting = false;
        s.stopped = true;
        this._engine.intentSystem.setIntent(entity.id, { type: 'cancel' });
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
        for (const s of this._bodies.values()) s.mover.update();
        this._engine.update(dt);
        for (const s of this._bodies.values()) {
            // The internal engine has now taken up every pending command or cancel.
            s.awaiting = false;
            s.stopped = false;
            this._sync(s);
            if (s.armed && s.arrivalM > MIN_ARRIVAL_M) {
                const p = s.body.transform.position;
                if (Math.hypot(p.x - s.goal.x, p.z - s.goal.z) <= s.arrivalM) this.stop(s.entity);
            }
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
    }

    takeOutcomes() {
        return [];
    }

    // A default body could stand there: inside the footprint, on support (the
    // highest top under the point, so ramps count), pose free, and on a surface
    // reachable from the floor (unclimbable tops do not count).
    isWalkable(x, y, _ignoreEntityId = null) {
        const m = toMetres({ x, y });
        return standable(this._world, this._probe, m.x, m.z);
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
    }
}
