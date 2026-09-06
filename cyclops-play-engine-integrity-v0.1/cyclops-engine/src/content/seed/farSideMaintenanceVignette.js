// Far-Side Maintenance / Delivery v1 — Access Enables Work.
//
// The actual processed-cargo controller opens the actual access gate. The
// existing inspection trolley crosses, the gate closes behind it, and the
// trolley explicitly calibrates one ordinary far-side relay before the same
// cargo cause reopens the return passage. This is finite authored composition,
// not a capability, objective, condition, area or navigation runtime.

import {
    createOpenGateTraversalMapData,
    OPEN_GATE_TRAVELLER_ID,
    OPEN_GATE_TRAVELLER_CORE_ID,
    TRAVELLER_CROSS_EVENT,
    TRAVELLER_CROSS_CLIP,
    CARGO_REPOSITION_EVENT,
    CARGO_REPOSITION_CLIP,
    MACHINE_REINSTALL_EVENT,
    GATE_REOPEN_CLIP,
    TRAVELLER_RETURN_EVENT,
    TRAVELLER_RETURN_CLIP,
    TRAVELLER_FAR_POSITION,
    GATE_CLOSED_MOVE_ID,
    GATE_CARGO_POSITION_MOVE_ID,
    GATE_INSTALL_MOVE_ID,
    TRAVELLER_CROSS_MOVE_ID,
    GATE_REMOVE_MOVE_ID,
    GATE_CARGO_REPOSITION_MOVE_ID,
    GATE_REINSTALL_MOVE_ID,
    TRAVELLER_RETURN_MOVE_ID,
} from './openGateTraversalVignette.js?v=open-gate-traversal-v1-1';
import {
    CARGO_POSITION_EVENT,
    CARGO_DOCK_CLIP,
    MACHINE_INSTALL_EVENT,
    GATE_OPEN_CLIP,
    MACHINE_REMOVE_EVENT,
    CARGO_REMOVE_CLIP,
    INSTALLATION_GATE_ID,
} from './processedCargoInstallationVignette.js?v=processed-cargo-installation-v1-1';
import { WORKSHOP_CARGO_ID } from './workshopHoistVignette.js?v=workshop-hoist-v1-1';
import { OPEN_GATE_TRAVELLER_TAG } from '../openGateTravellerContent.js';
import {
    FAR_SIDE_SERVICE_ACTUATOR_TAG,
} from '../farSideServiceContent.js';

export const FAR_SIDE_MAINTENANCE_SCENE_ID = 'far-side-maintenance-delivery-v1';
export const FAR_SIDE_SERVICE_TARGET_ID = 'far-side-calibration-relay';
export const FAR_SIDE_SERVICE_DEFINITION_ID = 'far-side-calibration-relay-v1';
export const FAR_SIDE_SERVICE_CORE_ID = `${FAR_SIDE_SERVICE_TARGET_ID}--core`;
export const FAR_SIDE_SERVICE_LIGHT_ID = `${FAR_SIDE_SERVICE_TARGET_ID}--work-light`;
export const FAR_SIDE_SERVICE_SURFACE_ID = `${FAR_SIDE_SERVICE_TARGET_ID}--service-bed`;

export const FAR_SIDE_APPROACH_EVENT = 'far-side.trolley.approach';
export const FAR_SIDE_APPROACH_INTERRUPT_EVENT = 'far-side.trolley.approach-interrupt';
export const FAR_SIDE_APPROACH_RESUME_EVENT = 'far-side.trolley.approach-resume';
export const FAR_SIDE_APPROACH_ARRIVE_EVENT = 'far-side.trolley.approach-arrive';
export const FAR_SIDE_SERVICE_EVENT = 'far-side.service';
export const FAR_SIDE_SERVICE_INTERRUPT_EVENT = 'far-side.service-interrupt';
export const FAR_SIDE_SERVICE_RESUME_EVENT = 'far-side.service-resume';
export const FAR_SIDE_SERVICE_COMPLETE_EVENT = 'far-side.service-complete';
export const FAR_SIDE_DEPART_EVENT = 'far-side.trolley.depart';
export const FAR_SIDE_DEPART_ARRIVE_EVENT = 'far-side.trolley.depart-arrive';

export const FAR_SIDE_APPROACH_CLIP = 'far-side-trolley-approach-relay';
export const FAR_SIDE_SERVICE_CLIP = 'far-side-relay-calibrate';
export const FAR_SIDE_DEPART_CLIP = 'far-side-trolley-depart-relay';
export const FAR_SIDE_SERVICE_PROFILE = 'far-side-relay-calibration-v1';

export const FAR_SIDE_MOVE_NETWORK_ID = 'far-side-access-enables-work-v1';
export const FAR_SIDE_APPROACH_MOVE_ID = 'far-side-approach';
export const FAR_SIDE_APPROACH_INTERRUPT_MOVE_ID = 'far-side-approach-interrupt';
export const FAR_SIDE_APPROACH_RESUME_MOVE_ID = 'far-side-approach-resume';
export const FAR_SIDE_SERVICE_MOVE_ID = 'far-side-service';
export const FAR_SIDE_SERVICE_INTERRUPT_MOVE_ID = 'far-side-service-interrupt';
export const FAR_SIDE_SERVICE_RESUME_MOVE_ID = 'far-side-service-resume';
export const FAR_SIDE_DEPART_MOVE_ID = 'far-side-depart';

export const FAR_SIDE_SERVICE_ANCHOR = Object.freeze({ x: 580, y: 200 });
export const FAR_SIDE_WORK_POSITION = Object.freeze({ x: 580, y: 290 });
export const FAR_SIDE_APPROACH_TRAVEL = Object.freeze({
    x: FAR_SIDE_WORK_POSITION.x - TRAVELLER_FAR_POSITION.x,
    y: FAR_SIDE_WORK_POSITION.y - TRAVELLER_FAR_POSITION.y,
});

const TARGET_CHILDREN = Object.freeze([
    { key: 'base', definition: 'far-side-relay-base', offset: { x: 0, y: 67 }, initialState: 'ON' },
    { key: 'post-left', definition: 'far-side-relay-post', offset: { x: -47, y: 18 }, initialState: 'ON' },
    { key: 'post-right', definition: 'far-side-relay-post', offset: { x: 47, y: 18 }, initialState: 'ON' },
    { key: 'lintel', definition: 'far-side-relay-lintel', offset: { x: 0, y: -31 }, initialState: 'ON' },
    { key: 'core', definition: 'far-side-relay-core', offset: { x: 0, y: 17 }, initialState: 'ON' },
    { key: 'vane', definition: 'far-side-relay-vane', offset: { x: 0, y: 17 }, initialState: 'ON' },
    { key: 'lens', definition: 'far-side-relay-lens', offset: { x: 0, y: -31 }, initialState: 'ON' },
    {
        key: 'service-bed', definition: 'surface-polished-metal', offset: { x: 0, y: 78 }, initialState: 'ON',
        params: {
            definitionId: 'polished-metal', width: 138, height: 20,
            reflectivity: 0.2, roughness: 0.7, reflectionOpacity: null,
            distortionAmplitude: null, imageReflection: false,
            planarReflection: false, depth: 1,
            manaicSurfaceResponse: {
                id: `${FAR_SIDE_SERVICE_SURFACE_ID}:calibration-v1`, enabled: true,
                kinds: ['far-side-relay-calibration'], property: 'reflectivity',
                peakContribution: 0.16, durationMs: 900,
            },
        },
    },
    {
        key: 'work-light', definition: 'light', offset: { x: 0, y: -31 }, initialState: 'ON',
        params: {
            lightType: 'point',
            colorInfluence: { coolness: 0.16, lightness: -0.02, saturation: -0.22 },
            intensity: 0.06, range: 126, depthReach: null, flicker: false,
            manaicLightResponse: {
                id: `${FAR_SIDE_SERVICE_LIGHT_ID}:calibration-v1`, enabled: true,
                kinds: ['far-side-relay-calibration'], intensityScale: 1.1,
                durationMs: 920,
                colorInfluence: { coolness: 0.22, lightness: 0.09, saturation: -0.04 },
            },
        },
    },
]);

// Reusable authored arrangement. The relay remains ordinary geometry plus
// existing Surface/Light receiver data; each creation supplies its own
// explicit Scene meaning and identifiers.
export const FAR_SIDE_SERVICE_CHILDREN = TARGET_CHILDREN;

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const FAR_SIDE_CLIPS = Object.freeze([
    {
        id: FAR_SIDE_APPROACH_CLIP,
        label: 'Inspection Trolley — Approach Far-Side Relay',
        duration: 1050,
        loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(420, -9), k(1050, FAR_SIDE_APPROACH_TRAVEL.x)]),
            track('offsetY', [k(0, 0), k(520, -22), k(1050, FAR_SIDE_APPROACH_TRAVEL.y)]),
            track('brightness', [k(0, 1), k(1050, 1.04)]),
        ],
    },
    {
        id: FAR_SIDE_SERVICE_CLIP,
        label: 'Far-Side Relay — Explicit Calibration',
        duration: 1250,
        loop: false,
        tracks: [
            track('offsetY', [k(0, 0), k(430, -3), k(850, -7), k(1250, -9)]),
            track('rotation', [k(0, 0), k(430, 0.45), k(850, 1.08), k(1250, 1.57)]),
            track('brightness', [k(0, 1), k(360, 1.22), k(820, 1.13), k(1250, 1.08)]),
        ],
    },
    {
        id: FAR_SIDE_DEPART_CLIP,
        label: 'Inspection Trolley — Leave Far-Side Relay',
        duration: 980,
        loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(420, 10), k(980, -FAR_SIDE_APPROACH_TRAVEL.x)]),
            track('offsetY', [k(0, 0), k(470, 24), k(980, -FAR_SIDE_APPROACH_TRAVEL.y)]),
        ],
    },
]);

const motion = (targetTag, motionClip, { slot = 'transient', hold = true, resume = true } = {}) => ({
    system: 'motion', targetTag, motionClip, slot, hold, resume,
});
const commit = (targetTag, slot = 'transient') => ({
    system: 'spatial', effect: 'commit-motion-translation', targetTag, slot,
});
const serviceImpulse = () => ({
    system: 'manaic', effect: FAR_SIDE_SERVICE_PROFILE,
    positionEntity: FAR_SIDE_SERVICE_CORE_ID,
    params: { magnitude: 0.8, direction: { x: 0, y: -1 } },
});

function farSideBindings() {
    return [
        { event: FAR_SIDE_APPROACH_EVENT, cooldownMs: 0, responses: [motion(OPEN_GATE_TRAVELLER_TAG, FAR_SIDE_APPROACH_CLIP)] },
        { event: FAR_SIDE_APPROACH_INTERRUPT_EVENT, cooldownMs: 0, responses: [commit(OPEN_GATE_TRAVELLER_TAG)] },
        { event: FAR_SIDE_APPROACH_RESUME_EVENT, cooldownMs: 0, responses: [motion(OPEN_GATE_TRAVELLER_TAG, FAR_SIDE_APPROACH_CLIP)] },
        { event: FAR_SIDE_APPROACH_ARRIVE_EVENT, cooldownMs: 0, responses: [commit(OPEN_GATE_TRAVELLER_TAG)] },
        {
            event: FAR_SIDE_SERVICE_EVENT,
            cooldownMs: 0,
            responses: [motion(FAR_SIDE_SERVICE_ACTUATOR_TAG, FAR_SIDE_SERVICE_CLIP, { slot: 'ambient' }), serviceImpulse()],
        },
        { event: FAR_SIDE_SERVICE_INTERRUPT_EVENT, cooldownMs: 0, responses: [commit(FAR_SIDE_SERVICE_ACTUATOR_TAG, 'ambient')] },
        { event: FAR_SIDE_SERVICE_RESUME_EVENT, cooldownMs: 0, responses: [motion(FAR_SIDE_SERVICE_ACTUATOR_TAG, FAR_SIDE_SERVICE_CLIP, { slot: 'ambient' })] },
        { event: FAR_SIDE_SERVICE_COMPLETE_EVENT, cooldownMs: 0, responses: [commit(FAR_SIDE_SERVICE_ACTUATOR_TAG, 'ambient')] },
        { event: FAR_SIDE_DEPART_EVENT, cooldownMs: 0, responses: [motion(OPEN_GATE_TRAVELLER_TAG, FAR_SIDE_DEPART_CLIP, { resume: false })] },
        { event: FAR_SIDE_DEPART_ARRIVE_EVENT, cooldownMs: 0, responses: [commit(OPEN_GATE_TRAVELLER_TAG)] },
    ];
}

const completeOnly = Object.freeze({ entering: 'invalid', active: 'invalid', exiting: 'invalid', complete: 'clean' });
const completeLink = (from, to) => ({ from, to, compatibility: 'clean', phaseCompatibility: { ...completeOnly } });
const interruptLink = (from, to) => ({
    from, to, compatibility: 'workable',
    phaseCompatibility: { entering: 'workable', active: 'workable', exiting: 'workable', complete: 'invalid' },
});
const move = (id, label, sceneEvent, entityId, motionClipId, entry, exit, slot = 'transient') => ({
    id, label, kind: 'bounded', performance: { sceneEvent }, entry, exit,
    phaseSource: { entityId, slot, motionClipId },
    phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
});

function farSideMoveNetwork() {
    const cargoCoreId = `${WORKSHOP_CARGO_ID}--core`;
    const gateTopId = `${INSTALLATION_GATE_ID}--shutter-top`;
    return {
        id: FAR_SIDE_MOVE_NETWORK_ID,
        label: 'Far-Side Access Enables Work v1',
        subject: { compoundId: OPEN_GATE_TRAVELLER_ID },
        initialMoveId: GATE_CLOSED_MOVE_ID,
        moves: [
            move(GATE_CLOSED_MOVE_ID, 'Wait — Gate Closed', 'gate.traveller.wait', OPEN_GATE_TRAVELLER_CORE_ID, 'open-gate-traveller-wait', 'traveller near-side; target dormant', 'cargo may enable access'),
            move(GATE_CARGO_POSITION_MOVE_ID, 'Position Cargo at Controller', CARGO_POSITION_EVENT, cargoCoreId, CARGO_DOCK_CLIP, 'passage unavailable', 'cargo aligned'),
            move(GATE_INSTALL_MOVE_ID, 'Install Cargo and Open Gate', MACHINE_INSTALL_EVENT, gateTopId, GATE_OPEN_CLIP, 'cargo aligned', 'gate open; crossing available'),
            move(TRAVELLER_CROSS_MOVE_ID, 'Cross Open Gate', TRAVELLER_CROSS_EVENT, OPEN_GATE_TRAVELLER_CORE_ID, TRAVELLER_CROSS_CLIP, 'gate open', 'traveller committed far-side'),
            move(GATE_REMOVE_MOVE_ID, 'Remove Cargo and Close Gate', MACHINE_REMOVE_EVENT, cargoCoreId, CARGO_REMOVE_CLIP, 'traveller clear', 'gate closed behind traveller'),
            move(FAR_SIDE_APPROACH_MOVE_ID, 'Approach Far-Side Relay', FAR_SIDE_APPROACH_EVENT, OPEN_GATE_TRAVELLER_CORE_ID, FAR_SIDE_APPROACH_CLIP, 'far-side access established', 'trolley beside dormant relay'),
            move(FAR_SIDE_APPROACH_INTERRUPT_MOVE_ID, 'Interrupt Relay Approach', FAR_SIDE_APPROACH_INTERRUPT_EVENT, OPEN_GATE_TRAVELLER_CORE_ID, FAR_SIDE_APPROACH_CLIP, 'approach active', 'approach paused at committed point'),
            move(FAR_SIDE_APPROACH_RESUME_MOVE_ID, 'Resume Relay Approach', FAR_SIDE_APPROACH_RESUME_EVENT, OPEN_GATE_TRAVELLER_CORE_ID, FAR_SIDE_APPROACH_CLIP, 'approach interrupted', 'trolley beside dormant relay'),
            move(FAR_SIDE_SERVICE_MOVE_ID, 'Calibrate Far-Side Relay', FAR_SIDE_SERVICE_EVENT, FAR_SIDE_SERVICE_CORE_ID, FAR_SIDE_SERVICE_CLIP, 'arrival alone changes nothing; explicit work requested', 'relay calibrated', 'ambient'),
            move(FAR_SIDE_SERVICE_INTERRUPT_MOVE_ID, 'Interrupt Relay Calibration', FAR_SIDE_SERVICE_INTERRUPT_EVENT, FAR_SIDE_SERVICE_CORE_ID, FAR_SIDE_SERVICE_CLIP, 'calibration active', 'calibration paused', 'ambient'),
            move(FAR_SIDE_SERVICE_RESUME_MOVE_ID, 'Resume Relay Calibration', FAR_SIDE_SERVICE_RESUME_EVENT, FAR_SIDE_SERVICE_CORE_ID, FAR_SIDE_SERVICE_CLIP, 'calibration interrupted', 'relay calibrated', 'ambient'),
            move(FAR_SIDE_DEPART_MOVE_ID, 'Leave Relay for Closed Gate', FAR_SIDE_DEPART_EVENT, OPEN_GATE_TRAVELLER_CORE_ID, FAR_SIDE_DEPART_CLIP, 'work complete', 'trolley waiting far-side at closed gate'),
            move(GATE_CARGO_REPOSITION_MOVE_ID, 'Reposition Same Cargo', CARGO_REPOSITION_EVENT, cargoCoreId, CARGO_REPOSITION_CLIP, 'return unavailable', 'same cargo aligned again'),
            move(GATE_REINSTALL_MOVE_ID, 'Reinstall Cargo and Reopen Gate', MACHINE_REINSTALL_EVENT, gateTopId, GATE_REOPEN_CLIP, 'same cargo explicitly reinstalled', 'return passage available'),
            move(TRAVELLER_RETURN_MOVE_ID, 'Return Through Reopened Gate', TRAVELLER_RETURN_EVENT, OPEN_GATE_TRAVELLER_CORE_ID, TRAVELLER_RETURN_CLIP, 'gate reopened', 'traveller returned near-side'),
        ],
        links: [
            completeLink(GATE_CLOSED_MOVE_ID, GATE_CARGO_POSITION_MOVE_ID),
            completeLink(GATE_CARGO_POSITION_MOVE_ID, GATE_CARGO_POSITION_MOVE_ID),
            completeLink(GATE_CARGO_POSITION_MOVE_ID, GATE_INSTALL_MOVE_ID),
            completeLink(GATE_INSTALL_MOVE_ID, TRAVELLER_CROSS_MOVE_ID),
            completeLink(TRAVELLER_CROSS_MOVE_ID, TRAVELLER_CROSS_MOVE_ID),
            completeLink(TRAVELLER_CROSS_MOVE_ID, GATE_REMOVE_MOVE_ID),
            completeLink(GATE_REMOVE_MOVE_ID, FAR_SIDE_APPROACH_MOVE_ID),
            interruptLink(FAR_SIDE_APPROACH_MOVE_ID, FAR_SIDE_APPROACH_INTERRUPT_MOVE_ID),
            completeLink(FAR_SIDE_APPROACH_INTERRUPT_MOVE_ID, FAR_SIDE_APPROACH_RESUME_MOVE_ID),
            interruptLink(FAR_SIDE_APPROACH_RESUME_MOVE_ID, FAR_SIDE_APPROACH_INTERRUPT_MOVE_ID),
            completeLink(FAR_SIDE_APPROACH_MOVE_ID, FAR_SIDE_SERVICE_MOVE_ID),
            completeLink(FAR_SIDE_APPROACH_RESUME_MOVE_ID, FAR_SIDE_SERVICE_MOVE_ID),
            interruptLink(FAR_SIDE_SERVICE_MOVE_ID, FAR_SIDE_SERVICE_INTERRUPT_MOVE_ID),
            completeLink(FAR_SIDE_SERVICE_INTERRUPT_MOVE_ID, FAR_SIDE_SERVICE_RESUME_MOVE_ID),
            interruptLink(FAR_SIDE_SERVICE_RESUME_MOVE_ID, FAR_SIDE_SERVICE_INTERRUPT_MOVE_ID),
            completeLink(FAR_SIDE_SERVICE_MOVE_ID, FAR_SIDE_DEPART_MOVE_ID),
            completeLink(FAR_SIDE_SERVICE_RESUME_MOVE_ID, FAR_SIDE_DEPART_MOVE_ID),
            completeLink(FAR_SIDE_DEPART_MOVE_ID, GATE_CARGO_REPOSITION_MOVE_ID),
            completeLink(GATE_CARGO_REPOSITION_MOVE_ID, GATE_CARGO_REPOSITION_MOVE_ID),
            completeLink(GATE_CARGO_REPOSITION_MOVE_ID, GATE_REINSTALL_MOVE_ID),
            completeLink(GATE_REINSTALL_MOVE_ID, TRAVELLER_RETURN_MOVE_ID),
        ],
        routes: [{
            id: 'far-side-access-work-return-v1',
            label: 'Enable access → cross → isolate → work → reopen → return',
            moveIds: [
                GATE_CARGO_POSITION_MOVE_ID, GATE_INSTALL_MOVE_ID,
                TRAVELLER_CROSS_MOVE_ID, GATE_REMOVE_MOVE_ID,
                FAR_SIDE_APPROACH_MOVE_ID, FAR_SIDE_APPROACH_INTERRUPT_MOVE_ID,
                FAR_SIDE_APPROACH_RESUME_MOVE_ID, FAR_SIDE_SERVICE_MOVE_ID,
                FAR_SIDE_SERVICE_INTERRUPT_MOVE_ID, FAR_SIDE_SERVICE_RESUME_MOVE_ID,
                FAR_SIDE_DEPART_MOVE_ID, GATE_CARGO_REPOSITION_MOVE_ID,
                GATE_REINSTALL_MOVE_ID, TRAVELLER_RETURN_MOVE_ID,
            ],
        }],
    };
}

const targetEntities = () => TARGET_CHILDREN.map((child) => ({
    definition: child.definition,
    id: `${FAR_SIDE_SERVICE_TARGET_ID}--${child.key}`,
    position: {
        x: FAR_SIDE_SERVICE_ANCHOR.x + child.offset.x,
        y: FAR_SIDE_SERVICE_ANCHOR.y + child.offset.y,
    },
    initialState: child.initialState,
    ...(child.params ? { params: structuredClone(child.params) } : {}),
}));

export function createFarSideMaintenanceMapData() {
    const map = createOpenGateTraversalMapData();
    map.sceneId = FAR_SIDE_MAINTENANCE_SCENE_ID;
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: FAR_SIDE_MAINTENANCE_SCENE_ID,
        label: 'Far-Side Maintenance / Delivery v1 — Access Enables Work',
        map: FAR_SIDE_MAINTENANCE_SCENE_ID,
        bindings: [...map.sceneDefinition.bindings, ...farSideBindings()],
    };
    map.moveNetworkDefinition = farSideMoveNetwork();
    map.entities.push(...targetEntities());
    map.compoundDefinitions.push({
        id: FAR_SIDE_SERVICE_DEFINITION_ID,
        label: 'Far-Side Calibration Relay',
        children: structuredClone(TARGET_CHILDREN),
    });
    map.compounds.push({
        id: FAR_SIDE_SERVICE_TARGET_ID,
        definitionId: FAR_SIDE_SERVICE_DEFINITION_ID,
        anchor: { ...FAR_SIDE_SERVICE_ANCHOR },
        childIds: TARGET_CHILDREN.map((child) => `${FAR_SIDE_SERVICE_TARGET_ID}--${child.key}`),
    });
    map.motionClips.push(...structuredClone(FAR_SIDE_CLIPS));
    map.particleDefinitions.push({
        id: 'far-side-relay-calibration-trace',
        label: 'Far-Side Relay — restrained calibration trace',
        space: 'world', shape: 'point', shapeSize: { width: 0, height: 0 },
        screenArea: { x: 0, y: 0, width: 1, height: 0.05 },
        emission: { mode: 'burst', rate: 8, burstCount: 5 }, previewSeed: null,
        maxParticles: 5, lifetimeMs: [220, 430], speed: [14, 34], angleDeg: [-145, -35],
        size: [1, 1.8], gravity: { x: 0, y: 42 }, visualDepth: 7, depthJitter: 0,
        color: { base: 'cyan', influence: { saturation: -0.25, lightness: 0.08 } },
        opacityStops: [{ t: 0, value: 0.64 }, { t: 1, value: 0 }],
        scaleStops: [{ t: 0, value: 1 }, { t: 1, value: 0.5 }],
        emissive: true, blend: 'additive', renderShape: 'circle', assetId: null,
    });
    map.manaicDefinition.impulseProfiles.push({
        id: FAR_SIDE_SERVICE_PROFILE,
        kind: 'far-side-relay-calibration',
        magnitudeScale: 1,
        radius: 210,
        deliveryMode: 'instant',
    });
    map.manaicDefinition.particleResponses.push({
        id: 'far-side-relay-calibration-particles-v1',
        kind: 'far-side-relay-calibration',
        definitionId: 'far-side-relay-calibration-trace',
        speedScale: 0.1,
        enabled: true,
    });
    return map;
}

export const getFarSideServiceTargetPartIds = () =>
    TARGET_CHILDREN.map((child) => `${FAR_SIDE_SERVICE_TARGET_ID}--${child.key}`);

export const getFarSideServiceActuatorPartIds = () =>
    TARGET_CHILDREN.filter((child) => ['far-side-relay-core', 'far-side-relay-vane'].includes(child.definition))
        .map((child) => `${FAR_SIDE_SERVICE_TARGET_ID}--${child.key}`);
