// MovementSystem — simple grid-aware movement toward a target point.
//
// This is deliberately NOT a pathfinding system. Entities move in a
// straight line toward their movement target, with minimal axis-sliding
// so they don't get stuck dead against a corner. That's enough for the
// v0.1 test world's open layout (per spec: "simple grid movement/
// pathfinding is acceptable... do not build a huge navigation system").
//
// `arrivalRadius` is what makes this system reusable for both "walk to
// this exact point" (small radius) and "walk to interaction range of that
// entity" (radius = the interaction's range) — the same mechanism, driven
// by whoever calls moveTo().

export class MovementSystem {
    moveTo(entity, targetPosition, { arrivalRadius = 2 } = {}) {
        const movement = entity.components.movement;
        if (!movement) return;
        movement.target = { x: targetPosition.x, y: targetPosition.y };
        movement.arrivalRadius = arrivalRadius;
    }

    stop(entity) {
        const movement = entity.components.movement;
        if (!movement) return;
        movement.target = null;
    }

    isMoving(entity) {
        return !!entity.components.movement?.target;
    }

    update(dt, world) {
        for (const entity of world.entitiesWithComponent('movement')) {
            const movement = entity.components.movement;
            if (!movement.target) continue;

            const dx = movement.target.x - entity.position.x;
            const dy = movement.target.y - entity.position.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const arrivalRadius = movement.arrivalRadius ?? 2;

            if (dist <= arrivalRadius) {
                movement.target = null;
                continue;
            }

            const step = movement.speed * dt;
            if (step >= dist) {
                if (world.isWalkable(movement.target.x, movement.target.y, entity.id)) {
                    entity.position.x = movement.target.x;
                    entity.position.y = movement.target.y;
                }
                movement.target = null;
                continue;
            }

            const nx = entity.position.x + (dx / dist) * step;
            const ny = entity.position.y + (dy / dist) * step;

            if (world.isWalkable(nx, ny, entity.id)) {
                entity.position.x = nx;
                entity.position.y = ny;
            } else if (world.isWalkable(entity.position.x, ny, entity.id)) {
                entity.position.y = ny; // slide along Y
            } else if (world.isWalkable(nx, entity.position.y, entity.id)) {
                entity.position.x = nx; // slide along X
            } else {
                movement.target = null; // blocked with nowhere to slide; give up (no pathfinding)
            }
        }
    }
}
