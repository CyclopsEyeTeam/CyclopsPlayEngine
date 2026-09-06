// SpatialCommitSystem — the smallest bridge earned by cumulative, interrupted
// DrawPlayer travel.
//
// Motion/Presentation still owns the live clip and its time. World still owns
// current entity position. This object performs one explicit semantic action:
// sample the relative translation currently expressed by one Presentation
// slot, add that translation to the disposable runtime World's ordinary
// entity positions, and ask Presentation to rebase/pause the same slot so the
// pixels do not move twice. It has no update loop, destinations, velocities,
// route knowledge, path search, facing, collision, controller or authored
// state. PLAY/STOP discards the runtime World and this bounded history.

const HISTORY_LIMIT = 24;
const EPSILON = 0.0001;

export class SpatialCommitSystem {
    constructor({ world, presentationSystem, observationSystem = null }) {
        this.world = world;
        this.presentationSystem = presentationSystem;
        this.observationSystem = observationSystem;
        this._authoredPositions = new Map([...world.allEntities()].map((entity) => [
            entity.id, { x: entity.position.x, y: entity.position.y },
        ]));
        this._recent = [];
        this._nextId = 1;
    }

    /**
     * Commit only the translation expressed by `slot` for ordinary targets.
     * Presentation atomically rebases that slot before World is changed, so
     * the presented position immediately before/after the commit is identical.
     */
    commitPresentedTranslation(entityIds, {
        slot = 'ambient',
        nowMs = performance.now(),
        pause = true,
        cause = 'spatial-commit',
    } = {}) {
        const uniqueIds = [...new Set((entityIds ?? []).filter((id) => typeof id === 'string' && id))];
        const committed = [];

        for (const entityId of uniqueIds) {
            const entity = this.world.getEntity(entityId);
            if (!entity) continue;
            const sample = this.presentationSystem.rebaseMotionTranslation(entityId, slot, { nowMs, pause });
            if (!sample) continue;
            const dx = Number.isFinite(sample.offsetX) ? sample.offsetX : 0;
            const dy = Number.isFinite(sample.offsetY) ? sample.offsetY : 0;
            if (Math.abs(dx) <= EPSILON && Math.abs(dy) <= EPSILON) continue;
            const from = { x: entity.position.x, y: entity.position.y };
            entity.position.x += dx;
            entity.position.y += dy;
            committed.push({
                entityId,
                from,
                to: { x: entity.position.x, y: entity.position.y },
                delta: { x: dx, y: dy },
                clipId: sample.clipId,
                timeMs: sample.timeMs,
            });
        }

        if (committed.length === 0) return null;
        this._translateMatchingCompoundAnchors(committed);
        const record = {
            id: `spatial-commit-${this._nextId++}`,
            type: 'spatial.committed',
            at: nowMs,
            cause,
            slot,
            paused: pause,
            entities: committed,
        };
        this._recent.push(record);
        if (this._recent.length > HISTORY_LIMIT) this._recent.shift();
        this.observationSystem?.emit({
            category: 'spatial',
            type: record.type,
            commitId: record.id,
            cause,
            slot,
            entityIds: committed.map((entry) => entry.entityId),
        });
        return record;
    }

    _translateMatchingCompoundAnchors(committed) {
        const byId = new Map(committed.map((entry) => [entry.entityId, entry.delta]));
        for (const compound of this.world.compounds ?? []) {
            if (!compound.childIds?.length || !compound.childIds.every((id) => byId.has(id))) continue;
            const first = byId.get(compound.childIds[0]);
            const sameDelta = compound.childIds.every((id) => {
                const delta = byId.get(id);
                return Math.abs(delta.x - first.x) <= EPSILON && Math.abs(delta.y - first.y) <= EPSILON;
            });
            if (!sameDelta) continue;
            compound.anchor.x += first.x;
            compound.anchor.y += first.y;
        }
    }

    /** Explicitly separates authored, current-World and presented position. */
    inspect(entityId, { slot = 'ambient', nowMs = performance.now() } = {}) {
        const entity = this.world.getEntity(entityId);
        if (!entity) return null;
        const sample = this.presentationSystem.getMotionTranslation(entityId, slot, nowMs) ?? { offsetX: 0, offsetY: 0 };
        const worldPosition = { x: entity.position.x, y: entity.position.y };
        return {
            entityId,
            authoredPosition: { ...(this._authoredPositions.get(entityId) ?? worldPosition) },
            worldPosition,
            presentationOffset: { x: sample.offsetX ?? 0, y: sample.offsetY ?? 0 },
            presentedPosition: {
                x: worldPosition.x + (sample.offsetX ?? 0),
                y: worldPosition.y + (sample.offsetY ?? 0),
            },
            slot,
            paused: sample.paused === true,
            clipId: sample.clipId ?? null,
        };
    }

    getRecent(limit = HISTORY_LIMIT) {
        return this._recent.slice(-Math.max(0, limit));
    }

    reset() {
        this._recent.length = 0;
        this._nextId = 1;
    }
}
