// Entity — a generic, composable "thing" in the Ethereal world.
//
// Plain data, no inheritance: an id, a content-defined `type` string
// (branched on only by content, never by engine systems), one canonical
// Transform, a state string, tags, and a bag of components.
//
// JSON discipline: `tags` is a plain array everywhere, including at
// runtime. The authored-data boundary must never need to convert a Set.

let nextEntityId = 1;

/** Reset the session id counter (tests only — keeps ids deterministic). */
export function resetEntityIds() {
    nextEntityId = 1;
}

export function createEntity({
    type,
    transform = { position: { x: 0, y: 0, z: 0 }, yaw: 0, scale: 1 },
    state = 'DEFAULT',
    tags = [],
    components = {},
    id = null,
} = {}) {
    return {
        id: id ?? `e${nextEntityId++}`,
        type,
        transform: {
            position: { x: transform.position.x, y: transform.position.y, z: transform.position.z },
            yaw: transform.yaw,
            scale: transform.scale,
        },
        state,
        tags: [...tags],
        components,
    };
}

export function hasTag(entity, tag) {
    return entity.tags.includes(tag);
}

export function hasComponent(entity, name) {
    return Object.prototype.hasOwnProperty.call(entity.components, name);
}

export function getComponent(entity, name) {
    return entity.components[name];
}

/** 3D Euclidean distance between entity origins. */
export function distanceBetween(a, b) {
    const dx = a.transform.position.x - b.transform.position.x;
    const dy = a.transform.position.y - b.transform.position.y;
    const dz = a.transform.position.z - b.transform.position.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
}
