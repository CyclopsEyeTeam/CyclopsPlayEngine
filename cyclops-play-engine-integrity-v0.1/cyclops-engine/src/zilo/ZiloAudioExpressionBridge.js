// ZiloAudioExpressionBridge — the small creation-owned bridge between one
// read-only measured signal and existing Cyclops semantic owners.
//
// It contains no analyser and draws nothing. Authored response records decide
// which meaningful, cadence-bounded events exist; EventBus/Manaic/Light/
// Particles/Scene/Eye continue to interpret and perform those events. Only a
// bounded trace is retained for inspection.

const TRACE_LIMIT = 12;
const clampUnit = (value) => Math.max(0, Math.min(1, Number.isFinite(Number(value)) ? Number(value) : 0));

export class ZiloAudioExpressionBridge {
    constructor({ eventBus, manaicSystem, sceneSystem, eyePerformanceSystem, getActiveMode, definition } = {}) {
        this.eventBus = eventBus;
        this.manaicSystem = manaicSystem;
        this.sceneSystem = sceneSystem;
        this.eyePerformanceSystem = eyePerformanceSystem;
        this.getActiveMode = typeof getActiveMode === 'function' ? getActiveMode : () => null;
        this.definition = definition ?? { responses: [] };
        this._lastMeasurementId = null;
        this._lastSignal = null;
        this._lastEmissionAt = new Map();
        this._previousMagnitude = new Map();
        this._trace = [];
        this._nextEventId = 1;
        this._neutral = true;
    }

    update(signal, nowMs = globalThis.performance?.now?.() ?? 0) {
        if (!signal || signal.schema !== 'CYCLOPS_MEASURED_AUDIO_SIGNAL_V1') return this.getInspection(nowMs);
        const measurementId = `${signal.pathId ?? ''}:${signal.sequence}`;
        if (measurementId === this._lastMeasurementId) return this.getInspection(nowMs);
        this._lastMeasurementId = measurementId;
        this._lastSignal = signal;
        const overall = clampUnit(signal.smoothed?.overall);
        this._neutral = !signal.active || overall <= (this.definition.neutralThreshold ?? 0.008);

        for (const response of this.definition.responses ?? []) {
            const magnitude = clampUnit(signal.smoothed?.[response.channel]);
            const previous = this._previousMagnitude.get(response.id) ?? 0;
            this._previousMagnitude.set(response.id, magnitude);
            if (this._neutral || magnitude < response.threshold) continue;
            const lastAt = this._lastEmissionAt.get(response.id) ?? -Infinity;
            const elapsed = nowMs - lastAt;
            const rising = magnitude - previous >= response.minRise;
            if (elapsed < response.cooldownMs || (!rising && elapsed < response.sustainMs)) continue;
            this._emit(response, signal, magnitude, nowMs);
            this._lastEmissionAt.set(response.id, nowMs);
        }
        return this.getInspection(nowMs);
    }

    _emit(response, signal, magnitude, nowMs) {
        const mode = this.getActiveMode();
        const payload = {
            id: `zilo-audio-expression-${this._nextEventId++}`,
            type: 'measured-audio-expression',
            position: { ...this.definition.position },
            direction: { ...this.definition.direction },
            magnitude,
            measurementId: `${signal.pathId}:${signal.sequence}`,
            measuredAt: signal.measuredAt,
            bands: { ...signal.smoothed },
            sourceId: signal.pathId,
            mode,
        };
        this.eventBus?.emit?.(response.event, payload);
        const impulse = this.manaicSystem?.getLastImpulse?.();
        const matchedImpulse = impulse?.impulse?.sourceEvent?.id === payload.id ? impulse : null;

        let semanticResult = null;
        const sceneEvent = response.sceneByMode?.[mode] ?? null;
        if (sceneEvent) semanticResult = this.sceneSystem?.triggerEvent?.(sceneEvent) ?? null;
        if (mode === 'vibe' && response.eyeInput) {
            semanticResult = this.eyePerformanceSystem?.triggerSemantic?.(response.eyeInput, payload, {
                sourceKind: 'measured-audio-expression', nowMs,
            }) ?? semanticResult;
        }

        const eyeWinner = mode === 'vibe' && response.eyeInput
            ? this.eyePerformanceSystem?.getInspection?.(nowMs).channels
                .find((channel) => channel.winner?.semanticInput === response.eyeInput)?.winner ?? null
            : null;
        const entry = {
            responseId: response.id,
            event: response.event,
            channel: response.channel,
            magnitude,
            measurementId: payload.measurementId,
            mode,
            at: nowMs,
            sceneEvent,
            semanticAccepted: Boolean(semanticResult?.accepted ?? semanticResult?.fired),
            eyeWinner,
            impulseId: matchedImpulse?.impulse?.id ?? null,
            receivers: matchedImpulse
                ? this.manaicSystem.getResponseProvenance(matchedImpulse.impulse.id)
                    .map((receiver) => ({
                        domain: receiver.domain,
                        receiverId: receiver.receiverId,
                        responseProfileId: receiver.responseProfileId,
                        accepted: receiver.accepted,
                        localStrength: receiver.localStrength,
                    }))
                : [],
        };
        this._trace.push(entry);
        if (this._trace.length > TRACE_LIMIT) this._trace.shift();
    }

    getInspection(nowMs = globalThis.performance?.now?.() ?? 0) {
        return {
            enabled: Boolean(this.definition?.responses?.length),
            sourcePathId: this._lastSignal?.pathId ?? null,
            lastMeasurement: this._lastSignal,
            neutral: this._neutral,
            responseCount: this._trace.length,
            responses: this._trace.map((entry) => ({ ...entry, ageMs: Math.max(0, nowMs - entry.at) })),
            limits: { trace: TRACE_LIMIT, responseKinds: this.definition?.responses?.length ?? 0 },
        };
    }

    reset() {
        this._lastMeasurementId = null;
        this._lastSignal = null;
        this._lastEmissionAt.clear();
        this._previousMagnitude.clear();
        this._trace = [];
        this._neutral = true;
    }

    dispose() { this.reset(); }
}
