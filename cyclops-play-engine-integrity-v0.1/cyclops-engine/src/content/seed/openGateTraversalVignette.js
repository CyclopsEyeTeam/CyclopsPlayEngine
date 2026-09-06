// Open Gate Traversal v1 — World Consequence.
//
// The real processed-cargo controller opens the real access gate before an
// independent inspection trolley may cross. A single authored Move Network
// expresses this one world's semantic progression; it is not a predicate,
// collision, navigation or capability engine.

import {
    createProcessedCargoInstallationMapData,
    INSTALLATION_GATE_ID,
    INSTALLATION_GATE_ANCHOR,
    CARGO_POSITION_EVENT,
    CARGO_POSITION_ARRIVE_EVENT,
    MACHINE_INSTALL_EVENT,
    MACHINE_ACTIVATION_INTERRUPT_EVENT,
    MACHINE_ACTIVATION_RESUME_EVENT,
    MACHINE_ACTIVATION_ARRIVE_EVENT,
    MACHINE_REMOVE_EVENT,
    MACHINE_REMOVE_ARRIVE_EVENT,
    CARGO_DOCK_CLIP,
    GATE_OPEN_CLIP,
    CARGO_REMOVE_CLIP,
    MACHINE_ACTIVATION_PROFILE,
} from './processedCargoInstallationVignette.js?v=processed-cargo-installation-v1-1';
import { WORKSHOP_CARGO_ID } from './workshopHoistVignette.js?v=workshop-hoist-v1-1';
import { CARGO_HANDOFF_PART_TAG } from '../cargoHandoffContent.js';
import { INSTALLATION_ACTUATOR_TAG, INSTALLATION_GATE_TAG } from '../installationMachineContent.js';
import { OPEN_GATE_TRAVELLER_TAG } from '../openGateTravellerContent.js';

export const OPEN_GATE_TRAVERSAL_SCENE_ID = 'open-gate-traversal-v1';
export const OPEN_GATE_TRAVELLER_ID = 'open-gate-inspection-trolley';
export const OPEN_GATE_TRAVELLER_DEFINITION_ID = 'open-gate-inspection-trolley-v1';
export const OPEN_GATE_TRAVELLER_CORE_ID = `${OPEN_GATE_TRAVELLER_ID}--body`;
export const OPEN_GATE_PASSAGE_SURFACE_ID = 'open-gate-passage-surface';

export const TRAVELLER_WAIT_EVENT = 'gate.traveller.wait';
export const TRAVELLER_CROSS_EVENT = 'gate.traveller.cross';
export const TRAVELLER_INTERRUPT_EVENT = 'gate.traveller.interrupt';
export const TRAVELLER_RESUME_EVENT = 'gate.traveller.resume';
export const TRAVELLER_ARRIVE_EVENT = 'gate.traveller.arrive';
export const CARGO_REPOSITION_EVENT = 'machine.cargo.reposition';
export const CARGO_REPOSITION_ARRIVE_EVENT = 'machine.cargo.reposition-arrive';
export const MACHINE_REINSTALL_EVENT = 'machine.reinstall';
export const MACHINE_REINSTALL_ARRIVE_EVENT = 'machine.reinstall-arrive';
export const TRAVELLER_RETURN_EVENT = 'gate.traveller.return';
export const TRAVELLER_RETURN_ARRIVE_EVENT = 'gate.traveller.return-arrive';

export const TRAVELLER_WAIT_CLIP = 'open-gate-traveller-wait';
export const TRAVELLER_CROSS_CLIP = 'open-gate-traveller-cross';
export const TRAVELLER_RETURN_CLIP = 'open-gate-traveller-return';
export const CARGO_REPOSITION_CLIP = 'processed-cargo-reposition-for-reinstall';
export const MACHINE_REINSTALL_CLIP = 'processed-cargo-machine-reactivate';
export const GATE_REOPEN_CLIP = 'processed-cargo-gate-reopen';

export const OPEN_GATE_MOVE_NETWORK_ID = 'open-gate-world-consequence-v1';
export const GATE_CLOSED_MOVE_ID = 'gate-closed-wait';
export const GATE_CARGO_POSITION_MOVE_ID = 'gate-cargo-position';
export const GATE_INSTALL_MOVE_ID = 'gate-install';
export const TRAVELLER_CROSS_MOVE_ID = 'traveller-cross';
export const GATE_REMOVE_MOVE_ID = 'gate-remove-cargo';
export const GATE_CARGO_REPOSITION_MOVE_ID = 'gate-cargo-reposition';
export const GATE_REINSTALL_MOVE_ID = 'gate-reinstall';
export const TRAVELLER_RETURN_MOVE_ID = 'traveller-return';

export const TRAVELLER_START_POSITION = Object.freeze({ x: 362, y: 350 });
export const TRAVELLER_FAR_POSITION = Object.freeze({ x: 606, y: 350 });
export const TRAVELLER_TRAVEL = Object.freeze({
    x: TRAVELLER_FAR_POSITION.x - TRAVELLER_START_POSITION.x,
    y: TRAVELLER_FAR_POSITION.y - TRAVELLER_START_POSITION.y,
});

const TRAVELLER_CHILDREN = Object.freeze([
    { key: 'body', definition: 'inspection-trolley-body', offset: { x: 0, y: 0 }, initialState: 'ON' },
    { key: 'deck', definition: 'inspection-trolley-deck', offset: { x: -3, y: -15 }, initialState: 'ON' },
    { key: 'wheel-left', definition: 'inspection-trolley-wheel', offset: { x: -19, y: 15 }, initialState: 'ON' },
    { key: 'wheel-right', definition: 'inspection-trolley-wheel', offset: { x: 19, y: 15 }, initialState: 'ON' },
    { key: 'mast', definition: 'inspection-trolley-mast', offset: { x: 7, y: -31 }, initialState: 'ON' },
    { key: 'lens', definition: 'inspection-trolley-lens', offset: { x: 7, y: -48 }, initialState: 'ON' },
    { key: 'bumper', definition: 'inspection-trolley-bumper', offset: { x: 32, y: 1 }, initialState: 'ON' },
]);

// Reusable authored arrangement. Other creations may place this same
// ordinary mechanism without importing traversal, gate or availability
// behaviour into the entity definitions themselves.
export const OPEN_GATE_TRAVELLER_CHILDREN = TRAVELLER_CHILDREN;

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const TRAVELLER_CLIPS = Object.freeze([
    {
        id: TRAVELLER_WAIT_CLIP,
        label: 'Inspection Trolley — Wait at Closed Gate',
        duration: 1,
        loop: false,
        tracks: [track('brightness', [k(0, 1), k(1, 1)])],
    },
    {
        id: TRAVELLER_CROSS_CLIP,
        label: 'Inspection Trolley — Cross Open Gate',
        duration: 1600,
        loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(420, 54), k(960, 142), k(1600, TRAVELLER_TRAVEL.x)]),
            track('offsetY', [k(0, 0), k(420, -2), k(960, 1), k(1600, 0)]),
            track('brightness', [k(0, 1), k(800, 1.08), k(1600, 1)]),
        ],
    },
    {
        id: TRAVELLER_RETURN_CLIP,
        label: 'Inspection Trolley — Return Through Reopened Gate',
        duration: 1500,
        loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(520, -82), k(1040, -174), k(1500, -TRAVELLER_TRAVEL.x)]),
            track('offsetY', [k(0, 0), k(760, -2), k(1500, 0)]),
        ],
    },
    {
        id: CARGO_REPOSITION_CLIP,
        label: 'Processed Cargo — Reposition for Gate Reopening',
        duration: 1100,
        loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(1100, 0)]),
            track('offsetY', [k(0, 0), k(260, -8), k(660, -52), k(1100, -77)]),
        ],
    },
    {
        id: MACHINE_REINSTALL_CLIP,
        label: 'Installation Machine — Reactivate',
        duration: 1200,
        loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(300, 3), k(760, 7), k(1200, 10)]),
            track('rotation', [k(0, 0), k(300, 0.35), k(760, 1.05), k(1200, 1.57)]),
            track('brightness', [k(0, 1), k(300, 1.2), k(760, 1.1), k(1200, 1.06)]),
        ],
    },
    {
        id: GATE_REOPEN_CLIP,
        label: 'Installation Machine — Reopen Access Gate',
        duration: 1300,
        loop: false,
        tracks: [
            track('offsetY', [k(0, 0), k(320, -8), k(780, -48), k(1300, -92)]),
            track('brightness', [k(0, 1), k(420, 1.08), k(1300, 1.02)]),
        ],
    },
]);

const motion = (targetTag, motionClip, { slot = 'transient', hold = true, resume = true } = {}) => ({
    system: 'motion', targetTag, motionClip, slot, hold, resume,
});
const commit = (targetTag, slot = 'transient') => ({
    system: 'spatial', effect: 'commit-motion-translation', targetTag, slot,
});
const activationImpulse = () => ({
    system: 'manaic',
    effect: MACHINE_ACTIVATION_PROFILE,
    positionEntity: `${WORKSHOP_CARGO_ID}--core`,
    params: { magnitude: 0.82, direction: { x: 1, y: 0 } },
});

function traversalBindings() {
    return [
        { event: TRAVELLER_WAIT_EVENT, cooldownMs: 0, responses: [motion(OPEN_GATE_TRAVELLER_TAG, TRAVELLER_WAIT_CLIP, { hold: false, resume: false })] },
        { event: TRAVELLER_CROSS_EVENT, cooldownMs: 0, responses: [motion(OPEN_GATE_TRAVELLER_TAG, TRAVELLER_CROSS_CLIP)] },
        { event: TRAVELLER_INTERRUPT_EVENT, cooldownMs: 0, responses: [commit(OPEN_GATE_TRAVELLER_TAG)] },
        { event: TRAVELLER_RESUME_EVENT, cooldownMs: 0, responses: [motion(OPEN_GATE_TRAVELLER_TAG, TRAVELLER_CROSS_CLIP)] },
        { event: TRAVELLER_ARRIVE_EVENT, cooldownMs: 0, responses: [commit(OPEN_GATE_TRAVELLER_TAG)] },
        { event: CARGO_REPOSITION_EVENT, cooldownMs: 0, responses: [motion(CARGO_HANDOFF_PART_TAG, CARGO_REPOSITION_CLIP)] },
        { event: CARGO_REPOSITION_ARRIVE_EVENT, cooldownMs: 0, responses: [commit(CARGO_HANDOFF_PART_TAG)] },
        {
            event: MACHINE_REINSTALL_EVENT,
            cooldownMs: 0,
            responses: [
                motion(INSTALLATION_ACTUATOR_TAG, MACHINE_REINSTALL_CLIP, { slot: 'ambient' }),
                motion(INSTALLATION_GATE_TAG, GATE_REOPEN_CLIP, { slot: 'ambient' }),
                activationImpulse(),
            ],
        },
        {
            event: MACHINE_REINSTALL_ARRIVE_EVENT,
            cooldownMs: 0,
            responses: [
                commit(INSTALLATION_ACTUATOR_TAG, 'ambient'),
                commit(INSTALLATION_GATE_TAG, 'ambient'),
            ],
        },
        { event: TRAVELLER_RETURN_EVENT, cooldownMs: 0, responses: [motion(OPEN_GATE_TRAVELLER_TAG, TRAVELLER_RETURN_CLIP, { resume: false })] },
        { event: TRAVELLER_RETURN_ARRIVE_EVENT, cooldownMs: 0, responses: [commit(OPEN_GATE_TRAVELLER_TAG)] },
    ];
}

const completeOnly = Object.freeze({ entering: 'invalid', active: 'invalid', exiting: 'invalid', complete: 'clean' });
const linked = (from, to) => ({ from, to, compatibility: 'clean', phaseCompatibility: { ...completeOnly } });

function traversalMoveNetwork() {
    return {
        id: OPEN_GATE_MOVE_NETWORK_ID,
        label: 'Open Gate World Consequence v1',
        subject: { compoundId: OPEN_GATE_TRAVELLER_ID },
        initialMoveId: GATE_CLOSED_MOVE_ID,
        moves: [
            {
                id: GATE_CLOSED_MOVE_ID, label: 'Wait — Gate Closed', kind: 'bounded',
                performance: { sceneEvent: TRAVELLER_WAIT_EVENT },
                entry: 'traveller independent; gate closed', exit: 'cargo may enable the passage',
                phaseSource: { entityId: OPEN_GATE_TRAVELLER_CORE_ID, slot: 'transient', motionClipId: TRAVELLER_WAIT_CLIP },
                phaseWindow: { entryEnd: 0.2, exitStart: 0.8 },
            },
            {
                id: GATE_CARGO_POSITION_MOVE_ID, label: 'Position Cargo at Controller', kind: 'bounded',
                performance: { sceneEvent: CARGO_POSITION_EVENT },
                entry: 'passage unavailable', exit: 'cargo aligned for explicit installation',
                phaseSource: { entityId: `${WORKSHOP_CARGO_ID}--core`, slot: 'transient', motionClipId: CARGO_DOCK_CLIP },
                phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
            },
            {
                id: GATE_INSTALL_MOVE_ID, label: 'Install Cargo and Open Gate', kind: 'bounded',
                performance: { sceneEvent: MACHINE_INSTALL_EVENT },
                entry: 'cargo aligned; explicit install', exit: 'real access gate open',
                phaseSource: { entityId: `${INSTALLATION_GATE_ID}--shutter-top`, slot: 'ambient', motionClipId: GATE_OPEN_CLIP },
                phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
            },
            {
                id: TRAVELLER_CROSS_MOVE_ID, label: 'Cross Open Gate', kind: 'bounded',
                performance: { sceneEvent: TRAVELLER_CROSS_EVENT },
                entry: 'gate open; passage available', exit: 'traveller on far side',
                phaseSource: { entityId: OPEN_GATE_TRAVELLER_CORE_ID, slot: 'transient', motionClipId: TRAVELLER_CROSS_CLIP },
                phaseWindow: { entryEnd: 0.18, exitStart: 0.84 },
            },
            {
                id: GATE_REMOVE_MOVE_ID, label: 'Remove Cargo and Close Gate', kind: 'bounded',
                performance: { sceneEvent: MACHINE_REMOVE_EVENT },
                entry: 'traveller clear on far side', exit: 'gate closed; passage unavailable',
                phaseSource: { entityId: `${WORKSHOP_CARGO_ID}--core`, slot: 'transient', motionClipId: CARGO_REMOVE_CLIP },
                phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
            },
            {
                id: GATE_CARGO_REPOSITION_MOVE_ID, label: 'Reposition Same Cargo', kind: 'bounded',
                performance: { sceneEvent: CARGO_REPOSITION_EVENT },
                entry: 'traveller remains beyond closed gate', exit: 'same cargo aligned again',
                phaseSource: { entityId: `${WORKSHOP_CARGO_ID}--core`, slot: 'transient', motionClipId: CARGO_REPOSITION_CLIP },
                phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
            },
            {
                id: GATE_REINSTALL_MOVE_ID, label: 'Reinstall Cargo and Reopen Gate', kind: 'bounded',
                performance: { sceneEvent: MACHINE_REINSTALL_EVENT },
                entry: 'same cargo explicitly reinstalled', exit: 'passage available again',
                phaseSource: { entityId: `${INSTALLATION_GATE_ID}--shutter-top`, slot: 'ambient', motionClipId: GATE_REOPEN_CLIP },
                phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
            },
            {
                id: TRAVELLER_RETURN_MOVE_ID, label: 'Return Through Reopened Gate', kind: 'bounded',
                performance: { sceneEvent: TRAVELLER_RETURN_EVENT },
                entry: 'gate reopened; return available', exit: 'traveller returned to starting side',
                phaseSource: { entityId: OPEN_GATE_TRAVELLER_CORE_ID, slot: 'transient', motionClipId: TRAVELLER_RETURN_CLIP },
                phaseWindow: { entryEnd: 0.18, exitStart: 0.84 },
            },
        ],
        links: [
            linked(GATE_CLOSED_MOVE_ID, GATE_CARGO_POSITION_MOVE_ID),
            linked(GATE_CARGO_POSITION_MOVE_ID, GATE_CARGO_POSITION_MOVE_ID),
            linked(GATE_CARGO_POSITION_MOVE_ID, GATE_INSTALL_MOVE_ID),
            linked(GATE_INSTALL_MOVE_ID, TRAVELLER_CROSS_MOVE_ID),
            linked(TRAVELLER_CROSS_MOVE_ID, TRAVELLER_CROSS_MOVE_ID),
            linked(TRAVELLER_CROSS_MOVE_ID, GATE_REMOVE_MOVE_ID),
            linked(GATE_REMOVE_MOVE_ID, GATE_CARGO_REPOSITION_MOVE_ID),
            linked(GATE_CARGO_REPOSITION_MOVE_ID, GATE_CARGO_REPOSITION_MOVE_ID),
            linked(GATE_CARGO_REPOSITION_MOVE_ID, GATE_REINSTALL_MOVE_ID),
            linked(GATE_REINSTALL_MOVE_ID, TRAVELLER_RETURN_MOVE_ID),
        ],
        routes: [{
            id: 'open-gate-world-consequence-route-v1',
            label: 'Closed → enabled → cross → reblocked → reopened → return',
            moveIds: [
                GATE_CARGO_POSITION_MOVE_ID,
                GATE_INSTALL_MOVE_ID,
                TRAVELLER_CROSS_MOVE_ID,
                GATE_REMOVE_MOVE_ID,
                GATE_CARGO_REPOSITION_MOVE_ID,
                GATE_REINSTALL_MOVE_ID,
                TRAVELLER_RETURN_MOVE_ID,
            ],
        }],
    };
}

function compoundEntities() {
    return TRAVELLER_CHILDREN.map((child) => ({
        definition: child.definition,
        id: `${OPEN_GATE_TRAVELLER_ID}--${child.key}`,
        position: {
            x: TRAVELLER_START_POSITION.x + child.offset.x,
            y: TRAVELLER_START_POSITION.y + child.offset.y,
        },
        initialState: child.initialState,
    }));
}

export function createOpenGateTraversalMapData() {
    const map = createProcessedCargoInstallationMapData();
    map.sceneId = OPEN_GATE_TRAVERSAL_SCENE_ID;
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: OPEN_GATE_TRAVERSAL_SCENE_ID,
        label: 'Open Gate Traversal v1 — World Consequence',
        map: OPEN_GATE_TRAVERSAL_SCENE_ID,
        bindings: [...map.sceneDefinition.bindings, ...traversalBindings()],
    };
    map.moveNetworkDefinition = traversalMoveNetwork();
    map.entities.push(
        {
            definition: 'surface-polished-metal',
            id: OPEN_GATE_PASSAGE_SURFACE_ID,
            position: { x: INSTALLATION_GATE_ANCHOR.x, y: INSTALLATION_GATE_ANCHOR.y + 49 },
            initialState: 'ON',
            params: {
                definitionId: 'polished-metal', width: 330, height: 14,
                reflectivity: 0.12, roughness: 0.8, reflectionOpacity: null,
                distortionAmplitude: null, imageReflection: false,
                planarReflection: false, depth: 0,
                manaicSurfaceResponse: {
                    id: `${OPEN_GATE_PASSAGE_SURFACE_ID}:impact-surface-v0`,
                    enabled: false,
                    kinds: ['impact'],
                    property: 'reflectivity',
                    peakContribution: 0.35,
                    durationMs: 450,
                },
            },
        },
        ...compoundEntities(),
    );
    map.compoundDefinitions.push({
        id: OPEN_GATE_TRAVELLER_DEFINITION_ID,
        label: 'Open Gate Inspection Trolley',
        children: structuredClone(TRAVELLER_CHILDREN),
    });
    map.compounds.push({
        id: OPEN_GATE_TRAVELLER_ID,
        definitionId: OPEN_GATE_TRAVELLER_DEFINITION_ID,
        anchor: { ...TRAVELLER_START_POSITION },
        childIds: TRAVELLER_CHILDREN.map((child) => `${OPEN_GATE_TRAVELLER_ID}--${child.key}`),
    });
    map.motionClips.push(...structuredClone(TRAVELLER_CLIPS));
    return map;
}

export const getOpenGateTravellerPartIds = () =>
    TRAVELLER_CHILDREN.map((child) => `${OPEN_GATE_TRAVELLER_ID}--${child.key}`);
