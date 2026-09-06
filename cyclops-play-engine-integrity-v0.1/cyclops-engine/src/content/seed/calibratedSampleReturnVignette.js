// Calibrated Sample Return v1 — work produces one ordinary world thing.
//
// The sample exists once in authored truth and begins PLAY withheld by an
// ordinary ambient Motion. Successful explicit relay completion replaces that
// Motion with a reveal, after which existing translation-follow, Motion and
// Spatial Commit carry the same identity back through the real gate. No spawn,
// inventory, crafting, ownership, production or capability runtime exists.

import {
    createFarSideMaintenanceMapData,
    FAR_SIDE_MAINTENANCE_SCENE_ID,
    FAR_SIDE_SERVICE_COMPLETE_EVENT,
    FAR_SIDE_SERVICE_MOVE_ID,
    FAR_SIDE_SERVICE_RESUME_MOVE_ID,
    FAR_SIDE_DEPART_MOVE_ID,
    FAR_SIDE_SERVICE_ANCHOR,
} from './farSideMaintenanceVignette.js?v=far-side-maintenance-v1-3';
import {
    OPEN_GATE_TRAVELLER_ID,
    OPEN_GATE_TRAVELLER_CORE_ID,
    TRAVELLER_RETURN_CLIP,
    TRAVELLER_RETURN_MOVE_ID,
    TRAVELLER_START_POSITION,
    GATE_REINSTALL_MOVE_ID,
} from './openGateTraversalVignette.js?v=open-gate-traversal-v1-1';
import { OPEN_GATE_TRAVELLER_TAG } from '../openGateTravellerContent.js?v=open-gate-traversal-v1-1';
import {
    CALIBRATED_SAMPLE_PART_TAG,
    CALIBRATED_SAMPLE_WITHHELD_CLIP,
} from '../calibratedSampleContent.js?v=calibrated-sample-return-v1-1';

export const CALIBRATED_SAMPLE_RETURN_SCENE_ID = 'calibrated-sample-return-v1';
export const CALIBRATED_SAMPLE_ID = 'far-side-calibrated-sample';
export const CALIBRATED_SAMPLE_DEFINITION_ID = 'calibrated-sample-v1';
export const CALIBRATED_SAMPLE_CORE_ID = `${CALIBRATED_SAMPLE_ID}--core`;

export const SAMPLE_PICKUP_EVENT = 'far-side.sample.pickup';
export const SAMPLE_RETURN_INTERRUPT_EVENT = 'far-side.sample-return.interrupt';
export const SAMPLE_RETURN_RESUME_EVENT = 'far-side.sample-return.resume';
export const SAMPLE_RECEIVER_APPROACH_EVENT = 'near-side.sample-receiver.approach';
export const SAMPLE_RECEIVER_ARRIVE_EVENT = 'near-side.sample-receiver.arrive';
export const SAMPLE_HANDOFF_EVENT = 'near-side.sample.handoff';

export const SAMPLE_RELEASE_CLIP = 'calibrated-sample-release';
export const SAMPLE_PICKUP_CLIP = 'calibrated-sample-pickup';
export const SAMPLE_RECEIVER_APPROACH_CLIP = 'sample-receiver-approach';
export const SAMPLE_HANDOFF_CLIP = 'calibrated-sample-handoff';
export const SAMPLE_RECEIVER_ACK_CLIP = 'sample-receiver-acknowledge';
export const SAMPLE_HANDOFF_PROFILE = 'calibrated-sample-handoff-v1';

export const CALIBRATED_SAMPLE_MOVE_NETWORK_ID = 'calibrated-sample-return-v1';
export const SAMPLE_RELEASE_MOVE_ID = 'far-side-sample-release';
export const SAMPLE_PICKUP_MOVE_ID = 'far-side-sample-pickup';
export const SAMPLE_RETURN_INTERRUPT_MOVE_ID = 'sample-return-interrupt';
export const SAMPLE_RETURN_RESUME_MOVE_ID = 'sample-return-resume';
export const SAMPLE_RECEIVER_APPROACH_MOVE_ID = 'sample-receiver-approach';
export const SAMPLE_HANDOFF_MOVE_ID = 'sample-receiver-handoff';

export const SAMPLE_RECEIVER_LIGHT_ID = 'workshop-source--status';
export const SAMPLE_RECEIVER_SURFACE_ID = 'workshop-source--surface';
export const SAMPLE_ANCHOR = Object.freeze({ x: FAR_SIDE_SERVICE_ANCHOR.x, y: FAR_SIDE_SERVICE_ANCHOR.y + 52 });
export const SAMPLE_RECEIVER_TROLLEY_POSITION = Object.freeze({ x: 220, y: 310 });
export const SAMPLE_RECEIVER_APPROACH_TRAVEL = Object.freeze({
    x: SAMPLE_RECEIVER_TROLLEY_POSITION.x - TRAVELLER_START_POSITION.x,
    y: SAMPLE_RECEIVER_TROLLEY_POSITION.y - TRAVELLER_START_POSITION.y,
});

const SAMPLE_CHILDREN = Object.freeze([
    { key: 'shell', definition: 'calibrated-sample-shell', offset: { x: 0, y: 1 }, initialState: 'ON' },
    { key: 'body', definition: 'calibrated-sample-body', offset: { x: 0, y: -1 }, initialState: 'ON' },
    { key: 'core', definition: 'calibrated-sample-core', offset: { x: 0, y: -3 }, initialState: 'ON' },
]);

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const SAMPLE_CLIPS = Object.freeze([
    {
        id: CALIBRATED_SAMPLE_WITHHELD_CLIP,
        label: 'Calibrated Sample — Withheld Until Work Completes',
        duration: 1,
        loop: true,
        tracks: [track('visible', [k(0, false), k(1, false)])],
    },
    {
        id: SAMPLE_RELEASE_CLIP,
        label: 'Calibrated Sample — Released by Completed Work',
        duration: 520,
        loop: false,
        tracks: [
            track('scale', [k(0, 0.72), k(180, 1.12), k(520, 1)]),
            track('opacity', [k(0, 0.36), k(220, 0.88), k(520, 1)]),
            track('brightness', [k(0, 1.45), k(240, 1.18), k(520, 1.06)]),
            track('colorInfluence.lightness', [k(0, 0.12), k(520, 0.03)]),
        ],
    },
    {
        id: SAMPLE_PICKUP_CLIP,
        label: 'Calibrated Sample — Explicit Pickup Acknowledgement',
        duration: 360,
        loop: false,
        tracks: [
            track('scale', [k(0, 1), k(150, 1.09), k(360, 1)]),
            track('brightness', [k(0, 1), k(150, 1.22), k(360, 1.04)]),
        ],
    },
    {
        id: SAMPLE_RECEIVER_APPROACH_CLIP,
        label: 'Inspection Trolley — Carry Sample to Existing Receiver',
        duration: 1120,
        loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(360, -32), k(760, -96), k(1120, SAMPLE_RECEIVER_APPROACH_TRAVEL.x)]),
            track('offsetY', [k(0, 0), k(420, -5), k(780, -22), k(1120, SAMPLE_RECEIVER_APPROACH_TRAVEL.y)]),
        ],
    },
    {
        id: SAMPLE_HANDOFF_CLIP,
        label: 'Calibrated Sample — Explicit Handoff',
        duration: 620,
        loop: false,
        tracks: [
            track('scale', [k(0, 1), k(220, 1.12), k(620, 1)]),
            track('brightness', [k(0, 1.04), k(220, 1.3), k(620, 1.08)]),
            track('colorInfluence.coolness', [k(0, 0.02), k(220, 0.16), k(620, 0.05)]),
        ],
    },
    {
        id: SAMPLE_RECEIVER_ACK_CLIP,
        label: 'Existing Workshop Receiver — Sample Acknowledgement',
        duration: 620,
        loop: false,
        tracks: [
            track('scale', [k(0, 1), k(220, 1.18), k(620, 1)]),
            track('brightness', [k(0, 1), k(220, 1.36), k(620, 1.03)]),
        ],
    },
]);

const motion = (targetTag, motionClip, { targetId = null, slot = 'transient', hold = true, resume = true } = {}) => ({
    system: 'motion',
    ...(targetId ? { targetId } : { targetTag }),
    motionClip,
    slot,
    hold,
    resume,
});
const commitTraveller = () => ({
    system: 'spatial', effect: 'commit-motion-translation',
    targetTag: OPEN_GATE_TRAVELLER_TAG, slot: 'transient',
});
const sampleFollow = (effect) => ({
    system: 'spatial', effect, targetTag: CALIBRATED_SAMPLE_PART_TAG,
    ...(effect === 'establish-translation-follow'
        ? { carrierId: OPEN_GATE_TRAVELLER_CORE_ID, slot: 'transient' }
        : {}),
});
const receiverImpulse = () => ({
    system: 'manaic', effect: SAMPLE_HANDOFF_PROFILE,
    positionEntity: SAMPLE_RECEIVER_LIGHT_ID,
    params: { magnitude: 0.72, direction: { x: -1, y: 0 } },
});

function sampleBindings() {
    return [
        {
            event: SAMPLE_PICKUP_EVENT,
            cooldownMs: 0,
            responses: [
                sampleFollow('establish-translation-follow'),
                motion(CALIBRATED_SAMPLE_PART_TAG, SAMPLE_PICKUP_CLIP, { hold: false, resume: false }),
            ],
        },
        { event: SAMPLE_RETURN_INTERRUPT_EVENT, cooldownMs: 0, responses: [commitTraveller()] },
        {
            event: SAMPLE_RETURN_RESUME_EVENT,
            cooldownMs: 0,
            responses: [motion(OPEN_GATE_TRAVELLER_TAG, TRAVELLER_RETURN_CLIP)],
        },
        {
            event: SAMPLE_RECEIVER_APPROACH_EVENT,
            cooldownMs: 0,
            responses: [motion(OPEN_GATE_TRAVELLER_TAG, SAMPLE_RECEIVER_APPROACH_CLIP, { resume: false })],
        },
        { event: SAMPLE_RECEIVER_ARRIVE_EVENT, cooldownMs: 0, responses: [commitTraveller()] },
        {
            event: SAMPLE_HANDOFF_EVENT,
            cooldownMs: 0,
            responses: [
                sampleFollow('release-translation-follow'),
                motion(CALIBRATED_SAMPLE_PART_TAG, SAMPLE_HANDOFF_CLIP, { hold: false, resume: false }),
                motion(null, SAMPLE_RECEIVER_ACK_CLIP, { targetId: SAMPLE_RECEIVER_LIGHT_ID, hold: false, resume: false }),
                receiverImpulse(),
            ],
        },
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

function extendMoveNetwork(source) {
    const network = structuredClone(source);
    network.id = CALIBRATED_SAMPLE_MOVE_NETWORK_ID;
    network.label = 'Calibrated Sample Return v1';
    network.links = network.links.filter((link) => !(
        [FAR_SIDE_SERVICE_MOVE_ID, FAR_SIDE_SERVICE_RESUME_MOVE_ID].includes(link.from)
        && link.to === FAR_SIDE_DEPART_MOVE_ID
    ));
    network.moves.push(
        move(SAMPLE_RELEASE_MOVE_ID, 'Complete Calibration and Release Sample', FAR_SIDE_SERVICE_COMPLETE_EVENT,
            CALIBRATED_SAMPLE_CORE_ID, SAMPLE_RELEASE_CLIP,
            'service completed; sample still withheld', 'one authored sample present', 'ambient'),
        move(SAMPLE_PICKUP_MOVE_ID, 'Collect Calibrated Sample', SAMPLE_PICKUP_EVENT,
            CALIBRATED_SAMPLE_CORE_ID, SAMPLE_PICKUP_CLIP,
            'sample present beside trolley', 'temporary translation follow established'),
        move(SAMPLE_RETURN_INTERRUPT_MOVE_ID, 'Interrupt Return While Carrying', SAMPLE_RETURN_INTERRUPT_EVENT,
            OPEN_GATE_TRAVELLER_CORE_ID, TRAVELLER_RETURN_CLIP,
            'return traversal active with sample', 'carrier and sample committed together'),
        move(SAMPLE_RETURN_RESUME_MOVE_ID, 'Resume Return While Carrying', SAMPLE_RETURN_RESUME_EVENT,
            OPEN_GATE_TRAVELLER_CORE_ID, TRAVELLER_RETURN_CLIP,
            'return paused with stable identities', 'trolley and sample near-side'),
        move(SAMPLE_RECEIVER_APPROACH_MOVE_ID, 'Approach Existing Workshop Receiver', SAMPLE_RECEIVER_APPROACH_EVENT,
            OPEN_GATE_TRAVELLER_CORE_ID, SAMPLE_RECEIVER_APPROACH_CLIP,
            'trolley and sample near-side', 'sample beside receiver'),
        move(SAMPLE_HANDOFF_MOVE_ID, 'Hand Sample to Existing Receiver', SAMPLE_HANDOFF_EVENT,
            CALIBRATED_SAMPLE_CORE_ID, SAMPLE_HANDOFF_CLIP,
            'arrival alone is not acceptance', 'same sample released and receiver acknowledged'),
    );
    network.links.push(
        completeLink(FAR_SIDE_SERVICE_MOVE_ID, SAMPLE_RELEASE_MOVE_ID),
        completeLink(FAR_SIDE_SERVICE_RESUME_MOVE_ID, SAMPLE_RELEASE_MOVE_ID),
        completeLink(SAMPLE_RELEASE_MOVE_ID, SAMPLE_PICKUP_MOVE_ID),
        completeLink(SAMPLE_PICKUP_MOVE_ID, FAR_SIDE_DEPART_MOVE_ID),
        interruptLink(TRAVELLER_RETURN_MOVE_ID, SAMPLE_RETURN_INTERRUPT_MOVE_ID),
        completeLink(SAMPLE_RETURN_INTERRUPT_MOVE_ID, SAMPLE_RETURN_RESUME_MOVE_ID),
        interruptLink(SAMPLE_RETURN_RESUME_MOVE_ID, SAMPLE_RETURN_INTERRUPT_MOVE_ID),
        completeLink(TRAVELLER_RETURN_MOVE_ID, SAMPLE_RECEIVER_APPROACH_MOVE_ID),
        completeLink(SAMPLE_RETURN_RESUME_MOVE_ID, SAMPLE_RECEIVER_APPROACH_MOVE_ID),
        completeLink(SAMPLE_RECEIVER_APPROACH_MOVE_ID, SAMPLE_HANDOFF_MOVE_ID),
    );
    network.routes = [{
        id: 'calibrated-sample-return-route-v1',
        label: 'Enable → work → release → carry → reopen → return → handoff',
        moveIds: [
            'gate-cargo-position', 'gate-install', 'traveller-cross', 'gate-remove-cargo',
            'far-side-approach', 'far-side-approach-interrupt', 'far-side-approach-resume',
            'far-side-service', 'far-side-service-interrupt', 'far-side-service-resume',
            SAMPLE_RELEASE_MOVE_ID, SAMPLE_PICKUP_MOVE_ID, FAR_SIDE_DEPART_MOVE_ID,
            'gate-cargo-reposition', GATE_REINSTALL_MOVE_ID, TRAVELLER_RETURN_MOVE_ID,
            SAMPLE_RETURN_INTERRUPT_MOVE_ID, SAMPLE_RETURN_RESUME_MOVE_ID,
            SAMPLE_RECEIVER_APPROACH_MOVE_ID, SAMPLE_HANDOFF_MOVE_ID,
        ],
    }];
    return network;
}

function sampleEntities() {
    return SAMPLE_CHILDREN.map((child) => ({
        definition: child.definition,
        id: `${CALIBRATED_SAMPLE_ID}--${child.key}`,
        position: {
            x: SAMPLE_ANCHOR.x + child.offset.x,
            y: SAMPLE_ANCHOR.y + child.offset.y,
        },
        initialState: child.initialState,
    }));
}

function addReceiverKind(map, entityId, componentName) {
    const entity = map.entities.find((entry) => entry.id === entityId);
    const receiver = entity?.params?.[componentName];
    if (!receiver) return;
    receiver.kinds = [...new Set([...(receiver.kinds ?? []), 'calibrated-sample-handoff'])];
}

export function createCalibratedSampleReturnMapData() {
    const map = createFarSideMaintenanceMapData();
    map.sceneId = CALIBRATED_SAMPLE_RETURN_SCENE_ID;
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: CALIBRATED_SAMPLE_RETURN_SCENE_ID,
        label: 'Calibrated Sample Return v1 — Work Produces a World Thing',
        map: CALIBRATED_SAMPLE_RETURN_SCENE_ID,
        bindings: map.sceneDefinition.bindings.map((binding) => (
            binding.event === FAR_SIDE_SERVICE_COMPLETE_EVENT
                ? {
                    ...binding,
                    responses: [
                        ...binding.responses,
                        motion(CALIBRATED_SAMPLE_PART_TAG, SAMPLE_RELEASE_CLIP, {
                            slot: 'ambient', hold: false, resume: false,
                        }),
                    ],
                }
                : binding
        )).concat(sampleBindings()),
    };
    map.moveNetworkDefinition = extendMoveNetwork(map.moveNetworkDefinition);
    map.entities.push(...sampleEntities());
    map.compoundDefinitions.push({
        id: CALIBRATED_SAMPLE_DEFINITION_ID,
        label: 'Calibrated Relay Sample',
        children: structuredClone(SAMPLE_CHILDREN),
    });
    map.compounds.push({
        id: CALIBRATED_SAMPLE_ID,
        definitionId: CALIBRATED_SAMPLE_DEFINITION_ID,
        anchor: { ...SAMPLE_ANCHOR },
        childIds: SAMPLE_CHILDREN.map((child) => `${CALIBRATED_SAMPLE_ID}--${child.key}`),
    });
    map.motionClips.push(...structuredClone(SAMPLE_CLIPS));
    map.manaicDefinition.impulseProfiles.push({
        id: SAMPLE_HANDOFF_PROFILE,
        kind: 'calibrated-sample-handoff',
        magnitudeScale: 1,
        radius: 132,
        deliveryMode: 'instant',
    });
    addReceiverKind(map, SAMPLE_RECEIVER_LIGHT_ID, 'manaicLightResponse');
    addReceiverKind(map, SAMPLE_RECEIVER_SURFACE_ID, 'manaicSurfaceResponse');
    return map;
}

export const getCalibratedSamplePartIds = () =>
    SAMPLE_CHILDREN.map((child) => `${CALIBRATED_SAMPLE_ID}--${child.key}`);
