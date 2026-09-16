// Broken Walkway v1 — ordinary production content only.
//
// These definitions know nothing about repair, installation, traversal,
// persistence or progression. They provide one real movable plank and a few
// readable workshop surfaces/targets. Scene, Motion, Spatial Commit and Move
// Network compose the task from these ordinary entities.

import { createEntity } from '../world/Entity.js';
import { registerEntityDefinition } from './ContentRegistry.js';

export const WALKWAY_PLANK_PART_TAG = 'broken-walkway-plank-part';
export const WALKWAY_LEFT_PLATFORM_TAG = 'broken-walkway-left-platform';
export const WALKWAY_RIGHT_PLATFORM_TAG = 'broken-walkway-right-platform';
export const WALKWAY_REMOTE_MARKER_TAG = 'broken-walkway-remote-marker';
export const SERVICE_RAMP_BAY_TAG = 'broken-walkway-service-ramp-bay';
export const SERVICE_RAMP_PLATFORM_TAG = 'broken-walkway-service-ramp-platform';

const plankColor = Object.freeze({
    base: 'gray',
    influence: { coolness: 0.02, lightness: -0.04, saturation: -0.16 },
    expression: { opacity: 0.99 },
});
const plankBraceColor = Object.freeze({
    base: 'cyan',
    influence: { coolness: 0.08, lightness: -0.2, saturation: -0.16 },
    expression: { opacity: 0.94 },
});
const platformColor = Object.freeze({
    base: 'gray',
    influence: { coolness: 0.04, lightness: -0.28, saturation: -0.18 },
    expression: { opacity: 0.99 },
});

const presentation = (depth, meaning) => ({
    responses: {
        depthPlacement: { visual: { depth } },
        stateChanged: {
            visual: { scale: 1.035, brightness: 1.08, durationMs: 180 },
            semantic: { meaning },
        },
    },
});

const authoredSurface = (params, defaults) => ({
    definitionId: params.definitionId ?? defaults.definitionId,
    width: params.width ?? defaults.width,
    height: params.height ?? defaults.height,
    reflectivity: params.reflectivity ?? defaults.reflectivity,
    roughness: params.roughness ?? defaults.roughness,
    reflectionOpacity: params.reflectionOpacity ?? null,
    distortionAmplitude: params.distortionAmplitude ?? null,
    imageReflection: params.imageReflection ?? false,
    planarReflection: params.planarReflection ?? false,
});

function createPlankBody(position, id, params = {}) {
    return createEntity({
        id, type: 'broken-walkway-plank-body', position,
        state: params.state ?? 'ON',
        tags: ['inspectable', WALKWAY_PLANK_PART_TAG],
        components: {
            renderable: { shape: 'rect', width: 142, height: 18, color: plankColor, castsShadow: true, occludes: false },
            surface: authoredSurface(params, {
                definitionId: 'polished-metal', width: 142, height: 18,
                reflectivity: 0.16, roughness: 0.78,
            }),
            presentation: presentation(params.depth ?? 4, 'walkway-plank-state-changed'),
        },
    });
}

function createPlankBrace(position, id, params = {}) {
    return createEntity({
        id, type: 'broken-walkway-plank-brace', position,
        state: params.state ?? 'ON',
        tags: ['inspectable', WALKWAY_PLANK_PART_TAG],
        components: {
            renderable: { shape: 'rect', width: 14, height: 29, color: plankBraceColor, castsShadow: true, occludes: false },
            presentation: presentation(params.depth ?? 5, 'walkway-plank-brace-state-changed'),
        },
    });
}

function platformDefinition(id, label, tag, influence) {
    registerEntityDefinition({
        id, label, category: 'entity',
        create: (position, entityId, params = {}) => createEntity({
            id: entityId, type: id, position,
            state: params.state ?? 'ON',
            tags: ['inspectable', tag],
            components: {
                renderable: { shape: 'rect', width: 166, height: 86, color: platformColor, castsShadow: true, occludes: false },
                surface: authoredSurface(params, {
                    definitionId: 'hearth-stone', width: 166, height: 86,
                    reflectivity: 0.13, roughness: 0.86,
                }),
                presentation: presentation(params.depth ?? 1, `${id}-state-changed`),
                ...(influence ? {
                    light: {
                        type: 'point', colorInfluence: influence,
                        intensity: params.intensity ?? 0.08, range: params.range ?? 72, depthReach: Infinity,
                    },
                } : {}),
            },
        }),
        extractParams: (entity) => ({
            ...structuredClone(entity.components.surface),
            depth: entity.components.presentation?.responses?.depthPlacement?.visual?.depth ?? 0,
            ...(entity.components.light ? {
                intensity: entity.components.light.intensity,
                range: entity.components.light.range,
            } : {}),
        }),
    });
}

registerEntityDefinition({
    id: 'broken-walkway-plank-body', label: 'Broken Walkway — Movable Plank', category: 'entity',
    create: createPlankBody,
    extractParams: (entity) => ({
        ...structuredClone(entity.components.surface),
        depth: entity.components.presentation?.responses?.depthPlacement?.visual?.depth ?? 0,
    }),
});

// Removal & Reuse v1 adds only ordinary place geometry. Neither definition
// knows whether the loose plank is nearby, whether the trolley may move, or
// whether service has occurred. Those meanings remain finite Scene/Move
// composition over current World positions.
registerEntityDefinition({
    id: 'broken-walkway-service-ramp-bay', label: 'Broken Walkway — Service Ramp Bay', category: 'entity',
    create: (position, id, params = {}) => createEntity({
        id, type: 'broken-walkway-service-ramp-bay', position,
        state: params.state ?? 'ON', tags: ['inspectable', SERVICE_RAMP_BAY_TAG],
        components: {
            renderable: {
                shape: 'rect', width: 156, height: 62,
                color: { base: 'gray', influence: { coolness: 0.08, lightness: -0.34, saturation: -0.22 }, expression: { opacity: 0.98 } },
                castsShadow: true, occludes: false,
            },
            surface: authoredSurface(params, {
                definitionId: 'hearth-stone', width: 156, height: 62,
                reflectivity: 0.1, roughness: 0.9,
            }),
            presentation: presentation(params.depth ?? 0, 'service-ramp-bay-state-changed'),
        },
    }),
    extractParams: (entity) => ({
        ...structuredClone(entity.components.surface),
        depth: entity.components.presentation?.responses?.depthPlacement?.visual?.depth ?? 0,
    }),
});

registerEntityDefinition({
    id: 'broken-walkway-service-ramp-platform', label: 'Broken Walkway — Raised Service Platform', category: 'entity',
    create: (position, id, params = {}) => createEntity({
        id, type: 'broken-walkway-service-ramp-platform', position,
        state: params.state ?? 'ON', tags: ['inspectable', SERVICE_RAMP_PLATFORM_TAG],
        components: {
            renderable: {
                shape: 'rect', width: 178, height: 70,
                color: { base: 'cyan', influence: { coolness: 0.12, lightness: -0.3, saturation: -0.28 }, expression: { opacity: 0.96 } },
                castsShadow: true, occludes: false,
            },
            surface: authoredSurface(params, {
                definitionId: 'polished-metal', width: 178, height: 70,
                reflectivity: 0.18, roughness: 0.74,
            }),
            light: {
                type: 'point',
                colorInfluence: { coolness: 0.16, lightness: -0.04, saturation: -0.12 },
                intensity: params.intensity ?? 0.1,
                range: params.range ?? 86,
                depthReach: Infinity,
            },
            presentation: presentation(params.depth ?? 2, 'service-ramp-platform-state-changed'),
        },
    }),
    extractParams: (entity) => ({
        ...structuredClone(entity.components.surface),
        depth: entity.components.presentation?.responses?.depthPlacement?.visual?.depth ?? 0,
        intensity: entity.components.light.intensity,
        range: entity.components.light.range,
    }),
});
registerEntityDefinition({
    id: 'broken-walkway-plank-brace', label: 'Broken Walkway — Plank Brace', category: 'entity',
    create: createPlankBrace,
});
platformDefinition('broken-walkway-left-platform', 'Broken Walkway — Near Platform', WALKWAY_LEFT_PLATFORM_TAG);
platformDefinition('broken-walkway-right-platform', 'Broken Walkway — Far Platform', WALKWAY_RIGHT_PLATFORM_TAG);
platformDefinition(
    'broken-walkway-remote-marker',
    'Broken Walkway — Remote Workshop Marker',
    WALKWAY_REMOTE_MARKER_TAG,
    { coolness: 0.14, lightness: -0.06, saturation: -0.1 },
);

registerEntityDefinition({
    id: 'broken-walkway-gap', label: 'Broken Walkway — Unusable Gap', category: 'entity',
    create: (position, id, params = {}) => createEntity({
        id, type: 'broken-walkway-gap', position,
        state: params.state ?? 'ON', tags: ['inspectable'],
        components: {
            renderable: {
                shape: 'rect', width: 86, height: 80,
                color: { base: 'black', influence: { coolness: 0.08, lightness: -0.24 }, expression: { opacity: 0.96 } },
                castsShadow: false, occludes: false,
            },
            presentation: presentation(params.depth ?? -1, 'broken-walkway-gap-state-changed'),
        },
    }),
});
