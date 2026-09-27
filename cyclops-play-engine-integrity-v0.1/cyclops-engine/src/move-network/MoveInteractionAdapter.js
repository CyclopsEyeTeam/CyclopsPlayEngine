// Direct-control adapter for an authored Move Network.
//
// This is deliberately not a second movement, character-control or world
// system. It registers ordinary InteractionDefinitions whose completion
// requests an already-authored Move. Move Network still owns availability,
// Scene still conducts meaning, and Motion/Spatial Commit/Manaic keep their
// existing domains. The adapter owns only the disposable PLAY-session bridge,
// focus feedback and a bounded inspection trail.

const HISTORY_LIMIT = 24;
const REQUEST_EVENT = 'move-control:requested';

export class MoveInteractionAdapter {
    constructor({ world, eventBus, interactionSystem, moveNetworkSystem, presentationSystem, observationSystem, onFeedback = null }) {
        this.world = world;
        this.eventBus = eventBus;
        this.interactionSystem = interactionSystem;
        this.moveNetwork = moveNetworkSystem;
        this.presentation = presentationSystem;
        this.observation = observationSystem;
        this.onFeedback = onFeedback;
        this.roles = this.moveNetwork?.definition?.directControl?.roles ?? [];
        this.history = [];
        this._registeredIds = [];
        this._focusedIds = [];
        this._availableIds = [];
        this._unsubscribers = [];
    }

    start() {
        if (this.roles.length === 0) return false;
        for (const role of this.roles) {
            const interactionId = `move-control:${role.id}`;
            this.interactionSystem.register({
                id: interactionId,
                label: role.label,
                targetTags: role.targetTags,
                requirements: [],
                range: 100000,
                duration: 0,
                priority: 100,
                requestableWhenUnavailable: true,
                getAvailability: () => this._availability(role),
                getLabel: ({ availability }) => availability.move?.label ?? `Try ${role.label}`,
                getEffects: ({ target }) => {
                    const availability = this._availability(role);
                    if (!availability.ok) return [];
                    return [{
                        type: 'emitEvent',
                        eventName: REQUEST_EVENT,
                        payload: { roleId: role.id, targetId: target.id, moveId: availability.move.id },
                    }];
                },
            });
            this._registeredIds.push(interactionId);
        }
        this._unsubscribers.push(
            this.eventBus.on(REQUEST_EVENT, (payload) => this._request(payload)),
            this.eventBus.on('input:pressed', (payload) => this._focus(payload.entityId)),
            this.eventBus.on('action:failed', (payload) => this._onActionFailed(payload)),
        );
        this._record('direct-control.started', { roleCount: this.roles.length });
        this.update(true);
        return true;
    }

    _roleForEntity(entity) {
        if (!entity) return null;
        return this.roles.find((role) => role.targetTags.every((tag) => entity.tags.has(tag))) ?? null;
    }

    _entitiesForTags(tags) {
        return [...this.world.allEntities()]
            .filter((entity) => tags.every((tag) => entity.tags.has(tag)));
    }

    _availability(role, outgoing = this.moveNetwork?.getOutgoingMoves() ?? []) {
        const candidates = outgoing.filter((entry) => entry.move && role.moveIds.includes(entry.move.id));
        const available = candidates.find((entry) => entry.available);
        if (available) return { ok: true, move: available.move, quality: available.quality };
        const blocked = candidates[0];
        const current = this.moveNetwork?.getInspection?.().currentMoveLabel ?? 'current move';
        return {
            ok: false,
            move: blocked?.move ?? null,
            failures: [blocked?.reason ?? `${role.label} has no authored move from ${current}`],
        };
    }

    _request({ roleId, targetId, moveId }) {
        const role = this.roles.find((candidate) => candidate.id === roleId);
        const target = this.world.getEntity(targetId);
        if (!role || !target || !role.targetTags.every((tag) => target.tags.has(tag))) {
            this._record('direct-control.rejected', { roleId, targetId, moveId, reason: 'invalid-authored-role-target' });
            return;
        }
        this._record('direct-control.requested', { roleId, targetId, moveId });
        const result = this.moveNetwork.requestMove(moveId, { cause: `interaction:${roleId}` });
        this._record(result.accepted ? 'direct-control.accepted' : 'direct-control.rejected', {
            roleId, targetId, moveId, reason: result.reason ?? null, quality: result.quality ?? null,
        });
        this.eventBus.emit(result.accepted ? 'move-control:accepted' : 'move-control:rejected', {
            roleId, targetId, moveId, result,
        });
        this.update(true);
        const label = this.moveNetwork.getMove(moveId)?.label ?? moveId;
        this.onFeedback?.(result.accepted ? label : `Can't ${label} (${result.reason})`, result);
    }

    _focus(entityId) {
        const entity = this.world.getEntity(entityId);
        const role = this._roleForEntity(entity);
        if (!role) return;
        for (const id of this._focusedIds) this.presentation.setResponseActive(id, 'selected', false);
        this._focusedIds = this._entitiesForTags(role.focusTags)
            .map((candidate) => candidate.id);
        for (const id of this._focusedIds) this.presentation.setResponseActive(id, 'selected', true);
        const availability = this._availability(role);
        this._record('direct-control.focused', {
            roleId: role.id,
            entityId,
            focusedIds: this._focusedIds.slice(),
            availableMoveId: availability.move?.id ?? null,
            available: availability.ok,
        });
    }

    _onActionFailed(payload) {
        if (!payload.interactionId?.startsWith('move-control:')) return;
        const roleId = payload.interactionId.slice('move-control:'.length);
        const role = this.roles.find((candidate) => candidate.id === roleId);
        if (role) {
            for (const entity of this._entitiesForTags(role.focusTags)) {
                this.presentation.fireResponse(entity.id, 'invalid', { cause: payload.reason });
            }
        }
        this._record('direct-control.rejected', {
            roleId,
            targetId: payload.targetId,
            reason: payload.reason,
        });
    }

    update(force = false) {
        // World position/orientation can change at Spatial Commit without a
        // Move or phase change. Feedback reads the same fresh Move availability
        // as discovery/request; it never caches physical authority.
        const outgoing = this.moveNetwork?.getOutgoingMoves() ?? [];
        const availableIds = new Set();
        for (const role of this.roles) {
            if (!this._availability(role, outgoing).ok) continue;
            for (const entity of this._entitiesForTags(role.focusTags)) availableIds.add(entity.id);
        }
        const previousIds = new Set(this._availableIds);
        for (const id of this._availableIds) {
            if (!availableIds.has(id)) this.presentation.setResponseActive(id, 'availableAction', false);
        }
        for (const id of availableIds) {
            if (force || !previousIds.has(id)) this.presentation.setResponseActive(id, 'availableAction', true);
        }
        this._availableIds = [...availableIds];
        return true;
    }

    _record(type, detail) {
        const entry = { type, at: performance.now(), ...detail };
        this.history.push(entry);
        if (this.history.length > HISTORY_LIMIT) this.history.splice(0, this.history.length - HISTORY_LIMIT);
        this.observation?.emit({ category: 'interaction', ...entry });
        return entry;
    }

    getInspection() {
        return {
            active: this.roles.length > 0,
            focusedIds: this._focusedIds.slice(),
            availableIds: this._availableIds.slice(),
            roles: this.roles.map((role) => ({
                id: role.id,
                label: role.label,
                targetTags: role.targetTags.slice(),
                ...this._availability(role),
            })),
            recent: this.history.slice(),
        };
    }

    dispose() {
        for (const unsubscribe of this._unsubscribers) unsubscribe?.();
        this._unsubscribers.length = 0;
        for (const id of this._registeredIds) this.interactionSystem.unregister(id);
        this._registeredIds.length = 0;
        for (const id of this._focusedIds) this.presentation.setResponseActive(id, 'selected', false);
        this._focusedIds.length = 0;
        for (const id of this._availableIds) this.presentation.setResponseActive(id, 'availableAction', false);
        this._availableIds.length = 0;
        this.history.length = 0;
    }
}
