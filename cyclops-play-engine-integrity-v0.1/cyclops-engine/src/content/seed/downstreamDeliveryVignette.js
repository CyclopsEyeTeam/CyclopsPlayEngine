// Downstream Delivery v1.
//
// Continues the exact processed workshop cargo into one ordinary docking
// cradle. The held calibration result remains in Presentation's existing
// ambient slot while a transient Motion clip carries the same entities.
// Scene conducts explicit travel/interruption/arrival/acceptance; no recipient,
// inventory, containment, capability or consumption runtime exists.

import {
    createWorkshopProcessMapData,
} from './workshopProcessVignette.js?v=workshop-process-v1-1';
import {
    WORKSHOP_DESTINATION_POSITION,
} from './workshopHoistVignette.js?v=workshop-hoist-v1-1';
import { CARGO_HANDOFF_PART_TAG } from '../cargoHandoffContent.js';
import { DOWNSTREAM_RECIPIENT_TAG } from '../downstreamRecipientContent.js';

export const DOWNSTREAM_DELIVERY_SCENE_ID = 'downstream-delivery-v1';
export const DOWNSTREAM_RECIPIENT_ID = 'downstream-docking-cradle';
export const DOWNSTREAM_RECIPIENT_DEFINITION_ID = 'downstream-docking-cradle-v1';
export const DOWNSTREAM_RECIPIENT_LIGHT_ID = 'downstream-dock-light';
export const DOWNSTREAM_RECIPIENT_SURFACE_ID = 'downstream-dock-surface';

export const DOWNSTREAM_TRAVEL_EVENT = 'downstream.cargo.travel';
export const DOWNSTREAM_INTERRUPT_EVENT = 'downstream.cargo.interrupt';
export const DOWNSTREAM_ARRIVE_EVENT = 'downstream.cargo.arrive';
export const DOWNSTREAM_ACCEPT_EVENT = 'downstream.recipient.accept';

export const DOWNSTREAM_TRAVEL_CLIP = 'downstream-cargo-travel';
export const DOWNSTREAM_ACCEPT_CLIP = 'downstream-recipient-accept';
export const DOWNSTREAM_ACCEPT_PROFILE = 'downstream-recipient-acceptance-v1';

export const DOWNSTREAM_RECIPIENT_POSITION = Object.freeze({ x: 620, y: 422 });
export const DOWNSTREAM_TRAVEL = Object.freeze({
    x: DOWNSTREAM_RECIPIENT_POSITION.x - WORKSHOP_DESTINATION_POSITION.x,
    y: DOWNSTREAM_RECIPIENT_POSITION.y - WORKSHOP_DESTINATION_POSITION.y,
});

const RECIPIENT_CHILDREN = Object.freeze([
    { key: 'base', definition: 'downstream-dock-base', offset: { x: 0, y: 34 }, initialState: 'ON' },
    { key: 'post-left', definition: 'downstream-dock-post', offset: { x: -58, y: 4 }, initialState: 'ON' },
    { key: 'post-right', definition: 'downstream-dock-post', offset: { x: 58, y: 4 }, initialState: 'ON' },
    { key: 'arm-left', definition: 'downstream-dock-arm', offset: { x: -40, y: -10 }, initialState: 'ON' },
    { key: 'arm-right', definition: 'downstream-dock-arm', offset: { x: 40, y: -10 }, initialState: 'ON' },
    { key: 'status', definition: 'downstream-dock-status', offset: { x: 0, y: -52 }, initialState: 'ON' },
]);

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const DOWNSTREAM_MOTION_CLIPS = Object.freeze([
    {
        id: DOWNSTREAM_TRAVEL_CLIP,
        label: 'Processed Cargo — Downstream Travel',
        duration: 1700,
        loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(340, 20), k(850, 95), k(1360, 170), k(1700, DOWNSTREAM_TRAVEL.x)]),
            track('offsetY', [k(0, 0), k(420, -3), k(850, -6), k(1280, -3), k(1700, DOWNSTREAM_TRAVEL.y)]),
        ],
    },
    {
        id: DOWNSTREAM_ACCEPT_CLIP,
        label: 'Downstream Dock — Accept',
        duration: 620,
        loop: false,
        tracks: [
            track('brightness', [k(0, 1), k(240, 1.28), k(620, 1)]),
            track('scale', [k(0, 1), k(240, 1.025), k(620, 1)]),
            track('colorInfluence.coolness', [k(0, 0), k(240, 0.2), k(620, 0)]),
            track('colorInfluence.lightness', [k(0, 0), k(240, 0.07), k(620, 0)]),
        ],
    },
]);

const recipientEntities = () => RECIPIENT_CHILDREN.map((child) => ({
    definition: child.definition,
    id: `${DOWNSTREAM_RECIPIENT_ID}--${child.key}`,
    position: {
        x: DOWNSTREAM_RECIPIENT_POSITION.x + child.offset.x,
        y: DOWNSTREAM_RECIPIENT_POSITION.y + child.offset.y,
    },
    initialState: child.initialState,
}));

const recipientDefinition = () => ({
    id: DOWNSTREAM_RECIPIENT_DEFINITION_ID,
    label: 'Downstream Docking Cradle',
    children: structuredClone(RECIPIENT_CHILDREN),
});

const recipientInstance = () => ({
    id: DOWNSTREAM_RECIPIENT_ID,
    definitionId: DOWNSTREAM_RECIPIENT_DEFINITION_ID,
    anchor: { ...DOWNSTREAM_RECIPIENT_POSITION },
    childIds: RECIPIENT_CHILDREN.map((child) => `${DOWNSTREAM_RECIPIENT_ID}--${child.key}`),
});

const cargoMotion = () => ({
    system: 'motion',
    targetTag: CARGO_HANDOFF_PART_TAG,
    motionClip: DOWNSTREAM_TRAVEL_CLIP,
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

const acceptanceMotion = () => ({
    system: 'motion',
    targetTag: DOWNSTREAM_RECIPIENT_TAG,
    motionClip: DOWNSTREAM_ACCEPT_CLIP,
    slot: 'transient',
    hold: false,
    resume: false,
});

const acceptanceImpulse = () => ({
    system: 'manaic',
    effect: DOWNSTREAM_ACCEPT_PROFILE,
    positionEntity: DOWNSTREAM_RECIPIENT_LIGHT_ID,
    params: { magnitude: 0.74, direction: { x: 0, y: -1 } },
});

function downstreamBindings() {
    return [
        { event: DOWNSTREAM_TRAVEL_EVENT, cooldownMs: 0, responses: [cargoMotion()] },
        { event: DOWNSTREAM_INTERRUPT_EVENT, cooldownMs: 0, responses: [cargoCommit()] },
        { event: DOWNSTREAM_ARRIVE_EVENT, cooldownMs: 0, responses: [cargoCommit()] },
        {
            event: DOWNSTREAM_ACCEPT_EVENT,
            cooldownMs: 0,
            responses: [acceptanceMotion(), acceptanceImpulse()],
        },
    ];
}

export function createDownstreamDeliveryMapData() {
    const map = createWorkshopProcessMapData();
    map.sceneId = DOWNSTREAM_DELIVERY_SCENE_ID;
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: DOWNSTREAM_DELIVERY_SCENE_ID,
        label: 'Downstream Delivery v1 — Processed Cargo Recipient',
        map: DOWNSTREAM_DELIVERY_SCENE_ID,
        bindings: [...map.sceneDefinition.bindings, ...downstreamBindings()],
    };

    map.entities.push(
        {
            definition: 'surface-polished-metal',
            id: DOWNSTREAM_RECIPIENT_SURFACE_ID,
            position: { x: DOWNSTREAM_RECIPIENT_POSITION.x, y: DOWNSTREAM_RECIPIENT_POSITION.y + 34 },
            initialState: 'ON',
            params: {
                definitionId: 'polished-metal', width: 150, height: 38,
                reflectivity: 0.22, roughness: 0.68, reflectionOpacity: null,
                distortionAmplitude: null, imageReflection: false,
                planarReflection: false, depth: 1,
                manaicSurfaceResponse: {
                    id: `${DOWNSTREAM_RECIPIENT_SURFACE_ID}:acceptance-v1`,
                    enabled: true,
                    kinds: ['downstream-acceptance'],
                    property: 'reflectivity',
                    peakContribution: 0.1,
                    durationMs: 520,
                },
            },
        },
        {
            definition: 'light',
            id: DOWNSTREAM_RECIPIENT_LIGHT_ID,
            position: { x: DOWNSTREAM_RECIPIENT_POSITION.x, y: DOWNSTREAM_RECIPIENT_POSITION.y - 52 },
            initialState: 'ON',
            params: {
                lightType: 'point',
                colorInfluence: { coolness: 0.08, lightness: 0.015, saturation: -0.05 },
                intensity: 0.11,
                range: 104,
                depthReach: null,
                flicker: false,
                manaicLightResponse: {
                    id: `${DOWNSTREAM_RECIPIENT_LIGHT_ID}:acceptance-v1`,
                    enabled: true,
                    kinds: ['downstream-acceptance'],
                    intensityScale: 0.68,
                    durationMs: 460,
                    colorInfluence: { coolness: 0.18, lightness: 0.06, saturation: -0.04 },
                },
            },
        },
        ...recipientEntities(),
    );
    map.compoundDefinitions.push(recipientDefinition());
    map.compounds.push(recipientInstance());
    map.motionClips.push(...structuredClone(DOWNSTREAM_MOTION_CLIPS));
    map.manaicDefinition.impulseProfiles.push({
        id: DOWNSTREAM_ACCEPT_PROFILE,
        kind: 'downstream-acceptance',
        magnitudeScale: 1,
        radius: 124,
        deliveryMode: 'instant',
    });
    return map;
}

export const getDownstreamRecipientPartIds = () =>
    RECIPIENT_CHILDREN.map((child) => `${DOWNSTREAM_RECIPIENT_ID}--${child.key}`);
