// willow-integration-main.js — a MINIMAL composition root used only to
// validate the "willow" Cyclops Art/Motion seed content's full runtime
// integration ("Validate: Art, Infinite Colour, Motion, and full
// integration round trip"). Deliberately NOT src/main.js and NOT wired
// into index.html — this exists purely so a real browser (Playwright, or
// a person) can drive a tiny real world containing exactly one Player and
// one willow, without touching the shared test world every other
// regression suite depends on (see README "Validation" for why willow
// itself is registered but intentionally absent from testWorld.js).
// See willow-integration.html. Neither file is part of the playable game.
import { World, TILE_SIZE } from '../src/world/World.js';
import { createPlayer, createWillow } from '../src/content/entities.js?v=production-authoring-1';
import { Engine } from '../src/engine/Engine.js';
import { GameLoop } from '../src/engine/GameLoop.js';
import { Camera } from '../src/rendering/Camera.js';
import { CanvasRenderer } from '../src/rendering/CanvasRenderer.js';
import { PresentationSystem } from '../src/presentation/PresentationSystem.js?v=production-authoring-1';
import { DepthSystem } from '../src/presentation/DepthSystem.js';
import { startAmbientMotion } from '../src/presentation/ambientMotion.js';
import { ObservationSystem } from '../src/observation/ObservationSystem.js';
import { InputSystem } from '../src/input/InputSystem.js';

const grid = World.emptyGrid(10, 8); // all walkable — this harness only cares about willow + player
const world = new World(10, 8, grid);
const engine = new Engine(world);

const player = createPlayer({ x: 2 * TILE_SIZE, y: 4 * TILE_SIZE });
world.spawnEntity(player);
const willow = createWillow({ x: 6 * TILE_SIZE, y: 4 * TILE_SIZE }, 'willow-1');
world.spawnEntity(willow);

const canvas = document.getElementById('game-canvas');
const camera = new Camera({ viewportWidth: canvas.width, viewportHeight: canvas.height, smoothing: 0 });
camera.follow(willow.position, 1); // center the view on willow itself for pixel sampling
const renderer = new CanvasRenderer(canvas);

const observationSystem = new ObservationSystem();
const presentationSystem = new PresentationSystem(engine.eventBus, observationSystem, world);
startAmbientMotion(world, presentationSystem);
const depthSystem = new DepthSystem({ world, presentationSystem, getFocusEntityId: () => player.id });

const inputSystem = new InputSystem(canvas, {
    world,
    getPlayer: () => player,
    camera,
    interactionSystem: engine.interactionSystem,
    intentSystem: engine.intentSystem,
    eventBus: engine.eventBus,
    onLeftClickEmpty: () => {},
    onRequestContextMenu: () => {},
    onDismissContextMenu: () => {},
});
inputSystem.attach();

function renderOnce(nowMs) {
    presentationSystem.update(nowMs);
    depthSystem.update();
    renderer.renderFrame({ world, camera, activeTarget: null, presentationSystem, nowMs });
}

const gameLoop = new GameLoop({
    step: 1 / 60,
    update: (dt) => engine.update(dt),
    render: () => renderOnce(performance.now()),
    onStats: () => {},
});
gameLoop.start();

// Test/automation hook, same spirit as window.__cyclops in src/main.js.
window.__willowTest = {
    world,
    player,
    willow,
    camera,
    presentationSystem,
    observationSystem,
    canvas,
    renderOnce,
    getState: (nowMs) => presentationSystem.getState(willow, nowMs ?? performance.now()),
};
