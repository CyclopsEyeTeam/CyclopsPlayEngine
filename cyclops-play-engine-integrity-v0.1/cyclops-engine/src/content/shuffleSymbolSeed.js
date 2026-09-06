// shuffleSymbolSeed.js — FAIR Infinity and RANDOM Spiral production assets.
//
// These are content, not shuffle logic. Each saved Map composes ordinary
// circle Entities, one existing Surface receiver, one ordinary Point Light,
// registered MotionClips, and a SceneDefinition. No FairSystem,
// RandomSystem, icon renderer, path renderer, or ZiloPlayer code exists here.

import { createEntity } from '../world/Entity.js';
import { registerEntityDefinition } from './ContentRegistry.js';
import { registerMotionClip } from '../motion/MotionClipRegistry.js?v=production-authoring-1';
import { registerSurfaceDefinition } from '../surface/SurfaceRegistry.js?v=reflection-v0-6';
import { registerSceneDefinition } from '../scene/SceneRegistry.js';

export const SHUFFLE_SYMBOL_FAMILY = 'cyclops-shuffle-symbols-v1';
export const FAIR_INFINITY_ASSET_ID = 'fair-infinity-v1';
export const RANDOM_SPIRAL_ASSET_ID = 'random-spiral-v1';

const track = (property, values) => ({
    property,
    keyframes: values.map(([t, value, ease]) => ({ t, value, ...(ease ? { ease } : {}) })),
});
const clip = (id, duration, loop, tracks) => ({ id, duration, loop, tracks });

const neutral = clip('shuffle-symbol-neutral', 1800, true, [
    track('brightness', [[0, 0.96, 'easeInOut'], [900, 1.04, 'easeInOut'], [1800, 0.96]]),
]);

function phaseClip(prefix, phase, { peak = 1.28, scale = 1.12 } = {}) {
    const values = [0.96, 0.96, 0.96, 0.96];
    values[phase] = peak;
    return clip(`${prefix}-${phase}`, 1200, true, [
        track('brightness', [[0, values[0]], [300, values[1], 'easeInOut'], [600, values[2], 'easeInOut'], [900, values[3], 'easeInOut'], [1200, values[0], 'easeInOut']]),
        track('scale', [[0, phase === 0 ? scale : 1], [300, phase === 1 ? scale : 1, 'easeInOut'], [600, phase === 2 ? scale : 1, 'easeInOut'], [900, phase === 3 ? scale : 1, 'easeInOut'], [1200, phase === 0 ? scale : 1, 'easeInOut']]),
    ]);
}

const fairFlow = Array.from({ length: 4 }, (_, phase) => phaseClip('fair-infinity-flow', phase, { peak: 1.22, scale: 1.08 }));
const randomTurn = Array.from({ length: 4 }, (_, phase) => phaseClip('random-spiral-turn', phase, { peak: 1.3, scale: 1.16 }));
const fairPulse = clip('fair-infinity-pulse', 520, false, [
    track('scale', [[0, 1], [240, 1.16, 'easeInOut'], [520, 1, 'easeInOut']]),
    track('colorInfluence.lightness', [[0, 0], [240, 0.08, 'easeInOut'], [520, 0]]),
]);
const fairReset = clip('fair-infinity-reset', 360, false, [
    track('scale', [[0, 0.94], [360, 1, 'easeInOut']]),
    track('brightness', [[0, 0.9], [360, 1, 'easeInOut']]),
]);
const randomReform = clip('random-spiral-reform', 680, false, [
    track('scale', [[0, 0.58], [420, 1.14, 'easeInOut'], [680, 1, 'easeInOut']]),
    track('opacity', [[0, 0.3], [500, 1, 'easeInOut']]),
]);
const randomReset = clip('random-spiral-reset', 400, false, [
    track('scale', [[0, 1.1], [400, 1, 'easeInOut']]),
    track('brightness', [[0, 1.18], [400, 1, 'easeInOut']]),
]);

for (const motion of [neutral, ...fairFlow, fairPulse, fairReset, ...randomTurn, randomReform, randomReset]) {
    registerMotionClip(motion);
}

const metal = { base: 'gray', influence: { coolness: 0.04, lightness: -0.08, saturation: -0.1 }, expression: { opacity: 0.98 } };
const fairAccent = { base: 'cyan', influence: { coolness: 0.08, lightness: -0.12, saturation: -0.08 }, expression: { opacity: 0.96 } };
const randomAccent = { base: 'violet', influence: { coolness: 0.05, lightness: -0.08, saturation: -0.1 }, expression: { opacity: 0.96 } };

function identity(assetId, assemblyId, role, index = null, phase = null) {
    return { family: SHUFFLE_SYMBOL_FAMILY, assetId, assemblyId, role, index, phase };
}

function registerSegment({ definitionId, label, assetId, defaultAssemblyId, accentColor, tagPrefix, accentEvery, baseSize, sizeStep = 0 }) {
    registerEntityDefinition({
        id: definitionId,
        label,
        // An author can now construct and group this ordinary part in Map;
        // the production compound remains the fast reusable option.
        category: 'entity',
        create: (position, id, params = {}) => {
            const serial = Math.max(0, Number(String(id).match(/-(\d+)$/)?.[1] ?? 1) - 1);
            const index = params.index ?? serial;
            const phase = params.phase ?? index % 4;
            const accent = params.accent ?? index % accentEvery === 0;
            return createEntity({
            id,
            type: definitionId,
            position,
            state: params.state ?? 'NEUTRAL',
            tags: ['inspectable', 'shuffle-symbol-part', `${tagPrefix}-segment`, `${tagPrefix}-phase-${phase}`],
            components: {
                renderable: {
                    shape: 'circle',
                    radius: params.size ?? baseSize + index * sizeStep,
                    color: accent ? accentColor : metal,
                    castsShadow: true,
                    occludes: false,
                    ambientMotion: 'shuffle-symbol-neutral',
                },
                cyclopsSymbol: identity(assetId, params.assemblyId ?? defaultAssemblyId, 'segment', index, phase),
            },
        });
        },
        extractParams: (entity) => ({
            assemblyId: entity.components.cyclopsSymbol.assemblyId,
            index: entity.components.cyclopsSymbol.index,
            phase: entity.components.cyclopsSymbol.phase,
            accent: entity.components.renderable.color === accentColor,
            size: entity.components.renderable.radius,
        }),
    });
}

function registerCore({ definitionId, label, assetId, defaultAssemblyId, color, radius, tagPrefix }) {
    registerSurfaceDefinition({
        id: definitionId,
        label,
        reflectivity: 0.25,
        roughness: 0.46,
        lightResponse: 0.78,
        environmentResponse: 0.3,
        reflectionTint: { coolness: 0.06, lightness: -0.04, saturation: -0.04 },
        reflectionOpacity: 0.1,
        imageReflection: false,
        distortion: { amplitude: 0, speed: 0 },
        reflectDepthMin: -Infinity,
        reflectDepthMax: Infinity,
        reflectGroups: ['world'],
        reflectRange: 120,
        maxReflectedSources: 0,
        maxReflectedParticles: 0,
        bounds: { width: radius * 2, height: radius * 2 },
    });
    registerEntityDefinition({
        id: definitionId,
        label,
        category: 'entity',
        create: (position, id, params = {}) => createEntity({
            id,
            type: definitionId,
            position,
            state: params.state ?? 'NEUTRAL',
            tags: ['inspectable', 'shuffle-symbol-part', `${tagPrefix}-core`],
            components: {
                renderable: { shape: 'circle', radius, color, castsShadow: false, occludes: false },
                surface: {
                    definitionId,
                    width: params.width ?? null,
                    height: params.height ?? null,
                    reflectivity: params.reflectivity ?? null,
                    roughness: params.roughness ?? null,
                    reflectionOpacity: params.reflectionOpacity ?? null,
                    distortionAmplitude: params.distortionAmplitude ?? null,
                    imageReflection: params.imageReflection ?? null,
                },
                cyclopsSymbol: identity(assetId, params.assemblyId ?? defaultAssemblyId, 'surface-core'),
            },
        }),
        extractParams: (entity) => ({ assemblyId: entity.components.cyclopsSymbol.assemblyId, ...entity.components.surface }),
    });
}

registerSegment({ definitionId: 'fair-infinity-segment', label: 'FAIR Infinity Segment', assetId: FAIR_INFINITY_ASSET_ID, defaultAssemblyId: 'fair-infinity-1', accentColor: fairAccent, tagPrefix: 'fair-infinity', accentEvery: 3, baseSize: 6 });
registerCore({ definitionId: 'fair-infinity-core', label: 'FAIR Infinity Core', assetId: FAIR_INFINITY_ASSET_ID, defaultAssemblyId: 'fair-infinity-1', color: fairAccent, radius: 15, tagPrefix: 'fair-infinity' });
registerSegment({ definitionId: 'random-spiral-segment', label: 'RANDOM Spiral Segment', assetId: RANDOM_SPIRAL_ASSET_ID, defaultAssemblyId: 'random-spiral-1', accentColor: randomAccent, tagPrefix: 'random-spiral', accentEvery: 4, baseSize: 4.5, sizeStep: 0.08 });
registerCore({ definitionId: 'random-spiral-core', label: 'RANDOM Spiral Core', assetId: RANDOM_SPIRAL_ASSET_ID, defaultAssemblyId: 'random-spiral-1', color: randomAccent, radius: 13, tagPrefix: 'random-spiral' });

function phasedResponses(tagPrefix, clipPrefix) {
    return Array.from({ length: 4 }, (_, phase) => ({ system: 'motion', targetTag: `${tagPrefix}-phase-${phase}`, motionClip: `${clipPrefix}-${phase}`, slot: 'transient' }));
}

registerSceneDefinition({
    id: 'fair-infinity-performance',
    label: 'FAIR Infinity — Performance Set',
    map: 'fair-infinity-v1',
    environment: { id: 'shuffle-symbol-stage' },
    bindings: [
        { event: 'fair.neutral', responses: [{ system: 'motion', targetTag: 'fair-infinity-segment', motionClip: 'shuffle-symbol-neutral', slot: 'transient' }] },
        { event: 'fair.flow', responses: phasedResponses('fair-infinity', 'fair-infinity-flow') },
        { event: 'fair.pulse', responses: [{ system: 'motion', targetTag: 'fair-infinity-segment', motionClip: 'fair-infinity-pulse', slot: 'transient' }] },
        { event: 'fair.reset', responses: [{ system: 'motion', targetTag: 'fair-infinity-segment', motionClip: 'fair-infinity-reset', slot: 'transient' }] },
    ],
});

registerSceneDefinition({
    id: 'random-spiral-performance',
    label: 'RANDOM Spiral — Performance Set',
    map: 'random-spiral-v1',
    environment: { id: 'shuffle-symbol-stage' },
    bindings: [
        { event: 'random.neutral', responses: [{ system: 'motion', targetTag: 'random-spiral-segment', motionClip: 'shuffle-symbol-neutral', slot: 'transient' }] },
        { event: 'random.turn', responses: phasedResponses('random-spiral', 'random-spiral-turn') },
        { event: 'random.reform', responses: [{ system: 'motion', targetTag: 'random-spiral-segment', motionClip: 'random-spiral-reform', slot: 'transient' }] },
        { event: 'random.reset', responses: [{ system: 'motion', targetTag: 'random-spiral-segment', motionClip: 'random-spiral-reset', slot: 'transient' }] },
    ],
});
