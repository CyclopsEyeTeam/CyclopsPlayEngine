// SpatialCommitSystem — the smallest bridge earned by cumulative, interrupted
// DrawPlayer travel.
//
// Motion/Presentation still owns the live clip and its time. World still owns
// current entity position. This object performs one explicit semantic action:
// sample the relative translation currently expressed by one Presentation
// slot, add that translation to the disposable runtime World's ordinary
// entity positions, and ask Presentation to rebase/pause the same slot so the
// pixels do not move twice. A true inclined-ramp creation later earned the
// same explicit commit for one planar orientation delta. It has no independent
// clock, destinations, velocities, route knowledge, path search, facing, collision, controller or authored
// state. Workshop Hoist creation later earned one adjacent, deliberately
// smaller-than-parenting capability: an ordinary entity can temporarily
// inherit another ordinary entity's TRANSLATION. The explicit relationship
// lives here, may be established/released/transferred, and is discarded by
// PLAY/STOP. Scale, hierarchy, sockets and ownership are absent.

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
        this._authoredOrientations = new Map([...world.allEntities()].map((entity) => [
            entity.id, Number.isFinite(entity.orientation) ? entity.orientation : 0,
        ]));
        this._recent = [];
        this._nextId = 1;
        this._translationFollows = new Map();
    }

    /**
     * Establish one explicit, transient translation relationship. Existing
     * carrier Motion is sampled as a baseline so pickup never teleports the
     * follower. A follower must be released before another carrier accepts
     * it; transfer is therefore visible and deterministic, never implicit.
     */
    establishTranslationFollow(followerIds, {
        carrierId,
        slot = 'ambient',
        nowMs = performance.now(),
        cause = 'spatial-follow-established',
    } = {}) {
        const carrier = this.world.getEntity(carrierId);
        if (!carrier) return null;
        const uniqueIds = [...new Set((followerIds ?? []).filter((id) => typeof id === 'string' && id && id !== carrierId))];
        const baseline = this.presentationSystem.getMotionTranslation(carrierId, slot, nowMs) ?? { offsetX: 0, offsetY: 0 };
        const established = [];
        for (const followerId of uniqueIds) {
            if (!this.world.getEntity(followerId) || this._translationFollows.has(followerId)) continue;
            const relation = {
                id: `translation-follow-${this._nextId++}`,
                followerId,
                carrierId,
                slot,
                establishedAt: nowMs,
                baseline: { x: baseline.offsetX ?? 0, y: baseline.offsetY ?? 0 },
                cause,
            };
            this._translationFollows.set(followerId, relation);
            this._applyRelationship(relation, nowMs);
            established.push(this._inspectRelationship(relation, nowMs));
        }
        if (established.length === 0) return null;
        const record = this._record({
            id: `spatial-relationship-${this._nextId++}`,
            type: 'spatial.translationFollowEstablished',
            at: nowMs,
            cause,
            carrierId,
            slot,
            relationships: established,
        });
        this._observe(record);
        return record;
    }

    /**
     * Release followers from their current carrier. Their visible inherited
     * delta becomes ordinary runtime World truth first, so pixels remain
     * continuous and the old carrier is immediately independent.
     */
    releaseTranslationFollow(followerIds, {
        nowMs = performance.now(),
        cause = 'spatial-follow-released',
        commit = true,
    } = {}) {
        const uniqueIds = [...new Set((followerIds ?? []).filter((id) => typeof id === 'string' && id))];
        const released = [];
        const committed = [];
        for (const followerId of uniqueIds) {
            const relation = this._translationFollows.get(followerId);
            if (!relation) continue;
            const inherited = this._relationshipTranslation(relation, nowMs);
            const entity = this.world.getEntity(followerId);
            if (commit && entity && (Math.abs(inherited.x) > EPSILON || Math.abs(inherited.y) > EPSILON)) {
                const from = { x: entity.position.x, y: entity.position.y };
                entity.position.x += inherited.x;
                entity.position.y += inherited.y;
                committed.push({
                    entityId: followerId,
                    from,
                    to: { x: entity.position.x, y: entity.position.y },
                    delta: { ...inherited },
                    relationshipId: relation.id,
                    carrierId: relation.carrierId,
                });
            }
            this.presentationSystem.clearSpatialTranslation(followerId, relation.id);
            this._translationFollows.delete(followerId);
            released.push({
                ...this._inspectRelationship(relation, nowMs),
                committed: commit,
                delta: { ...inherited },
            });
        }
        if (released.length === 0) return null;
        if (committed.length) this._translateMatchingCompoundAnchors(committed);
        const record = this._record({
            id: `spatial-relationship-${this._nextId++}`,
            type: 'spatial.translationFollowReleased',
            at: nowMs,
            cause,
            relationships: released,
            entities: committed,
        });
        this._observe(record);
        return record;
    }

    /** Update only resolved Presentation contributions; never authored truth. */
    update(nowMs = performance.now()) {
        for (const relation of this._translationFollows.values()) this._applyRelationship(relation, nowMs);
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
        includeOrientation = false,
    } = {}) {
        const uniqueIds = [...new Set((entityIds ?? []).filter((id) => typeof id === 'string' && id))];
        const committed = [];
        const targetSet = new Set(uniqueIds);
        // Capture inherited deltas before rebasing any carrier Motion.
        const carried = [...this._translationFollows.values()]
            .filter((relation) => targetSet.has(relation.carrierId) && !targetSet.has(relation.followerId))
            .map((relation) => ({ relation, delta: this._relationshipTranslation(relation, nowMs) }));

        for (const entityId of uniqueIds) {
            const entity = this.world.getEntity(entityId);
            if (!entity) continue;
            const sample = this.presentationSystem.rebaseMotionTranslation(entityId, slot, { nowMs, pause });
            if (!sample) continue;
            const orientationSample = includeOrientation
                ? this.presentationSystem.rebaseMotionOrientation(entityId, slot, { nowMs, pause })
                : null;
            const dx = Number.isFinite(sample.offsetX) ? sample.offsetX : 0;
            const dy = Number.isFinite(sample.offsetY) ? sample.offsetY : 0;
            const dOrientation = Number.isFinite(orientationSample?.rotation) ? orientationSample.rotation : 0;
            if (Math.abs(dx) <= EPSILON && Math.abs(dy) <= EPSILON && Math.abs(dOrientation) <= EPSILON) continue;
            const from = { x: entity.position.x, y: entity.position.y };
            const fromOrientation = Number.isFinite(entity.orientation) ? entity.orientation : 0;
            entity.position.x += dx;
            entity.position.y += dy;
            if (includeOrientation) {
                const committedOrientation = fromOrientation + dOrientation;
                entity.orientation = Math.abs(committedOrientation) <= EPSILON ? 0 : committedOrientation;
            }
            const detail = {
                entityId,
                from,
                to: { x: entity.position.x, y: entity.position.y },
                delta: { x: dx, y: dy },
                clipId: sample.clipId,
                timeMs: sample.timeMs,
            };
            if (includeOrientation) {
                detail.fromOrientation = fromOrientation;
                detail.toOrientation = entity.orientation;
                detail.orientationDelta = dOrientation;
            }
            committed.push(detail);
        }

        // A carrier commit advances the SAME follower World truth by the
        // inherited visible delta. Then its baseline becomes the carrier's
        // newly rebased zero, preventing double displacement on the next
        // frame while preserving the relationship for resume.
        for (const { relation, delta } of carried) {
            const entity = this.world.getEntity(relation.followerId);
            if (!entity || (Math.abs(delta.x) <= EPSILON && Math.abs(delta.y) <= EPSILON)) {
                relation.baseline = { x: 0, y: 0 };
                this.presentationSystem.setSpatialTranslation(relation.followerId, relation.id, { x: 0, y: 0 });
                continue;
            }
            const from = { x: entity.position.x, y: entity.position.y };
            entity.position.x += delta.x;
            entity.position.y += delta.y;
            relation.baseline = { x: 0, y: 0 };
            this.presentationSystem.setSpatialTranslation(relation.followerId, relation.id, { x: 0, y: 0 });
            committed.push({
                entityId: relation.followerId,
                from,
                to: { x: entity.position.x, y: entity.position.y },
                delta: { ...delta },
                relationshipId: relation.id,
                carrierId: relation.carrierId,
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
        this._record(record);
        this._observe(record);
        return record;
    }

    /**
     * Opt-in physical commit for a Motion slot that changes both position
     * and authoritative 2D orientation. Translation-only callers retain
     * their exact established behavior.
     */
    commitPresentedSpatial(entityIds, options = {}) {
        return this.commitPresentedTranslation(entityIds, { ...options, includeOrientation: true });
    }

    _relationshipTranslation(relation, nowMs) {
        const sample = this.presentationSystem.getMotionTranslation(relation.carrierId, relation.slot, nowMs)
            ?? { offsetX: 0, offsetY: 0 };
        return {
            x: (sample.offsetX ?? 0) - relation.baseline.x,
            y: (sample.offsetY ?? 0) - relation.baseline.y,
        };
    }

    _applyRelationship(relation, nowMs) {
        const translation = this._relationshipTranslation(relation, nowMs);
        this.presentationSystem.setSpatialTranslation(relation.followerId, relation.id, translation);
        return translation;
    }

    _inspectRelationship(relation, nowMs) {
        return {
            id: relation.id,
            followerId: relation.followerId,
            carrierId: relation.carrierId,
            slot: relation.slot,
            establishedAt: relation.establishedAt,
            translation: this._relationshipTranslation(relation, nowMs),
        };
    }

    _record(record) {
        this._recent.push(record);
        if (this._recent.length > HISTORY_LIMIT) this._recent.shift();
        return record;
    }

    _observe(record) {
        const committedEntityIds = record.entities?.map((entry) => entry.entityId) ?? [];
        const relationshipEntityIds = record.relationships?.map((entry) => entry.followerId) ?? [];
        this.observationSystem?.emit({
            category: 'spatial',
            type: record.type,
            commitId: record.id,
            cause: record.cause,
            slot: record.slot ?? null,
            carrierId: record.carrierId ?? record.relationships?.[0]?.carrierId ?? null,
            entityIds: committedEntityIds.length ? committedEntityIds : relationshipEntityIds,
        });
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
        const orientationSample = this.presentationSystem.getMotionOrientation(entityId, slot, nowMs) ?? { rotation: 0 };
        const inherited = this.presentationSystem.getSpatialTranslation(entityId) ?? { x: 0, y: 0 };
        const offset = {
            x: (sample.offsetX ?? 0) + inherited.x,
            y: (sample.offsetY ?? 0) + inherited.y,
        };
        const worldPosition = { x: entity.position.x, y: entity.position.y };
        return {
            entityId,
            authoredPosition: { ...(this._authoredPositions.get(entityId) ?? worldPosition) },
            authoredOrientation: this._authoredOrientations.get(entityId) ?? 0,
            worldPosition,
            worldOrientation: Number.isFinite(entity.orientation) ? entity.orientation : 0,
            presentationOffset: offset,
            motionTranslation: { x: sample.offsetX ?? 0, y: sample.offsetY ?? 0 },
            motionOrientation: orientationSample.rotation ?? 0,
            inheritedTranslation: { ...inherited },
            presentedPosition: {
                x: worldPosition.x + offset.x,
                y: worldPosition.y + offset.y,
            },
            presentedOrientation: (Number.isFinite(entity.orientation) ? entity.orientation : 0)
                + (orientationSample.rotation ?? 0),
            slot,
            paused: sample.paused === true,
            clipId: sample.clipId ?? null,
        };
    }

    getRecent(limit = HISTORY_LIMIT) {
        return this._recent.slice(-Math.max(0, limit));
    }

    inspectRelationship(followerId, { nowMs = performance.now() } = {}) {
        const relation = this._translationFollows.get(followerId);
        return relation ? this._inspectRelationship(relation, nowMs) : null;
    }

    getActiveTranslationFollows({ nowMs = performance.now() } = {}) {
        return [...this._translationFollows.values()].map((relation) => this._inspectRelationship(relation, nowMs));
    }

    reset() {
        for (const relation of this._translationFollows.values()) {
            this.presentationSystem.clearSpatialTranslation(relation.followerId, relation.id);
        }
        this._translationFollows.clear();
        this._recent.length = 0;
        this._nextId = 1;
    }
}
