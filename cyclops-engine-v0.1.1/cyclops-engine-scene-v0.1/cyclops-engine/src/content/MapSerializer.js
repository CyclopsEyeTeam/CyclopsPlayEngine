// MapSerializer — the ONE place Cyclops's live World/Entity objects and a
// plain, saveable JSON map representation meet.
//
// This is deliberately thin. Per Cyclops Map's foundational principle
// ("edits the world Cyclops actually runs," not an editor-only format that
// gets converted later), there is no separate "editor world model" — a
// World built by `buildWorldFromMapData` is a completely normal World, the
// exact same class Engine/ActionSystem/CanvasRenderer already work with.
// This file only ever converts BETWEEN that live representation and a
// plain-data snapshot of it, for three (and only three) reasons: saving to
// disk/localStorage, loading from either, and giving PLAY mode its own
// runtime instance to mutate without touching the authored world (see
// src/map/PlayMode.js) — never as a permanent "shape" content lives in.
//
// What gets saved is AUTHORED TRUTH ONLY: tile kinds, and each entity's
// definition/id/position/initialState/params. Nothing here ever serializes
// runtime garbage — no ActionInstances, no hover/selection, no in-flight
// presentation responses, no scheduled timers. Those don't exist on World
// itself (World only carries a `_timers` list, deliberately left out of
// serialization below) or live entirely outside World already.
//
// Instance vs. definition (spec section 12): a saved entity entry is an
// INSTANCE — where it is, which definition made it, its starting state,
// and (rarely) a little construction data a definition can't invent on its
// own (a Ground Item's item id/amount). It is never a copy of the
// definition's own rules (tags, components, capabilities) — those still
// live only in src/content/entities.js, read fresh through
// ContentRegistry every time an instance is (re)built.

import { World, TILE_SIZE, TILE_KINDS, DEFAULT_TILE_KIND } from '../world/World.js';
import { getEntityDefinition } from './ContentRegistry.js';
import { createPlayer } from './entities.js';

export const MAP_FORMAT_VERSION = 1;

/**
 * Snapshot a live World into a plain, JSON-safe MapData object.
 * @param {World} world
 * @returns {object} MapData
 */
export function serializeWorld(world) {
    const tiles = [];
    for (let ty = 0; ty < world.heightTiles; ty++) {
        tiles.push(world.tileKinds[ty].slice());
    }

    const entities = [];
    let playerSpawn = null;

    for (const entity of world.allEntities()) {
        if (entity.type === 'player') {
            // The Player isn't a palette-placeable instance (there's always
            // exactly one) — it's carried as a spawn point instead, derived
            // straight from wherever the live entity currently sits. This
            // is also how dragging the Player in the editor "just works":
            // there's no separate playerSpawn bookkeeping to keep in sync.
            playerSpawn = { x: entity.position.x, y: entity.position.y };
            continue;
        }

        const definition = getEntityDefinition(entity.type);
        const entry = {
            definition: entity.type,
            id: entity.id,
            position: { x: entity.position.x, y: entity.position.y },
            initialState: entity.state,
        };
        const params = definition?.extractParams?.(entity);
        if (params) entry.params = params;
        entities.push(entry);
    }

    return {
        formatVersion: MAP_FORMAT_VERSION,
        size: { width: world.widthTiles, height: world.heightTiles },
        tiles,
        playerSpawn: playerSpawn ?? { x: TILE_SIZE * 1.5, y: TILE_SIZE * 1.5 },
        entities,
        // Cyclops Scene (this milestone): a plain, optional string — which
        // registered SceneDefinition (if any) this map is meant to run
        // alongside. Absent on every map saved before this milestone
        // (reads back as undefined -> null below), so no existing saved map
        // or test fixture is affected.
        sceneId: world.sceneId ?? null,
    };
}

/**
 * Build a fresh, live World (+ its Player entity) from MapData. Used for
 * both "open this map in the editor" and "start a Play session from
 * whatever's currently authored" — the same function either way, because
 * there's exactly one way Cyclops turns map data into a runnable world.
 * @param {object} mapData
 * @returns {{ world: World, player: object }}
 */
export function buildWorldFromMapData(mapData) {
    if (mapData.formatVersion !== MAP_FORMAT_VERSION) {
        // Only formatVersion 1 exists so far (spec section 15: establish the
        // field now, don't build migration machinery for versions that
        // don't exist yet). Load it anyway on a best-effort basis rather
        // than refusing outright.
        console.warn(`[MapSerializer] loading map with formatVersion ${mapData.formatVersion}, expected ${MAP_FORMAT_VERSION}`);
    }

    const tileKinds = mapData.tiles.map((row) => row.map((kind) => (kind in TILE_KINDS ? kind : DEFAULT_TILE_KIND)));
    const world = new World(mapData.size.width, mapData.size.height, null, tileKinds);

    for (const entry of mapData.entities) {
        const definition = getEntityDefinition(entry.definition);
        if (!definition) {
            console.warn(`[MapSerializer] unknown content definition "${entry.definition}", skipping entity "${entry.id}"`);
            continue;
        }
        const entity = definition.create(entry.position, entry.id, entry.params);
        if (entry.initialState) entity.state = entry.initialState;
        world.spawnEntity(entity);
    }

    const player = createPlayer(mapData.playerSpawn ?? { x: TILE_SIZE * 1.5, y: TILE_SIZE * 1.5 });
    world.spawnEntity(player);

    // Cyclops Scene: carry the map's optional sceneId onto the live World —
    // see World.js's own field for why this never affects simulation.
    world.sceneId = mapData.sceneId ?? null;

    return { world, player };
}
