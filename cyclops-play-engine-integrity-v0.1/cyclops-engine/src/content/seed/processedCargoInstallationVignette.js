// Processed Cargo Installation / Machine Activation v1.
//
// Continues the exact released workshop cargo into one ordinary gate-control
// machine. Existing Move Network availability keeps INSTALL unavailable until
// explicit cargo positioning has completed; Scene then conducts Motion and one
// Manaic consequence. Removal returns the same cargo and machine to ordinary
// independence. No capability, socket, containment, ownership, power or
// installation runtime is introduced.

import {
    createOutflowThirdMechanismMapData,
    THIRD_DESTINATION_POSITION,
} from './outflowThirdMechanismVignette.js?v=outflow-third-mechanism-v1-1';
import { WORKSHOP_CARGO_ID } from './workshopHoistVignette.js?v=workshop-hoist-v1-1';
import { CARGO_HANDOFF_PART_TAG } from '../cargoHandoffContent.js';
import {
    INSTALLATION_ACTUATOR_TAG,
    INSTALLATION_GATE_TAG,
} from '../installationMachineContent.js';

export const PROCESSED_CARGO_INSTALLATION_SCENE_ID = 'processed-cargo-installation-v1';
export const INSTALLATION_MACHINE_ID = 'processed-cargo-gate-controller';
export const INSTALLATION_MACHINE_DEFINITION_ID = 'processed-cargo-gate-controller-v1';
export const INSTALLATION_GATE_ID = 'processed-cargo-access-gate';
export const INSTALLATION_GATE_DEFINITION_ID = 'processed-cargo-access-gate-v1';

export const MACHINE_IDLE_EVENT = 'machine.install.idle';
export const CARGO_POSITION_EVENT = 'machine.cargo.position';
export const CARGO_POSITION_INTERRUPT_EVENT = 'machine.cargo.position-interrupt';
export const CARGO_POSITION_ARRIVE_EVENT = 'machine.cargo.position-arrive';
export const MACHINE_INSTALL_EVENT = 'machine.install';
export const MACHINE_ACTIVATION_INTERRUPT_EVENT = 'machine.activation.interrupt';
export const MACHINE_ACTIVATION_RESUME_EVENT = 'machine.activation.resume';
export const MACHINE_ACTIVATION_ARRIVE_EVENT = 'machine.activation.arrive';
export const MACHINE_REMOVE_EVENT = 'machine.remove';
export const MACHINE_REMOVE_ARRIVE_EVENT = 'machine.remove-arrive';

export const MACHINE_IDLE_CLIP = 'processed-cargo-machine-idle';
export const CARGO_DOCK_CLIP = 'processed-cargo-dock-position';
export const MACHINE_ACTIVATE_CLIP = 'processed-cargo-machine-activate';
export const GATE_OPEN_CLIP = 'processed-cargo-gate-open';
export const MACHINE_SETTLE_CLIP = 'processed-cargo-machine-settle';
export const GATE_CLOSE_CLIP = 'processed-cargo-gate-close';
export const CARGO_REMOVE_CLIP = 'processed-cargo-remove-position';

export const INSTALLATION_MOVE_NETWORK_ID = 'processed-cargo-installation-sequence-v1';
export const INSTALLATION_IDLE_MOVE_ID = 'installation-idle';
export const CARGO_POSITION_MOVE_ID = 'cargo-position';
export const MACHINE_INSTALL_MOVE_ID = 'machine-install';
export const MACHINE_REMOVE_MOVE_ID = 'machine-remove';

export const INSTALLATION_MACHINE_ANCHOR = Object.freeze({ x: 280, y: 300 });
export const INSTALLATION_GATE_ANCHOR = Object.freeze({ x: 480, y: 335 });
export const INSTALLATION_DOCK_POSITION = Object.freeze({ x: 280, y: 343 });
export const CARGO_DOCK_TRAVEL = Object.freeze({
    x: INSTALLATION_DOCK_POSITION.x - THIRD_DESTINATION_POSITION.x,
    y: INSTALLATION_DOCK_POSITION.y - THIRD_DESTINATION_POSITION.y,
});
export const GATE_OPEN_TRAVEL = -92;
export const MACHINE_ACTUATOR_TRAVEL = 10;

export const INSTALLATION_ACTUATOR_ID = `${INSTALLATION_MACHINE_ID}--rotor`;
export const INSTALLATION_STATUS_LIGHT_ID = 'processed-cargo-machine--status-light';
export const INSTALLATION_MACHINE_SURFACE_ID = 'processed-cargo-machine--surface';
export const INSTALLATION_WORK_LIGHT_ID = 'processed-cargo-machine--work-light';
export const INSTALLATION_GATE_SURFACE_ID = 'processed-cargo-gate--surface';
export const MACHINE_ACTIVATION_PROFILE = 'processed-cargo-machine-activation-v1';

const MACHINE_CHILDREN = Object.freeze([
    { key: 'base', definition: 'installation-machine-base', offset: { x: 0, y: 82 }, initialState: 'ON' },
    { key: 'post-left', definition: 'installation-machine-post', offset: { x: -58, y: 34 }, initialState: 'ON' },
    { key: 'post-right', definition: 'installation-machine-post', offset: { x: 58, y: 34 }, initialState: 'ON' },
    { key: 'lintel', definition: 'installation-machine-lintel', offset: { x: 0, y: -16 }, initialState: 'ON' },
    { key: 'dock', definition: 'installation-machine-dock', offset: { x: 0, y: 43 }, initialState: 'ON' },
    { key: 'rotor', definition: 'installation-machine-rotor', offset: { x: -34, y: 5 }, initialState: 'ON' },
    { key: 'actuator', definition: 'installation-machine-actuator', offset: { x: 34, y: 5 }, initialState: 'ON' },
    { key: 'status', definition: 'installation-machine-status', offset: { x: 0, y: -16 }, initialState: 'ON' },
    { key: 'conduit', definition: 'installation-machine-conduit', offset: { x: 116, y: 72 }, initialState: 'ON' },
]);

const GATE_CHILDREN = Object.freeze([
    { key: 'post-left', definition: 'installation-gate-post', offset: { x: -60, y: 0 }, initialState: 'ON' },
    { key: 'post-right', definition: 'installation-gate-post', offset: { x: 60, y: 0 }, initialState: 'ON' },
    { key: 'cap', definition: 'installation-gate-cap', offset: { x: 0, y: -70 }, initialState: 'ON' },
    { key: 'shutter-top', definition: 'installation-gate-shutter', offset: { x: 0, y: -36 }, initialState: 'ON' },
    { key: 'window', definition: 'installation-gate-window', offset: { x: 0, y: -13 }, initialState: 'ON' },
    { key: 'shutter-mid', definition: 'installation-gate-shutter', offset: { x: 0, y: 10 }, initialState: 'ON' },
    { key: 'shutter-bottom', definition: 'installation-gate-shutter', offset: { x: 0, y: 34 }, initialState: 'ON' },
]);

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const INSTALLATION_CLIPS = Object.freeze([
    {
        id: MACHINE_IDLE_CLIP, label: 'Installation Machine — Ready', duration: 1, loop: false,
        tracks: [track('brightness', [k(0, 1), k(1, 1)])],
    },
    {
        id: CARGO_DOCK_CLIP, label: 'Processed Cargo — Position in Machine', duration: 1100, loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(1100, CARGO_DOCK_TRAVEL.x)]),
            track('offsetY', [k(0, 0), k(260, -8), k(660, -52), k(1100, CARGO_DOCK_TRAVEL.y)]),
        ],
    },
    {
        id: MACHINE_ACTIVATE_CLIP, label: 'Installation Machine — Activate', duration: 1200, loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(300, 3), k(760, 7), k(1200, MACHINE_ACTUATOR_TRAVEL)]),
            track('rotation', [k(0, 0), k(300, 0.35), k(760, 1.05), k(1200, 1.57)]),
            track('brightness', [k(0, 1), k(300, 1.2), k(760, 1.1), k(1200, 1.06)]),
        ],
    },
    {
        id: GATE_OPEN_CLIP, label: 'Installation Machine — Open Access Gate', duration: 1300, loop: false,
        tracks: [
            track('offsetY', [k(0, 0), k(320, -8), k(780, -48), k(1300, GATE_OPEN_TRAVEL)]),
            track('brightness', [k(0, 1), k(420, 1.08), k(1300, 1.02)]),
        ],
    },
    {
        id: MACHINE_SETTLE_CLIP, label: 'Installation Machine — Deactivate', duration: 800, loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(800, -MACHINE_ACTUATOR_TRAVEL)]),
            track('rotation', [k(0, 1.57), k(800, 0)]),
            track('brightness', [k(0, 1.06), k(800, 1)]),
        ],
    },
    {
        id: GATE_CLOSE_CLIP, label: 'Installation Machine — Close Access Gate', duration: 1100, loop: false,
        tracks: [track('offsetY', [k(0, 0), k(360, 8), k(760, 52), k(1100, -GATE_OPEN_TRAVEL)])],
    },
    {
        id: CARGO_REMOVE_CLIP, label: 'Processed Cargo — Remove from Machine', duration: 900, loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(900, -CARGO_DOCK_TRAVEL.x)]),
            track('offsetY', [k(0, 0), k(260, 7), k(580, 42), k(900, -CARGO_DOCK_TRAVEL.y)]),
        ],
    },
]);

function compoundEntities(id, anchor, children) {
    return children.map((child) => ({
        definition: child.definition,
        id: `${id}--${child.key}`,
        position: { x: anchor.x + child.offset.x, y: anchor.y + child.offset.y },
        initialState: child.initialState,
    }));
}

const compoundDefinition = (id, label, children) => ({ id, label, children: structuredClone(children) });
const compoundInstance = (id, definitionId, anchor, children) => ({
    id, definitionId, anchor: { ...anchor }, childIds: children.map((child) => `${id}--${child.key}`),
});

const motion = (targetTag, motionClip, { slot = 'ambient', hold = true, resume = true } = {}) => ({
    system: 'motion', targetTag, motionClip, slot, hold, resume,
});
const motionId = (targetId, motionClip, { slot = 'ambient', hold = true, resume = true } = {}) => ({
    system: 'motion', targetId, motionClip, slot, hold, resume,
});
const commit = (targetTag, slot) => ({
    system: 'spatial', effect: 'commit-motion-translation', targetTag, slot,
});
const activationImpulse = () => ({
    system: 'manaic', effect: MACHINE_ACTIVATION_PROFILE,
    positionEntity: `${WORKSHOP_CARGO_ID}--core`,
    params: { magnitude: 0.82, direction: { x: 1, y: 0 } },
});

function installationBindings() {
    return [
        { event: MACHINE_IDLE_EVENT, cooldownMs: 0, responses: [motionId(INSTALLATION_ACTUATOR_ID, MACHINE_IDLE_CLIP, { hold: false, resume: false })] },
        { event: CARGO_POSITION_EVENT, cooldownMs: 0, responses: [motion(CARGO_HANDOFF_PART_TAG, CARGO_DOCK_CLIP, { slot: 'transient' })] },
        { event: CARGO_POSITION_INTERRUPT_EVENT, cooldownMs: 0, responses: [commit(CARGO_HANDOFF_PART_TAG, 'transient')] },
        { event: CARGO_POSITION_ARRIVE_EVENT, cooldownMs: 0, responses: [commit(CARGO_HANDOFF_PART_TAG, 'transient')] },
        {
            event: MACHINE_INSTALL_EVENT, cooldownMs: 0,
            responses: [
                motion(INSTALLATION_ACTUATOR_TAG, MACHINE_ACTIVATE_CLIP),
                motion(INSTALLATION_GATE_TAG, GATE_OPEN_CLIP),
                activationImpulse(),
            ],
        },
        {
            event: MACHINE_ACTIVATION_INTERRUPT_EVENT, cooldownMs: 0,
            responses: [commit(INSTALLATION_ACTUATOR_TAG, 'ambient'), commit(INSTALLATION_GATE_TAG, 'ambient')],
        },
        {
            event: MACHINE_ACTIVATION_RESUME_EVENT, cooldownMs: 0,
            responses: [motion(INSTALLATION_ACTUATOR_TAG, MACHINE_ACTIVATE_CLIP), motion(INSTALLATION_GATE_TAG, GATE_OPEN_CLIP)],
        },
        {
            event: MACHINE_ACTIVATION_ARRIVE_EVENT, cooldownMs: 0,
            responses: [commit(INSTALLATION_ACTUATOR_TAG, 'ambient'), commit(INSTALLATION_GATE_TAG, 'ambient')],
        },
        {
            event: MACHINE_REMOVE_EVENT, cooldownMs: 0,
            responses: [
                motion(INSTALLATION_ACTUATOR_TAG, MACHINE_SETTLE_CLIP, { resume: false }),
                motion(INSTALLATION_GATE_TAG, GATE_CLOSE_CLIP, { resume: false }),
                motion(CARGO_HANDOFF_PART_TAG, CARGO_REMOVE_CLIP, { slot: 'transient', resume: false }),
            ],
        },
        {
            event: MACHINE_REMOVE_ARRIVE_EVENT, cooldownMs: 0,
            responses: [
                commit(INSTALLATION_ACTUATOR_TAG, 'ambient'),
                commit(INSTALLATION_GATE_TAG, 'ambient'),
                commit(CARGO_HANDOFF_PART_TAG, 'transient'),
            ],
        },
    ];
}

function installationMoveNetwork() {
    return {
        id: INSTALLATION_MOVE_NETWORK_ID,
        label: 'Processed Cargo Installation Sequence v1',
        subject: { compoundId: WORKSHOP_CARGO_ID },
        initialMoveId: INSTALLATION_IDLE_MOVE_ID,
        moves: [
            {
                id: INSTALLATION_IDLE_MOVE_ID, label: 'Machine Ready', kind: 'bounded',
                performance: { sceneEvent: MACHINE_IDLE_EVENT },
                entry: 'machine ready', exit: 'cargo may be positioned',
                phaseSource: { entityId: INSTALLATION_ACTUATOR_ID, slot: 'ambient', motionClipId: MACHINE_IDLE_CLIP },
                phaseWindow: { entryEnd: 0.2, exitStart: 0.8 },
            },
            {
                id: CARGO_POSITION_MOVE_ID, label: 'Position Processed Cargo', kind: 'bounded',
                performance: { sceneEvent: CARGO_POSITION_EVENT },
                entry: 'cargo independent at destination', exit: 'cargo aligned in machine',
                phaseSource: { entityId: `${WORKSHOP_CARGO_ID}--core`, slot: 'transient', motionClipId: CARGO_DOCK_CLIP },
                phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
            },
            {
                id: MACHINE_INSTALL_MOVE_ID, label: 'Install and Activate', kind: 'bounded',
                performance: { sceneEvent: MACHINE_INSTALL_EVENT },
                entry: 'cargo aligned; explicit install requested', exit: 'access gate open',
                phaseSource: { entityId: `${INSTALLATION_GATE_ID}--shutter-top`, slot: 'ambient', motionClipId: GATE_OPEN_CLIP },
                phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
            },
            {
                id: MACHINE_REMOVE_MOVE_ID, label: 'Deactivate and Remove Cargo', kind: 'bounded',
                performance: { sceneEvent: MACHINE_REMOVE_EVENT },
                entry: 'machine activated', exit: 'cargo independent; gate closed',
                phaseSource: { entityId: `${WORKSHOP_CARGO_ID}--core`, slot: 'transient', motionClipId: CARGO_REMOVE_CLIP },
                phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
            },
        ],
        links: [
            { from: INSTALLATION_IDLE_MOVE_ID, to: CARGO_POSITION_MOVE_ID, compatibility: 'clean' },
            {
                from: CARGO_POSITION_MOVE_ID, to: CARGO_POSITION_MOVE_ID, compatibility: 'clean',
                phaseCompatibility: { entering: 'invalid', active: 'invalid', exiting: 'invalid', complete: 'clean' },
            },
            {
                from: CARGO_POSITION_MOVE_ID, to: MACHINE_INSTALL_MOVE_ID, compatibility: 'clean',
                phaseCompatibility: { entering: 'invalid', active: 'invalid', exiting: 'invalid', complete: 'clean' },
            },
            {
                from: MACHINE_INSTALL_MOVE_ID, to: MACHINE_REMOVE_MOVE_ID, compatibility: 'clean',
                phaseCompatibility: { entering: 'invalid', active: 'invalid', exiting: 'invalid', complete: 'clean' },
            },
            {
                from: MACHINE_REMOVE_MOVE_ID, to: CARGO_POSITION_MOVE_ID, compatibility: 'clean',
                phaseCompatibility: { entering: 'invalid', active: 'invalid', exiting: 'invalid', complete: 'clean' },
            },
        ],
        routes: [{
            id: 'processed-cargo-installation-cycle-v1',
            label: 'Install → use → remove → reinstall',
            moveIds: [CARGO_POSITION_MOVE_ID, MACHINE_INSTALL_MOVE_ID, MACHINE_REMOVE_MOVE_ID, CARGO_POSITION_MOVE_ID, MACHINE_INSTALL_MOVE_ID],
        }],
    };
}

export function createProcessedCargoInstallationMapData() {
    const map = createOutflowThirdMechanismMapData();
    map.sceneId = PROCESSED_CARGO_INSTALLATION_SCENE_ID;
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: PROCESSED_CARGO_INSTALLATION_SCENE_ID,
        label: 'Processed Cargo Installation / Machine Activation v1',
        map: PROCESSED_CARGO_INSTALLATION_SCENE_ID,
        bindings: [...map.sceneDefinition.bindings, ...installationBindings()],
    };
    // Preserve MapSerializer's canonical field order so the authored seed is
    // already byte-shaped exactly like save/reload output.
    const compounds = map.compounds;
    delete map.compounds;
    map.moveNetworkDefinition = installationMoveNetwork();
    map.compounds = compounds;

    map.entities.push(
        {
            definition: 'surface-polished-metal', id: INSTALLATION_MACHINE_SURFACE_ID,
            position: { x: INSTALLATION_MACHINE_ANCHOR.x, y: INSTALLATION_MACHINE_ANCHOR.y + 91 }, initialState: 'ON',
            params: {
                definitionId: 'polished-metal', width: 158, height: 24,
                reflectivity: 0.21, roughness: 0.68, reflectionOpacity: null,
                distortionAmplitude: null, imageReflection: false, planarReflection: false, depth: 1,
                manaicSurfaceResponse: {
                    id: `${INSTALLATION_MACHINE_SURFACE_ID}:activation-v1`, enabled: true,
                    kinds: ['processed-cargo-machine-activation'], property: 'reflectivity',
                    peakContribution: 0.13, durationMs: 760,
                },
            },
        },
        {
            definition: 'surface-polished-metal', id: INSTALLATION_GATE_SURFACE_ID,
            position: { x: INSTALLATION_GATE_ANCHOR.x, y: INSTALLATION_GATE_ANCHOR.y + 80 }, initialState: 'ON',
            params: {
                definitionId: 'polished-metal', width: 154, height: 22,
                reflectivity: 0.18, roughness: 0.72, reflectionOpacity: null,
                distortionAmplitude: null, imageReflection: false, planarReflection: false, depth: 1,
                manaicSurfaceResponse: {
                    id: `${INSTALLATION_GATE_SURFACE_ID}:activation-v1`, enabled: true,
                    kinds: ['processed-cargo-machine-activation'], property: 'reflectivity',
                    peakContribution: 0.1, durationMs: 720,
                },
            },
        },
        {
            definition: 'light', id: INSTALLATION_STATUS_LIGHT_ID,
            position: { x: INSTALLATION_MACHINE_ANCHOR.x, y: INSTALLATION_MACHINE_ANCHOR.y - 16 }, initialState: 'ON',
            params: {
                lightType: 'point',
                colorInfluence: { coolness: 0.08, lightness: 0.02, saturation: -0.1 },
                intensity: 0.1, range: 112, depthReach: null, flicker: false,
                manaicLightResponse: {
                    id: `${INSTALLATION_STATUS_LIGHT_ID}:activation-v1`, enabled: true,
                    kinds: ['processed-cargo-machine-activation'], intensityScale: 0.9,
                    durationMs: 620,
                    colorInfluence: { coolness: 0.24, lightness: 0.08, saturation: -0.04 },
                },
            },
        },
        {
            definition: 'light', id: INSTALLATION_WORK_LIGHT_ID,
            position: { x: INSTALLATION_GATE_ANCHOR.x + 92, y: INSTALLATION_GATE_ANCHOR.y }, initialState: 'ON',
            params: {
                lightType: 'point',
                colorInfluence: { coolness: -0.02, lightness: 0.015, saturation: -0.12 },
                intensity: 0.08, range: 142, depthReach: null, flicker: false,
                manaicLightResponse: {
                    id: `${INSTALLATION_WORK_LIGHT_ID}:activation-v1`, enabled: true,
                    kinds: ['processed-cargo-machine-activation'], intensityScale: 1.1,
                    durationMs: 820,
                    colorInfluence: { coolness: 0.14, lightness: 0.1, saturation: -0.06 },
                },
            },
        },
        ...compoundEntities(INSTALLATION_MACHINE_ID, INSTALLATION_MACHINE_ANCHOR, MACHINE_CHILDREN),
        ...compoundEntities(INSTALLATION_GATE_ID, INSTALLATION_GATE_ANCHOR, GATE_CHILDREN),
    );

    map.compoundDefinitions.push(
        compoundDefinition(INSTALLATION_MACHINE_DEFINITION_ID, 'Processed Cargo Gate Controller', MACHINE_CHILDREN),
        compoundDefinition(INSTALLATION_GATE_DEFINITION_ID, 'Workshop Access Gate', GATE_CHILDREN),
    );
    map.compounds.push(
        compoundInstance(INSTALLATION_MACHINE_ID, INSTALLATION_MACHINE_DEFINITION_ID, INSTALLATION_MACHINE_ANCHOR, MACHINE_CHILDREN),
        compoundInstance(INSTALLATION_GATE_ID, INSTALLATION_GATE_DEFINITION_ID, INSTALLATION_GATE_ANCHOR, GATE_CHILDREN),
    );
    map.motionClips.push(...structuredClone(INSTALLATION_CLIPS));
    map.particleDefinitions.push({
        id: 'processed-cargo-machine-contact', label: 'Processed Cargo Machine — restrained contact trace',
        space: 'world', shape: 'point', shapeSize: { width: 0, height: 0 },
        screenArea: { x: 0, y: 0, width: 1, height: 0.05 },
        emission: { mode: 'burst', rate: 10, burstCount: 6 }, previewSeed: null,
        maxParticles: 6, lifetimeMs: [180, 340], speed: [20, 50], angleDeg: [-130, -50],
        size: [1.1, 2], gravity: { x: 0, y: 70 }, visualDepth: 5, depthJitter: 0,
        color: { base: 'cyan', influence: { saturation: -0.3, lightness: 0.06 } },
        opacityStops: [{ t: 0, value: 0.68 }, { t: 1, value: 0 }],
        scaleStops: [{ t: 0, value: 1 }, { t: 1, value: 0.42 }],
        emissive: true, blend: 'additive', renderShape: 'circle', assetId: null,
    });
    map.manaicDefinition.impulseProfiles.push({
        id: MACHINE_ACTIVATION_PROFILE, kind: 'processed-cargo-machine-activation',
        magnitudeScale: 1, radius: 380, deliveryMode: 'instant',
    });
    map.manaicDefinition.particleResponses.push({
        id: 'processed-cargo-machine-particles-v1', kind: 'processed-cargo-machine-activation',
        definitionId: 'processed-cargo-machine-contact', speedScale: 0.11, enabled: true,
    });
    return map;
}

export const getInstallationMachinePartIds = () =>
    MACHINE_CHILDREN.map((child) => `${INSTALLATION_MACHINE_ID}--${child.key}`);
export const getInstallationGatePartIds = () =>
    GATE_CHILDREN.map((child) => `${INSTALLATION_GATE_ID}--${child.key}`);
export const getInstallationGateMovingPartIds = () =>
    GATE_CHILDREN.filter((child) => ['installation-gate-shutter', 'installation-gate-window'].includes(child.definition))
        .map((child) => `${INSTALLATION_GATE_ID}--${child.key}`);
