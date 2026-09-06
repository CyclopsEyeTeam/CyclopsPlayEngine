// SceneRegistry — a runtime catalog of SceneDefinitions, the exact same
// pattern as SurfaceRegistry.js (Cyclops Surface), EmitterRegistry.js
// (Cyclops Particles), AssetRegistry.js (Cyclops Art) and
// MotionClipRegistry.js (Cyclops Motion). Content authors a SceneDefinition
// once (see src/content/sceneSeed.js) and refers to it everywhere else by a
// plain string id — SceneSystem never imports a specific definition's data
// directly, and neither does anything else.

import { isValidSceneDefinition, normalizeSceneDefinition } from './SceneDefinition.js';

const definitions = new Map();

/** Register (or overwrite) a definition by its own `id`. Always stores the NORMALIZED form (see SceneDefinition.js) so every later reader gets already-safe data. */
export function registerSceneDefinition(definition) {
    if (!isValidSceneDefinition(definition)) {
        console.warn('SceneRegistry: refusing to register an invalid scene definition', definition);
        return;
    }
    definitions.set(definition.id, normalizeSceneDefinition(definition));
}

export function getSceneDefinition(id) {
    return definitions.get(id) ?? null;
}

export function listSceneDefinitions() {
    return [...definitions.values()];
}

export function clearSceneDefinitions() {
    definitions.clear();
}
