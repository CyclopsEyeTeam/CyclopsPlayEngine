// Cyclops Cooperative Calibration v1 — shared world consequence.
//
// The exact 64-entry Mark III ↔ Trolley Probe Handoff place is retained.
// Mark III explicitly seats the same probe into the existing Zone A fixture;
// the ordinary trolley independently operates the existing Zone B regulator.
// The finite Move graph distinguishes neither, either single contribution, and
// both contributions by current completed Move identity. Only the two both-
// ready Moves link to the existing workshop press operation. Scene conducts,
// Motion performs, Spatial Commit owns position/relationships, and existing
// Manaic/Light/Surface/Reflection/Particle owners answer. No cooperation,
// condition, task, objective, capability, inventory or synchronization owner
// is introduced.

import {
    createMarkTrolleyProbeHandoffMapData,
    PROBE_HANDOFF_MOVE_IDS,
} from './markTrolleyProbeHandoffVignette.js?v=cooperative-calibration-v1-1';
import {
    RECIPROCAL_TOOL_CORE_ID,
} from './reciprocalToolServiceVignette.js?v=mark-trolley-probe-handoff-v1-1';
import {
    DRAWPLAYER_CORE_ID,
    DRAWPLAYER_RIGHT_HAND_ID,
    DRAWPLAYER_PART_TAG,
} from './drawplayerMarkIIIWorldVignette.js?v=9';
import {
    ALIGNMENT_FIXTURE_LIGHT_ID,
} from './drawplayerTwoHandAlignmentVignette.js?v=direct-control-workshop-v1-1';
import {
    DOWNSTREAM_PARTICIPANT_CORE_ID,
    DOWNSTREAM_TARGET_LENS_ID,
} from './installedBeamDownstreamTaskVignette.js?v=direct-control-workshop-v1-1';
import {
    BEAM_MACHINE_BARRIER_ID,
    BEAM_MACHINE_ID,
    MACHINE_OPERATE_EVENT,
} from './installedBeamMachineConsequenceVignette.js?v=installed-beam-downstream-task-v1-1';
import { ALIGNMENT_FIXTURE_PART_TAG } from '../drawplayerAlignmentContent.js?v=two-hand-alignment-v1-1';
import { CALIBRATED_SAMPLE_PART_TAG } from '../calibratedSampleContent.js?v=calibrated-sample-return-v1-1';
import { FAR_SIDE_SERVICE_TARGET_TAG } from '../farSideServiceContent.js?v=far-side-maintenance-v1-1';
import { BEAM_MACHINE_ACTUATOR_TAG } from '../installedBeamMachineContent.js?v=installed-beam-machine-v1-1';
import { OPEN_GATE_TRAVELLER_TAG } from '../openGateTravellerContent.js?v=open-gate-traversal-v1-1';

export const COOPERATIVE_CALIBRATION_SCENE_ID = 'cyclops-cooperative-calibration-v1';
export const COOPERATIVE_CALIBRATION_NETWORK_ID = 'cyclops-cooperative-calibration-v1';

export const COOPERATIVE_CALIBRATION_EVENTS = Object.freeze({
    markSeatFirst: 'cooperative-calibration.mark.seat-probe-first',
    markSeatAfterTrolley: 'cooperative-calibration.mark.seat-probe-after-trolley',
    trolleyRegulateFirst: 'cooperative-calibration.trolley.regulate-first',
    trolleyRegulateAfterMark: 'cooperative-calibration.trolley.regulate-after-mark',
    trolleyTravelResume: 'cooperative-calibration.trolley.travel-resume',
    finalOperate: 'cooperative-calibration.final.operate-press',
});

export const COOPERATIVE_CALIBRATION_MOVE_IDS = Object.freeze({
    markTravelFirst: PROBE_HANDOFF_MOVE_IDS.markStart,
    markServiceFirst: PROBE_HANDOFF_MOVE_IDS.markServiceA,
    markAcquireFirst: PROBE_HANDOFF_MOVE_IDS.markAcquire,
    markSeatFirst: 'cooperative-calibration-mark-seat-first',
    trolleyTravelAfterMark: 'cooperative-calibration-trolley-travel-after-mark',
    trolleyRegulateAfterMark: 'cooperative-calibration-trolley-regulate-after-mark',

    trolleyTravelFirst: 'cooperative-calibration-trolley-travel-first',
    trolleyRegulateFirst: 'cooperative-calibration-trolley-regulate-first',
    markTravelAfterTrolley: 'cooperative-calibration-mark-travel-after-trolley',
    markServiceAfterTrolley: 'cooperative-calibration-mark-service-after-trolley',
    markAcquireAfterTrolley: 'cooperative-calibration-mark-acquire-after-trolley',
    markSeatAfterTrolley: 'cooperative-calibration-mark-seat-after-trolley',

    trolleyTravelDuringMark: 'cooperative-calibration-trolley-travel-during-mark',
    trolleyRegulateDuringMark: 'cooperative-calibration-trolley-regulate-during-mark',
    markResumeAfterTrolley: 'cooperative-calibration-mark-resume-after-trolley',

    markTravelDuringTrolley: 'cooperative-calibration-mark-travel-during-trolley',
    markServiceDuringTrolley: 'cooperative-calibration-mark-service-during-trolley',
    markAcquireDuringTrolley: 'cooperative-calibration-mark-acquire-during-trolley',
    markSeatDuringTrolley: 'cooperative-calibration-mark-seat-during-trolley',
    trolleyResumeAfterMark: 'cooperative-calibration-trolley-resume-after-mark',

    finalOperate: 'cooperative-calibration-final-operate',
});

export const COOPERATIVE_CALIBRATION_CLIPS = Object.freeze({
    probeSeat: 'cooperative-calibration-probe-seated',
    markHandSeat: 'cooperative-calibration-mark-seat-ack',
    zoneBRegulatorReady: 'cooperative-calibration-zone-b-regulator-ready',
    centralReady: 'cooperative-calibration-central-ready',
    machineOperate: 'installed-beam-machine-barrier-open',
    markTravel: 'field-service-mark-a-travel-core',
    trolleyTravel: 'field-service-trolley-b-travel',
    markService: 'field-service-zone-a-manual-alignment',
    markAcquire: 'reciprocal-tool-mark-pickup',
});

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });

const PROBE_SEAT_CLIP = Object.freeze({
    id: COOPERATIVE_CALIBRATION_CLIPS.probeSeat,
    label: 'Cooperative Calibration — Same Probe Seated at Zone A',
    duration: 820,
    loop: false,
    tracks: [
        track('offsetX', [k(0, 0), k(300, -5), k(820, -8)]),
        track('offsetY', [k(0, 0), k(300, 4), k(820, 7)]),
        track('scale', [k(0, 1), k(280, 0.94), k(820, 0.9)]),
        track('brightness', [k(0, 1.05), k(350, 1.3), k(820, 1.14)]),
        track('colorInfluence.coolness', [k(0, 0.03), k(420, 0.16), k(820, 0.1)]),
    ],
});

const MARK_HAND_SEAT_CLIP = Object.freeze({
    id: COOPERATIVE_CALIBRATION_CLIPS.markHandSeat,
    label: 'Cooperative Calibration — Mark III Seats Probe',
    duration: 820,
    loop: false,
    tracks: [
        track('offsetX', [k(0, 0), k(280, 7), k(820, 0)]),
        track('offsetY', [k(0, 0), k(280, 5), k(820, 0)]),
        track('rotation', [k(0, 0), k(300, 0.12), k(820, 0)]),
    ],
});

const ZONE_B_READY_CLIP = Object.freeze({
    id: COOPERATIVE_CALIBRATION_CLIPS.zoneBRegulatorReady,
    label: 'Cooperative Calibration — Zone B Regulator Settled',
    duration: 940,
    loop: false,
    tracks: [
        track('scale', [k(0, 1), k(270, 1.14), k(620, 0.98), k(940, 1.04)]),
        track('brightness', [k(0, 1), k(280, 1.28), k(620, 1.12), k(940, 1.08)]),
        track('colorInfluence.coolness', [k(0, 0), k(420, 0.16), k(940, 0.08)]),
    ],
});

const CENTRAL_READY_CLIP = Object.freeze({
    id: COOPERATIVE_CALIBRATION_CLIPS.centralReady,
    label: 'Cooperative Calibration — Both Preparations Reach Central Press',
    duration: 760,
    loop: false,
    tracks: [
        track('scale', [k(0, 1), k(260, 1.2), k(760, 1.08)]),
        track('brightness', [k(0, 1), k(260, 1.36), k(760, 1.16)]),
        track('colorInfluence.coolness', [k(0, 0), k(360, 0.22), k(760, 0.12)]),
    ],
});

const motionTag = (targetTag, motionClip, options = {}) => ({
    system: 'motion', targetTag, motionClip, slot: 'ambient', hold: true, resume: false, ...options,
});
const motionId = (targetId, motionClip, options = {}) => ({
    system: 'motion', targetId, motionClip, slot: 'ambient', hold: true, resume: false, ...options,
});
const commit = (targetTag) => ({
    system: 'spatial', effect: 'commit-motion-translation', targetTag, slot: 'transient',
});
const probeFollow = (effect, carrierId = null, slot = 'transient') => ({
    system: 'spatial', effect, targetTag: CALIBRATED_SAMPLE_PART_TAG,
    ...(effect === 'establish-translation-follow' ? { carrierId, slot } : {}),
});

function bindingByEvent(map, event) {
    const found = map.sceneDefinition.bindings.find((candidate) => candidate.event === event);
    if (!found) throw new Error(`Cooperative calibration requires Scene event: ${event}`);
    return structuredClone(found);
}

function baseTravelBinding(map, event, nextEvent, { resume = false } = {}) {
    const binding = bindingByEvent(map, event);
    return {
        ...binding,
        event: nextEvent,
        responses: binding.responses.map((response) => response.system === 'motion'
            ? { ...response, resume }
            : response),
    };
}

function markSeatResponses({ bothReady = false } = {}) {
    return [
        commit(DRAWPLAYER_PART_TAG),
        probeFollow('release-translation-follow'),
        probeFollow('establish-translation-follow', ALIGNMENT_FIXTURE_LIGHT_ID, 'ambient'),
        motionId(DRAWPLAYER_RIGHT_HAND_ID, MARK_HAND_SEAT_CLIP.id, { slot: 'transient', hold: false }),
        motionTag(CALIBRATED_SAMPLE_PART_TAG, PROBE_SEAT_CLIP.id),
        motionId(ALIGNMENT_FIXTURE_LIGHT_ID, PROBE_SEAT_CLIP.id),
        ...(bothReady ? [
            // Mark's inherited Zone A service sends a short remote ack to the
            // Zone B lens. Reassert the already-completed trolley contribution
            // when this branch's second contribution settles.
            motionId(DOWNSTREAM_TARGET_LENS_ID, ZONE_B_READY_CLIP.id),
            motionId(`${BEAM_MACHINE_ID}--status`, CENTRAL_READY_CLIP.id),
        ] : []),
    ];
}

function trolleyRegulateResponses(map, { bothReady = false } = {}) {
    const base = bindingByEvent(map, 'field-service.trolley.b.service');
    return [
        ...base.responses,
        motionId(DOWNSTREAM_TARGET_LENS_ID, ZONE_B_READY_CLIP.id),
        ...(bothReady ? [motionId(`${BEAM_MACHINE_ID}--status`, CENTRAL_READY_CLIP.id)] : []),
    ];
}

function calibrationBindings(map) {
    const event = COOPERATIVE_CALIBRATION_EVENTS;
    const final = bindingByEvent(map, MACHINE_OPERATE_EVENT);
    return [
        { event: event.markSeatFirst, cooldownMs: 0, responses: markSeatResponses() },
        { event: event.markSeatAfterTrolley, cooldownMs: 0, responses: markSeatResponses({ bothReady: true }) },
        { event: event.trolleyRegulateFirst, cooldownMs: 0, responses: trolleyRegulateResponses(map) },
        { event: event.trolleyRegulateAfterMark, cooldownMs: 0, responses: trolleyRegulateResponses(map, { bothReady: true }) },
        baseTravelBinding(map, 'field-service.trolley.b.travel', event.trolleyTravelResume, { resume: true }),
        { ...final, event: event.finalOperate },
    ];
}

const completeOnly = Object.freeze({ entering: 'invalid', active: 'invalid', exiting: 'invalid', complete: 'clean' });
const completeLink = (from, to) => ({ from, to, compatibility: 'clean', phaseCompatibility: { ...completeOnly } });
const unrestrictedLink = (from, to) => ({ from, to, compatibility: 'clean' });
const interruptLink = (from, to) => ({
    from, to, compatibility: 'workable',
    phaseCompatibility: { entering: 'workable', active: 'workable', exiting: 'workable', complete: 'invalid' },
});

function sourceMove(network, id, replacementId = id, label = null, event = null) {
    const found = network.moves.find((candidate) => candidate.id === id);
    if (!found) throw new Error(`Cooperative calibration requires Move: ${id}`);
    const copy = structuredClone(found);
    copy.id = replacementId;
    if (label) copy.label = label;
    if (event) copy.performance.sceneEvent = event;
    return copy;
}

const boundedMove = (id, label, event, entityId, slot, motionClipId, entry, exit) => ({
    id, label, kind: 'bounded', performance: { sceneEvent: event }, entry, exit,
    phaseSource: { entityId, slot, motionClipId },
    phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
});

function calibrationMoves(base) {
    const id = COOPERATIVE_CALIBRATION_MOVE_IDS;
    const handoff = PROBE_HANDOFF_MOVE_IDS;
    const event = COOPERATIVE_CALIBRATION_EVENTS;
    const markTravel = (moveId, label, { resume = false } = {}) => sourceMove(base, handoff.markStart,
        moveId, label, resume ? 'field-service.mark.a.travel.resume' : 'field-service.mark.a.travel');
    const markService = (moveId, label) => sourceMove(base, handoff.markServiceA, moveId, label);
    const markAcquire = (moveId, label) => sourceMove(base, handoff.markAcquire, moveId, label);
    const trolleyTravel = (moveId, label, { resume = false } = {}) => boundedMove(moveId, label,
        resume ? event.trolleyTravelResume : 'field-service.trolley.b.travel',
        DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient', COOPERATIVE_CALIBRATION_CLIPS.trolleyTravel,
        resume ? 'same trolley journey paused at committed World truth' : 'trolley remains at its authored workshop station',
        'trolley reaches the spatially separate Zone B regulator');
    const markSeat = (moveId, label, bothReady = false) => boundedMove(moveId, label,
        bothReady ? event.markSeatAfterTrolley : event.markSeatFirst,
        RECIPROCAL_TOOL_CORE_ID, 'ambient', PROBE_SEAT_CLIP.id,
        'Mark III carries the exact probe; fixture relationship is not yet established',
        bothReady ? 'probe physically seated; both preparations visibly ready' : 'probe physically seated; only Mark preparation is complete');
    const trolleyRegulate = (moveId, label, bothReady = false) => boundedMove(moveId, label,
        bothReady ? event.trolleyRegulateAfterMark : event.trolleyRegulateFirst,
        DOWNSTREAM_TARGET_LENS_ID, 'ambient', ZONE_B_READY_CLIP.id,
        'trolley has arrived; remote regulation still requires explicit intent',
        bothReady ? 'remote regulator settled; both preparations visibly ready' : 'remote regulator settled; only trolley preparation is complete');

    return [
        sourceMove(base, 'idle'),
        sourceMove(base, id.markTravelFirst),
        sourceMove(base, id.markServiceFirst),
        sourceMove(base, id.markAcquireFirst),
        markSeat(id.markSeatFirst, 'Mark III — Seat Same Probe in Zone A Fixture'),
        trolleyTravel(id.trolleyTravelAfterMark, 'Trolley — Travel to Remote Regulator After Probe Seating'),
        trolleyRegulate(id.trolleyRegulateAfterMark, 'Trolley — Complete Remote Regulation; Both Ready', true),

        trolleyTravel(id.trolleyTravelFirst, 'Trolley — Travel to Remote Regulator First'),
        trolleyRegulate(id.trolleyRegulateFirst, 'Trolley — Complete Remote Regulation First'),
        markTravel(id.markTravelAfterTrolley, 'Mark III — Travel to Zone A After Remote Regulation'),
        markService(id.markServiceAfterTrolley, 'Mark III — Prepare Zone A Fixture After Remote Regulation'),
        markAcquire(id.markAcquireAfterTrolley, 'Mark III — Acquire Same Probe After Remote Regulation'),
        markSeat(id.markSeatAfterTrolley, 'Mark III — Seat Probe; Both Ready', true),

        trolleyTravel(id.trolleyTravelDuringMark, 'Interrupt Mark III — Trolley Travels to Remote Regulator'),
        trolleyRegulate(id.trolleyRegulateDuringMark, 'Trolley — Complete Regulation While Mark Waits'),
        markTravel(id.markResumeAfterTrolley, 'Return to Mark III — Resume Zone A Travel', { resume: true }),

        markTravel(id.markTravelDuringTrolley, 'Interrupt Trolley — Mark III Travels to Zone A'),
        markService(id.markServiceDuringTrolley, 'Mark III — Prepare Zone A While Trolley Waits'),
        markAcquire(id.markAcquireDuringTrolley, 'Mark III — Acquire Same Probe While Trolley Waits'),
        markSeat(id.markSeatDuringTrolley, 'Mark III — Seat Probe While Trolley Waits'),
        trolleyTravel(id.trolleyResumeAfterMark, 'Return to Trolley — Resume Remote Journey', { resume: true }),

        boundedMove(id.finalOperate, 'Operate Shared Calibration Press', event.finalOperate,
            `${BEAM_MACHINE_BARRIER_ID}--shutter-top`, 'ambient', COOPERATIVE_CALIBRATION_CLIPS.machineOperate,
            'both visible workshop preparations are complete; operation still requires human intent',
            'ordinary press runs and opens substantial useful access'),
    ];
}

function calibrationLinks() {
    const id = COOPERATIVE_CALIBRATION_MOVE_IDS;
    return [
        unrestrictedLink('idle', id.markTravelFirst),
        unrestrictedLink('idle', id.trolleyTravelFirst),

        completeLink(id.markTravelFirst, id.markServiceFirst),
        completeLink(id.markServiceFirst, id.markAcquireFirst),
        completeLink(id.markAcquireFirst, id.markSeatFirst),
        completeLink(id.markSeatFirst, id.trolleyTravelAfterMark),
        completeLink(id.trolleyTravelAfterMark, id.trolleyRegulateAfterMark),
        completeLink(id.trolleyRegulateAfterMark, id.finalOperate),

        completeLink(id.trolleyTravelFirst, id.trolleyRegulateFirst),
        completeLink(id.trolleyRegulateFirst, id.markTravelAfterTrolley),
        completeLink(id.markTravelAfterTrolley, id.markServiceAfterTrolley),
        completeLink(id.markServiceAfterTrolley, id.markAcquireAfterTrolley),
        completeLink(id.markAcquireAfterTrolley, id.markSeatAfterTrolley),
        completeLink(id.markSeatAfterTrolley, id.finalOperate),

        interruptLink(id.markTravelFirst, id.trolleyTravelDuringMark),
        completeLink(id.trolleyTravelDuringMark, id.trolleyRegulateDuringMark),
        completeLink(id.trolleyRegulateDuringMark, id.markResumeAfterTrolley),
        completeLink(id.markResumeAfterTrolley, id.markServiceAfterTrolley),

        interruptLink(id.trolleyTravelFirst, id.markTravelDuringTrolley),
        completeLink(id.markTravelDuringTrolley, id.markServiceDuringTrolley),
        completeLink(id.markServiceDuringTrolley, id.markAcquireDuringTrolley),
        completeLink(id.markAcquireDuringTrolley, id.markSeatDuringTrolley),
        completeLink(id.markSeatDuringTrolley, id.trolleyResumeAfterMark),
        completeLink(id.trolleyResumeAfterMark, id.trolleyRegulateAfterMark),
    ];
}

function calibrationRoutes() {
    const id = COOPERATIVE_CALIBRATION_MOVE_IDS;
    const route = (routeId, label, moveIds) => ({ id: routeId, label, moveIds });
    return [
        route('cooperative-calibration-mark-first', 'Mark seats probe → trolley regulates → shared operation',
            [id.markTravelFirst, id.markServiceFirst, id.markAcquireFirst, id.markSeatFirst,
                id.trolleyTravelAfterMark, id.trolleyRegulateAfterMark, id.finalOperate]),
        route('cooperative-calibration-trolley-first', 'Trolley regulates → Mark seats probe → shared operation',
            [id.trolleyTravelFirst, id.trolleyRegulateFirst, id.markTravelAfterTrolley,
                id.markServiceAfterTrolley, id.markAcquireAfterTrolley, id.markSeatAfterTrolley, id.finalOperate]),
        route('cooperative-calibration-mark-interrupted', 'Interrupt Mark → trolley completes → Mark resumes → shared operation',
            [id.markTravelFirst, id.trolleyTravelDuringMark, id.trolleyRegulateDuringMark,
                id.markResumeAfterTrolley, id.markServiceAfterTrolley, id.markAcquireAfterTrolley,
                id.markSeatAfterTrolley, id.finalOperate]),
        route('cooperative-calibration-trolley-interrupted', 'Interrupt trolley → Mark completes → trolley resumes → shared operation',
            [id.trolleyTravelFirst, id.markTravelDuringTrolley, id.markServiceDuringTrolley,
                id.markAcquireDuringTrolley, id.markSeatDuringTrolley,
                id.trolleyResumeAfterMark, id.trolleyRegulateAfterMark, id.finalOperate]),
    ];
}

const role = (id, label, targetTags, focusTags, moveIds) => ({ id, label, targetTags, focusTags, moveIds });

function calibrationRoles() {
    const id = COOPERATIVE_CALIBRATION_MOVE_IDS;
    return [
        role('cooperative-mark-travel', 'Control Mark III', [DRAWPLAYER_PART_TAG], [DRAWPLAYER_PART_TAG],
            [id.markTravelFirst, id.markTravelAfterTrolley, id.markResumeAfterTrolley, id.markTravelDuringTrolley]),
        role('cooperative-zone-a-prepare', 'Prepare Zone A Fixture', [ALIGNMENT_FIXTURE_PART_TAG], [ALIGNMENT_FIXTURE_PART_TAG],
            [id.markServiceFirst, id.markServiceAfterTrolley, id.markServiceDuringTrolley]),
        role('cooperative-probe-acquire', 'Acquire Existing Service Probe', [CALIBRATED_SAMPLE_PART_TAG], [CALIBRATED_SAMPLE_PART_TAG],
            [id.markAcquireFirst, id.markAcquireAfterTrolley, id.markAcquireDuringTrolley]),
        role('cooperative-probe-seat', 'Seat Probe in Fixture', [CALIBRATED_SAMPLE_PART_TAG],
            [CALIBRATED_SAMPLE_PART_TAG],
            [id.markSeatFirst, id.markSeatAfterTrolley, id.markSeatDuringTrolley]),
        role('cooperative-trolley-travel', 'Control Trolley', [OPEN_GATE_TRAVELLER_TAG], [OPEN_GATE_TRAVELLER_TAG],
            [id.trolleyTravelFirst, id.trolleyTravelAfterMark, id.trolleyTravelDuringMark, id.trolleyResumeAfterMark]),
        role('cooperative-zone-b-regulate', 'Operate Remote Regulator', [FAR_SIDE_SERVICE_TARGET_TAG], [FAR_SIDE_SERVICE_TARGET_TAG],
            [id.trolleyRegulateFirst, id.trolleyRegulateAfterMark, id.trolleyRegulateDuringMark]),
        role('cooperative-final-operate', 'Operate Shared Calibration Press', [BEAM_MACHINE_ACTUATOR_TAG], [BEAM_MACHINE_ACTUATOR_TAG],
            [id.finalOperate]),
    ];
}

/** Build one direct cooperative creation over the preserved 64-entry place. */
export function createCooperativeCalibrationMapData(markIIMapData) {
    const map = createMarkTrolleyProbeHandoffMapData(markIIMapData);
    const baseNetwork = map.moveNetworkDefinition;

    map.motionClips.push(
        structuredClone(PROBE_SEAT_CLIP),
        structuredClone(MARK_HAND_SEAT_CLIP),
        structuredClone(ZONE_B_READY_CLIP),
        structuredClone(CENTRAL_READY_CLIP),
    );

    map.sceneId = COOPERATIVE_CALIBRATION_SCENE_ID;
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: COOPERATIVE_CALIBRATION_SCENE_ID,
        label: 'Cyclops Cooperative Calibration v1 — Shared World Consequence',
        map: COOPERATIVE_CALIBRATION_SCENE_ID,
        bindings: [...map.sceneDefinition.bindings, ...calibrationBindings(map)],
    };

    map.moveNetworkDefinition = {
        id: COOPERATIVE_CALIBRATION_NETWORK_ID,
        label: 'Cyclops Cooperative Calibration v1 — Four Explicit Readiness Situations',
        subject: structuredClone(baseNetwork.subject),
        initialMoveId: 'idle',
        moves: calibrationMoves(baseNetwork),
        links: calibrationLinks(),
        routes: calibrationRoutes(),
        directControl: { roles: calibrationRoles() },
    };
    return map;
}

export const COOPERATIVE_CALIBRATION_PRESSURE = Object.freeze({
    finiteCooperativeReadiness: 'SUFFICIENT — 22 MOVES, 24 LINKS, 4 ROUTES, 7 ROLES AND 6 NEW SCENE EVENTS REMAIN EXPLICIT',
    worldConditionedAvailability: 'NOT EARNED — CURRENT COMPLETED MOVE IDENTITY EXPRESSES FOUR BOUNDED READINESS SITUATIONS',
    generalizedPredicatesConditions: 'NOT EARNED',
    cooperativeTaskState: 'NOT EARNED — TWO ORDINARY CONSEQUENCES AND FINITE LINKS REMAIN LEGIBLE',
    objectiveSystem: 'NOT EARNED',
    capabilitySemantics: 'NOT EARNED',
    inventoryOwnership: 'NOT EARNED — SAME PROBE REMAINS VISIBLE WORLD IDENTITY WITH ONE SPATIAL RELATION',
    participantSynchronization: 'NOT EARNED — CONTRIBUTIONS ARE ASYNCHRONOUS AND EITHER ORDER IS VALID',
    navigation: 'NOT EARNED',
    authoring: 'RECURRING DENSE SOURCE AUTHORING PRESSURE — NON-BLOCKING; RUNTIME LANGUAGE REMAINS SUFFICIENT',
});
