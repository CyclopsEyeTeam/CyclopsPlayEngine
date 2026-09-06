// EmitterRegistry — a runtime catalog of EmitterDefinitions, the exact same
// pattern as AssetRegistry.js (Cyclops Art) and MotionClipRegistry.js
// (Cyclops Motion). Content authors an EmitterDefinition once (see
// src/content/particleSeed.js) and refers to it everywhere else by a plain
// string id (`visual.particles: 'tree-leaf-burst'`, an EmitterInstance's
// `emitter.definitionId`) — ParticleSystem/PresentationSystem never import
// a specific definition's data directly.

import { isValidEmitterDefinition, normalizeEmitterDefinition } from './EmitterDefinition.js?v=particle-authoring-3';

const definitions = new Map();
const authoredDefinitions = new Map();

/** Register (or overwrite) a definition by its own `id`. Always stores the NORMALIZED form (see EmitterDefinition.js) so every later reader gets already-safe data. */
export function registerEmitterDefinition(definition) {
    if (!isValidEmitterDefinition(definition)) {
        console.warn('EmitterRegistry: refusing to register an invalid emitter definition', definition);
        return;
    }
    definitions.set(definition.id, normalizeEmitterDefinition(definition));
}

/** Map-authored assets share the runtime shape but remain distinguishable
 * from the built-in catalog, so changing maps cannot make a stale custom
 * asset satisfy a missing reference in an unrelated World. */
export function registerAuthoredEmitterDefinition(definition) {
    if (!isValidEmitterDefinition(definition)) {
        console.warn('EmitterRegistry: refusing to register an invalid authored emitter definition', definition);
        return;
    }
    authoredDefinitions.set(definition.id, normalizeEmitterDefinition(definition));
}

/** Replace the active Map-authored catalog as one operation.
 *
 * Authored definitions belong to the currently loaded Map, not to process
 * history. Clearing before registration keeps dropdown discovery honest
 * after load and after undoing creation, while runtime resolution remains
 * scoped to the World via getEmitterDefinitionForWorld().
 */
export function setAuthoredEmitterDefinitions(nextDefinitions = []) {
    authoredDefinitions.clear();
    for (const definition of nextDefinitions) registerAuthoredEmitterDefinition(definition);
    return [...authoredDefinitions.values()];
}

export function getEmitterDefinition(id) {
    return authoredDefinitions.get(id) ?? definitions.get(id) ?? null;
}

/** Resolve against one World's authored asset set, then built-ins only. */
export function getEmitterDefinitionForWorld(world, id) {
    const local = world?.particleDefinitions?.find((definition) => definition.id === id);
    return local ?? definitions.get(id) ?? null;
}

export function listEmitterDefinitions() {
    return [...definitions.values(), ...authoredDefinitions.values().filter((definition) => !definitions.has(definition.id))];
}

export function clearEmitterDefinitions() {
    definitions.clear();
    authoredDefinitions.clear();
}
