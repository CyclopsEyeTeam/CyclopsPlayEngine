// ZiloPlayer's one adapter to Cyclops presentation. It operates on named
// CompoundInstances and public Scene/System APIs; it never knows child counts
// and contains no drawing, light, reflection, colour, or motion calculations.

import '../content/entities.js?v=production-authoring-1';
import { World } from '../world/World.js';
import { createCompoundInstance } from '../content/CompoundRegistry.js?v=production-authoring-1';
import { getEntityDefinition } from '../content/ContentRegistry.js';
import { CanvasRenderer } from '../rendering/CanvasRenderer.js?v=zilo-composition-output-v1';
import { Camera } from '../rendering/Camera.js?v=reflection-v0-6';
import { PresentationSystem } from '../presentation/PresentationSystem.js?v=workshop-hoist-v1-1';
import { LightSystem } from '../presentation/LightSystem.js?v=propagation-v0-1';
import { ParticleSystem } from '../presentation/ParticleSystem.js?v=manaic-v0-1';
import { ReflectionSystem } from '../presentation/ReflectionSystem.js?v=propagation-v0-1';
import { SceneSystem } from '../scene/SceneSystem.js?v=workshop-hoist-v1-1';
import { SpatialCommitSystem } from '../spatial/SpatialCommitSystem.js?v=workshop-hoist-v1-1';
import { ObservationSystem } from '../observation/ObservationSystem.js';
import { EventBus } from '../events/EventBus.js';
import { Engine } from '../engine/Engine.js?v=reactive-compound-v0-1';
import { ManaicSystem } from '../manaic/ManaicSystem.js?v=scene-manaic-1';
import { EyePerformanceSystem } from '../eye/EyePerformanceSystem.js?v=eye-semantic-v0-2';
import { createDefaultEyePerformanceDefinition } from '../eye/EyePerformanceDefinition.js?v=eye-semantic-v0-2';
import { GameLoop } from '../engine/GameLoop.js';
import { startAmbientMotion } from '../presentation/ambientMotion.js';
import { hexToOklch, resolveInfiniteColor } from '../color/InfiniteColor.js';
import { buildWorldFromMapData, installParticleDefinitions } from '../content/MapSerializer.js?v=production-authoring-2';
import { ZiloAudioExpressionBridge } from './ZiloAudioExpressionBridge.js?v=2';
import { ZILO_AMBIENT_SURROUND_SCHEMA } from './ZiloAmbientSurroundReceptor.js?v=ambient-surround-v1';
import {
    ZILO_AUDIO_EXPRESSION_DEFINITION,
    ZILO_AMBIENT_FLOOR_RESPONSE,
    ZILO_EDGE_VIBRANCE_ENTITY_IDS,
    ZILO_EDGE_VIBRANCE_RESPONSE,
    ZILO_ENVIRONMENTAL_TRACE_DURATION_MS,
    ZILO_ENVIRONMENTAL_TRACE_RESPONSE_NAMES,
    ZILO_TRACK_IDENTITY_RESPONSE_NAMES,
    ZILO_PASSIVE_ATMOSPHERE_ENTITY_IDS,
    ZILO_SIDE_AMBIENCE_ENTITY_IDS,
    ZILO_SIDE_AMBIENCE_RESPONSE,
    authorZiloEnvironmentalTraceResponses,
    authorZiloTrackIdentityResponses,
    createZiloAudioManaicDefinition,
    ziloRoomEntries,
} from '../content/ziloLivingDisplaySeed.js?v=drawplayer-migration-pass-6-1';

export const ZILO_LOGICAL_DISPLAY = Object.freeze({ width: 987, height: 610 });

const PRESENCE_CHOREOGRAPHY = Object.freeze({ revealDelayMs: 90, settleMs: 260, history: 24 });
const ENVIRONMENTAL_TRACE_HISTORY_LIMIT = 12;
const AMBIENT_SURROUND = Object.freeze({
    // Product chrome should breathe more slowly than the logical display.
    // This cadence also prevents per-frame CSS mutation in long sessions.
    publishIntervalMs: 180,
    materialHueDelta: 0.7,
    materialPresenceDelta: 0.012,
    history: 16,
});

const AMBIENT_ROOM_SAMPLES = Object.freeze({
    ceiling: 'zilo-room-mechanism-recess-1',
    floor: 'zilo-room-floor-1',
});

const AMBIENT_MECHANISM_ACCENT_TAGS = Object.freeze({
    fair: 'fair-infinity-core',
    random: 'random-spiral-core',
    vibe: 'mechanical-eye-iris',
});

function clampUnit(value) {
    return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
}

function hueDistance(a, b) {
    return Math.abs(((a - b + 540) % 360) - 180);
}

function weightedHue(samples, fallback) {
    let x = 0;
    let y = 0;
    let total = 0;
    for (const sample of samples) {
        const weight = Math.max(0, sample.weight ?? 0);
        const radians = sample.hue * Math.PI / 180;
        x += Math.cos(radians) * weight;
        y += Math.sin(radians) * weight;
        total += weight;
    }
    if (total <= 0.0001 || Math.hypot(x, y) <= 0.0001) return fallback;
    return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

// Zilo Direct Presence v1 is deliberately a sparse product performance. Raw
// pointer motion is already mapped by the recovered DrawPlayer display; these
// limits decide when one logical movement is meaningful enough to ask the
// existing Eye performer for a short LOOK acknowledgement.
const DIRECT_PRESENCE = Object.freeze({
    enterDelayMs: 240,
    materialDistance: 92,
    directionalDeadZone: 84,
    reacquireMs: 720,
    settleMs: 760,
    leaveSettleMs: 180,
    transitionSettleMs: 560,
    history: 24,
});

const DIRECT_PRESENCE_LOOK = Object.freeze({
    left: Object.freeze({ input: 'zilo:direct-presence.look-left', performanceId: 'eye-direct-presence-left', motionClip: 'mechanical-eye-focus-left' }),
    centre: Object.freeze({ input: 'zilo:direct-presence.look-centre', performanceId: 'eye-direct-presence-centre', motionClip: 'mechanical-eye-focus-centre' }),
    right: Object.freeze({ input: 'zilo:direct-presence.look-right', performanceId: 'eye-direct-presence-right', motionClip: 'mechanical-eye-focus-right' }),
});

const MODES = Object.freeze({
    fair: {
        definitionId: 'fair-infinity-v1', sceneId: 'fair-infinity-performance',
        anchor: { x: 304, y: 176 }, home: 'left balance cradle',
    },
    random: {
        definitionId: 'random-spiral-v1', sceneId: 'random-spiral-performance',
        anchor: { x: 336, y: 176 }, home: 'right turning cradle',
    },
    vibe: {
        definitionId: 'mechanical-eye-v1', sceneId: 'mechanical-eye-performance',
        anchor: { x: 320, y: 170 }, home: 'central observer cradle',
    },
});

const VIBE_ATTENTION = Object.freeze({
    idle: { input: 'vibe:attention.idle', kind: 'state' },
    listening: { input: 'vibe:attention.listening', kind: 'state' },
    considering: { input: 'vibe:attention.considering', kind: 'event' },
    found: { input: 'vibe:attention.found', kind: 'event' },
    uncertain: { input: 'vibe:attention.uncertain', kind: 'event' },
    handoff: { input: 'track-transition:handoff', kind: 'event' },
});

const VIBE_ATTENTION_STATES = Object.freeze(['idle', 'listening']);

function createZiloEyePerformanceDefinition() {
    const definition = createDefaultEyePerformanceDefinition();
    definition.bindings.push(
        {
            id: 'eye-vibe-idle-binding',
            input: VIBE_ATTENTION.idle.input,
            kind: 'state',
            performanceId: 'eye-vibe-idle',
            enabled: true,
        },
        {
            id: 'eye-vibe-listening-binding',
            input: VIBE_ATTENTION.listening.input,
            kind: 'state',
            performanceId: 'eye-vibe-listening',
            enabled: true,
        },
        {
            id: 'eye-vibe-considering-binding',
            input: VIBE_ATTENTION.considering.input,
            kind: 'event',
            performanceId: 'eye-vibe-considering',
            enabled: true,
        },
        {
            id: 'eye-vibe-found-binding',
            input: VIBE_ATTENTION.found.input,
            kind: 'event',
            performanceId: 'eye-vibe-found',
            enabled: true,
        },
        {
            id: 'eye-vibe-uncertain-binding',
            input: VIBE_ATTENTION.uncertain.input,
            kind: 'event',
            performanceId: 'eye-vibe-uncertain',
            enabled: true,
        },
        {
            id: 'eye-measured-audio-structure-binding',
            input: 'audio:measured-structure',
            kind: 'event',
            performanceId: 'eye-measured-audio-attention',
            enabled: true,
        },
        {
            id: 'eye-track-transition-handoff-binding',
            input: 'track-transition:handoff',
            kind: 'event',
            performanceId: 'eye-track-transition-handoff',
            enabled: true,
        },
        {
            id: 'eye-track-transition-arrive-binding',
            input: 'track-transition:arrive',
            kind: 'event',
            performanceId: 'eye-track-transition-arrive',
            enabled: true,
        },
        ...Object.entries(DIRECT_PRESENCE_LOOK).map(([direction, rule]) => ({
            id: `eye-direct-presence-${direction}-binding`,
            input: rule.input,
            kind: 'state',
            performanceId: rule.performanceId,
            enabled: true,
        })),
    );
    definition.performances.push(
        {
            id: 'eye-vibe-idle',
            label: 'VIBE Idle',
            durationMs: null,
            contributions: [{
                channel: 'look',
                priority: 28,
                motionClip: 'mechanical-eye-focus-centre',
                targetTag: 'mechanical-eye-focus',
            }],
        },
        {
            id: 'eye-vibe-listening',
            label: 'VIBE Listening',
            durationMs: null,
            contributions: [{
                channel: 'look',
                priority: 40,
                motionClip: 'mechanical-eye-focus-centre',
                targetTag: 'mechanical-eye-focus',
            }],
        },
        {
            id: 'eye-vibe-considering',
            label: 'VIBE Considering',
            durationMs: 250,
            contributions: [
                {
                    channel: 'look',
                    priority: 72,
                    motionClip: 'mechanical-eye-focus-left',
                    targetTag: 'mechanical-eye-focus',
                },
                {
                    channel: 'blink',
                    priority: 68,
                    motionClip: 'mechanical-eye-open',
                    targetTag: 'mechanical-eye-aperture',
                },
            ],
        },
        {
            id: 'eye-vibe-found',
            label: 'VIBE Continuity Found',
            durationMs: 250,
            contributions: [{
                channel: 'look',
                priority: 84,
                motionClip: 'mechanical-eye-focus-right',
                targetTag: 'mechanical-eye-focus',
            }],
        },
        {
            id: 'eye-vibe-uncertain',
            label: 'VIBE Honest Fallback',
            durationMs: 250,
            contributions: [{
                channel: 'look',
                priority: 84,
                motionClip: 'mechanical-eye-focus-centre',
                targetTag: 'mechanical-eye-focus',
            }],
        },
        {
            id: 'eye-measured-audio-attention',
            label: 'Measured Structural Attention',
            durationMs: 420,
            contributions: [{
                channel: 'pupil',
                priority: 24,
                motionClip: 'mechanical-eye-focus-centre',
                targetTag: 'mechanical-eye-focus',
            }],
        },
        {
            id: 'eye-track-transition-handoff',
            label: 'Track Handoff Blink',
            durationMs: 360,
            contributions: [{
                channel: 'blink',
                priority: 90,
                motionClip: 'mechanical-eye-close',
                targetTag: 'mechanical-eye-aperture',
            }],
        },
        {
            id: 'eye-track-transition-arrive',
            label: 'Track Arrival Attention',
            durationMs: 520,
            contributions: [
                {
                    channel: 'blink',
                    priority: 92,
                    motionClip: 'mechanical-eye-open',
                    targetTag: 'mechanical-eye-aperture',
                },
                {
                    channel: 'pupil',
                    priority: 88,
                    motionClip: 'mechanical-eye-focus-centre',
                    targetTag: 'mechanical-eye-focus',
                },
            ],
        },
        ...Object.entries(DIRECT_PRESENCE_LOOK).map(([direction, rule]) => ({
            id: rule.performanceId,
            label: `Direct Presence ${direction[0].toUpperCase()}${direction.slice(1)}`,
            durationMs: null,
            contributions: [{
                channel: 'look',
                // Above calm LISTENING (40), but below CONSIDERING/FOUND/
                // UNCERTAIN (72+) and transition meaning (handled by the
                // product suppression gate as well as channel priorities).
                priority: 46,
                motionClip: rule.motionClip,
                targetTag: 'mechanical-eye-focus',
            }],
        })),
    );
    return definition;
}

// Product composition, not a new runtime owner. Each compound child remains
// an ordinary Light or Surface; these optional authored profiles only decide
// which of the four truthful measured roles it is willing to express.
function authorMechanismExpressionReceivers(entities) {
    for (const entity of entities) {
        if (entity.components?.light) {
            entity.components.manaicLightResponse = {
                id: `${entity.id}:zilo-audio-structure`,
                enabled: true,
                kinds: ['audio-structure', 'track-transition-handoff', 'track-transition-arrive'],
                intensityScale: 0.1,
                durationMs: 760,
                colorInfluence: { lightness: 0.035, saturation: -0.015 },
            };
        }
        if (entity.components?.surface) {
            entity.components.manaicSurfaceResponse = {
                id: `${entity.id}:zilo-audio-weight`,
                enabled: true,
                kinds: ['audio-weight', 'track-transition-arrive'],
                property: 'reflectivity',
                peakContribution: 0.1,
                durationMs: 1100,
            };
        }
    }
    return entities;
}

export class ZiloCyclopsDisplay {
    constructor(canvas, onModeRequest = null, {
        compositionOutput = false,
        withholdCeilingPoints = false,
        withholdHorizonBridge = false,
        withholdAmbientFloor = false,
        withholdEdgeVibrance = false,
        withholdSideAmbience = false,
        withholdPassiveAtmosphere = false,
    } = {}) {
        this.canvas = canvas;
        this.onModeRequest = onModeRequest;
        this.compositionOutput = Boolean(compositionOutput);
        // Narrow, development-only A/B control for Migration Proof v1. It is
        // not a compatibility framework: the shipping value is always false.
        this.withholdCeilingPoints = Boolean(withholdCeilingPoints);
        // The same deliberately narrow A/B control for Migration Pass 2.
        this.withholdHorizonBridge = Boolean(withholdHorizonBridge);
        // Pass 3 keeps one further responsibility independently reversible.
        this.withholdAmbientFloor = Boolean(withholdAmbientFloor);
        // Pass 4 does the same for the existing authored enclosure rails.
        this.withholdEdgeVibrance = Boolean(withholdEdgeVibrance);
        // Pass 5 isolates only the side-colour field and its two light sources.
        this.withholdSideAmbience = Boolean(withholdSideAmbience);
        // Pass 6 isolates the existing ambient Light and bounded room motes.
        this.withholdPassiveAtmosphere = Boolean(withholdPassiveAtmosphere);
        const tiles = Array.from({ length: 12 }, (_, row) => new Array(20).fill(row < 8 ? 'wall' : 'stone'));
        this.world = new World(20, 12, null, tiles);
        this.player = null;
        this.engine = null;
        this._authoredMapData = null;
        this.instances = new Map();
        this.audioSignalSource = null;
        this.audioExpression = null;
        this._vibeAttentionState = 'inactive';
        this._presenceGeneration = 0;
        this._presenceTimers = new Set();
        this._presenceHistory = [];
        this._nextPresenceId = 1;
        this._playbackActive = false;
        this._trackIdentity = null;
        this._environmentalTrace = null;
        this._environmentalTraceHistory = [];
        this._nextEnvironmentalTraceId = 1;
        this._ambientSurroundReceiver = null;
        this._ambientSurroundDescriptor = null;
        this._ambientSurroundHistory = [];
        this._nextAmbientSurroundSequence = 1;
        this._lastAmbientSurroundPublishAt = -Infinity;
        this._directPresence = {
            inside: false,
            latest: null,
            active: false,
            direction: null,
            activeInput: null,
            acknowledgedAt: null,
            lastAcknowledged: null,
            suppressedUntil: 0,
            suppressionCause: null,
            history: [],
        };
        this._nextDirectPresenceId = 1;
        this._directPresenceGeneration = 0;
        this._directPresenceAcknowledgeTimer = null;
        this._directPresenceSettleTimer = null;
        this._presenceStates = new Map(Object.keys(MODES).map((mode) => [mode, {
            state: 'withheld', present: false, cause: 'initial', generation: 0,
        }]));

        this._spawnRoom();

        for (const [mode, config] of Object.entries(MODES)) {
            const { instance, entities } = createCompoundInstance(config.definitionId, `ziloplayer-${mode}`, config.anchor);
            this.instances.set(mode, instance);
            this.world.compounds.push(instance);
            for (const entity of authorMechanismExpressionReceivers(entities)) this.world.spawnEntity(entity);
        }

        // The living display uses the already-promoted semantic Eye path.
        // This is authored configuration on the product World, not a second
        // Eye implementation or a Zilo-only channel resolver.
        this.world.eyePerformanceDefinition = createZiloEyePerformanceDefinition();
        this.world.manaicDefinition = createZiloAudioManaicDefinition();

        this.renderer = new CanvasRenderer(canvas, this.compositionOutput
            ? { backgroundColor: null, drawTiles: false }
            : undefined);
        this.camera = new Camera({ viewportWidth: ZILO_LOGICAL_DISPLAY.width, viewportHeight: ZILO_LOGICAL_DISPLAY.height, smoothing: 0, zoom: 1.55 });
        this._installRuntime(this.world);

        this.loop = new GameLoop({
            update: (dt) => this.engine ? this.engine.update(dt) : this.world.update(dt),
            render: () => this.render(),
        });
        this.activeMode = null;
        this.running = false;
        this._onPointerDown = (event) => this._pick(event);
        this.canvas.addEventListener('pointerdown', this._onPointerDown);
    }

    start() {
        if (this.running) return;
        this.running = true;
        this._lastAmbientSurroundPublishAt = -Infinity;
        this._applyPresenceAllocation();
        this.loop.start();
    }

    stop() {
        if (!this.running) return;
        this.running = false;
        this._cancelPresenceTimers();
        this._presenceGeneration++;
        this._resetDirectPresence({ clearHistory: true });
        this.loop.stop();
        this.audioExpression?.reset();
        this.scene.exit();
        if (this._authoredMapData) this.manaic.dispose();
        else this.manaic.reset();
        if (this._authoredMapData) this.eye.dispose();
        else this.eye.reset();
        this.light.reset();
        this.particles.reset();
        this.reflection.reset();
        this.spatial?.reset();
        this.renderer.releaseReflectionTargets?.();
        this._vibeAttentionState = 'inactive';
        this._playbackActive = false;
        this._trackIdentity = null;
        this.clearEnvironmentalTrace({ cause: 'display-stop', clearHistory: true, observe: false });
        this._settleAmbientSurround('display-stop', { clearHistory: true });
        if (this._authoredMapData) {
            const { world, player } = buildWorldFromMapData(structuredClone(this._authoredMapData));
            this.world = world;
            this.instances = new Map();
            this.activeMode = null;
            this._installRuntime(world, player);
        } else {
            this.presentation.reset();
            startAmbientMotion(this.world, this.presentation);
            this._applyOutputAllocation();
            this._applyPresenceAllocation();
        }
        this._presenceHistory = [];
    }

    render() {
        const nowMs = performance.now();
        this.audioExpression?.update(this.audioSignalSource?.() ?? null, nowMs);
        this.eye.update(nowMs);
        this.spatial?.update(nowMs);
        this.presentation.update(nowMs);
        this.manaic.update(nowMs);
        this.light.update(nowMs);
        this.particles.update(nowMs);
        this.reflection.update(nowMs);
        this.scene.update(nowMs);
        this._updateAmbientSurround(nowMs);
        this.renderer.renderFrame({ world: this.world, camera: this.camera, activeTarget: null, presentationSystem: this.presentation, lightSystem: this.light, particleSystem: this.particles, reflectionSystem: this.reflection, nowMs });
    }

    /**
     * Zilo AMBIENT's deliberately narrow read-only boundary. The product
     * receives only a presentation-ready descriptor; it never receives the
     * World, entities, structured colour recipes, light sources, or receiver
     * arrays used to make it.
     */
    setAmbientSurroundReceiver(receiver) {
        this._ambientSurroundReceiver = typeof receiver === 'function' ? receiver : null;
        if (this._ambientSurroundReceiver && this._ambientSurroundDescriptor) {
            this._ambientSurroundReceiver(structuredClone(this._ambientSurroundDescriptor));
        }
        return Boolean(this._ambientSurroundReceiver);
    }

    _resolvedAmbientColour(entityId, nowMs) {
        const entity = this.world.getEntity(entityId);
        const renderable = entity?.components?.renderable;
        if (!renderable) return null;
        const state = this.presentation.getState(entity, nowMs);
        if (!state.visible || state.opacity <= 0.001) return null;
        const source = renderable.colorByState?.[entity.state] ?? renderable.color;
        let resolved = null;
        if (source && typeof source === 'object') resolved = resolveInfiniteColor(source, state.colorInfluence);
        else if (typeof source === 'string' && /^#[0-9a-f]{6}$/i.test(source)) {
            resolved = { hex: source, alpha: 1, oklch: hexToOklch(source) };
        }
        if (!resolved) return null;
        return {
            hue: resolved.oklch.h,
            lightness: resolved.oklch.l,
            chroma: resolved.oklch.c,
            brightness: state.brightness,
            weight: clampUnit(state.opacity * resolved.alpha * Math.max(0.12, resolved.oklch.c * 4)),
        };
    }

    _ambientAccentSamples(nowMs) {
        const samples = [];
        for (const [mode, tag] of Object.entries(AMBIENT_MECHANISM_ACCENT_TAGS)) {
            if (!this._presenceStates.get(mode)?.present) continue;
            const instance = this.instances.get(mode);
            const entity = (instance?.childIds ?? [])
                .map((id) => this.world.getEntity(id))
                .find((candidate) => candidate?.type === tag || candidate?.tags?.has?.(tag));
            const sample = entity ? this._resolvedAmbientColour(entity.id, nowMs) : null;
            if (sample) samples.push({ ...sample, mode });
        }
        return samples;
    }

    _ambientLightPresence(nowMs) {
        // LightSystem has already resolved this frame's active sources before
        // this method runs. This composition-local read never escapes the
        // Cyclops adapter and performs no second falloff or colour pass.
        const sources = Array.isArray(this.light?._sources) ? this.light._sources : [];
        let authoredTotal = 0;
        let resolvedTotal = 0;
        for (const source of sources) {
            if (!source.sourceEntityId) continue;
            const entity = this.world.getEntity(source.sourceEntityId);
            if (!entity?.components?.light) continue;
            const state = this.presentation.getState(entity, nowMs);
            if (!state.visible) continue;
            authoredTotal += Math.max(0, Number(entity.components.light.intensity) || 0);
            resolvedTotal += Math.max(0, Number(source.intensity) || 0);
        }
        if (authoredTotal <= 0.001) return { presence: 0, authoredTotal: 0, resolvedTotal: 0 };
        const responseAboveCalm = Math.max(0, resolvedTotal - authoredTotal) / authoredTotal;
        return {
            presence: clampUnit(0.065 + responseAboveCalm * 1.45),
            authoredTotal,
            resolvedTotal,
        };
    }

    _computeAmbientSurroundDescriptor(nowMs) {
        const ceiling = this._resolvedAmbientColour(AMBIENT_ROOM_SAMPLES.ceiling, nowMs);
        const floor = this._resolvedAmbientColour(AMBIENT_ROOM_SAMPLES.floor, nowMs);
        const accents = this._ambientAccentSamples(nowMs);
        const presentedModes = accents.map(({ mode }) => mode);
        const light = this._ambientLightPresence(nowMs);
        const visible = this.running && Boolean(ceiling && floor && accents.length);
        const receiverLift = [ceiling, floor, ...accents]
            .filter(Boolean)
            .reduce((sum, sample) => sum + Math.max(0, sample.brightness - 1), 0)
            / Math.max(1, 2 + accents.length);
        const presence = visible ? clampUnit(light.presence + receiverLift * 2.4) : 0;
        const activeTrace = this.getEnvironmentalTraceInspection(nowMs).current;
        return {
            schema: ZILO_AMBIENT_SURROUND_SCHEMA,
            sequence: this._nextAmbientSurroundSequence++,
            generatedAt: nowMs,
            active: visible,
            ceilingHue: ceiling?.hue ?? 260,
            floorHue: floor?.hue ?? 200,
            accentHue: weightedHue(accents, floor?.hue ?? 285),
            presence,
            // The authored room retains a faint physical identity when audio
            // is silent. Treat that low plateau as settled; only a resolved
            // lift above it is active surround expression.
            settled: !visible || presence <= 0.12,
            provenance: {
                source: 'resolved Cyclops Presentation + Infinite Colour + Light',
                mechanism: presentedModes.length === 1 ? presentedModes[0]
                    : presentedModes.length > 1 ? 'handoff' : null,
                trackIdentityResponse: this._trackIdentity?.authoredChoice?.responseName ?? null,
                environmentalTraceResponse: activeTrace?.responseName ?? null,
                lightPresence: light.resolvedTotal > 0,
            },
        };
    }

    _ambientDescriptorChanged(next) {
        const previous = this._ambientSurroundDescriptor;
        if (!previous) return true;
        return previous.active !== next.active
            || previous.settled !== next.settled
            || previous.provenance.mechanism !== next.provenance.mechanism
            || previous.provenance.trackIdentityResponse !== next.provenance.trackIdentityResponse
            || previous.provenance.environmentalTraceResponse !== next.provenance.environmentalTraceResponse
            || hueDistance(previous.ceilingHue, next.ceilingHue) >= AMBIENT_SURROUND.materialHueDelta
            || hueDistance(previous.floorHue, next.floorHue) >= AMBIENT_SURROUND.materialHueDelta
            || hueDistance(previous.accentHue, next.accentHue) >= AMBIENT_SURROUND.materialHueDelta
            || Math.abs(previous.presence - next.presence) >= AMBIENT_SURROUND.materialPresenceDelta;
    }

    _updateAmbientSurround(nowMs, { force = false } = {}) {
        if (!force && nowMs - this._lastAmbientSurroundPublishAt < AMBIENT_SURROUND.publishIntervalMs) return false;
        this._lastAmbientSurroundPublishAt = nowMs;
        const descriptor = this._computeAmbientSurroundDescriptor(nowMs);
        if (!force && !this._ambientDescriptorChanged(descriptor)) return false;
        this._ambientSurroundDescriptor = descriptor;
        this._ambientSurroundHistory.push(structuredClone(descriptor));
        if (this._ambientSurroundHistory.length > AMBIENT_SURROUND.history) this._ambientSurroundHistory.shift();
        this._ambientSurroundReceiver?.(structuredClone(descriptor));
        return true;
    }

    _settleAmbientSurround(cause, { clearHistory = false } = {}) {
        const descriptor = {
            schema: ZILO_AMBIENT_SURROUND_SCHEMA,
            sequence: this._nextAmbientSurroundSequence++,
            generatedAt: performance.now(),
            active: false,
            ceilingHue: this._ambientSurroundDescriptor?.ceilingHue ?? 260,
            floorHue: this._ambientSurroundDescriptor?.floorHue ?? 200,
            accentHue: this._ambientSurroundDescriptor?.accentHue ?? 285,
            presence: 0,
            settled: true,
            provenance: {
                source: 'resolved Cyclops presentation lifecycle',
                mechanism: null,
                trackIdentityResponse: null,
                environmentalTraceResponse: null,
                lightPresence: false,
                cause,
            },
        };
        this._ambientSurroundDescriptor = descriptor;
        if (clearHistory) this._ambientSurroundHistory = [];
        this._ambientSurroundReceiver?.(structuredClone(descriptor));
        return descriptor;
    }

    getAmbientSurroundInspection() {
        return {
            schema: 'CYCLOPS_AMBIENT_SURROUND_OUTPUT_V1',
            current: this._ambientSurroundDescriptor ? structuredClone(this._ambientSurroundDescriptor) : null,
            history: structuredClone(this._ambientSurroundHistory),
            receiverAttached: Boolean(this._ambientSurroundReceiver),
            ownership: 'Cyclops resolves colour/light/presence; Zilo receives only three hues and one bounded scalar',
            persistence: 'transient resolved presentation only; never World, MapData, or durable product memory',
            limits: { ...AMBIENT_SURROUND },
        };
    }

    selectMode(mode, eventName, { cause = 'mode-change' } = {}) {
        const config = MODES[mode];
        const instance = this.instances.get(mode);
        if (!config || !instance) return { fired: false, reason: 'unknown-mode' };
        const previousMode = this.activeMode;
        const presentModes = Object.keys(MODES).filter((candidate) => this._presenceStates.get(candidate)?.present);

        if (previousMode === mode) {
            this._cancelPresenceTimers();
            this._presenceGeneration++;
            for (const candidate of Object.keys(MODES)) {
                this._setPresenceState(candidate, candidate === mode
                    ? (this._playbackActive ? 'focal' : 'resting')
                    : 'withheld', candidate === mode, { cause: `${cause}:same-mode` });
            }
            if (this.scene.instance?.definition?.id !== config.sceneId) this.scene.enter(config.sceneId);
            return eventName ? this.scene.triggerEvent(eventName) : { fired: true };
        }

        this._cancelPresenceTimers();
        const generation = ++this._presenceGeneration;
        const outgoingModes = presentModes.filter((candidate) => candidate !== mode);
        const eyeWasPresent = outgoingModes.includes('vibe');
        let acknowledgement = null;
        if (eyeWasPresent && mode !== 'vibe') {
            const semanticEvent = MODES[mode].anchor.x < MODES.vibe.anchor.x
                ? 'eye.focus-left' : 'eye.focus-right';
            acknowledgement = {
                semanticEvent,
                result: this.perform(semanticEvent),
            };
        } else if (previousMode === 'fair') {
            this.perform('fair.neutral');
        } else if (previousMode === 'random') {
            this.perform('random.neutral');
        }

        for (const outgoingMode of outgoingModes) {
            this._setPresenceState(outgoingMode, 'settling', true, {
                cause, requestedMode: mode, generation,
            });
        }
        // A mode can be superseded while it is still in its short withheld
        // arrival window. With no general blend/timeline machinery, make that
        // cancelled request explicitly withheld so inspection and later
        // allocation always describe the latest product choice.
        for (const candidate of Object.keys(MODES)) {
            if (candidate === mode || outgoingModes.includes(candidate)) continue;
            const tracked = this._presenceStates.get(candidate);
            if (tracked?.state !== 'withheld' || tracked?.present) {
                this._setPresenceState(candidate, 'withheld', false, {
                    cause: `${cause}:superseded`, requestedMode: mode, generation,
                });
            }
        }

        if (previousMode === 'vibe' && mode !== 'vibe') {
            // A withheld Eye must not retain a short-lived consideration or
            // handoff that could reappear if the user changes mode quickly.
            this._settleDirectPresence('mode-withheld');
            this.eye.reset();
            this._vibeAttentionState = 'inactive';
        }
        this.activeMode = mode;
        this.scene.enter(config.sceneId);
        const sceneResult = eventName ? this.scene.triggerEvent(eventName) : { fired: true };

        const revealImmediately = previousMode == null || this._presenceStates.get(mode)?.present;
        this._setPresenceState(mode, revealImmediately
            ? (this._playbackActive ? 'focal' : 'resting')
            : 'arriving', revealImmediately, { cause, requestedMode: mode, generation });

        const handoff = this._recordPresence('handoff', {
            fromMode: previousMode,
            toMode: mode,
            cause,
            generation,
            outgoingModes,
            acknowledgement: acknowledgement ? {
                mechanism: 'vibe',
                semanticEvent: acknowledgement.semanticEvent,
                accepted: Boolean(acknowledgement.result?.fired),
            } : null,
        });

        if (!revealImmediately) {
            this._schedulePresence(() => {
                if (!this.running || this.activeMode !== mode || this._presenceGeneration !== generation) return;
                this._setPresenceState(mode, this._playbackActive ? 'focal' : 'resting', true, {
                    cause: `${cause}:arrive`, requestedMode: mode, generation,
                });
            }, PRESENCE_CHOREOGRAPHY.revealDelayMs);
        }

        for (const outgoingMode of outgoingModes) {
            this._schedulePresence(() => {
                if (!this.running || this.activeMode === outgoingMode || this._presenceGeneration !== generation) return;
                this._setPresenceState(outgoingMode, 'withheld', false, {
                    cause: `${cause}:settled`, requestedMode: mode, generation,
                });
            }, PRESENCE_CHOREOGRAPHY.settleMs);
        }

        if (mode === 'vibe' && this._directPresence.inside) {
            this._scheduleDirectPresence('acknowledge', () => this._acknowledgeDirectPresence('mode-present'), DIRECT_PRESENCE.enterDelayMs);
        }

        return {
            ...sceneResult,
            presenceHandoffId: handoff.id,
            previousMode,
            mode,
            acknowledgement: handoff.acknowledgement,
        };
    }

    perform(eventName) {
        return this.scene.instance && eventName ? this.scene.triggerEvent(eventName) : { fired: false, reason: 'no-scene' };
    }

    /**
     * Product meaning enters existing Cyclops owners here. The player decides
     * that a transition phase happened; EventBus/Manaic, Scene/Motion and the
     * Eye performer decide how authored receivers express it.
     */
    performTrackTransitionPhase(phase, detail = {}) {
        if (!['settle', 'handoff', 'arrive'].includes(phase)) return { fired: false, reason: 'unknown-phase' };
        this._suppressDirectPresence(`track-transition:${phase}`, DIRECT_PRESENCE.transitionSettleMs);
        const mode = this.activeMode;
        const event = `zilo:track-transition.${phase}`;
        const payload = {
            id: detail.id ?? null,
            type: 'track-transition',
            phase,
            reason: detail.reason ?? 'direct',
            fromIndex: detail.fromIndex ?? null,
            toIndex: detail.toIndex ?? null,
            selectionMode: detail.selectionMode ?? null,
            selectionDecisionId: detail.selectionProvenance?.decisionId ?? null,
            selectionConfidence: detail.selectionProvenance?.confidence ?? null,
            mode,
            position: { x: 320, y: 174 },
            direction: { x: 0, y: -1 },
            magnitude: phase === 'arrive' ? 0.52 : phase === 'handoff' ? 0.42 : 0.3,
        };
        this.bus.emit(event, payload);
        this.observation.emit({
            category: 'presentation',
            type: 'track-transition.phase',
            transitionId: payload.id,
            phase,
            reason: payload.reason,
            fromIndex: payload.fromIndex,
            toIndex: payload.toIndex,
            selectionMode: payload.selectionMode,
            selectionDecisionId: payload.selectionDecisionId,
            selectionConfidence: payload.selectionConfidence,
            mode,
        });

        let sceneEvent = null;
        let sceneResult = null;
        let eyeInput = null;
        let eyeResult = null;
        let attentionState = null;
        let attentionResult = null;
        if (phase === 'settle') {
            sceneEvent = mode === 'fair' ? 'fair.neutral' : mode === 'random' ? 'random.neutral' : 'eye.neutral';
            sceneResult = this.perform(sceneEvent);
        } else if (phase === 'handoff' && mode === 'vibe') {
            const decisionState = detail.selectionProvenance?.decisionId
                ? (detail.selectionProvenance.confidence === 'fallback' ? 'uncertain' : 'found')
                : null;
            if (decisionState) {
                attentionState = decisionState;
                attentionResult = this.presentVibeAttention(decisionState, {
                    ...payload,
                    decisionId: detail.selectionProvenance.decisionId,
                    cause: 'vibe-selection-result',
                });
            }
            // Every real track change can hand off through the currently
            // present Eye. FOUND/UNCERTAIN is added only when VIBE genuinely
            // selected the destination; direct controls never fake it.
            eyeInput = 'track-transition:handoff';
            const handoff = this.presentVibeAttention('handoff', { ...payload, cause: 'track-transition' });
            eyeResult = { accepted: handoff.presented };
        } else if (phase === 'handoff' && detail.selectionMode === mode) {
            if (mode !== 'vibe') {
                sceneEvent = mode === 'fair' ? 'fair.flow' : 'random.reform';
                sceneResult = this.perform(sceneEvent);
            }
        } else if (phase === 'arrive') {
            if (mode === 'vibe') {
                if (detail.playing !== false) {
                    this.presentVibeAttention('listening', { ...payload, cause: 'incoming-playback' });
                    eyeInput = 'track-transition:arrive';
                    eyeResult = this.performEyeSemantic(eyeInput, payload);
                } else {
                    sceneEvent = 'eye.neutral';
                    sceneResult = this.perform(sceneEvent);
                    this.presentVibeAttention('idle', { ...payload, cause: 'arrival-without-playback' }, { replace: true });
                }
            } else {
                sceneEvent = mode === 'fair' ? 'fair.flow' : 'random.turn';
                sceneResult = this.perform(sceneEvent);
            }
        }

        const impulse = this.manaic.getLastImpulse();
        const matchedImpulse = impulse?.impulse?.sourceEvent?.id === payload.id
            && impulse?.impulse?.sourceEvent?.event === event ? impulse : null;
        return {
            fired: true,
            event,
            phase,
            mode,
            reason: payload.reason,
            selectionMode: payload.selectionMode,
            selectionDecisionId: payload.selectionDecisionId,
            selectionConfidence: payload.selectionConfidence,
            sceneEvent,
            sceneAccepted: Boolean(sceneResult?.fired),
            eyeInput,
            eyeAccepted: Boolean(eyeResult?.accepted),
            attentionState,
            attentionAccepted: Boolean(attentionResult?.presented),
            mechanismId: this.instances.get(mode)?.id ?? null,
            impulseId: matchedImpulse?.impulse?.id ?? null,
            receivers: matchedImpulse
                ? this.manaic.getResponseProvenance(matchedImpulse.impulse.id).map((receiver) => ({
                    domain: receiver.domain,
                    receiverId: receiver.receiverId,
                    responseProfileId: receiver.responseProfileId,
                    accepted: receiver.accepted,
                }))
                : [],
        };
    }

    /**
     * Zilo owns the media lifecycle; Cyclops receives its truthful semantic
     * phases at this single presentation boundary. Existing Manaic, Light,
     * Surface and Reflection owners decide whether and how the room answers.
     */
    presentTrackArrival(phase, detail = {}) {
        if (!['selected', 'loaded', 'playing', 'paused', 'completed', 'skipped'].includes(phase)) {
            return { fired: false, reason: 'unknown-track-state', phase };
        }
        if (!this.running) return { fired: false, reason: 'display-stopped', phase };
        const event = `zilo:track-arrival.${phase}`;
        const payload = {
            id: detail.id ?? null,
            type: 'track-arrival',
            phase,
            reason: detail.reason ?? 'direct',
            selectionMode: detail.selectionMode ?? null,
            trackIndex: Number.isInteger(detail.trackIndex) ? detail.trackIndex : null,
            transitionId: detail.transitionId ?? null,
            vibeDecisionId: detail.vibeDecisionId ?? null,
            evidenceStatus: detail.evidenceStatus ?? 'insufficient-evidence',
            historyId: detail.historyId ?? null,
            mode: this.activeMode,
            position: { x: 320, y: 230 },
            direction: { x: 0, y: -1 },
            magnitude: phase === 'playing' ? 0.3 : phase === 'loaded' ? 0.2 : phase === 'selected' ? 0.12 : 0.08,
        };
        this.bus.emit(event, payload);
        // The Zilo-owned arrival record retains every selected/loaded/playing
        // phase. Only genuine playing adds an Observation entry here, keeping
        // the shared 24-entry semantic buffer useful for Eye/transition proof.
        if (phase === 'playing') this.observation.emit({
            category: 'presentation',
            type: 'track-arrival.phase',
            arrivalId: payload.id,
            phase,
            reason: payload.reason,
            selectionMode: payload.selectionMode,
            trackIndex: payload.trackIndex,
            transitionId: payload.transitionId,
            vibeDecisionId: payload.vibeDecisionId,
            evidenceStatus: payload.evidenceStatus,
            historyId: payload.historyId,
            mode: payload.mode,
        });
        const impulse = this.manaic.getLastImpulse();
        const matchedImpulse = impulse?.impulse?.sourceEvent?.id === payload.id
            && impulse?.impulse?.sourceEvent?.event === event ? impulse : null;
        return {
            fired: true,
            event,
            phase,
            mode: payload.mode,
            impulseId: matchedImpulse?.impulse?.id ?? null,
            receivers: matchedImpulse
                ? this.manaic.getResponseProvenance(matchedImpulse.impulse.id).map((receiver) => ({
                    domain: receiver.domain,
                    receiverId: receiver.receiverId,
                    responseProfileId: receiver.responseProfileId,
                    accepted: receiver.accepted,
                }))
                : [],
        };
    }

    /**
     * Receive the recovered DrawPlayer display's existing physical-to-logical
     * pointer sample. This adapter adds no picking or click semantics: it
     * turns only a materially changed, in-bounds location into one bounded
     * Eye LOOK request, then lets EyePerformanceSystem resolve the winner.
     */
    presentDirectPresence(sample = {}) {
        const phase = sample.phase;
        if (!['enter', 'move', 'leave'].includes(phase)) return { accepted: false, reason: 'unknown-pointer-phase' };
        const logical = sample.logical;
        if (!Number.isFinite(logical?.x) || !Number.isFinite(logical?.y)) return { accepted: false, reason: 'invalid-logical-position' };
        const nowMs = performance.now();
        const world = this.camera.screenToWorld(logical.x, logical.y);
        const normalized = {
            schema: 'ZILO_DIRECT_PRESENCE_SAMPLE_V1',
            phase,
            inside: Boolean(sample.inside) && phase !== 'leave',
            screen: Number.isFinite(sample.screen?.x) && Number.isFinite(sample.screen?.y)
                ? { x: sample.screen.x, y: sample.screen.y }
                : null,
            logical: { x: logical.x, y: logical.y },
            world,
            viewport: sample.viewport ? {
                scale: sample.viewport.scale,
                offsetX: sample.viewport.offsetX,
                offsetY: sample.viewport.offsetY,
                viewportWidth: sample.viewport.viewportWidth,
                viewportHeight: sample.viewport.viewportHeight,
                fit: sample.viewport.fit,
            } : null,
            at: nowMs,
        };
        const wasInside = this._directPresence.inside;
        this._directPresence.latest = normalized;

        if (!normalized.inside) {
            this._directPresence.inside = false;
            this._cancelDirectPresenceTimer('acknowledge');
            if (wasInside) this._recordDirectPresence('leave', { logical: normalized.logical, world });
            this._scheduleDirectPresence('settle', () => this._settleDirectPresence('pointer-left'), DIRECT_PRESENCE.leaveSettleMs);
            return { accepted: true, expressed: false, reason: 'pointer-outside', logical: normalized.logical, world };
        }

        this._directPresence.inside = true;
        if (!wasInside) this._recordDirectPresence('enter', { logical: normalized.logical, world });
        if (!this.running) return { accepted: false, expressed: false, reason: 'display-stopped', logical: normalized.logical, world };
        if (this.activeMode !== 'vibe' || !this._presenceStates.get('vibe')?.present) {
            return { accepted: true, expressed: false, reason: 'eye-not-present', logical: normalized.logical, world };
        }
        if (nowMs < this._directPresence.suppressedUntil) {
            return { accepted: true, expressed: false, reason: this._directPresence.suppressionCause ?? 'higher-meaning', logical: normalized.logical, world };
        }

        if (phase === 'enter') {
            this._scheduleDirectPresence('acknowledge', () => this._acknowledgeDirectPresence('pointer-entered'), DIRECT_PRESENCE.enterDelayMs);
            return { accepted: true, expressed: false, reason: 'acknowledgement-pending', logical: normalized.logical, world };
        }

        const last = this._directPresence.lastAcknowledged?.logical;
        const distance = last ? Math.hypot(logical.x - last.x, logical.y - last.y) : Infinity;
        const direction = this._directPresenceDirection(logical);
        const directionChanged = direction !== this._directPresence.direction;
        const sinceAcknowledgement = this._directPresence.acknowledgedAt == null
            ? Infinity
            : nowMs - this._directPresence.acknowledgedAt;
        if (distance < DIRECT_PRESENCE.materialDistance && !directionChanged) {
            return { accepted: true, expressed: false, reason: 'sub-material-movement', distance, logical: normalized.logical, world };
        }
        if (sinceAcknowledgement < DIRECT_PRESENCE.reacquireMs) {
            return { accepted: true, expressed: this._directPresence.active, reason: 'bounded-cadence', distance, logical: normalized.logical, world };
        }
        return this._acknowledgeDirectPresence('material-pointer-movement');
    }

    getDirectPresenceInspection(nowMs = performance.now()) {
        const lookWinner = this.eye?.getInspection(nowMs).channels.find(({ channel }) => channel === 'look')?.winner ?? null;
        return {
            schema: 'ZILO_DIRECT_PRESENCE_V1',
            available: true,
            inside: this._directPresence.inside,
            eligible: this.running && this.activeMode === 'vibe' && Boolean(this._presenceStates.get('vibe')?.present),
            active: this._directPresence.active,
            direction: this._directPresence.direction,
            semanticInput: this._directPresence.activeInput,
            latest: this._directPresence.latest ? structuredClone(this._directPresence.latest) : null,
            winningResponse: lookWinner ? {
                performanceId: lookWinner.performanceId,
                priority: lookWinner.priority,
                motionClip: lookWinner.motionClip,
                semanticInput: lookWinner.semanticInput,
                source: structuredClone(lookWinner.source),
            } : null,
            suppression: {
                cause: nowMs < this._directPresence.suppressedUntil ? this._directPresence.suppressionCause : null,
                remainingMs: Math.max(0, this._directPresence.suppressedUntil - nowMs),
            },
            history: structuredClone(this._directPresence.history),
            mapping: 'physical display point -> 987x610 logical display -> existing Camera.screenToWorld -> semantic Eye LOOK',
            priority: 'product/VIBE meaning > track transition > direct presence > idle',
            persistence: 'transient product presentation; never authored MapData',
            limits: {
                ...DIRECT_PRESENCE,
                pendingTimers: Number(this._directPresenceAcknowledgeTimer != null) + Number(this._directPresenceSettleTimer != null),
            },
        };
    }

    _directPresenceDirection(logical) {
        const eyeScreen = this.camera.worldToScreen(MODES.vibe.anchor.x, MODES.vibe.anchor.y);
        if (logical.x < eyeScreen.x - DIRECT_PRESENCE.directionalDeadZone) return 'left';
        if (logical.x > eyeScreen.x + DIRECT_PRESENCE.directionalDeadZone) return 'right';
        return 'centre';
    }

    _acknowledgeDirectPresence(cause) {
        const latest = this._directPresence.latest;
        const nowMs = performance.now();
        if (!latest?.inside || !this._directPresence.inside) return { accepted: false, expressed: false, reason: 'pointer-outside' };
        if (!this.running || this.activeMode !== 'vibe' || !this._presenceStates.get('vibe')?.present) {
            return { accepted: false, expressed: false, reason: 'eye-not-present' };
        }
        if (nowMs < this._directPresence.suppressedUntil) {
            return { accepted: false, expressed: false, reason: this._directPresence.suppressionCause ?? 'higher-meaning' };
        }
        const direction = this._directPresenceDirection(latest.logical);
        const rule = DIRECT_PRESENCE_LOOK[direction];
        if (this._directPresence.activeInput && this._directPresence.activeInput !== rule.input) {
            this.eye.setSemanticState(this._directPresence.activeInput, false, { id: 'zilo-direct-presence-replaced' }, {
                sourceKind: 'ziloplayer-direct-presence', nowMs,
            });
        }
        const id = `zilo-direct-presence-${this._nextDirectPresenceId++}`;
        const semantic = this.eye.setSemanticState(rule.input, true, {
            id,
            position: latest.world,
            logicalPosition: latest.logical,
            cause,
        }, { sourceKind: 'ziloplayer-direct-presence', nowMs });
        const winner = this.eye.getInspection(nowMs).channels.find(({ channel }) => channel === 'look')?.winner ?? null;
        const expressed = winner?.semanticInput === rule.input;
        this._directPresence.active = true;
        this._directPresence.direction = direction;
        this._directPresence.activeInput = rule.input;
        this._directPresence.acknowledgedAt = nowMs;
        this._directPresence.lastAcknowledged = { logical: { ...latest.logical }, world: { ...latest.world } };
        const record = this._recordDirectPresence('acknowledge', {
            id,
            cause,
            logical: latest.logical,
            world: latest.world,
            direction,
            semanticInput: rule.input,
            semanticAccepted: Boolean(semantic.accepted),
            expressed,
            winningInput: winner?.semanticInput ?? null,
            winningPerformanceId: winner?.performanceId ?? null,
        });
        this._scheduleDirectPresence('settle', () => this._settleDirectPresence('stationary-settle'), DIRECT_PRESENCE.settleMs);
        return {
            accepted: Boolean(semantic.accepted),
            expressed,
            reason: expressed ? 'eye-acknowledged' : 'higher-priority-eye-meaning',
            direction,
            semanticInput: rule.input,
            logical: { ...latest.logical },
            world: { ...latest.world },
            presenceId: record.id,
            winningInput: winner?.semanticInput ?? null,
        };
    }

    _settleDirectPresence(cause, { record = true } = {}) {
        this._cancelDirectPresenceTimer('settle');
        const input = this._directPresence.activeInput;
        if (!input) return false;
        const nowMs = performance.now();
        this.eye?.setSemanticState(input, false, { id: `zilo-direct-presence-${cause}`, cause }, {
            sourceKind: 'ziloplayer-direct-presence', nowMs,
        });
        const direction = this._directPresence.direction;
        this._directPresence.active = false;
        this._directPresence.activeInput = null;
        if (record) this._recordDirectPresence('settle', { cause, direction });
        return true;
    }

    _suppressDirectPresence(cause, durationMs) {
        const nowMs = performance.now();
        const hadPresence = this._directPresence.inside || this._directPresence.active;
        this._cancelDirectPresenceTimer('acknowledge');
        this._settleDirectPresence(cause, { record: false });
        this._directPresence.suppressedUntil = Math.max(this._directPresence.suppressedUntil, nowMs + Math.max(0, durationMs));
        this._directPresence.suppressionCause = cause;
        if (hadPresence) this._recordDirectPresence('suppressed', { cause, until: this._directPresence.suppressedUntil });
        const waitMs = Math.max(0, this._directPresence.suppressedUntil - nowMs);
        this._scheduleDirectPresence('acknowledge', () => {
            this._directPresence.suppressionCause = null;
            if (this._directPresence.inside) this._acknowledgeDirectPresence('meaning-settled');
        }, waitMs);
    }

    _recordDirectPresence(type, detail = {}) {
        const entry = {
            id: detail.id ?? `zilo-direct-presence-${this._nextDirectPresenceId++}`,
            type,
            at: performance.now(),
            mode: this.activeMode,
            ...structuredClone(detail),
        };
        this._directPresence.history.push(entry);
        if (this._directPresence.history.length > DIRECT_PRESENCE.history) this._directPresence.history.shift();
        this.observation?.emit({
            category: 'presentation',
            type: 'zilo.direct-presence',
            directPresenceType: type,
            directPresenceId: entry.id,
            mode: entry.mode,
            logicalPosition: entry.logical ?? null,
            worldPosition: entry.world ?? null,
            direction: entry.direction ?? null,
            semanticInput: entry.semanticInput ?? null,
            winningInput: entry.winningInput ?? null,
            cause: entry.cause ?? null,
        });
        return entry;
    }

    _scheduleDirectPresence(kind, callback, delayMs) {
        this._cancelDirectPresenceTimer(kind);
        const generation = this._directPresenceGeneration;
        const field = kind === 'settle' ? '_directPresenceSettleTimer' : '_directPresenceAcknowledgeTimer';
        const timer = setTimeout(() => {
            if (this[field] === timer) this[field] = null;
            if (generation === this._directPresenceGeneration) callback();
        }, Math.max(0, delayMs));
        this[field] = timer;
        return timer;
    }

    _cancelDirectPresenceTimer(kind) {
        const field = kind === 'settle' ? '_directPresenceSettleTimer' : '_directPresenceAcknowledgeTimer';
        if (this[field] != null) clearTimeout(this[field]);
        this[field] = null;
    }

    _resetDirectPresence({ clearHistory = true } = {}) {
        this._directPresenceGeneration++;
        this._cancelDirectPresenceTimer('acknowledge');
        this._cancelDirectPresenceTimer('settle');
        this._settleDirectPresence('lifecycle-reset', { record: false });
        this._directPresence.inside = false;
        this._directPresence.latest = null;
        this._directPresence.active = false;
        this._directPresence.direction = null;
        this._directPresence.activeInput = null;
        this._directPresence.acknowledgedAt = null;
        this._directPresence.lastAcknowledged = null;
        this._directPresence.suppressedUntil = 0;
        this._directPresence.suppressionCause = null;
        if (clearHistory) this._directPresence.history = [];
    }

    getCompound(mode) {
        return this.instances.get(mode) ?? null;
    }

    setPlaybackPresence(active, { cause = 'playback-state', trackIndex = null } = {}) {
        this._playbackActive = Boolean(active);
        const current = this._presenceStates.get(this.activeMode);
        if (!this.running || !this.activeMode || !current?.present || current.state === 'settling') {
            return { updated: false, active: this._playbackActive };
        }
        const state = this._playbackActive ? 'focal' : 'resting';
        this._setPresenceState(this.activeMode, state, true, { cause, trackIndex });
        return { updated: true, active: this._playbackActive, mode: this.activeMode, state };
    }

    getPresenceInspection(nowMs = performance.now()) {
        const reflectionSources = new Set(this.reflection.getRenderReflections()
            .map((entry) => entry.surfaceEntityId ?? entry.sourceEntityId)
            .filter(Boolean));
        const mechanisms = Object.fromEntries(Object.entries(MODES).map(([mode, config]) => {
            const instance = this.instances.get(mode);
            const entities = (instance?.childIds ?? []).map((id) => this.world.getEntity(id)).filter(Boolean);
            const visible = entities.filter((entity) => this.presentation.getState(entity, nowMs).visible);
            const lights = entities.filter((entity) => entity.components?.light);
            const surfaces = entities.filter((entity) => entity.components?.surface);
            const tracked = this._presenceStates.get(mode) ?? { state: 'withheld', present: false };
            return [mode, {
                available: Boolean(instance),
                home: config.home,
                anchor: { ...config.anchor },
                state: tracked.state,
                requestedPresent: tracked.present,
                present: entities.length > 0 && visible.length === entities.length,
                visibleChildren: visible.length,
                childCount: entities.length,
                lightChildren: lights.length,
                activeLightChildren: lights.filter((entity) => this.presentation.getState(entity, nowMs).visible).length,
                surfaceChildren: surfaces.length,
                reflectedSurfaceChildren: surfaces.filter((entity) => reflectionSources.has(entity.id)).length,
                cause: tracked.cause ?? null,
                generation: tracked.generation ?? 0,
            }];
        }));
        return {
            schema: 'ZILO_PRESENCE_CHOREOGRAPHY_V1',
            activeMode: this.activeMode,
            playbackActive: this._playbackActive,
            mechanisms,
            history: structuredClone(this._presenceHistory),
            pendingTimers: this._presenceTimers.size,
            limits: { ...PRESENCE_CHOREOGRAPHY },
        };
    }

    getRoomEntities() {
        return [...this.world.allEntities()].filter((entity) => entity.tags?.has?.('zilo-room'));
    }

    getDisplayMigrationInspection(nowMs = performance.now()) {
        const entities = this.getRoomEntities().filter((entity) => entity.tags?.has?.('ceiling-point'));
        const active = entities.filter((entity) => this.presentation.getState(entity, nowMs).visible);
        return {
            schema: 'DRAWPLAYER_CYCLOPS_MIGRATION_PROOF_V1',
            responsibility: 'ceiling-embedded-lights',
            comparisonMode: this.withholdCeilingPoints ? 'historical-reference' : 'cyclops-shipping',
            currentOwner: this.withholdCeilingPoints
                ? 'preserved DrawPlayer reference'
                : 'Cyclops Entity + Presentation + Infinite Colour + LightSystem + CanvasRenderer',
            entityIds: entities.map((entity) => entity.id),
            activeEntityIds: active.map((entity) => entity.id),
            structuredColourCount: entities.filter((entity) =>
                entity.components?.renderable?.color
                && typeof entity.components.renderable.color === 'object').length,
            pointLightCount: entities.filter((entity) => entity.components?.light?.type === 'point').length,
            measuredDetailReceiverCount: entities.filter((entity) =>
                entity.components?.manaicLightResponse?.kinds?.includes('audio-detail')).length,
            historicalOwnerActive: this.withholdCeilingPoints,
            cyclopsOwnerActive: !this.withholdCeilingPoints && active.length === entities.length,
            persistence: 'authored entities serialize; reference selection and runtime responses never enter MapData',
        };
    }

    getDisplayMigrationInspectionV2(nowMs = performance.now()) {
        const entities = this.getRoomEntities().filter((entity) => entity.tags?.has?.('horizon-bridge'));
        const active = entities.filter((entity) => this.presentation.getState(entity, nowMs).visible);
        return {
            schema: 'DRAWPLAYER_CYCLOPS_MIGRATION_PROOF_V2',
            responsibility: 'floor-ceiling-horizon-bridge',
            historicalLocation: 'DrawPlayerDisplay.logicalRenderPlan:horizonBridge → drawHorizonBridge',
            comparisonMode: this.withholdHorizonBridge ? 'historical-reference' : 'cyclops-shipping',
            currentOwner: this.withholdHorizonBridge
                ? 'preserved DrawPlayer reference'
                : 'Cyclops Entity + Surface reception + Infinite Colour + LightSystem + CanvasRenderer',
            entityIds: entities.map((entity) => entity.id),
            activeEntityIds: active.map((entity) => entity.id),
            structuredColourCount: entities.filter((entity) =>
                entity.components?.renderable?.color
                && typeof entity.components.renderable.color === 'object').length,
            pointLightCount: entities.filter((entity) => entity.components?.light?.type === 'point').length,
            measuredStructureReceiverCount: entities.filter((entity) =>
                entity.components?.manaicLightResponse?.kinds?.includes('audio-structure')).length,
            transitionReceiverCount: entities.filter((entity) =>
                entity.components?.manaicLightResponse?.kinds?.includes('track-transition-handoff')
                && entity.components.manaicLightResponse.kinds.includes('track-transition-arrive')).length,
            historicalOwnerActive: this.withholdHorizonBridge,
            cyclopsOwnerActive: !this.withholdHorizonBridge && active.length === entities.length,
            persistence: 'authored entity serializes; comparison selection and runtime response never enter MapData',
        };
    }

    getDisplayMigrationInspectionV3(nowMs = performance.now()) {
        const room = this.getRoomEntities();
        const receivers = room.filter((entity) =>
            entity.components?.presentation?.responses?.[ZILO_AMBIENT_FLOOR_RESPONSE]);
        const sources = room.filter((entity) => entity.tags?.has?.('ambient-floor-source'));
        const activeReceivers = receivers.filter((entity) =>
            this.presentation.getActiveResponseNames(entity.id).includes(ZILO_AMBIENT_FLOOR_RESPONSE));
        const activeSources = sources.filter((entity) => this.presentation.getState(entity, nowMs).visible);
        return {
            schema: 'DRAWPLAYER_CYCLOPS_MIGRATION_PROOF_V3',
            responsibility: 'ambient-floor-colour-field',
            historicalLocation: 'DrawPlayerDisplay.logicalRenderPlan:ambientFloor → drawAmbientFloorHue',
            comparisonMode: this.withholdAmbientFloor ? 'historical-reference' : 'cyclops-shipping',
            currentOwner: this.withholdAmbientFloor
                ? 'preserved DrawPlayer reference'
                : 'Cyclops floor/threshold entities + Presentation + Infinite Colour + LightSystem',
            receiverEntityIds: receivers.map((entity) => entity.id),
            activeReceiverEntityIds: activeReceivers.map((entity) => entity.id),
            sourceEntityIds: sources.map((entity) => entity.id),
            activeSourceEntityIds: activeSources.map((entity) => entity.id),
            structuredColourReceiverCount: receivers.filter((entity) =>
                entity.components?.renderable?.color
                && typeof entity.components.renderable.color === 'object').length,
            pointLightCount: sources.filter((entity) => entity.components?.light?.type === 'point').length,
            measuredPresenceReceiverCount: sources.filter((entity) => {
                const kinds = entity.components?.manaicLightResponse?.kinds ?? [];
                return kinds.includes('audio-presence');
            }).length,
            transitionReceiverCount: sources.filter((entity) => {
                const kinds = entity.components?.manaicLightResponse?.kinds ?? [];
                return kinds.includes('track-transition-handoff') && kinds.includes('track-transition-arrive');
            }).length,
            historicalOwnerActive: this.withholdAmbientFloor,
            cyclopsOwnerActive: !this.withholdAmbientFloor
                && activeReceivers.length === receivers.length
                && activeSources.length === sources.length,
            persistence: 'authored entities/responses serialize; comparison selection and runtime response never enter MapData',
        };
    }

    getDisplayMigrationInspectionV4(nowMs = performance.now()) {
        const entities = ZILO_EDGE_VIBRANCE_ENTITY_IDS
            .map((id) => this.world.getEntity(id))
            .filter(Boolean);
        const activeResponseIds = entities.filter((entity) =>
            this.presentation.getActiveResponseNames(entity.id).includes(ZILO_EDGE_VIBRANCE_RESPONSE));
        const visibleIds = entities.filter((entity) => this.presentation.getState(entity, nowMs).visible);
        return {
            schema: 'DRAWPLAYER_CYCLOPS_MIGRATION_PROOF_V4',
            responsibility: 'logical-display-edge-vibrance',
            historicalLocation: 'DrawPlayerDisplay.logicalRenderPlan:edgeVibrance → drawEdgeVibrance',
            comparisonMode: this.withholdEdgeVibrance ? 'historical-reference' : 'cyclops-shipping',
            currentOwner: this.withholdEdgeVibrance
                ? 'preserved DrawPlayer reference'
                : 'Cyclops enclosure fixtures + Presentation + Infinite Colour + LightSystem + CanvasRenderer',
            entityIds: entities.map((entity) => entity.id),
            activeResponseEntityIds: activeResponseIds.map((entity) => entity.id),
            visibleEntityIds: visibleIds.map((entity) => entity.id),
            structuredColourCount: entities.filter((entity) =>
                entity.components?.renderable?.color
                && typeof entity.components.renderable.color === 'object').length,
            pointLightCount: entities.filter((entity) => entity.components?.light?.type === 'point').length,
            measuredPresenceReceiverCount: entities.filter((entity) =>
                entity.components?.manaicLightResponse?.kinds?.includes('audio-presence')).length,
            historicalOwnerActive: this.withholdEdgeVibrance,
            cyclopsOwnerActive: !this.withholdEdgeVibrance
                && activeResponseIds.length === entities.length
                && visibleIds.length === entities.length,
            persistence: 'authored fixtures/responses serialize; comparison selection and runtime response never enter MapData',
        };
    }

    getDisplayMigrationInspectionV5(nowMs = performance.now()) {
        const entities = ZILO_SIDE_AMBIENCE_ENTITY_IDS
            .map((id) => this.world.getEntity(id))
            .filter(Boolean);
        const surfaces = entities.filter((entity) =>
            entity.components?.presentation?.responses?.[ZILO_SIDE_AMBIENCE_RESPONSE]);
        const sources = entities.filter((entity) => entity.tags?.has?.('ambient-side-source'));
        const activeSurfaces = surfaces.filter((entity) =>
            this.presentation.getActiveResponseNames(entity.id).includes(ZILO_SIDE_AMBIENCE_RESPONSE));
        const activeSources = sources.filter((entity) => this.presentation.getState(entity, nowMs).visible);
        return {
            schema: 'DRAWPLAYER_CYCLOPS_MIGRATION_PROOF_V5',
            responsibility: 'ambient-side-colour-field',
            historicalLocation: 'DrawPlayerDisplay.logicalRenderPlan:ambient → drawAmbientSideHue',
            comparisonMode: this.withholdSideAmbience ? 'historical-reference' : 'cyclops-shipping',
            currentOwner: this.withholdSideAmbience
                ? 'preserved DrawPlayer reference'
                : 'Cyclops side Surfaces + Presentation + Infinite Colour + Manaic + LightSystem + CanvasRenderer',
            entityIds: entities.map((entity) => entity.id),
            surfaceEntityIds: surfaces.map((entity) => entity.id),
            activeSurfaceEntityIds: activeSurfaces.map((entity) => entity.id),
            sourceEntityIds: sources.map((entity) => entity.id),
            activeSourceEntityIds: activeSources.map((entity) => entity.id),
            structuredColourCount: surfaces.filter((entity) =>
                entity.components?.renderable?.color
                && typeof entity.components.renderable.color === 'object').length,
            pointLightCount: sources.filter((entity) => entity.components?.light?.type === 'point').length,
            measuredPresenceReceiverCount: sources.filter((entity) =>
                entity.components?.manaicLightResponse?.kinds?.includes('audio-presence')).length,
            historicalOwnerActive: this.withholdSideAmbience,
            cyclopsOwnerActive: !this.withholdSideAmbience
                && activeSurfaces.length === surfaces.length
                && activeSources.length === sources.length,
            persistence: 'authored surfaces/lights serialize; comparison selection and runtime response never enter MapData',
        };
    }

    getDisplayMigrationInspectionV6(nowMs = performance.now()) {
        const entities = ZILO_PASSIVE_ATMOSPHERE_ENTITY_IDS
            .map((id) => this.world.getEntity(id))
            .filter(Boolean);
        const ambientLights = entities.filter((entity) => entity.components?.light?.type === 'ambient');
        const emitters = entities.filter((entity) => entity.components?.emitter);
        const activeEntities = entities.filter((entity) =>
            this.presentation.getState(entity, nowMs).visible);
        return {
            schema: 'DRAWPLAYER_CYCLOPS_MIGRATION_PROOF_V6',
            responsibility: 'passive-atmospheric-enclosure',
            historicalLocation: 'DrawPlayerDisplay.logicalRenderPlan:passiveAtmosphere → drawPassiveMusicAtmosphere',
            comparisonMode: this.withholdPassiveAtmosphere ? 'historical-reference' : 'cyclops-shipping',
            currentOwner: this.withholdPassiveAtmosphere
                ? 'preserved DrawPlayer reference'
                : 'Cyclops ambient Light + bounded ParticleSystem emitter + Presentation + Manaic + CanvasRenderer',
            entityIds: entities.map((entity) => entity.id),
            activeEntityIds: activeEntities.map((entity) => entity.id),
            ambientLightEntityIds: ambientLights.map((entity) => entity.id),
            emitterEntityIds: emitters.map((entity) => entity.id),
            emitterDefinitionIds: emitters.map((entity) => entity.components.emitter.definitionId),
            measuredPresenceReceiverCount: ambientLights.filter((entity) =>
                entity.components?.manaicLightResponse?.kinds?.includes('audio-presence')).length,
            historicalOwnerActive: this.withholdPassiveAtmosphere,
            cyclopsOwnerActive: !this.withholdPassiveAtmosphere
                && activeEntities.length === entities.length
                && ambientLights.length === 1
                && emitters.length === 1,
            persistence: 'authored light/emitter serialize; comparison selection and runtime particles never enter MapData',
        };
    }

    /**
     * Activate one product-authored track-identity alternative across ordinary
     * room entities. Presentation/Infinite Colour/Light/Surface/Reflection own
     * all interpretation; this adapter only selects an authored response name.
     */
    presentTrackIdentity(identity, detail = {}) {
        const requested = identity?.authoredChoice?.responseName ?? null;
        const responseName = ZILO_TRACK_IDENTITY_RESPONSE_NAMES.includes(requested) ? requested : null;
        const receivers = [];
        for (const entity of this.getRoomEntities()) {
            for (const name of ZILO_TRACK_IDENTITY_RESPONSE_NAMES) {
                this.presentation.setResponseActive(entity.id, name, name === responseName);
            }
            if (!responseName || !entity.components.presentation?.responses?.[responseName]) continue;
            const resolved = this.presentation.getState(entity, performance.now());
            receivers.push({
                entityId: entity.id,
                domain: entity.components.light ? 'light' : entity.components.surface ? 'surface' : 'presentation',
                responseName,
                brightness: resolved.brightness,
                colorInfluence: structuredClone(resolved.colorInfluence),
            });
        }
        this._trackIdentity = identity ? structuredClone(identity) : null;
        if (this.running) this.observation.emit({
            category: 'presentation',
            type: 'zilo.track-identity',
            phase: detail.phase ?? null,
            cause: detail.cause ?? null,
            transitionId: detail.transitionId ?? detail.id ?? null,
            trackKey: identity?.trackKey ?? null,
            evidenceStatus: identity?.evidenceStatus ?? null,
            responseName,
            receiverCount: receivers.length,
        });
        return {
            presented: this.running && Boolean(responseName) && receivers.length > 0,
            neutral: !responseName,
            trackKey: identity?.trackKey ?? null,
            evidenceStatus: identity?.evidenceStatus ?? null,
            responseName,
            receivers,
            ownership: 'authored choice -> Presentation/Infinite Colour -> Light/Surface/Reflection -> CanvasRenderer',
        };
    }

    getTrackIdentityPresentationInspection(nowMs = performance.now()) {
        const responseName = this._trackIdentity?.authoredChoice?.responseName ?? null;
        return {
            current: this._trackIdentity ? structuredClone(this._trackIdentity) : null,
            responseName,
            receivers: responseName ? this.getRoomEntities()
                .filter((entity) => entity.components.presentation?.responses?.[responseName])
                .map((entity) => ({
                    entityId: entity.id,
                    domain: entity.components.light ? 'light' : entity.components.surface ? 'surface' : 'presentation',
                    active: this.presentation.getActiveResponseNames(entity.id).includes(responseName),
                    resolved: this.presentation.getState(entity, nowMs),
                })) : [],
            provenance: 'stable track identity -> truthful measured evidence -> authored alternative -> existing presentation owners',
            persistence: 'transient presentation only; never World/MapData',
        };
    }

    _clearEnvironmentalTraceResponses() {
        let removed = 0;
        for (const entity of this.getRoomEntities()) {
            for (const name of ZILO_ENVIRONMENTAL_TRACE_RESPONSE_NAMES) {
                if (this.presentation.clearResponse(entity.id, name)) removed++;
            }
        }
        return removed;
    }

    clearEnvironmentalTrace({ cause = 'cleared', clearHistory = false, observe = true } = {}) {
        const previous = this._environmentalTrace;
        const removedResponses = this._clearEnvironmentalTraceResponses();
        if (previous) {
            previous.endedAt = performance.now();
            previous.endCause = cause;
            previous.status = cause === 'replaced' ? 'replaced' : 'cleared';
        }
        this._environmentalTrace = null;
        if (clearHistory) this._environmentalTraceHistory = [];
        if (observe && this.running && (previous || removedResponses)) this.observation.emit({
            category: 'presentation',
            type: 'zilo.environmental-trace',
            phase: 'cleared',
            traceId: previous?.id ?? null,
            sourceTrackKey: previous?.sourceTrackKey ?? null,
            cause,
        });
        return { cleared: Boolean(previous || removedResponses), removedResponses };
    }

    /**
     * Leave one faint, short-lived response from a genuinely expressed
     * outgoing track. The trace is ordinary timed Presentation data; this
     * adapter retains only a bounded causal record for inspection.
     */
    leaveEnvironmentalTrace({ identity = null, signal = null, genuinePlayback = false } = {}, detail = {}) {
        this.clearEnvironmentalTrace({ cause: 'replaced', observe: false });
        const choice = identity?.authoredChoice ?? null;
        const responseName = choice
            ? `zilo-environmental-trace-${choice.role}-${choice.arrangement}` : null;
        const signatureSamples = Number(identity?.evidence?.measuredSignature?.samples) || 0;
        const eligible = Boolean(genuinePlayback)
            && identity?.evidenceStatus === 'measured'
            && signatureSamples >= 8
            && ZILO_ENVIRONMENTAL_TRACE_RESPONSE_NAMES.includes(responseName);
        if (!eligible || !this.running) return {
            presented: false,
            reason: !genuinePlayback ? 'no-genuine-playback' : 'insufficient-measured-identity',
            responseName: null,
            receivers: [],
        };

        const startedAt = performance.now();
        const receivers = [];
        for (const entity of this.getRoomEntities()) {
            if (!entity.components.presentation?.responses?.[responseName]) continue;
            this.presentation.fireResponse(entity.id, responseName, { cause: detail.cause ?? 'track-settle' });
            receivers.push({
                entityId: entity.id,
                domain: entity.components.light ? 'light' : entity.components.surface ? 'surface' : 'presentation',
                active: this.presentation.getActiveResponseNames(entity.id).includes(responseName),
                resolved: this.presentation.getState(entity, startedAt),
            });
        }
        const record = {
            id: `zilo-environmental-trace-${this._nextEnvironmentalTraceId++}`,
            status: 'decaying',
            sourceTrackKey: identity.trackKey,
            sourceIdentityResponse: choice.responseName,
            sourceRole: choice.role,
            sourceArrangement: choice.arrangement,
            sourceMeasurementId: signal?.schema === 'CYCLOPS_MEASURED_AUDIO_SIGNAL_V1'
                ? `${signal.pathId ?? ''}:${signal.sequence}` : null,
            responseName,
            startedAt,
            durationMs: ZILO_ENVIRONMENTAL_TRACE_DURATION_MS,
            endsAt: startedAt + ZILO_ENVIRONMENTAL_TRACE_DURATION_MS,
            transitionId: detail.transitionId ?? detail.id ?? null,
            cause: detail.cause ?? 'track-settle',
            receivers: receivers.map(({ entityId, domain }) => ({ entityId, domain })),
        };
        this._environmentalTrace = record;
        this._environmentalTraceHistory.push(record);
        if (this._environmentalTraceHistory.length > ENVIRONMENTAL_TRACE_HISTORY_LIMIT) {
            this._environmentalTraceHistory.shift();
        }
        this.observation.emit({
            category: 'presentation',
            type: 'zilo.environmental-trace',
            phase: 'started',
            traceId: record.id,
            transitionId: record.transitionId,
            sourceTrackKey: record.sourceTrackKey,
            sourceMeasurementId: record.sourceMeasurementId,
            responseName,
            receiverCount: receivers.length,
        });
        return {
            presented: receivers.length > 0,
            responseName,
            traceId: record.id,
            receivers,
            durationMs: record.durationMs,
            ownership: 'outgoing product truth -> timed Presentation response -> Infinite Colour/Light/Surface/Reflection',
        };
    }

    getEnvironmentalTraceInspection(nowMs = performance.now()) {
        const latest = this._environmentalTrace;
        const active = Boolean(latest)
            && latest.status === 'decaying'
            && nowMs < latest.endsAt
            && latest.receivers.some(({ entityId }) =>
                this.presentation.getActiveResponseNames(entityId).includes(latest.responseName));
        const copy = (entry) => ({
            ...structuredClone(entry),
            status: entry === latest && active ? 'decaying'
                : entry.status === 'decaying' ? 'decayed' : entry.status,
            ageMs: Math.max(0, nowMs - entry.startedAt),
            remainingMs: entry === latest && active ? Math.max(0, entry.endsAt - nowMs) : 0,
        });
        return {
            current: active ? copy(latest) : null,
            latest: latest ? copy(latest) : null,
            history: this._environmentalTraceHistory.map(copy),
            activeResponseNames: active ? [latest.responseName] : [],
            currentAuthority: 'current Track Identity and genuine measured expression remain authoritative',
            persistence: 'transient Presentation response and bounded inspection only; never Zilo durable memory or MapData',
            limits: {
                activeTraces: 1,
                receiversPerTrace: 5,
                durationMs: ZILO_ENVIRONMENTAL_TRACE_DURATION_MS,
                history: ENVIRONMENTAL_TRACE_HISTORY_LIMIT,
                maxBrightnessDelta: 0.018,
                maxColourInfluenceComponent: 0.004,
            },
        };
    }

    /** Product meaning enters the already-promoted semantic Eye boundary. */
    performEyeSemantic(input, payload = {}) {
        return this.eye.triggerSemantic(input, payload, { sourceKind: 'ziloplayer' });
    }

    /**
     * Map genuine Zilo attention into the already-authored Eye vocabulary.
     * This is a product presentation adapter, not cognition or another
     * animation owner: EyePerformanceSystem still resolves LOOK/BLINK/PUPIL
     * and Presentation/Motion still perform the winning clips.
     */
    presentVibeAttention(state, detail = {}, { replace = false } = {}) {
        const rule = VIBE_ATTENTION[state];
        if (!rule) return { presented: false, reason: 'unknown-attention-state', state };
        if (!this.running || this.activeMode !== 'vibe') return { presented: false, reason: 'eye-not-present', state };
        const previousState = this._vibeAttentionState;
        if (replace) this.eye.reset();

        const nowMs = performance.now();
        const payload = {
            id: detail.id ?? detail.transitionId ?? detail.decisionId ?? null,
            cause: detail.cause ?? null,
            decisionId: detail.decisionId ?? null,
            transitionId: detail.transitionId ?? detail.id ?? null,
            confidence: detail.confidence ?? detail.selectionConfidence ?? null,
            reason: detail.reason ?? null,
            trackIndex: detail.trackIndex ?? detail.toIndex ?? null,
        };

        let semanticResult = null;
        if (rule.kind === 'state') {
            for (const persistentState of VIBE_ATTENTION_STATES) {
                const input = VIBE_ATTENTION[persistentState].input;
                const result = this.eye.setSemanticState(input, persistentState === state, payload, {
                    sourceKind: 'ziloplayer-vibe-attention',
                    nowMs,
                });
                if (persistentState === state) semanticResult = result;
            }
            this._vibeAttentionState = state;
            if (replace || previousState !== state) this.perform(state === 'listening' ? 'eye.open' : 'eye.close');
        } else {
            semanticResult = this.eye.triggerSemantic(rule.input, payload, {
                sourceKind: 'ziloplayer-vibe-attention',
                nowMs,
            });
        }

        const channels = this.eye.getInspection(nowMs).channels
            .filter(({ winner }) => winner?.semanticInput === rule.input)
            .map(({ channel, winner }) => ({
                channel,
                performanceId: winner.performanceId,
                motionClip: winner.motionClip,
                targetTag: winner.targetTag,
            }));
        const observation = {
            category: 'presentation',
            type: 'vibe.attention',
            state,
            semanticInput: rule.input,
            semanticAccepted: Boolean(semanticResult?.accepted),
            channels,
            ...payload,
        };
        this.observation.emit(observation);
        return {
            presented: observation.semanticAccepted,
            state,
            semanticInput: rule.input,
            channels,
            cause: payload.cause,
        };
    }

    getVibeAttentionInspection(nowMs = performance.now()) {
        return {
            present: this.running && this.activeMode === 'vibe',
            activeState: this._vibeAttentionState,
            events: this.observation.getRecent().filter(({ type }) => type === 'vibe.attention'),
            channels: this.eye.getInspection(nowMs).channels,
            limits: { history: 24 },
        };
    }

    /**
     * VIBE's synchronous product choice does not pretend to be cognition.
     * The result remains explicit here; the existing transition handoff maps
     * it to FOUND or UNCERTAIN after the preceding CONSIDERING acknowledgement.
     */
    presentVibeDecision(decision = {}) {
        const payload = {
            id: decision.id ?? null,
            confidence: decision.confidence ?? 'fallback',
            selectedTrackIndex: decision.winner?.index ?? null,
            fallbackReason: decision.fallbackReason ?? null,
        };
        this.observation.emit({
            category: 'presentation',
            type: 'vibe.selection',
            decisionId: payload.id,
            confidence: payload.confidence,
            selectedTrackIndex: payload.selectedTrackIndex,
            fallbackReason: payload.fallbackReason,
            mechanismId: this.instances.get('vibe')?.id ?? null,
        });
        return {
            presented: this.running && this.activeMode === 'vibe',
            language: payload.confidence === 'fallback' ? 'UNCERTAIN_AT_HANDOFF' : 'FOUND_AT_HANDOFF',
            ...payload,
        };
    }

    /**
     * Consume Play Engine-authored particle assets through the existing
     * MapData interchange. Zilo does not reinterpret or convert them.
     */
    loadAuthoredParticleContent(mapData) {
        return installParticleDefinitions(this.world, mapData?.particleDefinitions ?? []);
    }

    /**
     * Consume a complete Play Engine MapData world through the same serializer
     * boundary used by PLAY. This is an interchange seam, not a Zilo copy of
     * World construction; the same runtime owners are simply rewired to the
     * freshly built World.
     */
    loadAuthoredMapData(mapData) {
        const authoredMapData = structuredClone(mapData);
        this.clearEnvironmentalTrace({ cause: 'map-reload', clearHistory: true, observe: false });
        this._cancelPresenceTimers();
        this._presenceGeneration++;
        this._presenceHistory = [];
        this._resetDirectPresence({ clearHistory: true });
        const { world, player } = buildWorldFromMapData(authoredMapData);
        this.scene?.exit();
        this.manaic?.dispose();
        this.eye?.dispose();
        this.light?.reset();
        this.particles?.reset();
        this.reflection?.reset();
        this.spatial?.reset();
        this.renderer.releaseReflectionTargets?.();
        this.world = world;
        this._authoredMapData = authoredMapData;
        this.instances = new Map();
        this.activeMode = null;
        this._installRuntime(world, player);
        return world;
    }

    /** Request the same real direct movement used by Play mode, when an authored Map with a Player is loaded. */
    requestMove(position) {
        if (!this.engine || !this.player || !position) return false;
        return this.engine.intentSystem.setIntent(this.player.id, { type: 'move', position: { x: position.x, y: position.y } });
    }

    /** Same ParticleSystem burst path used by Play Engine authoring preview. */
    previewParticle(definitionIdOrSpec, { seed = null, position = { x: 320, y: 190 }, depth = 0 } = {}) {
        return this.particles.triggerBurst(definitionIdOrSpec, { position, depth, seed, cause: 'ziloplayer-preview' });
    }

    /** Shared authored Manaic rules and shared response owners; no Zilo interpretation layer. */
    previewManaic({ position = { x: 320, y: 190 }, direction = { x: 0, y: -1 }, magnitude = 0.6, profileId = null } = {}) {
        return this.manaic.previewImpulse({ position, direction, magnitude, profileId });
    }

    _installRuntime(world, player = null) {
        this.player = player;
        this.engine = player ? new Engine(world) : null;
        this.bus = this.engine?.eventBus ?? new EventBus();
        this.observation = new ObservationSystem();
        this.presentation = new PresentationSystem(this.bus, this.observation, world);
        this.light = new LightSystem({ world, presentationSystem: this.presentation });
        this.particles = new ParticleSystem({ world, presentationSystem: this.presentation, lightSystem: this.light, camera: this.camera });
        this.reflection = new ReflectionSystem({ world, presentationSystem: this.presentation, lightSystem: this.light, particleSystem: this.particles, camera: this.camera });
        this.manaic = new ManaicSystem({
            world,
            eventBus: this.bus,
            observationSystem: this.observation,
            particleSystem: this.particles,
            lightSystem: this.light,
            surfaceSystem: this.reflection,
        });
        this.eye = new EyePerformanceSystem({
            world,
            eventBus: this.bus,
            presentationSystem: this.presentation,
            observationSystem: this.observation,
        });
        this.presentation.lightSystem = this.light;
        this.presentation.particleSystem = this.particles;
        this.presentation.reflectionSystem = this.reflection;
        this.spatial = new SpatialCommitSystem({ world, presentationSystem: this.presentation, observationSystem: this.observation });
        this.scene = new SceneSystem({ world, presentationSystem: this.presentation, observationSystem: this.observation, lightSystem: this.light, particleSystem: this.particles, reflectionSystem: this.reflection, manaicSystem: this.manaic, spatialCommitSystem: this.spatial });
        this.audioExpression = new ZiloAudioExpressionBridge({
            eventBus: this.bus,
            manaicSystem: this.manaic,
            sceneSystem: this.scene,
            eyePerformanceSystem: this.eye,
            getActiveMode: () => this.activeMode,
            definition: ZILO_AUDIO_EXPRESSION_DEFINITION,
        });
        if (world.sceneId) this.scene.enter(world.sceneId);
        startAmbientMotion(world, this.presentation);
        this._applyOutputAllocation();
    }

    /** Explicit integration-boundary semantic preview; real events use this same runtime through EventBus bindings. */
    previewEyeSemantic(input, payload = {}) {
        return this.eye.triggerSemantic(input, payload, { sourceKind: 'ziloplayer-preview' });
    }

    setEyeSemanticState(input, active, payload = {}) {
        return this.eye.setSemanticState(input, active, payload, { sourceKind: 'ziloplayer-preview' });
    }

    /** One cached, read-only measured signal may feed every authored receptor. */
    setAudioExpressionSource(provider) {
        this.audioSignalSource = typeof provider === 'function' ? provider : null;
        return Boolean(this.audioSignalSource);
    }

    /** Explicit test/inspection entry; production calls this bridge from render(). */
    applyAudioExpression(signal, nowMs = performance.now()) {
        return this.audioExpression?.update(signal, nowMs) ?? null;
    }

    getAudioExpressionInspection(nowMs = performance.now()) {
        return this.audioExpression?.getInspection(nowMs) ?? { enabled: false };
    }

    _spawnRoom() {
        for (const entry of ziloRoomEntries()) {
            const definition = getEntityDefinition(entry.definition);
            if (!definition) throw new Error(`Unknown Zilo room definition "${entry.definition}"`);
            const entity = definition.create(entry.position, entry.id, entry.params ?? {});
            if (entry.initialState) entity.state = entry.initialState;
            entity.tags.add('zilo-room');
            authorZiloTrackIdentityResponses(entity);
            authorZiloEnvironmentalTraceResponses(entity);
            this.world.spawnEntity(entity);
        }
    }

    _setMechanismPresent(instance, present) {
        for (const childId of instance?.childIds ?? []) {
            this.presentation.setResponseActive(childId, 'withheld', !present);
        }
    }

    _recordPresence(type, detail = {}) {
        const entry = {
            id: `zilo-presence-${this._nextPresenceId++}`,
            type,
            at: performance.now(),
            activeMode: this.activeMode,
            ...structuredClone(detail),
        };
        this._presenceHistory.push(entry);
        if (this._presenceHistory.length > PRESENCE_CHOREOGRAPHY.history) this._presenceHistory.shift();
        this.observation?.emit({
            category: 'presentation',
            presenceId: entry.id,
            ...entry,
            type: type === 'handoff' ? 'zilo.presence-handoff' : 'zilo.presence',
        });
        return entry;
    }

    _setPresenceState(mode, state, present, detail = {}) {
        const previous = this._presenceStates.get(mode);
        const next = {
            state,
            present: Boolean(present),
            cause: detail.cause ?? null,
            generation: detail.generation ?? this._presenceGeneration,
        };
        this._setMechanismPresent(this.instances.get(mode), next.present);
        this._presenceStates.set(mode, next);
        if (previous?.state !== next.state || previous?.present !== next.present) {
            this._recordPresence('state', {
                mode,
                state,
                present: next.present,
                previousState: previous?.state ?? null,
                cause: next.cause,
                requestedMode: detail.requestedMode ?? this.activeMode,
                trackIndex: detail.trackIndex ?? null,
                generation: next.generation,
                home: MODES[mode]?.home ?? null,
            });
        }
        return next;
    }

    _schedulePresence(callback, delayMs) {
        const timer = setTimeout(() => {
            this._presenceTimers.delete(timer);
            callback();
        }, delayMs);
        this._presenceTimers.add(timer);
        return timer;
    }

    _cancelPresenceTimers() {
        for (const timer of this._presenceTimers) clearTimeout(timer);
        this._presenceTimers.clear();
    }

    _applyPresenceAllocation() {
        this._cancelPresenceTimers();
        for (const [mode, instance] of this.instances) {
            const present = this.running && mode === this.activeMode;
            this._setMechanismPresent(instance, present);
            this._presenceStates.set(mode, {
                state: present ? (this._playbackActive ? 'focal' : 'resting') : 'withheld',
                present,
                cause: 'lifecycle',
                generation: this._presenceGeneration,
            });
        }
    }

    _applyOutputAllocation() {
        if (!this.compositionOutput) return;
        // Living Display v2 promotes the already-authored room through the
        // same transparent receptor as the selected mechanism. The recovered
        // display still owns its logical frame and clips; Cyclops owns these
        // room entities, surfaces, lights, reflections and motes. No product
        // compositor performs system calculations.
        for (const entity of this.getRoomEntities()) {
            if (this.withholdCeilingPoints && entity.tags?.has?.('ceiling-point')) {
                this.presentation.setResponseActive(entity.id, 'withheld', true);
            }
            if (this.withholdHorizonBridge && entity.tags?.has?.('horizon-bridge')) {
                this.presentation.setResponseActive(entity.id, 'withheld', true);
            }
            if (entity.components?.presentation?.responses?.[ZILO_AMBIENT_FLOOR_RESPONSE]) {
                this.presentation.setResponseActive(
                    entity.id,
                    ZILO_AMBIENT_FLOOR_RESPONSE,
                    !this.withholdAmbientFloor,
                );
            }
            if (this.withholdAmbientFloor && entity.tags?.has?.('ambient-floor-source')) {
                this.presentation.setResponseActive(entity.id, 'withheld', true);
            }
            if (entity.components?.presentation?.responses?.[ZILO_EDGE_VIBRANCE_RESPONSE]) {
                this.presentation.setResponseActive(
                    entity.id,
                    ZILO_EDGE_VIBRANCE_RESPONSE,
                    !this.withholdEdgeVibrance,
                );
                if (this.withholdEdgeVibrance) {
                    this.presentation.setResponseActive(entity.id, 'withheld', true);
                }
            }
            if (entity.components?.presentation?.responses?.[ZILO_SIDE_AMBIENCE_RESPONSE]) {
                this.presentation.setResponseActive(
                    entity.id,
                    ZILO_SIDE_AMBIENCE_RESPONSE,
                    !this.withholdSideAmbience,
                );
            }
            if (this.withholdSideAmbience && entity.tags?.has?.('ambient-side-source')) {
                this.presentation.setResponseActive(entity.id, 'withheld', true);
            }
            if (this.withholdPassiveAtmosphere
                && ZILO_PASSIVE_ATMOSPHERE_ENTITY_IDS.includes(entity.id)) {
                this.presentation.setResponseActive(entity.id, 'withheld', true);
            }
            if (entity.id === 'zilo-room-ambient-light') {
                // Keep the authored ambient source active while making its
                // editor icon transparent in the source-backed composition.
                // LightSystem still owns illumination and response meaning.
                entity.components.presentation ??= {};
                entity.components.presentation.base = {
                    ...entity.components.presentation.base,
                    opacity: 0,
                };
            }
        }
    }

    _pick(event) {
        const rect = this.canvas.getBoundingClientRect();
        const screen = { x: (event.clientX - rect.left) * this.canvas.width / rect.width, y: (event.clientY - rect.top) * this.canvas.height / rect.height };
        const point = this.camera.screenToWorld(screen.x, screen.y);
        let nearest = null;
        for (const [mode, instance] of this.instances) {
            const distance = Math.hypot(point.x - instance.anchor.x, point.y - instance.anchor.y);
            if (distance <= 75 && (!nearest || distance < nearest.distance)) nearest = { mode, distance };
        }
        if (nearest) this.onModeRequest?.(nearest.mode);
    }
}
