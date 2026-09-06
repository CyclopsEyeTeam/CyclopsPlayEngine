// DrawPlayer Mark I — creation content, not a character subsystem.
//
// The part catalog below gives Cyclops Map a disciplined mechanical body
// vocabulary made only from existing ordinary circle/rectangle renderables,
// structured Infinite Colour, one Surface, and one Point Light. The exported
// Motion/Scene/Manaic definitions are plain portable authoring data. MapData
// owns the finished Mark I composition; this module owns only the reusable
// content definitions needed to rebuild its ordinary child Entities.

import { createEntity } from '../world/Entity.js';
import { registerEntityDefinition } from './ContentRegistry.js';
import { registerSurfaceDefinition } from '../surface/SurfaceRegistry.js?v=reflection-v0-6';

export const DRAWPLAYER_MARK_I_ASSET_ID = 'drawplayer-mark-i';

const darkMetal = {
    base: 'gray',
    influence: { coolness: 0.055, lightness: -0.29, saturation: -0.1 },
    expression: { opacity: 0.99 },
};
const machinedMetal = {
    base: 'gray',
    influence: { coolness: 0.035, lightness: -0.04, saturation: -0.12 },
    expression: { opacity: 0.98 },
};
const cyanAccent = {
    base: 'cyan',
    influence: { coolness: 0.07, lightness: -0.18, saturation: -0.08 },
    expression: { opacity: 0.96 },
};
const violetAccent = {
    base: 'violet',
    influence: { coolness: 0.035, lightness: -0.14, saturation: -0.12 },
    expression: { opacity: 0.9 },
};

registerSurfaceDefinition({
    id: 'drawplayer-mark-i-core-surface',
    label: 'DrawPlayer Mark I — Core Surface',
    reflectivity: 0.31,
    roughness: 0.52,
    lightResponse: 0.76,
    environmentResponse: 0.28,
    reflectionTint: { coolness: 0.06, lightness: -0.04, saturation: -0.03 },
    reflectionOpacity: 0.1,
    imageReflection: false,
    distortion: { amplitude: 0, speed: 0 },
    reflectDepthMin: -Infinity,
    reflectDepthMax: Infinity,
    reflectGroups: ['world'],
    reflectRange: 150,
    maxReflectedSources: 0,
    maxReflectedParticles: 0,
    bounds: { width: 52, height: 70 },
});

function identity(role, params) {
    return {
        assetId: DRAWPLAYER_MARK_I_ASSET_ID,
        assemblyId: params.assemblyId ?? 'drawplayer-mark-i-1',
        role,
    };
}

function createPartDefinition({ id, label, role, groups = [], renderable, baseRotation = 0, surface = false }) {
    registerEntityDefinition({
        id,
        label,
        category: 'entity',
        create: (position, entityId, params = {}) => createEntity({
            id: entityId,
            type: id,
            position,
            state: params.state ?? 'NEUTRAL',
            tags: [
                'inspectable',
                'drawplayer-mark-i-part',
                `drawplayer-mark-i-${role}`,
                ...groups.map((group) => `drawplayer-mark-i-${group}`),
            ],
            components: {
                renderable: { ...renderable, castsShadow: false, occludes: false },
                ...(baseRotation ? { presentation: { base: { rotation: baseRotation } } } : {}),
                ...(surface ? {
                    surface: {
                        definitionId: 'drawplayer-mark-i-core-surface',
                        width: params.width ?? null,
                        height: params.height ?? null,
                        reflectivity: params.reflectivity ?? null,
                        roughness: params.roughness ?? null,
                        reflectionOpacity: params.reflectionOpacity ?? null,
                        distortionAmplitude: params.distortionAmplitude ?? null,
                        imageReflection: params.imageReflection ?? null,
                    },
                } : {}),
                drawplayer: identity(role, params),
            },
        }),
        extractParams: (entity) => ({
            assemblyId: entity.components.drawplayer?.assemblyId ?? 'drawplayer-mark-i-1',
            ...(surface ? { ...entity.components.surface } : {}),
        }),
    });
}

createPartDefinition({
    id: 'drawplayer-mark-i-core', label: 'DrawPlayer Mark I — Torso/Core', role: 'core',
    groups: ['core-line', 'upper-body', 'attention-body'],
    renderable: { shape: 'rect', width: 52, height: 70, color: darkMetal }, surface: true,
});
createPartDefinition({
    id: 'drawplayer-mark-i-chest', label: 'DrawPlayer Mark I — Chest Plate', role: 'chest',
    groups: ['core-line', 'upper-body', 'attention-body'],
    renderable: { shape: 'rect', width: 38, height: 42, color: cyanAccent },
});
createPartDefinition({
    id: 'drawplayer-mark-i-pelvis', label: 'DrawPlayer Mark I — Pelvis', role: 'pelvis',
    groups: ['core-line', 'upper-body', 'attention-body'],
    renderable: { shape: 'rect', width: 45, height: 18, color: machinedMetal },
});
createPartDefinition({
    id: 'drawplayer-mark-i-head', label: 'DrawPlayer Mark I — Head', role: 'head',
    groups: ['core-line', 'head-group'],
    renderable: { shape: 'circle', radius: 21, color: machinedMetal },
});
createPartDefinition({
    id: 'drawplayer-mark-i-face', label: 'DrawPlayer Mark I — Face Lens', role: 'face',
    groups: ['core-line', 'head-group'],
    renderable: { shape: 'circle', radius: 9, color: cyanAccent },
});

for (const side of ['left', 'right']) {
    const mirrored = side === 'left' ? -1 : 1;
    createPartDefinition({
        id: `drawplayer-mark-i-${side}-upper-arm`, label: `DrawPlayer Mark I — ${side === 'left' ? 'Left' : 'Right'} Upper Arm`, role: `${side}-upper-arm`,
        groups: [`${side}-arm`, 'arms', 'upper-body', 'attention-body'],
        renderable: { shape: 'rect', width: 15, height: 43, color: machinedMetal }, baseRotation: -mirrored * 0.09,
    });
    createPartDefinition({
        id: `drawplayer-mark-i-${side}-lower-arm`, label: `DrawPlayer Mark I — ${side === 'left' ? 'Left' : 'Right'} Lower Arm`, role: `${side}-lower-arm`,
        groups: [`${side}-arm`, 'arms', 'upper-body', 'attention-body'],
        renderable: { shape: 'rect', width: 12, height: 40, color: darkMetal }, baseRotation: mirrored * 0.06,
    });
    createPartDefinition({
        id: `drawplayer-mark-i-${side}-hand`, label: `DrawPlayer Mark I — ${side === 'left' ? 'Left' : 'Right'} Hand`, role: `${side}-hand`,
        groups: [`${side}-arm`, 'arms', 'upper-body', 'attention-body'],
        renderable: { shape: 'circle', radius: 8, color: violetAccent },
    });
    createPartDefinition({
        id: `drawplayer-mark-i-${side}-upper-leg`, label: `DrawPlayer Mark I — ${side === 'left' ? 'Left' : 'Right'} Upper Leg`, role: `${side}-upper-leg`,
        groups: [`${side}-leg`, 'legs', `${side}-upper-leg-group`, 'attention-body'],
        renderable: { shape: 'rect', width: 18, height: 47, color: machinedMetal }, baseRotation: mirrored * 0.035,
    });
    createPartDefinition({
        id: `drawplayer-mark-i-${side}-lower-leg`, label: `DrawPlayer Mark I — ${side === 'left' ? 'Left' : 'Right'} Lower Leg`, role: `${side}-lower-leg`,
        groups: [`${side}-leg`, 'legs', `${side}-lower-leg-group`, 'attention-body'],
        renderable: { shape: 'rect', width: 15, height: 45, color: darkMetal }, baseRotation: -mirrored * 0.025,
    });
    createPartDefinition({
        id: `drawplayer-mark-i-${side}-foot`, label: `DrawPlayer Mark I — ${side === 'left' ? 'Left' : 'Right'} Foot`, role: `${side}-foot`,
        groups: [`${side}-leg`, 'legs', 'feet', 'attention-body'],
        renderable: { shape: 'rect', width: 31, height: 12, color: violetAccent },
    });
}

registerEntityDefinition({
    id: 'drawplayer-mark-i-heart-light',
    label: 'DrawPlayer Mark I — Heart Light',
    category: 'entity',
    create: (position, id, params = {}) => createEntity({
        id,
        type: 'drawplayer-mark-i-heart-light',
        position,
        state: params.state ?? 'ON',
        tags: ['inspectable', 'drawplayer-mark-i-part', 'drawplayer-mark-i-heart-light', 'drawplayer-mark-i-core-line', 'drawplayer-mark-i-upper-body', 'drawplayer-mark-i-attention-body'],
        components: {
            renderable: { shape: 'circle', radius: 5, color: cyanAccent, castsShadow: false, occludes: false },
            light: {
                type: 'point',
                colorInfluence: params.colorInfluence ?? 'daylight',
                intensity: Number.isFinite(params.intensity) ? params.intensity : 0.48,
                range: Number.isFinite(params.range) ? params.range : 128,
                depthReach: params.depthReach ?? Infinity,
            },
            manaicLightResponse: {
                id: params.manaicLightResponse?.id ?? `${id}:impact-light-v0`,
                enabled: params.manaicLightResponse?.enabled === true,
                kinds: params.manaicLightResponse?.kinds?.slice?.() ?? ['impact'],
                intensityScale: params.manaicLightResponse?.intensityScale ?? 0.34,
                durationMs: params.manaicLightResponse?.durationMs ?? 150,
                colorInfluence: params.manaicLightResponse?.colorInfluence ?? 'daylight',
            },
            drawplayer: identity('heart-light', params),
        },
    }),
    extractParams: (entity) => ({
        assemblyId: entity.components.drawplayer?.assemblyId ?? 'drawplayer-mark-i-1',
        colorInfluence: entity.components.light.colorInfluence,
        intensity: entity.components.light.intensity,
        range: entity.components.light.range,
        depthReach: entity.components.light.depthReach,
        manaicLightResponse: structuredClone(entity.components.manaicLightResponse),
    }),
});

const track = (property, points) => ({
    property,
    keyframes: points.map(([t, value, ease]) => ({ t, value, ...(ease ? { ease } : {}) })),
});
const clip = (id, tracks, duration = 1050) => ({ id, label: id, duration, loop: false, tracks });
const action = (rest, entry, peak, exit = rest) => [[0, rest, 'easeInOut'], [220, entry, 'easeInOut'], [610, peak, 'easeInOut'], [1050, exit, 'easeInOut']];

export const DRAWPLAYER_MARK_I_MOTION_CLIPS = [
    clip('drawplayer-mark-i-neutral', [
        track('scale', [[0, 1], [420, 1.018, 'easeInOut'], [840, 1]]),
        track('brightness', [[0, 0.98], [420, 1.055, 'easeInOut'], [840, 1]]),
    ], 840),
    clip('drawplayer-mark-i-attention-body', [
        track('brightness', action(1, 1.04, 1.14)),
        track('scale', action(1, 1.012, 1.035)),
    ]),
    clip('drawplayer-mark-i-attention-head', [
        track('offsetY', action(0, -2, -5)),
        track('brightness', action(1, 1.06, 1.2)),
    ]),
    clip('drawplayer-mark-i-step-left-core', [
        track('offsetX', action(0, -5, -12)),
        track('rotation', action(0, -0.025, -0.065)),
    ]),
    clip('drawplayer-mark-i-step-left-left-leg', [
        track('offsetX', action(0, -8, -18)),
        track('rotation', action(0, -0.18, -0.38)),
    ]),
    clip('drawplayer-mark-i-step-left-right-leg', [
        track('offsetX', action(0, 3, 7)),
        track('rotation', action(0, 0.07, 0.14)),
    ]),
    clip('drawplayer-mark-i-step-left-arms', [
        track('rotation', action(0, 0.07, 0.15)),
        track('offsetX', action(0, -3, -7)),
    ]),
    clip('drawplayer-mark-i-step-right-core', [
        track('offsetX', action(0, 5, 12)),
        track('rotation', action(0, 0.025, 0.065)),
    ]),
    clip('drawplayer-mark-i-step-right-left-leg', [
        track('offsetX', action(0, -3, -7)),
        track('rotation', action(0, -0.07, -0.14)),
    ]),
    clip('drawplayer-mark-i-step-right-right-leg', [
        track('offsetX', action(0, 8, 18)),
        track('rotation', action(0, 0.18, 0.38)),
    ]),
    clip('drawplayer-mark-i-step-right-arms', [
        track('rotation', action(0, -0.07, -0.15)),
        track('offsetX', action(0, 3, 7)),
    ]),
    clip('drawplayer-mark-i-reach-core', [
        track('offsetX', action(0, 2, 5)),
        track('rotation', action(0, -0.02, -0.055)),
    ]),
    clip('drawplayer-mark-i-reach-left-arm', [
        track('rotation', action(0, 0.02, 0.08)),
        track('offsetX', action(0, -1, -3)),
    ]),
    clip('drawplayer-mark-i-reach-right-upper', [
        track('offsetX', action(0, 7, 13)),
        track('offsetY', action(0, -7, -18)),
        track('rotation', action(0, -0.55, -1.22)),
    ]),
    clip('drawplayer-mark-i-reach-right-lower', [
        track('offsetX', action(0, 21, 43)),
        track('offsetY', action(0, -23, -50)),
        track('rotation', action(0, -0.62, -1.38)),
    ]),
    clip('drawplayer-mark-i-reach-right-hand', [
        track('offsetX', action(0, 35, 67)),
        track('offsetY', action(0, -38, -72)),
        track('scale', action(1, 1.04, 1.13)),
    ]),
    clip('drawplayer-mark-i-crouch-upper', [
        track('offsetY', action(0, 8, 19)),
        track('scale', action(1, 0.995, 0.975)),
    ]),
    clip('drawplayer-mark-i-crouch-left-upper', [
        track('offsetX', action(0, -4, -9)),
        track('offsetY', action(0, 4, 10)),
        track('rotation', action(0, 0.18, 0.42)),
    ]),
    clip('drawplayer-mark-i-crouch-left-lower', [
        track('offsetX', action(0, -6, -14)),
        track('offsetY', action(0, 8, 18)),
        track('rotation', action(0, -0.13, -0.31)),
    ]),
    clip('drawplayer-mark-i-crouch-right-upper', [
        track('offsetX', action(0, 4, 9)),
        track('offsetY', action(0, 4, 10)),
        track('rotation', action(0, -0.18, -0.42)),
    ]),
    clip('drawplayer-mark-i-crouch-right-lower', [
        track('offsetX', action(0, 6, 14)),
        track('offsetY', action(0, 8, 18)),
        track('rotation', action(0, 0.13, 0.31)),
    ]),
    clip('drawplayer-mark-i-crouch-feet', [
        track('offsetY', action(0, 9, 19)),
        track('scale', action(1, 1.01, 1.06)),
    ]),
];

const motion = (targetTag, motionClip) => ({ system: 'motion', targetTag, motionClip, slot: 'transient' });

export const DRAWPLAYER_MARK_I_SCENE = {
    id: 'drawplayer-mark-i-performance',
    label: 'DrawPlayer Mark I — Performance Set',
    map: 'drawplayer-mark-i',
    environment: { id: 'drawplayer-mark-i-stage' },
    bindings: [
        { event: 'drawplayer.neutral', responses: [motion('drawplayer-mark-i-part', 'drawplayer-mark-i-neutral')] },
        { event: 'drawplayer.attention', responses: [
            motion('drawplayer-mark-i-attention-body', 'drawplayer-mark-i-attention-body'),
            motion('drawplayer-mark-i-head-group', 'drawplayer-mark-i-attention-head'),
        ] },
        { event: 'drawplayer.step-left', responses: [
            motion('drawplayer-mark-i-core-line', 'drawplayer-mark-i-step-left-core'),
            motion('drawplayer-mark-i-left-leg', 'drawplayer-mark-i-step-left-left-leg'),
            motion('drawplayer-mark-i-right-leg', 'drawplayer-mark-i-step-left-right-leg'),
            motion('drawplayer-mark-i-arms', 'drawplayer-mark-i-step-left-arms'),
        ] },
        { event: 'drawplayer.step-right', responses: [
            motion('drawplayer-mark-i-core-line', 'drawplayer-mark-i-step-right-core'),
            motion('drawplayer-mark-i-left-leg', 'drawplayer-mark-i-step-right-left-leg'),
            motion('drawplayer-mark-i-right-leg', 'drawplayer-mark-i-step-right-right-leg'),
            motion('drawplayer-mark-i-arms', 'drawplayer-mark-i-step-right-arms'),
        ] },
        { event: 'drawplayer.reach', responses: [
            motion('drawplayer-mark-i-core-line', 'drawplayer-mark-i-reach-core'),
            motion('drawplayer-mark-i-left-arm', 'drawplayer-mark-i-reach-left-arm'),
            motion('drawplayer-mark-i-right-upper-arm', 'drawplayer-mark-i-reach-right-upper'),
            motion('drawplayer-mark-i-right-lower-arm', 'drawplayer-mark-i-reach-right-lower'),
            motion('drawplayer-mark-i-right-hand', 'drawplayer-mark-i-reach-right-hand'),
        ] },
        { event: 'drawplayer.crouch', responses: [
            motion('drawplayer-mark-i-upper-body', 'drawplayer-mark-i-crouch-upper'),
            motion('drawplayer-mark-i-left-upper-leg-group', 'drawplayer-mark-i-crouch-left-upper'),
            motion('drawplayer-mark-i-left-lower-leg-group', 'drawplayer-mark-i-crouch-left-lower'),
            motion('drawplayer-mark-i-right-upper-leg-group', 'drawplayer-mark-i-crouch-right-upper'),
            motion('drawplayer-mark-i-right-lower-leg-group', 'drawplayer-mark-i-crouch-right-lower'),
            motion('drawplayer-mark-i-feet', 'drawplayer-mark-i-crouch-feet'),
        ] },
        { event: 'drawplayer.footfall-left', responses: [
            { system: 'manaic', effect: 'drawplayer-footfall-v1', positionEntity: 'drawplayer-mark-i-left-foot-1', params: { magnitude: 0.42 } },
        ] },
        { event: 'drawplayer.footfall-right', responses: [
            { system: 'manaic', effect: 'drawplayer-footfall-v1', positionEntity: 'drawplayer-mark-i-right-foot-1', params: { magnitude: 0.42 } },
        ] },
    ],
};

export const DRAWPLAYER_MARK_I_MANAIC = {
    bindings: [],
    impulseProfiles: [{
        id: 'drawplayer-footfall-v1', kind: 'impact', magnitudeScale: 1, radius: 480,
        deliveryMode: 'propagating', propagationSpeed: 560,
    }],
    particleResponses: [{
        id: 'drawplayer-footfall-particles-v1', kind: 'impact', definitionId: 'spell-discharge', speedScale: 0.22, enabled: true,
    }],
};

export const DRAWPLAYER_MARK_I_LAYOUT = [
    ['drawplayer-mark-i-core', 0, -54],
    ['drawplayer-mark-i-chest', 0, -53],
    ['drawplayer-mark-i-pelvis', 0, -8],
    ['drawplayer-mark-i-head', 0, -116],
    ['drawplayer-mark-i-face', 0, -115],
    ['drawplayer-mark-i-left-upper-arm', -38, -66],
    ['drawplayer-mark-i-left-lower-arm', -42, -26],
    ['drawplayer-mark-i-left-hand', -44, 1],
    ['drawplayer-mark-i-right-upper-arm', 38, -66],
    ['drawplayer-mark-i-right-lower-arm', 42, -26],
    ['drawplayer-mark-i-right-hand', 44, 1],
    ['drawplayer-mark-i-left-upper-leg', -15, 27],
    ['drawplayer-mark-i-left-lower-leg', -18, 72],
    ['drawplayer-mark-i-left-foot', -24, 103],
    ['drawplayer-mark-i-right-upper-leg', 15, 27],
    ['drawplayer-mark-i-right-lower-leg', 18, 72],
    ['drawplayer-mark-i-right-foot', 24, 103],
    ['drawplayer-mark-i-heart-light', 0, -50],
];
