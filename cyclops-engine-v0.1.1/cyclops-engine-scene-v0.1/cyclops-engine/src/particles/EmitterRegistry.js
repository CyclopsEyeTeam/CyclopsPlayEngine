// EmitterRegistry — a runtime catalog of EmitterDefinitions, the exact same
// pattern as AssetRegistry.js (Cyclops Art) and MotionClipRegistry.js
// (Cyclops Motion). Content authors an EmitterDefinition once (see
// src/content/particleSeed.js) and refers to it everywhere else by a plain
// string id (`visual.particles: 'tree-leaf-burst'`, an EmitterInstance's
// `emitter.definitionId`) — ParticleSystem/PresentationSystem never import
// a specific definition's data directly.

import { isValidEmitterDefinition, normalizeEmitterDefinition } from './EmitterDefinition.js';

const definitions = new Map();

/** Register (or overwrite) a definition by its own `id`. Always stores the NORMALIZED form (see EmitterDefinition.js) so every later reader gets already-safe data. */
export function registerEmitterDefinition(definition) {
    if (!isValidEmitterDefinition(definition)) {
        console.warn('EmitterRegistry: refusing to register an invalid emitter definition', definition);
        return;
    }
    definitions.set(definition.id, normalizeEmitterDefinition(definition));
}

export function getEmitterDefinition(id) {
    return definitions.get(id) ?? null;
}

export function listEmitterDefinitions() {
    return [...definitions.values()];
}

export function clearEmitterDefinitions() {
    definitions.clear();
}
