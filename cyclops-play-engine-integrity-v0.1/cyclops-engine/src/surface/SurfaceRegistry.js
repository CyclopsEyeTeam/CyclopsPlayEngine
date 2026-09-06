// SurfaceRegistry — a runtime catalog of SurfaceDefinitions, the exact same
// pattern as AssetRegistry.js (Cyclops Art), MotionClipRegistry.js (Cyclops
// Motion) and EmitterRegistry.js (Cyclops Particles). Content authors a
// SurfaceDefinition once (see src/content/surfaceSeed.js) and refers to it
// everywhere else by a plain string id (a placed SurfaceInstance's
// `surface.definitionId`) — ReflectionSystem/CanvasRenderer never import a
// specific definition's data directly.

import { isValidSurfaceDefinition, normalizeSurfaceDefinition } from './SurfaceDefinition.js?v=reflection-v0-6';

const definitions = new Map();

/** Register (or overwrite) a definition by its own `id`. Always stores the NORMALIZED form (see SurfaceDefinition.js) so every later reader gets already-safe data. */
export function registerSurfaceDefinition(definition) {
    if (!isValidSurfaceDefinition(definition)) {
        console.warn('SurfaceRegistry: refusing to register an invalid surface definition', definition);
        return;
    }
    definitions.set(definition.id, normalizeSurfaceDefinition(definition));
}

export function getSurfaceDefinition(id) {
    return definitions.get(id) ?? null;
}

export function listSurfaceDefinitions() {
    return [...definitions.values()];
}

export function clearSurfaceDefinitions() {
    definitions.clear();
}
