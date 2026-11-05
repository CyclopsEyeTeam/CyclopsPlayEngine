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
//
// Only when ownsMovement is true (MovementSystem.space is then set, and every
// MovementSystem call delegates here):
//   attach(entity)                   World.spawnEntity calls this (optional member).
//   detach(entityId)                 World.removeEntity calls this (optional member).
//   moveTo(entity, {x, y}, {arrivalRadius}) -> boolean   accepted?
//   stop(entity)
//   isMoving(entity) -> boolean
//   update(dt)
//   takeOutcomes() -> []             ARRIVED/BLOCKED facts, as MovementSystem.takeOutcomes.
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
}
