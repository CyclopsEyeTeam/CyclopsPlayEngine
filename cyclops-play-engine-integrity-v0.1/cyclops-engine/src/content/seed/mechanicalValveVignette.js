// Mechanical Valve v1 — independent authoritative-orientation generality.
//
// One ordinary handle remains at one World position. Motion presents its
// rotation, explicit Spatial Commit makes the sampled angle authoritative,
// and one finite Move link reads only that current angle. There is no valve
// state, switch state, capability flag, predicate system or plank dependency.

import {
    MECHANICAL_VALVE_BODY_TAG,
    MECHANICAL_VALVE_HANDLE_TAG,
    MECHANICAL_VALVE_DOWNSTREAM_TAG,
} from '../mechanicalValveContent.js?v=mechanical-valve-v1-1';

// The canonical Mark III body deliberately keeps the exact Mark I entity and
// tag identities. Naming those stable authored identities locally avoids
// importing any of Mark III's prior workshop/plank creation chain.
export const DRAWPLAYER_COMPOUND_ID = 'drawplayer-mark-i-1';
export const DRAWPLAYER_CORE_ID = 'drawplayer-mark-i-core-1';
export const DRAWPLAYER_RIGHT_HAND_ID = 'drawplayer-mark-i-right-hand-1';
export const DRAWPLAYER_PART_TAG = 'drawplayer-mark-i-part';

export const MECHANICAL_VALVE_SCENE_ID = 'cyclops-mechanical-valve-v1';
export const MECHANICAL_VALVE_NETWORK_ID = 'cyclops-mechanical-valve-v1';
export const MECHANICAL_VALVE_ROUTE_ID = 'mechanical-valve-orientation-only-v1';

export const MECHANICAL_VALVE_BODY_ID = 'mechanical-valve-body-1';
export const MECHANICAL_VALVE_HANDLE_ID = 'mechanical-valve-handle-1';
export const MECHANICAL_VALVE_DOWNSTREAM_ID = 'mechanical-valve-downstream-indicator-1';

export const MECHANICAL_VALVE_CLOSED_ANGLE = 0;
export const MECHANICAL_VALVE_OPEN_ANGLE = Math.PI / 2;
export const MECHANICAL_VALVE_TOLERANCE = 0.01;

export const MECHANICAL_VALVE_POSITIONS = Object.freeze({
    markStart: Object.freeze({ x: 190, y: 289.5989583333333 }),
    markOperating: Object.freeze({ x: 360, y: 289.5989583333333 }),
    body: Object.freeze({ x: 470, y: 250 }),
    handle: Object.freeze({ x: 470, y: 250 }),
    downstream: Object.freeze({ x: 570, y: 250 }),
});

export const MECHANICAL_VALVE_EVENTS = Object.freeze({
    idle: 'mechanical-valve.idle',
    approach: 'mechanical-valve.mark-approach',
    approachCommit: 'mechanical-valve.mark-approach-commit',
    open: 'mechanical-valve.open',
    openInterrupt: 'mechanical-valve.open-interrupt',
    openResume: 'mechanical-valve.open-resume',
    openCommit: 'mechanical-valve.open-commit',
    downstream: 'mechanical-valve.downstream-operate',
    close: 'mechanical-valve.close',
    closeInterrupt: 'mechanical-valve.close-interrupt',
    closeResume: 'mechanical-valve.close-resume',
    closeCommit: 'mechanical-valve.close-commit',
});

export const MECHANICAL_VALVE_MOVE_IDS = Object.freeze({
    idle: 'mechanical-valve-idle',
    approach: 'mechanical-valve-mark-approach',
    approachCommit: 'mechanical-valve-mark-approach-commit',
    open: 'mechanical-valve-open',
    openInterrupt: 'mechanical-valve-open-interrupt',
    openResume: 'mechanical-valve-open-resume',
    openCommit: 'mechanical-valve-open-commit',
    downstream: 'mechanical-valve-downstream-operate',
    close: 'mechanical-valve-close',
    closeInterrupt: 'mechanical-valve-close-interrupt',
    closeResume: 'mechanical-valve-close-resume',
    closeCommit: 'mechanical-valve-close-commit',
});

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const confirmClip = Object.freeze({
    id: 'mechanical-valve-idle-confirm',
    label: 'Mechanical Valve — Ready',
    duration: 1,
    loop: false,
    tracks: [track('brightness', [k(0, 1), k(1, 1)])],
});
const approachClip = Object.freeze({
    id: 'mechanical-valve-mark-approach',
    label: 'Mechanical Valve — Mark Approaches',
    duration: 980,
    loop: false,
    tracks: [track('offsetX', [k(0, 0), k(240, 28), k(610, 112), k(980, 170)])],
});
const handleOpenClip = Object.freeze({
    id: 'mechanical-valve-handle-open',
    label: 'Mechanical Valve — Rotate Handle Open',
    duration: 1000,
    loop: false,
    tracks: [track('rotation', [
        k(0, 0),
        k(220, MECHANICAL_VALVE_OPEN_ANGLE * 0.12),
        k(560, MECHANICAL_VALVE_OPEN_ANGLE * 0.57),
        k(840, MECHANICAL_VALVE_OPEN_ANGLE * 0.9),
        k(1000, MECHANICAL_VALVE_OPEN_ANGLE),
    ])],
});
const handleCloseClip = Object.freeze({
    id: 'mechanical-valve-handle-close',
    label: 'Mechanical Valve — Rotate Handle Closed',
    duration: 1000,
    loop: false,
    tracks: [track('rotation', [
        k(0, 0),
        k(220, -MECHANICAL_VALVE_OPEN_ANGLE * 0.12),
        k(560, -MECHANICAL_VALVE_OPEN_ANGLE * 0.57),
        k(840, -MECHANICAL_VALVE_OPEN_ANGLE * 0.9),
        k(1000, -MECHANICAL_VALVE_OPEN_ANGLE),
    ])],
});
const handReachClip = Object.freeze({
    id: 'mechanical-valve-mark-hand-reach',
    label: 'Mechanical Valve — Mark Operates Handle',
    duration: 1000,
    loop: false,
    tracks: [
        track('offsetX', [k(0, 0), k(360, 20), k(1000, 34)]),
        track('offsetY', [k(0, 0), k(360, -15), k(1000, -27)]),
        track('rotation', [k(0, 0), k(520, -0.18), k(1000, -0.26)]),
    ],
});
const handSettleClip = Object.freeze({
    id: 'mechanical-valve-mark-hand-settle',
    label: 'Mechanical Valve — Mark Releases Handle',
    duration: 720,
    loop: false,
    tracks: [
        track('offsetX', [k(0, 34), k(720, 0)]),
        track('offsetY', [k(0, -27), k(720, 0)]),
        track('rotation', [k(0, -0.26), k(720, 0)]),
    ],
});
const downstreamClip = Object.freeze({
    id: 'mechanical-valve-downstream-response',
    label: 'Mechanical Valve — Downstream Flow Indicator',
    duration: 760,
    loop: false,
    tracks: [
        track('offsetY', [k(0, 0), k(240, -8), k(520, -30), k(760, -38)]),
        track('brightness', [k(0, 1), k(240, 1.08), k(520, 1.24), k(760, 1.12)]),
    ],
});

export const MECHANICAL_VALVE_CLIPS = Object.freeze({
    confirm: confirmClip,
    approach: approachClip,
    open: handleOpenClip,
    close: handleCloseClip,
    handReach: handReachClip,
    handSettle: handSettleClip,
    downstream: downstreamClip,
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
    system: 'spatial', effect: 'commit-motion-spatial', targetTag: MECHANICAL_VALVE_HANDLE_TAG, slot: 'transient',
});

const binding = (event, responses) => ({ event, cooldownMs: 0, responses });
const sceneBindings = () => [
    binding(MECHANICAL_VALVE_EVENTS.idle, [motion(DRAWPLAYER_CORE_ID, confirmClip.id, { hold: false })]),
    binding(MECHANICAL_VALVE_EVENTS.approach, [motionTag(DRAWPLAYER_PART_TAG, approachClip.id)]),
    binding(MECHANICAL_VALVE_EVENTS.approachCommit, [commitTranslation(DRAWPLAYER_PART_TAG)]),
    binding(MECHANICAL_VALVE_EVENTS.open, [
        motion(MECHANICAL_VALVE_HANDLE_ID, handleOpenClip.id),
        motion(DRAWPLAYER_RIGHT_HAND_ID, handReachClip.id),
    ]),
    binding(MECHANICAL_VALVE_EVENTS.openInterrupt, [commitOrientation()]),
    binding(MECHANICAL_VALVE_EVENTS.openResume, [motion(MECHANICAL_VALVE_HANDLE_ID, handleOpenClip.id, { resume: true })]),
    binding(MECHANICAL_VALVE_EVENTS.openCommit, [commitOrientation()]),
    binding(MECHANICAL_VALVE_EVENTS.downstream, [motion(MECHANICAL_VALVE_DOWNSTREAM_ID, downstreamClip.id)]),
    binding(MECHANICAL_VALVE_EVENTS.close, [
        motion(MECHANICAL_VALVE_HANDLE_ID, handleCloseClip.id),
        motion(DRAWPLAYER_RIGHT_HAND_ID, handSettleClip.id),
    ]),
    binding(MECHANICAL_VALVE_EVENTS.closeInterrupt, [commitOrientation()]),
    binding(MECHANICAL_VALVE_EVENTS.closeResume, [motion(MECHANICAL_VALVE_HANDLE_ID, handleCloseClip.id, { resume: true })]),
    binding(MECHANICAL_VALVE_EVENTS.closeCommit, [commitOrientation()]),
];

const completeOnly = Object.freeze({ entering: 'invalid', active: 'invalid', exiting: 'invalid', complete: 'clean' });
const completeLink = (from, to, extra = {}) => ({
    from, to, compatibility: 'clean', phaseCompatibility: { ...completeOnly }, ...extra,
});
const interruptLink = (from, to) => ({
    from, to, compatibility: 'workable',
    phaseCompatibility: { entering: 'workable', active: 'workable', exiting: 'workable', complete: 'invalid' },
});
export const mechanicalValveOpenRequirement = () => ({
    requiresEntityOrientations: [{
        entityId: MECHANICAL_VALVE_HANDLE_ID,
        orientation: MECHANICAL_VALVE_OPEN_ANGLE,
        tolerance: MECHANICAL_VALVE_TOLERANCE,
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
    const id = MECHANICAL_VALVE_MOVE_IDS;
    const e = MECHANICAL_VALVE_EVENTS;
    return [
        move(id.idle, 'Valve Station Ready', e.idle, DRAWPLAYER_CORE_ID, confirmClip,
            'fresh workshop', 'Mark may approach the valve'),
        move(id.approach, 'Mark Approaches Valve', e.approach, DRAWPLAYER_CORE_ID, approachClip,
            'Mark at workshop start', 'Mark presented at valve'),
        move(id.approachCommit, 'Commit Mark at Valve', e.approachCommit, DRAWPLAYER_CORE_ID, approachClip,
            'approach complete', 'Mark World position committed beside handle'),
        move(id.open, 'Rotate Valve Handle Open', e.open, MECHANICAL_VALVE_HANDLE_ID, handleOpenClip,
            'same-position closed handle', 'handle presented open'),
        move(id.openInterrupt, 'Interrupt Opening', e.openInterrupt, MECHANICAL_VALVE_HANDLE_ID, handleOpenClip,
            'opening active', 'sampled partial angle committed and paused'),
        move(id.openResume, 'Resume Opening', e.openResume, MECHANICAL_VALVE_HANDLE_ID, handleOpenClip,
            'opening paused', 'same opening reaches final presentation'),
        move(id.openCommit, 'Commit Open Orientation', e.openCommit, MECHANICAL_VALVE_HANDLE_ID, handleOpenClip,
            'open pixels; old World angle', 'open angle is World truth'),
        move(id.downstream, 'Operate Downstream Indicator', e.downstream, MECHANICAL_VALVE_DOWNSTREAM_ID, downstreamClip,
            'current handle angle authorizes flow', 'downstream device visibly responds'),
        move(id.close, 'Rotate Valve Handle Closed', e.close, MECHANICAL_VALVE_HANDLE_ID, handleCloseClip,
            'same-position open handle', 'handle presented closed'),
        move(id.closeInterrupt, 'Interrupt Closing', e.closeInterrupt, MECHANICAL_VALVE_HANDLE_ID, handleCloseClip,
            'closing active', 'sampled closing angle committed and paused'),
        move(id.closeResume, 'Resume Closing', e.closeResume, MECHANICAL_VALVE_HANDLE_ID, handleCloseClip,
            'closing paused', 'same closing reaches final presentation'),
        move(id.closeCommit, 'Commit Closed Orientation', e.closeCommit, MECHANICAL_VALVE_HANDLE_ID, handleCloseClip,
            'closed pixels; old World angle', 'closed angle is World truth'),
    ];
};

const links = () => {
    const id = MECHANICAL_VALVE_MOVE_IDS;
    const open = mechanicalValveOpenRequirement();
    return [
        completeLink(id.idle, id.approach),
        completeLink(id.idle, id.downstream, open),
        completeLink(id.approach, id.approachCommit),
        completeLink(id.approachCommit, id.open),
        completeLink(id.approachCommit, id.downstream, open),
        interruptLink(id.open, id.openInterrupt),
        completeLink(id.open, id.openCommit),
        completeLink(id.openInterrupt, id.openResume),
        interruptLink(id.openResume, id.openInterrupt),
        completeLink(id.openResume, id.openCommit),
        completeLink(id.openCommit, id.downstream, open),
        completeLink(id.openCommit, id.close),
        completeLink(id.downstream, id.close),
        interruptLink(id.close, id.closeInterrupt),
        completeLink(id.close, id.closeCommit),
        completeLink(id.closeInterrupt, id.closeResume),
        interruptLink(id.closeResume, id.closeInterrupt),
        completeLink(id.closeResume, id.closeCommit),
        completeLink(id.closeCommit, id.open),
        completeLink(id.closeCommit, id.downstream, open),
    ];
};

function shiftedMark(markIIMapData) {
    const sourceInstance = markIIMapData.compounds.find((entry) => entry.id === DRAWPLAYER_COMPOUND_ID);
    const definition = markIIMapData.compoundDefinitions.find((entry) => entry.id === sourceInstance?.definitionId);
    if (!sourceInstance || !definition) throw new Error('Mechanical Valve needs the canonical Mark III mechanical body');
    const ids = new Set(sourceInstance.childIds);
    const dx = MECHANICAL_VALVE_POSITIONS.markStart.x - sourceInstance.anchor.x;
    const dy = MECHANICAL_VALVE_POSITIONS.markStart.y - sourceInstance.anchor.y;
    return {
        definition: { ...structuredClone(definition), label: 'DrawPlayer Mark III — Valve Operator' },
        instance: { ...structuredClone(sourceInstance), anchor: { ...MECHANICAL_VALVE_POSITIONS.markStart } },
        entities: markIIMapData.entities.filter((entry) => ids.has(entry.id)).map((entry) => ({
            ...structuredClone(entry),
            position: { x: entry.position.x + dx, y: entry.position.y + dy },
        })),
    };
}

export function createMechanicalValveMapData(markIIMapData) {
    if (!markIIMapData?.compounds || !markIIMapData?.compoundDefinitions) {
        throw new Error('Mechanical Valve needs canonical DrawPlayer Mark II MapData');
    }
    const mark = shiftedMark(markIIMapData);
    const clips = Object.values(MECHANICAL_VALVE_CLIPS).map((clip) => structuredClone(clip));
    const id = MECHANICAL_VALVE_MOVE_IDS;
    return {
        formatVersion: markIIMapData.formatVersion,
        size: structuredClone(markIIMapData.size),
        tiles: structuredClone(markIIMapData.tiles),
        playerSpawn: { x: 80, y: 390 },
        entities: [
            ...mark.entities,
            { definition: 'mechanical-valve-body', id: MECHANICAL_VALVE_BODY_ID, position: { ...MECHANICAL_VALVE_POSITIONS.body }, initialState: 'ON' },
            { definition: 'mechanical-valve-handle', id: MECHANICAL_VALVE_HANDLE_ID, position: { ...MECHANICAL_VALVE_POSITIONS.handle }, initialState: 'ON' },
            { definition: 'mechanical-valve-downstream-indicator', id: MECHANICAL_VALVE_DOWNSTREAM_ID, position: { ...MECHANICAL_VALVE_POSITIONS.downstream }, initialState: 'ON' },
        ],
        sceneId: MECHANICAL_VALVE_SCENE_ID,
        sceneDefinition: {
            id: MECHANICAL_VALVE_SCENE_ID,
            label: 'Cyclops Mechanical Valve v1 — Orientation Generality',
            map: MECHANICAL_VALVE_SCENE_ID,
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
            id: MECHANICAL_VALVE_NETWORK_ID,
            label: 'Mechanical Valve v1 — Orientation Alone Authorizes Function',
            subject: { compoundId: DRAWPLAYER_COMPOUND_ID },
            initialMoveId: id.idle,
            moves: moves(),
            links: links(),
            routes: [{
                id: MECHANICAL_VALVE_ROUTE_ID,
                label: 'Approach → open → use → close → reopen',
                moveIds: Object.values(id),
            }],
            directControl: {
                roles: [
                    {
                        id: 'mechanical-valve-mark', label: 'Move Mark to Valve',
                        targetTags: [DRAWPLAYER_PART_TAG], focusTags: [DRAWPLAYER_PART_TAG],
                        moveIds: [id.approach, id.approachCommit],
                    },
                    {
                        id: 'mechanical-valve-handle', label: 'Operate Valve Handle',
                        targetTags: [MECHANICAL_VALVE_HANDLE_TAG], focusTags: [MECHANICAL_VALVE_HANDLE_TAG],
                        moveIds: [
                            id.open, id.openInterrupt, id.openResume, id.openCommit,
                            id.close, id.closeInterrupt, id.closeResume, id.closeCommit,
                        ],
                    },
                    {
                        id: 'mechanical-valve-output', label: 'Use Downstream Device',
                        targetTags: [MECHANICAL_VALVE_DOWNSTREAM_TAG], focusTags: [MECHANICAL_VALVE_DOWNSTREAM_TAG],
                        moveIds: [id.downstream],
                    },
                ],
            },
        },
        compounds: [mark.instance],
    };
}

export const MECHANICAL_VALVE_PRESSURE = Object.freeze({
    authoritativePlanarOrientation: 'GENERALITY PROVEN — INDEPENDENT ORDINARY HANDLE USES WORLD ANGLE',
    orientationAvailability: 'GENERALITY PROVEN — CURRENT HANDLE ANGLE ALONE AUTHORIZES FUNCTION',
    generalizedMechanismState: 'NOT EARNED',
    switchBooleanState: 'NOT EARNED',
    generalizedPredicates: 'NOT EARNED',
    arbitraryConditions: 'NOT EARNED',
    angleToleranceAbstraction: 'NOT EARNED — EXISTING FINITE LINK TOLERANCE IS SUFFICIENT',
    orientationSnapping: 'NOT EARNED',
    transformComponent: 'NOT EARNED',
    transformHierarchy: 'NOT EARNED',
    rotationSystem: 'NOT EARNED',
    physics: 'NOT EARNED',
    collision: 'NOT EARNED',
});

export const MECHANICAL_VALVE_AUTHORING_DELTA = Object.freeze({
    entities: 3,
    compounds: 0,
    clips: 7,
    sceneBindings: 12,
    sceneEvents: 12,
    moves: 12,
    links: 20,
    routes: 1,
    roles: 3,
});
