// Cyclops Direct-Control Workshop Playthrough v1.
//
// The exact production-readable workshop is retained. This creation authors
// which ordinary world targets may request which existing Move Network Moves,
// and promotes five already-existing Scene commit events into explicit Moves
// so a human can complete the alignment without an editor/debug trigger.
// No route is advanced automatically and no world consequence lives here.

import { createWorkshopReadabilityCompositionMapData } from './workshopReadabilityCompositionVignette.js?v=direct-control-workshop-v1-1';
import { DRAWPLAYER_CORE_ID, DRAWPLAYER_PART_TAG } from './drawplayerMarkIIIWorldVignette.js?v=9';
import {
    DRAWPLAYER_LEFT_HAND_ID,
    ALIGNMENT_APPROACH_ARRIVE_EVENT,
    ALIGNMENT_CARRY_ARRIVE_EVENT,
    ALIGNMENT_COARSE_ARRIVE_EVENT,
    ALIGNMENT_RELEASE_LEFT_ARRIVE_EVENT,
    ALIGNMENT_ADJUST_ARRIVE_EVENT,
    ALIGNMENT_APPROACH_MOVE_ID,
    ALIGNMENT_APPROACH_INTERRUPT_MOVE_ID,
    ALIGNMENT_APPROACH_RESUME_MOVE_ID,
    ALIGNMENT_ACQUIRE_RIGHT_MOVE_ID,
    ALIGNMENT_ACQUIRE_INTERRUPT_MOVE_ID,
    ALIGNMENT_ACQUIRE_RESUME_MOVE_ID,
    ALIGNMENT_BRACE_LEFT_MOVE_ID,
    ALIGNMENT_BRACE_INTERRUPT_MOVE_ID,
    ALIGNMENT_BRACE_RESUME_MOVE_ID,
    ALIGNMENT_CARRY_MOVE_ID,
    ALIGNMENT_CARRY_INTERRUPT_MOVE_ID,
    ALIGNMENT_CARRY_RESUME_MOVE_ID,
    ALIGNMENT_COARSE_MOVE_ID,
    ALIGNMENT_COARSE_INTERRUPT_MOVE_ID,
    ALIGNMENT_COARSE_RESUME_MOVE_ID,
    ALIGNMENT_RELEASE_LEFT_MOVE_ID,
    ALIGNMENT_ADJUST_MOVE_ID,
    ALIGNMENT_SEAT_MOVE_ID,
    ALIGNMENT_RELEASE_RIGHT_MOVE_ID,
} from './drawplayerTwoHandAlignmentVignette.js?v=direct-control-workshop-v1-1';
import {
    MACHINE_OPERATE_MOVE_ID,
    MACHINE_OPERATION_INTERRUPT_MOVE_ID,
    MACHINE_OPERATION_RESUME_MOVE_ID,
    MACHINE_OPERATION_ARRIVE_MOVE_ID,
    ALIGNMENT_REMOVE_MOVE_ID,
    ALIGNMENT_REMOVE_ARRIVE_MOVE_ID,
    ALIGNMENT_RESEAT_MOVE_ID,
    ALIGNMENT_RESEAT_ARRIVE_MOVE_ID,
} from './installedBeamMachineConsequenceVignette.js?v=direct-control-workshop-v1-1';
import {
    DOWNSTREAM_CROSS_MOVE_ID,
    DOWNSTREAM_CROSS_INTERRUPT_MOVE_ID,
    DOWNSTREAM_CROSS_RESUME_MOVE_ID,
    DOWNSTREAM_CROSS_ARRIVE_MOVE_ID,
    DOWNSTREAM_APPROACH_MOVE_ID,
    DOWNSTREAM_APPROACH_ARRIVE_MOVE_ID,
    DOWNSTREAM_WORK_MOVE_ID,
    DOWNSTREAM_WORK_COMPLETE_MOVE_ID,
} from './installedBeamDownstreamTaskVignette.js?v=direct-control-workshop-v1-1';
import { BEAM_MACHINE_ACTUATOR_TAG } from '../installedBeamMachineContent.js?v=installed-beam-machine-v1-1';
import { OPEN_GATE_TRAVELLER_TAG } from '../openGateTravellerContent.js?v=open-gate-traversal-v1-1';
import { FAR_SIDE_SERVICE_TARGET_TAG } from '../farSideServiceContent.js?v=far-side-maintenance-v1-1';
import { ALIGNMENT_BEAM_PART_TAG, ALIGNMENT_FIXTURE_PART_TAG } from '../drawplayerAlignmentContent.js?v=two-hand-alignment-v1-1';

export const DIRECT_CONTROL_WORKSHOP_NETWORK_ID = 'cyclops-direct-control-workshop-v1';
export const ALIGNMENT_APPROACH_ARRIVE_MOVE_ID = 'alignment-approach-arrive';
export const ALIGNMENT_CARRY_ARRIVE_MOVE_ID = 'alignment-carry-arrive';
export const ALIGNMENT_COARSE_ARRIVE_MOVE_ID = 'alignment-coarse-arrive';
export const ALIGNMENT_RELEASE_LEFT_ARRIVE_MOVE_ID = 'alignment-release-left-arrive';
export const ALIGNMENT_ADJUST_ARRIVE_MOVE_ID = 'alignment-adjust-arrive';

const completeOnly = Object.freeze({ entering: 'invalid', active: 'invalid', exiting: 'invalid', complete: 'clean' });
const completeLink = (from, to) => ({
    from, to, compatibility: 'clean', phaseCompatibility: { ...completeOnly },
});
const k = (t, value) => ({ t, value, ease: 'easeInOut' });
// Use the same bounded transient slot as the completed source performance.
// The explicit confirmation therefore replaces its stale held final sample
// after Spatial Commit has consumed it, exactly like every established Move
// handoff in this workshop.
const CONFIRM_SLOT = 'transient';
const confirmClip = (id, label) => ({
    id,
    label,
    duration: 140,
    loop: false,
    tracks: [{ property: 'brightness', keyframes: [k(0, 1), k(70, 1.09), k(140, 1)] }],
});
const CONFIRMATIONS = Object.freeze([
    {
        moveId: ALIGNMENT_APPROACH_ARRIVE_MOVE_ID,
        label: 'Confirm Beam Approach',
        sceneEvent: ALIGNMENT_APPROACH_ARRIVE_EVENT,
        entityId: DRAWPLAYER_CORE_ID,
        clip: confirmClip('direct-control-confirm-beam-approach', 'Direct Control — Beam Approach Confirmed'),
        exit: 'DrawPlayer truthfully at the beam',
    },
    {
        moveId: ALIGNMENT_CARRY_ARRIVE_MOVE_ID,
        label: 'Confirm Fixture Approach',
        sceneEvent: ALIGNMENT_CARRY_ARRIVE_EVENT,
        entityId: DRAWPLAYER_CORE_ID,
        clip: confirmClip('direct-control-confirm-fixture-approach', 'Direct Control — Fixture Approach Confirmed'),
        exit: 'DrawPlayer and beam committed at fixture',
    },
    {
        moveId: ALIGNMENT_COARSE_ARRIVE_MOVE_ID,
        label: 'Confirm Coarse Alignment',
        sceneEvent: ALIGNMENT_COARSE_ARRIVE_EVENT,
        entityId: DRAWPLAYER_CORE_ID,
        clip: confirmClip('direct-control-confirm-coarse-alignment', 'Direct Control — Coarse Alignment Confirmed'),
        exit: 'coarse alignment committed',
    },
    {
        moveId: ALIGNMENT_RELEASE_LEFT_ARRIVE_MOVE_ID,
        label: 'Confirm Left-Hand Release',
        sceneEvent: ALIGNMENT_RELEASE_LEFT_ARRIVE_EVENT,
        entityId: DRAWPLAYER_LEFT_HAND_ID,
        clip: confirmClip('direct-control-confirm-left-release', 'Direct Control — Left-Hand Release Confirmed'),
        exit: 'left hand committed independently',
    },
    {
        moveId: ALIGNMENT_ADJUST_ARRIVE_MOVE_ID,
        label: 'Confirm Seat Position',
        sceneEvent: ALIGNMENT_ADJUST_ARRIVE_EVENT,
        entityId: DRAWPLAYER_CORE_ID,
        clip: confirmClip('direct-control-confirm-seat-position', 'Direct Control — Seat Position Confirmed'),
        exit: 'final alignment position committed',
    },
]);

const alignmentMoves = Object.freeze([
    ALIGNMENT_APPROACH_MOVE_ID, ALIGNMENT_APPROACH_INTERRUPT_MOVE_ID, ALIGNMENT_APPROACH_RESUME_MOVE_ID,
    ALIGNMENT_APPROACH_ARRIVE_MOVE_ID,
    ALIGNMENT_ACQUIRE_RIGHT_MOVE_ID, ALIGNMENT_ACQUIRE_INTERRUPT_MOVE_ID, ALIGNMENT_ACQUIRE_RESUME_MOVE_ID,
    ALIGNMENT_BRACE_LEFT_MOVE_ID, ALIGNMENT_BRACE_INTERRUPT_MOVE_ID, ALIGNMENT_BRACE_RESUME_MOVE_ID,
    ALIGNMENT_CARRY_MOVE_ID, ALIGNMENT_CARRY_INTERRUPT_MOVE_ID, ALIGNMENT_CARRY_RESUME_MOVE_ID,
    ALIGNMENT_CARRY_ARRIVE_MOVE_ID,
    ALIGNMENT_COARSE_MOVE_ID, ALIGNMENT_COARSE_INTERRUPT_MOVE_ID, ALIGNMENT_COARSE_RESUME_MOVE_ID,
    ALIGNMENT_COARSE_ARRIVE_MOVE_ID,
    ALIGNMENT_RELEASE_LEFT_MOVE_ID, ALIGNMENT_RELEASE_LEFT_ARRIVE_MOVE_ID,
    ALIGNMENT_ADJUST_MOVE_ID, ALIGNMENT_ADJUST_ARRIVE_MOVE_ID,
    ALIGNMENT_SEAT_MOVE_ID, ALIGNMENT_RELEASE_RIGHT_MOVE_ID,
]);

function explicitCommitMove(spec) {
    return {
        id: spec.moveId,
        label: spec.label,
        kind: 'bounded',
        performance: { sceneEvent: spec.sceneEvent },
        entry: 'source Motion complete; positional truth awaits explicit commit',
        exit: spec.exit,
        phaseSource: { entityId: spec.entityId, slot: CONFIRM_SLOT, motionClipId: spec.clip.id },
        phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
    };
}

function addConfirmationMotion(bindings, spec) {
    return bindings.map((binding) => binding.event === spec.sceneEvent
        ? {
            ...binding,
            responses: [...binding.responses, {
                system: 'motion', targetId: spec.entityId, motionClip: spec.clip.id,
                slot: CONFIRM_SLOT, hold: false, resume: false,
            }],
        }
        : binding);
}

function replaceLink(links, from, oldTo, via, to) {
    return [
        ...links.filter((link) => !(link.from === from && link.to === oldTo)),
        completeLink(from, via),
        completeLink(via, to),
    ];
}

function insertAfter(route, after, moveId) {
    const next = [];
    for (const id of route.moveIds) {
        next.push(id);
        if (id === after && !next.includes(moveId)) next.push(moveId);
    }
    return { ...route, moveIds: next };
}

export function createDirectControlWorkshopMapData(markIIMapData) {
    const map = createWorkshopReadabilityCompositionMapData(markIIMapData);
    const network = map.moveNetworkDefinition;
    const confirmations = CONFIRMATIONS.map(explicitCommitMove);
    map.motionClips.push(...CONFIRMATIONS.map((spec) => structuredClone(spec.clip)));
    let bindings = map.sceneDefinition.bindings;
    for (const spec of CONFIRMATIONS) bindings = addConfirmationMotion(bindings, spec);
    map.sceneDefinition = { ...map.sceneDefinition, bindings };

    let links = network.links.slice();
    links = replaceLink(links, ALIGNMENT_APPROACH_MOVE_ID, ALIGNMENT_ACQUIRE_RIGHT_MOVE_ID,
        ALIGNMENT_APPROACH_ARRIVE_MOVE_ID, ALIGNMENT_ACQUIRE_RIGHT_MOVE_ID);
    links = replaceLink(links, ALIGNMENT_APPROACH_RESUME_MOVE_ID, ALIGNMENT_ACQUIRE_RIGHT_MOVE_ID,
        ALIGNMENT_APPROACH_ARRIVE_MOVE_ID, ALIGNMENT_ACQUIRE_RIGHT_MOVE_ID);
    links = replaceLink(links, ALIGNMENT_CARRY_MOVE_ID, ALIGNMENT_COARSE_MOVE_ID,
        ALIGNMENT_CARRY_ARRIVE_MOVE_ID, ALIGNMENT_COARSE_MOVE_ID);
    links = replaceLink(links, ALIGNMENT_CARRY_RESUME_MOVE_ID, ALIGNMENT_COARSE_MOVE_ID,
        ALIGNMENT_CARRY_ARRIVE_MOVE_ID, ALIGNMENT_COARSE_MOVE_ID);
    links = replaceLink(links, ALIGNMENT_COARSE_MOVE_ID, ALIGNMENT_RELEASE_LEFT_MOVE_ID,
        ALIGNMENT_COARSE_ARRIVE_MOVE_ID, ALIGNMENT_RELEASE_LEFT_MOVE_ID);
    links = replaceLink(links, ALIGNMENT_COARSE_RESUME_MOVE_ID, ALIGNMENT_RELEASE_LEFT_MOVE_ID,
        ALIGNMENT_COARSE_ARRIVE_MOVE_ID, ALIGNMENT_RELEASE_LEFT_MOVE_ID);
    links = replaceLink(links, ALIGNMENT_RELEASE_LEFT_MOVE_ID, ALIGNMENT_ADJUST_MOVE_ID,
        ALIGNMENT_RELEASE_LEFT_ARRIVE_MOVE_ID, ALIGNMENT_ADJUST_MOVE_ID);
    links = replaceLink(links, ALIGNMENT_ADJUST_MOVE_ID, ALIGNMENT_SEAT_MOVE_ID,
        ALIGNMENT_ADJUST_ARRIVE_MOVE_ID, ALIGNMENT_SEAT_MOVE_ID);

    let routes = network.routes ?? [];
    for (const [after, inserted] of [
        [ALIGNMENT_APPROACH_MOVE_ID, ALIGNMENT_APPROACH_ARRIVE_MOVE_ID],
        [ALIGNMENT_CARRY_MOVE_ID, ALIGNMENT_CARRY_ARRIVE_MOVE_ID],
        [ALIGNMENT_COARSE_MOVE_ID, ALIGNMENT_COARSE_ARRIVE_MOVE_ID],
        [ALIGNMENT_RELEASE_LEFT_MOVE_ID, ALIGNMENT_RELEASE_LEFT_ARRIVE_MOVE_ID],
        [ALIGNMENT_ADJUST_MOVE_ID, ALIGNMENT_ADJUST_ARRIVE_MOVE_ID],
    ]) routes = routes.map((route) => insertAfter(route, after, inserted));

    map.moveNetworkDefinition = {
        ...network,
        id: DIRECT_CONTROL_WORKSHOP_NETWORK_ID,
        label: 'Cyclops Direct-Control Workshop Playthrough v1',
        moves: [...confirmations, ...network.moves],
        links,
        routes,
        directControl: {
            roles: [
                {
                    id: 'drawplayer', label: 'Direct DrawPlayer',
                    targetTags: [DRAWPLAYER_PART_TAG], focusTags: [DRAWPLAYER_PART_TAG],
                    moveIds: alignmentMoves,
                },
                {
                    id: 'alignment-beam', label: 'Direct Alignment Beam',
                    targetTags: [ALIGNMENT_BEAM_PART_TAG], focusTags: [ALIGNMENT_BEAM_PART_TAG],
                    moveIds: [
                        ...alignmentMoves,
                        ALIGNMENT_REMOVE_MOVE_ID, ALIGNMENT_REMOVE_ARRIVE_MOVE_ID,
                        ALIGNMENT_RESEAT_MOVE_ID, ALIGNMENT_RESEAT_ARRIVE_MOVE_ID,
                    ],
                },
                {
                    id: 'fixture', label: 'Direct Alignment Fixture',
                    targetTags: [ALIGNMENT_FIXTURE_PART_TAG], focusTags: [ALIGNMENT_FIXTURE_PART_TAG],
                    moveIds: [
                        ALIGNMENT_COARSE_MOVE_ID, ALIGNMENT_COARSE_ARRIVE_MOVE_ID,
                        ALIGNMENT_RELEASE_LEFT_MOVE_ID, ALIGNMENT_RELEASE_LEFT_ARRIVE_MOVE_ID,
                        ALIGNMENT_ADJUST_MOVE_ID, ALIGNMENT_ADJUST_ARRIVE_MOVE_ID, ALIGNMENT_SEAT_MOVE_ID,
                    ],
                },
                {
                    id: 'machine', label: 'Direct Workshop Machine',
                    targetTags: [BEAM_MACHINE_ACTUATOR_TAG], focusTags: [BEAM_MACHINE_ACTUATOR_TAG],
                    moveIds: [
                        MACHINE_OPERATE_MOVE_ID, MACHINE_OPERATION_INTERRUPT_MOVE_ID,
                        MACHINE_OPERATION_RESUME_MOVE_ID, MACHINE_OPERATION_ARRIVE_MOVE_ID,
                    ],
                },
                {
                    id: 'trolley', label: 'Direct Inspection Trolley',
                    targetTags: [OPEN_GATE_TRAVELLER_TAG], focusTags: [OPEN_GATE_TRAVELLER_TAG],
                    moveIds: [
                        DOWNSTREAM_CROSS_MOVE_ID, DOWNSTREAM_CROSS_INTERRUPT_MOVE_ID,
                        DOWNSTREAM_CROSS_RESUME_MOVE_ID, DOWNSTREAM_CROSS_ARRIVE_MOVE_ID,
                        DOWNSTREAM_APPROACH_MOVE_ID, DOWNSTREAM_APPROACH_ARRIVE_MOVE_ID,
                    ],
                },
                {
                    id: 'relay', label: 'Direct Far-Side Relay',
                    targetTags: [FAR_SIDE_SERVICE_TARGET_TAG], focusTags: [FAR_SIDE_SERVICE_TARGET_TAG],
                    moveIds: [DOWNSTREAM_WORK_MOVE_ID, DOWNSTREAM_WORK_COMPLETE_MOVE_ID],
                },
            ],
        },
    };
    return map;
}

export const DIRECT_CONTROL_WORKSHOP_PRESSURE = Object.freeze({
    inputMapping: 'CONTENT/AUTHORING — EARNED AND PROMOTED AS MOVE ROLE METADATA',
    interactionExposure: 'GENERIC RUNTIME — EARNED THIN ADAPTER ONLY',
    explicitCommitMoves: 'CONTENT/AUTHORING — EARNED FROM REAL PLAYTHROUGH',
    routeAutomation: 'NOT EARNED',
    characterController: 'NOT EARNED',
    gameplayFramework: 'NOT EARNED',
});
