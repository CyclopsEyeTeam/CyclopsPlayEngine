// EyePerformanceSystem — the smallest semantic layer above the proven Eye
// Motion path. Source domains still own meaning; this runtime only turns an
// authored binding into transient performance presence, resolves each Eye
// channel, and asks PresentationSystem to play existing MotionClips.

import { getMotionClip } from '../motion/MotionClipRegistry.js?v=production-authoring-1';
import { EYE_PERFORMANCE_CHANNELS, normalizeEyePerformanceDefinition, validateEyePerformanceDefinition } from './EyePerformanceDefinition.js';

const TRACE_LIMIT = 24;

export class EyePerformanceSystem {
    constructor({ world = null, eventBus = null, presentationSystem, observationSystem = null, definition = null } = {}) {
        this.world = world;
        this.eventBus = eventBus;
        this.presentationSystem = presentationSystem;
        this.observationSystem = observationSystem;
        this.definition = null;
        this._instances = new Map();
        this._winners = new Map();
        this._diagnostics = [];
        this._diagnosticKeys = new Set();
        this._unsubscribers = [];
        this._nextInstanceId = 1;
        this.setDefinition(definition ?? world?.eyePerformanceDefinition ?? null);
    }

    setWorld(world) {
        this.reset();
        this.world = world;
        this.setDefinition(world?.eyePerformanceDefinition ?? null);
    }

    setDefinition(definition) {
        this.reset();
        this.definition = normalizeEyePerformanceDefinition(definition);
        this._rewireEvents();
        return this.definition;
    }

    _rewireEvents() {
        for (const unsubscribe of this._unsubscribers) unsubscribe();
        this._unsubscribers = [];
        if (!this.eventBus || !this.definition) return;
        const names = new Set(this.definition.bindings.filter((binding) => binding.enabled && binding.kind === 'event').map((binding) => binding.input));
        for (const input of names) {
            this._unsubscribers.push(this.eventBus.on(input, (payload) => this.triggerSemantic(input, payload, { sourceKind: 'runtime-event' })));
        }
    }

    /** Event input: create/retrigger now. There is deliberately no Eye queue. */
    triggerSemantic(input, payload = {}, { sourceKind = 'explicit-test', nowMs = performance.now() } = {}) {
        if (!this.definition || !input) return { accepted: false, reason: 'no-definition' };
        const bindings = this.definition.bindings.filter((binding) => binding.enabled && binding.kind === 'event' && binding.input === input);
        if (bindings.length === 0) return { accepted: false, reason: 'no-binding' };
        const created = [];
        for (const binding of bindings) {
            const instance = this._start(binding, payload, sourceKind, nowMs);
            if (instance) created.push(instance.instanceId);
        }
        this._resolve(nowMs);
        return { accepted: created.length > 0, instanceIds: created };
    }

    /** State input: performance presence follows the source-owned condition. */
    setSemanticState(input, active, payload = {}, { sourceKind = 'explicit-test', nowMs = performance.now() } = {}) {
        if (!this.definition || !input) return { accepted: false, reason: 'no-definition' };
        const bindings = this.definition.bindings.filter((binding) => binding.enabled && binding.kind === 'state' && binding.input === input);
        if (bindings.length === 0) return { accepted: false, reason: 'no-binding' };
        let changed = false;
        for (const binding of bindings) {
            if (active) changed = !!this._start(binding, payload, sourceKind, nowMs) || changed;
            else {
                const performance = this._performance(binding.performanceId);
                if (performance) changed = this._instances.delete(performance.id) || changed;
            }
        }
        this._resolve(nowMs);
        return { accepted: changed };
    }

    _start(binding, payload, sourceKind, nowMs) {
        const performance = this._performance(binding.performanceId);
        if (!performance) {
            this._diagnose('missing-performance', `${binding.id}:${binding.performanceId}`, `Binding “${binding.id}” refers to missing performance “${binding.performanceId}”.`);
            return null;
        }
        if (binding.kind === 'event' && performance.durationMs == null) {
            this._diagnose('invalid-performance-lifetime', binding.id, `Skipped “${performance.id}”: event performances need a finite duration.`);
            return null;
        }
        const instance = {
            instanceId: `eye-performance-instance-${this._nextInstanceId++}`,
            performanceId: performance.id,
            bindingId: binding.id,
            input: binding.input,
            kind: binding.kind,
            startedAt: nowMs,
            endsAt: binding.kind === 'event' && performance.durationMs != null ? nowMs + performance.durationMs : null,
            source: {
                kind: sourceKind,
                input: binding.input,
                id: payload?.id ?? payload?.movementId ?? null,
                actorId: payload?.actorId ?? payload?.sourceId ?? null,
                targetId: payload?.targetId ?? null,
            },
        };
        // V0 retrigger semantics: one present instance per performance.
        this._instances.set(performance.id, instance);
        this.observationSystem?.emit({
            category: 'presentation', type: 'eye.performance', performanceId: performance.id,
            instanceId: instance.instanceId, semanticInput: binding.input, sourceId: instance.source.id,
        });
        return instance;
    }

    update(nowMs = performance.now()) {
        for (const [performanceId, instance] of this._instances) {
            if (instance.endsAt != null && nowMs >= instance.endsAt) this._instances.delete(performanceId);
        }
        this._resolve(nowMs);
    }

    _resolve(nowMs) {
        const candidates = new Map(EYE_PERFORMANCE_CHANNELS.map((channel) => [channel, []]));
        for (const instance of this._instances.values()) {
            const performance = this._performance(instance.performanceId);
            if (!performance) continue;
            performance.contributions.forEach((contribution, contributionIndex) => {
                if (!EYE_PERFORMANCE_CHANNELS.includes(contribution.channel)) {
                    this._diagnose('invalid-channel', `${performance.id}:${contributionIndex}:${contribution.channel}`, `Performance “${performance.id}” uses unknown channel “${contribution.channel}”.`);
                    return;
                }
                const clip = getMotionClip(contribution.motionClip);
                const targets = contribution.targetTag ? this.world?.entitiesWithTag?.(contribution.targetTag).map((entity) => entity.id) ?? [] : [];
                if (!clip || targets.length === 0 || !Number.isFinite(contribution.priority)) {
                    const reason = !clip ? `missing motion “${contribution.motionClip}”` : targets.length === 0 ? `missing targets for “${contribution.targetTag}”` : 'invalid priority';
                    this._diagnose('invalid-contribution', `${performance.id}:${contributionIndex}:${reason}`, `Skipped “${performance.id}” ${contribution.channel}: ${reason}.`);
                    return;
                }
                candidates.get(contribution.channel).push({ instance, performance, contribution, contributionIndex, clip, targets });
            });
        }

        for (const channel of EYE_PERFORMANCE_CHANNELS) {
            const channelCandidates = candidates.get(channel);
            channelCandidates.sort((a, b) =>
                b.contribution.priority - a.contribution.priority
                || b.instance.startedAt - a.instance.startedAt
                || a.performance.id.localeCompare(b.performance.id)
                || a.contributionIndex - b.contributionIndex);
            const winner = channelCandidates[0] ?? null;
            const prior = this._winners.get(channel) ?? null;
            const nextKey = winner ? `${winner.instance.instanceId}:${winner.performance.id}:${winner.contributionIndex}` : null;
            if (prior?.key === nextKey) {
                if (winner) prior.suppressed = channelCandidates.slice(1);
                continue;
            }
            if (prior) for (const entityId of prior.targets) this.presentationSystem?.stopMotion(entityId, `eye:${channel}`);
            if (!winner) {
                this._winners.delete(channel);
                continue;
            }
            const hold = winner.instance.kind === 'state';
            for (const entityId of winner.targets) {
                this.presentationSystem?.playMotion(entityId, winner.clip, {
                    slot: `eye:${channel}`,
                    startedAt: winner.instance.startedAt,
                    hold,
                });
            }
            this._winners.set(channel, { ...winner, key: nextKey, suppressed: channelCandidates.slice(1), resolvedAt: nowMs });
        }
    }

    _performance(id) { return this.definition?.performances.find((entry) => entry.id === id) ?? null; }

    _diagnose(code, key, message) {
        const identity = `${code}:${key}`;
        if (this._diagnosticKeys.has(identity)) return;
        this._diagnosticKeys.add(identity);
        this._diagnostics.push({ code, message, at: performance.now() });
        if (this._diagnostics.length > TRACE_LIMIT) this._diagnostics.shift();
    }

    getInspection(nowMs = performance.now()) {
        const instances = [...this._instances.values()].map((instance) => ({
            ...instance,
            remainingMs: instance.endsAt == null ? null : Math.max(0, instance.endsAt - nowMs),
        }));
        const channels = EYE_PERFORMANCE_CHANNELS.map((channel) => {
            const winner = this._winners.get(channel);
            return {
                channel,
                winner: winner ? {
                    performanceId: winner.performance.id,
                    instanceId: winner.instance.instanceId,
                    priority: winner.contribution.priority,
                    motionClip: winner.contribution.motionClip,
                    targetTag: winner.contribution.targetTag,
                    semanticInput: winner.instance.input,
                    source: winner.instance.source,
                } : null,
                suppressed: winner?.suppressed.map((candidate) => ({
                    performanceId: candidate.performance.id,
                    instanceId: candidate.instance.instanceId,
                    priority: candidate.contribution.priority,
                    motionClip: candidate.contribution.motionClip,
                })) ?? [],
            };
        });
        return {
            enabled: !!this.definition,
            definitionId: this.definition?.id ?? null,
            validation: this.definition ? validateEyePerformanceDefinition(this.definition) : [],
            instances,
            channels,
            diagnostics: this._diagnostics.slice(),
        };
    }

    getDebugState(nowMs = performance.now()) { return this.getInspection(nowMs); }

    reset() {
        for (const [channel, winner] of this._winners) {
            for (const entityId of winner.targets) this.presentationSystem?.stopMotion(entityId, `eye:${channel}`);
        }
        this._instances.clear();
        this._winners.clear();
        this._diagnostics = [];
        this._diagnosticKeys.clear();
    }

    dispose() {
        this.reset();
        for (const unsubscribe of this._unsubscribers) unsubscribe();
        this._unsubscribers = [];
    }
}
