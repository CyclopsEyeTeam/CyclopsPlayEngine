// Workshop Hoist Handoff v1.
//
// Two ordinary Compound mechanisms hand one existing mechanical cargo
// Compound from a horizontal carrier to a vertical lift. Scene conducts
// explicit pickup/release/accept/place causes. Motion expresses each machine;
// Spatial Commit owns the only runtime relationship and cumulative World
// translation. There is no HoistSystem, CargoSystem, controller or hierarchy.

import { CARGO_HANDOFF_PART_TAG } from '../cargoHandoffContent.js';
import { HOIST_A_TAG, HOIST_B_TAG } from '../workshopHoistContent.js';

export const WORKSHOP_HOIST_SCENE_ID = 'workshop-hoist-handoff-v1';
export const WORKSHOP_CARGO_ID = 'workshop-cargo-1';
export const WORKSHOP_CARGO_DEFINITION_ID = 'workshop-cargo-module-v1';
export const HOIST_A_ID = 'workshop-hoist-a';
export const HOIST_B_ID = 'workshop-hoist-b';
export const HOIST_A_CARRIER_ID = `${HOIST_A_ID}--carriage`;
export const HOIST_B_CARRIER_ID = `${HOIST_B_ID}--lift`;

export const WORKSHOP_PICKUP_A_EVENT = 'workshop.pickup-a';
export const WORKSHOP_TRAVEL_A_EVENT = 'workshop.hoist-a.travel';
export const WORKSHOP_STOP_A_EVENT = 'workshop.hoist-a.stop';
export const WORKSHOP_RELEASE_A_EVENT = 'workshop.handoff.release-a';
export const WORKSHOP_ACCEPT_B_EVENT = 'workshop.handoff.accept-b';
export const WORKSHOP_TRAVEL_B_EVENT = 'workshop.hoist-b.travel';
export const WORKSHOP_STOP_B_EVENT = 'workshop.hoist-b.stop';
export const WORKSHOP_PLACE_EVENT = 'workshop.place-destination';
export const WORKSHOP_RETURN_A_EVENT = 'workshop.hoist-a.return';
export const WORKSHOP_RETURN_B_EVENT = 'workshop.hoist-b.return';

export const HOIST_A_TRAVEL = Object.freeze({ x: 260, y: 0 });
export const HOIST_B_TRAVEL = Object.freeze({ x: 0, y: 180 });

const WORLD_SIZE = Object.freeze({ width: 22, height: 17 });
const SOURCE = Object.freeze({ x: 170, y: 242 });
const TRANSFER = Object.freeze({ x: 430, y: 242 });
export const WORKSHOP_DESTINATION_POSITION = Object.freeze({ x: 430, y: 422 });
const DESTINATION = WORKSHOP_DESTINATION_POSITION;
const HOIST_A_ANCHOR = Object.freeze({ x: 170, y: 170 });
const HOIST_B_ANCHOR = Object.freeze({ x: 458, y: 242 });

const CARGO_CHILDREN = Object.freeze([
    { key: 'body', definition: 'cargo-module-body', offset: { x: 0, y: -1 }, initialState: 'ON' },
    { key: 'band', definition: 'cargo-module-band', offset: { x: 0.5, y: -0.5 }, initialState: 'ON' },
    { key: 'core', definition: 'cargo-module-core', offset: { x: 1, y: 0 }, initialState: 'ON' },
]);

const HOIST_A_CHILDREN = Object.freeze([
    { key: 'carriage', definition: 'workshop-hoist-a-carriage', offset: { x: 0, y: 0 }, initialState: 'ON' },
    { key: 'wheel-left', definition: 'workshop-hoist-a-wheel', offset: { x: -32, y: -17 }, initialState: 'ON' },
    { key: 'wheel-right', definition: 'workshop-hoist-a-wheel', offset: { x: 32, y: -17 }, initialState: 'ON' },
    { key: 'cable', definition: 'workshop-hoist-a-cable', offset: { x: 0, y: 34 }, initialState: 'ON' },
    { key: 'grab', definition: 'workshop-hoist-a-grab', offset: { x: 0, y: 61 }, initialState: 'ON' },
]);

const HOIST_B_CHILDREN = Object.freeze([
    { key: 'lift', definition: 'workshop-hoist-b-lift', offset: { x: 0, y: 0 }, initialState: 'ON' },
    { key: 'roller-top', definition: 'workshop-hoist-b-roller', offset: { x: 0, y: -25 }, initialState: 'ON' },
    { key: 'roller-bottom', definition: 'workshop-hoist-b-roller', offset: { x: 0, y: 25 }, initialState: 'ON' },
    { key: 'arm-top', definition: 'workshop-hoist-b-arm', offset: { x: -38, y: -19 }, initialState: 'ON' },
    { key: 'arm-bottom', definition: 'workshop-hoist-b-arm', offset: { x: -38, y: 19 }, initialState: 'ON' },
    { key: 'grip', definition: 'workshop-hoist-b-grip', offset: { x: -63, y: 0 }, initialState: 'ON' },
]);

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const MOTION_CLIPS = Object.freeze([
    {
        id: 'workshop-hoist-a-horizontal', label: 'Hoist A — Horizontal Carry', duration: 1900, loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(380, 28), k(950, 130), k(1520, 232), k(1900, HOIST_A_TRAVEL.x)]),
            track('offsetY', [k(0, 0), k(420, -5), k(950, -8), k(1480, -4), k(1900, 0)]),
        ],
    },
    {
        id: 'workshop-hoist-b-vertical', label: 'Hoist B — Vertical Carry', duration: 1700, loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(420, 4), k(850, 6), k(1280, 3), k(1700, 0)]),
            track('offsetY', [k(0, 0), k(340, 20), k(850, 90), k(1360, 162), k(1700, HOIST_B_TRAVEL.y)]),
        ],
    },
    {
        id: 'workshop-hoist-a-return', label: 'Hoist A — Return Empty', duration: 1200, loop: false,
        tracks: [track('offsetX', [k(0, 0), k(1200, -HOIST_A_TRAVEL.x)])],
    },
    {
        id: 'workshop-hoist-b-return', label: 'Hoist B — Return Empty', duration: 1100, loop: false,
        tracks: [track('offsetY', [k(0, 0), k(1100, -HOIST_B_TRAVEL.y)])],
    },
]);

const compoundEntities = (id, anchor, children) => children.map((child) => ({
    definition: child.definition,
    id: `${id}--${child.key}`,
    position: { x: anchor.x + child.offset.x, y: anchor.y + child.offset.y },
    initialState: child.initialState,
}));
const compoundDefinition = (id, label, children) => ({ id, label, children: structuredClone(children) });
const compoundInstance = (id, definitionId, anchor, children) => ({
    id, definitionId, anchor: { ...anchor }, childIds: children.map((child) => `${id}--${child.key}`),
});

const move = (targetTag, clip) => ({ system: 'motion', targetTag, motionClip: clip, slot: 'ambient', hold: true, resume: true });
const commit = (targetTag) => ({ system: 'spatial', effect: 'commit-motion-translation', targetTag, slot: 'ambient' });
const follow = (effect, carrierId = null) => ({
    system: 'spatial', effect, targetTag: CARGO_HANDOFF_PART_TAG,
    ...(carrierId ? { carrierId, slot: 'ambient' } : {}),
});
const stationImpulse = (positionEntity) => ({
    system: 'manaic', effect: 'workshop-handoff-operation-v1', positionEntity,
    params: { magnitude: 0.66, direction: { x: 0, y: -1 } },
});

function stationEntities() {
    const points = [
        { key: 'source', at: SOURCE, influence: 'daylight' },
        { key: 'transfer', at: TRANSFER, influence: { coolness: 0.1, lightness: 0.02 } },
        { key: 'destination', at: DESTINATION, influence: 'ember' },
    ];
    return points.flatMap(({ key, at, influence }) => [
        {
            definition: 'surface-hearth-stone', id: `workshop-${key}--surface`,
            position: { x: at.x, y: at.y + 34 }, initialState: 'ON',
            params: {
                definitionId: 'hearth-stone', width: 118, height: 38,
                reflectivity: 0.15, roughness: 0.8, reflectionOpacity: null,
                distortionAmplitude: null, imageReflection: false, planarReflection: false, depth: 0,
                manaicSurfaceResponse: {
                    id: `workshop-${key}--surface:handoff-v1`, enabled: true,
                    kinds: ['workshop-handoff'], property: 'reflectivity',
                    peakContribution: 0.08, durationMs: 520,
                },
            },
        },
        {
            definition: 'light', id: `workshop-${key}--status`,
            position: { x: at.x, y: at.y - 34 }, initialState: 'ON',
            params: {
                lightType: 'point', colorInfluence: influence, intensity: 0.15,
                range: 94, depthReach: null, flicker: false,
                manaicLightResponse: {
                    id: `workshop-${key}--status:handoff-v1`, enabled: true,
                    kinds: ['workshop-handoff'], intensityScale: 0.5,
                    durationMs: 360, colorInfluence: influence,
                },
            },
        },
    ]);
}

function infrastructureEntities() {
    return [
        {
            definition: 'surface-polished-metal', id: 'workshop-horizontal-rail',
            position: { x: 300, y: 137 }, initialState: 'ON',
            params: { definitionId: 'polished-metal', width: 390, height: 12, reflectivity: 0.18, roughness: 0.74, reflectionOpacity: null, distortionAmplitude: null, imageReflection: false, planarReflection: false, depth: 1, manaicSurfaceResponse: { id: 'workshop-horizontal-rail:impact-surface-v0', enabled: false, kinds: ['impact'], property: 'reflectivity', peakContribution: 0.35, durationMs: 450 } },
        },
        {
            definition: 'surface-polished-metal', id: 'workshop-vertical-rail',
            position: { x: 492, y: 332 }, initialState: 'ON',
            params: { definitionId: 'polished-metal', width: 14, height: 286, reflectivity: 0.18, roughness: 0.74, reflectionOpacity: null, distortionAmplitude: null, imageReflection: false, planarReflection: false, depth: 1, manaicSurfaceResponse: { id: 'workshop-vertical-rail:impact-surface-v0', enabled: false, kinds: ['impact'], property: 'reflectivity', peakContribution: 0.35, durationMs: 450 } },
        },
    ];
}

export function createWorkshopHoistMapData() {
    const tiles = Array.from({ length: WORLD_SIZE.height }, (_, y) =>
        Array.from({ length: WORLD_SIZE.width }, (_, x) =>
            (x === 0 || y === 0 || x === WORLD_SIZE.width - 1 || y === WORLD_SIZE.height - 1) ? 'wall' : 'stone'));
    return {
        formatVersion: 1,
        size: { ...WORLD_SIZE },
        tiles,
        playerSpawn: { x: 350, y: 290 },
        entities: [
            ...infrastructureEntities(),
            ...stationEntities(),
            ...compoundEntities(WORKSHOP_CARGO_ID, SOURCE, CARGO_CHILDREN),
            ...compoundEntities(HOIST_A_ID, HOIST_A_ANCHOR, HOIST_A_CHILDREN),
            ...compoundEntities(HOIST_B_ID, HOIST_B_ANCHOR, HOIST_B_CHILDREN),
        ],
        sceneId: WORKSHOP_HOIST_SCENE_ID,
        sceneDefinition: {
            id: WORKSHOP_HOIST_SCENE_ID,
            label: 'Workshop Hoist Handoff v1',
            map: WORKSHOP_HOIST_SCENE_ID,
            environment: { id: 'workshop-bay', continuousEmitterEntityIds: [], ambientAudio: [] },
            entry: {},
            bindings: [
                { event: WORKSHOP_PICKUP_A_EVENT, cooldownMs: 0, responses: [follow('establish-translation-follow', HOIST_A_CARRIER_ID), stationImpulse('workshop-source--status')] },
                { event: WORKSHOP_TRAVEL_A_EVENT, cooldownMs: 0, responses: [move(HOIST_A_TAG, 'workshop-hoist-a-horizontal')] },
                { event: WORKSHOP_STOP_A_EVENT, cooldownMs: 0, responses: [commit(HOIST_A_TAG)] },
                { event: WORKSHOP_RELEASE_A_EVENT, cooldownMs: 0, responses: [commit(HOIST_A_TAG), follow('release-translation-follow'), stationImpulse('workshop-transfer--status')] },
                { event: WORKSHOP_ACCEPT_B_EVENT, cooldownMs: 0, responses: [follow('establish-translation-follow', HOIST_B_CARRIER_ID), stationImpulse('workshop-transfer--status')] },
                { event: WORKSHOP_TRAVEL_B_EVENT, cooldownMs: 0, responses: [move(HOIST_B_TAG, 'workshop-hoist-b-vertical')] },
                { event: WORKSHOP_STOP_B_EVENT, cooldownMs: 0, responses: [commit(HOIST_B_TAG)] },
                { event: WORKSHOP_PLACE_EVENT, cooldownMs: 0, responses: [commit(HOIST_B_TAG), follow('release-translation-follow'), stationImpulse('workshop-destination--status')] },
                { event: WORKSHOP_RETURN_A_EVENT, cooldownMs: 0, responses: [move(HOIST_A_TAG, 'workshop-hoist-a-return')] },
                { event: WORKSHOP_RETURN_B_EVENT, cooldownMs: 0, responses: [move(HOIST_B_TAG, 'workshop-hoist-b-return')] },
            ],
        },
        particleDefinitions: [{
            id: 'workshop-handoff-sparks', label: 'Workshop Handoff — restrained contact sparks',
            space: 'world', shape: 'point', shapeSize: { width: 0, height: 0 },
            screenArea: { x: 0, y: 0, width: 1, height: 0.05 },
            emission: { mode: 'burst', rate: 10, burstCount: 6 }, previewSeed: null,
            maxParticles: 6, lifetimeMs: [180, 360], speed: [24, 58], angleDeg: [-135, -45],
            size: [1.2, 2.2], gravity: { x: 0, y: 90 }, visualDepth: 2, depthJitter: 0,
            color: { base: 'orange', influence: { saturation: -0.22, lightness: 0.04 } },
            opacityStops: [{ t: 0, value: 0.72 }, { t: 1, value: 0 }],
            scaleStops: [{ t: 0, value: 1 }, { t: 1, value: 0.45 }],
            emissive: true, blend: 'additive', renderShape: 'circle', assetId: null,
        }],
        manaicDefinition: {
            bindings: [],
            impulseProfiles: [{ id: 'workshop-handoff-operation-v1', kind: 'workshop-handoff', magnitudeScale: 1, radius: 116, deliveryMode: 'instant' }],
            particleResponses: [{
                id: 'workshop-handoff-particles-v1', kind: 'workshop-handoff',
                definitionId: 'workshop-handoff-sparks', speedScale: 0.12, enabled: true,
            }],
        },
        eyePerformanceDefinition: null,
        compoundDefinitions: [
            compoundDefinition(WORKSHOP_CARGO_DEFINITION_ID, 'Mechanical Cargo Module', CARGO_CHILDREN),
            compoundDefinition('workshop-hoist-a-v1', 'Horizontal Workshop Hoist', HOIST_A_CHILDREN),
            compoundDefinition('workshop-hoist-b-v1', 'Vertical Workshop Lift', HOIST_B_CHILDREN),
        ],
        motionClips: structuredClone(MOTION_CLIPS),
        compounds: [
            compoundInstance(WORKSHOP_CARGO_ID, WORKSHOP_CARGO_DEFINITION_ID, SOURCE, CARGO_CHILDREN),
            compoundInstance(HOIST_A_ID, 'workshop-hoist-a-v1', HOIST_A_ANCHOR, HOIST_A_CHILDREN),
            compoundInstance(HOIST_B_ID, 'workshop-hoist-b-v1', HOIST_B_ANCHOR, HOIST_B_CHILDREN),
        ],
    };
}

export const getWorkshopCargoPartIds = () => CARGO_CHILDREN.map((child) => `${WORKSHOP_CARGO_ID}--${child.key}`);
export const getHoistAPartIds = () => HOIST_A_CHILDREN.map((child) => `${HOIST_A_ID}--${child.key}`);
export const getHoistBPartIds = () => HOIST_B_CHILDREN.map((child) => `${HOIST_B_ID}--${child.key}`);
