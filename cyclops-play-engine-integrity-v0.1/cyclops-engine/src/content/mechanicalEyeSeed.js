// mechanicalEyeSeed.js — the first Cyclops-native production asset.
//
// This is authored CONTENT composed entirely from existing engine tracks:
// ordinary circle/rect renderables, one Surface receiver, an ordinary Point
// Light placed by Map, MotionClip definitions, and a SceneDefinition that
// conducts the six small performances. There is no EyeSystem, bespoke
// renderer, custom animation clock, reflection path, or Zilo behaviour.
// CompoundRegistry now owns its reusable arrangement; every child still
// carries stable `mechanicalEye.assetId/role/assemblyId` identity through the
// normal ContentRegistry/MapSerializer round trip.

import { createEntity } from '../world/Entity.js';
import { registerEntityDefinition } from './ContentRegistry.js';
import { registerMotionClip } from '../motion/MotionClipRegistry.js?v=production-authoring-1';
import { registerSurfaceDefinition } from '../surface/SurfaceRegistry.js?v=reflection-v0-6';
import { registerSceneDefinition } from '../scene/SceneRegistry.js';

export const MECHANICAL_EYE_ASSET_ID = 'mechanical-eye-v1';

const motion = (id, duration, loop, tracks) => ({ id, duration, loop, tracks });
const track = (property, values) => ({
    property,
    keyframes: values.map(([t, value, ease]) => ({ t, value, ...(ease ? { ease } : {}) })),
});

export const mechanicalEyeMotions = {
    neutral: motion('mechanical-eye-neutral', 1800, true, [
        track('rotation', [[0, -0.018, 'easeInOut'], [900, 0.018, 'easeInOut'], [1800, -0.018]]),
        track('brightness', [[0, 0.96, 'easeInOut'], [900, 1.04, 'easeInOut'], [1800, 0.96]]),
    ]),
    open: motion('mechanical-eye-open', 520, false, [
        track('scale', [[0, 0.42, 'easeInOut'], [360, 1.06, 'easeInOut'], [520, 1]]),
        track('rotation', [[0, -0.16, 'easeInOut'], [520, 0]]),
        track('opacity', [[0, 0.28, 'easeInOut'], [300, 1]]),
        track('colorInfluence.lightness', [[0, -0.12, 'easeInOut'], [520, 0.04]]),
    ]),
    close: motion('mechanical-eye-close', 520, false, [
        track('scale', [[0, 1, 'easeInOut'], [420, 0.24, 'easeInOut'], [520, 0.18]]),
        track('rotation', [[0, 0], [520, 0.16, 'easeInOut']]),
        track('opacity', [[0, 1, 'easeInOut'], [520, 0.22]]),
        track('colorInfluence.lightness', [[0, 0], [520, -0.16, 'easeInOut']]),
    ]),
    focusLeft: motion('mechanical-eye-focus-left', 620, false, [
        track('offsetX', [[0, 0, 'easeInOut'], [260, -10, 'easeInOut'], [470, -8, 'easeInOut'], [620, 0]]),
        track('scale', [[0, 1], [260, 0.94, 'easeInOut'], [620, 1]]),
    ]),
    focusRight: motion('mechanical-eye-focus-right', 620, false, [
        track('offsetX', [[0, 0, 'easeInOut'], [260, 10, 'easeInOut'], [470, 8, 'easeInOut'], [620, 0]]),
        track('scale', [[0, 1], [260, 0.94, 'easeInOut'], [620, 1]]),
    ]),
    focusCentre: motion('mechanical-eye-focus-centre', 420, false, [
        track('offsetX', [[0, 7, 'easeInOut'], [260, 0, 'easeInOut'], [420, 0]]),
        track('brightness', [[0, 0.94, 'easeInOut'], [260, 1.08, 'easeInOut'], [420, 1]]),
    ]),
};

for (const clip of Object.values(mechanicalEyeMotions)) registerMotionClip(clip);

registerSurfaceDefinition({
    id: 'mechanical-eye-lens',
    label: 'Mechanical Eye Lens',
    reflectivity: 0.28,
    roughness: 0.34,
    lightResponse: 0.82,
    environmentResponse: 0.35,
    reflectionTint: { coolness: 0.09, lightness: -0.03, saturation: -0.02 },
    reflectionOpacity: 0.12,
    imageReflection: false,
    distortion: { amplitude: 0, speed: 0 },
    reflectDepthMin: -Infinity,
    reflectDepthMax: Infinity,
    reflectGroups: ['world'],
    reflectRange: 120,
    maxReflectedSources: 0,
    maxReflectedParticles: 0,
    bounds: { width: 86, height: 86 },
});

function identity(role, params) {
    return {
        assetId: MECHANICAL_EYE_ASSET_ID,
        assemblyId: params.assemblyId ?? 'mechanical-eye-1',
        role,
    };
}

function createVisualPart(type, role, position, id, params, renderable, tags = []) {
    return createEntity({
        id,
        type,
        position,
        state: params.state ?? 'NEUTRAL',
        tags: ['inspectable', 'mechanical-eye-part', ...tags],
        components: {
            renderable,
            mechanicalEye: identity(role, params),
        },
    });
}

const housingColor = {
    base: 'gray',
    influence: { coolness: 0.03, lightness: -0.25, saturation: -0.08 },
    expression: { opacity: 1 },
};
const metalColor = {
    base: 'gray',
    influence: { coolness: 0.04, lightness: 0.02, saturation: -0.1 },
    expression: { opacity: 0.96 },
};
const irisColor = {
    base: 'cyan',
    influence: { coolness: 0.08, lightness: -0.16, saturation: -0.12 },
    expression: { opacity: 0.94 },
};
const lensColor = {
    base: 'cyan',
    influence: { coolness: 0.06, lightness: -0.2, saturation: -0.12 },
    expression: { opacity: 0.54 },
};
const pupilColor = {
    base: 'black',
    influence: { coolness: 0.02, lightness: -0.02 },
    expression: { opacity: 1 },
};

function createHousing(position, id, params = {}) {
    return createVisualPart('mechanical-eye-housing', 'housing', position, id, params, {
        shape: 'circle', radius: 52, color: housingColor, castsShadow: true, occludes: false,
    });
}

function createLens(position, id, params = {}) {
    return createEntity({
        id,
        type: 'mechanical-eye-lens',
        position,
        state: params.state ?? 'NEUTRAL',
        tags: ['inspectable', 'mechanical-eye-part', 'mechanical-eye-lens'],
        components: {
            renderable: { shape: 'circle', radius: 43, color: lensColor, castsShadow: false, occludes: false },
            surface: {
                definitionId: 'mechanical-eye-lens',
                width: params.width ?? null,
                height: params.height ?? null,
                reflectivity: params.reflectivity ?? null,
                roughness: params.roughness ?? null,
                reflectionOpacity: params.reflectionOpacity ?? null,
                distortionAmplitude: params.distortionAmplitude ?? null,
                imageReflection: params.imageReflection ?? null,
            },
            mechanicalEye: identity('lens', params),
        },
    });
}

function createAperture(type, role, rotation) {
    return (position, id, params = {}) => {
        const entity = createVisualPart(type, role, position, id, params, {
            shape: 'rect', width: 62, height: 8, color: metalColor, castsShadow: false,
            ambientMotion: 'mechanical-eye-neutral',
        }, ['mechanical-eye-aperture']);
        entity.components.presentation = { base: { rotation } };
        return entity;
    };
}

function createIris(position, id, params = {}) {
    return createVisualPart('mechanical-eye-iris', 'iris', position, id, params, {
        shape: 'circle', radius: 24, color: irisColor, castsShadow: false,
        ambientMotion: 'mechanical-eye-neutral',
    }, ['mechanical-eye-aperture']);
}

function createPupil(position, id, params = {}) {
    return createVisualPart('mechanical-eye-pupil', 'pupil', position, id, params, {
        shape: 'circle', radius: 9, color: pupilColor, castsShadow: false,
    }, ['mechanical-eye-focus', 'mechanical-eye-pupil']);
}

function registerPart(id, label, create, extractSurface = false) {
    registerEntityDefinition({
        id,
        label,
        category: 'entity',
        create,
        extractParams: (entity) => ({
            assemblyId: entity.components.mechanicalEye?.assemblyId ?? 'mechanical-eye-1',
            // The lens deliberately reuses the complete existing Surface
            // authoring seam. Preserve every supported instance override
            // exactly as the generic Surface presets do; the Eye owns no
            // second, narrower serialization contract.
            ...(extractSurface ? { ...entity.components.surface } : {}),
        }),
    });
}

registerPart('mechanical-eye-housing', 'Mechanical Eye — Housing', createHousing);
registerPart('mechanical-eye-lens', 'Mechanical Eye — Lens', createLens, true);
registerPart('mechanical-eye-aperture-0', 'Mechanical Eye — Aperture 0°', createAperture('mechanical-eye-aperture-0', 'aperture-0', 0));
registerPart('mechanical-eye-aperture-45', 'Mechanical Eye — Aperture 45°', createAperture('mechanical-eye-aperture-45', 'aperture-45', Math.PI / 4));
registerPart('mechanical-eye-aperture-90', 'Mechanical Eye — Aperture 90°', createAperture('mechanical-eye-aperture-90', 'aperture-90', Math.PI / 2));
registerPart('mechanical-eye-aperture-135', 'Mechanical Eye — Aperture 135°', createAperture('mechanical-eye-aperture-135', 'aperture-135', Math.PI * 3 / 4));
registerPart('mechanical-eye-iris', 'Mechanical Eye — Iris', createIris);
registerPart('mechanical-eye-pupil', 'Mechanical Eye — Pupil', createPupil);

registerSceneDefinition({
    id: 'mechanical-eye-performance',
    label: 'Mechanical Eye — Performance Set',
    map: 'mechanical-eye-v1',
    environment: { id: 'mechanical-eye-stage' },
    bindings: [
        { event: 'eye.neutral', responses: [
            { system: 'motion', targetTag: 'mechanical-eye-aperture', motionClip: 'mechanical-eye-neutral', slot: 'transient' },
            { system: 'motion', targetTag: 'mechanical-eye-focus', motionClip: 'mechanical-eye-focus-centre', slot: 'transient' },
        ] },
        { event: 'eye.open', responses: [
            { system: 'motion', targetTag: 'mechanical-eye-aperture', motionClip: 'mechanical-eye-open', slot: 'transient' },
            { system: 'motion', targetTag: 'mechanical-eye-focus', motionClip: 'mechanical-eye-open', slot: 'transient' },
        ] },
        { event: 'eye.close', responses: [
            { system: 'motion', targetTag: 'mechanical-eye-aperture', motionClip: 'mechanical-eye-close', slot: 'transient' },
            { system: 'motion', targetTag: 'mechanical-eye-focus', motionClip: 'mechanical-eye-close', slot: 'transient' },
        ] },
        { event: 'eye.focus-left', responses: [
            { system: 'motion', targetTag: 'mechanical-eye-focus', motionClip: 'mechanical-eye-focus-left', slot: 'transient' },
        ] },
        { event: 'eye.focus-right', responses: [
            { system: 'motion', targetTag: 'mechanical-eye-focus', motionClip: 'mechanical-eye-focus-right', slot: 'transient' },
        ] },
        { event: 'eye.focus-centre', responses: [
            { system: 'motion', targetTag: 'mechanical-eye-focus', motionClip: 'mechanical-eye-focus-centre', slot: 'transient' },
        ] },
    ],
});
