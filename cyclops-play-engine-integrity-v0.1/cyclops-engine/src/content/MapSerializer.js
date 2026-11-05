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
// definition/id/position/orientation/initialState/params. Nothing here ever serializes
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
import { createPlayer } from './entities.js?v=geometry-maps-1';
// Cyclops Integrity (this milestone): registering a map's own authored
// SceneDefinition override on load (see World.js's `sceneDefinition` field)
// is the ONE extra step needed for Scene bindings edited through Cyclops
// Map's Scene panel to survive SAVE -> RELOAD -> PLAY like every other
// authored property — SceneRegistry is a plain sibling module (the exact
// same "no circular dependency" relationship SceneSystem.js already has
// with it), never a runtime concern this file otherwise has any business
// knowing about.
import { GeometrySpace } from '../space/GeometrySpace.js';
import { registerSceneDefinition } from '../scene/SceneRegistry.js';
import { setAuthoredEmitterDefinitions } from '../particles/EmitterRegistry.js?v=particle-authoring-3';
import { normalizeEmitterDefinition } from '../particles/EmitterDefinition.js?v=particle-authoring-3';
import { normalizeManaicDefinition } from '../manaic/ManaicDefinition.js?v=propagation-v0-1';
import { normalizeEyePerformanceDefinition } from '../eye/EyePerformanceDefinition.js?v=eye-semantic-v0-2';
import { setAuthoredCompoundDefinitions } from './CompoundRegistry.js?v=production-authoring-1';
import { setAuthoredMotionClips } from '../motion/MotionClipRegistry.js?v=production-authoring-1';
import { normalizeMoveNetworkDefinition } from '../move-network/MoveNetworkDefinition.js?v=true-inclined-service-ramp-v1-1';
import { normalizeWorldMomentDefinitions } from '../world-moment/WorldMomentDefinition.js';

export const MAP_FORMAT_VERSION = 1;

/** Install only authored particle assets from the shared MapData boundary. */
export function installParticleDefinitions(world, definitions = []) {
    world.particleDefinitions = definitions
        .filter((definition) => definition && typeof definition.id === 'string' && definition.id)
        .map((definition) => normalizeEmitterDefinition(structuredClone(definition)));
    setAuthoredEmitterDefinitions(world.particleDefinitions);
    return world.particleDefinitions;
}

export function installCompoundDefinitions(world, definitions = []) {
    world.compoundDefinitions = definitions.map((definition) => structuredClone(definition));
    setAuthoredCompoundDefinitions(world.compoundDefinitions);
    return world.compoundDefinitions;
}

export function installMotionClips(world, clips = []) {
    world.motionClips = clips.map((clip) => structuredClone(clip));
    setAuthoredMotionClips(world.motionClips);
    return world.motionClips;
}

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
        // Legacy content retains its byte shape at the implicit horizontal
        // default. A non-zero angle is authored World truth and crosses the
        // same interchange boundary as position.
        if (Number.isFinite(entity.orientation) && entity.orientation !== 0) {
            entry.orientation = entity.orientation;
        }
        const params = definition?.extractParams?.(entity);
        if (params) entry.params = params;
        entities.push(entry);
    }

    const compoundDefinitions = (world.compoundDefinitions ?? []).map((definition) => structuredClone(definition));
    const motionClips = (world.motionClips ?? []).map((clip) => structuredClone(clip));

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
        // Cyclops Integrity (this milestone): this map's OWN authored
        // override of that Scene's bindings/cooldowns (see World.js's
        // `sceneDefinition` field) — absent (null) for a map that has never
        // had its Scene edited in Cyclops Map, in which case SceneRegistry's
        // code-seeded definition is used as-is (zero effect on any map
        // saved before this milestone).
        sceneDefinition: world.sceneDefinition ?? null,
        // Optional authored particle assets travel with the same MapData
        // interchange used by PLAY and Zilo. Runtime emitters, pool slots,
        // seeds-in-flight and live particles are deliberately absent.
        particleDefinitions: (world.particleDefinitions ?? []).map((definition) => structuredClone(definition)),
        // Authored rules/capabilities only. Impulses and temporary response
        // state exist exclusively inside a live Play/Zilo session.
        manaicDefinition: world.manaicDefinition ? structuredClone(world.manaicDefinition) : null,
        // Optional authored Eye semantic rules only. Present performance
        // instances, winners, playheads and source traces are session state.
        eyePerformanceDefinition: world.eyePerformanceDefinition ? structuredClone(world.eyePerformanceDefinition) : null,
        // Preserve legacy byte shape when a map has no portable authoring
        // assets. New maps carry only the authored definitions they use;
        // runtime registries and playheads remain absent.
        ...(compoundDefinitions.length > 0 ? { compoundDefinitions } : {}),
        ...(motionClips.length > 0 ? { motionClips } : {}),
        // Move Network owns authored relationship/availability only. Current
        // move, observed phase, route cursor and preview history stay in the
        // disposable Play session and therefore never cross this boundary.
        ...(world.moveNetworkDefinition
            ? { moveNetworkDefinition: structuredClone(world.moveNetworkDefinition) }
            : {}),
        // R3 world-moment definitions are authored rules only; pending
        // moments and their timers never cross this boundary. Absent when
        // empty so legacy maps keep their exact byte shape.
        ...(world.worldMomentDefinitions?.length
            ? { worldMomentDefinitions: structuredClone(world.worldMomentDefinitions) }
            : {}),
        compounds: world.compounds.map((instance) => ({
            id: instance.id,
            definitionId: instance.definitionId,
            anchor: { x: instance.anchor.x, y: instance.anchor.y },
            childIds: instance.childIds.slice(),
        })),
        // A geometry map's room is authored data the space never changes:
        // written back as the same object it was loaded from. Tile maps carry
        // no `space` key, so their byte shape is untouched.
        ...(world.spaceDefinition ? { space: world.spaceDefinition } : {}),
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

    const isGeometry = mapData.space?.kind === 'geometry';
    let world;
    if (isGeometry) {
        // The tile grid covers the room's footprint (1 tile = 1 m, ceil of the
        // far corner; geometry maps author the room in the positive quadrant,
        // so px and metres share one origin). Every tile is stone.
        const footprint = mapData.space.room.space.footprint;
        const width = Math.ceil(Math.max(...footprint.map((p) => p[0])));
        const height = Math.ceil(Math.max(...footprint.map((p) => p[1])));
        world = new World(width, height, null, Array.from({ length: height }, () => Array(width).fill('stone')));
        // The space must be in place before any entity (the player too) is
        // spawned, so that attach() runs for each.
        world.space = new GeometrySpace(mapData.space.room, world);
        world.spaceDefinition = mapData.space;
    } else {
        const tileKinds = mapData.tiles.map((row) => row.map((kind) => (kind in TILE_KINDS ? kind : DEFAULT_TILE_KIND)));
        world = new World(mapData.size.width, mapData.size.height, null, tileKinds);
    }

    for (const entry of mapData.entities) {
        const definition = getEntityDefinition(entry.definition);
        if (!definition) {
            console.warn(`[MapSerializer] unknown content definition "${entry.definition}", skipping entity "${entry.id}"`);
            continue;
        }
        const entity = definition.create(entry.position, entry.id, entry.params);
        entity.orientation = Number.isFinite(entry.orientation) ? entry.orientation : 0;
        if (entry.initialState) entity.state = entry.initialState;
        world.spawnEntity(entity);
    }

    const player = createPlayer(mapData.playerSpawn ?? { x: TILE_SIZE * 1.5, y: TILE_SIZE * 1.5 });
    world.spawnEntity(player);

    // Cyclops Scene: carry the map's optional sceneId onto the live World —
    // see World.js's own field for why this never affects simulation.
    world.sceneId = mapData.sceneId ?? null;

    // Cyclops Integrity: carry this map's own authored Scene override (if
    // any) onto the live World, AND re-register it into SceneRegistry right
    // now — before anything (Cyclops Map's PLAY, or this very editor world)
    // ever calls SceneSystem.enter(world.sceneId) — so it resolves to the
    // freshly-loaded, author-edited bindings rather than SceneRegistry's
    // stale in-memory entry from a previous map/session. Registering here
    // (not lazily at PLAY time) is what makes a saved override visible to
    // Cyclops Map's own Scene panel immediately after a reload too, with no
    // separate "apply" step.
    world.sceneDefinition = mapData.sceneDefinition ?? null;
    if (world.sceneDefinition) registerSceneDefinition(world.sceneDefinition);

    // Legacy maps simply have no authored definitions and keep using the
    // code-registered catalog. New definitions extend that catalog through
    // the same normalized runtime shape—there is no editor-only particle
    // format and no second conversion step at PLAY time.
    installParticleDefinitions(world, mapData.particleDefinitions ?? []);
    installCompoundDefinitions(world, mapData.compoundDefinitions ?? []);
    installMotionClips(world, mapData.motionClips ?? []);

    // Optional for legacy maps. Normalization makes hand-edited interchange
    // data safe while retaining one shared runtime/authored shape.
    world.manaicDefinition = normalizeManaicDefinition(mapData.manaicDefinition ?? null);

    // Optional for legacy maps. The same authored definition is consumed by
    // Map PLAY and Zilo; live Eye performance state begins empty each time.
    world.eyePerformanceDefinition = normalizeEyePerformanceDefinition(mapData.eyePerformanceDefinition ?? null);

    // Optional for legacy maps. A network reuses Scene/Motion references;
    // normalization does not install another animation or event registry.
    world.moveNetworkDefinition = normalizeMoveNetworkDefinition(mapData.moveNetworkDefinition ?? null);

    // Optional for legacy maps. Invalid definitions are dropped whole and
    // reported; AuthoringReferenceValidator reports them before PLAY.
    world.worldMomentDefinitions = normalizeWorldMomentDefinitions(mapData.worldMomentDefinitions ?? null);

    // Arrangement metadata is deliberately rebuilt only after all ordinary
    // children exist. Drop stale child references rather than inventing
    // opaque placeholder entities for damaged/old map data.
    world.compounds = (mapData.compounds ?? [])
        .map((instance) => ({
            id: instance.id,
            definitionId: instance.definitionId,
            anchor: { x: instance.anchor.x, y: instance.anchor.y },
            childIds: instance.childIds.filter((id) => world.getEntity(id)),
        }))
        .filter((instance) => instance.id && instance.definitionId && instance.childIds.length > 0);

    return { world, player };
}
