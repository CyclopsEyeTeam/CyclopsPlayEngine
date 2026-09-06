// sceneSeed.js — Cyclops Scene v0.1's one showcase content piece: "Living
// Scene 01," a small forest clearing.
//
// Same discipline as every other *Seed.js file in this directory
// (surfaceSeed.js, particleSeed.js, lightSeed.js, willowSeed.js): this is
// CONTENT, not engine code. `createLivingScene01World()` builds a real World
// out of nothing but the SAME entity factories testWorld.js already uses
// (createPlayer/createTree/createRock/createDoor, plus this milestone's own
// createLight/createEmitter/createSurface/createWillow) — Cyclops Scene adds
// no new entity types and no new World-construction mechanism. The
// SceneDefinition registered at the bottom is the ONLY genuinely new piece:
// a small set of authored event bindings over content that already exists.
//
// LAYOUT: a bordered clearing split by one interior wall with a single
// door gap (the exact same divider/door pattern testWorld.js already
// established) — a main clearing (campfire, water, rock, the player's
// spawn, a cool ambient wash) and a small tree grove behind the door
// (several Trees + one Willow for Depth-layered scenery).
//
// ENVIRONMENT (spec's deliberately small v0.1 concept): the campfire's own
// warm Light and its ember Emitter are authored OFF in the map data itself
// and are the two entities Living Scene 01's SceneDefinition names in its
// `environment` — so entering the Scene is what visibly brings the
// clearing to life (campfire lit, embers rising), not merely opening the
// World. The cool ambient wash (`ambient-light-1`) is ordinary always-on
// base scenery, authored ON like any other placed Light, and is NOT part of
// Scene's environment section — proving Scene's environment activation is
// a small, additive convenience over the existing on/off convention, never
// the only way lighting can exist in a Scene's World.
//
// LIGHTNING BINDING (spec's central worked example, "BIND THE CAUSE AS HIGH
// AS NECESSARY"): `environment.lightning` binds directly to exactly TWO
// systems — Light (an authored flash) and Motion (a wind-gust MotionClip on
// every entity tagged `reactsToWind`, i.e. the grove's Trees). It
// deliberately does NOT bind Surface/Reflection: Water's own
// `reflectionTint` response to a Light flash already happens for free
// through ReflectionSystem's existing `lightSystem.sampleAt` seam (proven
// by the Surface/Reflection milestone's own "TEST F: Lightning + Water") —
// a real, already-working downstream EXPRESSION of the SAME Light cause,
// with zero additional Scene binding. This is the concrete demonstration of
// Hard Invariant 19: bind the cause, let the systems propagate the
// consequences.
//
// The wind-gust Motion response reuses the existing `willow-impact`
// MotionClip (see willowSeed.js) UNCHANGED — a MotionClip drives only
// generic PresentationState channels (offsetX/offsetY/rotation/...), never
// anything asset-specific, so playing it on a Tree is exactly as valid as
// playing it on the Willow it was first authored for. Cyclops Scene adds no
// new MotionClip of its own.

import { World, TILE_SIZE } from '../world/World.js';
import { createPlayer, createTree, createRock, createDoor, createLight, createEmitter, createWillow } from './entities.js?v=surface-response-v0-1';
import { createSurface } from './surfaceSeed.js?v=reflection-v0-6';
import { registerEntityDefinition } from './ContentRegistry.js';
import { registerSceneDefinition } from '../scene/SceneRegistry.js';
// Cyclops Audio (this milestone): side-effect import only — registers every
// AudioAsset/AudioDefinition/AudioEffect this Scene's environment/bindings
// reference below (campfire-crackle, thunder, ...). See audioSeed.js.
import './audioSeed.js';

// A grove Tree, tagged `reactsToWind` for Living Scene 01's Motion binding
// (see the SceneDefinition below). This is its OWN small registered content
// definition — NOT a runtime-only tag mutation on a plain `createTree()`
// result — because ContentRegistry's own documented contract is that an
// entity's `type` matches its definition's `id` exactly, and that `type` is
// exactly what MapSerializer.js saves/rebuilds from (see that file's
// header). A tag added only after `createTree()` returns would silently be
// LOST on the very first Cyclops Map save/reload or PLAY round trip (Play
// always rebuilds a fresh World from serialized data — see PlayMode.js) —
// baking it into the entity's own `type`/factory here is what makes it
// authored truth that survives that round trip, exactly like Tree/Rock/
// Door's own tags already do.
function createGroveTree(position, id) {
    const tree = createTree(position, id);
    tree.type = 'tree-reacts-to-wind';
    tree.tags.add('reactsToWind');
    return tree;
}

registerEntityDefinition({
    id: 'tree-reacts-to-wind',
    label: 'Tree (reacts to wind — Cyclops Scene demo)',
    category: 'entity',
    create: (position, id) => createGroveTree(position, id),
});

const WIDTH_TILES = 18;
const HEIGHT_TILES = 13;
const DOOR_ROW = 6;
const DIVIDER_COLUMN = 12;

function tileCenter(tx, ty) {
    return { x: tx * TILE_SIZE + TILE_SIZE / 2, y: ty * TILE_SIZE + TILE_SIZE / 2 };
}

function buildLayout() {
    const grid = World.emptyGrid(WIDTH_TILES, HEIGHT_TILES);
    for (let tx = 0; tx < WIDTH_TILES; tx++) {
        grid[0][tx] = 1;
        grid[HEIGHT_TILES - 1][tx] = 1;
    }
    for (let ty = 0; ty < HEIGHT_TILES; ty++) {
        grid[ty][0] = 1;
        grid[ty][WIDTH_TILES - 1] = 1;
    }
    for (let ty = 1; ty < HEIGHT_TILES - 1; ty++) {
        if (ty === DOOR_ROW) continue;
        grid[ty][DIVIDER_COLUMN] = 1;
    }
    return grid;
}

/**
 * Build Living Scene 01's real, playable World. Exactly the same shape
 * testWorld.createTestWorld() returns ({world, player}) — src/scene/main.js
 * (this milestone's own small runtime demo, mirroring src/main.js) consumes
 * it identically.
 */
export function createLivingScene01World() {
    const world = new World(WIDTH_TILES, HEIGHT_TILES, buildLayout());

    const player = createPlayer(tileCenter(3, DOOR_ROW));
    world.spawnEntity(player);

    // ---- main clearing (west of the divider) -------------------------------
    world.spawnEntity(createRock(tileCenter(4, 3), 'rock-1'));

    // The campfire: authored OFF in the map itself — Living Scene 01's
    // SceneDefinition (below) is what turns it on at ENTER (spec's
    // environment concept made visible, not just declared).
    world.spawnEntity(createLight(tileCenter(6, 6), 'campfire-light-1', {
        colorInfluence: 'ember', intensity: 1.3, range: 170, flicker: true, state: 'OFF',
    }));
    // `contentId: 'emitter-campfire'` matches the registered ContentRegistry
    // preset this instance IS (see entities.js's registerEmitterPreset) —
    // required so `entity.type` agrees with ContentRegistry's own "type
    // matches its definition id exactly" contract and this Emitter survives
    // MapSerializer's save/rebuild round trip (see entities.js's own
    // inspection-note comment on createEmitter for the bug this avoids).
    world.spawnEntity(createEmitter(tileCenter(6, 6), 'campfire-embers-1', {
        definitionId: 'campfire-embers', depth: 0, state: 'OFF', contentId: 'emitter-campfire',
    }));

    // A cool, always-on ambient wash — ordinary base scenery (not part of
    // Scene's environment section — see file header).
    world.spawnEntity(createLight(tileCenter(9, 6), 'ambient-light-1', {
        colorInfluence: { coolness: 0.22, lightness: -0.04 }, intensity: 0.55, range: 460, flicker: false, state: 'ON',
    }));

    // A small Water Surface — Water's own reflectionTint reacts to
    // ambient-light-1 (and, when Scene fires the lightning event, to the
    // resulting Light flash too) with zero Scene-specific code, per the
    // file header's central worked example.
    world.spawnEntity(createSurface(tileCenter(9, 9), 'water-1', {
        definitionId: 'water', width: 110, height: 55, previewColor: '#2f6f80', depth: -20,
    }));

    // A Willow for Depth-layered scenery in the main clearing, background-ish.
    const willow = createWillow(tileCenter(2, 3), 'willow-1');
    world.spawnEntity(willow);

    // ---- door between clearing and grove -----------------------------------
    world.spawnEntity(createDoor(tileCenter(DIVIDER_COLUMN, DOOR_ROW), 'door-1'));

    // ---- tree grove (east of the divider) -----------------------------------
    // Each a `tree-reacts-to-wind` instance (see the factory above) —
    // tagged `reactsToWind`, the generic target Living Scene 01's Scene
    // binding below fans its Motion response out to (see SceneSystem
    // `_resolveTargets`'s `targetTag` support). An ordinary content-level
    // tag, exactly like `choppable`/`openable` — no new engine mechanism.
    world.spawnEntity(createGroveTree(tileCenter(14, 3), 'tree-1'));
    world.spawnEntity(createGroveTree(tileCenter(15, 8), 'tree-2'));
    world.spawnEntity(createGroveTree(tileCenter(16, 5), 'tree-3'));
    world.spawnEntity(createGroveTree(tileCenter(14, 10), 'tree-4'));

    return { world, player };
}

// ---- SceneDefinition: "living-scene-01" ------------------------------------
registerSceneDefinition({
    id: 'living-scene-01',
    label: 'Living Scene 01 — Forest Clearing',
    map: 'living-scene-01', // documentation-only reference — see SceneDefinition.js header
    environment: {
        id: 'campfire-clearing',
        ambientLightEntityId: 'campfire-light-1',
        continuousEmitterEntityIds: ['campfire-embers-1'],
        // Cyclops Audio (this milestone): started once at Scene ENTER
        // (world-positioned at the campfire Light entity's own position),
        // stopped/cancelled at Scene EXIT — see SceneSystem._applyEnvironment/
        // exit() and audioSeed.js's 'campfire-crackle' (loop:true).
        ambientAudio: [{ definitionId: 'campfire-crackle', positionEntityId: 'campfire-light-1' }],
    },
    bindings: [
        {
            event: 'environment.lightning',
            cooldownMs: 1500,
            responses: [
                // Direct binding 1/3: an authored Light flash — Water's own
                // reflectionTint reacting to it afterward is a downstream
                // EXPRESSION of this same cause, not a second binding (see
                // file header).
                { system: 'light', effect: 'lightning-flash', params: { colorInfluence: 'ember', base: 'white', intensity: 1.7, durationMs: 280, envelopeShape: 'decay', worldInfluence: true } },
                // Direct binding 2/3: every Tree in the grove reacts with the
                // same wind-gust MotionClip, reused unchanged from willowSeed.js.
                { system: 'motion', targetTag: 'reactsToWind', motionClip: 'willow-impact', slot: 'transient' },
                // Direct binding 3/3 (Cyclops Audio, this milestone): the
                // SAME cause also plays Thunder — a layered AudioEffect
                // (crack/body/tail, authored delays — see audioSeed.js)
                // fired through the exact same `response.system` dispatch
                // table as the two responses above (spec's own worked
                // example, section 22/87: "environment.lightning responses:
                // Light -> lightning-flash, Motion -> tree-gust, Audio ->
                // thunder"). This is the master Audio integration
                // demonstration: ONE cause, THREE tracks, each with its own
                // timing (Light/Motion immediate, Thunder's body/tail
                // arriving later) — Observation still reports exactly ONE
                // `scene.event` for the whole thing (see SceneSystem.triggerEvent).
                { system: 'audio', effect: 'thunder' },
            ],
        },
    ],
});
