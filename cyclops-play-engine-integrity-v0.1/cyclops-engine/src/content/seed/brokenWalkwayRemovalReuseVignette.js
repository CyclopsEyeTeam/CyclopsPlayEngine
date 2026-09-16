// Broken Walkway Removal & Reuse v1.
//
// The exact three ordinary plank entities first become a walkway, are used,
// are physically removed, spend time with no contextual function, and are
// then arranged as a raised service access bed for the existing inspection
// trolley. A final authored return proves that neither function is historical.
// Availability reads only current entity positions through the already-earned
// Move Network receptor. There is no mode, inventory, role mutation, reusable-
// object runtime, predicate framework, construction state or dynamic route.

import {
    createPersistentWorldTransformationMapData,
    PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS,
    PERSISTENT_WORLD_TRANSFORMATION_ROUTE_ID,
    WALKWAY_PLANK_ID,
    WALKWAY_PLANK_BODY_ID,
    WALKWAY_INSTALLED_POSITION,
    WALKWAY_MARK_HOME_POSITION,
    getWalkwayPlankPartIds,
    walkwayInstalledRequirements,
} from './persistentWorldTransformationVignette.js?v=broken-walkway-removal-reuse-v1-1';
import {
    DRAWPLAYER_CORE_ID,
    DRAWPLAYER_RIGHT_HAND_ID,
    DRAWPLAYER_PART_TAG,
} from './drawplayerMarkIIIWorldVignette.js?v=broken-walkway-removal-reuse-v1-1';
import {
    DOWNSTREAM_PARTICIPANT_CORE_ID,
    DOWNSTREAM_PARTICIPANT_LENS_ID,
} from './installedBeamDownstreamTaskVignette.js?v=broken-walkway-removal-reuse-v1-1';
import { FIELD_SERVICE_POSITIONS } from './twoZoneFieldServiceVignette.js?v=broken-walkway-removal-reuse-v1-1';
import { OPEN_GATE_TRAVELLER_TAG } from '../openGateTravellerContent.js?v=open-gate-traversal-v1-1';
import {
    WALKWAY_PLANK_PART_TAG,
    SERVICE_RAMP_BAY_TAG,
    SERVICE_RAMP_PLATFORM_TAG,
} from '../brokenWalkwayContent.js?v=broken-walkway-removal-reuse-v1-1';

export const BROKEN_WALKWAY_REUSE_SCENE_ID = 'cyclops-broken-walkway-removal-reuse-v1';
export const BROKEN_WALKWAY_REUSE_NETWORK_ID = 'cyclops-broken-walkway-removal-reuse-v1';
export const BROKEN_WALKWAY_REUSE_ROUTE_ID = 'broken-walkway-removal-reuse-v1';

export const SERVICE_RAMP_BAY_ID = 'broken-walkway-service-ramp-bay-1';
export const SERVICE_RAMP_PLATFORM_ID = 'broken-walkway-service-ramp-platform-1';
export const SERVICE_RAMP_BAY_POSITION = Object.freeze({ x: 805, y: 405 });
export const SERVICE_RAMP_PLATFORM_POSITION = Object.freeze({ x: 1060, y: 270 });

export const WALKWAY_REMOVAL_MARK_POSITION = Object.freeze({ x: 410, y: 294.3333333333333 });
export const SERVICE_RAMP_PREINSTALL_MARK_POSITION = Object.freeze({ x: 850, y: 299.3333333333333 });
export const SERVICE_RAMP_INSTALL_MARK_POSITION = Object.freeze({ x: 880, y: 299.3333333333333 });
export const SERVICE_RAMP_MARK_CLEAR_POSITION = Object.freeze({ x: 800, y: 290 });
export const SERVICE_RAMP_TROLLEY_POSITION = Object.freeze({ x: 950, y: 285 });
export const SERVICE_RAMP_PLANK_BODY_POSITION = Object.freeze({ x: 960, y: 310 });
export const SERVICE_RAMP_PLANK_LEFT_POSITION = Object.freeze({ x: 900, y: 345 });
export const SERVICE_RAMP_PLANK_RIGHT_POSITION = Object.freeze({ x: 1020, y: 345 });

export const SERVICE_RAMP_RETURN_REMOVAL_MARK_POSITION = Object.freeze({ x: 780, y: 270 });
export const WALKWAY_RETURN_PREINSTALL_MARK_POSITION = Object.freeze({ x: 380, y: 315 });
export const WALKWAY_RETURN_INSTALL_MARK_POSITION = Object.freeze({ x: 350, y: 315 });

const [PLANK_BODY_ID, PLANK_LEFT_ID, PLANK_RIGHT_ID] = getWalkwayPlankPartIds();

export const BROKEN_WALKWAY_REUSE_MOVE_IDS = Object.freeze({
    removeAcquire: 'broken-walkway-reuse-remove-acquire',
    removeLift: 'broken-walkway-reuse-remove-lift',
    removeLiftInterrupt: 'broken-walkway-reuse-remove-lift-interrupt',
    removeLiftResume: 'broken-walkway-reuse-remove-lift-resume',
    removeCommit: 'broken-walkway-reuse-remove-commit',
    carryToRamp: 'broken-walkway-reuse-carry-to-ramp',
    carryToRampInterrupt: 'broken-walkway-reuse-carry-to-ramp-interrupt',
    carryToRampResume: 'broken-walkway-reuse-carry-to-ramp-resume',
    rampAlign: 'broken-walkway-reuse-ramp-align',
    rampAlignInterrupt: 'broken-walkway-reuse-ramp-align-interrupt',
    rampAlignResume: 'broken-walkway-reuse-ramp-align-resume',
    rampSeat: 'broken-walkway-reuse-ramp-seat',
    rampRelease: 'broken-walkway-reuse-ramp-release',
    rampSettle: 'broken-walkway-reuse-ramp-settle',
    rampSettleArrive: 'broken-walkway-reuse-ramp-settle-arrive',
    trolleyAscend: 'broken-walkway-reuse-trolley-ascend',
    trolleyAscendInterrupt: 'broken-walkway-reuse-trolley-ascend-interrupt',
    trolleyAscendResume: 'broken-walkway-reuse-trolley-ascend-resume',
    trolleyArrive: 'broken-walkway-reuse-trolley-arrive',
    trolleyService: 'broken-walkway-reuse-trolley-service',
    trolleyServiceComplete: 'broken-walkway-reuse-trolley-service-complete',
    returnAcquire: 'broken-walkway-reuse-return-acquire',
    returnRemove: 'broken-walkway-reuse-return-remove',
    returnRemoveCommit: 'broken-walkway-reuse-return-remove-commit',
    returnCarry: 'broken-walkway-reuse-return-carry',
    returnAlign: 'broken-walkway-reuse-return-align',
    returnSeat: 'broken-walkway-reuse-return-seat',
    returnRelease: 'broken-walkway-reuse-return-release',
    returnSettle: 'broken-walkway-reuse-return-settle',
    returnSettleArrive: 'broken-walkway-reuse-return-settle-arrive',
});

export const BROKEN_WALKWAY_REUSE_EVENTS = Object.freeze(
    Object.fromEntries(Object.entries(BROKEN_WALKWAY_REUSE_MOVE_IDS)
        .map(([key, id]) => [key, id.replaceAll('-', '.')]))
);

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const travelClip = (id, label, from, to, duration) => ({
    id, label, duration, loop: false,
    tracks: [
        track('offsetX', [k(0, 0), k(duration * 0.3, (to.x - from.x) * 0.2), k(duration * 0.72, (to.x - from.x) * 0.78), k(duration, to.x - from.x)]),
        track('offsetY', [k(0, 0), k(duration * 0.34, (to.y - from.y) * 0.24 - 2), k(duration * 0.74, (to.y - from.y) * 0.82), k(duration, to.y - from.y)]),
    ],
});
const confirmClip = (id, label, duration = 1) => ({
    id, label, duration, loop: false,
    tracks: [track('brightness', [k(0, 1), k(duration, 1)])],
});

export const BROKEN_WALKWAY_REUSE_CLIPS = Object.freeze({
    grip: {
        id: 'broken-walkway-reuse-grip', label: 'Removal & Reuse — Grip Existing Plank', duration: 620, loop: false,
        tracks: [track('rotation', [k(0, 0), k(260, -0.08), k(620, 0)]), track('scale', [k(0, 1), k(280, 1.04), k(620, 1)])],
    },
    removeLift: travelClip('broken-walkway-reuse-remove-lift', 'Removal & Reuse — Lift Walkway Clear', WALKWAY_MARK_HOME_POSITION, WALKWAY_REMOVAL_MARK_POSITION, 1040),
    removeCommit: confirmClip('broken-walkway-reuse-remove-commit', 'Removal & Reuse — Commit Walkway Removal'),
    carryToRamp: travelClip('broken-walkway-reuse-carry-to-ramp', 'Removal & Reuse — Carry Plank to Service Bay', WALKWAY_REMOVAL_MARK_POSITION, SERVICE_RAMP_PREINSTALL_MARK_POSITION, 2380),
    rampAlign: travelClip('broken-walkway-reuse-ramp-align', 'Removal & Reuse — Align Service Access Bed', SERVICE_RAMP_PREINSTALL_MARK_POSITION, SERVICE_RAMP_INSTALL_MARK_POSITION, 920),
    braceRaise: {
        id: 'broken-walkway-reuse-brace-raise', label: 'Removal & Reuse — Raise Service Supports', duration: 920, loop: false,
        tracks: [track('offsetY', [k(0, 0), k(300, 8), k(700, 29), k(920, 35)])],
    },
    seat: {
        id: 'broken-walkway-reuse-seat', label: 'Removal & Reuse — Seat Physical Configuration', duration: 720, loop: false,
        tracks: [track('brightness', [k(0, 1), k(260, 1.18), k(520, 1.08), k(720, 1.02)]), track('scale', [k(0, 1), k(300, 1.02), k(720, 1)])],
    },
    release: {
        id: 'broken-walkway-reuse-release', label: 'Removal & Reuse — Release Physical Configuration', duration: 520, loop: false,
        tracks: [track('rotation', [k(0, 0), k(220, 0.09), k(520, 0)]), track('brightness', [k(0, 1.08), k(520, 1)])],
    },
    rampSettle: travelClip('broken-walkway-reuse-ramp-settle', 'Removal & Reuse — Clear Service Access', SERVICE_RAMP_INSTALL_MARK_POSITION, SERVICE_RAMP_MARK_CLEAR_POSITION, 980),
    trolleyAscend: travelClip('broken-walkway-reuse-trolley-ascend', 'Removal & Reuse — Trolley Ascends Service Access', FIELD_SERVICE_POSITIONS.trolleyStart, SERVICE_RAMP_TROLLEY_POSITION, 2100),
    trolleyService: {
        id: 'broken-walkway-reuse-trolley-service', label: 'Removal & Reuse — Raised Trolley Service', duration: 1180, loop: false,
        tracks: [track('rotation', [k(0, 0), k(360, 0.25), k(780, -0.16), k(1180, 0)]), track('brightness', [k(0, 1), k(420, 1.22), k(1180, 1.06)])],
    },
    platformAnswer: {
        id: 'broken-walkway-reuse-platform-answer', label: 'Removal & Reuse — Service Platform Answer', duration: 1180, loop: false,
        tracks: [track('brightness', [k(0, 1), k(300, 1.2), k(760, 1.1), k(1180, 1.04)]), track('scale', [k(0, 1), k(480, 1.025), k(1180, 1)])],
    },
    returnRemove: travelClip('broken-walkway-reuse-return-remove', 'Removal & Reuse — Remove Service Access', SERVICE_RAMP_MARK_CLEAR_POSITION, SERVICE_RAMP_RETURN_REMOVAL_MARK_POSITION, 980),
    returnRemoveCommit: confirmClip('broken-walkway-reuse-return-remove-commit', 'Removal & Reuse — Commit Ramp Removal'),
    returnCarry: travelClip('broken-walkway-reuse-return-carry', 'Removal & Reuse — Carry Same Plank Home', SERVICE_RAMP_RETURN_REMOVAL_MARK_POSITION, WALKWAY_RETURN_PREINSTALL_MARK_POSITION, 2280),
    returnAlign: travelClip('broken-walkway-reuse-return-align', 'Removal & Reuse — Realign Original Walkway', WALKWAY_RETURN_PREINSTALL_MARK_POSITION, WALKWAY_RETURN_INSTALL_MARK_POSITION, 900),
    braceLower: {
        id: 'broken-walkway-reuse-brace-lower', label: 'Removal & Reuse — Restore Walkway Supports', duration: 900, loop: false,
        tracks: [track('offsetY', [k(0, 0), k(300, -8), k(680, -29), k(900, -35)])],
    },
    returnSettle: travelClip('broken-walkway-reuse-return-settle', 'Removal & Reuse — Clear Restored Walkway', WALKWAY_RETURN_INSTALL_MARK_POSITION, WALKWAY_MARK_HOME_POSITION, 980),
});

const completeOnly = Object.freeze({ entering: 'invalid', active: 'invalid', exiting: 'invalid', complete: 'clean' });
const completeLink = (from, to, extra = {}) => ({ from, to, compatibility: 'clean', phaseCompatibility: { ...completeOnly }, ...extra });
const interruptLink = (from, to) => ({
    from, to, compatibility: 'workable',
    phaseCompatibility: { entering: 'workable', active: 'workable', exiting: 'workable', complete: 'invalid' },
});
const motionTag = (targetTag, motionClip, options = {}) => ({ system: 'motion', targetTag, motionClip, slot: 'transient', hold: true, resume: false, ...options });
const motionId = (targetId, motionClip, options = {}) => ({ system: 'motion', targetId, motionClip, slot: 'ambient', hold: true, resume: false, ...options });
const commitMark = () => ({ system: 'spatial', effect: 'commit-motion-translation', targetTag: DRAWPLAYER_PART_TAG, slot: 'transient' });
const commitTrolley = () => ({ system: 'spatial', effect: 'commit-motion-translation', targetTag: OPEN_GATE_TRAVELLER_TAG, slot: 'transient' });
const commitPlankAmbient = () => ({ system: 'spatial', effect: 'commit-motion-translation', targetTag: WALKWAY_PLANK_PART_TAG, slot: 'ambient' });
const followResponses = (effect) => getWalkwayPlankPartIds().map((targetId) => ({
    system: 'spatial', effect, targetId,
    ...(effect === 'establish-translation-follow' ? { carrierId: DRAWPLAYER_RIGHT_HAND_ID, slot: 'transient' } : {}),
}));
const move = (id, label, clipId, entry, exit, entityId = DRAWPLAYER_CORE_ID, slot = 'transient') => ({
    id, label, kind: 'bounded',
    performance: { sceneEvent: BROKEN_WALKWAY_REUSE_EVENTS[Object.keys(BROKEN_WALKWAY_REUSE_MOVE_IDS).find((key) => BROKEN_WALKWAY_REUSE_MOVE_IDS[key] === id)] },
    entry, exit, phaseSource: { entityId, slot, motionClipId: clipId },
    phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
});

function taskMoves() {
    const id = BROKEN_WALKWAY_REUSE_MOVE_IDS;
    const clip = BROKEN_WALKWAY_REUSE_CLIPS;
    return [
        move(id.removeAcquire, 'Grip the Installed Walkway Plank', clip.grip.id, 'same plank still serves as walkway', 'same entities follow Mark’s right hand', DRAWPLAYER_RIGHT_HAND_ID, 'ambient'),
        move(id.removeLift, 'Lift the Walkway Plank Clear', clip.removeLift.id, 'walkway still physically committed', 'pixels clear the supports; World awaits explicit commit'),
        move(id.removeLiftInterrupt, 'Interrupt Walkway Removal', clip.removeLift.id, 'removal live', 'actual partial removal committed'),
        move(id.removeLiftResume, 'Resume Walkway Removal', clip.removeLift.id, 'removal paused', 'same removal reaches commit boundary'),
        move(id.removeCommit, 'Commit Walkway Removal', clip.removeCommit.id, 'plank presented clear but World still supports crossing', 'same plank displaced; walkway function absent', DRAWPLAYER_RIGHT_HAND_ID, 'ambient'),
        move(id.carryToRamp, 'Carry Same Plank to Service Bay', clip.carryToRamp.id, 'plank has no current contextual function', 'plank reaches second-use approach'),
        move(id.carryToRampInterrupt, 'Interrupt Plank Reuse Transport', clip.carryToRamp.id, 'transport live', 'real in-transit position committed'),
        move(id.carryToRampResume, 'Resume Plank Reuse Transport', clip.carryToRamp.id, 'transport paused', 'same transport reaches service bay'),
        move(id.rampAlign, 'Align Plank as Service Access Bed', clip.rampAlign.id, 'neither walkway nor service access exists', 'pixels reach second configuration; World awaits release'),
        move(id.rampAlignInterrupt, 'Interrupt Service Access Alignment', clip.rampAlign.id, 'alignment live', 'partial body/support positions committed without function'),
        move(id.rampAlignResume, 'Resume Service Access Alignment', clip.rampAlign.id, 'alignment paused', 'same alignment reaches final boundary'),
        move(id.rampSeat, 'Seat the Service Access Configuration', clip.seat.id, 'configuration presented but held', 'physical acknowledgement complete; no function yet', WALKWAY_PLANK_BODY_ID, 'ambient'),
        move(id.rampRelease, 'Commit and Release Service Access', clip.release.id, 'same plank held at second configuration', 'current World positions authorize trolley access', DRAWPLAYER_RIGHT_HAND_ID, 'ambient'),
        move(id.rampSettle, 'Step Clear of Service Access', clip.rampSettle.id, 'service configuration installed', 'Mark clears trolley path'),
        move(id.rampSettleArrive, 'Confirm Service Access Clear', clip.rampSettle.id, 'settle motion complete', 'trolley may discover current physical access'),
        move(id.trolleyAscend, 'Drive Trolley onto Raised Service Access', clip.trolleyAscend.id, 'same plank currently forms service access', 'ordinary trolley reaches raised service position', DOWNSTREAM_PARTICIPANT_CORE_ID),
        move(id.trolleyAscendInterrupt, 'Interrupt Trolley Service Ascent', clip.trolleyAscend.id, 'ascent live', 'trolley commits actual partial progress', DOWNSTREAM_PARTICIPANT_CORE_ID),
        move(id.trolleyAscendResume, 'Resume Trolley Service Ascent', clip.trolleyAscend.id, 'ascent paused', 'same trolley reaches raised service position', DOWNSTREAM_PARTICIPANT_CORE_ID),
        move(id.trolleyArrive, 'Confirm Raised Trolley Arrival', clip.trolleyAscend.id, 'ascent complete', 'trolley World position committed', DOWNSTREAM_PARTICIPANT_CORE_ID),
        move(id.trolleyService, 'Perform Raised Service Work', clip.trolleyService.id, 'arrival alone changes nothing', 'trolley and platform complete useful work', DOWNSTREAM_PARTICIPANT_LENS_ID, 'ambient'),
        move(id.trolleyServiceComplete, 'Confirm Raised Service Work', clip.trolleyService.id, 'service performance complete', 'second contextual use proven', DOWNSTREAM_PARTICIPANT_LENS_ID, 'ambient'),
        move(id.returnAcquire, 'Reacquire Same Plank from Service Access', clip.grip.id, 'plank currently enables trolley access', 'same entities follow Mark again', DRAWPLAYER_RIGHT_HAND_ID, 'ambient'),
        move(id.returnRemove, 'Lift Service Access Clear', clip.returnRemove.id, 'service access still physically committed', 'pixels clear second configuration; World awaits commit'),
        move(id.returnRemoveCommit, 'Commit Service Access Removal', clip.returnRemoveCommit.id, 'plank presented clear but service access still current', 'neither contextual function exists', DRAWPLAYER_RIGHT_HAND_ID, 'ambient'),
        move(id.returnCarry, 'Carry Same Plank Back to Walkway', clip.returnCarry.id, 'same plank in transit without intrinsic function', 'plank reaches original walkway approach'),
        move(id.returnAlign, 'Realign Original Walkway', clip.returnAlign.id, 'both functions absent', 'pixels reach original arrangement; World awaits release'),
        move(id.returnSeat, 'Reseat Original Walkway', clip.seat.id, 'walkway presented but still held', 'seat acknowledgement complete', WALKWAY_PLANK_BODY_ID, 'ambient'),
        move(id.returnRelease, 'Commit and Release Restored Walkway', clip.release.id, 'same plank held at original configuration', 'walkway function returns from current World truth', DRAWPLAYER_RIGHT_HAND_ID, 'ambient'),
        move(id.returnSettle, 'Step Clear of Restored Walkway', clip.returnSettle.id, 'walkway physically restored', 'Mark returns to near-platform position'),
        move(id.returnSettleArrive, 'Confirm Restored Walkway', clip.returnSettle.id, 'settle complete', 'same plank may be used as walkway again'),
    ];
}

export const serviceRampRequirements = () => [
    { entityId: PLANK_BODY_ID, position: { ...SERVICE_RAMP_PLANK_BODY_POSITION }, tolerance: 0.75 },
    { entityId: PLANK_LEFT_ID, position: { ...SERVICE_RAMP_PLANK_LEFT_POSITION }, tolerance: 0.75 },
    { entityId: PLANK_RIGHT_ID, position: { ...SERVICE_RAMP_PLANK_RIGHT_POSITION }, tolerance: 0.75 },
];

function taskLinks() {
    const id = BROKEN_WALKWAY_REUSE_MOVE_IDS;
    const base = PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS;
    const walkway = { requiresEntityPositions: walkwayInstalledRequirements() };
    const ramp = { requiresEntityPositions: serviceRampRequirements() };
    return [
        completeLink(base.crossHomeArrive, id.removeAcquire, walkway),
        { from: 'idle', to: id.removeAcquire, compatibility: 'clean', ...walkway },
        completeLink(id.removeAcquire, id.removeLift),
        interruptLink(id.removeLift, id.removeLiftInterrupt), completeLink(id.removeLiftInterrupt, id.removeLiftResume),
        interruptLink(id.removeLiftResume, id.removeLiftInterrupt),
        completeLink(id.removeLift, id.removeCommit), completeLink(id.removeLiftResume, id.removeCommit),
        completeLink(id.removeLift, base.crossOut, walkway), completeLink(id.removeLiftResume, base.crossOut, walkway),
        completeLink(id.removeCommit, id.carryToRamp), completeLink(id.removeCommit, base.crossOut, walkway),
        interruptLink(id.carryToRamp, id.carryToRampInterrupt), completeLink(id.carryToRampInterrupt, id.carryToRampResume),
        interruptLink(id.carryToRampResume, id.carryToRampInterrupt),
        completeLink(id.carryToRamp, id.rampAlign), completeLink(id.carryToRampResume, id.rampAlign),
        interruptLink(id.rampAlign, id.rampAlignInterrupt), completeLink(id.rampAlignInterrupt, id.rampAlignResume),
        interruptLink(id.rampAlignResume, id.rampAlignInterrupt),
        completeLink(id.rampAlign, id.rampSeat), completeLink(id.rampAlignResume, id.rampSeat),
        completeLink(id.rampSeat, id.rampRelease), completeLink(id.rampRelease, id.rampSettle), completeLink(id.rampSettle, id.rampSettleArrive),
        completeLink(id.rampSettleArrive, id.trolleyAscend, ramp),
        { from: 'idle', to: id.trolleyAscend, compatibility: 'clean', ...ramp },
        interruptLink(id.trolleyAscend, id.trolleyAscendInterrupt), completeLink(id.trolleyAscendInterrupt, id.trolleyAscendResume),
        interruptLink(id.trolleyAscendResume, id.trolleyAscendInterrupt),
        completeLink(id.trolleyAscend, id.trolleyArrive), completeLink(id.trolleyAscendResume, id.trolleyArrive),
        completeLink(id.trolleyArrive, id.trolleyService), completeLink(id.trolleyService, id.trolleyServiceComplete),
        completeLink(id.trolleyServiceComplete, id.trolleyAscend, ramp),
        completeLink(id.trolleyServiceComplete, id.returnAcquire, ramp),
        { from: 'idle', to: id.returnAcquire, compatibility: 'clean', ...ramp },
        completeLink(id.returnAcquire, id.returnRemove), completeLink(id.returnRemove, id.returnRemoveCommit),
        completeLink(id.returnRemove, id.trolleyAscend, ramp),
        completeLink(id.returnRemoveCommit, id.returnCarry), completeLink(id.returnRemoveCommit, id.trolleyAscend, ramp),
        completeLink(id.returnCarry, id.returnAlign), completeLink(id.returnAlign, id.returnSeat),
        completeLink(id.returnSeat, id.returnRelease), completeLink(id.returnRelease, id.returnSettle),
        completeLink(id.returnSettle, id.returnSettleArrive), completeLink(id.returnSettleArrive, base.crossOut, walkway),
    ];
}

function taskBindings() {
    const e = BROKEN_WALKWAY_REUSE_EVENTS;
    const clip = BROKEN_WALKWAY_REUSE_CLIPS;
    const markTravel = (motionClip, resume = false) => motionTag(DRAWPLAYER_PART_TAG, motionClip, { resume });
    const trolleyTravel = (resume = false) => motionTag(OPEN_GATE_TRAVELLER_TAG, clip.trolleyAscend.id, { resume });
    const braceMotion = (motionClip, resume = false) => [
        motionId(PLANK_LEFT_ID, motionClip, { resume }),
        motionId(PLANK_RIGHT_ID, motionClip, { resume }),
    ];
    return [
        { event: e.removeAcquire, cooldownMs: 0, responses: [...followResponses('establish-translation-follow'), motionId(DRAWPLAYER_RIGHT_HAND_ID, clip.grip.id)] },
        { event: e.removeLift, cooldownMs: 0, responses: [markTravel(clip.removeLift.id)] },
        { event: e.removeLiftInterrupt, cooldownMs: 0, responses: [commitMark()] },
        { event: e.removeLiftResume, cooldownMs: 0, responses: [markTravel(clip.removeLift.id, true)] },
        { event: e.removeCommit, cooldownMs: 0, responses: [commitMark(), motionId(DRAWPLAYER_RIGHT_HAND_ID, clip.removeCommit.id)] },
        { event: e.carryToRamp, cooldownMs: 0, responses: [markTravel(clip.carryToRamp.id)] },
        { event: e.carryToRampInterrupt, cooldownMs: 0, responses: [commitMark()] },
        { event: e.carryToRampResume, cooldownMs: 0, responses: [markTravel(clip.carryToRamp.id, true)] },
        { event: e.rampAlign, cooldownMs: 0, responses: [commitMark(), markTravel(clip.rampAlign.id), ...braceMotion(clip.braceRaise.id)] },
        { event: e.rampAlignInterrupt, cooldownMs: 0, responses: [commitMark(), commitPlankAmbient()] },
        { event: e.rampAlignResume, cooldownMs: 0, responses: [markTravel(clip.rampAlign.id, true), ...braceMotion(clip.braceRaise.id, true)] },
        { event: e.rampSeat, cooldownMs: 0, responses: [motionId(WALKWAY_PLANK_BODY_ID, clip.seat.id)] },
        { event: e.rampRelease, cooldownMs: 0, responses: [commitMark(), commitPlankAmbient(), ...followResponses('release-translation-follow'), motionId(DRAWPLAYER_RIGHT_HAND_ID, clip.release.id)] },
        { event: e.rampSettle, cooldownMs: 0, responses: [markTravel(clip.rampSettle.id)] },
        { event: e.rampSettleArrive, cooldownMs: 0, responses: [commitMark()] },
        { event: e.trolleyAscend, cooldownMs: 0, responses: [trolleyTravel()] },
        { event: e.trolleyAscendInterrupt, cooldownMs: 0, responses: [commitTrolley()] },
        { event: e.trolleyAscendResume, cooldownMs: 0, responses: [trolleyTravel(true)] },
        { event: e.trolleyArrive, cooldownMs: 0, responses: [commitTrolley()] },
        { event: e.trolleyService, cooldownMs: 0, responses: [motionId(DOWNSTREAM_PARTICIPANT_LENS_ID, clip.trolleyService.id), motionId(SERVICE_RAMP_PLATFORM_ID, clip.platformAnswer.id)] },
        { event: e.trolleyServiceComplete, cooldownMs: 0, responses: [motionId(SERVICE_RAMP_PLATFORM_ID, clip.removeCommit.id, { hold: false })] },
        { event: e.returnAcquire, cooldownMs: 0, responses: [...followResponses('establish-translation-follow'), motionId(DRAWPLAYER_RIGHT_HAND_ID, clip.grip.id)] },
        { event: e.returnRemove, cooldownMs: 0, responses: [markTravel(clip.returnRemove.id)] },
        { event: e.returnRemoveCommit, cooldownMs: 0, responses: [commitMark(), motionId(DRAWPLAYER_RIGHT_HAND_ID, clip.returnRemoveCommit.id)] },
        { event: e.returnCarry, cooldownMs: 0, responses: [markTravel(clip.returnCarry.id)] },
        { event: e.returnAlign, cooldownMs: 0, responses: [commitMark(), markTravel(clip.returnAlign.id), ...braceMotion(clip.braceLower.id)] },
        { event: e.returnSeat, cooldownMs: 0, responses: [motionId(WALKWAY_PLANK_BODY_ID, clip.seat.id)] },
        { event: e.returnRelease, cooldownMs: 0, responses: [commitMark(), commitPlankAmbient(), ...followResponses('release-translation-follow'), motionId(DRAWPLAYER_RIGHT_HAND_ID, clip.release.id)] },
        { event: e.returnSettle, cooldownMs: 0, responses: [markTravel(clip.returnSettle.id)] },
        { event: e.returnSettleArrive, cooldownMs: 0, responses: [commitMark()] },
    ];
}

const role = (id, label, targetTags, moveIds) => ({ id, label, targetTags, focusTags: targetTags, moveIds });

function taskRoute() {
    const base = PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS;
    const id = BROKEN_WALKWAY_REUSE_MOVE_IDS;
    return {
        id: BROKEN_WALKWAY_REUSE_ROUTE_ID,
        label: 'Walkway use → remove → no function → service access → trolley work → restore walkway',
        moveIds: [
            base.approach, base.acquire, base.carry, base.align, base.seat, base.release, base.settle, base.settleArrive,
            base.crossOut, base.crossOutArrive, base.leave, base.leaveArrive, base.return, base.returnArrive, base.crossHome, base.crossHomeArrive,
            id.removeAcquire, id.removeLift, id.removeCommit, id.carryToRamp, id.rampAlign, id.rampSeat, id.rampRelease, id.rampSettle, id.rampSettleArrive,
            id.trolleyAscend, id.trolleyArrive, id.trolleyService, id.trolleyServiceComplete,
            id.returnAcquire, id.returnRemove, id.returnRemoveCommit, id.returnCarry, id.returnAlign, id.returnSeat, id.returnRelease, id.returnSettle, id.returnSettleArrive,
            base.crossOut,
        ],
    };
}

export function createBrokenWalkwayRemovalReuseMapData(markIIMapData) {
    const map = createPersistentWorldTransformationMapData(markIIMapData);
    const parent = map.moveNetworkDefinition;
    map.sceneId = BROKEN_WALKWAY_REUSE_SCENE_ID;
    map.entities.push(
        { definition: 'broken-walkway-service-ramp-bay', id: SERVICE_RAMP_BAY_ID, position: { ...SERVICE_RAMP_BAY_POSITION }, initialState: 'ON' },
        { definition: 'broken-walkway-service-ramp-platform', id: SERVICE_RAMP_PLATFORM_ID, position: { ...SERVICE_RAMP_PLATFORM_POSITION }, initialState: 'ON' },
    );
    map.motionClips.push(...Object.values(BROKEN_WALKWAY_REUSE_CLIPS).map((entry) => structuredClone(entry)));
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: BROKEN_WALKWAY_REUSE_SCENE_ID,
        label: 'Cyclops Broken Walkway Removal & Reuse v1',
        map: BROKEN_WALKWAY_REUSE_SCENE_ID,
        bindings: [...map.sceneDefinition.bindings.map((entry) => structuredClone(entry)), ...taskBindings()],
    };
    const id = BROKEN_WALKWAY_REUSE_MOVE_IDS;
    const roles = parent.directControl?.roles?.map((entry) => structuredClone(entry)) ?? [];
    roles.push(
        role('broken-walkway-reuse-work', 'Remove and Reuse Same Plank', [WALKWAY_PLANK_PART_TAG], [
            id.removeAcquire, id.removeLift, id.removeLiftInterrupt, id.removeLiftResume, id.removeCommit,
            id.carryToRamp, id.carryToRampInterrupt, id.carryToRampResume,
            id.rampAlign, id.rampAlignInterrupt, id.rampAlignResume, id.rampSeat, id.rampRelease, id.rampSettle, id.rampSettleArrive,
            id.returnAcquire, id.returnRemove, id.returnRemoveCommit, id.returnCarry, id.returnAlign, id.returnSeat, id.returnRelease, id.returnSettle, id.returnSettleArrive,
        ]),
        role('broken-walkway-ramp-use', 'Use Current Service Access', [WALKWAY_PLANK_PART_TAG], [id.trolleyAscend, id.trolleyAscendInterrupt, id.trolleyAscendResume, id.trolleyArrive]),
        role('broken-walkway-service-bay', 'Service Ramp Bay', [SERVICE_RAMP_BAY_TAG], [id.trolleyAscend, id.trolleyAscendInterrupt, id.trolleyAscendResume, id.trolleyArrive]),
        role('broken-walkway-raised-service', 'Raised Trolley Service', [SERVICE_RAMP_PLATFORM_TAG], [id.trolleyService, id.trolleyServiceComplete]),
    );
    map.moveNetworkDefinition = {
        ...parent,
        id: BROKEN_WALKWAY_REUSE_NETWORK_ID,
        label: 'Broken Walkway Removal & Reuse v1 — Contextual Physical Function',
        moves: [...parent.moves.map((entry) => structuredClone(entry)), ...taskMoves()],
        links: [...parent.links.map((entry) => structuredClone(entry)), ...taskLinks()],
        routes: [...parent.routes.map((entry) => structuredClone(entry)), taskRoute()],
        directControl: { roles },
    };
    return map;
}

export const BROKEN_WALKWAY_REUSE_PRESSURE = Object.freeze({
    reusableObjectSystem: 'NOT EARNED — THE SAME ORDINARY ENTITIES REMAIN IN WORLD',
    objectCapabilities: 'NOT EARNED — CURRENT CONFIGURATION SELECTS FINITE AUTHORED MOVES',
    dynamicRoles: 'NOT EARNED',
    generalizedPredicates: 'NOT EARNED',
    arbitraryConditions: 'NOT EARNED',
    constructionSystem: 'NOT EARNED',
    inventory: 'NOT EARNED — THE PLANK NEVER LEAVES WORLD',
    ownership: 'NOT EARNED',
    generalizedCarrySystem: 'NOT EARNED — EXISTING TRANSLATION FOLLOW REMAINS SUFFICIENT',
    attachmentHierarchy: 'NOT EARNED',
    orientationRequirements: 'NOT EARNED — THIS CREATED SECOND USE IS A HORIZONTAL RAISED ACCESS BED; TRUE SLOPED ORIENTATION REMAINS DOCUMENTED PRESSURE',
    spatialConfigurationAbstraction: 'NOT EARNED — TWO EXPLICIT THREE-PART POSITION SETS REMAIN READABLE',
    dynamicRouteGeneration: 'NOT EARNED — BOTH USES ARE FINITE AUTHORED ROUTES',
    rollback: 'NOT EARNED',
    transactions: 'NOT EARNED',
    occupancyCollision: 'NOT EARNED',
    positionReceptor: 'SUFFICIENT — THE SAME THREE IDS CLEANLY PARTICIPATE IN TWO MUTUALLY EXCLUSIVE CONFIGURATIONS',
    liveRuntimeSave: 'NOT PRESENT — COMMITTED POSITIONS SAVE; IN-FLIGHT MOTION AND TRANSLATION FOLLOWS DO NOT',
    contextualPhysicalFunction: 'PROVEN — CURRENT WORLD CONFIGURATION ALONE AUTHORIZES WALKWAY OR TROLLEY SERVICE ACCESS',
});

export const BROKEN_WALKWAY_REUSE_PARENT_ROUTE_ID = PERSISTENT_WORLD_TRANSFORMATION_ROUTE_ID;
export const BROKEN_WALKWAY_REUSE_PLANK_ID = WALKWAY_PLANK_ID;
export const BROKEN_WALKWAY_REUSE_WALKWAY_POSITION = WALKWAY_INSTALLED_POSITION;
