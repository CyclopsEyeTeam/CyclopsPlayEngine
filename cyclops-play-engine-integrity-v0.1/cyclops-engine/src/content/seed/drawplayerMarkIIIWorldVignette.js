// DrawPlayer Mark III — systemic world participation.
//
// Mark III is the exact authored Mark II body placed inside the existing
// workshop chain. Character travel is still ordinary Motion followed by the
// existing Spatial Commit response. The calibrated sample temporarily follows
// the genuine right-hand entity in the same transient slot used by locomotion;
// there is no character, inventory, grip, socket, equipment or task runtime.

import {
    createCalibratedSampleReturnMapData,
    SAMPLE_RELEASE_MOVE_ID,
    SAMPLE_RELEASE_CLIP,
    SAMPLE_PICKUP_CLIP,
    SAMPLE_HANDOFF_MOVE_ID,
} from './calibratedSampleReturnVignette.js?v=calibrated-sample-return-v1-3';
import {
    GATE_CARGO_POSITION_MOVE_ID,
    GATE_INSTALL_MOVE_ID,
    GATE_REMOVE_MOVE_ID,
    GATE_CARGO_REPOSITION_MOVE_ID,
    GATE_REINSTALL_MOVE_ID,
} from './openGateTraversalVignette.js?v=open-gate-traversal-v1-1';
import {
    FAR_SIDE_SERVICE_EVENT,
    FAR_SIDE_SERVICE_COMPLETE_EVENT,
    FAR_SIDE_SERVICE_MOVE_ID,
    FAR_SIDE_SERVICE_INTERRUPT_MOVE_ID,
    FAR_SIDE_SERVICE_RESUME_MOVE_ID,
} from './farSideMaintenanceVignette.js?v=far-side-maintenance-v1-3';
import { THIRD_DESTINATION_POSITION } from './outflowThirdMechanismVignette.js?v=outflow-third-mechanism-v1-1';
import { WORKSHOP_CARGO_ID } from './workshopHoistVignette.js?v=workshop-hoist-v1-1';
import { CALIBRATED_SAMPLE_PART_TAG } from '../calibratedSampleContent.js?v=calibrated-sample-return-v1-1';

export const DRAWPLAYER_MARK_III_SCENE_ID = 'drawplayer-mark-iii-systemic-world-v1';
export const DRAWPLAYER_MARK_III_MOVE_NETWORK_ID = 'drawplayer-mark-iii-systemic-world-v1';
export const DRAWPLAYER_MARK_III_ROUTE_ID = 'drawplayer-mark-iii-calibrated-sample-task-v1';
export const DRAWPLAYER_COMPOUND_ID = 'drawplayer-mark-i-1';
export const DRAWPLAYER_CORE_ID = 'drawplayer-mark-i-core-1';
export const DRAWPLAYER_RIGHT_HAND_ID = 'drawplayer-mark-i-right-hand-1';
export const DRAWPLAYER_PART_TAG = 'drawplayer-mark-i-part';

export const MARK_III_APPROACH_GATE_EVENT = 'drawplayer.mark-iii.approach-gate';
export const MARK_III_APPROACH_INTERRUPT_EVENT = 'drawplayer.mark-iii.approach-interrupt';
export const MARK_III_APPROACH_RESUME_EVENT = 'drawplayer.mark-iii.approach-resume';
export const MARK_III_APPROACH_ARRIVE_EVENT = 'drawplayer.mark-iii.approach-arrive';
export const MARK_III_CROSS_EVENT = 'drawplayer.mark-iii.cross-gate';
export const MARK_III_CROSS_INTERRUPT_EVENT = 'drawplayer.mark-iii.cross-interrupt';
export const MARK_III_CROSS_RESUME_EVENT = 'drawplayer.mark-iii.cross-resume';
export const MARK_III_CROSS_ARRIVE_EVENT = 'drawplayer.mark-iii.cross-arrive';
export const MARK_III_FAR_APPROACH_EVENT = 'drawplayer.mark-iii.approach-relay';
export const MARK_III_FAR_APPROACH_ARRIVE_EVENT = 'drawplayer.mark-iii.relay-arrive';
export const MARK_III_PICKUP_EVENT = 'drawplayer.mark-iii.sample-pickup';
export const MARK_III_PICKUP_INTERRUPT_EVENT = 'drawplayer.mark-iii.sample-pickup-interrupt';
export const MARK_III_PICKUP_RESUME_EVENT = 'drawplayer.mark-iii.sample-pickup-resume';
export const MARK_III_PICKUP_ARRIVE_EVENT = 'drawplayer.mark-iii.sample-pickup-arrive';
export const MARK_III_CARRY_GATE_EVENT = 'drawplayer.mark-iii.carry-to-gate';
export const MARK_III_CARRY_INTERRUPT_EVENT = 'drawplayer.mark-iii.carry-interrupt';
export const MARK_III_CARRY_RESUME_EVENT = 'drawplayer.mark-iii.carry-resume';
export const MARK_III_CARRY_ARRIVE_EVENT = 'drawplayer.mark-iii.carry-arrive';
export const MARK_III_RETURN_EVENT = 'drawplayer.mark-iii.return-crossing';
export const MARK_III_RETURN_INTERRUPT_EVENT = 'drawplayer.mark-iii.return-interrupt';
export const MARK_III_RETURN_RESUME_EVENT = 'drawplayer.mark-iii.return-resume';
export const MARK_III_RETURN_ARRIVE_EVENT = 'drawplayer.mark-iii.return-arrive';
export const MARK_III_RECEIVER_APPROACH_EVENT = 'drawplayer.mark-iii.receiver-approach';
export const MARK_III_RECEIVER_ARRIVE_EVENT = 'drawplayer.mark-iii.receiver-arrive';
export const MARK_III_WALK_AWAY_EVENT = 'drawplayer.mark-iii.walk-away';
export const MARK_III_WALK_AWAY_ARRIVE_EVENT = 'drawplayer.mark-iii.walk-away-arrive';

export const MARK_III_APPROACH_MOVE_ID = 'mark-iii-approach-gate';
export const MARK_III_APPROACH_INTERRUPT_MOVE_ID = 'mark-iii-approach-interrupt';
export const MARK_III_APPROACH_RESUME_MOVE_ID = 'mark-iii-approach-resume';
export const MARK_III_CROSS_MOVE_ID = 'mark-iii-cross-gate';
export const MARK_III_CROSS_INTERRUPT_MOVE_ID = 'mark-iii-cross-interrupt';
export const MARK_III_CROSS_RESUME_MOVE_ID = 'mark-iii-cross-resume';
export const MARK_III_FAR_APPROACH_MOVE_ID = 'mark-iii-approach-relay';
export const MARK_III_PICKUP_MOVE_ID = 'mark-iii-sample-pickup';
export const MARK_III_PICKUP_INTERRUPT_MOVE_ID = 'mark-iii-sample-pickup-interrupt';
export const MARK_III_PICKUP_RESUME_MOVE_ID = 'mark-iii-sample-pickup-resume';
export const MARK_III_CARRY_GATE_MOVE_ID = 'mark-iii-carry-to-gate';
export const MARK_III_CARRY_INTERRUPT_MOVE_ID = 'mark-iii-carry-interrupt';
export const MARK_III_CARRY_RESUME_MOVE_ID = 'mark-iii-carry-resume';
export const MARK_III_RETURN_MOVE_ID = 'mark-iii-return-crossing';
export const MARK_III_RETURN_INTERRUPT_MOVE_ID = 'mark-iii-return-interrupt';
export const MARK_III_RETURN_RESUME_MOVE_ID = 'mark-iii-return-resume';
export const MARK_III_RECEIVER_APPROACH_MOVE_ID = 'mark-iii-receiver-approach';
export const MARK_III_WALK_AWAY_MOVE_ID = 'mark-iii-walk-away';

export const MARK_III_START_ANCHOR = Object.freeze({ x: 300, y: 239.59895833333334 });
export const MARK_III_GATE_APPROACH = Object.freeze({ x: 420, y: 239.59895833333334 });
export const MARK_III_GATE_FAR = Object.freeze({ x: 500, y: 239.59895833333334 });
export const MARK_III_SAMPLE_POSITION = Object.freeze({ x: 536, y: 239.59895833333334 });
export const MARK_III_NEAR_GATE = Object.freeze({ x: 360, y: 239.59895833333334 });
export const MARK_III_RECEIVER_POSITION = Object.freeze({ x: 126, y: 199.59895833333334 });
export const MARK_III_SETTLE_POSITION = Object.freeze({ x: 220, y: 239.59895833333334 });

const GROUPS = Object.freeze([
    { key: 'core', tag: 'drawplayer-mark-i-core-line', gait: 0.018 },
    { key: 'left-leg', tag: 'drawplayer-mark-i-left-leg', gait: -0.2 },
    { key: 'right-leg', tag: 'drawplayer-mark-i-right-leg', gait: 0.2 },
    { key: 'left-arm', tag: 'drawplayer-mark-i-left-arm', gait: 0.12 },
    { key: 'right-arm', tag: 'drawplayer-mark-i-right-arm', gait: -0.12 },
]);

const TRAVELS = Object.freeze([
    { key: 'approach-gate', from: MARK_III_START_ANCHOR, to: MARK_III_GATE_APPROACH, duration: 1320, carry: false },
    { key: 'cross-gate', from: MARK_III_GATE_APPROACH, to: MARK_III_GATE_FAR, duration: 1180, carry: false },
    { key: 'approach-relay', from: MARK_III_GATE_FAR, to: MARK_III_SAMPLE_POSITION, duration: 820, carry: false },
    { key: 'carry-to-gate', from: MARK_III_SAMPLE_POSITION, to: MARK_III_GATE_FAR, duration: 900, carry: true },
    { key: 'return-crossing', from: MARK_III_GATE_FAR, to: MARK_III_NEAR_GATE, duration: 1420, carry: true },
    { key: 'receiver-approach', from: MARK_III_NEAR_GATE, to: MARK_III_RECEIVER_POSITION, duration: 1780, carry: true },
    { key: 'walk-away', from: MARK_III_RECEIVER_POSITION, to: MARK_III_SETTLE_POSITION, duration: 1260, carry: false },
]);

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const delta = (travel) => ({ x: travel.to.x - travel.from.x, y: travel.to.y - travel.from.y });
const clipId = (travelKey, groupKey) => `drawplayer-mark-iii-${travelKey}-${groupKey}`;

function travelClip(travel, group) {
    const { x, y } = delta(travel);
    const d = travel.duration;
    const gait = travel.carry && group.key === 'right-arm' ? group.gait * 0.18 : group.gait;
    return {
        id: clipId(travel.key, group.key),
        label: `DrawPlayer Mark III — ${travel.key} / ${group.key}`,
        duration: d,
        loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(d * 0.23, x * 0.15), k(d * 0.52, x * 0.54), k(d * 0.8, x * 0.88), k(d, x)]),
            // Every group receives the same translation. Spatial Commit can
            // therefore advance the Compound anchor while rotations remain
            // expressive Presentation only.
            track('offsetY', [k(0, 0), k(d * 0.25, y * 0.18), k(d * 0.52, y * 0.55), k(d * 0.8, y * 0.9), k(d, y)]),
            track('rotation', [k(0, 0), k(d * 0.25, gait), k(d * 0.5, -gait), k(d * 0.75, gait), k(d, 0)]),
        ],
    };
}

const PICKUP_HAND_CLIP = Object.freeze({
    id: 'drawplayer-mark-iii-pickup-right-hand',
    label: 'DrawPlayer Mark III — Right-Hand Sample Pickup',
    duration: 1050,
    loop: false,
    tracks: [
        track('offsetX', [k(0, 0), k(280, 8), k(610, 4), k(1050, 0)]),
        track('offsetY', [k(0, 0), k(280, -7), k(610, -11), k(1050, 0)]),
        track('scale', [k(0, 1), k(280, 1.12), k(1050, 1)]),
    ],
});

const motion = (targetTag, motionClip, options = {}) => ({
    system: 'motion', targetTag, motionClip, slot: 'transient', hold: true, resume: true, ...options,
});
const motionId = (targetId, motionClip, options = {}) => ({
    system: 'motion', targetId, motionClip, slot: 'transient', hold: true, resume: true, ...options,
});
const commitBody = () => ({
    system: 'spatial', effect: 'commit-motion-translation', targetTag: DRAWPLAYER_PART_TAG, slot: 'transient',
});
const followSample = (effect) => ({
    system: 'spatial', effect, targetTag: CALIBRATED_SAMPLE_PART_TAG,
    ...(effect === 'establish-translation-follow'
        ? { carrierId: DRAWPLAYER_RIGHT_HAND_ID, slot: 'transient' }
        : {}),
});
const footfall = (side, magnitude = 0.34) => ({
    system: 'manaic', effect: 'drawplayer-footfall-v1',
    positionEntity: `drawplayer-mark-i-${side}-foot-1`, params: { magnitude },
});

function travelResponses(travelKey, { resume = true } = {}) {
    const travel = TRAVELS.find((candidate) => candidate.key === travelKey);
    return [
        ...GROUPS.map((group) => motion(group.tag, clipId(travelKey, group.key), { resume })),
        footfall(travel?.to.x >= travel?.from.x ? 'right' : 'left'),
    ];
}

function replaceBinding(bindings, event, responses) {
    return [
        ...bindings.filter((binding) => binding.event !== event),
        { event, cooldownMs: 0, responses: structuredClone(responses) },
    ];
}

function markIICharacter(markIIMapData) {
    const instance = markIIMapData.compounds.find((entry) => entry.id === DRAWPLAYER_COMPOUND_ID);
    if (!instance) throw new Error('Mark III needs the canonical Mark II Compound instance');
    const ids = new Set(instance.childIds);
    const shift = {
        x: MARK_III_START_ANCHOR.x - instance.anchor.x,
        y: MARK_III_START_ANCHOR.y - instance.anchor.y,
    };
    return {
        definition: structuredClone(markIIMapData.compoundDefinitions.find((entry) => entry.id === instance.definitionId)),
        instance: {
            ...structuredClone(instance),
            anchor: { ...MARK_III_START_ANCHOR },
        },
        entities: markIIMapData.entities.filter((entity) => ids.has(entity.id)).map((entity) => ({
            ...structuredClone(entity),
            position: { x: entity.position.x + shift.x, y: entity.position.y + shift.y },
        })),
        motionClips: structuredClone(markIIMapData.motionClips),
        bindings: structuredClone(markIIMapData.sceneDefinition.bindings.filter((binding) => binding.event.startsWith('drawplayer.'))),
        moves: structuredClone(markIIMapData.moveNetworkDefinition.moves),
        links: structuredClone(markIIMapData.moveNetworkDefinition.links),
        manaicDefinition: structuredClone(markIIMapData.manaicDefinition),
    };
}

function stageExistingCargo(map) {
    const compound = map.compounds.find((entry) => entry.id === WORKSHOP_CARGO_ID);
    if (!compound) return;
    const dx = THIRD_DESTINATION_POSITION.x - compound.anchor.x;
    const dy = THIRD_DESTINATION_POSITION.y - compound.anchor.y;
    compound.anchor = { ...THIRD_DESTINATION_POSITION };
    for (const id of compound.childIds) {
        const entity = map.entities.find((entry) => entry.id === id);
        if (entity) entity.position = { x: entity.position.x + dx, y: entity.position.y + dy };
    }
}

const completeOnly = Object.freeze({ entering: 'invalid', active: 'invalid', exiting: 'invalid', complete: 'clean' });
const completeLink = (from, to, compatibility = 'clean') => ({
    from, to, compatibility, phaseCompatibility: { ...completeOnly },
});
const interruptLink = (from, to) => ({
    from, to, compatibility: 'workable',
    phaseCompatibility: { entering: 'workable', active: 'workable', exiting: 'workable', complete: 'invalid' },
});
const move = (id, label, sceneEvent, motionClipId, entry, exit, entityId = DRAWPLAYER_CORE_ID, slot = 'transient') => ({
    id, label, kind: 'bounded', performance: { sceneEvent }, entry, exit,
    phaseSource: { entityId, slot, motionClipId },
    phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
});

function taskMoves(baseNetwork) {
    const take = (id) => structuredClone(baseNetwork.moves.find((candidate) => candidate.id === id));
    return [
        move(MARK_III_APPROACH_MOVE_ID, 'Approach Closed Gate', MARK_III_APPROACH_GATE_EVENT,
            clipId('approach-gate', 'core'), 'idle in systemic workshop', 'waiting at closed gate'),
        move(MARK_III_APPROACH_INTERRUPT_MOVE_ID, 'Interrupt Gate Approach', MARK_III_APPROACH_INTERRUPT_EVENT,
            clipId('approach-gate', 'core'), 'approach active', 'current position committed'),
        move(MARK_III_APPROACH_RESUME_MOVE_ID, 'Resume Gate Approach', MARK_III_APPROACH_RESUME_EVENT,
            clipId('approach-gate', 'core'), 'approach paused', 'waiting at closed gate'),
        take(GATE_CARGO_POSITION_MOVE_ID),
        take(GATE_INSTALL_MOVE_ID),
        move(MARK_III_CROSS_MOVE_ID, 'Cross Open Gate', MARK_III_CROSS_EVENT,
            clipId('cross-gate', 'core'), 'gate open; crossing available', 'character committed far-side'),
        move(MARK_III_CROSS_INTERRUPT_MOVE_ID, 'Interrupt Gate Crossing', MARK_III_CROSS_INTERRUPT_EVENT,
            clipId('cross-gate', 'core'), 'crossing active', 'current crossing position committed'),
        move(MARK_III_CROSS_RESUME_MOVE_ID, 'Resume Gate Crossing', MARK_III_CROSS_RESUME_EVENT,
            clipId('cross-gate', 'core'), 'crossing paused', 'character committed far-side'),
        take(GATE_REMOVE_MOVE_ID),
        move(MARK_III_FAR_APPROACH_MOVE_ID, 'Approach Far-Side Relay', MARK_III_FAR_APPROACH_EVENT,
            clipId('approach-relay', 'core'), 'far-side access established', 'right hand beside sample work point'),
        take(FAR_SIDE_SERVICE_MOVE_ID),
        take(FAR_SIDE_SERVICE_INTERRUPT_MOVE_ID),
        take(FAR_SIDE_SERVICE_RESUME_MOVE_ID),
        take(SAMPLE_RELEASE_MOVE_ID),
        move(MARK_III_PICKUP_MOVE_ID, 'Acquire Calibrated Sample', MARK_III_PICKUP_EVENT,
            PICKUP_HAND_CLIP.id, 'sample present; no relationship', 'sample follows real right hand', DRAWPLAYER_RIGHT_HAND_ID),
        move(MARK_III_PICKUP_INTERRUPT_MOVE_ID, 'Interrupt Sample Pickup', MARK_III_PICKUP_INTERRUPT_EVENT,
            PICKUP_HAND_CLIP.id, 'pickup active', 'sample released; body and pickup paused', DRAWPLAYER_RIGHT_HAND_ID),
        move(MARK_III_PICKUP_RESUME_MOVE_ID, 'Resume Sample Pickup', MARK_III_PICKUP_RESUME_EVENT,
            PICKUP_HAND_CLIP.id, 'pickup interrupted', 'same sample follows real right hand', DRAWPLAYER_RIGHT_HAND_ID),
        move(MARK_III_CARRY_GATE_MOVE_ID, 'Carry Sample to Closed Gate', MARK_III_CARRY_GATE_EVENT,
            clipId('carry-to-gate', 'core'), 'sample held at relay', 'character waiting beyond closed gate'),
        move(MARK_III_CARRY_INTERRUPT_MOVE_ID, 'Interrupt Carry', MARK_III_CARRY_INTERRUPT_EVENT,
            clipId('carry-to-gate', 'core'), 'carry active', 'character and sample committed together'),
        move(MARK_III_CARRY_RESUME_MOVE_ID, 'Resume Carry', MARK_III_CARRY_RESUME_EVENT,
            clipId('carry-to-gate', 'core'), 'carry paused with stable identities', 'character waiting beyond closed gate'),
        take(GATE_CARGO_REPOSITION_MOVE_ID),
        take(GATE_REINSTALL_MOVE_ID),
        move(MARK_III_RETURN_MOVE_ID, 'Return Through Reopened Gate', MARK_III_RETURN_EVENT,
            clipId('return-crossing', 'core'), 'gate reopened; sample held', 'character and sample near-side'),
        move(MARK_III_RETURN_INTERRUPT_MOVE_ID, 'Interrupt Return While Carrying', MARK_III_RETURN_INTERRUPT_EVENT,
            clipId('return-crossing', 'core'), 'return crossing active', 'character and sample committed together'),
        move(MARK_III_RETURN_RESUME_MOVE_ID, 'Resume Return While Carrying', MARK_III_RETURN_RESUME_EVENT,
            clipId('return-crossing', 'core'), 'return paused with stable identities', 'character and sample near-side'),
        move(MARK_III_RECEIVER_APPROACH_MOVE_ID, 'Approach Existing Receiver', MARK_III_RECEIVER_APPROACH_EVENT,
            clipId('receiver-approach', 'core'), 'near-side; sample still held', 'sample physically aligned with receiver'),
        take(SAMPLE_HANDOFF_MOVE_ID),
        move(MARK_III_WALK_AWAY_MOVE_ID, 'Walk Away After Release', MARK_III_WALK_AWAY_EVENT,
            clipId('walk-away', 'core'), 'sample released to receiver', 'character settled independently'),
    ].filter(Boolean);
}

function taskLinks() {
    return [
        { from: 'idle', to: MARK_III_APPROACH_MOVE_ID, compatibility: 'clean' },
        interruptLink(MARK_III_APPROACH_MOVE_ID, MARK_III_APPROACH_INTERRUPT_MOVE_ID),
        completeLink(MARK_III_APPROACH_INTERRUPT_MOVE_ID, MARK_III_APPROACH_RESUME_MOVE_ID),
        interruptLink(MARK_III_APPROACH_RESUME_MOVE_ID, MARK_III_APPROACH_INTERRUPT_MOVE_ID),
        completeLink(MARK_III_APPROACH_MOVE_ID, GATE_CARGO_POSITION_MOVE_ID),
        completeLink(MARK_III_APPROACH_RESUME_MOVE_ID, GATE_CARGO_POSITION_MOVE_ID),
        completeLink(GATE_CARGO_POSITION_MOVE_ID, GATE_INSTALL_MOVE_ID),
        completeLink(GATE_INSTALL_MOVE_ID, MARK_III_CROSS_MOVE_ID),
        interruptLink(MARK_III_CROSS_MOVE_ID, MARK_III_CROSS_INTERRUPT_MOVE_ID),
        completeLink(MARK_III_CROSS_INTERRUPT_MOVE_ID, MARK_III_CROSS_RESUME_MOVE_ID),
        interruptLink(MARK_III_CROSS_RESUME_MOVE_ID, MARK_III_CROSS_INTERRUPT_MOVE_ID),
        completeLink(MARK_III_CROSS_MOVE_ID, GATE_REMOVE_MOVE_ID),
        completeLink(MARK_III_CROSS_RESUME_MOVE_ID, GATE_REMOVE_MOVE_ID),
        completeLink(GATE_REMOVE_MOVE_ID, MARK_III_FAR_APPROACH_MOVE_ID),
        completeLink(MARK_III_FAR_APPROACH_MOVE_ID, FAR_SIDE_SERVICE_MOVE_ID),
        interruptLink(FAR_SIDE_SERVICE_MOVE_ID, FAR_SIDE_SERVICE_INTERRUPT_MOVE_ID),
        completeLink(FAR_SIDE_SERVICE_INTERRUPT_MOVE_ID, FAR_SIDE_SERVICE_RESUME_MOVE_ID),
        interruptLink(FAR_SIDE_SERVICE_RESUME_MOVE_ID, FAR_SIDE_SERVICE_INTERRUPT_MOVE_ID),
        completeLink(FAR_SIDE_SERVICE_MOVE_ID, SAMPLE_RELEASE_MOVE_ID),
        completeLink(FAR_SIDE_SERVICE_RESUME_MOVE_ID, SAMPLE_RELEASE_MOVE_ID),
        completeLink(SAMPLE_RELEASE_MOVE_ID, MARK_III_PICKUP_MOVE_ID),
        interruptLink(MARK_III_PICKUP_MOVE_ID, MARK_III_PICKUP_INTERRUPT_MOVE_ID),
        completeLink(MARK_III_PICKUP_INTERRUPT_MOVE_ID, MARK_III_PICKUP_RESUME_MOVE_ID),
        completeLink(MARK_III_PICKUP_MOVE_ID, 'turn-right'),
        completeLink(MARK_III_PICKUP_RESUME_MOVE_ID, 'turn-right'),
        completeLink('turn-right', 'attention'),
        completeLink('attention', 'crouch'),
        completeLink('crouch', MARK_III_CARRY_GATE_MOVE_ID),
        interruptLink(MARK_III_CARRY_GATE_MOVE_ID, MARK_III_CARRY_INTERRUPT_MOVE_ID),
        completeLink(MARK_III_CARRY_INTERRUPT_MOVE_ID, MARK_III_CARRY_RESUME_MOVE_ID),
        interruptLink(MARK_III_CARRY_RESUME_MOVE_ID, MARK_III_CARRY_INTERRUPT_MOVE_ID),
        completeLink(MARK_III_CARRY_GATE_MOVE_ID, 'stop'),
        completeLink(MARK_III_CARRY_RESUME_MOVE_ID, 'stop'),
        completeLink('stop', GATE_CARGO_REPOSITION_MOVE_ID),
        completeLink(GATE_CARGO_REPOSITION_MOVE_ID, GATE_REINSTALL_MOVE_ID),
        completeLink(GATE_REINSTALL_MOVE_ID, MARK_III_RETURN_MOVE_ID),
        interruptLink(MARK_III_RETURN_MOVE_ID, MARK_III_RETURN_INTERRUPT_MOVE_ID),
        completeLink(MARK_III_RETURN_INTERRUPT_MOVE_ID, MARK_III_RETURN_RESUME_MOVE_ID),
        interruptLink(MARK_III_RETURN_RESUME_MOVE_ID, MARK_III_RETURN_INTERRUPT_MOVE_ID),
        completeLink(MARK_III_RETURN_MOVE_ID, MARK_III_RECEIVER_APPROACH_MOVE_ID),
        completeLink(MARK_III_RETURN_RESUME_MOVE_ID, MARK_III_RECEIVER_APPROACH_MOVE_ID),
        completeLink(MARK_III_RECEIVER_APPROACH_MOVE_ID, SAMPLE_HANDOFF_MOVE_ID),
        completeLink(SAMPLE_HANDOFF_MOVE_ID, MARK_III_WALK_AWAY_MOVE_ID),
        completeLink(MARK_III_WALK_AWAY_MOVE_ID, 'idle'),
    ];
}

function taskRoute() {
    return {
        id: DRAWPLAYER_MARK_III_ROUTE_ID,
        label: 'Idle → enable → cross → work → carry → return → handoff → settle',
        moveIds: [
            'idle', MARK_III_APPROACH_MOVE_ID, MARK_III_APPROACH_INTERRUPT_MOVE_ID, MARK_III_APPROACH_RESUME_MOVE_ID,
            GATE_CARGO_POSITION_MOVE_ID, GATE_INSTALL_MOVE_ID,
            MARK_III_CROSS_MOVE_ID, MARK_III_CROSS_INTERRUPT_MOVE_ID, MARK_III_CROSS_RESUME_MOVE_ID,
            GATE_REMOVE_MOVE_ID, MARK_III_FAR_APPROACH_MOVE_ID,
            FAR_SIDE_SERVICE_MOVE_ID, FAR_SIDE_SERVICE_INTERRUPT_MOVE_ID, FAR_SIDE_SERVICE_RESUME_MOVE_ID,
            SAMPLE_RELEASE_MOVE_ID, MARK_III_PICKUP_MOVE_ID, MARK_III_PICKUP_INTERRUPT_MOVE_ID,
            MARK_III_PICKUP_RESUME_MOVE_ID, 'turn-right', 'attention', 'crouch',
            MARK_III_CARRY_GATE_MOVE_ID, MARK_III_CARRY_INTERRUPT_MOVE_ID, MARK_III_CARRY_RESUME_MOVE_ID,
            'stop', GATE_CARGO_REPOSITION_MOVE_ID, GATE_REINSTALL_MOVE_ID,
            MARK_III_RETURN_MOVE_ID, MARK_III_RETURN_INTERRUPT_MOVE_ID, MARK_III_RETURN_RESUME_MOVE_ID,
            MARK_III_RECEIVER_APPROACH_MOVE_ID, SAMPLE_HANDOFF_MOVE_ID, MARK_III_WALK_AWAY_MOVE_ID, 'idle',
        ],
    };
}

/** Build one portable MapData document from canonical Mark II plus the real workshop. */
export function createDrawPlayerMarkIIIWorldMapData(markIIMapData) {
    if (!markIIMapData?.moveNetworkDefinition || !markIIMapData?.sceneDefinition) {
        throw new Error('DrawPlayer Mark III needs canonical DrawPlayer Mark II MapData');
    }
    const map = createCalibratedSampleReturnMapData();
    const character = markIICharacter(markIIMapData);
    stageExistingCargo(map);

    map.sceneId = DRAWPLAYER_MARK_III_SCENE_ID;
    map.entities = [
        ...map.entities.filter((entity) => !character.instance.childIds.includes(entity.id)),
        ...character.entities,
    ];
    map.compoundDefinitions = [
        ...map.compoundDefinitions.filter((definition) => definition.id !== character.definition.id),
        { ...character.definition, label: 'DrawPlayer Mark III — Mark II Mechanical Body' },
    ];
    map.compounds = [
        ...map.compounds.filter((instance) => instance.id !== DRAWPLAYER_COMPOUND_ID),
        character.instance,
    ];

    const clipById = new Map(map.motionClips.map((clip) => [clip.id, clip]));
    for (const clip of character.motionClips) clipById.set(clip.id, clip);
    for (const travel of TRAVELS) {
        for (const group of GROUPS) clipById.set(clipId(travel.key, group.key), travelClip(travel, group));
    }
    clipById.set(PICKUP_HAND_CLIP.id, structuredClone(PICKUP_HAND_CLIP));
    map.motionClips = [...clipById.values()];

    let bindings = [...map.sceneDefinition.bindings, ...character.bindings];
    bindings = replaceBinding(bindings, 'drawplayer.stop', [
        commitBody(), motion(DRAWPLAYER_PART_TAG, 'drawplayer-mark-ii-stop', { hold: false, resume: false }),
    ]);
    bindings = replaceBinding(bindings, MARK_III_APPROACH_GATE_EVENT, travelResponses('approach-gate', { resume: false }));
    bindings = replaceBinding(bindings, MARK_III_APPROACH_INTERRUPT_EVENT, [commitBody()]);
    bindings = replaceBinding(bindings, MARK_III_APPROACH_RESUME_EVENT, travelResponses('approach-gate'));
    bindings = replaceBinding(bindings, MARK_III_APPROACH_ARRIVE_EVENT, [commitBody()]);
    bindings = replaceBinding(bindings, MARK_III_CROSS_EVENT, travelResponses('cross-gate', { resume: false }));
    bindings = replaceBinding(bindings, MARK_III_CROSS_INTERRUPT_EVENT, [commitBody()]);
    bindings = replaceBinding(bindings, MARK_III_CROSS_RESUME_EVENT, travelResponses('cross-gate'));
    bindings = replaceBinding(bindings, MARK_III_CROSS_ARRIVE_EVENT, [commitBody()]);
    bindings = replaceBinding(bindings, MARK_III_FAR_APPROACH_EVENT, travelResponses('approach-relay', { resume: false }));
    bindings = replaceBinding(bindings, MARK_III_FAR_APPROACH_ARRIVE_EVENT, [commitBody()]);
    const serviceBinding = bindings.find((binding) => binding.event === FAR_SIDE_SERVICE_EVENT);
    bindings = replaceBinding(bindings, FAR_SIDE_SERVICE_EVENT, [
        ...(serviceBinding?.responses ?? []),
        motion('drawplayer-mark-i-core-line', 'drawplayer-mark-i-reach-core', { resume: false }),
        motion('drawplayer-mark-i-left-arm', 'drawplayer-mark-i-reach-left-arm', { resume: false }),
        motion('drawplayer-mark-i-right-upper-arm', 'drawplayer-mark-i-reach-right-upper', { resume: false }),
        motion('drawplayer-mark-i-right-lower-arm', 'drawplayer-mark-i-reach-right-lower', { resume: false }),
        motion('drawplayer-mark-i-right-hand', 'drawplayer-mark-i-reach-right-hand', { resume: false }),
    ]);
    const serviceInterruptBinding = bindings.find((binding) => binding.event === 'far-side.service-interrupt');
    bindings = replaceBinding(bindings, 'far-side.service-interrupt', [
        ...(serviceInterruptBinding?.responses ?? []),
        commitBody(),
    ]);
    const serviceResumeBinding = bindings.find((binding) => binding.event === 'far-side.service-resume');
    bindings = replaceBinding(bindings, 'far-side.service-resume', [
        ...(serviceResumeBinding?.responses ?? []),
        motion('drawplayer-mark-i-core-line', 'drawplayer-mark-i-reach-core'),
        motion('drawplayer-mark-i-left-arm', 'drawplayer-mark-i-reach-left-arm'),
        motion('drawplayer-mark-i-right-upper-arm', 'drawplayer-mark-i-reach-right-upper'),
        motion('drawplayer-mark-i-right-lower-arm', 'drawplayer-mark-i-reach-right-lower'),
        motion('drawplayer-mark-i-right-hand', 'drawplayer-mark-i-reach-right-hand'),
    ]);
    const serviceCompleteBinding = bindings.find((binding) => binding.event === FAR_SIDE_SERVICE_COMPLETE_EVENT);
    bindings = replaceBinding(bindings, FAR_SIDE_SERVICE_COMPLETE_EVENT, [
        ...(serviceCompleteBinding?.responses ?? []),
        commitBody(),
    ]);
    bindings = replaceBinding(bindings, MARK_III_PICKUP_EVENT, [
        followSample('establish-translation-follow'),
        motion('drawplayer-mark-i-core-line', 'drawplayer-mark-i-reach-core', { resume: false }),
        motion('drawplayer-mark-i-left-arm', 'drawplayer-mark-i-reach-left-arm', { resume: false }),
        motion('drawplayer-mark-i-right-upper-arm', 'drawplayer-mark-i-reach-right-upper', { resume: false }),
        motion('drawplayer-mark-i-right-lower-arm', 'drawplayer-mark-i-reach-right-lower', { resume: false }),
        motionId(DRAWPLAYER_RIGHT_HAND_ID, PICKUP_HAND_CLIP.id, { resume: false }),
        motion(CALIBRATED_SAMPLE_PART_TAG, SAMPLE_PICKUP_CLIP, { hold: false, resume: false }),
    ]);
    bindings = replaceBinding(bindings, MARK_III_PICKUP_INTERRUPT_EVENT, [
        commitBody(),
        { system: 'spatial', effect: 'commit-motion-translation', targetTag: CALIBRATED_SAMPLE_PART_TAG, slot: 'transient' },
        followSample('release-translation-follow'),
    ]);
    bindings = replaceBinding(bindings, MARK_III_PICKUP_RESUME_EVENT, [
        followSample('establish-translation-follow'),
        motion('drawplayer-mark-i-core-line', 'drawplayer-mark-i-reach-core'),
        motion('drawplayer-mark-i-left-arm', 'drawplayer-mark-i-reach-left-arm'),
        motion('drawplayer-mark-i-right-upper-arm', 'drawplayer-mark-i-reach-right-upper'),
        motion('drawplayer-mark-i-right-lower-arm', 'drawplayer-mark-i-reach-right-lower'),
        motionId(DRAWPLAYER_RIGHT_HAND_ID, PICKUP_HAND_CLIP.id),
        motion(CALIBRATED_SAMPLE_PART_TAG, SAMPLE_PICKUP_CLIP, { hold: false }),
    ]);
    bindings = replaceBinding(bindings, MARK_III_PICKUP_ARRIVE_EVENT, [
        commitBody(),
        { system: 'spatial', effect: 'commit-motion-translation', targetTag: CALIBRATED_SAMPLE_PART_TAG, slot: 'transient' },
    ]);
    bindings = replaceBinding(bindings, MARK_III_CARRY_GATE_EVENT, travelResponses('carry-to-gate', { resume: false }));
    bindings = replaceBinding(bindings, MARK_III_CARRY_INTERRUPT_EVENT, [commitBody()]);
    bindings = replaceBinding(bindings, MARK_III_CARRY_RESUME_EVENT, travelResponses('carry-to-gate'));
    bindings = replaceBinding(bindings, MARK_III_CARRY_ARRIVE_EVENT, [commitBody()]);
    bindings = replaceBinding(bindings, MARK_III_RETURN_EVENT, travelResponses('return-crossing', { resume: false }));
    bindings = replaceBinding(bindings, MARK_III_RETURN_INTERRUPT_EVENT, [commitBody()]);
    bindings = replaceBinding(bindings, MARK_III_RETURN_RESUME_EVENT, travelResponses('return-crossing'));
    bindings = replaceBinding(bindings, MARK_III_RETURN_ARRIVE_EVENT, [commitBody()]);
    bindings = replaceBinding(bindings, MARK_III_RECEIVER_APPROACH_EVENT, travelResponses('receiver-approach', { resume: false }));
    bindings = replaceBinding(bindings, MARK_III_RECEIVER_ARRIVE_EVENT, [commitBody()]);
    bindings = replaceBinding(bindings, MARK_III_WALK_AWAY_EVENT, travelResponses('walk-away', { resume: false }));
    bindings = replaceBinding(bindings, MARK_III_WALK_AWAY_ARRIVE_EVENT, [commitBody()]);
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: DRAWPLAYER_MARK_III_SCENE_ID,
        label: 'DrawPlayer Mark III — Systemic World Participation v1',
        map: DRAWPLAYER_MARK_III_SCENE_ID,
        bindings,
    };

    map.manaicDefinition = map.manaicDefinition ?? { bindings: [], impulseProfiles: [], particleResponses: [] };
    const profileIds = new Set(map.manaicDefinition.impulseProfiles.map((profile) => profile.id));
    map.manaicDefinition.impulseProfiles.push(
        ...character.manaicDefinition.impulseProfiles.filter((profile) => !profileIds.has(profile.id)),
    );
    const responseIds = new Set(map.manaicDefinition.particleResponses.map((response) => response.id));
    map.manaicDefinition.particleResponses.push(
        ...character.manaicDefinition.particleResponses.filter((response) => !responseIds.has(response.id)),
    );

    const markIIBaseIds = new Set(character.moves.map((entry) => entry.id));
    const task = taskMoves(map.moveNetworkDefinition);
    const taskIds = new Set(task.map((entry) => entry.id));
    map.moveNetworkDefinition = {
        id: DRAWPLAYER_MARK_III_MOVE_NETWORK_ID,
        label: 'DrawPlayer Mark III — Systemic World Participation',
        subject: { compoundId: DRAWPLAYER_COMPOUND_ID },
        initialMoveId: 'idle',
        // Task moves come first so shared body clips are observed as the
        // concrete world action rather than as a generic Mark II gesture.
        moves: [
            ...task,
            ...character.moves.filter((entry) => !taskIds.has(entry.id)),
        ],
        links: [
            ...character.links.filter((link) => markIIBaseIds.has(link.from) && markIIBaseIds.has(link.to)),
            ...taskLinks(),
        ],
        routes: [taskRoute()],
    };
    return map;
}

export const getDrawPlayerMarkIIIPartIds = (markIIMapData) =>
    markIIMapData.compounds.find((entry) => entry.id === DRAWPLAYER_COMPOUND_ID)?.childIds.slice() ?? [];

export const getDrawPlayerMarkIIITravelClipIds = () =>
    TRAVELS.flatMap((travel) => GROUPS.map((group) => clipId(travel.key, group.key)));
