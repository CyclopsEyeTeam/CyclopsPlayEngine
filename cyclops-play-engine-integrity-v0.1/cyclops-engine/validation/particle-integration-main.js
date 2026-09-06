// particle-integration-main.js — a MINIMAL composition root used only to
// validate Cyclops Particles' full runtime integration (the five mandatory
// test effects: Campfire Embers, Tree Impact, Screen Particles, Depth
// Storm, Light + Particle Event — plus capacity/overflow, randomness/
// validation, and Depth/Light/Motion/Infinite-Colour integration).
// Deliberately NOT src/main.js and NOT wired into index.html — same reason
// validation/light-integration.html exists separately (see its header):
// this needs its own small scene, not the shared default test world every
// other regression suite hard-codes entity counts against.
import { World, TILE_SIZE } from '../src/world/World.js';
import { createEntity } from '../src/world/Entity.js';
import { createPlayer, createTree, createWillow, createLight, createEmitter } from '../src/content/entities.js?v=production-authoring-1';
import { Engine } from '../src/engine/Engine.js';
import { GameLoop } from '../src/engine/GameLoop.js';
import { Camera } from '../src/rendering/Camera.js';
import { CanvasRenderer } from '../src/rendering/CanvasRenderer.js';
import { PresentationSystem } from '../src/presentation/PresentationSystem.js?v=production-authoring-1';
import { DepthSystem, computeShadow, depthParallaxScreenPosition } from '../src/presentation/DepthSystem.js';
import { LightSystem } from '../src/presentation/LightSystem.js';
import { ParticleSystem } from '../src/presentation/ParticleSystem.js';
import { startAmbientMotion } from '../src/presentation/ambientMotion.js';
import { startDepthPlacement } from '../src/presentation/depthPlacement.js';
import { ObservationSystem } from '../src/observation/ObservationSystem.js';
import { serializeWorld, buildWorldFromMapData } from '../src/content/MapSerializer.js';
import { registerEmitterDefinition, getEmitterDefinition } from '../src/particles/EmitterRegistry.js?v=particle-authoring-3';
import { registerMotionClip } from '../src/motion/MotionClipRegistry.js?v=production-authoring-1';

const grid = World.emptyGrid(20, 12); // all walkable
const world = new World(20, 12, grid);
const engine = new Engine(world);

const player = createPlayer({ x: 2 * TILE_SIZE, y: 6 * TILE_SIZE });
world.spawnEntity(player);

// ---- Test 2: Tree Impact — the existing Tree/Chop trigger, unchanged ------
const tree = createTree({ x: 4 * TILE_SIZE, y: 6 * TILE_SIZE }, 'tree-1');
world.spawnEntity(tree);

// ---- Test 1: Campfire Embers — a real placed Light + emitter TOGETHER,
// proving one aggregate Light for however many embers are active, never a
// Light per ember.
const campfirePosition = { x: 9 * TILE_SIZE, y: 6 * TILE_SIZE };
const campfireLight = createLight(campfirePosition, 'campfire-light', { colorInfluence: 'ember', range: 200, depthReach: Infinity, flicker: false });
world.spawnEntity(campfireLight);
const campfireEmitter = createEmitter(campfirePosition, 'campfire-emitter-1', { definitionId: 'campfire-embers', depth: 0 });
world.spawnEntity(campfireEmitter);

// A plain, non-emissive marker sitting within the campfire Light's range —
// TEST 1's "non-emissive content still responds to the real Light" proof.
const marker = createEntity({
    id: 'campfire-marker',
    type: 'depthMarker',
    position: { x: 9 * TILE_SIZE, y: 5 * TILE_SIZE },
    state: 'AVAILABLE',
    tags: ['inspectable'],
    components: { renderable: { shape: 'circle', radius: 8, color: '#cfd8dc' } },
});
world.spawnEntity(marker);

// ---- Test 3: Screen Particles — screen-space, must stay screen-relative
// under camera pan (never a World entity, never in world-space draw order).
const screenSnow = createEmitter({ x: 0, y: 0 }, 'screen-snow-1', { definitionId: 'screen-snow' });
world.spawnEntity(screenSnow);

// ---- Test 4: Depth Storm — three REAL visualDepth bands (far/mid/near),
// the primary proof particles are genuinely layered. An occluder (a tall,
// `occludes:true` willow) sits directly in front of the MID band so the
// occlusion test has something real to check against — using Depth's own
// existing occlusion/draw-order machinery, never a faked screen sprite.
const snowFar = createEmitter({ x: 14 * TILE_SIZE, y: 4 * TILE_SIZE }, 'snow-far-1', { definitionId: 'snow-far', depth: -90 });
const snowMid = createEmitter({ x: 14 * TILE_SIZE, y: 4 * TILE_SIZE }, 'snow-mid-1', { definitionId: 'snow-mid', depth: 0 });
const snowNear = createEmitter({ x: 14 * TILE_SIZE, y: 4 * TILE_SIZE }, 'snow-near-1', { definitionId: 'snow-near', depth: 90 });
world.spawnEntity(snowFar);
world.spawnEntity(snowMid);
world.spawnEntity(snowNear);

const occluder = createWillow({ x: 14 * TILE_SIZE, y: 3 * TILE_SIZE }, 'occluder-willow');
world.spawnEntity(occluder);

// ---- Test 5: Light + Particle Event is fired directly via
// presentationSystem.fireResponse(player.id, 'spellImpact', ...) — see
// window.__particleTest below — exactly the same PRESENTATION_DEFAULTS
// entry (and KeyK binding) src/main.js/PlayMode.js use.

// ---- Randomness/validation test content: a deliberately malformed,
// hand-broken EmitterDefinition (backwards ranges, NaN, negative
// maxParticles) — proving normalizeEmitterDefinition guards it into
// something safe to spawn from, never NaN/negative/Infinite reaching the
// render loop.
registerEmitterDefinition({
    id: 'malformed-test-emitter',
    label: 'Malformed (validation test only)',
    space: 'world',
    shape: 'point',
    emission: { mode: 'continuous', rate: NaN },
    maxParticles: -5,
    lifetimeMs: [900, 100], // backwards
    speed: [NaN, -40], // NaN + negative
    angleDeg: [400, -30], // backwards, out of normal range
    size: [-3, NaN],
    gravity: { x: NaN, y: Infinity },
    visualDepth: Infinity,
    color: { base: 'red' },
});
const malformedEmitter = createEmitter({ x: 17 * TILE_SIZE, y: 9 * TILE_SIZE }, 'malformed-emitter-1', { definitionId: 'malformed-test-emitter' });
world.spawnEntity(malformedEmitter);

// A capacity/overflow-policy emitter with a tiny maxParticles and a huge
// requested rate — proving the emitter never exceeds its own cap and the
// system never crashes/corrupts state at the ceiling.
registerEmitterDefinition({ id: 'overflow-test-emitter', label: 'Overflow (validation test only)', space: 'world', shape: 'point', emission: { mode: 'continuous', rate: 500 }, maxParticles: 8, lifetimeMs: [3000, 3000], speed: [10, 10], angleDeg: [0, 360], size: [2, 2], color: { base: 'yellow' } });
const overflowEmitter = createEmitter({ x: 17 * TILE_SIZE, y: 2 * TILE_SIZE }, 'overflow-emitter-1', { definitionId: 'overflow-test-emitter' });
world.spawnEntity(overflowEmitter);

// A Motion-driven emitter: an ambient MotionClip animating `brightness`
// (spawn-rate multiplier) and `scale` (spread multiplier) — the
// Motion-drives-emitter-property test, using the SAME generic ambient-slot
// mechanism willow/torch-flicker already use, not a particle-specific one.
registerMotionClip({
    id: 'emitter-pulse',
    duration: 1000,
    loop: true,
    tracks: [
        { property: 'brightness', keyframes: [{ id: 'k1', t: 0, value: 0.2 }, { id: 'k2', t: 500, value: 3 }, { id: 'k3', t: 1000, value: 0.2 }] },
        { property: 'scale', keyframes: [{ id: 'k4', t: 0, value: 0.5 }, { id: 'k5', t: 500, value: 2 }, { id: 'k6', t: 1000, value: 0.5 }] },
    ],
});
registerEmitterDefinition({ id: 'motion-driven-test-emitter', label: 'Motion-driven (validation test only)', space: 'world', shape: 'point', emission: { mode: 'continuous', rate: 10 }, maxParticles: 200, lifetimeMs: [400, 400], speed: [5, 5], angleDeg: [0, 360], size: [2, 2], color: { base: 'blue' } });
const motionDrivenEmitter = createEmitter({ x: 4 * TILE_SIZE, y: 9 * TILE_SIZE }, 'motion-driven-emitter-1', { definitionId: 'motion-driven-test-emitter', ambientMotion: 'emitter-pulse' });
world.spawnEntity(motionDrivenEmitter);

const canvas = document.getElementById('game-canvas');
const camera = new Camera({ viewportWidth: canvas.width, viewportHeight: canvas.height, smoothing: 0 });
camera.follow(player.position, 1);
const renderer = new CanvasRenderer(canvas);

const observationSystem = new ObservationSystem();
const presentationSystem = new PresentationSystem(engine.eventBus, observationSystem, world);
startAmbientMotion(world, presentationSystem);
startDepthPlacement(world, presentationSystem);
const depthSystem = new DepthSystem({ world, presentationSystem, getFocusEntityId: () => player.id });
const lightSystem = new LightSystem({ world, presentationSystem });
const particleSystem = new ParticleSystem({ world, presentationSystem, lightSystem, camera });
presentationSystem.particleSystem = particleSystem;
presentationSystem.lightSystem = lightSystem;

function renderOnce(nowMs) {
    presentationSystem.update(nowMs);
    depthSystem.update();
    lightSystem.update(nowMs);
    particleSystem.update(nowMs);
    renderer.renderFrame({ world, camera, activeTarget: null, presentationSystem, lightSystem, particleSystem, nowMs });
}

const gameLoop = new GameLoop({
    step: 1 / 60,
    update: (dt) => engine.update(dt),
    render: () => renderOnce(performance.now()),
    onStats: () => {},
});
gameLoop.start();

window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyK') {
        event.preventDefault();
        presentationSystem.fireResponse(player.id, 'spellImpact', { cause: 'input' });
    }
});

window.__particleTest = {
    world, player, tree, engine, camera, canvas,
    presentationSystem, observationSystem, depthSystem, lightSystem, particleSystem,
    campfireLight, campfireEmitter, screenSnow, snowFar, snowMid, snowNear, occluder,
    malformedEmitter, overflowEmitter, motionDrivenEmitter,
    computeShadow, depthParallaxScreenPosition,
    renderOnce,
    getState: (entity, nowMs) => presentationSystem.getState(entity, nowMs ?? performance.now()),
    getEmitterDefinition,
    triggerSpellImpact: () => presentationSystem.fireResponse(player.id, 'spellImpact', { cause: 'input' }),
    // Map round-trip proof, same discipline every prior milestone's harness
    // uses: serialize this world and rebuild a fresh one via the SAME
    // Cyclops Map machinery Save/PlayMode use, never a Particle-specific
    // serialization path.
    roundTripThroughMap: () => {
        const mapData = serializeWorld(world);
        const rebuilt = buildWorldFromMapData(mapData);
        return { mapData, rebuiltWorld: rebuilt.world };
    },
};
