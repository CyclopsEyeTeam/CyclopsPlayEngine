// ManaicSystem — optional event -> Impulse -> response orchestration.
//
// It does not render, simulate particles, calculate light, mutate authored
// entities, or own response lifetime. It translates a real EventBus event
// into one small spatial record, asks explicit response capabilities whether
// they can express it, and retains a bounded inspection trace.

import { normalizeManaicDefinition } from './ManaicDefinition.js';

const TRACE_LIMIT = 24;
const MAX_ACTIVE_PROPAGATING = 16;
const clamp01 = (value) => Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));

function normalizedDirection(direction) {
    const x = Number.isFinite(direction?.x) ? direction.x : 0;
    const y = Number.isFinite(direction?.y) ? direction.y : 0;
    const length = Math.hypot(x, y);
    return length > 0.0001 ? { x: x / length, y: y / length } : { x: 0, y: -1 };
}

export class ManaicSystem {
    constructor({ world, eventBus = null, observationSystem = null, particleSystem = null, lightSystem = null, surfaceSystem = null }) {
        this.world = world;
        this.eventBus = eventBus;
        this.observationSystem = observationSystem;
        this.particleSystem = particleSystem;
        this.lightSystem = lightSystem;
        this.surfaceSystem = surfaceSystem;
        this._nextImpulseId = 1;
        this._recent = [];
        this._activePropagation = [];
        this._droppedPropagationCount = 0;
        this._unsubscribers = [];
        this._definition = null;
        this.setDefinition(world?.manaicDefinition ?? null);
    }

    setWorld(world) {
        this.world = world;
        this.setDefinition(world?.manaicDefinition ?? null);
    }

    setDefinition(definition) {
        this._definition = normalizeManaicDefinition(definition);
        this._rewireBindings();
        return this._definition;
    }

    _rewireBindings() {
        for (const unsubscribe of this._unsubscribers) unsubscribe();
        this._unsubscribers = [];
        if (!this.eventBus || !this._definition) return;
        const eventNames = new Set(this._definition.bindings.filter((binding) => binding.enabled).map((binding) => binding.event));
        for (const eventName of eventNames) {
            this._unsubscribers.push(this.eventBus.on(eventName, (event) => this.handleWorldEvent(eventName, event)));
        }
    }

    handleWorldEvent(eventName, event) {
        const binding = this._definition?.bindings.find((candidate) => candidate.enabled && candidate.event === eventName);
        if (!binding) return null;
        const profile = this._definition.impulseProfiles.find((candidate) => candidate.id === binding.profileId);
        if (!profile || !event?.position || !Number.isFinite(event.magnitude)) return null;
        const impulse = this._deriveImpulse(profile, eventName, event, false, binding);
        return this._route(impulse);
    }

    previewImpulse({ position, direction = { x: 0, y: -1 }, magnitude = 0.6, profileId = null } = {}) {
        const profile = profileId
            ? this._definition?.impulseProfiles.find((candidate) => candidate.id === profileId)
            : this._definition?.impulseProfiles[0];
        if (!profile || !position) return null;
        const event = {
            id: `preview-${this._nextImpulseId}`,
            position: { x: position.x, y: position.y },
            direction,
            magnitude,
            sourceId: null,
            targetId: null,
        };
        return this._route(this._deriveImpulse(profile, 'manaic:preview', event, true));
    }

    /**
     * Route one genuine semantic cause through an authored Manaic profile.
     * Scene uses this small public boundary when a composed performance beat
     * (a footfall, mechanism strike, etc.) should reach the same existing
     * spatial receivers as a World event. Manaic still owns profile lookup,
     * Impulse construction, attenuation, delivery, provenance, and lifetime;
     * the caller supplies only the truthful cause and world position.
     */
    triggerImpulse({
        position,
        direction = { x: 0, y: -1 },
        magnitude = 0.6,
        profileId = null,
        sourceEvent = 'manaic:semantic',
        sourceId = null,
        targetId = null,
    } = {}) {
        const profile = profileId
            ? this._definition?.impulseProfiles.find((candidate) => candidate.id === profileId)
            : this._definition?.impulseProfiles[0];
        if (!profile || !position || !Number.isFinite(magnitude)) return null;
        const event = {
            id: `semantic-${this._nextImpulseId}`,
            type: 'semantic-performance',
            position: { x: position.x, y: position.y },
            direction,
            magnitude,
            sourceId,
            targetId,
        };
        return this._route(this._deriveImpulse(profile, sourceEvent, event, false));
    }

    _deriveImpulse(profile, eventName, event, preview, binding = null) {
        const magnitude = clamp01(event.magnitude * profile.magnitudeScale);
        return {
            id: `manaic-impulse-${this._nextImpulseId++}`,
            kind: profile.kind,
            origin: { x: event.position.x, y: event.position.y },
            direction: normalizedDirection(event.direction),
            magnitude,
            radius: profile.radius * Math.max(0.1, magnitude),
            deliveryMode: profile.deliveryMode === 'propagating' ? 'propagating' : 'instant',
            propagationSpeed: profile.deliveryMode === 'propagating' ? profile.propagationSpeed : null,
            profileId: profile.id,
            preview,
            sourceEvent: {
                id: event.id ?? null,
                event: eventName,
                bindingId: binding?.id ?? null,
                type: event.type ?? null,
                movementId: event.movementId ?? null,
                committedAt: event.committedAt ?? null,
                sourceId: event.sourceId ?? event.actorId ?? null,
                targetId: event.targetId ?? null,
                interactionId: event.interactionId ?? null,
            },
            createdAt: performance.now(),
        };
    }

    _route(impulse) {
        if (impulse.deliveryMode === 'propagating') return this._startPropagation(impulse);
        return this._routeInstant(impulse);
    }

    _routeInstant(impulse) {
        const queryStarted = performance.now();
        const candidates = this.world?.entitiesNear?.(impulse.origin, impulse.radius) ?? [];
        const queryMs = performance.now() - queryStarted;
        const receivers = [];

        for (const response of this._definition?.particleResponses ?? []) {
            if (!response.enabled || response.kind !== impulse.kind) continue;
            try {
                const result = this.particleSystem?.respondToManaicImpulse?.(impulse, response);
                receivers.push({
                    domain: 'particles', responseProfileId: response.id,
                    receiverId: null, distance: 0, localStrength: impulse.magnitude,
                    accepted: !!result, expressionId: result?.expressionId ?? null,
                });
            } catch (error) {
                receivers.push({ domain: 'particles', responseProfileId: response.id, receiverId: null, distance: 0, localStrength: impulse.magnitude, accepted: false, error: error.message });
            }
        }

        for (const entity of candidates) {
            const response = entity.components?.manaicLightResponse;
            if (!response?.enabled || !(response.kinds ?? ['impact']).includes(impulse.kind)) continue;
            const distance = Math.hypot(entity.position.x - impulse.origin.x, entity.position.y - impulse.origin.y);
            const localStrength = impulse.magnitude * Math.max(0, 1 - distance / impulse.radius);
            if (localStrength <= 0) continue;
            try {
                const accepted = !!this.lightSystem?.respondToManaicImpulse?.(entity.id, impulse, response, localStrength);
                receivers.push({ domain: 'light', responseProfileId: response.id ?? `${entity.id}:light-response`, receiverId: entity.id, distance, localStrength, accepted });
            } catch (error) {
                receivers.push({ domain: 'light', responseProfileId: response.id ?? `${entity.id}:light-response`, receiverId: entity.id, distance, localStrength, accepted: false, error: error.message });
            }
        }

        for (const entity of candidates) {
            const response = entity.components?.manaicSurfaceResponse;
            if (!response?.enabled || !(response.kinds ?? ['impact']).includes(impulse.kind)) continue;
            const distance = Math.hypot(entity.position.x - impulse.origin.x, entity.position.y - impulse.origin.y);
            const localStrength = impulse.magnitude * Math.max(0, 1 - distance / impulse.radius);
            if (localStrength <= 0) continue;
            try {
                const accepted = !!this.surfaceSystem?.respondToManaicImpulse?.(entity.id, impulse, response, localStrength);
                receivers.push({ domain: 'surface', responseProfileId: response.id ?? `${entity.id}:surface-response`, receiverId: entity.id, distance, localStrength, accepted });
            } catch (error) {
                receivers.push({ domain: 'surface', responseProfileId: response.id ?? `${entity.id}:surface-response`, receiverId: entity.id, distance, localStrength, accepted: false, error: error.message });
            }
        }

        const record = { impulse, receivers, candidateCount: candidates.length, queryMs };
        this._recent.push(record);
        if (this._recent.length > TRACE_LIMIT) this._recent.shift();
        this.observationSystem?.emit({
            category: impulse.preview ? 'editor' : 'world',
            type: impulse.preview ? 'manaic.preview' : 'manaic.impulse',
            impulseId: impulse.id,
            kind: impulse.kind,
            position: impulse.origin,
            direction: impulse.direction,
            magnitude: impulse.magnitude,
            radius: impulse.radius,
            sourceEvent: impulse.sourceEvent,
            receivers: receivers.filter((receiver) => receiver.accepted).map((receiver) => ({ domain: receiver.domain, receiverId: receiver.receiverId, localStrength: receiver.localStrength })),
        });
        return record;
    }

    _startPropagation(impulse) {
        if (!Number.isFinite(impulse.propagationSpeed) || impulse.propagationSpeed <= 0) {
            const record = { impulse, receivers: [], candidateCount: 0, queryMs: 0, dropped: true, reason: 'invalid-propagation-speed' };
            this._record(record);
            return record;
        }
        if (this._activePropagation.length >= MAX_ACTIVE_PROPAGATING) {
            this._droppedPropagationCount++;
            const record = { impulse, receivers: [], candidateCount: 0, queryMs: 0, dropped: true, reason: 'active-propagation-budget' };
            this._record(record);
            return record;
        }

        const queryStarted = performance.now();
        const candidates = this.world?.entitiesNear?.(impulse.origin, impulse.radius) ?? [];
        const receivers = [];
        for (const response of this._definition?.particleResponses ?? []) {
            if (response.enabled && response.kind === impulse.kind) receivers.push({
                domain: 'particles', responseProfileId: response.id, receiverId: null,
                distance: 0, position: { ...impulse.origin }, delivered: false, accepted: false,
            });
        }
        for (const entity of candidates) {
            const lightResponse = entity.components?.manaicLightResponse;
            if (lightResponse?.enabled && (lightResponse.kinds ?? ['impact']).includes(impulse.kind)) receivers.push({
                domain: 'light', receiverId: entity.id,
                distance: Math.hypot(entity.position.x - impulse.origin.x, entity.position.y - impulse.origin.y),
                position: { ...entity.position }, delivered: false, accepted: false,
            });
            const surfaceResponse = entity.components?.manaicSurfaceResponse;
            if (surfaceResponse?.enabled && (surfaceResponse.kinds ?? ['impact']).includes(impulse.kind)) receivers.push({
                domain: 'surface', receiverId: entity.id,
                distance: Math.hypot(entity.position.x - impulse.origin.x, entity.position.y - impulse.origin.y),
                position: { ...entity.position }, delivered: false, accepted: false,
            });
        }
        receivers.sort((a, b) => a.distance - b.distance || a.domain.localeCompare(b.domain) || String(a.receiverId).localeCompare(String(b.receiverId)));
        const record = { impulse, receivers, candidateCount: candidates.length, queryMs: performance.now() - queryStarted, propagating: true, completed: false };
        this._record(record);
        this._activePropagation.push({ record, startedAt: impulse.createdAt, previousRadius: 0 });
        this.update(impulse.createdAt);
        this.observationSystem?.emit({
            category: impulse.preview ? 'editor' : 'world',
            type: impulse.preview ? 'manaic.preview' : 'manaic.impulse',
            impulseId: impulse.id,
            kind: impulse.kind,
            position: impulse.origin,
            direction: impulse.direction,
            magnitude: impulse.magnitude,
            radius: impulse.radius,
            deliveryMode: impulse.deliveryMode,
            propagationSpeed: impulse.propagationSpeed,
            sourceEvent: impulse.sourceEvent,
            receivers: record.receivers.filter((receiver) => receiver.accepted).map((receiver) => ({ domain: receiver.domain, receiverId: receiver.receiverId, localStrength: receiver.localStrength })),
        });
        return record;
    }

    _record(record) {
        this._recent.push(record);
        if (this._recent.length > TRACE_LIMIT) this._recent.shift();
    }

    _liveResponse(receiver, impulse) {
        if (receiver.domain === 'particles') {
            return this._definition?.particleResponses.find((entry) => entry.id === receiver.responseProfileId && entry.kind === impulse.kind) ?? null;
        }
        const entity = this.world?.getEntity?.(receiver.receiverId);
        if (!entity) return null;
        return receiver.domain === 'light' ? entity.components?.manaicLightResponse : entity.components?.manaicSurfaceResponse;
    }

    _deliver(active, receiver, nowMs) {
        receiver.delivered = true;
        receiver.deliveredAt = nowMs;
        const response = this._liveResponse(receiver, active.record.impulse);
        if (!response?.enabled || !(response.kinds ?? [active.record.impulse.kind]).includes(active.record.impulse.kind)) {
            receiver.reason = response ? 'response-disabled-at-arrival' : 'receiver-missing-at-arrival';
            return;
        }
        const impulse = active.record.impulse;
        const localStrength = impulse.magnitude * Math.max(0, 1 - receiver.distance / impulse.radius);
        receiver.localStrength = localStrength;
        receiver.responseProfileId = response.id ?? receiver.responseProfileId ?? `${receiver.receiverId}:${receiver.domain}-response`;
        try {
            if (receiver.domain === 'particles') {
                const result = this.particleSystem?.respondToManaicImpulse?.(impulse, response);
                receiver.accepted = !!result;
                receiver.expressionId = result?.expressionId ?? null;
            } else if (receiver.domain === 'light') {
                receiver.accepted = !!this.lightSystem?.respondToManaicImpulse?.(receiver.receiverId, impulse, response, localStrength, nowMs);
            } else if (receiver.domain === 'surface') {
                receiver.accepted = !!this.surfaceSystem?.respondToManaicImpulse?.(receiver.receiverId, impulse, response, localStrength, nowMs);
            }
        } catch (error) {
            receiver.accepted = false;
            receiver.error = error.message;
        }
    }

    update(nowMs = performance.now()) {
        const survivors = [];
        for (const active of this._activePropagation) {
            const impulse = active.record.impulse;
            const elapsedMs = Math.max(0, nowMs - active.startedAt);
            const currentRadius = Math.min(impulse.radius, impulse.propagationSpeed * elapsedMs / 1000);
            for (const receiver of active.record.receivers) {
                if (!receiver.delivered && receiver.distance <= currentRadius) this._deliver(active, receiver, nowMs);
            }
            active.previousRadius = currentRadius;
            if (currentRadius >= impulse.radius) {
                active.record.completed = true;
                active.record.completedAt = nowMs;
            } else survivors.push(active);
        }
        this._activePropagation = survivors;
    }

    getPropagationInspection(nowMs = performance.now()) {
        return {
            active: this._activePropagation.map((active) => {
                const elapsedMs = Math.max(0, nowMs - active.startedAt);
                const currentRadius = Math.min(active.record.impulse.radius, active.record.impulse.propagationSpeed * elapsedMs / 1000);
                return {
                    impulseId: active.record.impulse.id,
                    sourceEvent: active.record.impulse.sourceEvent,
                    ageMs: elapsedMs,
                    speed: active.record.impulse.propagationSpeed,
                    currentRadius,
                    maxRadius: active.record.impulse.radius,
                    receiverCount: active.record.receivers.length,
                    deliveredCount: active.record.receivers.filter((receiver) => receiver.delivered).length,
                    pendingCount: active.record.receivers.filter((receiver) => !receiver.delivered).length,
                    receivers: active.record.receivers.map((receiver) => ({ ...receiver })),
                    origin: { ...active.record.impulse.origin },
                };
            }),
            activeCount: this._activePropagation.length,
            maxActive: MAX_ACTIVE_PROPAGATING,
            droppedCount: this._droppedPropagationCount,
        };
    }

    getLastImpulse() { return this._recent.at(-1) ?? null; }
    getRecentImpulses(limit = TRACE_LIMIT) { return this._recent.slice(-Math.max(0, limit)); }

    getResponseProvenance(impulseId) {
        const record = this._recent.find((candidate) => candidate.impulse.id === impulseId);
        if (!record) return [];
        return record.receivers.map((receiver) => ({
            ...receiver,
            impulse: record.impulse,
            sourceEvent: record.impulse.sourceEvent,
            path: `${receiver.responseProfileId} -> ${record.impulse.id} -> ${record.impulse.sourceEvent.event}`,
        }));
    }

    getDebugState(nowMs = performance.now()) {
        const last = this.getLastImpulse();
        const propagation = this.getPropagationInspection(nowMs);
        return {
            enabled: !!this._definition,
            bindingCount: this._definition?.bindings.filter((binding) => binding.enabled).length ?? 0,
            recentImpulseCount: this._recent.length,
            activePropagationCount: this._activePropagation.length,
            maxActivePropagation: MAX_ACTIVE_PROPAGATING,
            droppedPropagationCount: this._droppedPropagationCount,
            propagation,
            lastImpulse: last?.impulse ?? null,
            lastReceivers: last?.receivers ?? [],
            lastQueryMs: last?.queryMs ?? 0,
        };
    }

    reset() { this._recent = []; this._activePropagation = []; this._droppedPropagationCount = 0; }
    dispose() {
        for (const unsubscribe of this._unsubscribers) unsubscribe();
        this._unsubscribers = [];
        this.reset();
    }
}
