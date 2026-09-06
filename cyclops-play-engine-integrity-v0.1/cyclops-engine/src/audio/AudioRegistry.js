// AudioRegistry — a runtime catalog of AudioAssets, AudioDefinitions, and
// AudioEffects, the exact same pattern as EmitterRegistry.js/
// SurfaceRegistry.js/SceneRegistry.js (MILESTONE: CYCLOPS AUDIO v0.1).
// Content registers each once (see src/content/audioSeed.js) and refers to
// it everywhere else by a plain string id — Scene bindings
// (`{system:'audio', effect:'thunder'}`), Presentation responses
// (`visual.audio: 'tree-impact'`), and AudioSystem itself never import a
// specific definition's data directly.
//
// DISCOVERABLE BY DESIGN (spec sections 126/127: "Audio must expose enough
// registry metadata that a future dropdown can discover available Audio
// effects/definitions... without hard-coded UI lists"): `listAudioDefinitions`/
// `listAudioEffects` return plain, already-normalized data — id, label,
// bus, space — everything a future Scene binding editor or Map Inspector
// needs to populate a dropdown, and nothing more (spec section 127: "Do not
// expose internal Web Audio nodes to authoring UI" — this file has never
// heard of an AudioContext).

import { isValidAudioAsset, normalizeAudioAsset } from './AudioAsset.js';
import { isValidAudioDefinition, normalizeAudioDefinition } from './AudioDefinition.js';
import { isValidAudioEffect, normalizeAudioEffect } from './AudioEffect.js';

const assets = new Map();
const definitions = new Map();
const effects = new Map();

export function registerAudioAsset(asset) {
    if (!isValidAudioAsset(asset)) {
        console.warn('AudioRegistry: refusing to register an invalid audio asset', asset);
        return;
    }
    assets.set(asset.id, normalizeAudioAsset(asset));
}

export function getAudioAsset(id) {
    return assets.get(id) ?? null;
}

export function registerAudioDefinition(definition) {
    if (!isValidAudioDefinition(definition)) {
        console.warn('AudioRegistry: refusing to register an invalid audio definition', definition);
        return;
    }
    definitions.set(definition.id, normalizeAudioDefinition(definition));
}

export function getAudioDefinition(id) {
    return definitions.get(id) ?? null;
}

export function listAudioDefinitions() {
    return [...definitions.values()];
}

export function registerAudioEffect(effect) {
    if (!isValidAudioEffect(effect)) {
        console.warn('AudioRegistry: refusing to register an invalid audio effect', effect);
        return;
    }
    effects.set(effect.id, normalizeAudioEffect(effect));
}

export function getAudioEffect(id) {
    return effects.get(id) ?? null;
}

export function listAudioEffects() {
    return [...effects.values()];
}

/** Everything a future authoring dropdown needs to offer `system: 'audio'` responses (spec section 126/127) — ids + labels only, from both effects and plain definitions, never internal playback state. */
export function listAudioTargets() {
    return [
        ...listAudioEffects().map((e) => ({ id: e.id, label: e.label, kind: 'effect' })),
        ...listAudioDefinitions().map((d) => ({ id: d.id, label: d.label, kind: 'definition', bus: d.bus, space: d.space })),
    ];
}

export function clearAudioRegistry() {
    assets.clear();
    definitions.clear();
    effects.clear();
}
