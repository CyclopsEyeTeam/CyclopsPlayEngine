// Move Network runtime ownership: relationship and availability only.
//
// Scene still conducts the named semantic event. Motion still owns every
// clip and playhead. This system only observes one authored Motion slot,
// resolves the current qualitative link, and records a bounded provenance
// trail for authoring/play inspection.

import { clipDuration } from '../motion/MotionClip.js';
import {
    normalizeMoveNetworkDefinition,
    compatibilityForPhase,
} from './MoveNetworkDefinition.js?v=true-inclined-service-ramp-v1-1';

const HISTORY_LIMIT = 24;
const TAU = Math.PI * 2;
const angularDistance = (a, b) => Math.abs((((a - b + Math.PI) % TAU) + TAU) % TAU - Math.PI);

export class MoveNetworkSystem {
    constructor({ world, sceneSystem, presentationSystem, observationSystem, definition = null }) {
        this.world = world;
        this.sceneSystem = sceneSystem;
        this.presentationSystem = presentationSystem;
        this.observationSystem = observationSystem;
        this.definition = normalizeMoveNetworkDefinition(definition ?? world?.moveNetworkDefinition);
        this.currentMoveId = null;
        this.currentPhase = 'complete';
        this.routeState = null;
        this.history = [];
    }

    start() {
        const initialMoveId = this.definition?.initialMoveId;
        if (!initialMoveId) return { accepted: false, reason: 'no-initial-move' };
        return this.requestMove(initialMoveId, { allowInitial: true, cause: 'move-network-start' });
    }

    getMove(moveId) {
        return this.definition?.moves.find((move) => move.id === moveId) ?? null;
    }

    getLink(fromMoveId, toMoveId) {
        return this.definition?.links.find((link) => link.from === fromMoveId && link.to === toMoveId) ?? null;
    }

    _spatialAvailability(link) {
        for (const requirement of link?.requiresEntityPositions ?? []) {
            const entity = this.world?.getEntity(requirement.entityId);
            if (!entity) {
                return { ok: false, reason: `required-entity-missing:${requirement.entityId}` };
            }
            const dx = entity.position.x - requirement.position.x;
            const dy = entity.position.y - requirement.position.y;
            if (Math.hypot(dx, dy) > requirement.tolerance) {
                return { ok: false, reason: `required-entity-not-at-position:${requirement.entityId}` };
            }
        }
        for (const requirement of link?.requiresEntityOrientations ?? []) {
            const entity = this.world?.getEntity(requirement.entityId);
            if (!entity) {
                return { ok: false, reason: `required-entity-missing:${requirement.entityId}` };
            }
            const orientation = Number.isFinite(entity.orientation) ? entity.orientation : 0;
            if (angularDistance(orientation, requirement.orientation) > requirement.tolerance) {
                return { ok: false, reason: `required-entity-not-at-orientation:${requirement.entityId}` };
            }
        }
        return { ok: true, reason: null };
    }

    _activeMotionFor(move) {
        if (!move || !this.presentationSystem) return null;
        const motion = this.presentationSystem.getActiveMotion(
            move.phaseSource.entityId,
            move.phaseSource.slot ?? 'transient',
        );
        // A paused carrier is retained specifically so an explicit later
        // request can resume the same Motion playhead. It is not currently
        // performing a Move, so availability must not observe it back over
        // the STOP/ATTENTION performance that paused it.
        return motion?.paused ? null : motion;
    }

    _phaseFor(move) {
        if (!move) return 'complete';
        const active = this._activeMotionFor(move);
        if (!active || active.clip?.id !== move.phaseSource.motionClipId) return 'complete';
        const duration = clipDuration(active.clip);
        if (!(duration > 0)) return active.clip.loop ? 'active' : 'complete';
        if (!active.clip.loop && active.timeMs >= duration) return 'complete';
        const elapsed = active.clip.loop
            ? ((active.timeMs % duration) + duration) % duration
            : Math.max(0, active.timeMs);
        const fraction = elapsed / duration;
        if (fraction <= move.phaseWindow.entryEnd) return 'entering';
        if (fraction >= move.phaseWindow.exitStart) return 'exiting';
        return 'active';
    }

    _findObservedMove() {
        // A start Move and its explicit resume Move may intentionally observe
        // the same Motion clip/slot. Once one has been accepted, keep that
        // authored semantic identity while its own source is live instead of
        // relabelling it as whichever equivalent definition happens to occur
        // first in the array. Only fall back to discovery when the accepted
        // Move's source is no longer the performance actually being observed.
        const current = this.getMove(this.currentMoveId);
        const currentActive = this._activeMotionFor(current);
        if (currentActive?.clip?.id === current?.phaseSource.motionClipId) return current;
        for (const move of this.definition?.moves ?? []) {
            const active = this._activeMotionFor(move);
            if (active?.clip?.id !== move.phaseSource.motionClipId) continue;
            // Scene may start a Move performance outside this network, so
            // genuinely live Motion remains observable. A completed held
            // sample is different: it is historical expression, not a new
            // semantic Move. Letting an unrelated old hold win here can
            // overwrite a just-accepted confirmation Move whose Spatial
            // Commit deliberately paused its own source. Keep the accepted
            // identity unless another performance is actually in progress.
            if (this._phaseFor(move) !== 'complete') return move;
        }
        return null;
    }

    update() {
        if (!this.definition) return;
        const observed = this._findObservedMove();
        if (observed && observed.id !== this.currentMoveId) {
            const fromMoveId = this.currentMoveId;
            this.currentMoveId = observed.id;
            this._record('move.observed', { fromMoveId, moveId: observed.id, reason: 'scene-motion-observation' });
        }
        const nextPhase = this._phaseFor(this.getMove(this.currentMoveId));
        if (nextPhase !== this.currentPhase) {
            const previousPhase = this.currentPhase;
            this.currentPhase = nextPhase;
            this._record('move.phase', { moveId: this.currentMoveId, from: previousPhase, to: nextPhase });
        }
    }

    getOutgoingMoves() {
        this.update();
        if (!this.currentMoveId) return [];
        return (this.definition?.links ?? [])
            .filter((link) => link.from === this.currentMoveId)
            .map((link) => {
                const move = this.getMove(link.to);
                const quality = compatibilityForPhase(link, this.currentPhase);
                const spatial = this._spatialAvailability(link);
                return {
                    move,
                    link,
                    quality,
                    phase: this.currentPhase,
                    available: !!move && quality !== 'invalid' && spatial.ok,
                    reason: quality === 'invalid'
                        ? `invalid-during-${this.currentPhase}`
                        : spatial.reason,
                };
            });
    }

    requestMove(moveId, { allowInitial = false, cause = 'manual-preview' } = {}) {
        this.update();
        const move = this.getMove(moveId);
        if (!move) return this._reject(moveId, 'unknown-move', cause);

        let link = null;
        let quality = 'clean';
        const fromMoveId = this.currentMoveId;
        const fromPhase = this.currentPhase;
        if (fromMoveId) {
            link = this.getLink(fromMoveId, moveId);
            if (!link) return this._reject(moveId, 'not-linked', cause, { fromMoveId, fromPhase });
            quality = compatibilityForPhase(link, fromPhase);
            if (quality === 'invalid') {
                return this._reject(moveId, `invalid-during-${fromPhase}`, cause, { fromMoveId, fromPhase, quality });
            }
            const spatial = this._spatialAvailability(link);
            if (!spatial.ok) {
                return this._reject(moveId, spatial.reason, cause, { fromMoveId, fromPhase, quality });
            }
        } else if (!allowInitial || moveId !== this.definition.initialMoveId) {
            return this._reject(moveId, 'not-initial-move', cause, { fromMoveId, fromPhase });
        }

        this._record('move.requested', { fromMoveId, fromPhase, moveId, quality, cause });
        const result = this.sceneSystem?.triggerEvent(move.performance.sceneEvent, {
            moveId,
            fromMoveId,
            compatibility: quality,
            movementPhase: fromPhase,
            cause,
        }) ?? { fired: false, reason: 'no-scene-system' };
        if (!result.fired) {
            return this._reject(moveId, `scene-${result.reason ?? 'not-fired'}`, cause, { fromMoveId, fromPhase, quality });
        }

        this.currentMoveId = moveId;
        this.currentPhase = this._phaseFor(move);
        this._record('move.accepted', {
            fromMoveId,
            fromPhase,
            moveId,
            phase: this.currentPhase,
            quality,
            sceneEvent: move.performance.sceneEvent,
            responsesDispatched: result.dispatched?.length ?? 0,
            cause,
        });
        return {
            accepted: true,
            moveId,
            fromMoveId,
            fromPhase,
            phase: this.currentPhase,
            quality,
            sceneEvent: move.performance.sceneEvent,
            sceneResult: result,
        };
    }

    _reject(moveId, reason, cause, detail = {}) {
        const result = { accepted: false, moveId, reason, cause, ...detail };
        this._record('move.rejected', result);
        return result;
    }

    beginRoute(routeId) {
        const route = this.definition?.routes?.find((candidate) => candidate.id === routeId);
        if (!route) return { accepted: false, reason: 'unknown-route' };
        this.routeState = { routeId, nextIndex: 0, complete: false };
        if (route.moveIds[0] === this.currentMoveId) this.routeState.nextIndex = 1;
        this._record('route.began', { routeId, currentMoveId: this.currentMoveId, nextIndex: this.routeState.nextIndex });
        return { accepted: true, routeId, nextMoveId: route.moveIds[this.routeState.nextIndex] ?? null };
    }

    requestNextRouteMove() {
        if (!this.routeState) return { accepted: false, reason: 'no-active-route' };
        const route = this.definition?.routes?.find((candidate) => candidate.id === this.routeState.routeId);
        if (!route) return { accepted: false, reason: 'unknown-route' };
        const moveId = route.moveIds[this.routeState.nextIndex];
        if (!moveId) {
            this.routeState.complete = true;
            return { accepted: false, reason: 'route-complete' };
        }
        const result = this.requestMove(moveId, { cause: `route:${route.id}` });
        if (result.accepted) {
            this.routeState.nextIndex++;
            this.routeState.complete = this.routeState.nextIndex >= route.moveIds.length;
            this._record('route.advanced', {
                routeId: route.id,
                moveId,
                nextIndex: this.routeState.nextIndex,
                complete: this.routeState.complete,
            });
        }
        return result;
    }

    getInspection() {
        this.update();
        const move = this.getMove(this.currentMoveId);
        const route = this.routeState
            ? this.definition?.routes?.find((candidate) => candidate.id === this.routeState.routeId) ?? null
            : null;
        return {
            networkId: this.definition?.id ?? null,
            currentMoveId: this.currentMoveId,
            currentMoveLabel: move?.label ?? null,
            currentPhase: this.currentPhase,
            entry: move?.entry ?? null,
            exit: move?.exit ?? null,
            outgoing: this.getOutgoingMoves(),
            route: route ? {
                id: route.id,
                label: route.label,
                nextIndex: this.routeState.nextIndex,
                nextMoveId: route.moveIds[this.routeState.nextIndex] ?? null,
                complete: this.routeState.complete,
            } : null,
            recent: this.history.slice(),
        };
    }

    getRecent(limit = HISTORY_LIMIT) {
        return this.history.slice(-Math.max(0, limit));
    }

    _record(type, detail) {
        const entry = { type, at: performance.now(), ...detail };
        this.history.push(entry);
        if (this.history.length > HISTORY_LIMIT) this.history.splice(0, this.history.length - HISTORY_LIMIT);
        this.observationSystem?.emit({ category: 'move-network', ...entry });
        return entry;
    }

    reset() {
        this.currentMoveId = null;
        this.currentPhase = 'complete';
        this.routeState = null;
        this.history.length = 0;
    }
}
