// Recipient Release / Outflow v1.
//
// Continues the exact accepted, calibrated workshop cargo. Acceptance remains
// only a recorded Scene interaction: release settles the ordinary cradle, then
// existing Motion + Presentation + Spatial Commit carry the same cargo to an
// ordinary outflow pad. No containment, ownership, inventory or holder state
// exists here (or is required by the runtime).

import {
    createDownstreamDeliveryMapData,
    DOWNSTREAM_RECIPIENT_POSITION,
} from './downstreamDeliveryVignette.js?v=downstream-delivery-v1-2';
import { CARGO_HANDOFF_PART_TAG } from '../cargoHandoffContent.js';
import { DOWNSTREAM_RECIPIENT_TAG } from '../downstreamRecipientContent.js';

export const RECIPIENT_RELEASE_OUTFLOW_SCENE_ID = 'recipient-release-outflow-v1';
export const RECIPIENT_RELEASE_EVENT = 'downstream.recipient.release';
export const OUTFLOW_TRAVEL_EVENT = 'downstream.cargo.outflow';
export const OUTFLOW_INTERRUPT_EVENT = 'downstream.cargo.outflow-interrupt';
export const OUTFLOW_ARRIVE_EVENT = 'downstream.cargo.outflow-arrive';

export const RECIPIENT_RELEASE_CLIP = 'downstream-recipient-release';
export const OUTFLOW_TRAVEL_CLIP = 'downstream-cargo-outflow';

export const OUTFLOW_DESTINATION_POSITION = Object.freeze({ x: 610, y: 248 });
export const OUTFLOW_TRAVEL = Object.freeze({
    x: OUTFLOW_DESTINATION_POSITION.x - DOWNSTREAM_RECIPIENT_POSITION.x,
    y: OUTFLOW_DESTINATION_POSITION.y - DOWNSTREAM_RECIPIENT_POSITION.y,
});
export const OUTFLOW_PLATFORM_SURFACE_ID = 'outflow-staging--surface';
export const OUTFLOW_PLATFORM_LIGHT_ID = 'outflow-staging--status';

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const OUTFLOW_MOTION_CLIPS = Object.freeze([
    {
        id: RECIPIENT_RELEASE_CLIP,
        label: 'Downstream Dock — Release',
        duration: 680,
        loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(230, -7), k(680, 0)]),
            track('brightness', [k(0, 1), k(230, 0.84), k(680, 1)]),
            track('scale', [k(0, 1), k(230, 0.985), k(680, 1)]),
            track('colorInfluence.lightness', [k(0, 0), k(230, -0.045), k(680, 0)]),
        ],
    },
    {
        id: OUTFLOW_TRAVEL_CLIP,
        label: 'Processed Cargo — Outflow',
        duration: 1600,
        loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(400, -3), k(800, -7), k(1200, -9), k(1600, OUTFLOW_TRAVEL.x)]),
            track('offsetY', [k(0, 0), k(320, -20), k(800, -86), k(1280, -153), k(1600, OUTFLOW_TRAVEL.y)]),
        ],
    },
]);

const releaseMotion = () => ({
    system: 'motion',
    targetTag: DOWNSTREAM_RECIPIENT_TAG,
    motionClip: RECIPIENT_RELEASE_CLIP,
    slot: 'transient',
    hold: false,
    resume: false,
});

const cargoMotion = () => ({
    system: 'motion',
    targetTag: CARGO_HANDOFF_PART_TAG,
    motionClip: OUTFLOW_TRAVEL_CLIP,
    slot: 'transient',
    hold: true,
    resume: true,
});

const cargoCommit = () => ({
    system: 'spatial',
    effect: 'commit-motion-translation',
    targetTag: CARGO_HANDOFF_PART_TAG,
    slot: 'transient',
});

function outflowBindings() {
    return [
        { event: RECIPIENT_RELEASE_EVENT, cooldownMs: 0, responses: [releaseMotion()] },
        { event: OUTFLOW_TRAVEL_EVENT, cooldownMs: 0, responses: [cargoMotion()] },
        { event: OUTFLOW_INTERRUPT_EVENT, cooldownMs: 0, responses: [cargoCommit()] },
        { event: OUTFLOW_ARRIVE_EVENT, cooldownMs: 0, responses: [cargoCommit()] },
    ];
}

export function createRecipientReleaseOutflowMapData() {
    const map = createDownstreamDeliveryMapData();
    map.sceneId = RECIPIENT_RELEASE_OUTFLOW_SCENE_ID;
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: RECIPIENT_RELEASE_OUTFLOW_SCENE_ID,
        label: 'Recipient Release / Outflow v1 — World Thing Continues',
        map: RECIPIENT_RELEASE_OUTFLOW_SCENE_ID,
        bindings: [...map.sceneDefinition.bindings, ...outflowBindings()],
    };

    // The destination is deliberately ordinary existing content. It has no
    // knowledge of routes, cargo, acceptance or release.
    map.entities.push(
        {
            definition: 'surface-polished-metal',
            id: OUTFLOW_PLATFORM_SURFACE_ID,
            position: { x: OUTFLOW_DESTINATION_POSITION.x, y: OUTFLOW_DESTINATION_POSITION.y + 34 },
            initialState: 'ON',
            params: {
                definitionId: 'polished-metal', width: 112, height: 26,
                reflectivity: 0.16, roughness: 0.76, reflectionOpacity: null,
                distortionAmplitude: null, imageReflection: false,
                planarReflection: false, depth: 1,
                manaicSurfaceResponse: {
                    id: `${OUTFLOW_PLATFORM_SURFACE_ID}:neutral-v1`, enabled: false,
                    kinds: ['workshop-handoff'], property: 'reflectivity',
                    peakContribution: 0.08, durationMs: 420,
                },
            },
        },
        {
            definition: 'light',
            id: OUTFLOW_PLATFORM_LIGHT_ID,
            position: { x: OUTFLOW_DESTINATION_POSITION.x, y: OUTFLOW_DESTINATION_POSITION.y - 34 },
            initialState: 'ON',
            params: {
                lightType: 'point',
                colorInfluence: { coolness: 0.12, lightness: 0.01, saturation: -0.08 },
                intensity: 0.1, range: 86, depthReach: null, flicker: false,
                manaicLightResponse: {
                    id: `${OUTFLOW_PLATFORM_LIGHT_ID}:neutral-v1`, enabled: false,
                    kinds: ['workshop-handoff'], intensityScale: 0.4,
                    durationMs: 320,
                    colorInfluence: { coolness: 0.12, lightness: 0.01, saturation: -0.08 },
                },
            },
        },
    );
    map.motionClips.push(...structuredClone(OUTFLOW_MOTION_CLIPS));
    return map;
}
