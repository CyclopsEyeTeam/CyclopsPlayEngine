// EyePerformanceDefinition — optional authored meaning -> Eye performance
// rules. MotionClip remains the only animation format; these records say
// why/when an existing clip may own one small Eye expression channel.

import { getMotionClip } from '../motion/MotionClipRegistry.js?v=production-authoring-1';

export const EYE_PERFORMANCE_CHANNELS = Object.freeze(['look', 'blink', 'pupil']);
export const EYE_BINDING_KINDS = Object.freeze(['event', 'state']);

const finite = (value, fallback) => Number.isFinite(value) ? value : fallback;

function normalizeContribution(entry = {}) {
    return {
        channel: typeof entry.channel === 'string' ? entry.channel : '',
        priority: finite(entry.priority, 0),
        motionClip: typeof entry.motionClip === 'string' ? entry.motionClip : '',
        targetTag: typeof entry.targetTag === 'string' ? entry.targetTag : '',
    };
}

function normalizePerformance(entry = {}, index = 0) {
    return {
        id: typeof entry.id === 'string' && entry.id ? entry.id : `eye-performance-${index + 1}`,
        label: typeof entry.label === 'string' && entry.label ? entry.label : (entry.id || `Eye Performance ${index + 1}`),
        durationMs: entry.durationMs == null ? null : Math.max(16, finite(entry.durationMs, 520)),
        contributions: Array.isArray(entry.contributions)
            ? entry.contributions.map(normalizeContribution)
            : [],
    };
}

function normalizeBinding(entry = {}, index = 0) {
    return {
        id: typeof entry.id === 'string' && entry.id ? entry.id : `eye-binding-${index + 1}`,
        input: typeof entry.input === 'string' ? entry.input : '',
        kind: entry.kind === 'state' ? 'state' : 'event',
        performanceId: typeof entry.performanceId === 'string' ? entry.performanceId : '',
        enabled: entry.enabled !== false,
    };
}

export function normalizeEyePerformanceDefinition(definition) {
    if (!definition || typeof definition !== 'object') return null;
    return {
        id: typeof definition.id === 'string' && definition.id ? definition.id : 'mechanical-eye-semantic-v0',
        assetId: typeof definition.assetId === 'string' && definition.assetId ? definition.assetId : 'mechanical-eye-v1',
        bindings: Array.isArray(definition.bindings) ? definition.bindings.map(normalizeBinding) : [],
        performances: Array.isArray(definition.performances) ? definition.performances.map(normalizePerformance) : [],
    };
}

export function createDefaultEyePerformanceDefinition() {
    return normalizeEyePerformanceDefinition({
        id: 'mechanical-eye-semantic-v0',
        assetId: 'mechanical-eye-v1',
        bindings: [
            { id: 'eye-success-binding', input: 'action:completed', kind: 'event', performanceId: 'eye-success', enabled: true },
            { id: 'eye-focus-binding', input: 'eye.focus-right', kind: 'state', performanceId: 'eye-focus-right', enabled: true },
        ],
        performances: [
            {
                id: 'eye-success', label: 'Success', durationMs: 520,
                contributions: [
                    { channel: 'pupil', priority: 80, motionClip: 'mechanical-eye-open', targetTag: 'mechanical-eye-pupil' },
                    { channel: 'blink', priority: 80, motionClip: 'mechanical-eye-open', targetTag: 'mechanical-eye-aperture' },
                ],
            },
            {
                id: 'eye-focus-right', label: 'Focus Right', durationMs: null,
                contributions: [
                    { channel: 'look', priority: 50, motionClip: 'mechanical-eye-focus-right', targetTag: 'mechanical-eye-focus' },
                ],
            },
        ],
    });
}

/** Structured authoring diagnostics. Unused but valid definitions are fine. */
export function validateEyePerformanceDefinition(definition) {
    const def = normalizeEyePerformanceDefinition(definition);
    if (!def) return [{ code: 'missing-definition', message: 'Eye semantic performance is not configured.' }];
    const diagnostics = [];
    const performanceIds = new Set();
    for (const performance of def.performances) {
        if (performanceIds.has(performance.id)) diagnostics.push({ code: 'duplicate-performance', performanceId: performance.id, message: `Duplicate performance “${performance.id}”.` });
        performanceIds.add(performance.id);
        if (performance.contributions.length === 0) diagnostics.push({ code: 'no-contributions', performanceId: performance.id, message: `Performance “${performance.id}” has no channel contributions.` });
        performance.contributions.forEach((contribution, index) => {
            if (!EYE_PERFORMANCE_CHANNELS.includes(contribution.channel)) diagnostics.push({ code: 'invalid-channel', performanceId: performance.id, contributionIndex: index, message: `Unknown Eye channel “${contribution.channel || '(empty)'}”.` });
            if (!contribution.motionClip || !getMotionClip(contribution.motionClip)) diagnostics.push({ code: 'missing-motion', performanceId: performance.id, contributionIndex: index, message: `Motion “${contribution.motionClip || '(empty)'}” is not registered.` });
            if (!contribution.targetTag) diagnostics.push({ code: 'missing-target', performanceId: performance.id, contributionIndex: index, message: `Channel “${contribution.channel || '?'}” has no target tag.` });
            if (!Number.isFinite(contribution.priority)) diagnostics.push({ code: 'invalid-priority', performanceId: performance.id, contributionIndex: index, message: `Channel “${contribution.channel || '?'}” needs a finite priority.` });
        });
    }
    for (const binding of def.bindings) {
        if (!binding.input) diagnostics.push({ code: 'missing-input', bindingId: binding.id, message: `Binding “${binding.id}” has no semantic input.` });
        const performance = def.performances.find((entry) => entry.id === binding.performanceId);
        if (!performanceIds.has(binding.performanceId)) diagnostics.push({ code: 'missing-performance', bindingId: binding.id, message: `Binding “${binding.id}” refers to missing performance “${binding.performanceId || '(empty)'}”.` });
        else if (binding.kind === 'event' && performance.durationMs == null) diagnostics.push({ code: 'missing-event-duration', bindingId: binding.id, performanceId: performance.id, message: `Event binding “${binding.id}” needs a finite performance duration.` });
    }
    return diagnostics;
}
