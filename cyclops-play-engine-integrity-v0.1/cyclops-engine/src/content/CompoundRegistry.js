// CompoundRegistry — the smallest reusable-arrangement seam.
//
// A CompoundDefinition names ordinary ContentRegistry entity definitions and
// their local offsets from an anchor. A placed CompoundInstance is only
// authored metadata ({ id, definitionId, anchor, childIds }); its children
// remain genuine Entities and every existing system continues to interpret
// them independently. This intentionally has no nesting, inheritance,
// overrides, rotation, scale, renderer path, or runtime update loop.

import { getEntityDefinition } from './ContentRegistry.js';

const definitions = new Map();
const authoredDefinitionIds = new Set();

export function registerCompoundDefinition(definition) {
    if (!definition?.id || !definition?.label || !Array.isArray(definition.children) || definition.children.length === 0) {
        throw new Error('A CompoundDefinition needs id, label, and at least one child');
    }
    const keys = new Set();
    for (const child of definition.children) {
        if (!child?.key || keys.has(child.key)) throw new Error(`Compound "${definition.id}" has a missing or duplicate child key`);
        keys.add(child.key);
    }
    definitions.set(definition.id, definition);
}

export function getCompoundDefinition(id) {
    return definitions.get(id) ?? null;
}

export function listCompoundDefinitions() {
    return [...definitions.values()];
}

/**
 * Replace only the Map-authored portion of the catalog. Code-registered
 * production definitions remain untouched. This is the same scoped catalog
 * rule used by Map-authored ParticleDefinitions: a loaded Map may carry its
 * own reusable arrangements without turning runtime compound instances into
 * opaque editor objects.
 */
export function setAuthoredCompoundDefinitions(nextDefinitions = []) {
    for (const id of authoredDefinitionIds) definitions.delete(id);
    authoredDefinitionIds.clear();

    for (const source of nextDefinitions) {
        if (!source?.id || definitions.has(source.id)) {
            if (source?.id && definitions.has(source.id)) {
                console.warn(`CompoundRegistry: authored definition "${source.id}" conflicts with registered content and was ignored`);
            }
            continue;
        }
        const definition = structuredClone(source);
        registerCompoundDefinition(definition);
        authoredDefinitionIds.add(definition.id);
    }
}

export function compoundForChild(world, childId) {
    return world.compounds.find((instance) => instance.childIds.includes(childId)) ?? null;
}

export function createCompoundInstance(definitionId, instanceId, anchor) {
    const definition = getCompoundDefinition(definitionId);
    if (!definition) throw new Error(`Unknown CompoundDefinition "${definitionId}"`);

    const entities = definition.children.map((child) => {
        const entityDefinition = getEntityDefinition(child.definition);
        if (!entityDefinition) throw new Error(`Compound "${definition.id}" references unknown entity definition "${child.definition}"`);
        const params = typeof child.params === 'function'
            ? child.params({ instanceId, child })
            : resolveAuthoredParams(child.params ?? {}, instanceId);
        const entity = entityDefinition.create({
            x: anchor.x + child.offset.x,
            y: anchor.y + child.offset.y,
        }, `${instanceId}--${child.key}`, params);
        if (child.initialState) entity.state = child.initialState;
        return entity;
    });

    return {
        instance: {
            id: instanceId,
            definitionId,
            anchor: { x: anchor.x, y: anchor.y },
            childIds: entities.map((entity) => entity.id),
        },
        entities,
    };
}

function resolveAuthoredParams(value, instanceId) {
    if (value === '$instanceId') return instanceId;
    if (Array.isArray(value)) return value.map((entry) => resolveAuthoredParams(entry, instanceId));
    if (value && typeof value === 'object') {
        return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, resolveAuthoredParams(entry, instanceId)]));
    }
    return value;
}
