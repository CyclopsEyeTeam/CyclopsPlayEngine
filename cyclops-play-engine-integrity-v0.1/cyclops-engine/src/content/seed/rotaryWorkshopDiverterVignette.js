// Rotary Workshop Diverter v1 — orientation-selected physical consequence.
//
// One ordinary arm stays at one World position. Its current committed angle
// exposes exactly one of two finite carrier Moves. There is no selected output,
// route mode, switch state, branch owner, reservation or dynamic route system.

import {
    ROTARY_DIVERTER_ARM_TAG,
    ROTARY_DIVERTER_CARRIER_TAG,
    ROTARY_DIVERTER_RECEIVER_A_TAG,
    ROTARY_DIVERTER_RECEIVER_B_TAG,
} from '../rotaryWorkshopDiverterContent.js?v=rotary-workshop-diverter-v1-1';

export const DRAWPLAYER_COMPOUND_ID = 'drawplayer-mark-i-1';
export const DRAWPLAYER_CORE_ID = 'drawplayer-mark-i-core-1';
export const DRAWPLAYER_RIGHT_HAND_ID = 'drawplayer-mark-i-right-hand-1';
export const DRAWPLAYER_PART_TAG = 'drawplayer-mark-i-part';

export const ROTARY_DIVERTER_SCENE_ID = 'cyclops-rotary-workshop-diverter-v1';
export const ROTARY_DIVERTER_NETWORK_ID = 'cyclops-rotary-workshop-diverter-v1';
export const ROTARY_DIVERTER_ROUTE_A_ID = 'rotary-diverter-receiver-a-cycle-v1';
export const ROTARY_DIVERTER_ROUTE_B_ID = 'rotary-diverter-receiver-b-cycle-v1';

export const ROTARY_DIVERTER_BODY_ID = 'rotary-diverter-body-1';
export const ROTARY_DIVERTER_ARM_ID = 'rotary-diverter-arm-1';
export const ROTARY_DIVERTER_RECEIVER_A_ID = 'rotary-diverter-receiver-a-1';
export const ROTARY_DIVERTER_RECEIVER_B_ID = 'rotary-diverter-receiver-b-1';
export const ROTARY_DIVERTER_CARRIER_ID = 'rotary-diverter-carrier-1';

export const ROTARY_DIVERTER_ANGLE_A = 0;
export const ROTARY_DIVERTER_ANGLE_B = Math.PI / 2;
export const ROTARY_DIVERTER_TOLERANCE = 0.01;
export const ROTARY_DIVERTER_POSITION_TOLERANCE = 0.5;

export const ROTARY_DIVERTER_POSITIONS = Object.freeze({
    markStart: Object.freeze({ x: 190, y: 309.5989583333333 }),
    markOperating: Object.freeze({ x: 370, y: 309.5989583333333 }),
    body: Object.freeze({ x: 470, y: 270 }),
    arm: Object.freeze({ x: 470, y: 270 }),
    carrierStart: Object.freeze({ x: 560, y: 270 }),
    receiverA: Object.freeze({ x: 690, y: 190 }),
    receiverB: Object.freeze({ x: 690, y: 350 }),
});

export const ROTARY_DIVERTER_EVENTS = Object.freeze({
    idle: 'rotary-diverter.idle',
    approach: 'rotary-diverter.mark-approach',
    approachCommit: 'rotary-diverter.mark-approach-commit',
    rotateB: 'rotary-diverter.rotate-b',
    rotateBInterrupt: 'rotary-diverter.rotate-b-interrupt',
    rotateBResume: 'rotary-diverter.rotate-b-resume',
    rotateBCommit: 'rotary-diverter.rotate-b-commit',
    rotateA: 'rotary-diverter.rotate-a',
    rotateAInterrupt: 'rotary-diverter.rotate-a-interrupt',
    rotateAResume: 'rotary-diverter.rotate-a-resume',
    rotateACommit: 'rotary-diverter.rotate-a-commit',
    routeA: 'rotary-diverter.route-a',
    routeAInterrupt: 'rotary-diverter.route-a-interrupt',
    routeAResume: 'rotary-diverter.route-a-resume',
    routeACommit: 'rotary-diverter.route-a-commit',
    returnA: 'rotary-diverter.return-a',
    returnACommit: 'rotary-diverter.return-a-commit',
    routeB: 'rotary-diverter.route-b',
    routeBInterrupt: 'rotary-diverter.route-b-interrupt',
    routeBResume: 'rotary-diverter.route-b-resume',
    routeBCommit: 'rotary-diverter.route-b-commit',
    returnB: 'rotary-diverter.return-b',
    returnBCommit: 'rotary-diverter.return-b-commit',
});

export const ROTARY_DIVERTER_MOVE_IDS = Object.freeze({
    idle: 'rotary-diverter-idle',
    approach: 'rotary-diverter-mark-approach',
    approachCommit: 'rotary-diverter-mark-approach-commit',
    rotateB: 'rotary-diverter-rotate-b',
    rotateBInterrupt: 'rotary-diverter-rotate-b-interrupt',
    rotateBResume: 'rotary-diverter-rotate-b-resume',
    rotateBCommit: 'rotary-diverter-rotate-b-commit',
    rotateA: 'rotary-diverter-rotate-a',
    rotateAInterrupt: 'rotary-diverter-rotate-a-interrupt',
    rotateAResume: 'rotary-diverter-rotate-a-resume',
    rotateACommit: 'rotary-diverter-rotate-a-commit',
    routeA: 'rotary-diverter-route-a',
    routeAInterrupt: 'rotary-diverter-route-a-interrupt',
    routeAResume: 'rotary-diverter-route-a-resume',
    routeACommit: 'rotary-diverter-route-a-commit',
    returnA: 'rotary-diverter-return-a',
    returnACommit: 'rotary-diverter-return-a-commit',
    routeB: 'rotary-diverter-route-b',
    routeBInterrupt: 'rotary-diverter-route-b-interrupt',
    routeBResume: 'rotary-diverter-route-b-resume',
    routeBCommit: 'rotary-diverter-route-b-commit',
    returnB: 'rotary-diverter-return-b',
    returnBCommit: 'rotary-diverter-return-b-commit',
});

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const confirmClip = Object.freeze({
    id: 'rotary-diverter-idle-confirm', label: 'Rotary Diverter — Ready', duration: 1, loop: false,
    tracks: [track('brightness', [k(0, 1), k(1, 1)])],
});
const approachClip = Object.freeze({
    id: 'rotary-diverter-mark-approach', label: 'Rotary Diverter — Mark Approaches', duration: 980, loop: false,
    tracks: [track('offsetX', [k(0, 0), k(260, 34), k(650, 126), k(980, 180)])],
});
const rotateBClip = Object.freeze({
    id: 'rotary-diverter-arm-to-b', label: 'Rotary Diverter — Arm to Receiver B', duration: 1100, loop: false,
    tracks: [track('rotation', [
        k(0, 0), k(220, ROTARY_DIVERTER_ANGLE_B * 0.1), k(590, ROTARY_DIVERTER_ANGLE_B * 0.56),
        k(930, ROTARY_DIVERTER_ANGLE_B * 0.92), k(1100, ROTARY_DIVERTER_ANGLE_B),
    ])],
});
const rotateAClip = Object.freeze({
    id: 'rotary-diverter-arm-to-a', label: 'Rotary Diverter — Arm to Receiver A', duration: 1100, loop: false,
    tracks: [track('rotation', [
        k(0, 0), k(220, -ROTARY_DIVERTER_ANGLE_B * 0.1), k(590, -ROTARY_DIVERTER_ANGLE_B * 0.56),
        k(930, -ROTARY_DIVERTER_ANGLE_B * 0.92), k(1100, -ROTARY_DIVERTER_ANGLE_B),
    ])],
});
const handReachClip = Object.freeze({
    id: 'rotary-diverter-mark-hand-reach', label: 'Rotary Diverter — Mark Operates Arm', duration: 1100, loop: false,
    tracks: [
        track('offsetX', [k(0, 0), k(420, 24), k(1100, 38)]),
        track('offsetY', [k(0, 0), k(420, -18), k(1100, -31)]),
        track('rotation', [k(0, 0), k(550, -0.16), k(1100, -0.28)]),
    ],
});
const handReleaseClip = Object.freeze({
    id: 'rotary-diverter-mark-hand-release', label: 'Rotary Diverter — Mark Releases Arm', duration: 820, loop: false,
    tracks: [
        track('offsetX', [k(0, 38), k(820, 0)]),
        track('offsetY', [k(0, -31), k(820, 0)]),
        track('rotation', [k(0, -0.28), k(820, 0)]),
    ],
});
const carrierToAClip = Object.freeze({
    id: 'rotary-diverter-carrier-to-a', label: 'Rotary Diverter — Carrier to Receiver A', duration: 1200, loop: false,
    tracks: [
        track('offsetX', [k(0, 0), k(380, 34), k(820, 92), k(1200, 130)]),
        track('offsetY', [k(0, 0), k(380, -16), k(820, -56), k(1200, -80)]),
    ],
});
const carrierFromAClip = Object.freeze({
    id: 'rotary-diverter-carrier-from-a', label: 'Rotary Diverter — Carrier Returns from A', duration: 1000, loop: false,
    tracks: [track('offsetX', [k(0, 0), k(1000, -130)]), track('offsetY', [k(0, 0), k(1000, 80)])],
});
const carrierToBClip = Object.freeze({
    id: 'rotary-diverter-carrier-to-b', label: 'Rotary Diverter — Carrier to Receiver B', duration: 1200, loop: false,
    tracks: [
        track('offsetX', [k(0, 0), k(380, 34), k(820, 92), k(1200, 130)]),
        track('offsetY', [k(0, 0), k(380, 16), k(820, 56), k(1200, 80)]),
    ],
});
const carrierFromBClip = Object.freeze({
    id: 'rotary-diverter-carrier-from-b', label: 'Rotary Diverter — Carrier Returns from B', duration: 1000, loop: false,
    tracks: [track('offsetX', [k(0, 0), k(1000, -130)]), track('offsetY', [k(0, 0), k(1000, -80)])],
});

export const ROTARY_DIVERTER_CLIPS = Object.freeze({
    confirm: confirmClip,
    approach: approachClip,
    rotateB: rotateBClip,
    rotateA: rotateAClip,
    handReach: handReachClip,
    handRelease: handReleaseClip,
    carrierToA: carrierToAClip,
    carrierFromA: carrierFromAClip,
    carrierToB: carrierToBClip,
    carrierFromB: carrierFromBClip,
});

const motion = (targetId, motionClip, options = {}) => ({
    system: 'motion', targetId, motionClip, slot: 'transient', hold: true, resume: false, ...options,
});
const motionTag = (targetTag, motionClip, options = {}) => ({
    system: 'motion', targetTag, motionClip, slot: 'transient', hold: true, resume: false, ...options,
});
const commitTranslation = (targetTag) => ({
    system: 'spatial', effect: 'commit-motion-translation', targetTag, slot: 'transient',
});
const commitOrientation = () => ({
    system: 'spatial', effect: 'commit-motion-spatial', targetTag: ROTARY_DIVERTER_ARM_TAG, slot: 'transient',
});
const binding = (event, responses) => ({ event, cooldownMs: 0, responses });
const sceneBindings = () => [
    binding(ROTARY_DIVERTER_EVENTS.idle, [motion(DRAWPLAYER_CORE_ID, confirmClip.id, { hold: false })]),
    binding(ROTARY_DIVERTER_EVENTS.approach, [motionTag(DRAWPLAYER_PART_TAG, approachClip.id)]),
    binding(ROTARY_DIVERTER_EVENTS.approachCommit, [commitTranslation(DRAWPLAYER_PART_TAG)]),
    binding(ROTARY_DIVERTER_EVENTS.rotateB, [
        motion(ROTARY_DIVERTER_ARM_ID, rotateBClip.id),
        motion(DRAWPLAYER_RIGHT_HAND_ID, handReachClip.id),
    ]),
    binding(ROTARY_DIVERTER_EVENTS.rotateBInterrupt, [commitOrientation()]),
    binding(ROTARY_DIVERTER_EVENTS.rotateBResume, [motion(ROTARY_DIVERTER_ARM_ID, rotateBClip.id, { resume: true })]),
    binding(ROTARY_DIVERTER_EVENTS.rotateBCommit, [commitOrientation()]),
    binding(ROTARY_DIVERTER_EVENTS.rotateA, [
        motion(ROTARY_DIVERTER_ARM_ID, rotateAClip.id),
        motion(DRAWPLAYER_RIGHT_HAND_ID, handReleaseClip.id),
    ]),
    binding(ROTARY_DIVERTER_EVENTS.rotateAInterrupt, [commitOrientation()]),
    binding(ROTARY_DIVERTER_EVENTS.rotateAResume, [motion(ROTARY_DIVERTER_ARM_ID, rotateAClip.id, { resume: true })]),
    binding(ROTARY_DIVERTER_EVENTS.rotateACommit, [commitOrientation()]),
    binding(ROTARY_DIVERTER_EVENTS.routeA, [motion(ROTARY_DIVERTER_CARRIER_ID, carrierToAClip.id)]),
    binding(ROTARY_DIVERTER_EVENTS.routeAInterrupt, [commitTranslation(ROTARY_DIVERTER_CARRIER_TAG)]),
    binding(ROTARY_DIVERTER_EVENTS.routeAResume, [motion(ROTARY_DIVERTER_CARRIER_ID, carrierToAClip.id, { resume: true })]),
    binding(ROTARY_DIVERTER_EVENTS.routeACommit, [commitTranslation(ROTARY_DIVERTER_CARRIER_TAG)]),
    binding(ROTARY_DIVERTER_EVENTS.returnA, [motion(ROTARY_DIVERTER_CARRIER_ID, carrierFromAClip.id)]),
    binding(ROTARY_DIVERTER_EVENTS.returnACommit, [commitTranslation(ROTARY_DIVERTER_CARRIER_TAG)]),
    binding(ROTARY_DIVERTER_EVENTS.routeB, [motion(ROTARY_DIVERTER_CARRIER_ID, carrierToBClip.id)]),
    binding(ROTARY_DIVERTER_EVENTS.routeBInterrupt, [commitTranslation(ROTARY_DIVERTER_CARRIER_TAG)]),
    binding(ROTARY_DIVERTER_EVENTS.routeBResume, [motion(ROTARY_DIVERTER_CARRIER_ID, carrierToBClip.id, { resume: true })]),
    binding(ROTARY_DIVERTER_EVENTS.routeBCommit, [commitTranslation(ROTARY_DIVERTER_CARRIER_TAG)]),
    binding(ROTARY_DIVERTER_EVENTS.returnB, [motion(ROTARY_DIVERTER_CARRIER_ID, carrierFromBClip.id)]),
    binding(ROTARY_DIVERTER_EVENTS.returnBCommit, [commitTranslation(ROTARY_DIVERTER_CARRIER_TAG)]),
];

const completeOnly = Object.freeze({ entering: 'invalid', active: 'invalid', exiting: 'invalid', complete: 'clean' });
const activeOnly = Object.freeze({ entering: 'workable', active: 'workable', exiting: 'workable', complete: 'invalid' });
const completeLink = (from, to, extra = {}) => ({
    from, to, compatibility: 'clean', phaseCompatibility: { ...completeOnly }, ...extra,
});
const interruptLink = (from, to) => ({
    from, to, compatibility: 'workable', phaseCompatibility: { ...activeOnly },
});
export const rotaryDiverterAngleRequirement = (orientation) => ({
    requiresEntityOrientations: [{
        entityId: ROTARY_DIVERTER_ARM_ID,
        orientation,
        tolerance: ROTARY_DIVERTER_TOLERANCE,
    }],
});
const carrierPositionRequirement = (position) => ({
    requiresEntityPositions: [{
        entityId: ROTARY_DIVERTER_CARRIER_ID,
        position: { ...position },
        tolerance: ROTARY_DIVERTER_POSITION_TOLERANCE,
    }],
});

const move = (id, label, event, entityId, clip, entry, exit) => ({
    id,
    label,
    kind: 'bounded',
    performance: { sceneEvent: event },
    entry,
    exit,
    phaseSource: { entityId, slot: 'transient', motionClipId: clip.id },
    phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
});
const moves = () => {
    const id = ROTARY_DIVERTER_MOVE_IDS;
    const e = ROTARY_DIVERTER_EVENTS;
    return [
        move(id.idle, 'Diverter Station Ready', e.idle, DRAWPLAYER_CORE_ID, confirmClip,
            'fresh workshop at physical angle A', 'Mark or carrier may act'),
        move(id.approach, 'Mark Approaches Diverter', e.approach, DRAWPLAYER_CORE_ID, approachClip,
            'Mark at workshop start', 'Mark presented beside the arm'),
        move(id.approachCommit, 'Commit Mark at Diverter', e.approachCommit, DRAWPLAYER_CORE_ID, approachClip,
            'approach complete', 'Mark World position committed beside arm'),
        move(id.rotateB, 'Rotate Diverter toward B', e.rotateB, ROTARY_DIVERTER_ARM_ID, rotateBClip,
            'arm physically at angle A', 'arm presented at angle B'),
        move(id.rotateBInterrupt, 'Interrupt Rotation toward B', e.rotateBInterrupt, ROTARY_DIVERTER_ARM_ID, rotateBClip,
            'rotation toward B active', 'intermediate angle committed and paused'),
        move(id.rotateBResume, 'Resume Rotation toward B', e.rotateBResume, ROTARY_DIVERTER_ARM_ID, rotateBClip,
            'rotation toward B paused', 'same playhead reaches B presentation'),
        move(id.rotateBCommit, 'Commit Diverter Angle B', e.rotateBCommit, ROTARY_DIVERTER_ARM_ID, rotateBClip,
            'B pixels; prior World angle', 'angle B is World truth'),
        move(id.rotateA, 'Rotate Diverter toward A', e.rotateA, ROTARY_DIVERTER_ARM_ID, rotateAClip,
            'arm physically at angle B', 'arm presented at angle A'),
        move(id.rotateAInterrupt, 'Interrupt Rotation toward A', e.rotateAInterrupt, ROTARY_DIVERTER_ARM_ID, rotateAClip,
            'rotation toward A active', 'intermediate angle committed and paused'),
        move(id.rotateAResume, 'Resume Rotation toward A', e.rotateAResume, ROTARY_DIVERTER_ARM_ID, rotateAClip,
            'rotation toward A paused', 'same playhead reaches A presentation'),
        move(id.rotateACommit, 'Commit Diverter Angle A', e.rotateACommit, ROTARY_DIVERTER_ARM_ID, rotateAClip,
            'A pixels; prior World angle', 'angle A is World truth'),
        move(id.routeA, 'Send Carrier to Receiver A', e.routeA, ROTARY_DIVERTER_CARRIER_ID, carrierToAClip,
            'carrier at start; arm physically at A', 'carrier presented at receiver A'),
        move(id.routeAInterrupt, 'Interrupt Carrier toward A', e.routeAInterrupt, ROTARY_DIVERTER_CARRIER_ID, carrierToAClip,
            'carrier A traversal active', 'partial carrier position committed and paused'),
        move(id.routeAResume, 'Resume Carrier toward A', e.routeAResume, ROTARY_DIVERTER_CARRIER_ID, carrierToAClip,
            'carrier A traversal paused', 'same playhead reaches receiver A'),
        move(id.routeACommit, 'Commit Carrier at Receiver A', e.routeACommit, ROTARY_DIVERTER_CARRIER_ID, carrierToAClip,
            'carrier A pixels; prior World position', 'carrier World position is receiver A'),
        move(id.returnA, 'Return Carrier from Receiver A', e.returnA, ROTARY_DIVERTER_CARRIER_ID, carrierFromAClip,
            'carrier physically at receiver A', 'carrier presented at workshop start'),
        move(id.returnACommit, 'Commit Carrier Return from A', e.returnACommit, ROTARY_DIVERTER_CARRIER_ID, carrierFromAClip,
            'return A complete', 'carrier World position restored'),
        move(id.routeB, 'Send Carrier to Receiver B', e.routeB, ROTARY_DIVERTER_CARRIER_ID, carrierToBClip,
            'carrier at start; arm physically at B', 'carrier presented at receiver B'),
        move(id.routeBInterrupt, 'Interrupt Carrier toward B', e.routeBInterrupt, ROTARY_DIVERTER_CARRIER_ID, carrierToBClip,
            'carrier B traversal active', 'partial carrier position committed and paused'),
        move(id.routeBResume, 'Resume Carrier toward B', e.routeBResume, ROTARY_DIVERTER_CARRIER_ID, carrierToBClip,
            'carrier B traversal paused', 'same playhead reaches receiver B'),
        move(id.routeBCommit, 'Commit Carrier at Receiver B', e.routeBCommit, ROTARY_DIVERTER_CARRIER_ID, carrierToBClip,
            'carrier B pixels; prior World position', 'carrier World position is receiver B'),
        move(id.returnB, 'Return Carrier from Receiver B', e.returnB, ROTARY_DIVERTER_CARRIER_ID, carrierFromBClip,
            'carrier physically at receiver B', 'carrier presented at workshop start'),
        move(id.returnBCommit, 'Commit Carrier Return from B', e.returnBCommit, ROTARY_DIVERTER_CARRIER_ID, carrierFromBClip,
            'return B complete', 'carrier World position restored'),
    ];
};

const links = () => {
    const id = ROTARY_DIVERTER_MOVE_IDS;
    const angleA = rotaryDiverterAngleRequirement(ROTARY_DIVERTER_ANGLE_A);
    const angleB = rotaryDiverterAngleRequirement(ROTARY_DIVERTER_ANGLE_B);
    const carrierStart = carrierPositionRequirement(ROTARY_DIVERTER_POSITIONS.carrierStart);
    const routeA = { ...angleA, ...carrierStart };
    const routeB = { ...angleB, ...carrierStart };
    const atA = carrierPositionRequirement(ROTARY_DIVERTER_POSITIONS.receiverA);
    const atB = carrierPositionRequirement(ROTARY_DIVERTER_POSITIONS.receiverB);
    const general = (from) => [
        completeLink(from, id.routeA, routeA),
        completeLink(from, id.routeB, routeB),
        completeLink(from, id.rotateB, angleA),
        completeLink(from, id.rotateA, angleB),
        completeLink(from, id.returnA, atA),
        completeLink(from, id.returnB, atB),
    ];
    return [
        completeLink(id.idle, id.approach),
        ...general(id.idle),
        completeLink(id.approach, id.approachCommit),
        ...general(id.approachCommit),

        interruptLink(id.rotateB, id.rotateBInterrupt),
        completeLink(id.rotateB, id.rotateBCommit),
        completeLink(id.rotateBInterrupt, id.rotateBResume),
        completeLink(id.rotateBInterrupt, id.routeA, routeA),
        completeLink(id.rotateBInterrupt, id.routeB, routeB),
        interruptLink(id.rotateBResume, id.rotateBInterrupt),
        completeLink(id.rotateBResume, id.rotateBCommit),
        completeLink(id.rotateBResume, id.routeA, routeA),
        completeLink(id.rotateBResume, id.routeB, routeB),
        completeLink(id.rotateBCommit, id.routeA, routeA),
        completeLink(id.rotateBCommit, id.routeB, routeB),
        completeLink(id.rotateBCommit, id.rotateA, angleB),
        completeLink(id.rotateBCommit, id.returnA, atA),
        completeLink(id.rotateBCommit, id.returnB, atB),

        interruptLink(id.rotateA, id.rotateAInterrupt),
        completeLink(id.rotateA, id.rotateACommit),
        completeLink(id.rotateAInterrupt, id.rotateAResume),
        completeLink(id.rotateAInterrupt, id.routeA, routeA),
        completeLink(id.rotateAInterrupt, id.routeB, routeB),
        interruptLink(id.rotateAResume, id.rotateAInterrupt),
        completeLink(id.rotateAResume, id.rotateACommit),
        completeLink(id.rotateAResume, id.routeA, routeA),
        completeLink(id.rotateAResume, id.routeB, routeB),
        completeLink(id.rotateACommit, id.routeA, routeA),
        completeLink(id.rotateACommit, id.routeB, routeB),
        completeLink(id.rotateACommit, id.rotateB, angleA),
        completeLink(id.rotateACommit, id.returnA, atA),
        completeLink(id.rotateACommit, id.returnB, atB),

        interruptLink(id.routeA, id.routeAInterrupt),
        completeLink(id.routeA, id.routeACommit),
        completeLink(id.routeAInterrupt, id.routeAResume),
        interruptLink(id.routeAResume, id.routeAInterrupt),
        completeLink(id.routeAResume, id.routeACommit),
        completeLink(id.routeACommit, id.returnA, atA),
        completeLink(id.routeACommit, id.rotateB, angleA),
        completeLink(id.returnA, id.returnACommit),
        ...general(id.returnACommit),

        interruptLink(id.routeB, id.routeBInterrupt),
        completeLink(id.routeB, id.routeBCommit),
        completeLink(id.routeBInterrupt, id.routeBResume),
        interruptLink(id.routeBResume, id.routeBInterrupt),
        completeLink(id.routeBResume, id.routeBCommit),
        completeLink(id.routeBCommit, id.returnB, atB),
        completeLink(id.routeBCommit, id.rotateA, angleB),
        completeLink(id.returnB, id.returnBCommit),
        ...general(id.returnBCommit),
    ];
};

function shiftedMark(markIIMapData) {
    const sourceInstance = markIIMapData.compounds.find((entry) => entry.id === DRAWPLAYER_COMPOUND_ID);
    const definition = markIIMapData.compoundDefinitions.find((entry) => entry.id === sourceInstance?.definitionId);
    if (!sourceInstance || !definition) throw new Error('Rotary Diverter needs the canonical Mark III mechanical body');
    const ids = new Set(sourceInstance.childIds);
    const dx = ROTARY_DIVERTER_POSITIONS.markStart.x - sourceInstance.anchor.x;
    const dy = ROTARY_DIVERTER_POSITIONS.markStart.y - sourceInstance.anchor.y;
    return {
        definition: { ...structuredClone(definition), label: 'DrawPlayer Mark III — Diverter Operator' },
        instance: { ...structuredClone(sourceInstance), anchor: { ...ROTARY_DIVERTER_POSITIONS.markStart } },
        entities: markIIMapData.entities.filter((entry) => ids.has(entry.id)).map((entry) => ({
            ...structuredClone(entry),
            position: { x: entry.position.x + dx, y: entry.position.y + dy },
        })),
    };
}

export function createRotaryWorkshopDiverterMapData(markIIMapData) {
    if (!markIIMapData?.compounds || !markIIMapData?.compoundDefinitions) {
        throw new Error('Rotary Diverter needs canonical DrawPlayer Mark II MapData');
    }
    const mark = shiftedMark(markIIMapData);
    const clips = Object.values(ROTARY_DIVERTER_CLIPS).map((clip) => structuredClone(clip));
    const id = ROTARY_DIVERTER_MOVE_IDS;
    return {
        formatVersion: markIIMapData.formatVersion,
        size: structuredClone(markIIMapData.size),
        tiles: structuredClone(markIIMapData.tiles),
        playerSpawn: { x: 80, y: 410 },
        entities: [
            ...mark.entities,
            { definition: 'rotary-diverter-body', id: ROTARY_DIVERTER_BODY_ID, position: { ...ROTARY_DIVERTER_POSITIONS.body }, initialState: 'ON' },
            { definition: 'rotary-diverter-arm', id: ROTARY_DIVERTER_ARM_ID, position: { ...ROTARY_DIVERTER_POSITIONS.arm }, initialState: 'ON' },
            { definition: 'rotary-diverter-receiver-a', id: ROTARY_DIVERTER_RECEIVER_A_ID, position: { ...ROTARY_DIVERTER_POSITIONS.receiverA }, initialState: 'ON' },
            { definition: 'rotary-diverter-receiver-b', id: ROTARY_DIVERTER_RECEIVER_B_ID, position: { ...ROTARY_DIVERTER_POSITIONS.receiverB }, initialState: 'ON' },
            { definition: 'rotary-diverter-carrier', id: ROTARY_DIVERTER_CARRIER_ID, position: { ...ROTARY_DIVERTER_POSITIONS.carrierStart }, initialState: 'ON' },
        ],
        sceneId: ROTARY_DIVERTER_SCENE_ID,
        sceneDefinition: {
            id: ROTARY_DIVERTER_SCENE_ID,
            label: 'Cyclops Rotary Workshop Diverter v1 — Orientation Selects Consequence',
            map: ROTARY_DIVERTER_SCENE_ID,
            environment: {},
            bindings: sceneBindings(),
            entry: [],
        },
        particleDefinitions: [],
        manaicDefinition: null,
        eyePerformanceDefinition: null,
        compoundDefinitions: [mark.definition],
        motionClips: clips,
        moveNetworkDefinition: {
            id: ROTARY_DIVERTER_NETWORK_ID,
            label: 'Rotary Diverter v1 — Physical Angle Selects One Receiver',
            subject: { compoundId: DRAWPLAYER_COMPOUND_ID },
            initialMoveId: id.idle,
            moves: moves(),
            links: links(),
            routes: [
                {
                    id: ROTARY_DIVERTER_ROUTE_A_ID,
                    label: 'Physical angle A → receiver A → return',
                    moveIds: [id.idle, id.approach, id.approachCommit, id.routeA, id.routeAInterrupt,
                        id.routeAResume, id.routeACommit, id.returnA, id.returnACommit],
                },
                {
                    id: ROTARY_DIVERTER_ROUTE_B_ID,
                    label: 'Physical angle B → receiver B → return',
                    moveIds: [id.rotateB, id.rotateBInterrupt, id.rotateBResume, id.rotateBCommit,
                        id.routeB, id.routeBInterrupt, id.routeBResume, id.routeBCommit,
                        id.returnB, id.returnBCommit, id.rotateA, id.rotateAInterrupt, id.rotateAResume, id.rotateACommit],
                },
            ],
            directControl: {
                roles: [
                    {
                        id: 'rotary-diverter-mark', label: 'Move Mark to Diverter',
                        targetTags: [DRAWPLAYER_PART_TAG], focusTags: [DRAWPLAYER_PART_TAG],
                        moveIds: [id.approach, id.approachCommit],
                    },
                    {
                        id: 'rotary-diverter-arm', label: 'Operate Diverter Arm',
                        targetTags: [ROTARY_DIVERTER_ARM_TAG], focusTags: [ROTARY_DIVERTER_ARM_TAG],
                        moveIds: [id.rotateB, id.rotateBInterrupt, id.rotateBResume, id.rotateBCommit,
                            id.rotateA, id.rotateAInterrupt, id.rotateAResume, id.rotateACommit],
                    },
                    {
                        id: 'rotary-diverter-route-a', label: 'Route Carrier through A',
                        targetTags: [ROTARY_DIVERTER_RECEIVER_A_TAG], focusTags: [ROTARY_DIVERTER_RECEIVER_A_TAG],
                        moveIds: [id.routeA, id.routeAInterrupt, id.routeAResume, id.routeACommit, id.returnA, id.returnACommit],
                    },
                    {
                        id: 'rotary-diverter-route-b', label: 'Route Carrier through B',
                        targetTags: [ROTARY_DIVERTER_RECEIVER_B_TAG], focusTags: [ROTARY_DIVERTER_RECEIVER_B_TAG],
                        moveIds: [id.routeB, id.routeBInterrupt, id.routeBResume, id.routeBCommit, id.returnB, id.returnBCommit],
                    },
                ],
            },
        },
        compounds: [mark.instance],
    };
}

export const ROTARY_DIVERTER_PRESSURE = Object.freeze({
    orientationSelectedConsequence: 'PROVEN — ONE CURRENT WORLD ANGLE SELECTS EXACTLY ONE RECEIVER',
    multiBranchPhysicalRouting: 'SUFFICIENT — TWO FINITE AUTHORED MOVES/ROUTES EXPRESS THE BRANCH',
    generalizedMechanismState: 'NOT EARNED',
    enumModeState: 'NOT EARNED',
    routeSelectionState: 'NOT EARNED',
    generalizedPredicates: 'NOT EARNED',
    arbitraryConditions: 'NOT EARNED',
    routeReservation: 'NOT EARNED',
    occupancy: 'NOT EARNED',
    locking: 'NOT EARNED',
    transactionalRouting: 'NOT EARNED',
    dynamicRouteGeneration: 'NOT EARNED',
    collision: 'NOT EARNED',
    physics: 'NOT EARNED',
    transformHierarchy: 'NOT EARNED',
    liveDiverterChange: 'SUFFICIENT — FINITE MOVE PHASE WITHHOLDS ROTATION UNTIL ACCEPTED CARRIER MOTION COMMITS',
});

export const ROTARY_DIVERTER_AUTHORING_DELTA = Object.freeze({
    entities: 5,
    compounds: 0,
    clips: 10,
    sceneBindings: 23,
    sceneEvents: 23,
    moves: 23,
    links: 70,
    routes: 2,
    roles: 4,
});
