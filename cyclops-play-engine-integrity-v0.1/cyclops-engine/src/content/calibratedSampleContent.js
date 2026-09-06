// Calibrated Sample Return v1 — ordinary world-object content.
//
// The sample is authored into the World once and begins PLAY under one
// existing looping ambient Motion whose only contribution is `visible: false`.
// Successful relay completion replaces that Motion with the authored reveal
// clip. Nothing here knows about production, pickup, inventory, ownership,
// gates or receivers; those meanings remain finite Scene/Move composition.

import { createEntity } from '../world/Entity.js';
import { registerEntityDefinition } from './ContentRegistry.js';

export const CALIBRATED_SAMPLE_PART_TAG = 'calibrated-sample-part';
export const CALIBRATED_SAMPLE_CORE_TAG = 'calibrated-sample-core';
export const CALIBRATED_SAMPLE_WITHHELD_CLIP = 'calibrated-sample-withheld';

const structuredSampleColour = Object.freeze({
    base: 'cyan',
    influence: { coolness: 0.2, saturation: -0.18, lightness: -0.06 },
});

function baseRenderable(spec, params = {}) {
    return {
        shape: spec.shape,
        ...(spec.shape === 'circle'
            ? { radius: spec.radius }
            : { width: spec.width, height: spec.height }),
        color: params.color ?? spec.color,
        castsShadow: spec.castsShadow !== false,
        occludes: false,
        ambientMotion: CALIBRATED_SAMPLE_WITHHELD_CLIP,
    };
}

function createBody(position, id) {
    return createEntity({
        id,
        type: 'calibrated-sample-body',
        position,
        state: 'ON',
        tags: ['inspectable', CALIBRATED_SAMPLE_PART_TAG],
        components: {
            renderable: baseRenderable({
                shape: 'rect', width: 30, height: 13,
                color: structuredSampleColour,
            }),
            presentation: {
                responses: {
                    depthPlacement: { visual: { depth: 7 } },
                    stateChanged: {
                        visual: { scale: 1.05, brightness: 1.08, durationMs: 170 },
                        semantic: { meaning: 'calibrated-sample-state-changed' },
                    },
                },
            },
        },
    });
}

function createShell(position, id, params = {}) {
    return createEntity({
        id,
        type: 'calibrated-sample-shell',
        position,
        state: params.state ?? 'ON',
        tags: ['inspectable', CALIBRATED_SAMPLE_PART_TAG],
        components: {
            renderable: baseRenderable({
                shape: 'rect', width: 36, height: 16,
                color: { base: 'gray', influence: { coolness: 0.08, lightness: -0.13, saturation: -0.1 } },
                castsShadow: false,
            }),
            surface: {
                definitionId: 'polished-metal',
                width: params.width ?? 36,
                height: params.height ?? 16,
                reflectivity: params.reflectivity ?? 0.24,
                roughness: params.roughness ?? 0.62,
                reflectionOpacity: params.reflectionOpacity ?? null,
                distortionAmplitude: params.distortionAmplitude ?? null,
                imageReflection: params.imageReflection ?? false,
                planarReflection: params.planarReflection ?? false,
            },
            manaicSurfaceResponse: {
                id: params.manaicSurfaceResponse?.id ?? `${id}:sample-surface-v1`,
                enabled: params.manaicSurfaceResponse?.enabled === true,
                kinds: Array.isArray(params.manaicSurfaceResponse?.kinds)
                    ? params.manaicSurfaceResponse.kinds.slice()
                    : ['calibrated-sample-handoff'],
                property: params.manaicSurfaceResponse?.property ?? 'reflectivity',
                peakContribution: Number.isFinite(params.manaicSurfaceResponse?.peakContribution)
                    ? params.manaicSurfaceResponse.peakContribution : 0.08,
                durationMs: Number.isFinite(params.manaicSurfaceResponse?.durationMs)
                    ? params.manaicSurfaceResponse.durationMs : 420,
            },
            presentation: {
                responses: {
                    depthPlacement: { visual: { depth: params.depth ?? 6 } },
                    stateChanged: {
                        visual: { scale: 1.05, brightness: 1.08, durationMs: 170 },
                        semantic: { meaning: 'calibrated-sample-shell-state-changed' },
                    },
                },
            },
        },
    });
}

function createCore(position, id, params = {}) {
    return createEntity({
        id,
        type: 'calibrated-sample-core',
        position,
        state: params.state ?? 'ON',
        tags: ['inspectable', CALIBRATED_SAMPLE_PART_TAG, CALIBRATED_SAMPLE_CORE_TAG],
        components: {
            renderable: baseRenderable({
                shape: 'circle', radius: 5,
                color: { base: 'cyan', influence: { coolness: 0.25, saturation: -0.12, lightness: 0.08 } },
                castsShadow: false,
            }),
            light: {
                type: params.lightType ?? 'point',
                colorInfluence: params.colorInfluence
                    ?? { coolness: 0.2, saturation: -0.16, lightness: 0.05 },
                intensity: params.intensity ?? 0.12,
                range: params.range ?? 62,
                depthReach: params.depthReach ?? Infinity,
            },
            manaicLightResponse: {
                id: params.manaicLightResponse?.id ?? `${id}:sample-light-v1`,
                enabled: params.manaicLightResponse?.enabled === true,
                kinds: Array.isArray(params.manaicLightResponse?.kinds)
                    ? params.manaicLightResponse.kinds.slice()
                    : ['calibrated-sample-handoff'],
                intensityScale: Number.isFinite(params.manaicLightResponse?.intensityScale)
                    ? params.manaicLightResponse.intensityScale : 0.35,
                durationMs: Number.isFinite(params.manaicLightResponse?.durationMs)
                    ? params.manaicLightResponse.durationMs : 360,
                colorInfluence: params.manaicLightResponse?.colorInfluence
                    ?? { coolness: 0.2, lightness: 0.06 },
            },
            presentation: {
                responses: {
                    depthPlacement: { visual: { depth: params.depth ?? 8 } },
                    stateChanged: {
                        visual: { scale: 1.16, brightness: 1.18, durationMs: 180 },
                        semantic: { meaning: 'calibrated-sample-core-state-changed' },
                    },
                },
            },
        },
    });
}

registerEntityDefinition({
    id: 'calibrated-sample-body',
    label: 'Calibrated Sample — Body',
    category: 'entity',
    create: (position, id) => createBody(position, id),
});

registerEntityDefinition({
    id: 'calibrated-sample-shell',
    label: 'Calibrated Sample — Reflective Shell',
    category: 'entity',
    create: (position, id, params = {}) => createShell(position, id, params),
    extractParams: (entity) => ({
        ...entity.components.surface,
        depth: entity.components.presentation?.responses?.depthPlacement?.visual?.depth ?? 0,
        manaicSurfaceResponse: structuredClone(entity.components.manaicSurfaceResponse),
    }),
});

registerEntityDefinition({
    id: 'calibrated-sample-core',
    label: 'Calibrated Sample — Illuminated Core',
    category: 'entity',
    create: (position, id, params = {}) => createCore(position, id, params),
    extractParams: (entity) => ({
        lightType: entity.components.light.type,
        colorInfluence: structuredClone(entity.components.light.colorInfluence),
        intensity: entity.components.light.intensity,
        range: entity.components.light.range,
        depthReach: entity.components.light.depthReach,
        depth: entity.components.presentation?.responses?.depthPlacement?.visual?.depth ?? 0,
        manaicLightResponse: structuredClone(entity.components.manaicLightResponse),
    }),
});
