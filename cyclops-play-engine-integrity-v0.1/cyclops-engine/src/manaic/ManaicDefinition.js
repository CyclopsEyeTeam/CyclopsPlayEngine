// ManaicDefinition — JSON-safe authored orchestration rules.
//
// Manaic owns only event -> spatial Impulse translation and response routing.
// Particle and Light response profiles stay separate from Impulse meaning,
// and every temporary runtime result is deliberately absent from this shape.

const finite = (value, fallback) => Number.isFinite(value) ? value : fallback;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function createImpactManaicDefinition() {
    return normalizeManaicDefinition({
        bindings: [{ id: 'impact-binding-v0', event: 'world:impact', profileId: 'impact-v0', enabled: true }],
        impulseProfiles: [{ id: 'impact-v0', kind: 'impact', magnitudeScale: 1, radius: 180, deliveryMode: 'instant' }],
        particleResponses: [{ id: 'impact-particles-v0', kind: 'impact', definitionId: 'spell-discharge', speedScale: 0.8, enabled: true }],
    });
}

export function normalizeManaicDefinition(definition) {
    if (!definition || typeof definition !== 'object') return null;
    const bindings = Array.isArray(definition.bindings) ? definition.bindings : [];
    const profiles = Array.isArray(definition.impulseProfiles) ? definition.impulseProfiles : [];
    const particles = Array.isArray(definition.particleResponses) ? definition.particleResponses : [];
    return {
        bindings: bindings
            .filter((entry) => entry && typeof entry.id === 'string' && typeof entry.event === 'string' && typeof entry.profileId === 'string')
            .map((entry) => ({ id: entry.id, event: entry.event, profileId: entry.profileId, enabled: entry.enabled !== false })),
        impulseProfiles: profiles
            .filter((entry) => entry && typeof entry.id === 'string')
            .map((entry) => ({
                id: entry.id,
                kind: typeof entry.kind === 'string' && entry.kind ? entry.kind : 'impact',
                magnitudeScale: clamp(finite(entry.magnitudeScale, 1), 0, 8),
                radius: clamp(finite(entry.radius, 180), 1, 4000),
                deliveryMode: entry.deliveryMode === 'propagating' ? 'propagating' : 'instant',
                ...(entry.deliveryMode === 'propagating'
                    ? { propagationSpeed: clamp(finite(entry.propagationSpeed, 240), 1, 10000) }
                    : {}),
            })),
        particleResponses: particles
            .filter((entry) => entry && typeof entry.id === 'string' && typeof entry.definitionId === 'string')
            .map((entry) => ({
                id: entry.id,
                kind: typeof entry.kind === 'string' && entry.kind ? entry.kind : 'impact',
                definitionId: entry.definitionId,
                speedScale: clamp(finite(entry.speedScale, 0), -1, 8),
                enabled: entry.enabled !== false,
            })),
    };
}
