// AudioDefinition — Cyclops Audio's shared data shape (MILESTONE: CYCLOPS
// AUDIO v0.1), following the exact DEFINITION/INSTANCE(/VOICE) split every
// prior Cyclops content system already established (AssetModel.js,
// MotionClip.js, EmitterDefinition.js, SurfaceDefinition.js, SceneDefinition.js):
// this file is plain data plus pure validation/normalization — no
// AudioContext, no nodes, no playback. An AudioDefinition describes WHAT a
// sound is (which asset(s), how loud, how it's spatialized, how many can
// play at once); an AudioVoice (kept entirely inside AudioSystem.js, never
// exported as authored data) is the transient runtime record of ONE current
// playback. Nothing here is ever mutated by playback (spec section 9:
// "Runtime playback must not mutate shared authored definitions").
//
// AUDIO ASSET vs AUDIO DEFINITION (spec section 8): `asset` names one or
// more registered AudioAsset ids (see AudioAsset.js/AudioRegistry.js) — an
// array of 2+ ids is a VARIANT SET (spec section 17: "reduces repetitive
// machine-gun sound... playback selects one," resolved through
// AudioAsset.js's centralized seeded randomChoice, never scattered
// Math.random()).
//
// SPACE (spec sections 39/41/42/43, mirroring EmitterDefinition.js's own
// `space` field for the exact same WORLD-vs-SCREEN reason): `'world'`
// sound belongs to a position in the presented World (distance
// attenuation + stereo pan + optional Depth influence, all computed by
// AudioSystem from the SAME position information Cyclops already owns —
// never a separate Audio-only coordinate system); `'screen'` sound is
// direct front/presentation audio (a UI acknowledgement, an environmental
// sky event like Thunder) that never attenuates by distance and never pans
// because the Player moved (spec section 43).
//
// VOICE BUDGET (spec sections 71/74): `priority` (higher survives capacity
// pressure first) and `maxVoices` (this SPECIFIC definition's own ceiling,
// independent of the global one AudioSystem enforces) are both small,
// deterministic integers — no elaborate priority AI (spec section 71).
//
// DISTANCE / DEPTH (spec sections 46/47/52, and the hard boundary spec
// section 45/140 draws): `distance.inner/outer` is a simple two-radius
// falloff (full volume inside `inner`, linearly silent by `outer`) — never
// physically-accurate inverse-square acoustics. `depthInfluence` is an
// independent, OPTIONAL secondary multiplier AudioSystem applies from an
// entity's existing presentation Depth (see DepthSystem.js/
// PresentationState.js's `depth` property) when this definition's source is
// tied to an entity — it never replaces or is derived FROM world distance;
// the two combine, they are never collapsed into one magic number (spec
// section 140).

export const DEFAULT_DISTANCE = Object.freeze({ inner: 60, outer: 420 });

function safeNumber(value, fallback) {
    return Number.isFinite(value) ? value : fallback;
}

function safePositiveNumber(value, fallback) {
    return Number.isFinite(value) && value > 0 ? value : fallback;
}

function clamp01(value, fallback) {
    const n = safeNumber(value, fallback);
    return Math.max(0, Math.min(1, n));
}

export function isValidAudioDefinition(def) {
    return !!def && typeof def === 'object' && typeof def.id === 'string' && def.id.length > 0;
}

/**
 * Fill in every field with a safe, finite default and reorder/clamp
 * anything authored backwards, missing, or malformed — the exact same
 * "never let bad authored data reach the runtime" discipline
 * EmitterDefinition.normalizeEmitterDefinition already established (spec
 * section 172: "No NaN playbackRate, negative invalid gain, out-of-range
 * pan, invalid delays").
 */
export function normalizeAudioDefinition(def = {}) {
    const assetIds = Array.isArray(def.asset) ? def.asset.filter((id) => typeof id === 'string' && id) : typeof def.asset === 'string' && def.asset ? [def.asset] : [];
    const [pitchMin, pitchMax] = (() => {
        const range = def.pitchVariation;
        if (Array.isArray(range) && range.length === 2) {
            const a = safeNumber(range[0], 1);
            const b = safeNumber(range[1], 1);
            return a <= b ? [a, b] : [b, a];
        }
        return [1, 1];
    })();

    return {
        id: def.id,
        label: def.label ?? def.id,
        asset: assetIds,
        // Bus/category (spec section 11/69): MASTER is not a category a
        // definition targets directly — it is the one shared final stage
        // every category passes through inside AudioSystem's own bus graph.
        bus: ['sfx', 'ambient', 'music'].includes(def.bus) ? def.bus : 'sfx',
        space: def.space === 'screen' ? 'screen' : 'world',
        volume: clamp01(def.volume, 0.8),
        pitch: safePositiveNumber(def.pitch, 1),
        pitchVariation: [pitchMin, pitchMax],
        loop: !!def.loop,
        // Voice governance (spec sections 71/74).
        priority: Number.isFinite(def.priority) ? def.priority : 5,
        maxVoices: Number.isInteger(def.maxVoices) && def.maxVoices > 0 ? def.maxVoices : 4,
        // Rapid-repeat hygiene (spec section 76) — Audio EXPRESSION hygiene,
        // never a gameplay cooldown; purely "don't retrigger this exact
        // definition faster than this."
        retriggerMs: Number.isFinite(def.retriggerMs) && def.retriggerMs >= 0 ? def.retriggerMs : 0,
        // World-space distance falloff (spec section 52) — only consulted
        // when `space === 'world'`.
        distance: {
            inner: safePositiveNumber(def.distance?.inner, DEFAULT_DISTANCE.inner),
            outer: Math.max(
                safePositiveNumber(def.distance?.inner, DEFAULT_DISTANCE.inner) + 1,
                safePositiveNumber(def.distance?.outer, DEFAULT_DISTANCE.outer),
            ),
        },
        // Optional, subtle, SECONDARY presentation-Depth influence (spec
        // sections 46/47/140) — false by default; a definition opts in
        // explicitly, and even then it only ever combines with (never
        // replaces) world distance.
        depthInfluence: !!def.depthInfluence,
    };
}
