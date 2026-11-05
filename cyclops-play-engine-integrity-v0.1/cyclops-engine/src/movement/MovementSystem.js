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
//
// A body may opt in (`movement.announcesOutcome`) to report the terminal
// truth of its movement attempt — ARRIVED or BLOCKED — for R3 world-moment
// resolution. Movement records only that fact; it decides no consequence.
// Bodies that do not opt in, the player included, are untouched by it.
//
// A direct semantic move may also request one commit occurrence. Movement
// owns that fact because only Movement knows whether position really changed
// and the target was genuinely reached. Raw input, Intent, blocked movement,
// interaction-approach movement, and zero-distance requests stay silent.

export class MovementSystem {
    constructor(eventBus = null) {
        this.eventBus = eventBus;
        this._pendingSemanticCommits = new Map();
        this._recentCommits = [];
        this._nextCommitId = 1;
        this._outcomes = [];
        // A world space that owns movement (geometry) takes over every call below;
        // null keeps the tile path exactly as it was.
        this.space = null;
        this._spacePending = new Map();
    }

    moveTo(entity, targetPosition, { arrivalRadius = 2, semanticCommit = null } = {}) {
        if (this.space) {
            const options = { arrivalRadius, semanticCommit };
            const accepted = this.space.moveTo(entity, targetPosition, options);
            if (accepted && semanticCommit?.event) {
                this._spacePending.set(entity.id, {
                    entity,
                    target: { x: targetPosition.x, y: targetPosition.y },
                    arrivalRadius,
                    semanticCommit,
                    startPosition: { ...entity.position },
                });
            } else {
                this._spacePending.delete(entity.id);
            }
            return accepted;
        }
        const movement = entity.components.movement;
        if (!movement) return false;
        movement.target = { x: targetPosition.x, y: targetPosition.y };
        movement.arrivalRadius = arrivalRadius;
        if (semanticCommit?.event) {
            this._pendingSemanticCommits.set(entity.id, {
                event: semanticCommit.event,
                movementId: semanticCommit.movementId ?? 'direct-move',
                startPosition: { ...entity.position },
            });
        } else {
            this._pendingSemanticCommits.delete(entity.id);
        }
        return true;
    }

    stop(entity) {
        if (this.space) {
            this._spacePending.delete(entity.id);
            return this.space.stop(entity);
        }
        const movement = entity.components.movement;
        if (!movement) return;
        movement.target = null;
        this._pendingSemanticCommits.delete(entity.id);
    }

    isMoving(entity) {
        if (this.space) return this.space.isMoving(entity);
        return !!entity.components.movement?.target;
    }

    update(dt, world) {
        if (this.space) {
            this.space.update(dt);
            this._resolveSpacePending();
            return;
        }
        for (const entity of world.entitiesWithComponent('movement')) {
            const movement = entity.components.movement;
            if (!movement.target) continue;

            const dx = movement.target.x - entity.position.x;
            const dy = movement.target.y - entity.position.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const arrivalRadius = movement.arrivalRadius ?? 2;

            if (dist <= arrivalRadius) {
                movement.target = null;
                this._publishSemanticCommit(entity);
                if (movement.announcesOutcome === true) this._recordOutcome(entity, 'ARRIVED');
                continue;
            }

            const step = movement.speed * dt;
            if (step >= dist) {
                if (world.isWalkable(movement.target.x, movement.target.y, entity.id)) {
                    entity.position.x = movement.target.x;
                    entity.position.y = movement.target.y;
                    movement.target = null;
                    this._publishSemanticCommit(entity);
                    if (movement.announcesOutcome === true) this._recordOutcome(entity, 'ARRIVED');
                } else {
                    movement.target = null;
                    this._pendingSemanticCommits.delete(entity.id);
                    if (movement.announcesOutcome === true) this._recordOutcome(entity, 'BLOCKED');
                }
                continue;
            }

            const nx = entity.position.x + (dx / dist) * step;
            const ny = entity.position.y + (dy / dist) * step;

            const before = movement.announcesOutcome === true ? { x: entity.position.x, y: entity.position.y } : null;
            if (world.isWalkable(nx, ny, entity.id)) {
                entity.position.x = nx;
                entity.position.y = ny;
            } else if (world.isWalkable(entity.position.x, ny, entity.id)) {
                entity.position.y = ny; // slide along Y
            } else if (world.isWalkable(nx, entity.position.y, entity.id)) {
                entity.position.x = nx; // slide along X
            } else {
                movement.target = null; // blocked with nowhere to slide; give up (no pathfinding)
                this._pendingSemanticCommits.delete(entity.id);
                if (before) this._recordOutcome(entity, 'BLOCKED');
            }
            // An opted-in attempt whose step made zero positional progress
            // cannot continue: it ends here, exactly once. Ordinary bodies keep
            // the existing stall.
            if (before && movement.target && entity.position.x === before.x && entity.position.y === before.y) {
                movement.target = null;
                this._recordOutcome(entity, 'BLOCKED');
            }
        }
    }

    /**
     * Delegated (space-owned) movement: a pending semantic commit fires once the
     * space no longer moves its entity AND the entity ended within arrivalRadius
     * of the target (ground px); otherwise it is dropped silently. Emission is the
     * same _publishSemanticCommit the tile path uses.
     */
    _resolveSpacePending() {
        for (const [id, pending] of [...this._spacePending]) {
            if (this.space.isMoving(pending.entity)) continue;
            this._spacePending.delete(id);
            const { entity, target, arrivalRadius, semanticCommit, startPosition } = pending;
            const dist = Math.hypot(entity.position.x - target.x, entity.position.y - target.y);
            // "Reached" is the space's call when it answers (geometry may end
            // beside the named point, or within its own arrival radius).
            const ok = this.space.reached?.(entity) ?? (dist <= arrivalRadius);
            if (!ok) continue;
            this._pendingSemanticCommits.set(id, {
                event: semanticCommit.event,
                movementId: semanticCommit.movementId ?? 'direct-move',
                startPosition,
            });
            this._publishSemanticCommit(entity);
        }
    }

    /** Movement truth only: which opted-in attempts ended, and how. */
    _recordOutcome(entity, fact) {
        this._outcomes.push({ entity, entityId: entity.id, fact });
    }

    /** Hand this step's outcome facts to the caller and clear them. */
    takeOutcomes() {
        if (this.space) return this.space.takeOutcomes();
        const outcomes = this._outcomes;
        this._outcomes = [];
        return outcomes;
    }

    _publishSemanticCommit(entity) {
        const pending = this._pendingSemanticCommits.get(entity.id);
        this._pendingSemanticCommits.delete(entity.id);
        if (!pending) return null;
        const distance = Math.hypot(
            entity.position.x - pending.startPosition.x,
            entity.position.y - pending.startPosition.y,
        );
        if (distance <= 0.0001) return null;
        const committedAt = performance.now();
        const event = {
            id: `movement-commit-${this._nextCommitId++}`,
            type: pending.movementId,
            movementId: pending.movementId,
            semanticEvent: pending.event,
            position: { ...entity.position },
            magnitude: 1,
            sourceId: entity.id,
            actorId: entity.id,
            committedAt,
        };
        this._recentCommits.push(event);
        if (this._recentCommits.length > 16) this._recentCommits.shift();
        this.eventBus?.emit(pending.event, event);
        return event;
    }

    getLastCommit() { return this._recentCommits.at(-1) ?? null; }
    getRecentCommits(limit = 16) { return this._recentCommits.slice(-Math.max(0, limit)); }
    getDebugState() {
        return {
            recentCommitCount: this._recentCommits.length,
            lastCommit: this.getLastCommit(),
        };
    }

    reset(world = null) {
        if (world) {
            for (const entity of world.entitiesWithComponent('movement')) entity.components.movement.target = null;
        }
        this._pendingSemanticCommits.clear();
        this._spacePending.clear();
        this.space?.reset?.();
        this._recentCommits = [];
        this._outcomes = [];
    }
}
