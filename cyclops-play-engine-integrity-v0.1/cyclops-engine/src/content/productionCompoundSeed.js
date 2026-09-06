// The first production CompoundDefinitions. These are arrangements of the
// exact ordinary entity definitions already used by the checked-in Eye,
// FAIR, and RANDOM maps — never special renderer/runtime objects.

import { registerCompoundDefinition } from './CompoundRegistry.js?v=production-authoring-1';

const assembly = (extra = {}) => ({ instanceId }) => ({ assemblyId: instanceId, ...extra });

registerCompoundDefinition({
    id: 'mechanical-eye-v1',
    label: 'Mechanical Eye',
    children: [
        { key: 'light', definition: 'light', offset: { x: 0, y: -3 }, initialState: 'ON', params: { lightType: 'point', colorInfluence: 'daylight', intensity: 0.42, range: 118, depthReach: null, flicker: false } },
        { key: 'housing', definition: 'mechanical-eye-housing', offset: { x: 0, y: -2 }, params: assembly() },
        { key: 'lens', definition: 'mechanical-eye-lens', offset: { x: 0, y: -1 }, params: assembly({ definitionId: 'mechanical-eye-lens', width: null, height: null, reflectivity: 0.34, roughness: null, reflectionOpacity: null, distortionAmplitude: null, imageReflection: null }) },
        ...['0', '45', '90', '135'].map((angle) => ({ key: `aperture-${angle}`, definition: `mechanical-eye-aperture-${angle}`, offset: { x: 0, y: 0 }, params: assembly() })),
        { key: 'iris', definition: 'mechanical-eye-iris', offset: { x: 0, y: 0 }, params: assembly() },
        { key: 'pupil', definition: 'mechanical-eye-pupil', offset: { x: 0, y: 0 }, params: assembly() },
    ],
});

const fairPoints = [[54,0],[52,15],[47,26],[38,30],[27,26],[14,15],[0,0],[-14,-15],[-27,-26],[-38,-30],[-47,-26],[-52,-15],[-54,0],[-52,15],[-47,26],[-38,30],[-27,26],[-14,15],[0,0],[14,-15],[27,-26],[38,-30],[47,-26],[52,-15]];
registerCompoundDefinition({
    id: 'fair-infinity-v1',
    label: 'FAIR Infinity',
    children: [
        { key: 'light', definition: 'light', offset: { x: 0, y: 0 }, initialState: 'ON', params: { lightType: 'point', colorInfluence: 'daylight', intensity: 0.34, range: 105, depthReach: null, flicker: false } },
        { key: 'core', definition: 'fair-infinity-core', offset: { x: 0, y: -1 }, params: assembly({ definitionId: 'fair-infinity-core', width: null, height: null, reflectivity: 0.3, roughness: null, reflectionOpacity: null, distortionAmplitude: null, imageReflection: null }) },
        ...fairPoints.map(([x, y], index) => ({ key: `segment-${index + 1}`, definition: 'fair-infinity-segment', offset: { x, y }, params: assembly({ index, phase: index % 4, accent: index % 3 === 0 }) })),
    ],
});

const randomPoints = [[0,-5],[4,-6],[8,-5],[11,0],[12,6],[8,13],[0,17],[-9,17],[-18,11],[-23,1],[-23,-12],[-15,-23],[-1,-30],[15,-28],[28,-18],[36,-2],[34,17],[22,33],[3,42],[-19,39],[-38,26],[-48,4],[-45,-22],[-30,-43],[-5,-54],[24,-51],[48,-34],[60,-6]];
registerCompoundDefinition({
    id: 'random-spiral-v1',
    label: 'RANDOM Spiral',
    children: [
        { key: 'light', definition: 'light', offset: { x: 0, y: -5 }, initialState: 'ON', params: { lightType: 'point', colorInfluence: 'night', intensity: 0.38, range: 112, depthReach: null, flicker: false } },
        { key: 'core', definition: 'random-spiral-core', offset: { x: 0, y: -6 }, params: assembly({ definitionId: 'random-spiral-core', width: null, height: null, reflectivity: 0.28, roughness: null, reflectionOpacity: null, distortionAmplitude: null, imageReflection: null }) },
        ...randomPoints.map(([x, y], index) => ({ key: `segment-${index + 1}`, definition: 'random-spiral-segment', offset: { x, y }, params: assembly({ index, phase: index % 4, accent: index % 4 === 0, size: 4.5 + index * 0.08 }) })),
    ],
});
