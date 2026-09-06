// ZiloPlayer Living Display V2 — authored content, not a renderer.
//
// The original player established a restrained physical/digital room as part
// of the product identity. This seed rebuilds that room from ordinary Cyclops
// entities, surfaces, lights and particles. Runtime meaning remains with the
// existing systems; nothing in this file draws or updates a frame.

import { createEntity } from '../world/Entity.js';
import { registerEntityDefinition } from './ContentRegistry.js';
import { registerSurfaceDefinition } from '../surface/SurfaceRegistry.js?v=reflection-v0-6';
import { registerEmitterDefinition } from '../particles/EmitterRegistry.js?v=particle-authoring-3';

export const ZILO_LIVING_DISPLAY_ID = 'zilo-living-display-v2';

export const ZILO_TRACK_IDENTITY_RESPONSE_NAMES = Object.freeze(
    ['balanced', 'low', 'mid', 'high'].flatMap((role) =>
        ['left', 'right'].map((arrangement) => `zilo-track-identity-${role}-${arrangement}`)),
);

export const ZILO_ENVIRONMENTAL_TRACE_DURATION_MS = 1800;
export const ZILO_AMBIENT_FLOOR_RESPONSE = 'zilo-migrated-ambient-floor';
export const ZILO_EDGE_VIBRANCE_RESPONSE = 'zilo-migrated-edge-vibrance';
export const ZILO_SIDE_AMBIENCE_RESPONSE = 'zilo-migrated-side-ambience';
export const ZILO_SIDE_AMBIENCE_ENTITY_IDS = Object.freeze([
    'zilo-room-side-left',
    'zilo-room-side-right',
    'zilo-room-ambient-side-left',
    'zilo-room-ambient-side-right',
]);
// Migration Pass 6 promotes the historical passive atmospheric enclosure
// through two room entities that already existed in the living display. The
// list names the ownership boundary; it does not create a compound renderer.
export const ZILO_PASSIVE_ATMOSPHERE_ENTITY_IDS = Object.freeze([
    'zilo-room-ambient-light',
    'zilo-room-motes',
]);
export const ZILO_EDGE_VIBRANCE_ENTITY_IDS = Object.freeze([
    'zilo-room-ceiling-rail',
    'zilo-room-left-upright',
    'zilo-room-right-upright',
    'zilo-room-threshold-line',
]);
export const ZILO_ENVIRONMENTAL_TRACE_RESPONSE_NAMES = Object.freeze(
    ['balanced', 'low', 'mid', 'high'].flatMap((role) =>
        ['left', 'right'].map((arrangement) => `zilo-environmental-trace-${role}-${arrangement}`)),
);

const roomMetal = {
    base: 'gray',
    influence: { coolness: 0.11, lightness: -0.34, saturation: -0.12 },
    expression: { opacity: 0.88 },
};

const roomLine = {
    base: 'cyan',
    influence: { coolness: 0.12, lightness: -0.3, saturation: -0.13 },
    expression: { opacity: 0.38 },
};

const roomRecess = {
    base: 'blue',
    influence: { coolness: 0.1, lightness: -0.31, saturation: -0.08 },
    expression: { opacity: 0.58 },
};

const roomThreshold = {
    base: 'cyan',
    influence: { coolness: 0.06, lightness: -0.23, saturation: -0.12 },
    expression: { opacity: 0.32 },
};

const roomStar = {
    base: 'white',
    influence: { coolness: 0.1, lightness: -0.06, saturation: -0.18 },
    expression: { opacity: 0.72 },
};

// DrawPlayer migration pass 2 translates the old renderer's horizon bridge
// into the room's existing material language. The renderable keeps the full
// structured colour recipe; its Point Light contributes only that recipe's
// numeric influence fragment through the existing LightSystem seam.
const roomHorizon = {
    base: 'cyan',
    influence: { coolness: 0.08, lightness: -0.2, saturation: -0.1 },
    expression: { opacity: 0.44 },
};

const TRACK_IDENTITY_COLOUR = Object.freeze({
    balanced: Object.freeze({ coolness: 0.008, lightness: 0.008, saturation: -0.006 }),
    low: Object.freeze({ warmth: 0.014, lightness: -0.004, saturation: -0.008 }),
    mid: Object.freeze({ coolness: 0.006, lightness: 0.01, saturation: 0.006 }),
    high: Object.freeze({ coolness: 0.018, lightness: 0.018, saturation: -0.012 }),
});

// A trace is deliberately much weaker than the corresponding current-track
// identity. It is a short Presentation decay, not a remembered scene or a
// synthetic third identity.
const ENVIRONMENTAL_TRACE_COLOUR = Object.freeze({
    balanced: Object.freeze({ coolness: 0.002, lightness: 0.002, saturation: -0.0015 }),
    low: Object.freeze({ warmth: 0.0035, lightness: -0.001, saturation: -0.002 }),
    mid: Object.freeze({ coolness: 0.0015, lightness: 0.0025, saturation: 0.0015 }),
    high: Object.freeze({ coolness: 0.004, lightness: 0.0035, saturation: -0.0025 }),
});

function trackIdentityProfile(entity) {
    if (entity.id === 'zilo-room-ambient-light') return 'ambient';
    if (entity.id === 'zilo-room-focus-light') return 'structure';
    if (entity.id === 'zilo-room-left-light') return 'left-light';
    if (entity.id === 'zilo-room-right-light') return 'right-light';
    if (entity.id === 'zilo-room-floor-1') return 'floor';
    if (entity.id === 'zilo-room-threshold-1') return 'detail';
    if (entity.id === 'zilo-room-mechanism-recess-1') return 'structure';
    if (entity.id === 'zilo-room-backplane-1' || entity.type === 'zilo-room-side') return 'enclosure';
    if (entity.tags?.has?.('mechanism-mount')) return 'structure';
    if (entity.tags?.has?.('foreground-floor') || entity.tags?.has?.('foreground-edge')) return 'floor';
    if (entity.tags?.has?.('ceiling-point')) return 'detail';
    if (entity.tags?.has?.('background-frame') || entity.tags?.has?.('background-brace')
        || entity.tags?.has?.('room-horizon') || entity.tags?.has?.('horizon-bridge')) return 'enclosure';
    return null;
}

function identityBrightness(profile, role, arrangement) {
    if (profile === 'left-light' || profile === 'right-light') {
        const side = profile.startsWith('left') ? 'left' : 'right';
        return arrangement === side ? 1.055 : 0.985;
    }
    if (profile === 'floor') return role === 'low' ? 1.035 : role === 'balanced' ? 1.018 : 1.012;
    if (profile === 'structure') return role === 'mid' ? 1.04 : 1.014;
    if (profile === 'detail') return role === 'high' ? 1.055 : 1.012;
    if (profile === 'ambient') return role === 'balanced' ? 1.018 : 1.025;
    return 1.012;
}

// Product-authored alternatives. A track identity activates at most one name;
// Presentation resolves the structured Infinite Colour influence, Light reads
// light brightness, and Surface/Reflection consume the resulting presentation.
// No product code calculates a pixel, light falloff or reflection.
export function authorZiloTrackIdentityResponses(entity) {
    const profile = trackIdentityProfile(entity);
    if (!profile) return 0;
    entity.components.presentation ??= {};
    entity.components.presentation.responses ??= {};
    for (const name of ZILO_TRACK_IDENTITY_RESPONSE_NAMES) {
        const [, , , role, arrangement] = name.split('-');
        entity.components.presentation.responses[name] = {
            sustained: true,
            visual: {
                brightness: identityBrightness(profile, role, arrangement),
                colorInfluence: { ...TRACK_IDENTITY_COLOUR[role] },
            },
            semantic: { meaning: 'track-identity' },
        };
    }
    return ZILO_TRACK_IDENTITY_RESPONSE_NAMES.length;
}

function environmentalTraceProfile(entity) {
    if (entity.id === 'zilo-room-ambient-light') return 'ambient';
    if (entity.id === 'zilo-room-left-light') return 'left-light';
    if (entity.id === 'zilo-room-right-light') return 'right-light';
    if (entity.id === 'zilo-room-floor-1') return 'floor';
    if (entity.id === 'zilo-room-threshold-1') return 'detail';
    return null;
}

function environmentalTraceBrightness(profile, role, arrangement) {
    if (profile === 'left-light' || profile === 'right-light') {
        const side = profile.startsWith('left') ? 'left' : 'right';
        return arrangement === side ? 1.018 : 0.996;
    }
    if (profile === 'floor') return role === 'low' ? 1.008 : 1.003;
    if (profile === 'detail') return role === 'high' ? 1.01 : 1.002;
    return role === 'balanced' ? 1.004 : 1.006;
}

// Environmental Memory v1 is authored entirely as five ordinary transient
// Presentation receivers: three Lights and two reflective Surfaces. Existing
// owners perform the response and remove it after the decay envelope.
export function authorZiloEnvironmentalTraceResponses(entity) {
    const profile = environmentalTraceProfile(entity);
    if (!profile) return 0;
    entity.components.presentation ??= {};
    entity.components.presentation.responses ??= {};
    for (const name of ZILO_ENVIRONMENTAL_TRACE_RESPONSE_NAMES) {
        const [, , , role, arrangement] = name.split('-');
        entity.components.presentation.responses[name] = {
            sustained: false,
            durationMs: ZILO_ENVIRONMENTAL_TRACE_DURATION_MS,
            envelopeShape: 'decay',
            visual: {
                brightness: environmentalTraceBrightness(profile, role, arrangement),
                colorInfluence: { ...ENVIRONMENTAL_TRACE_COLOUR[role] },
            },
            semantic: { meaning: 'recent-environmental-trace' },
        };
    }
    return ZILO_ENVIRONMENTAL_TRACE_RESPONSE_NAMES.length;
}

// DrawPlayer Display Migration Pass 3 re-authors the historical ambient-floor
// colour field as a small content response on the already-authored floor. The
// response is deliberately local to this composition: Presentation and
// Infinite Colour still own interpretation, and the A/B reference can turn
// this one contribution off without removing the floor entity itself.
export function authorZiloAmbientFloorMigrationResponse(entity) {
    const isFloorSurface = entity.id === 'zilo-room-floor-1';
    const isThreshold = entity.id === 'zilo-room-threshold-1';
    const isFloorFixture = entity.tags?.has?.('foreground-floor')
        || entity.tags?.has?.('foreground-edge');
    if (!isFloorSurface && !isThreshold && !isFloorFixture) return false;
    entity.components.presentation ??= {};
    entity.components.presentation.responses ??= {};
    entity.components.presentation.responses[ZILO_AMBIENT_FLOOR_RESPONSE] = {
        sustained: true,
        visual: {
            brightness: isThreshold ? 1.05 : isFloorFixture ? 1.035 : 1.025,
            colorInfluence: { coolness: 0.026, lightness: 0.018, saturation: -0.012 },
        },
        semantic: { meaning: 'ambient-floor-field' },
    };
    return true;
}

// DrawPlayer Display Migration Pass 4 re-authors the historical edge-vibrance
// layer on the room's existing enclosure rails. The composition declares only
// restrained presence and structured colour; Presentation/Infinite Colour,
// LightSystem and CanvasRenderer retain all interpretation.
export function authorZiloEdgeVibranceMigrationResponse(entity) {
    if (!ZILO_EDGE_VIBRANCE_ENTITY_IDS.includes(entity.id)) return false;
    const isLowerEdge = entity.id === 'zilo-room-threshold-line';
    entity.components.presentation ??= {};
    entity.components.presentation.responses ??= {};
    entity.components.presentation.responses[ZILO_EDGE_VIBRANCE_RESPONSE] = {
        sustained: true,
        visual: {
            brightness: isLowerEdge ? 1.045 : 1.035,
            colorInfluence: isLowerEdge
                ? { warmth: 0.008, lightness: 0.018, saturation: -0.008 }
                : { coolness: 0.018, lightness: 0.016, saturation: -0.01 },
        },
        semantic: { meaning: 'display-edge-vibrance' },
    };
    return true;
}

// DrawPlayer Display Migration Pass 5 re-authors the historical ambient
// side-colour field as two existing side Surfaces and two invisible authored
// Point Light sources. The composition declares the relationship only;
// Presentation, Infinite Colour, Manaic and LightSystem retain interpretation.
export function authorZiloSideAmbienceMigrationResponse(entity) {
    if (entity.id !== 'zilo-room-side-left' && entity.id !== 'zilo-room-side-right') return false;
    const isLeft = entity.id.endsWith('-left');
    entity.components.presentation ??= {};
    entity.components.presentation.responses ??= {};
    entity.components.presentation.responses[ZILO_SIDE_AMBIENCE_RESPONSE] = {
        sustained: true,
        visual: {
            brightness: isLeft ? 1.03 : 1.026,
            colorInfluence: isLeft
                ? { coolness: 0.024, lightness: 0.018, saturation: -0.012 }
                : { coolness: 0.018, warmth: 0.004, lightness: 0.016, saturation: -0.01 },
        },
        semantic: { meaning: 'ambient-side-colour-field' },
    };
    return true;
}

registerSurfaceDefinition({
    id: 'zilo-room-backplane',
    label: 'Zilo Room Backplane',
    reflectivity: 0.1,
    roughness: 0.9,
    lightResponse: 0.52,
    environmentResponse: 0.24,
    reflectionTint: { coolness: 0.04, lightness: -0.12, saturation: -0.08 },
    reflectionOpacity: 0,
    imageReflection: false,
    distortion: { amplitude: 0, speed: 0 },
    reflectDepthMin: -Infinity,
    reflectDepthMax: Infinity,
    reflectGroups: ['world'],
    reflectRange: 260,
    maxReflectedSources: 0,
    maxReflectedParticles: 0,
    bounds: { width: 590, height: 250 },
});

registerSurfaceDefinition({
    id: 'zilo-room-floor',
    label: 'Zilo Reflective Floor',
    reflectivity: 0.28,
    roughness: 0.78,
    lightResponse: 0.76,
    environmentResponse: 0.4,
    reflectionTint: { coolness: 0.05, lightness: -0.14, saturation: -0.08 },
    reflectionOpacity: 0.11,
    imageReflection: true,
    distortion: { amplitude: 0.24, speed: 0.28 },
    reflectDepthMin: -80,
    reflectDepthMax: 100,
    reflectGroups: ['world', 'particles-world'],
    reflectRange: 250,
    maxReflectedSources: 8,
    maxReflectedParticles: 14,
    bounds: { width: 540, height: 118 },
});

registerSurfaceDefinition({
    id: 'zilo-room-side',
    label: 'Zilo Reflective Side',
    reflectivity: 0.18,
    roughness: 0.82,
    lightResponse: 0.62,
    environmentResponse: 0.32,
    reflectionTint: { coolness: 0.06, lightness: -0.15, saturation: -0.1 },
    reflectionOpacity: 0,
    imageReflection: false,
    distortion: { amplitude: 0.12, speed: 0.2 },
    reflectDepthMin: -80,
    reflectDepthMax: 100,
    reflectGroups: ['world', 'particles-world'],
    reflectRange: 210,
    maxReflectedSources: 4,
    maxReflectedParticles: 8,
    bounds: { width: 54, height: 222 },
});

registerSurfaceDefinition({
    id: 'zilo-room-mechanism-recess',
    label: 'Zilo Mechanism Recess',
    reflectivity: 0.16,
    roughness: 0.84,
    lightResponse: 0.68,
    environmentResponse: 0.34,
    reflectionTint: { coolness: 0.08, lightness: -0.18, saturation: -0.1 },
    reflectionOpacity: 0,
    imageReflection: false,
    distortion: { amplitude: 0, speed: 0 },
    reflectDepthMin: -Infinity,
    reflectDepthMax: Infinity,
    reflectGroups: ['world'],
    reflectRange: 170,
    maxReflectedSources: 0,
    maxReflectedParticles: 0,
    bounds: { width: 172, height: 172 },
});

registerSurfaceDefinition({
    id: 'zilo-room-threshold',
    label: 'Zilo Reflective Threshold',
    reflectivity: 0.24,
    roughness: 0.8,
    lightResponse: 0.74,
    environmentResponse: 0.38,
    reflectionTint: { coolness: 0.05, lightness: -0.16, saturation: -0.1 },
    reflectionOpacity: 0.075,
    imageReflection: true,
    distortion: { amplitude: 0.1, speed: 0.16 },
    reflectDepthMin: -60,
    reflectDepthMax: 80,
    reflectGroups: ['world', 'particles-world'],
    reflectRange: 190,
    maxReflectedSources: 5,
    maxReflectedParticles: 6,
    bounds: { width: 292, height: 48 },
});

function createRoomSurface(type, definitionId, position, id, params = {}) {
    const width = params.width ?? 120;
    const height = params.height ?? 60;
    const entity = createEntity({
        id,
        type,
        position,
        state: params.state ?? 'ON',
        tags: ['inspectable', 'zilo-room', 'zilo-room-surface'],
        components: {
            renderable: {
                shape: params.shape ?? 'rect', width, height,
                ...(Number.isFinite(params.radius) ? { radius: params.radius } : {}),
                color: params.color ?? roomMetal,
                castsShadow: false,
                occludes: false,
            },
            surface: {
                definitionId,
                width,
                height,
                reflectivity: params.reflectivity ?? null,
                roughness: params.roughness ?? null,
                reflectionOpacity: params.reflectionOpacity ?? null,
                distortionAmplitude: params.distortionAmplitude ?? null,
                imageReflection: params.imageReflection ?? null,
                planarReflection: params.planarReflection ?? null,
            },
            ...(params.manaicSurfaceResponse ? {
                manaicSurfaceResponse: structuredClone(params.manaicSurfaceResponse),
            } : {}),
            presentation: {
                base: { rotation: params.rotation ?? 0, opacity: params.opacity ?? 1 },
                responses: { depthPlacement: { visual: { depth: params.depth ?? 0 } } },
            },
        },
    });
    authorZiloAmbientFloorMigrationResponse(entity);
    authorZiloSideAmbienceMigrationResponse(entity);
    return entity;
}

function registerRoomSurface(type, label, definitionId, defaults) {
    registerEntityDefinition({
        id: type,
        label,
        category: 'special',
        create: (position, id, params = {}) => createRoomSurface(type, definitionId, position, id, { ...defaults, ...params }),
        extractParams: (entity) => ({
            width: entity.components.renderable.width,
            height: entity.components.renderable.height,
            color: structuredClone(entity.components.renderable.color),
            rotation: entity.components.presentation?.base?.rotation ?? 0,
            opacity: entity.components.presentation?.base?.opacity ?? 1,
            depth: entity.components.presentation?.responses?.depthPlacement?.visual?.depth ?? 0,
            ...(entity.components.manaicSurfaceResponse ? {
                manaicSurfaceResponse: structuredClone(entity.components.manaicSurfaceResponse),
            } : {}),
            ...structuredClone(entity.components.surface),
        }),
    });
}

registerRoomSurface('zilo-room-backplane', 'Zilo Room — Backplane', 'zilo-room-backplane', {
    width: 590, height: 250, color: roomMetal, depth: -24,
});
registerRoomSurface('zilo-room-floor', 'Zilo Room — Floor', 'zilo-room-floor', {
    width: 540, height: 118, color: roomLine, depth: -8,
});
registerRoomSurface('zilo-room-side', 'Zilo Room — Reflective Side', 'zilo-room-side', {
    width: 54, height: 222, color: roomMetal, depth: -12,
});
registerRoomSurface('zilo-room-mechanism-recess', 'Zilo Room — Mechanism Recess', 'zilo-room-mechanism-recess', {
    width: 172, height: 172, shape: 'circle', radius: 86, color: roomRecess, depth: -15,
});
registerRoomSurface('zilo-room-threshold', 'Zilo Room — Reflective Threshold', 'zilo-room-threshold', {
    width: 292, height: 48, color: roomThreshold, depth: 8,
});

registerEntityDefinition({
    id: 'zilo-room-fixture',
    label: 'Zilo Room — Fixture',
    category: 'special',
    create: (position, id, params = {}) => {
        const entity = createEntity({
            id,
            type: 'zilo-room-fixture',
            position,
            state: params.state ?? 'ON',
            tags: ['inspectable', 'zilo-room', params.role ?? 'fixture'],
            components: {
            renderable: {
                shape: params.shape ?? 'rect',
                width: params.width ?? 80,
                height: params.height ?? 2,
                radius: params.radius,
                color: params.color ?? roomLine,
                castsShadow: false,
                occludes: false,
            },
            presentation: {
                base: {
                    rotation: params.rotation ?? 0,
                    opacity: params.opacity ?? 1,
                    scale: params.scale ?? 1,
                },
                responses: { depthPlacement: { visual: { depth: params.depth ?? 0 } } },
            },
            ...(params.light ? {
                // Migration Proof v1: an embedded ceiling point remains an
                // ordinary authored fixture, but may also participate as a
                // very small Point Light. LightSystem owns its spatial result;
                // Manaic/Influence own the bounded measured-detail response.
                light: {
                    type: 'point',
                    colorInfluence: params.light.colorInfluence ?? roomStar,
                    intensity: params.light.intensity ?? 0.02,
                    range: params.light.range ?? 42,
                    depthReach: params.light.depthReach ?? 18,
                },
                manaicLightResponse: {
                    id: params.manaicLightResponse?.id ?? `${id}:zilo-audio-detail`,
                    enabled: params.manaicLightResponse?.enabled !== false,
                    kinds: Array.isArray(params.manaicLightResponse?.kinds)
                        ? params.manaicLightResponse.kinds.slice()
                        : ['audio-detail'],
                    intensityScale: Number.isFinite(params.manaicLightResponse?.intensityScale)
                        ? params.manaicLightResponse.intensityScale
                        : 0.12,
                    durationMs: Number.isFinite(params.manaicLightResponse?.durationMs)
                        ? params.manaicLightResponse.durationMs
                        : 900,
                    colorInfluence: params.manaicLightResponse?.colorInfluence
                        ?? { coolness: 0.02, lightness: 0.035, saturation: -0.02 },
                },
            } : {}),
            },
        });
        authorZiloAmbientFloorMigrationResponse(entity);
        authorZiloEdgeVibranceMigrationResponse(entity);
        return entity;
    },
    extractParams: (entity) => ({
        role: [...entity.tags].find((tag) => !['inspectable', 'zilo-room'].includes(tag)) ?? 'fixture',
        ...structuredClone(entity.components.renderable),
        ...structuredClone(entity.components.presentation?.base),
        depth: entity.components.presentation?.responses?.depthPlacement?.visual?.depth ?? 0,
        ...(entity.components.light ? {
            light: structuredClone(entity.components.light),
            manaicLightResponse: structuredClone(entity.components.manaicLightResponse),
        } : {}),
    }),
});

registerEmitterDefinition({
    id: 'zilo-ambient-motes',
    label: 'Zilo Ambient Motes',
    space: 'world',
    shape: 'rect',
    shapeSize: { width: 430, height: 150 },
    emission: { mode: 'continuous', rate: 1.8 },
    maxParticles: 20,
    lifetimeMs: [4800, 7600],
    speed: [2, 8],
    angleDeg: [-112, -68],
    size: [0.8, 1.8],
    gravity: { x: 0, y: -0.6 },
    visualDepth: -10,
    color: roomStar,
    opacityStops: [{ t: 0, value: 0 }, { t: 0.2, value: 0.34 }, { t: 0.8, value: 0.24 }, { t: 1, value: 0 }],
    scaleStops: [{ t: 0, value: 0.7 }, { t: 1, value: 1.1 }],
    emissive: true,
    blend: 'additive',
    renderShape: 'circle',
});

// A deliberately tiny authored detail response. The audio bridge never asks
// for particles directly: it emits a measured-detail event, Manaic routes it,
// and ParticleSystem performs this ordinary registered burst.
registerEmitterDefinition({
    id: 'zilo-audio-detail-glint',
    label: 'Zilo Measured Audio Detail',
    space: 'world',
    shape: 'point',
    emission: { mode: 'burst', burstCount: 3 },
    maxParticles: 3,
    lifetimeMs: [420, 680],
    speed: [8, 22],
    angleDeg: [-118, -62],
    size: [0.7, 1.45],
    gravity: { x: 0, y: -1.5 },
    visualDepth: 2,
    color: roomStar,
    opacityStops: [{ t: 0, value: 0 }, { t: 0.22, value: 0.52 }, { t: 1, value: 0 }],
    scaleStops: [{ t: 0, value: 0.72 }, { t: 1, value: 1.08 }],
    emissive: true,
    blend: 'additive',
    renderShape: 'circle',
});

// Creation-owned translation, not an analyser and not a visualizer. These
// records name the few measured changes worth turning into Cyclops meaning.
// The response cadence is intentionally slower than the signal cadence so the
// world breathes between expressions.
export const ZILO_AUDIO_EXPRESSION_DEFINITION = Object.freeze({
    id: 'zilo-measured-audio-expression-v1',
    neutralThreshold: 0.008,
    position: Object.freeze({ x: 320, y: 174 }),
    direction: Object.freeze({ x: 0, y: -1 }),
    responses: Object.freeze([
        Object.freeze({
            id: 'presence', event: 'audio:expression.presence', channel: 'overall',
            threshold: 0.15, minRise: 0.05, cooldownMs: 900, sustainMs: 2600,
        }),
        Object.freeze({
            id: 'weight', event: 'audio:expression.weight', channel: 'low',
            threshold: 0.36, minRise: 0.1, cooldownMs: 1300, sustainMs: 3400,
        }),
        Object.freeze({
            id: 'structure', event: 'audio:expression.structure', channel: 'mid',
            threshold: 0.34, minRise: 0.07, cooldownMs: 1100, sustainMs: 3000,
            sceneByMode: Object.freeze({ fair: 'fair.pulse', random: 'random.reform' }),
            eyeInput: 'audio:measured-structure',
        }),
        Object.freeze({
            id: 'detail', event: 'audio:expression.detail', channel: 'high',
            threshold: 0.18, minRise: 0.09, cooldownMs: 1400, sustainMs: 4200,
        }),
    ]),
});

export function createZiloAudioManaicDefinition() {
    return {
        bindings: [
            { id: 'zilo-audio-presence-binding', event: 'audio:expression.presence', profileId: 'zilo-audio-presence', enabled: true },
            { id: 'zilo-audio-weight-binding', event: 'audio:expression.weight', profileId: 'zilo-audio-weight', enabled: true },
            { id: 'zilo-audio-structure-binding', event: 'audio:expression.structure', profileId: 'zilo-audio-structure', enabled: true },
            { id: 'zilo-audio-detail-binding', event: 'audio:expression.detail', profileId: 'zilo-audio-detail', enabled: true },
            { id: 'zilo-track-handoff-binding', event: 'zilo:track-transition.handoff', profileId: 'zilo-track-handoff', enabled: true },
            { id: 'zilo-track-arrive-binding', event: 'zilo:track-transition.arrive', profileId: 'zilo-track-arrive', enabled: true },
            { id: 'zilo-library-playing-binding', event: 'zilo:track-arrival.playing', profileId: 'zilo-library-playing', enabled: true },
        ],
        impulseProfiles: [
            { id: 'zilo-audio-presence', kind: 'audio-presence', magnitudeScale: 0.54, radius: 900, deliveryMode: 'instant' },
            { id: 'zilo-audio-weight', kind: 'audio-weight', magnitudeScale: 0.5, radius: 760, deliveryMode: 'instant' },
            { id: 'zilo-audio-structure', kind: 'audio-structure', magnitudeScale: 0.58, radius: 360, deliveryMode: 'instant' },
            // Manaic scales effective reach by measured magnitude. 370 keeps a
            // normal detail crest local to the two central ceiling points;
            // the outer points remain quiet unless the genuine signal is much
            // stronger. This is authored restraint, not signal fabrication.
            { id: 'zilo-audio-detail', kind: 'audio-detail', magnitudeScale: 0.66, radius: 370, deliveryMode: 'instant' },
            { id: 'zilo-track-handoff', kind: 'track-transition-handoff', magnitudeScale: 0.38, radius: 900, deliveryMode: 'instant' },
            { id: 'zilo-track-arrive', kind: 'track-transition-arrive', magnitudeScale: 0.46, radius: 900, deliveryMode: 'instant' },
            { id: 'zilo-library-playing', kind: 'track-arrival-playing', magnitudeScale: 0.34, radius: 900, deliveryMode: 'instant' },
        ],
        particleResponses: [
            { id: 'zilo-audio-detail-particles', kind: 'audio-detail', definitionId: 'zilo-audio-detail-glint', speedScale: 0.45, enabled: true },
        ],
    };
}

export function ziloRoomEntries() {
    const fixtures = [
        // Background enclosure: a quiet architectural frame around the room.
        ['ceiling-rail', 320, 42, {
            role: 'background-frame', width: 516, height: 2.2, color: roomLine, opacity: 0.52, depth: -20,
            light: { colorInfluence: roomLine.influence, intensity: 0.012, range: 154, depthReach: 28 },
            manaicLightResponse: { id: 'zilo-edge-ceiling-presence', enabled: true, kinds: ['audio-presence'], intensityScale: 0.045, durationMs: 980, colorInfluence: { coolness: 0.014, lightness: 0.018, saturation: -0.01 } },
        }],
        ['upper-rail', 320, 76, { role: 'background-frame', width: 442, height: 1.2, color: roomLine, opacity: 0.24, depth: -19 }],
        ['left-upright', 68, 151, {
            role: 'background-frame', width: 218, height: 1.6, rotation: 1.5708, color: roomLine, opacity: 0.34, depth: -18,
            light: { colorInfluence: roomLine.influence, intensity: 0.009, range: 178, depthReach: 28 },
            manaicLightResponse: { id: 'zilo-edge-left-presence', enabled: true, kinds: ['audio-presence'], intensityScale: 0.038, durationMs: 980, colorInfluence: { coolness: 0.016, lightness: 0.016, saturation: -0.012 } },
        }],
        ['right-upright', 572, 151.2, {
            role: 'background-frame', width: 218, height: 1.6, rotation: 1.5708, color: roomLine, opacity: 0.34, depth: -18,
            light: { colorInfluence: roomThreshold.influence, intensity: 0.009, range: 178, depthReach: 28 },
            manaicLightResponse: { id: 'zilo-edge-right-presence', enabled: true, kinds: ['audio-presence'], intensityScale: 0.038, durationMs: 980, colorInfluence: { warmth: 0.006, lightness: 0.016, saturation: -0.012 } },
        }],
        ['left-brace', 137, 156, { role: 'background-brace', width: 196, height: 1.2, rotation: 1.07, color: roomLine, opacity: 0.16, depth: -17 }],
        ['right-brace', 503, 156.2, { role: 'background-brace', width: 196, height: 1.2, rotation: -1.07, color: roomLine, opacity: 0.16, depth: -17 }],
        // DrawPlayer → Cyclops Migration Pass 2. The recovered renderer's
        // `horizonBridge` layer joined ceiling, sides and floor with one faint
        // colour seam. The existing authored horizon rail now owns that role:
        // its structured material marks the seam, while a restrained Point
        // Light lets ordinary room Surfaces receive its spatial relationship.
        // Genuine measured-structure and transition impulses can lift that relationship;
        // no renderer calculation or historical analyser logic is copied.
        ['horizon-rail', 320, 247, {
            role: 'horizon-bridge', width: 520, height: 2, color: roomHorizon,
            opacity: 0.44, depth: -14,
            light: { colorInfluence: roomHorizon.influence, intensity: 0.012, range: 196, depthReach: 48 },
            manaicLightResponse: {
                id: 'zilo-audio-structure-horizon-bridge', enabled: true,
                kinds: ['audio-structure', 'track-transition-handoff', 'track-transition-arrive'],
                intensityScale: 0.055, durationMs: 900,
                colorInfluence: { coolness: 0.018, lightness: 0.026, saturation: -0.014 },
            },
        }],
        // Midground mount: ordinary fixtures/surfaces give the selected
        // compound a physical home without taking over its system behaviour.
        ['mount-outer', 320, 173.6, { role: 'mechanism-mount', shape: 'circle', radius: 62, width: null, height: null, color: roomLine, opacity: 0.12, depth: -13 }],
        ['mount-inner', 320, 173.8, { role: 'mechanism-mount', shape: 'circle', radius: 48, width: null, height: null, color: roomMetal, opacity: 0.24, depth: -12 }],
        ['mount-cross-a', 320, 174, { role: 'mechanism-mount', width: 178, height: 1.2, color: roomLine, opacity: 0.12, depth: -11 }],
        ['mount-cross-b', 320, 174.2, { role: 'mechanism-mount', width: 178, height: 1.2, rotation: 1.5708, color: roomLine, opacity: 0.12, depth: -10 }],
        ['mount-left-pin', 236, 174.4, { role: 'mechanism-mount', shape: 'circle', radius: 2.4, width: null, height: null, color: roomStar, opacity: 0.42, depth: -9 }],
        ['mount-right-pin', 404, 174.6, { role: 'mechanism-mount', shape: 'circle', radius: 2.4, width: null, height: null, color: roomStar, opacity: 0.42, depth: -9 }],
        // Foreground perspective is authored through placement and tiny Y
        // offsets, not a general depth stack or same-anchor layer system.
        ['floor-rail-a', 320, 282, { role: 'foreground-floor', width: 426, height: 1.5, color: roomLine, opacity: 0.22, depth: 3 }],
        ['floor-rail-b', 320, 326, { role: 'foreground-floor', width: 500, height: 1.2, color: roomLine, opacity: 0.16, depth: 6 }],
        ['floor-axis-left', 212, 318, { role: 'foreground-floor', width: 172, height: 1.2, rotation: 1.1, color: roomLine, opacity: 0.16, depth: 5 }],
        ['floor-axis-right', 428, 318.2, { role: 'foreground-floor', width: 172, height: 1.2, rotation: -1.1, color: roomLine, opacity: 0.16, depth: 5 }],
        ['threshold-line', 320, 352, {
            role: 'foreground-edge', width: 548, height: 2.2, color: roomLine, opacity: 0.26, depth: 11,
            light: { colorInfluence: roomThreshold.influence, intensity: 0.011, range: 184, depthReach: 28 },
            manaicLightResponse: { id: 'zilo-edge-threshold-presence', enabled: true, kinds: ['audio-presence'], intensityScale: 0.042, durationMs: 980, colorInfluence: { warmth: 0.007, lightness: 0.018, saturation: -0.01 } },
        }],
        // DrawPlayer Display Migration Pass 3. The historical ambientFloor
        // layer placed two faint colour fields just beyond the lower corners.
        // These two ordinary, invisible fixture Lights preserve that spatial
        // relationship. LightSystem owns falloff; genuine measured presence
        // and existing transition meaning may lift them through Manaic.
        ['ambient-floor-left', 208, 250, {
            role: 'ambient-floor-source', shape: 'circle', radius: 0.1,
            width: null, height: null, color: roomThreshold, opacity: 0, depth: 8,
            light: { colorInfluence: { coolness: 0.07, lightness: 0.035, saturation: -0.025 }, intensity: 0.08, range: 420, depthReach: 24 },
            manaicLightResponse: {
                id: 'zilo-ambient-floor-left-response', enabled: true,
                kinds: ['audio-presence', 'track-transition-handoff', 'track-transition-arrive'],
                intensityScale: 0.07, durationMs: 1100,
                colorInfluence: { coolness: 0.02, lightness: 0.018, saturation: -0.012 },
            },
        }],
        ['ambient-floor-right', 432, 250.2, {
            role: 'ambient-floor-source', shape: 'circle', radius: 0.1,
            width: null, height: null, color: roomThreshold, opacity: 0, depth: 8,
            light: { colorInfluence: { coolness: 0.055, lightness: 0.04, saturation: -0.018 }, intensity: 0.075, range: 420, depthReach: 24 },
            manaicLightResponse: {
                id: 'zilo-ambient-floor-right-response', enabled: true,
                kinds: ['audio-presence', 'track-transition-handoff', 'track-transition-arrive'],
                intensityScale: 0.065, durationMs: 1100,
                colorInfluence: { coolness: 0.016, lightness: 0.02, saturation: -0.01 },
            },
        }],
        // DrawPlayer Display Migration Pass 5. These invisible fixtures sit
        // behind the two already-authored side Surfaces and provide the old
        // ambient layer's broad, restrained left/right colour relationship.
        // They are ordinary Point Lights; only genuine measured presence may
        // lift them, and the renderer owns every spatial calculation.
        ['ambient-side-left', 88, 116, {
            role: 'ambient-side-source', shape: 'circle', radius: 0.1,
            width: null, height: null, color: roomHorizon, opacity: 0, depth: -18,
            light: { colorInfluence: { coolness: 0.075, lightness: 0.035, saturation: -0.03 }, intensity: 0.06, range: 360, depthReach: 30 },
            manaicLightResponse: {
                id: 'zilo-ambient-side-left-response', enabled: true,
                kinds: ['audio-presence'], intensityScale: 0.04, durationMs: 1100,
                colorInfluence: { coolness: 0.018, lightness: 0.016, saturation: -0.012 },
            },
        }],
        ['ambient-side-right', 552, 116.2, {
            role: 'ambient-side-source', shape: 'circle', radius: 0.1,
            width: null, height: null, color: roomHorizon, opacity: 0, depth: -18,
            light: { colorInfluence: { coolness: 0.055, warmth: 0.01, lightness: 0.032, saturation: -0.025 }, intensity: 0.055, range: 360, depthReach: 30 },
            manaicLightResponse: {
                id: 'zilo-ambient-side-right-response', enabled: true,
                kinds: ['audio-presence'], intensityScale: 0.036, durationMs: 1100,
                colorInfluence: { coolness: 0.012, warmth: 0.004, lightness: 0.014, saturation: -0.01 },
            },
        }],
        // DrawPlayer → Cyclops Migration Proof v1. These four sparse points
        // translate the historical star-ceiling role into ordinary authored
        // entities. They are not a copied 52-star algorithm: their placement,
        // structured colour, depth and very local illumination are interpreted
        // by existing Presentation/Infinite Colour/Light owners. Only genuine
        // measured high-detail impulses may briefly lift their light response.
        ['star-a', 150, 92, { role: 'ceiling-point', shape: 'circle', radius: 1.8, width: null, height: null, color: roomStar, opacity: 0.68, depth: -16, light: { intensity: 0.016, range: 34, depthReach: 16 } }],
        ['star-b', 232, 72, { role: 'ceiling-point', shape: 'circle', radius: 1.2, width: null, height: null, color: roomStar, opacity: 0.48, depth: -16, light: { intensity: 0.012, range: 30, depthReach: 16 } }],
        ['star-c', 413, 84, { role: 'ceiling-point', shape: 'circle', radius: 1.5, width: null, height: null, color: roomStar, opacity: 0.58, depth: -16, light: { intensity: 0.014, range: 32, depthReach: 16 } }],
        ['star-d', 492, 112, { role: 'ceiling-point', shape: 'circle', radius: 1.1, width: null, height: null, color: roomStar, opacity: 0.4, depth: -16, light: { intensity: 0.01, range: 28, depthReach: 16 } }],
    ];
    return [
        { definition: 'zilo-room-backplane', id: 'zilo-room-backplane-1', position: { x: 320, y: 151 }, params: {} },
        { definition: 'zilo-room-side', id: 'zilo-room-side-left', position: { x: 42, y: 160 }, params: { imageReflection: false } },
        { definition: 'zilo-room-side', id: 'zilo-room-side-right', position: { x: 598, y: 160.2 }, params: { imageReflection: false } },
        { definition: 'zilo-room-mechanism-recess', id: 'zilo-room-mechanism-recess-1', position: { x: 320, y: 173 }, params: {} },
        { definition: 'zilo-room-floor', id: 'zilo-room-floor-1', position: { x: 320, y: 315 }, params: { manaicSurfaceResponse: { id: 'zilo-audio-weight-room-floor', enabled: true, kinds: ['audio-weight', 'track-transition-arrive', 'track-arrival-playing'], property: 'reflectivity', peakContribution: 0.08, durationMs: 1200 } } },
        { definition: 'zilo-room-threshold', id: 'zilo-room-threshold-1', position: { x: 320, y: 344 }, params: {} },
        { definition: 'light', id: 'zilo-room-ambient-light', position: { x: 320, y: 150 }, params: { lightType: 'ambient', colorInfluence: 'night', intensity: 0.16, range: 999, flicker: false, manaicLightResponse: { id: 'zilo-audio-presence-ambient-light', enabled: true, kinds: ['audio-presence', 'track-transition-handoff', 'track-transition-arrive', 'track-arrival-playing'], intensityScale: 0.12, durationMs: 900, colorInfluence: { coolness: 0.035, lightness: 0.025, saturation: -0.02 } } } },
        { definition: 'light', id: 'zilo-room-focus-light', position: { x: 320, y: 118 }, params: { lightType: 'point', colorInfluence: 'daylight', intensity: 0.15, range: 138, flicker: false } },
        { definition: 'light', id: 'zilo-room-left-light', position: { x: 92, y: 226 }, params: { lightType: 'point', colorInfluence: 'toxic', intensity: 0.12, range: 164, flicker: true } },
        { definition: 'light', id: 'zilo-room-right-light', position: { x: 548, y: 226.2 }, params: { lightType: 'point', colorInfluence: 'daylight', intensity: 0.1, range: 164, flicker: true } },
        { definition: 'emitter-custom', id: 'zilo-room-motes', position: { x: 320, y: 148 }, params: { definitionId: 'zilo-ambient-motes', depth: -10 } },
        ...fixtures.map(([key, x, y, params]) => ({ definition: 'zilo-room-fixture', id: `zilo-room-${key}`, position: { x, y }, params })),
    ];
}
