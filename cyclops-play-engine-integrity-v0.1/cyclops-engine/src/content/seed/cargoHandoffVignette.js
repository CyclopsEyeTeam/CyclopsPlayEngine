// Cyclops Spatial Commit — Ordinary Cargo Handoff v1.
//
// One authored mechanical Compound travels through three ordinary station
// compositions. Motion owns each relative leg, Presentation owns its live
// sample, Spatial Commit explicitly rebases translation into the disposable
// runtime World, and Scene conducts the handoffs through Manaic. There is no
// CargoSystem, Move Network, destination model or transport controller.

import { CARGO_HANDOFF_PART_TAG } from '../cargoHandoffContent.js';

export const CARGO_HANDOFF_SCENE_ID = 'cargo-handoff-v1';
export const CARGO_COMPOUND_ID = 'cargo-module-1';
export const CARGO_DEFINITION_ID = 'cargo-module-v1';
export const CARGO_SOURCE_ID = 'cargo-source-station';
export const CARGO_CHECKPOINT_ID = 'cargo-checkpoint-station';
export const CARGO_DESTINATION_ID = 'cargo-destination-station';

export const CARGO_RELEASE_SOURCE_EVENT = 'cargo.release-source';
export const CARGO_TRAVEL_CHECKPOINT_EVENT = 'cargo.travel-source-checkpoint';
export const CARGO_STOP_EVENT = 'cargo.stop';
export const CARGO_CHECKPOINT_EVENT = 'cargo.handoff-checkpoint';
export const CARGO_TRAVEL_DESTINATION_EVENT = 'cargo.travel-checkpoint-destination';
export const CARGO_DESTINATION_EVENT = 'cargo.place-destination';

export const SOURCE_TO_CHECKPOINT = Object.freeze({ x: 260, y: 0 });
export const CHECKPOINT_TO_DESTINATION = Object.freeze({ x: 0, y: 180 });

const WORLD_SIZE = Object.freeze({ width: 21, height: 15 });
const CARGO_ANCHOR = Object.freeze({ x: 170, y: 190 });

const CARGO_CHILDREN = Object.freeze([
    // Tiny Y offsets use the renderer's established ground-anchor painter
    // order so the band/core remain legible over the body. This is authored
    // arrangement, not a new layering semantic.
    { key: 'body', definition: 'cargo-module-body', offset: { x: 0, y: -1 }, initialState: 'ON' },
    { key: 'band', definition: 'cargo-module-band', offset: { x: 0.5, y: -0.5 }, initialState: 'ON' },
    { key: 'core', definition: 'cargo-module-core', offset: { x: 1, y: 0 }, initialState: 'ON' },
]);

const STATIONS = Object.freeze([
    { id: CARGO_SOURCE_ID, label: 'Source Dock', anchor: { x: 170, y: 190 }, influence: 'daylight' },
    { id: CARGO_CHECKPOINT_ID, label: 'Transfer Checkpoint', anchor: { x: 430, y: 190 }, influence: { coolness: 0.08, lightness: 0.02 } },
    { id: CARGO_DESTINATION_ID, label: 'Destination Cradle', anchor: { x: 430, y: 370 }, influence: 'ember' },
]);

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });

const MOTION_CLIPS = Object.freeze([
    {
        id: 'cargo-source-checkpoint-translation',
        label: 'Cargo — Source to Checkpoint',
        duration: 1800,
        loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(360, 30), k(900, 130), k(1440, 230), k(1800, SOURCE_TO_CHECKPOINT.x)]),
            track('offsetY', [k(0, 0), k(420, -7), k(900, -9), k(1380, -5), k(1800, 0)]),
        ],
    },
    {
        id: 'cargo-checkpoint-destination-translation',
        label: 'Cargo — Checkpoint to Destination',
        duration: 1600,
        loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(420, 7), k(820, 9), k(1220, 5), k(1600, 0)]),
            track('offsetY', [k(0, 0), k(320, 20), k(800, 90), k(1280, 160), k(1600, CHECKPOINT_TO_DESTINATION.y)]),
        ],
    },
]);

const cargoTarget = () => ({ targetTag: CARGO_HANDOFF_PART_TAG });
const commitCargo = () => ({
    system: 'spatial',
    effect: 'commit-motion-translation',
    ...cargoTarget(),
    slot: 'ambient',
});
const moveCargo = (motionClip) => ({
    system: 'motion',
    ...cargoTarget(),
    motionClip,
    slot: 'ambient',
    hold: true,
    resume: true,
});
const stationImpulse = (stationId) => ({
    system: 'manaic',
    effect: 'cargo-handoff-operation-v1',
    positionEntity: `${stationId}--status`,
    params: { magnitude: 0.72, direction: { x: 0, y: -1 } },
});

function cargoEntities() {
    return CARGO_CHILDREN.map((child) => ({
        definition: child.definition,
        id: `${CARGO_COMPOUND_ID}--${child.key}`,
        position: {
            x: CARGO_ANCHOR.x + child.offset.x,
            y: CARGO_ANCHOR.y + child.offset.y,
        },
        initialState: child.initialState,
    }));
}

function stationChildren(station) {
    return [
        {
            key: 'plinth', definition: 'surface-hearth-stone', offset: { x: 0, y: 36 }, initialState: 'ON',
            params: {
                definitionId: 'hearth-stone', width: 112, height: 46,
                reflectivity: 0.16, roughness: 0.78, reflectionOpacity: null,
                distortionAmplitude: null, imageReflection: false,
                planarReflection: false, depth: 0,
                manaicSurfaceResponse: {
                    id: `${station.id}--plinth:cargo-handoff-surface-v1`, enabled: true,
                    kinds: ['cargo-handoff'], property: 'reflectivity',
                    peakContribution: 0.09, durationMs: 620,
                },
            },
        },
        {
            key: 'status', definition: 'light', offset: { x: 0, y: -42 }, initialState: 'ON',
            params: {
                lightType: 'point', colorInfluence: station.influence,
                intensity: 0.16, range: 92, depthReach: null, flicker: false,
                manaicLightResponse: {
                    id: `${station.id}--status:cargo-handoff-light-v1`, enabled: true,
                    kinds: ['cargo-handoff'], intensityScale: 0.52,
                    durationMs: 380, colorInfluence: station.influence,
                },
            },
        },
    ];
}

function stationEntities(station) {
    return stationChildren(station).map((child) => ({
        definition: child.definition,
        id: `${station.id}--${child.key}`,
        position: {
            x: station.anchor.x + child.offset.x,
            y: station.anchor.y + child.offset.y,
        },
        initialState: child.initialState,
        params: structuredClone(child.params),
    }));
}

function stationDefinition(station) {
    return {
        id: `${station.id}-definition`,
        label: station.label,
        children: stationChildren(station),
    };
}

function stationInstance(station) {
    return {
        id: station.id,
        definitionId: `${station.id}-definition`,
        anchor: { ...station.anchor },
        childIds: stationChildren(station).map((child) => `${station.id}--${child.key}`),
    };
}

export function createCargoHandoffMapData() {
    const tiles = Array.from({ length: WORLD_SIZE.height }, (_, y) =>
        Array.from({ length: WORLD_SIZE.width }, (_, x) =>
            (x === 0 || y === 0 || x === WORLD_SIZE.width - 1 || y === WORLD_SIZE.height - 1) ? 'wall' : 'stone'));

    return {
        formatVersion: 1,
        size: { ...WORLD_SIZE },
        tiles,
        // PlayMode's established camera follows the one ordinary Player.
        // Keep that focus at the bay centre so the complete cargo route is
        // visible while dogfooding; the Player owns no part of the handoff.
        playerSpawn: { x: 336, y: 240 },
        entities: [
            ...cargoEntities(),
            ...STATIONS.flatMap(stationEntities),
        ],
        sceneId: CARGO_HANDOFF_SCENE_ID,
        sceneDefinition: {
            id: CARGO_HANDOFF_SCENE_ID,
            label: 'Ordinary Cargo Handoff v1',
            map: CARGO_HANDOFF_SCENE_ID,
            environment: { id: 'cargo-bay', continuousEmitterEntityIds: [], ambientAudio: [] },
            entry: {},
            bindings: [
                { event: CARGO_RELEASE_SOURCE_EVENT, cooldownMs: 0, responses: [stationImpulse(CARGO_SOURCE_ID)] },
                { event: CARGO_TRAVEL_CHECKPOINT_EVENT, cooldownMs: 0, responses: [commitCargo(), moveCargo(MOTION_CLIPS[0].id)] },
                { event: CARGO_STOP_EVENT, cooldownMs: 0, responses: [commitCargo()] },
                { event: CARGO_CHECKPOINT_EVENT, cooldownMs: 0, responses: [stationImpulse(CARGO_CHECKPOINT_ID)] },
                { event: CARGO_TRAVEL_DESTINATION_EVENT, cooldownMs: 0, responses: [commitCargo(), moveCargo(MOTION_CLIPS[1].id)] },
                { event: CARGO_DESTINATION_EVENT, cooldownMs: 0, responses: [stationImpulse(CARGO_DESTINATION_ID)] },
            ],
        },
        particleDefinitions: [],
        manaicDefinition: {
            bindings: [],
            impulseProfiles: [{
                id: 'cargo-handoff-operation-v1', kind: 'cargo-handoff',
                magnitudeScale: 1, radius: 120, deliveryMode: 'instant',
            }],
            particleResponses: [],
        },
        eyePerformanceDefinition: null,
        compoundDefinitions: [
            { id: CARGO_DEFINITION_ID, label: 'Mechanical Cargo Module', children: structuredClone(CARGO_CHILDREN) },
            ...STATIONS.map(stationDefinition),
        ],
        motionClips: structuredClone(MOTION_CLIPS),
        compounds: [
            {
                id: CARGO_COMPOUND_ID,
                definitionId: CARGO_DEFINITION_ID,
                anchor: { ...CARGO_ANCHOR },
                childIds: CARGO_CHILDREN.map((child) => `${CARGO_COMPOUND_ID}--${child.key}`),
            },
            ...STATIONS.map(stationInstance),
        ],
    };
}

export function getCargoHandoffPartIds() {
    return CARGO_CHILDREN.map((child) => `${CARGO_COMPOUND_ID}--${child.key}`);
}

export function getCargoHandoffStations() {
    return STATIONS.map((station) => structuredClone(station));
}
