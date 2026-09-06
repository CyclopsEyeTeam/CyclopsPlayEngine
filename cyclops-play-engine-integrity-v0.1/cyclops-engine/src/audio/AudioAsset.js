// AudioAsset — the raw sound DATA an AudioDefinition refers to, kept
// deliberately separate from it (MILESTONE: CYCLOPS AUDIO v0.1, spec
// section 8: "Separate AUDIO ASSET from AUDIO DEFINITION. Asset: actual
// sound data/reference. Definition: how Cyclops uses it.").
//
// This repository ships no binary audio files, so every asset in v0.1 is a
// SYNTHETIC, procedurally-generated buffer (a short decaying noise burst, a
// filtered click, a frequency sweep — see src/content/audioSeed.js for the
// actual generators). That is a placeholder-content decision, not an
// architecture one (spec section 68/118): the rest of Cyclops never talks
// to a generator function directly. Everything downstream — AudioDefinition,
// AudioSystem, Scene bindings, Presentation triggers — refers to an asset
// only by its stable string id, exactly the way an EmitterDefinition refers
// to a Cyclops Art asset by id (see EmitterDefinition.js's own `assetId`).
// Swapping `campfire-crackle`'s generator for a real decoded .ogg file later
// (spec section 119: "REAL AUDIO REPLACEMENT") means changing this one
// registration, never any Scene binding, Presentation response, or
// Observation shape.
//
// `generate(audioContext)` returns a real Web Audio `AudioBuffer` — the
// SAME node type a decoded real file would produce (`AudioContext.decodeAudioData`
// also yields an AudioBuffer), so AudioSystem's playback graph never knows
// or cares whether a buffer came from a synthesizer or a network fetch.
// AudioSystem caches the result per asset id (spec section 114: "a simple
// assetId -> AudioBuffer cache is sufficient... do not decode the same
// commonly used asset for every playback") — this file itself does no
// caching; it is a pure, stateless "how do I produce this buffer" recipe.

export function isValidAudioAsset(asset) {
    return !!asset && typeof asset === 'object' && typeof asset.id === 'string' && asset.id.length > 0 && typeof asset.generate === 'function';
}

/**
 * Normalize a partial/hand-authored AudioAsset registration. `generate` is
 * required (there is no sensible numeric default for "how do I synthesize a
 * sound") — a missing/invalid one is caught by `isValidAudioAsset` at
 * registration time (see AudioRegistry.js), never here.
 */
export function normalizeAudioAsset(asset) {
    return {
        id: asset.id,
        label: asset.label ?? asset.id,
        generate: asset.generate,
    };
}

// ---- centralized randomness (spec section 16: "Centralize/own randomness
// cleanly. Do not scatter Math.random() through Audio playback code.") -----
//
// A tiny, dependency-free seeded PRNG (mulberry32) — deterministic given a
// seed, so variant/pitch/volume selection can be exactly repeatable under a
// seeded test (spec section 172: "If seeded randomness is supported: verify
// repeatability in tests"), while normal runtime play seeds itself from
// Date.now() once at AudioSystem construction and simply looks like
// ordinary variation to a human. This is the ONE random source every Audio
// asset generator and every AudioSystem variant/pitch/volume roll uses —
// nothing in this module tree calls the global Math.random() directly.

export function createSeededRandom(seed = Date.now()) {
    let a = seed >>> 0;
    return function seededRandom() {
        a |= 0; a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Pick a uniform value in [min, max) using a caller-supplied `random()` (see createSeededRandom) — the one place every pitch/volume-range roll in AudioSystem goes through. */
export function randomInRange(random, [min, max]) {
    if (!Number.isFinite(min) || !Number.isFinite(max)) return Number.isFinite(min) ? min : 0;
    if (max <= min) return min;
    return min + random() * (max - min);
}

/** Pick one element from a non-empty array deterministically from `random()`. */
export function randomChoice(random, list) {
    if (!Array.isArray(list) || list.length === 0) return null;
    if (list.length === 1) return list[0];
    const index = Math.floor(random() * list.length) % list.length;
    return list[index];
}
