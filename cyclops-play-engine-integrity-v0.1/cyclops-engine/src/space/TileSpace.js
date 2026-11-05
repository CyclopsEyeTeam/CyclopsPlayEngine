// TileSpace — the tile implementation of the world's spatial seam.
//
// THE SPACE CONTRACT (GeometrySpace implements the same one). `world.space`
// answers where an entity may stand and, for spaces that own it, how it moves.
// All positions are Play Engine ground px; heights are px too (see spaceScale.js).
//
//   kind: 'tiles' | 'geometry'
//   ownsMovement: boolean            false for tiles: MovementSystem keeps its own tile path.
//   isWalkable(x, y, ignoreEntityId = null) -> boolean
//                                    For tiles this is exactly world.isWalkable.
//   heightOf(entity) -> number       Feet height in px. Always 0 for tiles.
//   bounds() -> { minX, minY, maxX, maxY }   Optional. The space's ground extent in px
//                                    (tiles: the tile grid; geometry: the footprint's
//                                    bounding box). Smallest y is "north". Callers that
//                                    need it (edge spawns) must cope with it being absent.
//
// Only when ownsMovement is true (MovementSystem.space is then set, and every
// MovementSystem call delegates here):
// The space then owns position for entities it attached: each update(dt) writes
// their position from the space. Play Engine code should not write those
// positions; a write between steps is treated as a placement request (the
// space re-places the body there by its own legal-placement rule and stops it).
//   attach(entity)                   World.spawnEntity calls this (optional member).
//   detach(entityId)                 World.removeEntity calls this (optional member).
//   moveTo(entity, {x, y}, {arrivalRadius}) -> boolean   accepted?
//   stop(entity)
//   isMoving(entity) -> boolean
//   update(dt)
//   takeOutcomes() -> []             Elements are { entity, entityId, fact: 'ARRIVED'|'BLOCKED' },
//                                    only for bodies with movement.announcesOutcome === true.
//   attemptActive(entity) -> boolean Optional. An announcing body's command is live, or its
//                                    outcome is queued and not yet taken (WorldMomentResolver
//                                    arms ARRIVED/BLOCKED moments only while one is).
//   reset()                          Optional. MovementSystem.reset() calls it when present.
//   reached(entity) -> boolean       Optional. Did the entity's last accepted move end where the
//                                    space resolved it, within the radius the space applied?
//                                    When present it replaces the ground-distance test below.
//
// Semantic commits stay MovementSystem's. moveTo receives ALL options
// ({ arrivalRadius, semanticCommit }) and may ignore semanticCommit. When one is
// given and the space accepts the move, MovementSystem remembers it per entity
// (a new moveTo replaces it; stop clears it). After each space.update(dt), for every
// remembered entity with !space.isMoving(entity): if space.reached(entity) (when the
// space has it; otherwise its ground distance (position.x/y) to the target is
// <= arrivalRadius) MovementSystem emits the commit
// through the same code the tile path uses; otherwise it drops it silently.
//
// TileSpace owns nothing but the walkability question; it has no attach/detach/
// moveTo/etc., so the existing tile movement runs untouched.

export class TileSpace {
    constructor(world) {
        this.world = world;
        this.kind = 'tiles';
        this.ownsMovement = false;
    }

    isWalkable(x, y, ignoreEntityId = null) {
        return this.world.isWalkable(x, y, ignoreEntityId);
    }

    heightOf(_entity) {
        return 0;
    }

    bounds() {
        const tile = this.world.tileSize ?? 32;   // World's TILE_SIZE
        return { minX: 0, minY: 0, maxX: this.world.widthTiles * tile, maxY: this.world.heightTiles * tile };
    }
}
