// audioSeed.js — Cyclops Audio v0.1's hand-authored AudioAssets/
// AudioDefinitions/AudioEffects.
//
// Same discipline as every other *Seed.js file in this directory
// (surfaceSeed.js, particleSeed.js, lightSeed.js): this is CONTENT, not
// engine code. AudioSystem.js has never heard of "campfire" or "thunder" —
// it only ever plays a definition/effect by id, exactly the way it only
// ever plays whatever asset id a definition names.
//
// SYNTHETIC PLACEHOLDER AUDIO (spec section 68/118 — stated honestly, never
// disguised as a real asset pipeline): this repository ships no binary
// sound files, so every AudioAsset below is a short, deterministically
// generated buffer — filtered noise bursts and simple decaying clicks,
// built with plain sample math against a real Web Audio `AudioBuffer`
// (`asset.generate(audioContext)`). Nothing downstream of AudioRegistry.js
// knows or cares: a Scene binding, a Presentation response, and Cyclops
// Audio's own voice/bus/spatialization machinery all treat these EXACTLY
// like a decoded real file would (spec section 119 — "REAL AUDIO
// REPLACEMENT": swapping `campfire-crackle-01`'s generator for a real
// decoded `.ogg` later never touches SceneDefinition/entities.js/
// surfaceSeed.js below, only this one file).
//
// VARIANT SETS (spec section 17): `tree-impact` names three separate
// generated assets (`tree-impact-01/02/03`) so repeated Chop impacts don't
// sound like a machine gun — AudioSystem's own centralized seeded random
// picks one per trigger (see AudioAsset.js).
//
// LIVING SCENE 01 AUDIO PASS (spec section 197 — tasteful, not exhaustive):
//   CAMPFIRE  — a world-positioned LOOP, started/stopped by Cyclops Scene's
//               environment activation (see sceneSeed.js's `ambientAudio`).
//   TREE      — one local one-shot on the SAME `actionCompleted` trigger
//               that already fires Motion/Particles for a Chop impact (see
//               entities.js) — a sibling expression of the same cause, not
//               routed through Scene (spec section 24/83).
//   DOOR      — one local one-shot on Door's existing `stateChanged`
//               trigger (spec section 85) — a single shared "toggle" sound
//               for both open and close, a deliberate v0.1 scope choice
//               (see README "Cyclops Audio" for why: PresentationSystem's
//               generic response dispatch doesn't currently pass
//               previous/next state through to `visual.audio` selection,
//               and inventing that plumbing for one cosmetic distinction
//               isn't worth the added surface this milestone).
//   WATER     — one local one-shot + the Surface's own existing disturbance
//               ripple, both fired from a plain `press` response (spec
//               section 86) — clicking the water splashes it.
//   LIGHTNING — the master integration test (spec section 87-90): Scene's
//               existing `environment.lightning` binding gains a THIRD
//               response, `{system:'audio', effect:'thunder'}`, alongside
//               its existing Light + Motion responses — a layered
//               AudioEffect (crack, immediate; body, +260ms; tail, +820ms),
//               all SCREEN-space (spec section 41-43: an environment-wide
//               sky event has no single World position to attenuate from —
//               see file header note on `thunder-*` definitions below).

import { registerAudioAsset } from '../audio/AudioRegistry.js';
import { registerAudioDefinition, registerAudioEffect } from '../audio/AudioRegistry.js';

// ---- synthesis helpers ------------------------------------------------------
//
// Plain, deterministic sample math — no randomness here (the ONE random
// source Cyclops Audio uses lives in AudioSystem/AudioAsset.js's seeded
// generator, consulted only at PLAYBACK time for variant/pitch selection,
// never at buffer-generation time — see file header).

function makeBuffer(audioContext, durationSeconds, fill) {
    const sampleRate = audioContext.sampleRate;
    const length = Math.max(1, Math.floor(durationSeconds * sampleRate));
    const buffer = audioContext.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = fill(i / sampleRate, i, length);
    return buffer;
}

/** A cheap deterministic pseudo-noise sample at time `t` — NOT Math.random() (spec section 16): a fixed, non-random trig-based hash, so the exact same "noisy" buffer is generated every time regardless of when/how often it's built. */
function pseudoNoise(t, seedOffset = 0) {
    const x = Math.sin((t + seedOffset) * 12345.678) * 43758.5453;
    return (x - Math.floor(x)) * 2 - 1;
}

function decayEnvelope(tFraction, sharpness = 4) {
    return Math.exp(-sharpness * tFraction);
}

/** A short filtered-noise "crackle" grain — the basis of the campfire loop and the thunder crack/body/tail layers, differentiated only by duration/sharpness/seed. */
function noiseBurst(audioContext, durationSeconds, { sharpness = 5, seedOffset = 0, lowFreqWobble = 0 } = {}) {
    return makeBuffer(audioContext, durationSeconds, (t) => {
        const frac = t / durationSeconds;
        const wobble = lowFreqWobble ? 1 + 0.3 * Math.sin(2 * Math.PI * lowFreqWobble * t) : 1;
        return pseudoNoise(t, seedOffset) * decayEnvelope(frac, sharpness) * wobble * 0.9;
    });
}

/** A short frequency-sweep "click/creak" — used for Tree/Rock-style impacts and the Door toggle. */
function toneSweep(audioContext, durationSeconds, { startHz, endHz, seedOffset = 0 }) {
    return makeBuffer(audioContext, durationSeconds, (t) => {
        const frac = t / durationSeconds;
        const hz = startHz + (endHz - startHz) * frac;
        const tone = Math.sin(2 * Math.PI * hz * t);
        const grit = pseudoNoise(t, seedOffset) * 0.15;
        return (tone + grit) * decayEnvelope(frac, 6) * 0.8;
    });
}

// ---- assets ------------------------------------------------------------------

registerAudioAsset({ id: 'campfire-crackle-01', label: 'Campfire Crackle (loop grain)', generate: (ctx) => noiseBurst(ctx, 1.6, { sharpness: 0.6, seedOffset: 1, lowFreqWobble: 3.2 }) });

registerAudioAsset({ id: 'tree-impact-01', label: 'Tree Impact 1', generate: (ctx) => toneSweep(ctx, 0.18, { startHz: 220, endHz: 90, seedOffset: 2 }) });
registerAudioAsset({ id: 'tree-impact-02', label: 'Tree Impact 2', generate: (ctx) => toneSweep(ctx, 0.16, { startHz: 260, endHz: 100, seedOffset: 3 }) });
registerAudioAsset({ id: 'tree-impact-03', label: 'Tree Impact 3', generate: (ctx) => toneSweep(ctx, 0.2, { startHz: 200, endHz: 80, seedOffset: 4 }) });

registerAudioAsset({ id: 'door-toggle-01', label: 'Door Toggle', generate: (ctx) => toneSweep(ctx, 0.3, { startHz: 140, endHz: 60, seedOffset: 5 }) });

registerAudioAsset({ id: 'water-splash-01', label: 'Water Splash', generate: (ctx) => noiseBurst(ctx, 0.4, { sharpness: 5, seedOffset: 6 }) });

registerAudioAsset({ id: 'thunder-crack-01', label: 'Thunder Crack', generate: (ctx) => noiseBurst(ctx, 0.22, { sharpness: 7, seedOffset: 7 }) });
registerAudioAsset({ id: 'thunder-body-01', label: 'Thunder Body', generate: (ctx) => noiseBurst(ctx, 0.9, { sharpness: 1.8, seedOffset: 8, lowFreqWobble: 6 }) });
registerAudioAsset({ id: 'thunder-tail-01', label: 'Thunder Tail', generate: (ctx) => noiseBurst(ctx, 1.6, { sharpness: 0.9, seedOffset: 9, lowFreqWobble: 2.5 }) });

// ---- definitions --------------------------------------------------------------

registerAudioDefinition({
    id: 'campfire-crackle',
    label: 'Campfire (loop)',
    asset: ['campfire-crackle-01'],
    bus: 'ambient',
    space: 'world',
    volume: 0.5,
    loop: true,
    priority: 4, // decorative ambience — the first thing degraded under voice pressure (spec section 103/187)
    maxVoices: 1,
    distance: { inner: 70, outer: 360 },
});

registerAudioDefinition({
    id: 'tree-impact',
    label: 'Tree Impact',
    asset: ['tree-impact-01', 'tree-impact-02', 'tree-impact-03'], // spec section 17 — a variant set, never the same sample every hit
    bus: 'sfx',
    space: 'world',
    volume: 0.85,
    pitchVariation: [0.95, 1.08],
    priority: 6, // an important local interaction acknowledgement (spec section 103's tier 1/4)
    maxVoices: 4,
    retriggerMs: 60, // spec section 76 — rapid-repeat hygiene, not a gameplay cooldown
    distance: { inner: 50, outer: 320 },
});

registerAudioDefinition({
    id: 'door-toggle',
    label: 'Door Toggle',
    asset: ['door-toggle-01'],
    bus: 'sfx',
    space: 'world',
    volume: 0.8,
    priority: 6,
    maxVoices: 2,
    retriggerMs: 150,
    distance: { inner: 50, outer: 300 },
});

registerAudioDefinition({
    id: 'water-splash',
    label: 'Water Splash',
    asset: ['water-splash-01'],
    bus: 'sfx',
    space: 'world',
    volume: 0.75,
    pitchVariation: [0.97, 1.05],
    priority: 5,
    maxVoices: 3,
    retriggerMs: 120,
    distance: { inner: 40, outer: 260 },
});

// Thunder's three layers are deliberately `space: 'screen'` (spec section
// 41-43): Living Scene 01's Lightning is an authored ENVIRONMENT-wide sky
// event with no single World position of its own (the same reason its
// existing Light response is a global `fireLightning()` flash, never a
// positioned point light) — modelling Thunder as front/presentation audio
// is the honest choice, not an approximation of a "world" position that
// doesn't exist. Front audio never attenuates by distance and never pans
// because the Player moved (spec section 142), which is exactly right for
// "the sky just did something."
registerAudioDefinition({ id: 'thunder-crack', label: 'Thunder — Crack', asset: ['thunder-crack-01'], bus: 'sfx', space: 'screen', volume: 0.8, priority: 8 });
registerAudioDefinition({ id: 'thunder-body', label: 'Thunder — Body', asset: ['thunder-body-01'], bus: 'sfx', space: 'screen', volume: 0.7, priority: 8 });
registerAudioDefinition({ id: 'thunder-tail', label: 'Thunder — Tail', asset: ['thunder-tail-01'], bus: 'sfx', space: 'screen', volume: 0.55, priority: 7 });

// ---- effects (spec sections 56-59: one meaningful occurrence, several
// authored-delay layers, scheduled via AudioContext time by AudioSystem —
// never a JS setTimeout forest) ------------------------------------------------

registerAudioEffect({
    id: 'thunder',
    label: 'Thunder',
    layers: [
        { definitionId: 'thunder-crack', delayMs: 0 },
        { definitionId: 'thunder-body', delayMs: 260 },
        { definitionId: 'thunder-tail', delayMs: 820 },
    ],
});
