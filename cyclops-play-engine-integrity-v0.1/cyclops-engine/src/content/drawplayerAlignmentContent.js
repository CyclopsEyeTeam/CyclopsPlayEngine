// DrawPlayer Mark III two-hand alignment — ordinary workshop content.
//
// These definitions give one reusable beam Compound and one receiving fixture
// a restrained mechanical appearance. They do not know about DrawPlayer,
// hands, carrying, alignment or seating. The fixture opts into an ordinary
// Manaic kind; Scene remains the only owner of the explicit seat cause.

import { createEntity } from '../world/Entity.js';
import { registerEntityDefinition } from './ContentRegistry.js';

export const ALIGNMENT_BEAM_PART_TAG = 'workshop-alignment-beam-part';
export const ALIGNMENT_FIXTURE_PART_TAG = 'workshop-alignment-fixture-part';
export const ALIGNMENT_SEAT_KIND = 'workshop-alignment-seat';

const beamMetal = Object.freeze({
    base: 'gray',
    influence: { coolness: 0.08, lightness: -0.08, saturation: -0.12 },
    expression: { opacity: 0.99 },
});
const beamAccent = Object.freeze({
    base: 'cyan',
    influence: { coolness: 0.1, lightness: -0.14, saturation: -0.1 },
    expression: { opacity: 0.94 },
});
const fixtureMetal = Object.freeze({
    base: 'gray',
    influence: { coolness: 0.04, lightness: -0.25, saturation: -0.14 },
    expression: { opacity: 0.99 },
});

function presentation(depth, meaning) {
    return {
        responses: {
            depthPlacement: { visual: { depth } },
            stateChanged: {
                visual: { scale: 1.04, brightness: 1.1, durationMs: 180 },
                semantic: { meaning },
            },
        },
    };
}

function surface(params, { width, height, responseId, responseEnabled = false }) {
    return {
        definitionId: params.definitionId ?? 'polished-metal',
        width: params.width ?? width,
        height: params.height ?? height,
        reflectivity: params.reflectivity ?? 0.22,
        roughness: params.roughness ?? 0.66,
        reflectionOpacity: params.reflectionOpacity ?? null,
        distortionAmplitude: params.distortionAmplitude ?? null,
        imageReflection: params.imageReflection ?? false,
        planarReflection: params.planarReflection ?? false,
        manaicSurfaceResponse: {
            id: params.manaicSurfaceResponse?.id ?? responseId,
            enabled: params.manaicSurfaceResponse?.enabled ?? responseEnabled,
            kinds: params.manaicSurfaceResponse?.kinds?.slice?.() ?? [ALIGNMENT_SEAT_KIND],
            property: params.manaicSurfaceResponse?.property ?? 'reflectivity',
            peakContribution: params.manaicSurfaceResponse?.peakContribution ?? 0.1,
            durationMs: params.manaicSurfaceResponse?.durationMs ?? 460,
        },
    };
}

function createBeamBody(position, id, params = {}) {
    const authoredSurface = surface(params, { width: 104, height: 18, responseId: `${id}:seat-surface` });
    const manaicSurfaceResponse = authoredSurface.manaicSurfaceResponse;
    delete authoredSurface.manaicSurfaceResponse;
    return createEntity({
        id, type: 'workshop-alignment-beam-body', position,
        state: params.state ?? 'ON',
        tags: ['inspectable', ALIGNMENT_BEAM_PART_TAG],
        components: {
            renderable: { shape: 'rect', width: 104, height: 18, color: beamMetal, castsShadow: true, occludes: false },
            surface: authoredSurface,
            manaicSurfaceResponse,
            presentation: presentation(params.depth ?? 4, 'alignment-beam-state-changed'),
        },
    });
}

function createBeamCollar(position, id, params = {}) {
    return createEntity({
        id, type: 'workshop-alignment-beam-collar', position,
        state: params.state ?? 'ON',
        tags: ['inspectable', ALIGNMENT_BEAM_PART_TAG],
        components: {
            renderable: { shape: 'rect', width: 12, height: 27, color: beamAccent, castsShadow: true, occludes: false },
            presentation: presentation(params.depth ?? 5, 'alignment-beam-collar-state-changed'),
        },
    });
}

function createFixtureBase(position, id, params = {}) {
    const authoredSurface = surface(params, {
        width: 142, height: 16, responseId: `${id}:seat-surface`, responseEnabled: true,
    });
    const manaicSurfaceResponse = authoredSurface.manaicSurfaceResponse;
    delete authoredSurface.manaicSurfaceResponse;
    return createEntity({
        id, type: 'workshop-alignment-fixture-base', position,
        state: params.state ?? 'READY',
        tags: ['inspectable', ALIGNMENT_FIXTURE_PART_TAG],
        components: {
            renderable: { shape: 'rect', width: 142, height: 16, color: fixtureMetal, castsShadow: true, occludes: false },
            surface: authoredSurface,
            manaicSurfaceResponse,
            presentation: presentation(params.depth ?? 2, 'alignment-fixture-base-state-changed'),
        },
    });
}

function createFixtureJaw(position, id, params = {}) {
    return createEntity({
        id, type: 'workshop-alignment-fixture-jaw', position,
        state: params.state ?? 'READY',
        tags: ['inspectable', ALIGNMENT_FIXTURE_PART_TAG],
        components: {
            renderable: { shape: 'rect', width: 15, height: 43, color: fixtureMetal, castsShadow: true, occludes: false },
            presentation: presentation(params.depth ?? 3, 'alignment-fixture-jaw-state-changed'),
        },
    });
}

function createFixtureLamp(position, id, params = {}) {
    return createEntity({
        id, type: 'workshop-alignment-fixture-lamp', position,
        state: params.state ?? 'READY',
        tags: ['inspectable', ALIGNMENT_FIXTURE_PART_TAG],
        components: {
            renderable: { shape: 'circle', radius: 6, color: beamAccent, castsShadow: false, occludes: false },
            light: {
                type: 'point',
                colorInfluence: params.colorInfluence ?? { coolness: 0.12, lightness: -0.04, saturation: -0.08 },
                intensity: params.intensity ?? 0.12,
                range: params.range ?? 82,
                depthReach: params.depthReach ?? Infinity,
            },
            manaicLightResponse: {
                id: params.manaicLightResponse?.id ?? `${id}:seat-light`,
                enabled: params.manaicLightResponse?.enabled ?? true,
                kinds: params.manaicLightResponse?.kinds?.slice?.() ?? [ALIGNMENT_SEAT_KIND],
                intensityScale: params.manaicLightResponse?.intensityScale ?? 0.54,
                durationMs: params.manaicLightResponse?.durationMs ?? 380,
                colorInfluence: params.manaicLightResponse?.colorInfluence
                    ?? { coolness: 0.14, lightness: 0.04, saturation: -0.06 },
            },
            presentation: presentation(params.depth ?? 5, 'alignment-fixture-lamp-state-changed'),
        },
    });
}

const extractSurfaceParams = (entity) => ({
    ...structuredClone(entity.components.surface),
    manaicSurfaceResponse: structuredClone(entity.components.manaicSurfaceResponse),
    depth: entity.components.presentation?.responses?.depthPlacement?.visual?.depth ?? 0,
});

registerEntityDefinition({
    id: 'workshop-alignment-beam-body', label: 'Alignment Beam — Body', category: 'entity',
    create: createBeamBody, extractParams: extractSurfaceParams,
});
registerEntityDefinition({
    id: 'workshop-alignment-beam-collar', label: 'Alignment Beam — Collar', category: 'entity',
    create: createBeamCollar,
});
registerEntityDefinition({
    id: 'workshop-alignment-fixture-base', label: 'Alignment Fixture — Base', category: 'entity',
    create: createFixtureBase, extractParams: extractSurfaceParams,
});
registerEntityDefinition({
    id: 'workshop-alignment-fixture-jaw', label: 'Alignment Fixture — Jaw', category: 'entity',
    create: createFixtureJaw,
});
registerEntityDefinition({
    id: 'workshop-alignment-fixture-lamp', label: 'Alignment Fixture — Seat Lamp', category: 'entity',
    create: createFixtureLamp,
    extractParams: (entity) => ({
        ...structuredClone(entity.components.light),
        manaicLightResponse: structuredClone(entity.components.manaicLightResponse),
        depth: entity.components.presentation?.responses?.depthPlacement?.visual?.depth ?? 0,
    }),
});
