// src/scene/main.js — Cyclops Scene v0.1's composition root for the "Living
// Scene 01" demo (scene.html). Deliberately its OWN small entry point,
// mirroring src/main.js's runtime demo structure exactly (same Engine/
// GameLoop/Camera/CanvasRenderer/Presentation+Depth+Light+Particles+
// Reflection wiring, same InputSystem, same F3 DebugOverlay) rather than
// touching the shared runtime demo/testWorld — Rule Zero: never modify
// working, already-regression-tested code to make a new milestone easier.
// The ONE genuinely new piece wired in below is SceneSystem itself, plus
// two debug keys (G: trigger the Scene's lightning event, R: reset).
//
// SceneSystem is constructed AFTER every collaborator it can compose
// exists, exactly the way ReflectionSystem is constructed after
// LightSystem/ParticleSystem — a plain dependency-injected collaborator,
// never a mega-system that builds its own World/Presentation/Light/etc.

import { createLivingScene01World } from '../content/sceneSeed.js';
import { Engine } from '../engine/Engine.js?v=reactive-compound-v0-1';
import { GameLoop } from '../engine/GameLoop.js';
import { Camera } from '../rendering/Camera.js';
import { CanvasRenderer } from '../rendering/CanvasRenderer.js';
import { PresentationSystem } from '../presentation/PresentationSystem.js?v=workshop-hoist-v1-1';
import { DepthSystem } from '../presentation/DepthSystem.js';
import { LightSystem } from '../presentation/LightSystem.js?v=propagation-v0-1';
import { ParticleSystem } from '../presentation/ParticleSystem.js?v=manaic-v0-1';
import { ReflectionSystem } from '../presentation/ReflectionSystem.js?v=propagation-v0-1';
import { AudioSystem } from '../audio/AudioSystem.js?v=zilo-ready-1';
import { startAmbientMotion } from '../presentation/ambientMotion.js';
import { startDepthPlacement } from '../presentation/depthPlacement.js';
import { ObservationSystem } from '../observation/ObservationSystem.js';
import { ManaicSystem } from '../manaic/ManaicSystem.js?v=scene-manaic-1';
import { InputSystem } from '../input/InputSystem.js';
import { ContextMenu } from '../ui/ContextMenu.js';
import { DebugOverlay } from '../ui/DebugOverlay.js?v=reactive-compound-v0-1';
import { InventoryPanel } from '../ui/InventoryPanel.js';
import { Toast } from '../ui/Toast.js';
import { SceneSystem } from './SceneSystem.js?v=workshop-hoist-v1-1';
import { SpatialCommitSystem } from '../spatial/SpatialCommitSystem.js?v=workshop-hoist-v1-1';

const gameRoot = document.getElementById('game-root');
const canvas = document.getElementById('game-canvas');
const renderer = new CanvasRenderer(canvas);
const debugOverlay = new DebugOverlay(document.body);

/** @type {object|null} the current session's live handles — rebuilt wholesale by boot() on Reset, exactly like Cyclops Map's PlayMode.stop()+start() rebuilds a fresh World rather than trying to partially revert one in place. */
let session = null;

function boot() {
    if (session) session.dispose();

    const { world, player } = createLivingScene01World();
    const engine = new Engine(world);
    const camera = new Camera({ viewportWidth: canvas.width, viewportHeight: canvas.height, smoothing: 0 });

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
    const manaicSystem = new ManaicSystem({
        world,
        eventBus: engine.eventBus,
        observationSystem,
        particleSystem,
        lightSystem,
        surfaceSystem: reflectionSystem,
    });

    // Cyclops Audio (this milestone) — a BRAND NEW instance every boot()
    // (including on Reset), so a fresh, unlocked AudioContext + empty voice
    // graph always matches the fresh World/Engine everything else above
    // gets — see AudioSystem.dispose() for why the OLD instance must fully
    // release its AudioContext in session.dispose() below rather than just
    // being garbage-collected.
    const audioSystem = new AudioSystem({ world, presentationSystem, getListenerPosition: () => player.position });
    presentationSystem.audioSystem = audioSystem;
    const spatialCommitSystem = new SpatialCommitSystem({ world, presentationSystem, observationSystem });

    // Cyclops Scene (this milestone) — constructed last, after every
    // collaborator it composes already exists, exactly like ReflectionSystem
    // above. Never builds World/Presentation/Light/Particles/Reflection/Audio
    // itself; only orchestrates calls into their own real, existing APIs.
    const sceneSystem = new SceneSystem({ world, presentationSystem, observationSystem, lightSystem, particleSystem, reflectionSystem, audioSystem, manaicSystem, spatialCommitSystem });
    sceneSystem.enter('living-scene-01');

    const contextMenu = new ContextMenu(gameRoot);
    const toast = new Toast(gameRoot);
    const inventoryPanel = new InventoryPanel(gameRoot, player.components.inventory, engine.eventBus);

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

    const unsubInspect = engine.eventBus.on('interaction:inspected', (payload) => {
        toast.show(`${payload.targetType} — ${payload.state}`);
    });
    const unsubFailed = engine.eventBus.on('action:failed', (payload) => {
        toast.show(`Can't do that (${payload.reason})`);
    });

    const onKeyDown = (event) => {
        if (event.code === 'F3') {
            event.preventDefault();
            debugOverlay.toggle();
        }
        if (event.code === 'KeyG') {
            event.preventDefault();
            // The Scene's one authored event in Living Scene 01 — see
            // sceneSeed.js's SceneDefinition. A plain debug trigger (same
            // spirit as the runtime demo's KeyL/KeyK/KeyT), not a real
            // gameplay action.
            sceneSystem.triggerEvent('environment.lightning', { intensity: 1 });
        }
        if (event.code === 'KeyR') {
            event.preventDefault();
            // "Reset Scene": rebuild the World fresh from authored content
            // and re-enter the same Scene — the WORLD-level half of reset,
            // aligned with Cyclops Map's own PLAY -> STOP -> PLAY discipline
            // rather than a second, Scene-only revert mechanism (see
            // SceneSystem.js's own header for why Scene itself only resets
            // what it owns).
            boot();
        }
        if (event.code === 'KeyI') {
            event.preventDefault();
            manaicSystem.previewImpulse({ position: { ...player.position }, magnitude: 0.6 });
        }
        if (event.code === 'KeyM') {
            event.preventDefault();
            audioSystem.setMasterMuted(!audioSystem.getMasterMuted());
        }
    };
    window.addEventListener('keydown', onKeyDown);

    let fps = 60;
    let lastPresentationTime = 0;
    let lastActiveTarget = null;

    const gameLoop = new GameLoop({
        step: 1 / 60,
        update: (dt) => engine.update(dt),
        render: () => {
            const nowMs = performance.now();
            camera.follow(player.position, 1 / 60);

            const presentationStart = performance.now();
            spatialCommitSystem.update(nowMs);
            presentationSystem.update(nowMs);
            depthSystem.update();
            manaicSystem.update(nowMs);
            lightSystem.update(nowMs);
            particleSystem.update(nowMs);
            reflectionSystem.update(nowMs);
            audioSystem.update(nowMs); // re-pan/re-attenuate already-playing WORLD voices (e.g. the campfire loop) as the listener moves
            sceneSystem.update(nowMs); // resets Scene's per-frame event budget — cheap, no allocations
            lastPresentationTime = performance.now() - presentationStart;

            const currentAction = engine.actionSystem.getCurrentAction(player.id);
            lastActiveTarget = currentAction
                ? { targetId: currentAction.targetId, interactionId: currentAction.interactionId, state: currentAction.state, progress: currentAction.progress, duration: currentAction.duration }
                : null;
            renderer.renderFrame({ world, camera, activeTarget: lastActiveTarget, presentationSystem, lightSystem, particleSystem, reflectionSystem, nowMs });
        },
        onStats: (stats) => {
            const instantFps = 1000 / Math.max(stats.frameTime, 0.001);
            fps = fps * 0.9 + instantFps * 0.1;

            const observationsThisFrame = observationSystem.emittedThisFrame;
            observationSystem.resetFrameCounter();

            if (!debugOverlay.isVisible) return;

            const nowMs = performance.now();
            const hoveredEntity = inputSystem.hoveredEntityId ? world.getEntity(inputSystem.hoveredEntityId) : null;
            const intent = engine.intentSystem.getIntent(player.id);

            debugOverlay.update({
                fps,
                frameTime: stats.frameTime,
                simTime: stats.simTime,
                renderTime: stats.renderTime,
                presentationTime: lastPresentationTime,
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
                action: lastActiveTarget,
                entity: hoveredEntity ? { authoritative: { id: hoveredEntity.id, type: hoveredEntity.type, state: hoveredEntity.state } } : null,
                acknowledgeLatencyMs: presentationSystem.lastAcknowledgeLatencyMs,
                recentObservations: observationSystem.getRecent(12),
                particleBudget: particleSystem.getBudget(),
                reflectionBudget: reflectionSystem.getBudget(),
                movement: engine.movementSystem.getDebugState(),
                manaic: manaicSystem.getDebugState(),
                scene: sceneSystem.getDebugState(),
                sceneEvents: sceneSystem.getRecentEvents(8),
                audio: audioSystem.getDebugState(),
                audioEvents: audioSystem.getRecentEvents(8),
            });
        },
    });
    gameLoop.start();

    session = {
        world, player, engine, camera, presentationSystem, observationSystem,
        depthSystem, lightSystem, particleSystem, reflectionSystem, manaicSystem, audioSystem, spatialCommitSystem, sceneSystem,
        inputSystem, gameLoop,
        dispose() {
            gameLoop.stop();
            inputSystem.detach();
            window.removeEventListener('keydown', onKeyDown);
            unsubInspect();
            unsubFailed();
            contextMenu.el.remove();
            toast.el.remove();
            inventoryPanel.el.remove();
            // Cyclops Audio: exit the Scene (stops/cancels its owned
            // loops/scheduled layers) THEN fully release the AudioContext
            // itself — see AudioSystem.dispose()'s own header for why this
            // must happen explicitly rather than relying on GC.
            sceneSystem.exit();
            manaicSystem.dispose();
            spatialCommitSystem.reset();
            lightSystem.reset();
            audioSystem.dispose();
        },
    };

    // Expose for manual console poking and the project's own automated
    // tests — same spirit as the runtime demo's `window.__cyclops`.
    window.__cyclopsScene = session;
}

boot();
