// AudioEffect — a small, authored grouping of several AudioDefinitions that
// together express ONE meaningful occurrence (MILESTONE: CYCLOPS AUDIO
// v0.1, spec sections 56-59: "LAYERED SOUND EVENT... may be represented as
// ONE AudioEffect composed from several layers... Do NOT require Scene to
// manually understand every sample if Audio can own the sound expression
// coherently").
//
// The canonical example (spec section 87/88, Living Scene 01's own master
// integration test): Lightning's Thunder is one AudioEffect with three
// layers (an immediate electrical crack, a body arriving slightly later, a
// deep tail after that) — Scene's `environment.lightning` binding still
// names exactly ONE thing (`effect: 'thunder'`), never three separate
// bindings, and Observation still reports exactly ONE meaningful occurrence
// (Lightning), never one per layer (spec section 58/89).
//
// Each layer's `delayMs` is an AUTHORED, RELATIVE offset from when the
// effect is triggered — AudioSystem is the one place that turns this into
// real `AudioContext.currentTime` scheduling (spec sections 59/61/108:
// "Web Audio has its own timing model. Use it," "schedule from current
// AudioContext time... currentTime + authored delay"). This file never
// touches an AudioContext.
//
// This is plain data, normalized the same defensive way every other
// Cyclops definition is (spec section 172: no NaN/negative/invalid values
// ever reach the runtime from a malformed or hand-edited effect).

function safeNumber(value, fallback) {
    return Number.isFinite(value) ? value : fallback;
}

export function isValidAudioEffect(effect) {
    return !!effect && typeof effect === 'object' && typeof effect.id === 'string' && effect.id.length > 0;
}

export function normalizeAudioEffect(effect = {}) {
    const layers = Array.isArray(effect.layers)
        ? effect.layers
            .filter((layer) => layer && typeof layer.definitionId === 'string' && layer.definitionId)
            .map((layer) => ({
                definitionId: layer.definitionId,
                delayMs: Math.max(0, safeNumber(layer.delayMs, 0)),
                gain: Math.max(0, safeNumber(layer.gain, 1)),
            }))
        : [];

    return {
        id: effect.id,
        label: effect.label ?? effect.id,
        layers,
    };
}
