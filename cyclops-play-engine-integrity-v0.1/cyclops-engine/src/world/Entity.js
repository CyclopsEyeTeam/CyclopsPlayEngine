// Entity — a generic, composable "thing" in the world.
//
// Cyclops does NOT use class inheritance to model game objects
// (no `Tree extends ResourceNode`). An entity is plain data: an id,
// a content-defined `type` string (used only by content and rendering,
// never branched on inside engine systems), a position, a state string,
// a set of tags, and a bag of components.
//
// Components are plain objects/values keyed by name, e.g.:
//   components.renderable = { shape: 'circle', color: '#4caf50', radius: 10 }
//   components.collision  = { blocksMovement: true }
//   components.interactable = {} // marker, tags carry the real meaning
//   components.resource   = { item: 'log', amount: 1 }
//   components.capabilities = new Set(['move', 'chop', ...])
//
// This is intentionally not a full ECS with archetypes/query compilation —
// just practical composition that's easy to read and extend.

let nextEntityId = 1;

export function createEntity({
    type,
    position = { x: 0, y: 0 },
    orientation = 0,
    state = 'DEFAULT',
    tags = [],
    components = {},
    id = null,
} = {}) {
    return {
        id: id ?? `e${nextEntityId++}`,
        type,
        position: { x: position.x, y: position.y },
        // Authoritative 2D planar angle (radians). Motion may express a
        // temporary relative rotation, but physical orientation belongs to
        // World beside position and is deliberately not a Transform tree.
        orientation: Number.isFinite(orientation) ? orientation : 0,
        state,
        tags: new Set(tags),
        components,
    };
}

export function hasTag(entity, tag) {
    return entity.tags.has(tag);
}

export function hasComponent(entity, name) {
    return Object.prototype.hasOwnProperty.call(entity.components, name);
}

export function getComponent(entity, name) {
    return entity.components[name];
}

export function distanceBetween(a, b) {
    const dx = a.position.x - b.position.x;
    const dy = a.position.y - b.position.y;
    return Math.sqrt(dx * dx + dy * dy);
}
