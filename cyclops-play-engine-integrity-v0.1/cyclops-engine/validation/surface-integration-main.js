// surface-integration-main.js — a MINIMAL composition root used only to
// validate Cyclops Surface / Reflection's full runtime integration: the
// three required test Surfaces (WATER, POLISHED METAL, DARK MIRROR — spec
// section 92) plus Depth-selectivity, World/Screen particle eligibility,
// Light/Lightning integration, ripple/disturbance, multiple sources/
// surfaces, and recursion-safety. Deliberately NOT src/main.js and NOT
// wired into index.html — same reason validation/particle-integration.html
// exists separately (see its own header).
import { World, TILE_SIZE } from '../src/world/World.js';
import { createEntity } from '../src/world/Entity.js';
import { createPlayer, createTree, createWillow, createLight, createEmitter } from '../src/content/entities.js?v=production-authoring-1';
import { createSurface } from '../src/content/surfaceSeed.js';
import { Engine } from '../src/engine/Engine.js';
import { GameLoop } from '../src/engine/GameLoop.js';
import { Camera } from '../src/rendering/Camera.js';
import { CanvasRenderer } from '../src/rendering/CanvasRenderer.js';
import { PresentationSystem } from '../src/presentation/PresentationSystem.js?v=production-authoring-1';
import { DepthSystem } from '../src/presentation/DepthSystem.js';
import { LightSystem } from '../src/presentation/LightSystem.js';
import { ParticleSystem } from '../src/presentation/ParticleSystem.js';
import { ReflectionSystem } from '../src/presentation/ReflectionSystem.js';
import { startAmbientMotion } from '../src/presentation/ambientMotion.js';
import { startDepthPlacement } from '../src/presentation/depthPlacement.js';
import { ObservationSystem } from '../src/observation/ObservationSystem.js';
import { serializeWorld, buildWorldFromMapData } from '../src/content/MapSerializer.js';
import { registerSurfaceDefinition, getSurfaceDefinition } from '../src/surface/SurfaceRegistry.js';

const world = new World(24, 16, World.emptyGrid(24, 16));
const engine = new Engine(world);

// Player sits roughly between Water and Dark Mirror so it's a reflection
// source for BOTH at once (spec Test Q: "one source, multiple Surfaces").
// (340, 256) keeps Player within Water's deterministic nearest-6 cap
// (~84 units from Water's center, ahead of willow/shield/darkMirror) while
// staying well within Dark Mirror's reflectRange too (~96 units) — a
// position nearer Water's own edge would let closer scene content (the
// occluder, ember emitter, tree, willow, shield) crowd Player out of
// Water's capped source list even though it's still "nearby" by range.
const player = createPlayer({ x: 340, y: 256 });
world.spawnEntity(player);

// ---- required test Surfaces (spec section 92) ------------------------------

const water = createSurface({ x: 256, y: 256 }, 'water-1', { definitionId: 'water', width: 150, height: 70 });
world.spawnEntity(water);

const darkMirror = createSurface({ x: 436, y: 256 }, 'darkmirror-1', { definitionId: 'dark-mirror', width: 60, height: 96 });
world.spawnEntity(darkMirror);

const polishedMetal = createSurface({ x: 100, y: 100 }, 'metal-1', { definitionId: 'polished-metal', width: 34, height: 46 });
world.spawnEntity(polishedMetal);

// ---- reflection sources -----------------------------------------------------

// A Tree near Water only (out of Dark Mirror's practical range) — image
// reflection source, and Test S's "source changes state" target (chopping
// it changes its colorByState, which reflection must follow live).
const tree = createTree({ x: 192, y: 224 }, 'tree-1');
world.spawnEntity(tree);

// An asset-based (Cyclops Art) reflection source near BOTH Water and Dark
// Mirror — proves reflection draws asset-based entities exactly like shape
// entities (same `_drawAssetBody` reuse), and is the "Source Changes Art
// look" (via a stateChanged tint) test target.
const willow = createWillow({ x: 256, y: 160 }, 'willow-1');
world.spawnEntity(willow);

// A Light near Polished Metal — Test E (Level 1 Light-response-only
// reflection, no duplicated image) and the Lightning integration seam
// (LightSystem.sampleAt already picks up fireLightning's ambient pulse).
const campfireLight = createLight({ x: 100, y: 60 }, 'campfire-light', { colorInfluence: 'ember', range: 220, depthReach: Infinity, flicker: false });
world.spawnEntity(campfireLight);

// Depth-selectivity proof (spec Test J / Test O): ONE marker at a Depth
// Water's own reflectDepthMin/Max (-60..140) EXCLUDES, sitting within range
// of BOTH Water and Dark Mirror — Dark Mirror (which reflects every Depth)
// should still show it, proving Depth-selectivity is per-Surface DATA, not
// hard-coded engine behaviour.
function createDepthMarker(position, id, depth, color) {
    return createEntity({
        id,
        type: 'depthMarker',
        position,
        state: 'AVAILABLE',
        tags: ['inspectable'],
        components: {
            renderable: { shape: 'circle', radius: 8, color, castsShadow: false },
            presentation: { responses: { depthPlacement: { visual: { depth } } } },
        },
    });
}
const farDepthMarker = createDepthMarker({ x: 346, y: 256 }, 'far-depth-marker', -200, '#ff00ff');
world.spawnEntity(farDepthMarker);
const nearDepthMarker = createDepthMarker({ x: 300, y: 280 }, 'near-depth-marker', 50, '#ffff00');
world.spawnEntity(nearDepthMarker);

// World-space particle emitter near Water (spec Test G) — eligible for
// image reflection because Water's reflectGroups includes 'particles-world'.
const emberEmitter = createEmitter({ x: 280, y: 220 }, 'ember-emitter-1', { definitionId: 'campfire-embers', depth: 0 });
world.spawnEntity(emberEmitter);

// Screen-space particle emitter (spec Test I, MANDATORY) — must NEVER be
// eligible for World Surface reflection, by construction (ReflectionSystem
// never reads ParticleSystem's `.screen` output at all).
const screenSnow = createEmitter({ x: 0, y: 0 }, 'screen-snow-1', { definitionId: 'screen-snow' });
world.spawnEntity(screenSnow);

// A tall, `occludes:true` occluder standing visually IN FRONT of Water
// (greater ground-anchor Y) — spec Test L: occlusion must come from the
// SAME existing Y-sort/Depth machinery every entity/particle already uses,
// never a second occlusion test for Surfaces.
const occluder = createEntity({
    id: 'water-occluder',
    type: 'occluder',
    position: { x: 256, y: 285 },
    state: 'AVAILABLE',
    tags: ['inspectable'],
    components: { renderable: { shape: 'rect', width: 30, height: 30, color: '#ff00ff', occludes: true } },
});
world.spawnEntity(occluder);

// ---- Reflection-recursion safety content (spec Test P, MANDATORY): two
// Surfaces facing/near each other (Water + Dark Mirror above already
// qualify — both within each other's practical reflectRange) plus a
// reflective "shield" object standing between them, so a naive
// implementation that fed a reflected IMAGE back in as a new source would
// visibly explode in either source count or render time. This file's
// ReflectionSystem never does that (see its own header) — the test suite
// verifies the OUTPUT stays bounded and stable across many frames.
const shield = createSurface({ x: 346, y: 210 }, 'shield-1', { definitionId: 'dark-mirror', width: 20, height: 20, previewColor: '#37474f' });
world.spawnEntity(shield);

const canvas = document.getElementById('game-canvas');
const camera = new Camera({ viewportWidth: canvas.width, viewportHeight: canvas.height, smoothing: 0 });
camera.x = 0;
camera.y = 0;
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
const reflectionSystem = new ReflectionSystem({ world, presentationSystem, lightSystem, particleSystem, camera });
presentationSystem.reflectionSystem = reflectionSystem;

function renderOnce(nowMs) {
    presentationSystem.update(nowMs);
    depthSystem.update();
    lightSystem.update(nowMs);
    particleSystem.update(nowMs);
    reflectionSystem.update(nowMs);
    renderer.renderFrame({ world, camera, activeTarget: null, presentationSystem, lightSystem, particleSystem, reflectionSystem, nowMs });
}

const gameLoop = new GameLoop({
    step: 1 / 60,
    update: (dt) => engine.update(dt),
    render: () => renderOnce(performance.now()),
    onStats: () => {},
});
gameLoop.start();

// A deliberately malformed, hand-broken SurfaceDefinition — proving
// normalizeSurfaceDefinition guards it into something safe to drive
// reflection math from, never NaN/undefined reaching the render loop (spec
// section 88's error-handling mandate).
registerSurfaceDefinition({
    id: 'malformed-test-surface',
    reflectivity: Infinity,
    roughness: -5,
    lightResponse: NaN,
    environmentResponse: -1,
    reflectionOpacity: 'not-a-number',
    imageReflection: true,
    distortion: { amplitude: NaN, speed: -Infinity },
    reflectDepthMin: NaN,
    reflectDepthMax: NaN,
    bounds: { width: -10, height: NaN },
    maxReflectedSources: -3,
    maxReflectedParticles: NaN,
});
const malformedSurface = createSurface({ x: 60, y: 300 }, 'malformed-surface-1', { definitionId: 'malformed-test-surface', width: 40, height: 40 });
world.spawnEntity(malformedSurface);

window.__surfaceTest = {
    world, player, tree, willow, campfireLight, water, darkMirror, polishedMetal, shield,
    farDepthMarker, nearDepthMarker, emberEmitter, screenSnow, occluder, malformedSurface,
    engine, camera, canvas, renderer,
    presentationSystem, observationSystem, depthSystem, lightSystem, particleSystem, reflectionSystem,
    renderOnce,
    getState: (entity, nowMs) => presentationSystem.getState(entity, nowMs ?? performance.now()),
    getSurfaceDefinition,
    getReflections: () => reflectionSystem.getRenderReflections(),
    getReflectionFor: (surfaceEntityId) => reflectionSystem.getRenderReflections().find((r) => r.surfaceEntityId === surfaceEntityId) ?? null,
    triggerDisturbance: (surfaceEntityId, options) => reflectionSystem.triggerDisturbance(surfaceEntityId, { ...options, observationSystem }),
    fireLightning: () => lightSystem.fireLightning({ observationSystem, cause: 'input' }),
    // Test-only internal peek — real content never needs ripple counts directly.
    getRippleCount: (surfaceEntityId) => reflectionSystem._surfaces.get(surfaceEntityId)?.ripples.length ?? 0,
    setDepthPlacement: (entityId, depth) => {
        const entity = world.getEntity(entityId);
        if (!entity?.components.presentation?.responses?.depthPlacement) return;
        presentationSystem.setResponseActive(entityId, 'depthPlacement', false);
        entity.components.presentation.responses.depthPlacement.visual.depth = depth;
        presentationSystem.setResponseActive(entityId, 'depthPlacement', true);
    },
    // Map round-trip proof — same discipline every prior milestone's harness
    // uses: serialize this world and rebuild via the SAME Cyclops Map
    // machinery Save/PlayMode use, never a Surface-specific serialization
    // path.
    roundTripThroughMap: () => {
        const mapData = serializeWorld(world);
        const rebuilt = buildWorldFromMapData(mapData);
        return { mapData, rebuiltWorld: rebuilt.world };
    },
};
