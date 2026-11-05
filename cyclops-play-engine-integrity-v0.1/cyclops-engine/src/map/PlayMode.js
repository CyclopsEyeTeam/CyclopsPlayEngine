// PlayMode — the defining feature of Cyclops Map (spec sections 17-19).
//
// PRESS PLAY takes whatever's currently authored in the editor World,
// serializes it (MapSerializer.serializeWorld — the same function Save
// uses) and immediately rebuilds a completely independent, real Cyclops
// Engine session from that data: a fresh World, Engine, Camera,
// InputSystem, PresentationSystem, and ObservationSystem, wired together
// exactly the way src/main.js wires the runtime demo, driven by its own
// GameLoop against the SAME canvas/CanvasRenderer the editor was just
// drawing through.
//
// Because Play gets its own World built fresh from a snapshot, the
// authored editor World is never touched while playing — there is no
// "restore" step needed on Stop (spec section 18) beyond simply discarding
// everything Play built. That also means STOP is instant: nothing to
// serialize back, nothing to undo, nothing to reconcile.
//
// No manual export step, no save-to-disk, no page reload — AUTHORED DATA
// -> runtime clone -> PLAY, exactly the shape spec section 19 asks for.

import { Engine } from '../engine/Engine.js?v=space-seam-2';
import { GameLoop } from '../engine/GameLoop.js';
import { Camera } from '../rendering/Camera.js?v=reflection-v0-6';
import { PresentationSystem } from '../presentation/PresentationSystem.js?v=true-inclined-service-ramp-v1-1';
import { DepthSystem } from '../presentation/DepthSystem.js';
import { LightSystem } from '../presentation/LightSystem.js?v=propagation-v0-1';
import { ParticleSystem } from '../presentation/ParticleSystem.js?v=manaic-v0-1';
import { ReflectionSystem } from '../presentation/ReflectionSystem.js?v=propagation-v0-1';
import { AudioSystem } from '../audio/AudioSystem.js?v=audio-source-authoring-1';
import { startAuthoredAudioSources } from '../audio/startAuthoredAudioSources.js?v=audio-source-authoring-1';
import { startAmbientMotion } from '../presentation/ambientMotion.js';
import { startDepthPlacement } from '../presentation/depthPlacement.js';
import { ObservationSystem } from '../observation/ObservationSystem.js';
import { SceneSystem } from '../scene/SceneSystem.js?v=true-inclined-service-ramp-v1-1';
import { SpatialCommitSystem } from '../spatial/SpatialCommitSystem.js?v=true-inclined-service-ramp-v1-1';
import { ManaicSystem } from '../manaic/ManaicSystem.js?v=scene-manaic-1';
import { EyePerformanceSystem } from '../eye/EyePerformanceSystem.js?v=eye-semantic-v0-2';
import { InputSystem } from '../input/InputSystem.js?v=direct-interaction-v2-1';
import { ContextMenu } from '../ui/ContextMenu.js?v=direct-interaction-v2-1';
import { Toast } from '../ui/Toast.js';
import { InventoryPanel } from '../ui/InventoryPanel.js';
import { serializeWorld, buildWorldFromMapData } from '../content/MapSerializer.js?v=geometry-maps-1';
import { MoveNetworkSystem } from '../move-network/MoveNetworkSystem.js?v=true-inclined-service-ramp-v1-1';
import { MoveInteractionAdapter } from '../move-network/MoveInteractionAdapter.js?v=direct-interaction-v2-1';

export class PlayMode {
    constructor({ canvas, renderer, hostElement, getEditorWorld, editorObservation }) {
        this.canvas = canvas;
        this.renderer = renderer;
        this.hostElement = hostElement;
        this.getEditorWorld = getEditorWorld;
        this.editorObservation = editorObservation;
        this.active = false;
    }

    start() {
        const mapData = serializeWorld(this.getEditorWorld());
        const { world, player } = buildWorldFromMapData(mapData);

        this.world = world;
        this.player = player;
        this.engine = new Engine(world);
        this.camera = new Camera({ viewportWidth: this.canvas.width, viewportHeight: this.canvas.height, smoothing: 0 });
        this.observation = new ObservationSystem();
        // R3 resolution is authoritative without an observer; Map PLAY
        // records each resolved world moment once, after its consequences.
        this.engine.worldMoments.observationSystem = this.observation;
        this.presentation = new PresentationSystem(this.engine.eventBus, this.observation, world);
        this.depth = new DepthSystem({ world, presentationSystem: this.presentation, getFocusEntityId: () => player.id });
        // Cyclops Light: same real LightSystem the runtime demo uses (see
        // src/main.js) — an authored Light placed via the palette
        // illuminates nearby content in Play mode exactly the way it would
        // in the real runtime, without PlayMode needing any Light-specific
        // code beyond constructing and ticking it like Depth.
        this.light = new LightSystem({ world, presentationSystem: this.presentation });
        // Cyclops Particles: same real ParticleSystem the runtime demo uses
        // (see src/main.js) — an authored emitter (or Tree's chop impact,
        // or the spellImpact test keybinding) works in Play mode exactly
        // the way it would in the real runtime, without PlayMode needing
        // any Particle-specific code beyond constructing/ticking it like
        // Depth/Light already are.
        this.particles = new ParticleSystem({ world, presentationSystem: this.presentation, lightSystem: this.light, camera: this.camera });
        this.presentation.particleSystem = this.particles;
        this.presentation.lightSystem = this.light;
        // Cyclops Surface / Reflection: same real ReflectionSystem the
        // runtime demo uses (see src/main.js) — an authored Water/Polished-
        // Metal/Dark-Mirror Surface placed via the palette reflects Play
        // mode's real Player/Tree/Light/Particles exactly the way it would
        // in the real runtime, without PlayMode needing any Reflection-
        // specific code beyond constructing/ticking it like Depth/Light/
        // Particles already are.
        this.reflection = new ReflectionSystem({ world, presentationSystem: this.presentation, lightSystem: this.light, particleSystem: this.particles, camera: this.camera });
        this.presentation.reflectionSystem = this.reflection;
        // Manaic only translates authored real-world events into spatial
        // Impulses and routes them to explicitly opted-in response owners.
        // Particle, Light, and the existing Surface/Reflection owner remain
        // responsible for their own expression and lifetime.
        this.manaic = new ManaicSystem({
            world,
            eventBus: this.engine.eventBus,
            observationSystem: this.observation,
            particleSystem: this.particles,
            lightSystem: this.light,
            surfaceSystem: this.reflection,
        });
        // Optional authored meaning -> Eye performance translation. It
        // listens to this Play session's real EventBus, resolves only Eye
        // channels, and delegates every animation to existing Motion.
        this.eye = new EyePerformanceSystem({
            world,
            eventBus: this.engine.eventBus,
            presentationSystem: this.presentation,
            observationSystem: this.observation,
        });
        // Cyclops Audio: same real AudioSystem the runtime demo / Scene demo
        // use (see src/main.js, src/scene/main.js) — a fresh AudioContext +
        // voice graph every Play session, listener position always read live
        // from Play's own real player, exactly the same pattern as Depth/
        // Light/Particles/Reflection above. Constructed before Scene so
        // Scene can dispatch `{system:'audio', ...}` responses to it.
        this.audio = new AudioSystem({ world, presentationSystem: this.presentation, getListenerPosition: () => this.player.position });
        this.presentation.audioSystem = this.audio;
        // Placed Audio Sources are authored Entities, started through the
        // same public loop API Scene ambience uses. The helper only bridges
        // authored intent into Audio ownership; it performs no playback math.
        this.authoredAudioSources = startAuthoredAudioSources(world, this.audio, this);
        this.spatial = new SpatialCommitSystem({
            world,
            presentationSystem: this.presentation,
            observationSystem: this.observation,
        });
        // Cyclops Scene (this milestone): constructed last, after every
        // collaborator it composes already exists — same discipline as
        // Reflection/Audio above. Auto-enters the Scene this map names (see
        // World.sceneId / MapSerializer.js) if one is registered; a map
        // with no sceneId (every map saved before this milestone included)
        // simply plays with no active Scene, exactly as before this
        // milestone existed.
        this.scene = new SceneSystem({ world, presentationSystem: this.presentation, observationSystem: this.observation, lightSystem: this.light, particleSystem: this.particles, reflectionSystem: this.reflection, audioSystem: this.audio, manaicSystem: this.manaic, spatialCommitSystem: this.spatial });
        if (world.sceneId) this.scene.enter(world.sceneId);
        // Move Network observes Motion timing and requests existing Scene
        // events. It owns neither domain and adds no playback clock.
        this.moveNetwork = world.moveNetworkDefinition
            ? new MoveNetworkSystem({
                world,
                sceneSystem: this.scene,
                presentationSystem: this.presentation,
                observationSystem: this.observation,
                definition: world.moveNetworkDefinition,
            })
            : null;
        this.moveNetwork?.start();
        // Cyclops Motion: same generic AMBIENT-clip startup as src/main.js
        // (see ambientMotion.js) — an authored entity placed via the
        // palette (e.g. a "willow") sways in Play mode the same way it
        // would in the real runtime, without PlayMode knowing it exists.
        startAmbientMotion(world, this.presentation);
        startDepthPlacement(world, this.presentation);

        this.contextMenu = new ContextMenu(this.hostElement);
        this.toast = new Toast(this.hostElement);
        this.inventoryPanel = new InventoryPanel(this.hostElement, player.components.inventory, this.engine.eventBus);

        // Optional authored direct control does not bypass the normal input
        // path. It contributes ordinary InteractionDefinitions whose effects
        // request existing Moves; the adapter owns no world consequence.
        this.moveInteraction = this.moveNetwork?.definition?.directControl
            ? new MoveInteractionAdapter({
                world,
                eventBus: this.engine.eventBus,
                interactionSystem: this.engine.interactionSystem,
                moveNetworkSystem: this.moveNetwork,
                presentationSystem: this.presentation,
                observationSystem: this.observation,
                onFeedback: (message) => this.toast.show(message),
            })
            : null;
        this.moveInteraction?.start();

        this.input = new InputSystem(this.canvas, {
            world,
            getPlayer: () => this.player,
            camera: this.camera,
            interactionSystem: this.engine.interactionSystem,
            intentSystem: this.engine.intentSystem,
            eventBus: this.engine.eventBus,
            // Pointer picking follows the same resolved position already
            // consumed by CanvasRenderer. This is a read-only receptor:
            // World position and explicit Spatial Commit remain untouched.
            getPresentedPosition: (entity) => {
                const state = this.presentation.getState(entity, performance.now());
                return {
                    x: entity.position.x + (state.offsetX ?? 0),
                    y: entity.position.y + (state.offsetY ?? 0) - (state.elevation ?? 0),
                };
            },
            onDismissContextMenu: () => this.contextMenu.hide(),
            onRequestContextMenu: ({ target, screen, discovered }) => {
                const items = discovered.map((d) => ({
                    id: d.id,
                    label: d.label,
                    available: d.available,
                    requestable: d.requestable,
                    reasons: d.reasons,
                }));
                items.push({ id: 'cancel', label: 'Cancel', available: true });
                this.contextMenu.show({ screen, title: target.type.toUpperCase(), items }, (chosenId) => {
                    if (chosenId === 'cancel') {
                        this.engine.intentSystem.setIntent(player.id, { type: 'cancel' });
                        return;
                    }
                    this.engine.intentSystem.setIntent(player.id, { type: 'interact', targetId: target.id, interactionId: chosenId });
                });
            },
        });
        this.input.attach();

        // Same visual-only jump as the runtime demo (main.js) — Play mode is
        // real Cyclops Engine gameplay, so it gets the same Cyclops Depth
        // proof-of-concept. Never touches Intent/position; harmless to
        // detach on stop() like everything else Play mode owns.
        this._onKeyDown = (event) => {
            if (event.code === 'Space') {
                event.preventDefault();
                this.presentation.fireResponse(player.id, 'visualJump', { cause: 'input' });
            }
            if (event.code === 'KeyL') {
                event.preventDefault();
                this.light.fireLightning({ observationSystem: this.observation, cause: 'input' });
            }
            if (event.code === 'KeyK') {
                event.preventDefault();
                this.presentation.fireResponse(player.id, 'spellImpact', { cause: 'input' });
            }
            if (event.code === 'KeyT') {
                event.preventDefault();
                const nearest = this._findNearestSurface(player.position);
                if (nearest) this.reflection.triggerDisturbance(nearest.id, { radius: 40, strength: 1, durationMs: 900, cause: 'input', observationSystem: this.observation });
            }
            if (event.code === 'KeyI') {
                event.preventDefault();
                this.manaic.previewImpulse({ position: { ...player.position }, magnitude: 0.6 });
            }
            if (event.code === 'KeyG') {
                event.preventDefault();
                // Cyclops Scene debug trigger — same spirit as KeyL/KeyK/KeyT
                // above: a plain manual trigger for whatever the current
                // map's Scene (if any) names as `environment.lightning`. A
                // no-op (logged, never a crash) when no Scene is active.
                this.scene.triggerEvent('environment.lightning', { intensity: 1 });
            }
            if (event.code === 'KeyM') {
                event.preventDefault();
                // Cyclops Audio debug mute toggle — same key/spirit as
                // src/main.js and src/scene/main.js's own KeyM.
                this.audio.setMasterMuted(!this.audio.getMasterMuted());
            }
        };
        window.addEventListener('keydown', this._onKeyDown);

        this._unsubInspect = this.engine.eventBus.on('interaction:inspected', (payload) => {
            this.toast.show(`${payload.targetType} — ${payload.state}`);
        });
        this._unsubFailed = this.engine.eventBus.on('action:failed', (payload) => {
            this.toast.show(`Can't do that (${payload.reason})`);
        });

        this.loop = new GameLoop({
            step: 1 / 60,
            update: (dt) => this.engine.update(dt),
            render: () => {
                const nowMs = performance.now();
                this.camera.follow(this.player.position, 1 / 60);
                this.eye.update(nowMs);
                this.spatial?.update(nowMs);
                this.presentation.update(nowMs);
                this.moveNetwork?.update(nowMs);
                this.moveInteraction?.update();
                this.depth.update();
                this.manaic.update(nowMs);
                this.light.update(nowMs);
                this.particles.update(nowMs);
                this.reflection.update(nowMs);
                this.audio.update(nowMs); // re-pan/re-attenuate already-playing WORLD voices as the listener (player) moves
                // Cyclops Scene: resets Scene's per-frame event budget — cheap,
                // no allocations. (Pre-existing gap discovered while wiring
                // Audio into Play mode: src/main.js and src/scene/main.js both
                // already call this every frame; Play mode never did, which
                // would otherwise permanently lock Scene's frame event budget
                // after the very first frame it was hit — fixed here rather
                // than left for a future Integrity Pass, since it's a one-line,
                // zero-risk correction directly adjacent to this milestone's
                // own Scene/Audio wiring.)
                this.scene?.update(nowMs);
                const currentAction = this.engine.actionSystem.getCurrentAction(this.player.id);
                const activeTarget = currentAction
                    ? {
                        targetId: currentAction.targetId,
                        interactionId: currentAction.interactionId,
                        state: currentAction.state,
                        progress: currentAction.progress,
                        duration: currentAction.duration,
                    }
                    : null;
                this.renderer.renderFrame({ world, camera: this.camera, activeTarget, presentationSystem: this.presentation, lightSystem: this.light, particleSystem: this.particles, reflectionSystem: this.reflection, nowMs });
            },
        });
        this.loop.start();

        this.active = true;
        this.editorObservation.emit({ category: 'editor', type: 'editor.playStarted' });
    }

    /** Debug-only helper for the KeyT test trigger above — real content should always name its own target Surface via `visual.surfaceDisturbance.surfaceId`. */
    _findNearestSurface(fromPosition) {
        let nearest = null;
        let nearestDist = Infinity;
        for (const entity of this.world.allEntities()) {
            if (!entity.components.surface) continue;
            const dx = entity.position.x - fromPosition.x;
            const dy = entity.position.y - fromPosition.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < nearestDist) { nearestDist = dist; nearest = entity; }
        }
        return nearest;
    }

    stop() {
        this.loop.stop();
        this.input.detach();
        window.removeEventListener('keydown', this._onKeyDown);
        this._unsubInspect?.();
        this._unsubFailed?.();
        this.contextMenu.el.remove();
        this.toast.el.remove();
        this.inventoryPanel.el.remove();
        // Cyclops Scene: exits the active instance (drops its bindings/
        // cooldowns/trace) — never touches the SceneDefinition itself
        // (Hard Invariant 15: PLAY/STOP must never pollute authored Scene
        // data). The World this Scene ran against is discarded right below
        // anyway, same as everything else Play built.
        this.scene?.exit();
        this.moveInteraction?.dispose();
        this.moveNetwork?.reset();
        // Lifecycle, not gameplay: pending world moments end without
        // consequence before the runtime World is discarded.
        this.engine?.worldMoments?.dispose();
        this.manaic?.dispose();
        this.eye?.dispose();
        this.light?.reset();
        // Session discard is the authoritative Edit/Play boundary, but each
        // presentation owner still gets its existing explicit cleanup call.
        // This keeps the no-ghost lifecycle inspectable even to a diagnostic
        // that retains an old session reference; no cross-domain reset path
        // or authored restore write is introduced.
        this.particles?.reset();
        this.reflection?.reset();
        this.spatial?.reset();
        this.presentation?.reset();
        // Cyclops Audio: fully release this Play session's AudioContext —
        // see AudioSystem.dispose()'s own header for why this must happen
        // explicitly (browsers cap the number of live AudioContexts, and a
        // new one is constructed on every PLAY) rather than relying on GC,
        // same fix already applied to src/scene/main.js's session.dispose().
        this.audio?.dispose();
        this.renderer.releaseReflectionTargets?.();

        // Nothing to restore: the editor World was never mutated by Play —
        // everything above ran against its own fresh clone, which simply
        // becomes garbage the moment we stop referencing it here.
        this.world = this.engine = this.camera = this.presentation = this.observation = this.depth = this.light = this.particles = this.reflection = this.scene = this.audio = this.manaic = this.moveNetwork = this.moveInteraction = this.spatial = null;
        this.input = this.contextMenu = this.toast = this.inventoryPanel = null;

        this.active = false;
        this.editorObservation.emit({ category: 'editor', type: 'editor.playStopped' });
    }
}
