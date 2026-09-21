// Service-Result Handoff / Reuse v1 — physical object carries consequence.
//
// Machine A rotates one ordinary coupler. The SAME entity is carried by
// Mark III to Machine B. Machine B availability reads only that entity's
// current World position + planar orientation. No historical processing,
// item, quality, workflow, crafting, inventory or ownership state exists.

import {
    createTwoMachineServiceStationMapData,
    SERVICE_MACHINE_A_FRAME_ID,
    SERVICE_MACHINE_B_FRAME_ID,
    SERVICE_MACHINE_B_FIXTURE_ID,
    TWO_MACHINE_CLIPS,
} from './twoMachineServiceStationVignette.js?v=two-machine-service-station-v1-1';
import {
    DRAWPLAYER_CORE_ID,
    DRAWPLAYER_RIGHT_HAND_ID,
    DRAWPLAYER_PART_TAG,
    ROTARY_DIVERTER_MOVE_IDS,
    ROTARY_DIVERTER_POSITIONS,
} from './rotaryWorkshopDiverterVignette.js?v=rotary-workshop-diverter-v1-1';
import {
    SERVICE_MACHINE_A_FRAME_TAG,
    SERVICE_MACHINE_B_FRAME_TAG,
    SERVICE_MACHINE_B_FIXTURE_TAG,
} from '../twoMachineServiceStationContent.js?v=two-machine-service-station-v1-1';
import { SERVICE_RESULT_COUPLER_TAG } from '../serviceResultHandoffContent.js?v=service-result-handoff-v1-1';

export const SERVICE_RESULT_SCENE_ID = 'cyclops-service-result-handoff-v1';
export const SERVICE_RESULT_NETWORK_ID = 'cyclops-service-result-handoff-v1';
export const SERVICE_RESULT_COUPLER_ID = 'service-result-rotary-coupler-1';

export const SERVICE_RESULT_RAW_ORIENTATION = 0;
export const SERVICE_RESULT_QUALIFIED_ORIENTATION = Math.PI / 2;
export const SERVICE_RESULT_POSITION_TOLERANCE = 0.5;
export const SERVICE_RESULT_ORIENTATION_TOLERANCE = 0.01;

export const SERVICE_RESULT_POSITIONS = Object.freeze({
    machineAInput: Object.freeze({ x: 720, y: 190 }),
    machineBInput: Object.freeze({ x: 720, y: 350 }),
    markAtA: Object.freeze({ x: 690, y: 190 }),
    markAtB: Object.freeze({ x: 690, y: 350 }),
});

export const SERVICE_RESULT_EVENTS = Object.freeze({
    approachA: 'service-result.mark.approach-a',
    approachACommit: 'service-result.mark.approach-a-commit',
    processA: 'service-result.coupler.process-a',
    processAInterrupt: 'service-result.coupler.process-a-interrupt',
    processAResume: 'service-result.coupler.process-a-resume',
    processACommit: 'service-result.coupler.process-a-commit',
    pickupA: 'service-result.coupler.pickup-a',
    pickupAInterrupt: 'service-result.coupler.pickup-a-interrupt',
    pickupAResume: 'service-result.coupler.pickup-a-resume',
    carryB: 'service-result.coupler.carry-b',
    carryBInterrupt: 'service-result.coupler.carry-b-interrupt',
    carryBResume: 'service-result.coupler.carry-b-resume',
    carryBCommit: 'service-result.coupler.carry-b-commit',
    placeB: 'service-result.coupler.place-b',
    placeBInterrupt: 'service-result.coupler.place-b-interrupt',
    placeBResume: 'service-result.coupler.place-b-resume',
    placeBCommit: 'service-result.coupler.place-b-commit',
    serviceB: 'service-result.machine-b.operate',
    serviceBInterrupt: 'service-result.machine-b.interrupt',
    serviceBResume: 'service-result.machine-b.resume',
    serviceBCommit: 'service-result.machine-b.commit',
    removeB: 'service-result.coupler.remove-b',
    returnA: 'service-result.coupler.return-a',
    returnACommit: 'service-result.coupler.return-a-commit',
    releaseA: 'service-result.coupler.release-a',
});

export const SERVICE_RESULT_MOVE_IDS = Object.freeze({
    approachA: 'service-result-mark-approach-a',
    approachACommit: 'service-result-mark-approach-a-commit',
    processA: 'service-result-coupler-process-a',
    processAInterrupt: 'service-result-coupler-process-a-interrupt',
    processAResume: 'service-result-coupler-process-a-resume',
    processACommit: 'service-result-coupler-process-a-commit',
    pickupA: 'service-result-coupler-pickup-a',
    pickupAInterrupt: 'service-result-coupler-pickup-a-interrupt',
    pickupAResume: 'service-result-coupler-pickup-a-resume',
    carryB: 'service-result-coupler-carry-b',
    carryBInterrupt: 'service-result-coupler-carry-b-interrupt',
    carryBResume: 'service-result-coupler-carry-b-resume',
    carryBCommit: 'service-result-coupler-carry-b-commit',
    placeB: 'service-result-coupler-place-b',
    placeBInterrupt: 'service-result-coupler-place-b-interrupt',
    placeBResume: 'service-result-coupler-place-b-resume',
    placeBCommit: 'service-result-coupler-place-b-commit',
    serviceB: 'service-result-machine-b-operate',
    serviceBInterrupt: 'service-result-machine-b-interrupt',
    serviceBResume: 'service-result-machine-b-resume',
    serviceBCommit: 'service-result-machine-b-commit',
    removeB: 'service-result-coupler-remove-b',
    returnA: 'service-result-coupler-return-a',
    returnACommit: 'service-result-coupler-return-a-commit',
    releaseA: 'service-result-coupler-release-a',
});

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const travelClip = (id, label, dx, dy, duration) => ({
    id, label, duration, loop: false,
    tracks: [
        track('offsetX', [k(0, 0), k(duration * 0.25, dx * 0.18), k(duration * 0.62, dx * 0.68), k(duration, dx)]),
        track('offsetY', [k(0, 0), k(duration * 0.25, dy * 0.18), k(duration * 0.62, dy * 0.68), k(duration, dy)]),
    ],
});

const approachAClip = travelClip(
    'service-result-mark-approach-a-motion',
    'Mark III — Approach Machine A Coupler',
    SERVICE_RESULT_POSITIONS.markAtA.x - ROTARY_DIVERTER_POSITIONS.markStart.x,
    SERVICE_RESULT_POSITIONS.markAtA.y - ROTARY_DIVERTER_POSITIONS.markStart.y,
    1480,
);
const processAClip = Object.freeze({
    id: 'service-result-coupler-process-a-motion',
    label: 'Machine A — Rotate Coupler to Qualified Configuration',
    duration: 1260,
    loop: false,
    tracks: [track('rotation', [
        k(0, 0), k(260, 0.12), k(680, 0.72), k(1060, 1.38), k(1260, SERVICE_RESULT_QUALIFIED_ORIENTATION),
    ])],
});
const handAcknowledgeClip = Object.freeze({
    id: 'service-result-mark-hand-acknowledge',
    label: 'Mark III — Coupler Acquire / Place',
    duration: 760,
    loop: false,
    tracks: [
        track('rotation', [k(0, 0), k(260, -0.14), k(520, -0.08), k(760, 0)]),
        track('scale', [k(0, 1), k(260, 1.1), k(760, 1)]),
    ],
});
const carryBClip = travelClip('service-result-mark-carry-b-motion', 'Mark III — Carry Coupler A to B', 0, 160, 1320);
const returnAClip = travelClip('service-result-mark-return-a-motion', 'Mark III — Return Coupler B to A', 0, -160, 1320);
const couplerAcknowledgeClip = Object.freeze({
    id: 'service-result-coupler-acknowledge',
    label: 'Rotary Coupler — Physical Handoff Acknowledgement',
    duration: 760,
    loop: false,
    tracks: [
        track('scale', [k(0, 1), k(280, 1.12), k(760, 1)]),
        track('brightness', [k(0, 1), k(280, 1.28), k(760, 1.05)]),
    ],
});

export const SERVICE_RESULT_CLIPS = Object.freeze({
    approachA: approachAClip,
    processA: processAClip,
    handAcknowledge: handAcknowledgeClip,
    carryB: carryBClip,
    returnA: returnAClip,
    couplerAcknowledge: couplerAcknowledgeClip,
    serviceB: TWO_MACHINE_CLIPS.serviceB,
});

const motionId = (targetId, motionClip, options = {}) => ({
    system: 'motion', targetId, motionClip, slot: 'transient', hold: true, resume: false, ...options,
});
const motionTag = (targetTag, motionClip, options = {}) => ({
    system: 'motion', targetTag, motionClip, slot: 'transient', hold: true, resume: false, ...options,
});
const commitTranslation = (targetTag) => ({
    system: 'spatial', effect: 'commit-motion-translation', targetTag, slot: 'transient',
});
const commitSpatial = (targetTag) => ({
    system: 'spatial', effect: 'commit-motion-spatial', targetTag, slot: 'transient',
});
const followCoupler = (effect) => ({
    system: 'spatial', effect, targetTag: SERVICE_RESULT_COUPLER_TAG,
    ...(effect === 'establish-translation-follow'
        ? { carrierId: DRAWPLAYER_RIGHT_HAND_ID, slot: 'transient' }
        : {}),
});
const binding = (event, responses) => ({ event, cooldownMs: 0, responses });

function sceneBindings() {
    const e = SERVICE_RESULT_EVENTS;
    return [
        binding(e.approachA, [motionTag(DRAWPLAYER_PART_TAG, approachAClip.id)]),
        binding(e.approachACommit, [commitTranslation(DRAWPLAYER_PART_TAG)]),
        binding(e.processA, [motionId(SERVICE_RESULT_COUPLER_ID, processAClip.id)]),
        binding(e.processAInterrupt, [commitSpatial(SERVICE_RESULT_COUPLER_TAG)]),
        binding(e.processAResume, [motionId(SERVICE_RESULT_COUPLER_ID, processAClip.id, { resume: true })]),
        binding(e.processACommit, [commitSpatial(SERVICE_RESULT_COUPLER_TAG)]),
        binding(e.pickupA, [
            followCoupler('establish-translation-follow'),
            motionId(DRAWPLAYER_RIGHT_HAND_ID, handAcknowledgeClip.id),
        ]),
        binding(e.pickupAInterrupt, [commitTranslation('drawplayer-mark-i-right-hand')]),
        binding(e.pickupAResume, [motionId(DRAWPLAYER_RIGHT_HAND_ID, handAcknowledgeClip.id, { resume: true })]),
        binding(e.carryB, [motionTag(DRAWPLAYER_PART_TAG, carryBClip.id)]),
        binding(e.carryBInterrupt, [commitTranslation(DRAWPLAYER_PART_TAG)]),
        binding(e.carryBResume, [motionTag(DRAWPLAYER_PART_TAG, carryBClip.id, { resume: true })]),
        binding(e.carryBCommit, [commitTranslation(DRAWPLAYER_PART_TAG)]),
        binding(e.placeB, [motionId(DRAWPLAYER_RIGHT_HAND_ID, handAcknowledgeClip.id)]),
        binding(e.placeBInterrupt, [commitTranslation('drawplayer-mark-i-right-hand')]),
        binding(e.placeBResume, [motionId(DRAWPLAYER_RIGHT_HAND_ID, handAcknowledgeClip.id, { resume: true })]),
        binding(e.placeBCommit, [
            followCoupler('release-translation-follow'),
            motionId(SERVICE_RESULT_COUPLER_ID, couplerAcknowledgeClip.id, { hold: false }),
        ]),
        binding(e.serviceB, [motionId(SERVICE_MACHINE_B_FIXTURE_ID, TWO_MACHINE_CLIPS.serviceB.id)]),
        binding(e.serviceBInterrupt, [commitSpatial(SERVICE_MACHINE_B_FIXTURE_TAG)]),
        binding(e.serviceBResume, [motionId(SERVICE_MACHINE_B_FIXTURE_ID, TWO_MACHINE_CLIPS.serviceB.id, { resume: true })]),
        binding(e.serviceBCommit, [commitSpatial(SERVICE_MACHINE_B_FIXTURE_TAG)]),
        binding(e.removeB, [
            followCoupler('establish-translation-follow'),
            motionId(DRAWPLAYER_RIGHT_HAND_ID, handAcknowledgeClip.id),
        ]),
        binding(e.returnA, [motionTag(DRAWPLAYER_PART_TAG, returnAClip.id)]),
        binding(e.returnACommit, [commitTranslation(DRAWPLAYER_PART_TAG)]),
        binding(e.releaseA, [
            followCoupler('release-translation-follow'),
            motionId(SERVICE_RESULT_COUPLER_ID, couplerAcknowledgeClip.id, { hold: false }),
        ]),
    ];
}

export const serviceResultPositionRequirement = (position) => ({
    requiresEntityPositions: [{
        entityId: SERVICE_RESULT_COUPLER_ID,
        position: { ...position },
        tolerance: SERVICE_RESULT_POSITION_TOLERANCE,
    }],
});
export const serviceResultOrientationRequirement = (orientation) => ({
    requiresEntityOrientations: [{
        entityId: SERVICE_RESULT_COUPLER_ID,
        orientation,
        tolerance: SERVICE_RESULT_ORIENTATION_TOLERANCE,
    }],
});
export const machineBQualificationRequirement = () => ({
    ...serviceResultPositionRequirement(SERVICE_RESULT_POSITIONS.machineBInput),
    ...serviceResultOrientationRequirement(SERVICE_RESULT_QUALIFIED_ORIENTATION),
});
const machineAInputRaw = () => ({
    ...serviceResultPositionRequirement(SERVICE_RESULT_POSITIONS.machineAInput),
    ...serviceResultOrientationRequirement(SERVICE_RESULT_RAW_ORIENTATION),
});
const machineAInputQualified = () => ({
    ...serviceResultPositionRequirement(SERVICE_RESULT_POSITIONS.machineAInput),
    ...serviceResultOrientationRequirement(SERVICE_RESULT_QUALIFIED_ORIENTATION),
});
const fixtureOrientationRequirement = (orientation) => ({
    requiresEntityOrientations: [{
        entityId: SERVICE_MACHINE_B_FIXTURE_ID,
        orientation,
        tolerance: SERVICE_RESULT_ORIENTATION_TOLERANCE,
    }],
});
const machineBReady = () => ({
    ...serviceResultPositionRequirement(SERVICE_RESULT_POSITIONS.machineBInput),
    requiresEntityOrientations: [
        ...serviceResultOrientationRequirement(SERVICE_RESULT_QUALIFIED_ORIENTATION).requiresEntityOrientations,
        ...fixtureOrientationRequirement(0).requiresEntityOrientations,
    ],
});
const machineBComplete = () => ({
    ...serviceResultPositionRequirement(SERVICE_RESULT_POSITIONS.machineBInput),
    requiresEntityOrientations: [
        ...serviceResultOrientationRequirement(SERVICE_RESULT_QUALIFIED_ORIENTATION).requiresEntityOrientations,
        ...fixtureOrientationRequirement(SERVICE_RESULT_QUALIFIED_ORIENTATION).requiresEntityOrientations,
    ],
});

const completeOnly = Object.freeze({ entering: 'invalid', active: 'invalid', exiting: 'invalid', complete: 'clean' });
const activeOnly = Object.freeze({ entering: 'workable', active: 'workable', exiting: 'workable', complete: 'invalid' });
const completeLink = (from, to, extra = {}) => ({
    from, to, compatibility: 'clean', phaseCompatibility: { ...completeOnly }, ...extra,
});
const interruptLink = (from, to) => ({
    from, to, compatibility: 'workable', phaseCompatibility: { ...activeOnly },
});
const move = (id, label, event, entityId, clipId, entry, exit) => ({
    id, label, kind: 'bounded', performance: { sceneEvent: event }, entry, exit,
    phaseSource: { entityId, slot: 'transient', motionClipId: clipId },
    phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
});

function handoffMoves() {
    const id = SERVICE_RESULT_MOVE_IDS;
    const e = SERVICE_RESULT_EVENTS;
    return [
        move(id.approachA, 'Mark III — Approach Machine A', e.approachA, DRAWPLAYER_CORE_ID, approachAClip.id,
            'Mark at authored workshop start; raw coupler at A', 'Mark presented beside Machine A'),
        move(id.approachACommit, 'Commit Mark at Machine A', e.approachACommit, DRAWPLAYER_CORE_ID, approachAClip.id,
            'approach pixels complete', 'Mark World position committed beside raw coupler'),
        move(id.processA, 'Machine A — Rotate Raw Coupler', e.processA, SERVICE_RESULT_COUPLER_ID, processAClip.id,
            'same coupler at A with raw angle', 'coupler presented at qualified angle'),
        move(id.processAInterrupt, 'Interrupt Machine A Coupler Process', e.processAInterrupt, SERVICE_RESULT_COUPLER_ID, processAClip.id,
            'rotation active', 'partial coupler orientation committed and paused'),
        move(id.processAResume, 'Resume Machine A Coupler Process', e.processAResume, SERVICE_RESULT_COUPLER_ID, processAClip.id,
            'same coupler process paused', 'same playhead reaches qualified presentation'),
        move(id.processACommit, 'Commit Machine A Coupler Result', e.processACommit, SERVICE_RESULT_COUPLER_ID, processAClip.id,
            'qualified pixels; prior World orientation', 'qualified coupler orientation is World truth'),
        move(id.pickupA, 'Mark III — Acquire Qualified Coupler', e.pickupA, DRAWPLAYER_RIGHT_HAND_ID, handAcknowledgeClip.id,
            'same qualified coupler remains at A', 'coupler follows the real right hand'),
        move(id.pickupAInterrupt, 'Interrupt Coupler Acquisition', e.pickupAInterrupt, DRAWPLAYER_RIGHT_HAND_ID, handAcknowledgeClip.id,
            'acquisition active', 'same relation and hand playhead paused'),
        move(id.pickupAResume, 'Resume Coupler Acquisition', e.pickupAResume, DRAWPLAYER_RIGHT_HAND_ID, handAcknowledgeClip.id,
            'acquisition paused', 'same relation and playhead complete'),
        move(id.carryB, 'Mark III — Carry Qualified Coupler to B', e.carryB, DRAWPLAYER_CORE_ID, carryBClip.id,
            'coupler follows hand at A', 'Mark and coupler presented at B'),
        move(id.carryBInterrupt, 'Interrupt Coupler Carry', e.carryBInterrupt, DRAWPLAYER_CORE_ID, carryBClip.id,
            'carry active', 'Mark and coupler positions committed; relation retained'),
        move(id.carryBResume, 'Resume Coupler Carry', e.carryBResume, DRAWPLAYER_CORE_ID, carryBClip.id,
            'carry paused', 'same playhead reaches B'),
        move(id.carryBCommit, 'Commit Coupler Arrival at B', e.carryBCommit, DRAWPLAYER_CORE_ID, carryBClip.id,
            'B pixels; prior World positions', 'Mark and coupler World positions are B'),
        move(id.placeB, 'Mark III — Place Coupler at Machine B', e.placeB, DRAWPLAYER_RIGHT_HAND_ID, handAcknowledgeClip.id,
            'coupler still follows hand at B input', 'placement presentation complete'),
        move(id.placeBInterrupt, 'Interrupt Machine B Placement', e.placeBInterrupt, DRAWPLAYER_RIGHT_HAND_ID, handAcknowledgeClip.id,
            'placement active', 'placement playhead paused; relation retained'),
        move(id.placeBResume, 'Resume Machine B Placement', e.placeBResume, DRAWPLAYER_RIGHT_HAND_ID, handAcknowledgeClip.id,
            'placement paused', 'same placement playhead complete'),
        move(id.placeBCommit, 'Commit Coupler Placement at Machine B', e.placeBCommit, SERVICE_RESULT_COUPLER_ID, couplerAcknowledgeClip.id,
            'placement complete; relation active', 'relation released at current World position'),
        move(id.serviceB, 'Machine B — Use Qualified Coupler', e.serviceB, SERVICE_MACHINE_B_FIXTURE_ID, TWO_MACHINE_CLIPS.serviceB.id,
            'current coupler position + angle qualify', 'Machine B fixture presented rotated'),
        move(id.serviceBInterrupt, 'Interrupt Machine B Consequence', e.serviceBInterrupt, SERVICE_MACHINE_B_FIXTURE_ID, TWO_MACHINE_CLIPS.serviceB.id,
            'Machine B operation active', 'partial fixture orientation committed and paused'),
        move(id.serviceBResume, 'Resume Machine B Consequence', e.serviceBResume, SERVICE_MACHINE_B_FIXTURE_ID, TWO_MACHINE_CLIPS.serviceB.id,
            'Machine B operation paused', 'same playhead reaches completed presentation'),
        move(id.serviceBCommit, 'Commit Machine B Consequence', e.serviceBCommit, SERVICE_MACHINE_B_FIXTURE_ID, TWO_MACHINE_CLIPS.serviceB.id,
            'fixture pixels complete', 'fixture orientation is World truth'),
        move(id.removeB, 'Mark III — Remove Coupler after Use', e.removeB, DRAWPLAYER_RIGHT_HAND_ID, handAcknowledgeClip.id,
            'same coupler remains physically qualified at B', 'coupler follows hand again'),
        move(id.returnA, 'Mark III — Return Same Coupler to A', e.returnA, DRAWPLAYER_CORE_ID, returnAClip.id,
            'post-use coupler follows hand at B', 'same entity presented back at A'),
        move(id.returnACommit, 'Commit Coupler Return to A', e.returnACommit, DRAWPLAYER_CORE_ID, returnAClip.id,
            'A pixels; prior World positions', 'Mark and coupler World positions are A'),
        move(id.releaseA, 'Release Reusable Coupler at A', e.releaseA, SERVICE_RESULT_COUPLER_ID, couplerAcknowledgeClip.id,
            'returned coupler still follows hand', 'same qualified object released and ordinarily reusable'),
    ];
}

function handoffLinks() {
    const base = ROTARY_DIVERTER_MOVE_IDS.idle;
    const id = SERVICE_RESULT_MOVE_IDS;
    const rawA = machineAInputRaw();
    const qualifiedA = machineAInputQualified();
    const readyB = machineBReady();
    const completeB = machineBComplete();
    return [
        // Fresh PLAY and reloaded committed snapshots derive availability
        // from current physical truth rather than historical route state.
        completeLink(base, id.approachA, rawA),
        completeLink(base, id.processA, rawA),
        completeLink(base, id.pickupA, qualifiedA),
        completeLink(base, id.serviceB, readyB),
        completeLink(base, id.removeB, completeB),

        completeLink(id.approachA, id.approachACommit),
        completeLink(id.approachACommit, id.processA, rawA),
        interruptLink(id.processA, id.processAInterrupt),
        completeLink(id.processA, id.processACommit),
        completeLink(id.processAInterrupt, id.processAResume),
        interruptLink(id.processAResume, id.processAInterrupt),
        completeLink(id.processAResume, id.processACommit),
        completeLink(id.processACommit, id.pickupA, qualifiedA),
        // Adversarial physical-truth branch: history cannot bypass B facts.
        completeLink(id.processACommit, id.serviceB, readyB),

        interruptLink(id.pickupA, id.pickupAInterrupt),
        completeLink(id.pickupA, id.carryB),
        completeLink(id.pickupAInterrupt, id.pickupAResume),
        interruptLink(id.pickupAResume, id.pickupAInterrupt),
        completeLink(id.pickupAResume, id.carryB),
        interruptLink(id.carryB, id.carryBInterrupt),
        completeLink(id.carryB, id.carryBCommit),
        completeLink(id.carryBInterrupt, id.carryBResume),
        interruptLink(id.carryBResume, id.carryBInterrupt),
        completeLink(id.carryBResume, id.carryBCommit),
        completeLink(id.carryBCommit, id.placeB, machineBQualificationRequirement()),
        interruptLink(id.placeB, id.placeBInterrupt),
        completeLink(id.placeB, id.placeBCommit),
        completeLink(id.placeBInterrupt, id.placeBResume),
        interruptLink(id.placeBResume, id.placeBInterrupt),
        completeLink(id.placeBResume, id.placeBCommit),
        completeLink(id.placeBCommit, id.serviceB, readyB),

        interruptLink(id.serviceB, id.serviceBInterrupt),
        completeLink(id.serviceB, id.serviceBCommit),
        completeLink(id.serviceBInterrupt, id.serviceBResume),
        interruptLink(id.serviceBResume, id.serviceBInterrupt),
        completeLink(id.serviceBResume, id.serviceBCommit),
        completeLink(id.serviceBCommit, id.removeB, completeB),
        completeLink(id.removeB, id.returnA),
        completeLink(id.returnA, id.returnACommit),
        completeLink(id.returnACommit, id.releaseA),
        completeLink(id.releaseA, id.pickupA, qualifiedA),
    ];
}

function handoffRoles(baseRoles) {
    const id = SERVICE_RESULT_MOVE_IDS;
    return [
        ...structuredClone(baseRoles),
        {
            id: 'service-result-machine-a', label: 'Machine A — Process Rotary Coupler',
            targetTags: [SERVICE_MACHINE_A_FRAME_TAG], focusTags: [SERVICE_RESULT_COUPLER_TAG],
            moveIds: [id.approachA, id.approachACommit, id.processA, id.processAInterrupt, id.processAResume, id.processACommit],
        },
        {
            id: 'service-result-coupler', label: 'Rotary Coupler — Acquire / Carry / Place / Reuse',
            targetTags: [SERVICE_RESULT_COUPLER_TAG], focusTags: [SERVICE_RESULT_COUPLER_TAG],
            moveIds: [id.pickupA, id.pickupAInterrupt, id.pickupAResume,
                id.carryB, id.carryBInterrupt, id.carryBResume, id.carryBCommit,
                id.placeB, id.placeBInterrupt, id.placeBResume, id.placeBCommit,
                id.removeB, id.returnA, id.returnACommit, id.releaseA],
        },
        {
            id: 'service-result-machine-b', label: 'Machine B — Use Qualified Coupler',
            targetTags: [SERVICE_MACHINE_B_FRAME_TAG], focusTags: [SERVICE_RESULT_COUPLER_TAG],
            moveIds: [id.serviceB, id.serviceBInterrupt, id.serviceBResume, id.serviceBCommit],
        },
    ];
}

export function createServiceResultHandoffMapData(markIIMapData) {
    const map = createTwoMachineServiceStationMapData(markIIMapData);
    const base = map.moveNetworkDefinition;
    const id = SERVICE_RESULT_MOVE_IDS;

    map.entities.push({
        definition: 'service-result-rotary-coupler',
        id: SERVICE_RESULT_COUPLER_ID,
        position: { ...SERVICE_RESULT_POSITIONS.machineAInput },
        orientation: SERVICE_RESULT_RAW_ORIENTATION,
        initialState: 'ON',
    });
    map.motionClips.push(
        structuredClone(approachAClip),
        structuredClone(processAClip),
        structuredClone(handAcknowledgeClip),
        structuredClone(carryBClip),
        structuredClone(returnAClip),
        structuredClone(couplerAcknowledgeClip),
    );
    map.sceneId = SERVICE_RESULT_SCENE_ID;
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: SERVICE_RESULT_SCENE_ID,
        label: 'Cyclops Service-Result Handoff / Reuse v1 — Physical Object Carries Consequence',
        map: SERVICE_RESULT_SCENE_ID,
        bindings: [...map.sceneDefinition.bindings, ...sceneBindings()],
    };
    map.moveNetworkDefinition = {
        ...base,
        id: SERVICE_RESULT_NETWORK_ID,
        label: 'Service-Result Handoff / Reuse v1 — Current Coupler Truth Qualifies Machine B',
        moves: [...base.moves, ...handoffMoves()],
        links: [...base.links, ...handoffLinks()],
        routes: [
            ...base.routes,
            {
                id: 'service-result-handoff-main-v1',
                label: 'Raw coupler → Machine A → carry → Machine B → reuse',
                moveIds: [id.approachA, id.approachACommit, id.processA, id.processAInterrupt,
                    id.processAResume, id.processACommit, id.pickupA, id.pickupAInterrupt,
                    id.pickupAResume, id.carryB, id.carryBInterrupt, id.carryBResume,
                    id.carryBCommit, id.placeB, id.placeBInterrupt, id.placeBResume,
                    id.placeBCommit, id.serviceB, id.serviceBInterrupt, id.serviceBResume,
                    id.serviceBCommit, id.removeB, id.returnA, id.returnACommit, id.releaseA],
            },
        ],
        directControl: { roles: handoffRoles(base.directControl?.roles ?? []) },
    };
    return map;
}

export const SERVICE_RESULT_PRESSURE = Object.freeze({
    portablePhysicalConsequence: 'PROVEN — ONE ENTITY CURRENT POSITION + ORIENTATION CARRY CONSEQUENCE BETWEEN STATIONS',
    identity: 'PROVEN — RAW, PROCESS, CARRY, USE, REMOVAL AND RETURN KEEP ONE ENTITY IDENTITY',
    finiteConjunction: 'SUFFICIENT — EXISTING POSITION + ORIENTATION RECEPTORS QUALIFY MACHINE B',
    historyIndependence: 'PROVEN — CORRECT CURRENT FACTS ACCEPT; HISTORICAL PROCESS WITH INVALID CURRENT FACTS REJECTS',
    transport: 'SUFFICIENT — TRANSLATION FOLLOW MOVES POSITION WHILE WORLD ORIENTATION REMAINS AUTHORITATIVE',
    reuse: 'PROVEN — POST-USE OBJECT REMAINS VISIBLE, CARRIABLE AND RELEASABLE',
    processedItemState: 'NOT EARNED',
    craftingState: 'NOT EARNED',
    itemQualityState: 'NOT EARNED',
    generalizedPredicates: 'NOT EARNED',
    arbitraryConditions: 'NOT EARNED',
    inventory: 'NOT EARNED',
    ownership: 'NOT EARNED',
    attachmentHierarchy: 'NOT EARNED',
    parentTransforms: 'NOT EARNED',
    generalizedCarry: 'NOT EARNED',
    sockets: 'NOT EARNED',
    workflowState: 'NOT EARNED',
    dependencyGraph: 'NOT EARNED',
    transactionSystem: 'NOT EARNED',
    consumableState: 'NOT EARNED',
    objectReplacementSemantics: 'NOT EARNED',
});

export const SERVICE_RESULT_AUTHORING_DELTA = Object.freeze({
    entities: 1,
    compounds: 0,
    clips: 6,
    sceneBindings: 25,
    sceneEvents: 25,
    moves: 25,
    links: 41,
    routes: 1,
    roles: 3,
});
