// Cyclops Persistent World Transformation v1 — The Broken Walkway.
//
// One ordinary plank is acquired by Mark III's existing right-hand carrier,
// transported through ordinary Motion, and committed into World as a usable
// bridge. Move Network reads the plank's current committed positions through
// its one earned spatial link requirement. No installed flag, inventory,
// construction system, transformation runtime or dynamic route exists.

import { createMidTraversalRouteWithdrawalMapData } from './midTraversalRouteWithdrawalVignette.js?v=persistent-world-transformation-v1-1';
import {
    DRAWPLAYER_COMPOUND_ID,
    DRAWPLAYER_CORE_ID,
    DRAWPLAYER_RIGHT_HAND_ID,
    DRAWPLAYER_PART_TAG,
} from './drawplayerMarkIIIWorldVignette.js?v=persistent-world-transformation-v1-1';
import {
    WALKWAY_PLANK_PART_TAG,
    WALKWAY_LEFT_PLATFORM_TAG,
    WALKWAY_RIGHT_PLATFORM_TAG,
    WALKWAY_REMOTE_MARKER_TAG,
} from '../brokenWalkwayContent.js?v=persistent-world-transformation-v1-1';

export const PERSISTENT_WORLD_TRANSFORMATION_SCENE_ID = 'cyclops-persistent-world-transformation-v1';
export const PERSISTENT_WORLD_TRANSFORMATION_NETWORK_ID = 'cyclops-persistent-world-transformation-v1';
export const PERSISTENT_WORLD_TRANSFORMATION_ROUTE_ID = 'broken-walkway-transformation-v1';

export const WALKWAY_PLANK_ID = 'broken-walkway-plank-1';
export const WALKWAY_PLANK_DEFINITION_ID = 'broken-walkway-plank-v1';
export const WALKWAY_PLANK_BODY_ID = `${WALKWAY_PLANK_ID}--body`;
export const WALKWAY_LEFT_PLATFORM_ID = 'broken-walkway-left-platform-1';
export const WALKWAY_RIGHT_PLATFORM_ID = 'broken-walkway-right-platform-1';
export const WALKWAY_REMOTE_MARKER_ID = 'broken-walkway-remote-marker-1';

export const WALKWAY_STORAGE_POSITION = Object.freeze({ x: 300, y: 420 });
export const WALKWAY_INSTALLED_POSITION = Object.freeze({ x: 510, y: 335 });
export const WALKWAY_MARK_START_POSITION = Object.freeze({ x: 100, y: 239.59895833333334 });
// Mark's right hand is 120px to the right of the Compound anchor in this
// authored pose. These body anchors therefore put the hand—and the ordinary
// followed plank—at storage/pre-install/install respectively.
export const WALKWAY_MARK_ACQUIRE_POSITION = Object.freeze({ x: 180, y: 409.3333333333333 });
export const WALKWAY_MARK_PREINSTALL_POSITION = Object.freeze({ x: 382, y: 324.3333333333333 });
export const WALKWAY_MARK_INSTALL_POSITION = Object.freeze({ x: 390, y: 324.3333333333333 });
export const WALKWAY_MARK_HOME_POSITION = Object.freeze({ x: 430, y: 324.3333333333333 });
export const WALKWAY_MARK_FAR_POSITION = Object.freeze({ x: 590, y: 324.3333333333333 });
export const WALKWAY_MARK_REMOTE_POSITION = Object.freeze({ x: 760, y: 324.3333333333333 });

const PLANK_CHILDREN = Object.freeze([
    { key: 'body', definition: 'broken-walkway-plank-body', offset: { x: 0, y: 0 }, initialState: 'ON' },
    { key: 'left-brace', definition: 'broken-walkway-plank-brace', offset: { x: -60, y: 0 }, initialState: 'ON' },
    { key: 'right-brace', definition: 'broken-walkway-plank-brace', offset: { x: 60, y: 0 }, initialState: 'ON' },
]);

export const PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS = Object.freeze({
    approach: 'broken-walkway-approach',
    approachInterrupt: 'broken-walkway-approach-interrupt',
    approachResume: 'broken-walkway-approach-resume',
    acquire: 'broken-walkway-acquire',
    acquireInterrupt: 'broken-walkway-acquire-interrupt',
    acquireResume: 'broken-walkway-acquire-resume',
    carry: 'broken-walkway-carry',
    carryInterrupt: 'broken-walkway-carry-interrupt',
    carryResume: 'broken-walkway-carry-resume',
    align: 'broken-walkway-align',
    alignInterrupt: 'broken-walkway-align-interrupt',
    alignResume: 'broken-walkway-align-resume',
    seat: 'broken-walkway-seat',
    release: 'broken-walkway-release',
    settle: 'broken-walkway-settle',
    settleArrive: 'broken-walkway-settle-arrive',
    crossOut: 'broken-walkway-cross-out',
    crossOutInterrupt: 'broken-walkway-cross-out-interrupt',
    crossOutResume: 'broken-walkway-cross-out-resume',
    crossOutArrive: 'broken-walkway-cross-out-arrive',
    leave: 'broken-walkway-leave',
    leaveArrive: 'broken-walkway-leave-arrive',
    return: 'broken-walkway-return',
    returnArrive: 'broken-walkway-return-arrive',
    crossHome: 'broken-walkway-cross-home',
    crossHomeInterrupt: 'broken-walkway-cross-home-interrupt',
    crossHomeResume: 'broken-walkway-cross-home-resume',
    crossHomeArrive: 'broken-walkway-cross-home-arrive',
});

export const PERSISTENT_WORLD_TRANSFORMATION_EVENTS = Object.freeze(
    Object.fromEntries(Object.entries(PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS)
        .map(([key, id]) => [key, id.replaceAll('-', '.')]))
);

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const travelClip = (id, label, from, to, duration) => ({
    id, label, duration, loop: false,
    tracks: [
        track('offsetX', [k(0, 0), k(duration * 0.28, (to.x - from.x) * 0.18), k(duration * 0.7, (to.x - from.x) * 0.76), k(duration, to.x - from.x)]),
        track('offsetY', [k(0, 0), k(duration * 0.34, (to.y - from.y) * 0.22 - 2), k(duration * 0.72, (to.y - from.y) * 0.8), k(duration, to.y - from.y)]),
    ],
});

const CLIPS = Object.freeze({
    acquire: {
        id: 'broken-walkway-acquire-v1', label: 'Broken Walkway — Right-Hand Physical Acquire', duration: 860, loop: false,
        tracks: [
            track('rotation', [k(0, 0), k(300, -0.1), k(620, -0.06), k(860, 0)]),
            track('scale', [k(0, 1), k(300, 1.05), k(860, 1)]),
        ],
    },
    approach: travelClip('broken-walkway-approach-v1', 'Broken Walkway — Approach Stored Plank', WALKWAY_MARK_START_POSITION, WALKWAY_MARK_ACQUIRE_POSITION, 1500),
    carry: travelClip('broken-walkway-carry-v1', 'Broken Walkway — Carry Plank to Gap', WALKWAY_MARK_ACQUIRE_POSITION, WALKWAY_MARK_PREINSTALL_POSITION, 2100),
    align: travelClip('broken-walkway-align-v1', 'Broken Walkway — Final Physical Alignment', WALKWAY_MARK_PREINSTALL_POSITION, WALKWAY_MARK_INSTALL_POSITION, 820),
    settle: travelClip('broken-walkway-settle-v1', 'Broken Walkway — Step Back from Installed Plank', WALKWAY_MARK_INSTALL_POSITION, WALKWAY_MARK_HOME_POSITION, 980),
    crossOut: travelClip('broken-walkway-cross-out-v1', 'Broken Walkway — Cross to Far Platform', WALKWAY_MARK_HOME_POSITION, WALKWAY_MARK_FAR_POSITION, 1500),
    leave: travelClip('broken-walkway-leave-v1', 'Broken Walkway — Leave Immediate Work Area', WALKWAY_MARK_FAR_POSITION, WALKWAY_MARK_REMOTE_POSITION, 1350),
    return: travelClip('broken-walkway-return-v1', 'Broken Walkway — Return to Transformed Place', WALKWAY_MARK_REMOTE_POSITION, WALKWAY_MARK_FAR_POSITION, 1350),
    crossHome: travelClip('broken-walkway-cross-home-v1', 'Broken Walkway — Reuse Installed Walkway Home', WALKWAY_MARK_FAR_POSITION, WALKWAY_MARK_HOME_POSITION, 1500),
    seat: {
        id: 'broken-walkway-seat-v1', label: 'Broken Walkway — Physical Seat Confirmation', duration: 760, loop: false,
        tracks: [
            track('scale', [k(0, 1), k(260, 1.025), k(520, 0.99), k(760, 1)]),
            track('brightness', [k(0, 1), k(300, 1.18), k(760, 1.06)]),
        ],
    },
});

const ACQUIRE_CLIP = CLIPS.acquire.id;
const RELEASE_CLIP = 'drawplayer-alignment-release-right-arm';

const completeOnly = Object.freeze({ entering: 'invalid', active: 'invalid', exiting: 'invalid', complete: 'clean' });
const completeLink = (from, to, extra = {}) => ({ from, to, compatibility: 'clean', phaseCompatibility: { ...completeOnly }, ...extra });
const interruptLink = (from, to) => ({
    from, to, compatibility: 'workable',
    phaseCompatibility: { entering: 'workable', active: 'workable', exiting: 'workable', complete: 'invalid' },
});

const motionTag = (targetTag, motionClip, options = {}) => ({
    system: 'motion', targetTag, motionClip, slot: 'transient', hold: true, resume: false, ...options,
});
const motionId = (targetId, motionClip, options = {}) => ({
    system: 'motion', targetId, motionClip, slot: 'transient', hold: true, resume: false, ...options,
});
const commitMark = () => ({ system: 'spatial', effect: 'commit-motion-translation', targetTag: DRAWPLAYER_PART_TAG, slot: 'transient' });
const followResponses = (effect) => PLANK_CHILDREN.map((child) => ({
    system: 'spatial', effect, targetId: `${WALKWAY_PLANK_ID}--${child.key}`,
    ...(effect === 'establish-translation-follow' ? { carrierId: DRAWPLAYER_RIGHT_HAND_ID, slot: 'transient' } : {}),
}));
const seatResponses = () => PLANK_CHILDREN.map((child) => ({
    system: 'motion', targetId: `${WALKWAY_PLANK_ID}--${child.key}`,
    motionClip: CLIPS.seat.id, slot: 'ambient', hold: true, resume: false,
}));

const move = (id, label, clipId, entry, exit, entityId = DRAWPLAYER_CORE_ID, slot = 'transient') => ({
    id, label, kind: 'bounded', performance: { sceneEvent: PERSISTENT_WORLD_TRANSFORMATION_EVENTS[Object.keys(PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS).find((key) => PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS[key] === id)] },
    entry, exit, phaseSource: { entityId, slot, motionClipId: clipId }, phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
});

function taskMoves() {
    const id = PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS;
    return [
        move(id.approach, 'Approach the Stored Walkway Plank', CLIPS.approach.id, 'plank stored; gap unusable', 'Mark at the real stored plank'),
        move(id.approachInterrupt, 'Interrupt Plank Approach', CLIPS.approach.id, 'approach live', 'current position committed'),
        move(id.approachResume, 'Resume Plank Approach', CLIPS.approach.id, 'approach paused', 'Mark at the real stored plank'),
        move(id.acquire, 'Acquire Existing Plank', ACQUIRE_CLIP, 'plank is independent World object', 'plank follows the genuine right hand', DRAWPLAYER_RIGHT_HAND_ID),
        move(id.acquireInterrupt, 'Interrupt Plank Acquisition', ACQUIRE_CLIP, 'acquisition live', 'carrier and plank committed once', DRAWPLAYER_RIGHT_HAND_ID),
        move(id.acquireResume, 'Resume Plank Acquisition', ACQUIRE_CLIP, 'acquisition paused', 'same plank follows same hand', DRAWPLAYER_RIGHT_HAND_ID),
        move(id.carry, 'Carry Plank to Broken Walkway', CLIPS.carry.id, 'plank controlled at storage', 'plank physically reaches gap approach'),
        move(id.carryInterrupt, 'Interrupt Plank Transport', CLIPS.carry.id, 'transport live', 'current carrier and plank truth committed'),
        move(id.carryResume, 'Resume Plank Transport', CLIPS.carry.id, 'transport paused', 'same transport reaches gap approach'),
        move(id.align, 'Align Plank Across Gap', CLIPS.align.id, 'plank near gap; route unusable', 'pixels reach final alignment; World awaits final commit'),
        move(id.alignInterrupt, 'Interrupt Final Plank Alignment', CLIPS.align.id, 'alignment live', 'near-boundary truth committed without installation'),
        move(id.alignResume, 'Resume Final Plank Alignment', CLIPS.align.id, 'alignment paused', 'pixels reach final alignment; World awaits final commit'),
        move(id.seat, 'Seat Plank as Walkway', CLIPS.seat.id, 'plank visually aligned but still held', 'seat performance complete; final commit still required', WALKWAY_PLANK_BODY_ID, 'ambient'),
        move(id.release, 'Commit and Release Installed Walkway', RELEASE_CLIP, 'plank held at final presented position', 'plank World position committed; relationship released', DRAWPLAYER_RIGHT_HAND_ID),
        move(id.settle, 'Step Back from Installed Walkway', CLIPS.settle.id, 'walkway installed', 'Mark clear on near platform'),
        move(id.settleArrive, 'Confirm Installed Walkway', CLIPS.settle.id, 'settle motion complete', 'World and pixels agree; traversal may be discovered'),
        move(id.crossOut, 'Cross Installed Walkway', CLIPS.crossOut.id, 'plank physically bridges gap', 'Mark reaches far platform'),
        move(id.crossOutInterrupt, 'Interrupt Walkway Crossing', CLIPS.crossOut.id, 'crossing live', 'current crossing position committed'),
        move(id.crossOutResume, 'Resume Walkway Crossing', CLIPS.crossOut.id, 'crossing paused', 'same crossing reaches far platform'),
        move(id.crossOutArrive, 'Confirm Far-Platform Arrival', CLIPS.crossOut.id, 'crossing complete', 'Mark committed far-side'),
        move(id.leave, 'Leave Immediate Walkway Context', CLIPS.leave.id, 'Mark far-side', 'Mark reaches remote workshop context'),
        move(id.leaveArrive, 'Confirm Remote Context', CLIPS.leave.id, 'departure complete', 'walkway remains ordinary World truth elsewhere'),
        move(id.return, 'Return to the Transformed Place', CLIPS.return.id, 'Mark remote; walkway remains installed', 'Mark returns to far platform'),
        move(id.returnArrive, 'Confirm Return to Walkway', CLIPS.return.id, 'return complete', 'installed plank is still the usable route'),
        move(id.crossHome, 'Reuse Installed Walkway Home', CLIPS.crossHome.id, 'same plank still installed', 'Mark reaches near platform'),
        move(id.crossHomeInterrupt, 'Interrupt Return Crossing', CLIPS.crossHome.id, 'return crossing live', 'current return position committed'),
        move(id.crossHomeResume, 'Resume Return Crossing', CLIPS.crossHome.id, 'return crossing paused', 'same return crossing reaches home'),
        move(id.crossHomeArrive, 'Confirm Home-Platform Arrival', CLIPS.crossHome.id, 'return crossing complete', 'Mark committed near-side; walkway remains installed'),
    ];
}

const requirementFor = (anchor) => PLANK_CHILDREN.map((child) => ({
    entityId: `${WALKWAY_PLANK_ID}--${child.key}`,
    position: { x: anchor.x + child.offset.x, y: anchor.y + child.offset.y },
    tolerance: 0.75,
}));
export const walkwayStorageRequirements = () => requirementFor(WALKWAY_STORAGE_POSITION);
export const walkwayInstalledRequirements = () => requirementFor(WALKWAY_INSTALLED_POSITION);

function taskLinks() {
    const id = PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS;
    const installed = { requiresEntityPositions: walkwayInstalledRequirements() };
    return [
        { from: 'idle', to: id.approach, compatibility: 'clean', requiresEntityPositions: walkwayStorageRequirements() },
        completeLink(id.approach, id.acquire),
        interruptLink(id.approach, id.approachInterrupt), completeLink(id.approachInterrupt, id.approachResume), interruptLink(id.approachResume, id.approachInterrupt), completeLink(id.approachResume, id.acquire),
        interruptLink(id.acquire, id.acquireInterrupt), completeLink(id.acquireInterrupt, id.acquireResume), interruptLink(id.acquireResume, id.acquireInterrupt),
        completeLink(id.acquire, id.carry), completeLink(id.acquireResume, id.carry),
        interruptLink(id.carry, id.carryInterrupt), completeLink(id.carryInterrupt, id.carryResume), interruptLink(id.carryResume, id.carryInterrupt),
        completeLink(id.carry, id.align), completeLink(id.carryResume, id.align),
        interruptLink(id.align, id.alignInterrupt), completeLink(id.alignInterrupt, id.alignResume), interruptLink(id.alignResume, id.alignInterrupt),
        completeLink(id.align, id.seat), completeLink(id.alignResume, id.seat), completeLink(id.seat, id.release), completeLink(id.release, id.settle), completeLink(id.settle, id.settleArrive),
        completeLink(id.settleArrive, id.crossOut, installed),
        { from: 'idle', to: id.crossOut, compatibility: 'clean', ...installed },
        interruptLink(id.crossOut, id.crossOutInterrupt), completeLink(id.crossOutInterrupt, id.crossOutResume), interruptLink(id.crossOutResume, id.crossOutInterrupt), completeLink(id.crossOut, id.crossOutArrive), completeLink(id.crossOutResume, id.crossOutArrive),
        completeLink(id.crossOutArrive, id.leave), completeLink(id.leave, id.leaveArrive), completeLink(id.leaveArrive, id.return), completeLink(id.return, id.returnArrive),
        completeLink(id.returnArrive, id.crossHome, installed),
        interruptLink(id.crossHome, id.crossHomeInterrupt), completeLink(id.crossHomeInterrupt, id.crossHomeResume), interruptLink(id.crossHomeResume, id.crossHomeInterrupt), completeLink(id.crossHome, id.crossHomeArrive), completeLink(id.crossHomeResume, id.crossHomeArrive),
        completeLink(id.crossHomeArrive, id.crossOut, installed),
    ];
}

function taskBindings() {
    const e = PERSISTENT_WORLD_TRANSFORMATION_EVENTS;
    const travel = (clip, resume = false) => [motionTag(DRAWPLAYER_PART_TAG, clip.id, { resume })];
    return [
        { event: e.approach, cooldownMs: 0, responses: travel(CLIPS.approach) },
        { event: e.approachInterrupt, cooldownMs: 0, responses: [commitMark()] },
        { event: e.approachResume, cooldownMs: 0, responses: travel(CLIPS.approach, true) },
        { event: e.acquire, cooldownMs: 0, responses: [commitMark(), ...followResponses('establish-translation-follow'), motionId(DRAWPLAYER_RIGHT_HAND_ID, ACQUIRE_CLIP)] },
        { event: e.acquireInterrupt, cooldownMs: 0, responses: [commitMark()] },
        { event: e.acquireResume, cooldownMs: 0, responses: [motionId(DRAWPLAYER_RIGHT_HAND_ID, ACQUIRE_CLIP, { resume: true })] },
        { event: e.carry, cooldownMs: 0, responses: travel(CLIPS.carry) },
        { event: e.carryInterrupt, cooldownMs: 0, responses: [commitMark()] },
        { event: e.carryResume, cooldownMs: 0, responses: travel(CLIPS.carry, true) },
        { event: e.align, cooldownMs: 0, responses: [commitMark(), ...travel(CLIPS.align)] },
        { event: e.alignInterrupt, cooldownMs: 0, responses: [commitMark()] },
        { event: e.alignResume, cooldownMs: 0, responses: travel(CLIPS.align, true) },
        // Do not commit the final alignment here. The plank's World position
        // remains pre-install until the explicit release boundary below.
        { event: e.seat, cooldownMs: 0, responses: seatResponses() },
        { event: e.release, cooldownMs: 0, responses: [commitMark(), ...followResponses('release-translation-follow'), motionId(DRAWPLAYER_RIGHT_HAND_ID, RELEASE_CLIP)] },
        { event: e.settle, cooldownMs: 0, responses: travel(CLIPS.settle) },
        { event: e.settleArrive, cooldownMs: 0, responses: [commitMark()] },
        { event: e.crossOut, cooldownMs: 0, responses: travel(CLIPS.crossOut) },
        { event: e.crossOutInterrupt, cooldownMs: 0, responses: [commitMark()] },
        { event: e.crossOutResume, cooldownMs: 0, responses: travel(CLIPS.crossOut, true) },
        { event: e.crossOutArrive, cooldownMs: 0, responses: [commitMark()] },
        { event: e.leave, cooldownMs: 0, responses: travel(CLIPS.leave) },
        { event: e.leaveArrive, cooldownMs: 0, responses: [commitMark()] },
        { event: e.return, cooldownMs: 0, responses: travel(CLIPS.return) },
        { event: e.returnArrive, cooldownMs: 0, responses: [commitMark()] },
        { event: e.crossHome, cooldownMs: 0, responses: travel(CLIPS.crossHome) },
        { event: e.crossHomeInterrupt, cooldownMs: 0, responses: [commitMark()] },
        { event: e.crossHomeResume, cooldownMs: 0, responses: travel(CLIPS.crossHome, true) },
        { event: e.crossHomeArrive, cooldownMs: 0, responses: [commitMark()] },
    ];
}

function taskRoute() {
    const id = PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS;
    return {
        id: PERSISTENT_WORLD_TRANSFORMATION_ROUTE_ID,
        label: 'Stored plank → physical installation → cross → leave → return → reuse transformed world',
        moveIds: ['idle', id.approach, id.acquire, id.carry, id.align, id.seat, id.release, id.settle, id.settleArrive, id.crossOut, id.crossOutArrive, id.leave, id.leaveArrive, id.return, id.returnArrive, id.crossHome, id.crossHomeArrive],
    };
}

const role = (id, label, targetTags, moveIds) => ({ id, label, targetTags, focusTags: targetTags, moveIds });

function walkwayEntities() {
    return [
        ...PLANK_CHILDREN.map((child) => ({
            definition: child.definition, id: `${WALKWAY_PLANK_ID}--${child.key}`,
            position: { x: WALKWAY_STORAGE_POSITION.x + child.offset.x, y: WALKWAY_STORAGE_POSITION.y + child.offset.y },
            initialState: child.initialState,
        })),
        { definition: 'broken-walkway-left-platform', id: WALKWAY_LEFT_PLATFORM_ID, position: { x: 370, y: 350 }, initialState: 'ON' },
        { definition: 'broken-walkway-right-platform', id: WALKWAY_RIGHT_PLATFORM_ID, position: { x: 650, y: 350 }, initialState: 'ON' },
        { definition: 'broken-walkway-gap', id: 'broken-walkway-gap-1', position: { x: 510, y: 350 }, initialState: 'ON' },
        { definition: 'broken-walkway-remote-marker', id: WALKWAY_REMOTE_MARKER_ID, position: { x: 790, y: 350 }, initialState: 'ON' },
    ];
}

export function createPersistentWorldTransformationMapData(markIIMapData) {
    const map = createMidTraversalRouteWithdrawalMapData(markIIMapData);
    const parentNetwork = map.moveNetworkDefinition;
    map.sceneId = PERSISTENT_WORLD_TRANSFORMATION_SCENE_ID;
    map.entities.push(...walkwayEntities());
    map.compoundDefinitions.push({ id: WALKWAY_PLANK_DEFINITION_ID, label: 'Broken Walkway — Movable Plank', children: structuredClone(PLANK_CHILDREN) });
    map.compounds.push({
        id: WALKWAY_PLANK_ID, definitionId: WALKWAY_PLANK_DEFINITION_ID,
        anchor: { ...WALKWAY_STORAGE_POSITION }, childIds: PLANK_CHILDREN.map((child) => `${WALKWAY_PLANK_ID}--${child.key}`),
    });
    map.motionClips.push(...Object.values(CLIPS).map((clip) => structuredClone(clip)));
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: PERSISTENT_WORLD_TRANSFORMATION_SCENE_ID,
        label: 'Cyclops Persistent World Transformation v1 — The Broken Walkway',
        map: PERSISTENT_WORLD_TRANSFORMATION_SCENE_ID,
        bindings: [...map.sceneDefinition.bindings.map((binding) => structuredClone(binding)), ...taskBindings()],
    };
    const id = PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS;
    const roles = parentNetwork.directControl?.roles?.map((entry) => structuredClone(entry)) ?? [];
    roles.push(
        role('broken-walkway-work', 'Work on Broken Walkway', [WALKWAY_PLANK_PART_TAG], [id.approach, id.approachInterrupt, id.approachResume, id.acquire, id.acquireInterrupt, id.acquireResume, id.carry, id.carryInterrupt, id.carryResume, id.align, id.alignInterrupt, id.alignResume, id.seat, id.release, id.settle, id.settleArrive]),
        role('broken-walkway-cross', 'Use Installed Walkway', [WALKWAY_PLANK_PART_TAG], [id.crossOut, id.crossOutInterrupt, id.crossOutResume, id.crossOutArrive, id.crossHome, id.crossHomeInterrupt, id.crossHomeResume, id.crossHomeArrive]),
        role('broken-walkway-near-platform', 'Near Walkway Platform', [WALKWAY_LEFT_PLATFORM_TAG], [id.crossOut, id.crossOutInterrupt, id.crossOutResume, id.crossOutArrive]),
        role('broken-walkway-far-platform', 'Far Walkway Platform', [WALKWAY_RIGHT_PLATFORM_TAG], [id.crossHome, id.crossHomeInterrupt, id.crossHomeResume, id.crossHomeArrive]),
        role('broken-walkway-remote-context', 'Remote Workshop Context', [WALKWAY_REMOTE_MARKER_TAG], [id.leave, id.leaveArrive, id.return, id.returnArrive]),
    );
    map.moveNetworkDefinition = {
        ...parentNetwork,
        id: PERSISTENT_WORLD_TRANSFORMATION_NETWORK_ID,
        label: 'Cyclops Persistent World Transformation v1 — Current Physical World Truth',
        moves: [...parentNetwork.moves.map((entry) => structuredClone(entry)), ...taskMoves()],
        links: [...parentNetwork.links.map((entry) => structuredClone(entry)), ...taskLinks()],
        routes: [...parentNetwork.routes.map((entry) => structuredClone(entry)), taskRoute()],
        directControl: { roles },
    };
    return map;
}

export const getWalkwayPlankPartIds = () => PLANK_CHILDREN.map((child) => `${WALKWAY_PLANK_ID}--${child.key}`);

export const PERSISTENT_WORLD_TRANSFORMATION_PRESSURE = Object.freeze({
    persistentWorldTransformationSystem: 'NOT EARNED — ORDINARY WORLD POSITIONS ARE THE TRANSFORMED TRUTH',
    objectOwnership: 'NOT EARNED — ONE EXPLICIT TRANSIENT TRANSLATION FOLLOW IS SUFFICIENT',
    inventory: 'NOT EARNED — THE PLANK NEVER LEAVES THE WORLD',
    generalizedCarrySystem: 'NOT EARNED — EXISTING SPATIAL COMMIT RELATIONSHIP IS SUFFICIENT',
    attachmentHierarchy: 'NOT EARNED',
    constructionBuildingSystem: 'NOT EARNED',
    worldStatePredicates: 'NOT EARNED — ONE NARROW ENTITY-POSITION LINK REQUIREMENT WAS EARNED INSTEAD',
    generalizedConditions: 'NOT EARNED',
    dynamicRouteGeneration: 'NOT EARNED — THE ROUTE REMAINS FINITE AUTHORED DATA',
    rollback: 'NOT EARNED',
    transactionSystem: 'NOT EARNED',
    explicitProgressionFlags: 'NOT EARNED — NO INSTALLED BOOLEAN EXISTS',
    liveRuntimeSave: 'NOT PRESENT — MAP SERIALIZATION SAVES COMMITTED WORLD TRUTH, NOT IN-FLIGHT PLAYHEADS OR RELATIONSHIPS',
    spatialAvailabilityReceptor: 'EARNED — MOVE AVAILABILITY MAY READ AN OPTIONAL AUTHORED ENTITY POSITION REQUIREMENT FROM CURRENT WORLD TRUTH',
});
