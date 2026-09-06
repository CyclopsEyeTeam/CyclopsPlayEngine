// main.js — the composition root that actually launches the game.
//
// This file is the seam between engine/simulation (Engine.js, and
// everything it wires together) and the browser (Canvas, DOM, input
// events). It is deliberately the only place that imports both a content
// module (testWorld.js) and the rendering/input/UI/presentation/
// observation modules.

import { createTestWorld } from './content/testWorld.js';
// Cyclops Audio (this milestone): side-effect import only — registers the
// AudioAssets/AudioDefinitions Tree/Door's presentation responses now
// reference ('tree-impact', 'door-toggle' — see audioSeed.js/entities.js).
import './content/audioSeed.js';
import { Engine } from './engine/Engine.js?v=reactive-compound-v0-1';
import { GameLoop } from './engine/GameLoop.js';
import { Camera } from './rendering/Camera.js';
import { CanvasRenderer } from './rendering/CanvasRenderer.js';
import { PresentationSystem } from './presentation/PresentationSystem.js?v=production-authoring-1';
import { DepthSystem } from './presentation/DepthSystem.js';
import { LightSystem } from './presentation/LightSystem.js?v=propagation-v0-1';
import { ParticleSystem } from './presentation/ParticleSystem.js?v=manaic-v0-1';
import { ReflectionSystem } from './presentation/ReflectionSystem.js?v=propagation-v0-1';
import { AudioSystem } from './audio/AudioSystem.js';
import { startAmbientMotion } from './presentation/ambientMotion.js';
import { startDepthPlacement } from './presentation/depthPlacement.js';
import { ObservationSystem } from './observation/ObservationSystem.js';
import { ManaicSystem } from './manaic/ManaicSystem.js?v=reactive-compound-v0-1';
import { InputSystem } from './input/InputSystem.js';
import { ContextMenu } from './ui/ContextMenu.js';
import { DebugOverlay } from './ui/DebugOverlay.js?v=reactive-compound-v0-1';
import { InventoryPanel } from './ui/InventoryPanel.js';
import { Toast } from './ui/Toast.js';

const { world, player } = createTestWorld();
const engine = new Engine(world);

const gameRoot = document.getElementById('game-root');
const canvas = document.getElementById('game-canvas');

const camera = new Camera({ viewportWidth: canvas.width, viewportHeight: canvas.height, smoothing: 0 });
const renderer = new CanvasRenderer(canvas);

// ObservationSystem is the semantic-twin channel a future non-human
// observer (an AI actor, accessibility tooling, automated tests — NOT
// implemented here) could subscribe to. PresentationSystem is both the
// thing that decides what things look like AND the thing that publishes
// the structured "what just meaningfully happened" record — on purpose,
// per the same-event-feeds-both-paths principle (see PresentationSystem.js
// header and README "Semantic twins"). Neither lives inside Engine: World
// and ActionSystem have no idea either of these exists.
const observationSystem = new ObservationSystem();
const presentationSystem = new PresentationSystem(engine.eventBus, observationSystem, world);

// Cyclops Motion: start any content-authored AMBIENT clip already present
// in the world at launch (see ambientMotion.js's own header — this is a
// no-op for the current test world, since nothing in it sets
// `renderable.ambientMotion` today; it only matters for content, like the
// "willow" seed entity, that a Cyclops Map author actually places).
startAmbientMotion(world, presentationSystem);
// Cyclops Light needs SOME entities to actually sit at a non-zero
// presentation depth to prove it layers by Depth at all — see
// depthPlacement.js's own header for why this is a small, generic
// extension of Depth's existing authoring surface, not a Light-only hack.
startDepthPlacement(world, presentationSystem);

// Cyclops Depth (src/presentation/DepthSystem.js) — sits beside
// PresentationSystem, reads World read-only, writes only to
// PresentationSystem. The Player is the one entity whose readability
// reactive occlusion protects (Cyclops still has only one human actor —
// see README "Known simplifications").
const depthSystem = new DepthSystem({ world, presentationSystem, getFocusEntityId: () => player.id });

// Cyclops Light (src/presentation/LightSystem.js) — sits beside
// PresentationSystem/DepthSystem the same way DepthSystem sits beside
// PresentationSystem: reads World read-only, writes only into
// PresentationSystem's light-influence store. Never owns shadows (Depth
// still does — see DepthSystem.computeShadow) and never touches world
// truth (turning a light off is never "night" or "the player is blind").
const lightSystem = new LightSystem({ world, presentationSystem });

// Cyclops Particles (src/presentation/ParticleSystem.js) — sits beside
// PresentationSystem/DepthSystem/LightSystem the same way each of those
// sits beside each other: reads World/PresentationState read-only, reads
// LightSystem's aggregate sampleAt() query, writes only into its own
// internal particle pools. Wired into PresentationSystem AFTER both exist
// (see PresentationSystem.js's own header on why this is a plain property,
// not a constructor param) so content-declared `visual.particles`/
// `visual.lightFlash` responses (Tree's chop impact, the spellImpact test
// keybinding) can orchestrate a burst without either system importing the
// other.
const particleSystem = new ParticleSystem({ world, presentationSystem, lightSystem, camera });
presentationSystem.particleSystem = particleSystem;
presentationSystem.lightSystem = lightSystem;

// Cyclops Surface / Reflection (this milestone) — sits beside Presentation/
// Depth/Light/Particles the same way each of those sits beside each other:
// reads World/PresentationState read-only, reads LightSystem's existing
// aggregate sampleAt() query and ParticleSystem's existing world-particle
// output, writes only into its own internal runtime (never World/Entity).
const reflectionSystem = new ReflectionSystem({ world, presentationSystem, lightSystem, particleSystem, camera });
presentationSystem.reflectionSystem = reflectionSystem;

// Optional semantic orchestration. With no authored ManaicDefinition this
// is intentionally inert; a real world:impact event remains valid anyway.
// Response meaning/lifetime stays inside Particle, Light, and Surface.
const manaicSystem = new ManaicSystem({
    world,
    eventBus: engine.eventBus,
    observationSystem,
    particleSystem,
    lightSystem,
    surfaceSystem: reflectionSystem,
});

// Cyclops Audio (this milestone) — sits beside Presentation/Depth/Light/
// Particles/Reflection the same way each of those sits beside each other:
// reads World/PresentationState read-only, writes only into its own
// internal AudioContext graph (never World/Entity). The listener follows
// the Player (spec section 50 — "document the choice"): both distance
// attenuation AND stereo pan derive from this SAME position, never a mix of
// Player-for-one/Camera-for-the-other.
const audioSystem = new AudioSystem({ world, presentationSystem, getListenerPosition: () => player.position });
presentationSystem.audioSystem = audioSystem;

const contextMenu = new ContextMenu(gameRoot);
const toast = new Toast(gameRoot);
const debugOverlay = new DebugOverlay(document.body);
new InventoryPanel(gameRoot, player.components.inventory, engine.eventBus);

const inputSystem = new InputSystem(canvas, {
    world,
    getPlayer: () => player,
    camera,
    interactionSystem: engine.interactionSystem,
    intentSystem: engine.intentSystem,
    eventBus: engine.eventBus,
    onDismissContextMenu: () => contextMenu.hide(),
    onRequestContextMenu: ({ target, screen, discovered }) => {
        const items = discovered.map((d) => ({ id: d.id, label: d.label, available: d.available }));
        items.push({ id: 'cancel', label: 'Cancel', available: true });
        contextMenu.show({ screen, title: target.type.toUpperCase(), items }, (chosenId) => {
            if (chosenId === 'cancel') {
                engine.intentSystem.setIntent(player.id, { type: 'cancel' });
                return;
            }
            engine.intentSystem.setIntent(player.id, { type: 'interact', targetId: target.id, interactionId: chosenId });
        });
    },
});
inputSystem.attach();

engine.eventBus.on('interaction:inspected', (payload) => {
    toast.show(`${payload.targetType} — ${payload.state}`);
});
engine.eventBus.on('action:failed', (payload) => {
    toast.show(`Can't do that (${payload.reason})`);
});

window.addEventListener('keydown', (event) => {
    if (event.code === 'F3') {
        event.preventDefault();
        debugOverlay.toggle();
    }
    if (event.code === 'Space') {
        event.preventDefault();
        // A visual-only jump (Cyclops Depth) — proves and validates the
        // elevation mechanism. This is NOT a gameplay action: it never
        // touches Intent, ActionSystem, or player.position, so it can't
        // interrupt movement/interaction and has no cooldown/gameplay
        // logic of its own. See PresentationState.js's `visualJump`.
        presentationSystem.fireResponse(player.id, 'visualJump', { cause: 'input' });
    }
    if (event.code === 'KeyL') {
        event.preventDefault();
        // Cyclops Light's "lightning" proof-of-concept: one trigger, one
        // semantic event, layered expression (a world colour pulse felt
        // through Depth/2D falloff exactly like any authored Light, PLUS a
        // front/overlay screen flash) — see LightSystem.fireLightning().
        lightSystem.fireLightning({ observationSystem, cause: 'input' });
    }
    if (event.code === 'KeyK') {
        event.preventDefault();
        // Cyclops Particles' Test Effect 5 ("Light + Particle Event"): ONE
        // trigger producing a particle burst AND an existing Light pulse
        // together, with exactly one semantic Observation — see
        // PresentationState.js's `spellImpact` and PresentationSystem's
        // `_triggerTimed`/`_emitPresentationTwin`.
        presentationSystem.fireResponse(player.id, 'spellImpact', { cause: 'input' });
    }
    if (event.code === 'KeyT') {
        event.preventDefault();
        // Cyclops Surface / Reflection's "water disturbance" proof-of-
        // concept: triggers a bounded ripple on the nearest enabled Water/
        // Dark-Mirror Surface to the player — a plain debug trigger (like
        // KeyL/KeyK above), not a real gameplay action. Emits exactly ONE
        // semantic observation for the whole disturbance (see
        // ReflectionSystem.triggerDisturbance).
        const nearestSurface = findNearestImageSurface(world, player.position);
        if (nearestSurface) {
            reflectionSystem.triggerDisturbance(nearestSurface.id, { radius: 40, strength: 1, durationMs: 900, cause: 'input', observationSystem });
        }
    }
    if (event.code === 'KeyI') {
        event.preventDefault();
        manaicSystem.previewImpulse({ position: { ...player.position }, magnitude: 0.6 });
    }
    if (event.code === 'KeyM') {
        event.preventDefault();
        // Cyclops Audio's Master mute (spec section 99) — never touches any
        // authored/definition volume, only the one shared master gain
        // multiplier (see AudioSystem.setMasterMuted).
        audioSystem.setMasterMuted(!audioSystem.getMasterMuted());
    }
});

/** Debug-only helper for the KeyT test trigger above — never used by real gameplay/content, which should always name its OWN target Surface via `visual.surfaceDisturbance.surfaceId` (see PresentationSystem._triggerTimed). */
function findNearestImageSurface(world, fromPosition) {
    let nearest = null;
    let nearestDist = Infinity;
    for (const entity of world.allEntities()) {
        if (!entity.components.surface) continue;
        const dx = entity.position.x - fromPosition.x;
        const dy = entity.position.y - fromPosition.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < nearestDist) { nearestDist = dist; nearest = entity; }
    }
    return nearest;
}

function serializeEntityForDebug(entity, nowMs) {
    return {
        authoritative: {
            id: entity.id,
            type: entity.type,
            position: { x: Math.round(entity.position.x), y: Math.round(entity.position.y) },
            state: entity.state,
            tags: [...entity.tags],
            components: Object.keys(entity.components),
        },
        presentation: roundPresentationState(presentationSystem.getState(entity, nowMs)),
        activeResponses: presentationSystem.getActiveResponseNames(entity.id),
        availableInteractions: engine.interactionSystem
            .discover(player, entity, world)
            .map((d) => `${d.label}${d.available ? '' : ' (unavailable)'}`),
    };
}

function roundPresentationState(state) {
    const round = (n) => Math.round(n * 1000) / 1000;
    return {
        scale: round(state.scale),
        rotation: round(state.rotation),
        opacity: round(state.opacity),
        brightness: round(state.brightness),
        offset: { x: round(state.offsetX), y: round(state.offsetY) },
        // Cyclops Depth: shown separately from `authoritative.position`
        // above on purpose — F3 is the direct, literal proof that
        // elevation/depth are presentation numbers, never gameplay ones.
        visualElevation: round(state.elevation),
        visualDepth: round(state.depth),
        tint: state.tint ? { color: state.tint.color, alpha: round(state.tint.alpha) } : null,
        outlineCount: state.outlines.length,
        visible: state.visible,
    };
}

let fps = 60;

const gameLoop = new GameLoop({
    step: 1 / 60,
    update: (dt) => engine.update(dt),
    render: () => {
        const nowMs = performance.now();
        camera.follow(player.position, 1 / 60);

        const presentationStart = performance.now();
        presentationSystem.update(nowMs); // presentation ticks on the render clock, not the sim step
        depthSystem.update(); // reactive occlusion — cheap geometry, no allocations, no world/entity writes
        manaicSystem.update(nowMs); // delivery timing only; receiver systems own every resulting expression
        lightSystem.update(nowMs); // recompute per-entity light influence — reads World read-only, writes only into presentationSystem
        particleSystem.update(nowMs); // spawn/evolve/expire pooled particles — after lightSystem so emitter light sampling reuses this frame's already-computed sources
        reflectionSystem.update(nowMs); // resolve this frame's reflection descriptors — after lightSystem/particleSystem so Surface light sampling and reflected-particle culling reuse this frame's already-computed state
        audioSystem.update(nowMs); // re-pan/re-attenuate already-playing WORLD voices as the listener (Player) moves — never recalculated from Renderer/Camera state
        const presentationTime = performance.now() - presentationStart;

        const currentAction = engine.actionSystem.getCurrentAction(player.id);
        const activeTarget = currentAction
            ? {
                targetId: currentAction.targetId,
                interactionId: currentAction.interactionId,
                state: currentAction.state,
                progress: currentAction.progress,
                duration: currentAction.duration,
            }
            : null;
        renderer.renderFrame({ world, camera, activeTarget, presentationSystem, lightSystem, particleSystem, reflectionSystem, nowMs });
        gameLoop.lastActiveTarget = currentAction;
        gameLoop.lastPresentationTime = presentationTime;
    },
    onStats: (stats) => {
        const instantFps = 1000 / Math.max(stats.frameTime, 0.001);
        fps = fps * 0.9 + instantFps * 0.1;

        const observationsThisFrame = observationSystem.emittedThisFrame;
        observationSystem.resetFrameCounter();

        if (!debugOverlay.isVisible) return;

        const nowMs = performance.now();
        const hoveredEntity = inputSystem.hoveredEntityId ? world.getEntity(inputSystem.hoveredEntityId) : null;
        const currentAction = gameLoop.lastActiveTarget;
        const intent = engine.intentSystem.getIntent(player.id);

        debugOverlay.update({
            fps,
            frameTime: stats.frameTime,
            simTime: stats.simTime,
            renderTime: stats.renderTime,
            presentationTime: gameLoop.lastPresentationTime ?? 0,
            activeResponseCount: presentationSystem.getActiveResponseCount(),
            observationsThisFrame,
            observationSubscriberCount: observationSystem.subscriberCount,
            timestamps: {
                input: inputSystem.lastInputTimestamp,
                intent: intent?.timestamp ?? 0,
                sim: engine.lastSimTimestamp,
                frame: performance.now(),
            },
            intent,
            action: currentAction,
            entity: hoveredEntity ? serializeEntityForDebug(hoveredEntity, nowMs) : null,
            acknowledgeLatencyMs: presentationSystem.lastAcknowledgeLatencyMs,
            recentObservations: observationSystem.getRecent(12),
            particleBudget: particleSystem.getBudget(),
            reflectionBudget: reflectionSystem.getBudget(),
            movement: engine.movementSystem.getDebugState(),
            manaic: manaicSystem.getDebugState(),
            audio: audioSystem.getDebugState(),
            audioEvents: audioSystem.getRecentEvents(8),
        });
    },
});

gameLoop.start();

// Expose minimal read/debug access for manual console poking and for the
// project's own automated smoke test. Not part of the engine's
// architecture — purely a convenience hook, same spirit as the F3 overlay.
window.__cyclops = { world, player, engine, camera, presentationSystem, observationSystem, depthSystem, lightSystem, particleSystem, reflectionSystem, manaicSystem, audioSystem };
