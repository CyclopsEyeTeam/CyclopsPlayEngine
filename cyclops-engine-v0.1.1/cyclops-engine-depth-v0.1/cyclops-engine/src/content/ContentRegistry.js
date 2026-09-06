// ContentRegistry — a catalog of placeable content DEFINITIONS.
//
// This exists so a creation tool (Cyclops Map) can discover "what entities
// can I place in a world?" from data, instead of a tool hard-coding
// `['Tree', 'Rock', 'Door', 'Chest']` in its own source. Content registers
// itself here once (see the bottom of src/content/entities.js); Cyclops Map
// never imports Tree/Rock/Door/Chest by name — it only ever asks this
// registry "what's registered" and "give me one of these."
//
// A registered definition is intentionally small:
//   {
//     id,          // matches the entity's `type` string exactly — this is
//                   // also the "definition" field used in map/save data
//                   // (src/content/MapSerializer.js), so an instance always
//                   // knows which definition it came from.
//     label,       // human-readable, for a palette button
//     category,    // 'entity' (normal placeable content) or 'special'
//                   // (exists exactly once per world, e.g. the Player —
//                   // not offered in an entity-placement palette)
//     create(position, id, params) => Entity   // build ONE instance
//     extractParams(entity) => object|undefined  // the reverse of `create`'s
//                   // `params` — only definitions whose instances carry
//                   // extra creation data (e.g. a Ground Item's itemId/
//                   // amount) need to implement this.
//   }
//
// This is deliberately NOT "entity definitions" in the fuller sense Cyclops
// Entity (a future, separate tool — see README "Future Cyclops tools") will
// eventually own: capabilities, requirements, and visual/interaction rules
// still live entirely in src/content/entities.js and interactions.js. This
// registry is just the index that makes those existing factories
// discoverable and instantiable generically, for placement purposes.

const definitions = new Map();

/** @param {{id:string,label:string,category?:string,create:Function,extractParams?:Function}} definition */
export function registerEntityDefinition(definition) {
    definitions.set(definition.id, definition);
}

export function getEntityDefinition(id) {
    return definitions.get(id) ?? null;
}

/** All registered definitions, optionally filtered by category (e.g. 'entity' for a placement palette). */
export function listEntityDefinitions(category = null) {
    const all = [...definitions.values()];
    return category ? all.filter((d) => d.category === category) : all;
}
