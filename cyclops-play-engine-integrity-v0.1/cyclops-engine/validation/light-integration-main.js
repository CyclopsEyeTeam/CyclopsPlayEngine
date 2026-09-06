// light-integration-main.js — a MINIMAL composition root used only to
// validate Cyclops Light's full runtime integration (layered Depth-aware
// illumination, Infinite Colour composition across multiple lights, Motion
// driving a light's own brightness, the lightning/flash event, and reuse
// of the genuinely-authored "willow" Art/Motion content as the Depth/
// Colour/Motion/Light round-trip proof spec section 51 asks for).
// Deliberately NOT src/main.js and NOT wired into index.html — same reason
// validation/willow-integration.html exists separately (see its header):
// this needs its own small scene, not the shared default test world every
// other regression suite hard-codes entity counts against.
import { World, TILE_SIZE } from '../src/world/World.js';
import { createEntity } from '../src/world/Entity.js';
import { createPlayer, createWillow, createLight } from '../src/content/entities.js?v=production-authoring-1';
import { Engine } from '../src/engine/Engine.js';
import { GameLoop } from '../src/engine/GameLoop.js';
import { Camera } from '../src/rendering/Camera.js';
import { CanvasRenderer } from '../src/rendering/CanvasRenderer.js';
import { PresentationSystem } from '../src/presentation/PresentationSystem.js?v=production-authoring-1';
import { DepthSystem, computeShadow } from '../src/presentation/DepthSystem.js';
import { LightSystem } from '../src/presentation/LightSystem.js';
import { startAmbientMotion } from '../src/presentation/ambientMotion.js';
import { startDepthPlacement } from '../src/presentation/depthPlacement.js';
import { ObservationSystem } from '../src/observation/ObservationSystem.js';
import { serializeWorld, buildWorldFromMapData } from '../src/content/MapSerializer.js';

const grid = World.emptyGrid(14, 10); // all walkable
const world = new World(14, 10, grid);
const engine = new Engine(world);

const player = createPlayer({ x: 2 * TILE_SIZE, y: 5 * TILE_SIZE });
world.spawnEntity(player);

// The willow Art/Motion round-trip asset (spec section 51: reuse existing
// authored content as the Art/Motion/Depth/Light integration proof).
const willow = createWillow({ x: 8 * TILE_SIZE, y: 5 * TILE_SIZE }, 'willow-1');
world.spawnEntity(willow);

// Three plain, otherwise-identical marker receivers, distinguished ONLY by
// an authored, sustained presentation Depth (see depthPlacement.js) — the
// mandatory "layered light" proof needs SOME entities at different
// presentation depths to differentiate between.
function createDepthMarker(id, position, depthValue) {
    return createEntity({
        id,
        type: 'depthMarker',
        position,
        state: 'AVAILABLE',
        tags: ['inspectable'],
        components: {
            renderable: { shape: 'circle', radius: 10, color: '#cfd8dc' },
            presentation: { responses: { depthPlacement: { visual: { depth: depthValue } } } },
        },
    });
}
const markerBack = createDepthMarker('marker-back', { x: 6 * TILE_SIZE, y: 3 * TILE_SIZE }, -60);
const markerMid = createDepthMarker('marker-mid', { x: 6 * TILE_SIZE, y: 5 * TILE_SIZE }, 0);
const markerFront = createDepthMarker('marker-front', { x: 6 * TILE_SIZE, y: 7 * TILE_SIZE }, 60);
world.spawnEntity(markerBack);
world.spawnEntity(markerMid);
world.spawnEntity(markerFront);

// A second, cool "night"-influence light to prove multi-light COMPOSITION
// (not last-light-wins) — see TEST 4 in the Playwright suite. Both use
// InfiniteColor.NAMED_INFLUENCES keys (a Light's `colorInfluence` composes
// through the exact same composeInfluences() vocabulary any other
// colorInfluence source does — a COLOR_RECIPE name like 'moonlight' is a
// different, {influence,expression}-shaped vocabulary meant for
// `withRecipe()`/authored entity colours, not a raw influence fragment).
const light = createLight({ x: 6 * TILE_SIZE, y: 5 * TILE_SIZE }, 'light-1', { colorInfluence: 'ember', range: 260, depthReach: 50 });
world.spawnEntity(light);
const nightLight = createLight({ x: 6 * TILE_SIZE, y: 5 * TILE_SIZE }, 'light-2', { colorInfluence: 'night', range: 260, depthReach: Infinity, flicker: false });
nightLight.state = 'OFF'; // starts off — TEST 4 turns it on explicitly
world.spawnEntity(nightLight);

const canvas = document.getElementById('game-canvas');
const camera = new Camera({ viewportWidth: canvas.width, viewportHeight: canvas.height, smoothing: 0 });
camera.follow({ x: 6 * TILE_SIZE, y: 5 * TILE_SIZE }, 1);
const renderer = new CanvasRenderer(canvas);

const observationSystem = new ObservationSystem();
const presentationSystem = new PresentationSystem(engine.eventBus, observationSystem, world);
startAmbientMotion(world, presentationSystem);
startDepthPlacement(world, presentationSystem);
const depthSystem = new DepthSystem({ world, presentationSystem, getFocusEntityId: () => player.id });
const lightSystem = new LightSystem({ world, presentationSystem });

function renderOnce(nowMs) {
    presentationSystem.update(nowMs);
    depthSystem.update();
    lightSystem.update(nowMs);
    renderer.renderFrame({ world, camera, activeTarget: null, presentationSystem, lightSystem, nowMs });
}

const gameLoop = new GameLoop({
    step: 1 / 60,
    update: (dt) => engine.update(dt),
    render: () => renderOnce(performance.now()),
    onStats: () => {},
});
gameLoop.start();

window.__lightTest = {
    world, player, willow, light, nightLight,
    markerBack, markerMid, markerFront,
    camera, canvas, presentationSystem, observationSystem, depthSystem, lightSystem, engine,
    computeShadow,
    renderOnce,
    getState: (entity, nowMs) => presentationSystem.getState(entity, nowMs ?? performance.now()),
    // Map round-trip proof (spec's final validation question: "author once,
    // save/load through the same Map machinery, use directly"): serialize
    // this world and rebuild a fresh one from that snapshot, exactly the
    // way Cyclops Map's Save/PlayMode already do — never a Light-specific
    // serialization path.
    roundTripThroughMap: () => {
        const mapData = serializeWorld(world);
        const rebuilt = buildWorldFromMapData(mapData);
        return { mapData, rebuiltWorld: rebuilt.world };
    },
};
