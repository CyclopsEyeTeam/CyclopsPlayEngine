// Cyclops Workshop Readability Composition v1.
//
// This is an authored presentation pass over the exact Installed-Beam Access
// → Downstream Task creation. It changes arrangement and the parameters of
// existing Light/Surface receivers only. Scene, Move Network, Motion,
// Spatial Commit, Manaic and every constituent entity keep their established
// ownership and identity.

import {
    createInstalledBeamDownstreamTaskMapData,
    DOWNSTREAM_PARTICIPANT_ID,
    DOWNSTREAM_TARGET_ID,
    DOWNSTREAM_CROSS_CLIP,
    DOWNSTREAM_APPROACH_CLIP,
    DOWNSTREAM_TARGET_LIGHT_ID,
    DOWNSTREAM_TARGET_SURFACE_ID,
} from './installedBeamDownstreamTaskVignette.js?v=workshop-readability-v1-1';
import { DRAWPLAYER_COMPOUND_ID } from './drawplayerMarkIIIWorldVignette.js?v=9';
import {
    ALIGNMENT_BEAM_ID,
    ALIGNMENT_FIXTURE_ID,
} from './drawplayerTwoHandAlignmentVignette.js?v=installed-beam-machine-v1-1';
import {
    BEAM_MACHINE_ID,
    BEAM_MACHINE_BARRIER_ID,
    BEAM_MACHINE_LIGHT_ID,
    BEAM_MACHINE_SURFACE_ID,
} from './installedBeamMachineConsequenceVignette.js?v=installed-beam-downstream-task-v1-1';

export const WORKSHOP_READABILITY_POSITIONS = Object.freeze({
    drawplayer: Object.freeze({ x: 100, y: 239.59895833333334 }),
    beam: Object.freeze({ x: 180, y: 250.265625 }),
    fixture: Object.freeze({ x: 412, y: 250.265625 }),
    machine: Object.freeze({ x: 500, y: 245 }),
    barrier: Object.freeze({ x: 610, y: 360 }),
    trolleyStart: Object.freeze({ x: 530, y: 390 }),
    trolleyFar: Object.freeze({ x: 690, y: 390 }),
    trolleyWork: Object.freeze({ x: 640, y: 260 }),
    relay: Object.freeze({ x: 660, y: 160 }),
});

export const WORKSHOP_READABILITY_SURFACE = Object.freeze({
    position: Object.freeze({ x: 600, y: 430 }),
    width: 240,
    height: 14,
});

const HEARTH_SURFACE_ID = 'surface-hearth-stone-1';
const HEARTH_LIGHT_ID = 'light-1';

function entity(map, id) {
    const found = map.entities.find((entry) => entry.id === id);
    if (!found) throw new Error(`Workshop readability requires entity: ${id}`);
    return found;
}

function placeCompound(map, id, anchor) {
    const compound = map.compounds.find((entry) => entry.id === id);
    if (!compound) throw new Error(`Workshop readability requires compound: ${id}`);
    const dx = anchor.x - compound.anchor.x;
    const dy = anchor.y - compound.anchor.y;
    for (const childId of compound.childIds) {
        const child = entity(map, childId);
        child.position = { x: child.position.x + dx, y: child.position.y + dy };
    }
    compound.anchor = { ...anchor };
}

function tuneTrack(map, clipId, property, values) {
    const clip = map.motionClips.find((entry) => entry.id === clipId);
    const track = clip?.tracks.find((entry) => entry.property === property);
    if (!track || track.keyframes.length !== values.length) {
        throw new Error(`Workshop readability requires ${clipId}/${property}`);
    }
    track.keyframes.forEach((keyframe, index) => { keyframe.value = values[index]; });
}

/**
 * Re-stage the existing causal workshop without changing its semantic graph.
 */
export function createWorkshopReadabilityCompositionMapData(markIIMapData) {
    const map = createInstalledBeamDownstreamTaskMapData(markIIMapData);
    const p = WORKSHOP_READABILITY_POSITIONS;

    // Distinct staged working zones fit the normal Map viewport. DrawPlayer,
    // the loose beam and receiving fixture retain one common translation, so
    // every existing alignment clip and the single carrier/follower truth
    // remain valid.
    placeCompound(map, DRAWPLAYER_COMPOUND_ID, p.drawplayer);
    placeCompound(map, ALIGNMENT_BEAM_ID, p.beam);
    placeCompound(map, ALIGNMENT_FIXTURE_ID, p.fixture);
    placeCompound(map, BEAM_MACHINE_ID, p.machine);
    placeCompound(map, BEAM_MACHINE_BARRIER_ID, p.barrier);
    placeCompound(map, DOWNSTREAM_PARTICIPANT_ID, p.trolleyStart);
    placeCompound(map, DOWNSTREAM_TARGET_ID, p.relay);

    // The trolley keeps the same finite, authored two-stage journey. Only its
    // distances change to match the clearer staging; Scene events and Move
    // Network availability are untouched.
    tuneTrack(map, DOWNSTREAM_CROSS_CLIP, 'offsetX', [0, 40, 110, p.trolleyFar.x - p.trolleyStart.x]);
    tuneTrack(map, DOWNSTREAM_APPROACH_CLIP, 'offsetX', [0, 10, p.trolleyWork.x - p.trolleyFar.x]);
    tuneTrack(map, DOWNSTREAM_APPROACH_CLIP, 'offsetY', [0, -18, p.trolleyWork.y - p.trolleyFar.y]);

    // Quiet fixture-local illumination replaces the old global warm wash.
    // Structured Infinite Colour is retained instead of flattened RGB.
    const hearthSurface = entity(map, HEARTH_SURFACE_ID);
    hearthSurface.position = { x: p.fixture.x, y: 339.265625 };
    hearthSurface.params = {
        ...hearthSurface.params,
        width: 158,
        height: 72,
    };
    const hearthLight = entity(map, HEARTH_LIGHT_ID);
    hearthLight.position = { x: p.fixture.x, y: 258 };
    hearthLight.params = {
        ...hearthLight.params,
        colorInfluence: { warmth: 0.13, lightness: -0.08, saturation: -0.34 },
        intensity: 0.18,
        range: 104,
        flicker: false,
        manaicLightResponse: {
            ...hearthLight.params.manaicLightResponse,
            intensityScale: 0.38,
            durationMs: 170,
            colorInfluence: { warmth: 0.16, lightness: 0.02, saturation: -0.28 },
        },
    };

    // One existing polished Surface becomes the visual through-line from the
    // press, below the barrier and along the trolley route. Its restrained
    // response lets the machine reveal access without becoming a mirror.
    const floor = entity(map, BEAM_MACHINE_SURFACE_ID);
    floor.position = { ...WORKSHOP_READABILITY_SURFACE.position };
    floor.params = {
        ...floor.params,
        width: WORKSHOP_READABILITY_SURFACE.width,
        height: WORKSHOP_READABILITY_SURFACE.height,
        reflectivity: 0.12,
        roughness: 0.82,
        manaicSurfaceResponse: {
            ...floor.params.manaicSurfaceResponse,
            peakContribution: 0.16,
            durationMs: 860,
        },
    };

    // The machine light sits between actuator and barrier: dormant at rest,
    // locally authoritative during the already-authored machine impulse.
    const machineLight = entity(map, BEAM_MACHINE_LIGHT_ID);
    machineLight.position = { x: 520, y: 193 };
    machineLight.params = {
        ...machineLight.params,
        colorInfluence: { coolness: 0.12, lightness: -0.08, saturation: -0.34 },
        intensity: 0.055,
        range: 185,
        manaicLightResponse: {
            ...machineLight.params.manaicLightResponse,
            intensityScale: 0.92,
            durationMs: 720,
            colorInfluence: { coolness: 0.24, lightness: 0.09, saturation: -0.1 },
        },
    };

    // The far-side relay is visible but quiet until genuine work occurs.
    const relaySurface = entity(map, DOWNSTREAM_TARGET_SURFACE_ID);
    relaySurface.params = {
        ...relaySurface.params,
        reflectivity: 0.14,
        roughness: 0.78,
        manaicSurfaceResponse: {
            ...relaySurface.params.manaicSurfaceResponse,
            peakContribution: 0.18,
            durationMs: 980,
        },
    };
    const relayLight = entity(map, DOWNSTREAM_TARGET_LIGHT_ID);
    relayLight.params = {
        ...relayLight.params,
        colorInfluence: { coolness: 0.18, lightness: -0.08, saturation: -0.34 },
        intensity: 0.035,
        range: 98,
        manaicLightResponse: {
            ...relayLight.params.manaicLightResponse,
            intensityScale: 1.22,
            durationMs: 980,
            colorInfluence: { coolness: 0.25, lightness: 0.1, saturation: -0.08 },
        },
    };

    return map;
}
