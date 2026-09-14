// Cyclops Cooperative Return / Access Reversal v1.
//
// The exact Cooperative Consequence Use world is retained. After the ordinary
// trolley crosses, Mark III removes the SAME seated probe. Spatial Commit
// transfers that existing World identity back to the existing right hand while
// the already-authored machine reset and barrier-close performances remove the
// route. The trolley remains at committed far-side World truth and may still
// perform the existing local relay work. Mark then returns the same probe,
// explicitly operates the same shared press, and the trolley returns through
// the physically reopened route. Finite Move links own only this authored
// availability sequence; no access, zone, trapped-player, predicate, task,
// navigation, capability or persistent PLAY-state runtime is introduced.

import {
    createCooperativeConsequenceUseMapData,
    COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS,
} from './cooperativeConsequenceUseVignette.js?v=cooperative-access-reversal-v1-1';
import {
    COOPERATIVE_CALIBRATION_EVENTS,
    COOPERATIVE_CALIBRATION_CLIPS,
} from './cooperativeCalibrationVignette.js?v=cooperative-access-reversal-v1-1';
import {
    RECIPROCAL_TOOL_CORE_ID,
} from './reciprocalToolServiceVignette.js?v=mark-trolley-probe-handoff-v1-1';
import {
    DRAWPLAYER_PART_TAG,
    DRAWPLAYER_RIGHT_HAND_ID,
} from './drawplayerMarkIIIWorldVignette.js?v=9';
import {
    ALIGNMENT_FIXTURE_LIGHT_ID,
} from './drawplayerTwoHandAlignmentVignette.js?v=direct-control-workshop-v1-1';
import {
    DOWNSTREAM_PARTICIPANT_CORE_ID,
    DOWNSTREAM_PARTICIPANT_LENS_ID,
} from './installedBeamDownstreamTaskVignette.js?v=cooperative-access-reversal-v1-1';
import { FIELD_SERVICE_POSITIONS } from './twoZoneFieldServiceVignette.js?v=cooperative-access-reversal-v1-1';
import { WORKSHOP_READABILITY_POSITIONS } from './workshopReadabilityCompositionVignette.js?v=cooperative-access-reversal-v1-1';
import {
    BEAM_MACHINE_BARRIER_ID,
    BEAM_MACHINE_ID,
} from './installedBeamMachineConsequenceVignette.js?v=installed-beam-downstream-task-v1-1';
import { CALIBRATED_SAMPLE_PART_TAG } from '../calibratedSampleContent.js?v=calibrated-sample-return-v1-1';
import { BEAM_MACHINE_ACTUATOR_TAG, BEAM_MACHINE_BARRIER_TAG } from '../installedBeamMachineContent.js?v=installed-beam-machine-v1-1';
import { OPEN_GATE_TRAVELLER_TAG } from '../openGateTravellerContent.js?v=open-gate-traversal-v1-1';

export const COOPERATIVE_ACCESS_REVERSAL_SCENE_ID = 'cyclops-cooperative-access-reversal-v1';
export const COOPERATIVE_ACCESS_REVERSAL_NETWORK_ID = 'cyclops-cooperative-access-reversal-v1';

export const COOPERATIVE_ACCESS_REVERSAL_EVENTS = Object.freeze({
    withdraw: 'cooperative-access-reversal.mark.withdraw-probe',
    withdrawArrive: 'cooperative-access-reversal.mark.withdraw-arrive',
    restore: 'cooperative-access-reversal.mark.restore-probe',
    restoreInterrupt: 'cooperative-access-reversal.mark.restore-interrupt',
    restoreResume: 'cooperative-access-reversal.mark.restore-resume',
    restoreArrive: 'cooperative-access-reversal.mark.restore-arrive',
    return: 'cooperative-access-reversal.trolley.return',
    returnInterrupt: 'cooperative-access-reversal.trolley.return-interrupt',
    returnResume: 'cooperative-access-reversal.trolley.return-resume',
    returnArrive: 'cooperative-access-reversal.trolley.return-arrive',
});

export const COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS = Object.freeze({
    withdraw: 'cooperative-access-reversal-withdraw-probe',
    withdrawArrive: 'cooperative-access-reversal-withdraw-arrive',
    restore: 'cooperative-access-reversal-restore-probe',
    restoreInterrupt: 'cooperative-access-reversal-restore-interrupt',
    restoreResume: 'cooperative-access-reversal-restore-resume',
    restoreArrive: 'cooperative-access-reversal-restore-arrive',
    reopen: 'cooperative-access-reversal-reopen',
    return: 'cooperative-access-reversal-return',
    returnInterrupt: 'cooperative-access-reversal-return-interrupt',
    returnResume: 'cooperative-access-reversal-return-resume',
    returnArrive: 'cooperative-access-reversal-return-arrive',
});

export const COOPERATIVE_ACCESS_REVERSAL_CLIPS = Object.freeze({
    probeWithdraw: 'installed-beam-remove-right-arm',
    probeRestore: 'installed-beam-reseat-right-arm',
    machineReset: 'installed-beam-machine-ram-reset',
    barrierClose: 'installed-beam-machine-barrier-close',
    interrupted: 'installed-beam-operation-interrupted',
    withdrawArrived: 'installed-beam-remove-arrived',
    restoreArrived: 'installed-beam-reseat-arrived',
    trolleyInterrupt: 'installed-beam-trolley-cross-interrupted',
    trolleyReturn: 'cooperative-access-reversal-trolley-return',
});

export const COOPERATIVE_ACCESS_RETURN_TRAVEL = Object.freeze({
    // The same trolley first travels from its inherited starting station to
    // the Zone B regulator, then crosses and approaches the relay. Return is
    // therefore the inverse of the complete committed journey, not merely
    // the inverse of the final crossing segment.
    x: -((FIELD_SERVICE_POSITIONS.trolleyB.x - FIELD_SERVICE_POSITIONS.trolleyStart.x)
        + (WORKSHOP_READABILITY_POSITIONS.trolleyFar.x - WORKSHOP_READABILITY_POSITIONS.trolleyStart.x)
        + (WORKSHOP_READABILITY_POSITIONS.trolleyWork.x - WORKSHOP_READABILITY_POSITIONS.trolleyFar.x)),
    y: -((FIELD_SERVICE_POSITIONS.trolleyB.y - FIELD_SERVICE_POSITIONS.trolleyStart.y)
        + (WORKSHOP_READABILITY_POSITIONS.trolleyFar.y - WORKSHOP_READABILITY_POSITIONS.trolleyStart.y)
        + (WORKSHOP_READABILITY_POSITIONS.trolleyWork.y - WORKSHOP_READABILITY_POSITIONS.trolleyFar.y)),
});

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const TROLLEY_RETURN_CLIP = Object.freeze({
    id: COOPERATIVE_ACCESS_REVERSAL_CLIPS.trolleyReturn,
    label: 'Cooperative Access Reversal — Trolley Returns Home',
    duration: 1500,
    loop: false,
    tracks: [
        track('offsetX', [k(0, 0), k(480, -38), k(980, -91), k(1500, COOPERATIVE_ACCESS_RETURN_TRAVEL.x)]),
        track('offsetY', [k(0, 0), k(480, 13), k(980, 34), k(1500, COOPERATIVE_ACCESS_RETURN_TRAVEL.y)]),
        track('brightness', [k(0, 1.04), k(760, 1.08), k(1500, 1)]),
    ],
});

const motion = (targetTag, motionClip, { slot = 'ambient', hold = true, resume = false } = {}) => ({
    system: 'motion', targetTag, motionClip, slot, hold, resume,
});
const motionId = (targetId, motionClip, { slot = 'transient', hold = true, resume = false } = {}) => ({
    system: 'motion', targetId, motionClip, slot, hold, resume,
});
const commit = (targetTag, slot = 'transient') => ({
    system: 'spatial', effect: 'commit-motion-translation', targetTag, slot,
});
const probeFollow = (effect, carrierId = null, slot = 'transient') => ({
    system: 'spatial', effect, targetTag: CALIBRATED_SAMPLE_PART_TAG,
    ...(effect === 'establish-translation-follow' ? { carrierId, slot } : {}),
});

function reversalBindings() {
    const clip = COOPERATIVE_ACCESS_REVERSAL_CLIPS;
    const event = COOPERATIVE_ACCESS_REVERSAL_EVENTS;
    return [
        {
            event: event.withdraw, cooldownMs: 0,
            responses: [
                // The cooperative opening is still live held expression here.
                // Commit it before starting the inverse clips so closing is
                // spatially continuous rather than snapping through zero.
                commit(BEAM_MACHINE_ACTUATOR_TAG, 'ambient'),
                commit(BEAM_MACHINE_BARRIER_TAG, 'ambient'),
                probeFollow('release-translation-follow'),
                probeFollow('establish-translation-follow', DRAWPLAYER_RIGHT_HAND_ID, 'transient'),
                motionId(DRAWPLAYER_RIGHT_HAND_ID, clip.probeWithdraw),
                motion(BEAM_MACHINE_ACTUATOR_TAG, clip.machineReset),
                motion(BEAM_MACHINE_BARRIER_TAG, clip.barrierClose),
            ],
        },
        {
            event: event.withdrawArrive, cooldownMs: 0,
            responses: [
                commit(DRAWPLAYER_PART_TAG),
                commit(BEAM_MACHINE_ACTUATOR_TAG, 'ambient'),
                commit(BEAM_MACHINE_BARRIER_TAG, 'ambient'),
                motionId(RECIPROCAL_TOOL_CORE_ID, clip.withdrawArrived),
            ],
        },
        {
            event: event.restore, cooldownMs: 0,
            responses: [motionId(DRAWPLAYER_RIGHT_HAND_ID, clip.probeRestore)],
        },
        {
            event: event.restoreInterrupt, cooldownMs: 0,
            responses: [
                commit(DRAWPLAYER_PART_TAG),
                motionId(RECIPROCAL_TOOL_CORE_ID, clip.interrupted),
            ],
        },
        {
            event: event.restoreResume, cooldownMs: 0,
            responses: [motionId(DRAWPLAYER_RIGHT_HAND_ID, clip.probeRestore, { resume: true })],
        },
        {
            event: event.restoreArrive, cooldownMs: 0,
            responses: [
                commit(DRAWPLAYER_PART_TAG),
                probeFollow('release-translation-follow'),
                probeFollow('establish-translation-follow', ALIGNMENT_FIXTURE_LIGHT_ID, 'ambient'),
                motionId(RECIPROCAL_TOOL_CORE_ID, clip.restoreArrived),
                motionId(`${BEAM_MACHINE_ID}--status`, COOPERATIVE_CALIBRATION_CLIPS.centralReady, { slot: 'ambient' }),
            ],
        },
        {
            event: event.return, cooldownMs: 0,
            responses: [motion(OPEN_GATE_TRAVELLER_TAG, TROLLEY_RETURN_CLIP.id, { slot: 'transient' })],
        },
        {
            event: event.returnInterrupt, cooldownMs: 0,
            responses: [
                commit(OPEN_GATE_TRAVELLER_TAG),
                motionId(DOWNSTREAM_PARTICIPANT_LENS_ID, clip.trolleyInterrupt, { slot: 'ambient' }),
            ],
        },
        {
            event: event.returnResume, cooldownMs: 0,
            responses: [motion(OPEN_GATE_TRAVELLER_TAG, TROLLEY_RETURN_CLIP.id, { slot: 'transient', resume: true })],
        },
        {
            event: event.returnArrive, cooldownMs: 0,
            responses: [commit(OPEN_GATE_TRAVELLER_TAG)],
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

function reversalMoves() {
    const id = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    const event = COOPERATIVE_ACCESS_REVERSAL_EVENTS;
    const clip = COOPERATIVE_ACCESS_REVERSAL_CLIPS;
    return [
        move(id.withdraw, 'Mark III — Remove Seated Cooperative Probe', event.withdraw,
            DRAWPLAYER_RIGHT_HAND_ID, clip.probeWithdraw,
            'trolley committed far-side; exact probe still seated',
            'same probe withdrawn; machine and barrier physically settle closed'),
        move(id.withdrawArrive, 'Confirm Cooperative Access Closed', event.withdrawArrive,
            RECIPROCAL_TOOL_CORE_ID, clip.withdrawArrived,
            'withdrawal and barrier closure complete',
            'same probe held by Mark; trolley remains truthfully far-side'),
        move(id.restore, 'Mark III — Restore Same Cooperative Probe', event.restore,
            DRAWPLAYER_RIGHT_HAND_ID, clip.probeRestore,
            'far-side work complete; same probe still held by Mark',
            'same probe physically returned to its fixture'),
        move(id.restoreInterrupt, 'Interrupt Probe Restoration', event.restoreInterrupt,
            RECIPROCAL_TOOL_CORE_ID, clip.interrupted,
            'restoration active', 'probe and hand pause at current World truth'),
        move(id.restoreResume, 'Resume Same Probe Restoration', event.restoreResume,
            DRAWPLAYER_RIGHT_HAND_ID, clip.probeRestore,
            'same restoration paused', 'same probe physically returned to its fixture'),
        move(id.restoreArrive, 'Confirm Restored Cooperative Preparation', event.restoreArrive,
            RECIPROCAL_TOOL_CORE_ID, clip.restoreArrived,
            'probe restoration complete',
            'both genuine contributions ready; shared press still requires explicit input'),
        move(id.reopen, 'Operate Shared Press to Reopen Access', COOPERATIVE_CALIBRATION_EVENTS.finalOperate,
            `${BEAM_MACHINE_BARRIER_ID}--shutter-top`, COOPERATIVE_CALIBRATION_CLIPS.machineOperate,
            'same probe restored; trolley contribution remains; press not yet operated',
            'ordinary shared machine reopens the physical route', 'ambient'),
        move(id.return, 'Trolley — Return Through Reopened Access', event.return,
            DOWNSTREAM_PARTICIPANT_CORE_ID, clip.trolleyReturn,
            'route physically reopened; trolley remains far-side',
            'ordinary trolley returns toward its near-side station'),
        move(id.returnInterrupt, 'Interrupt Trolley Return', event.returnInterrupt,
            DOWNSTREAM_PARTICIPANT_LENS_ID, clip.trolleyInterrupt,
            'return traversal active', 'trolley commits at its current passage truth', 'ambient'),
        move(id.returnResume, 'Resume Trolley Return', event.returnResume,
            DOWNSTREAM_PARTICIPANT_CORE_ID, clip.trolleyReturn,
            'same return journey paused at truthful World position',
            'ordinary trolley completes its return'),
        move(id.returnArrive, 'Confirm Trolley Home', event.returnArrive,
            DOWNSTREAM_PARTICIPANT_CORE_ID, clip.trolleyReturn,
            'return motion complete', 'trolley committed at its authored near-side station'),
    ];
}

function reversalLinks() {
    const use = COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS;
    const id = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    return [
        completeLink(use.crossArrive, id.withdraw),
        completeLink(id.withdraw, id.withdrawArrive),
        completeLink(id.withdrawArrive, use.approach),
        completeLink(use.workComplete, id.restore),
        interruptLink(id.restore, id.restoreInterrupt),
        completeLink(id.restoreInterrupt, id.restoreResume),
        interruptLink(id.restoreResume, id.restoreInterrupt),
        completeLink(id.restore, id.restoreArrive),
        completeLink(id.restoreResume, id.restoreArrive),
        completeLink(id.restoreArrive, id.reopen),
        completeLink(id.reopen, id.return),
        interruptLink(id.return, id.returnInterrupt),
        completeLink(id.returnInterrupt, id.returnResume),
        interruptLink(id.returnResume, id.returnInterrupt),
        completeLink(id.return, id.returnArrive),
        completeLink(id.returnResume, id.returnArrive),
    ];
}

function reversalRoutes(parentRoutes) {
    const use = COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS;
    const id = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    let extendedIndex = 0;
    return parentRoutes.map((route) => {
        const arrivalIndex = route.moveIds.indexOf(use.crossArrive);
        if (arrivalIndex < 0) return structuredClone(route);
        const variant = extendedIndex++;
        const restoration = variant === 2
            ? [id.restore, id.restoreInterrupt, id.restoreResume, id.restoreArrive]
            : [id.restore, id.restoreArrive];
        const returning = variant === 3
            ? [id.return, id.returnInterrupt, id.returnResume, id.returnArrive]
            : [id.return, id.returnArrive];
        return {
            id: `cooperative-access-reversal-${variant + 1}`,
            label: `${route.label} → withdraw → local work → restore → reopen → return`,
            moveIds: [
                ...route.moveIds.slice(0, arrivalIndex + 1),
                id.withdraw, id.withdrawArrive,
                use.approach, use.approachArrive, use.work, use.workComplete,
                ...restoration, id.reopen, ...returning,
            ],
        };
    });
}

const role = (id, label, targetTags, focusTags, moveIds) => ({ id, label, targetTags, focusTags, moveIds });
function reversalRoles() {
    const id = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    return [
        role('cooperative-reversal-probe', 'Mark III → Withdraw / Restore Same Probe',
            [CALIBRATED_SAMPLE_PART_TAG], [CALIBRATED_SAMPLE_PART_TAG],
            [id.withdraw, id.withdrawArrive, id.restore, id.restoreResume, id.restoreArrive]),
        role('cooperative-reversal-interrupt', 'Mark III → Hold Active Reversal Travel',
            [DRAWPLAYER_PART_TAG], [DRAWPLAYER_PART_TAG],
            [id.restoreInterrupt, id.returnInterrupt]),
        role('cooperative-reversal-reopen', 'Shared Press → Reopen Restored Access',
            [BEAM_MACHINE_ACTUATOR_TAG], [BEAM_MACHINE_ACTUATOR_TAG], [id.reopen]),
        role('cooperative-reversal-return', 'Trolley → Return Through Reopened Access',
            [OPEN_GATE_TRAVELLER_TAG], [OPEN_GATE_TRAVELLER_TAG],
            [id.return, id.returnResume, id.returnArrive]),
    ];
}

/** Build one reversible cooperative creation over the exact preserved place. */
export function createCooperativeAccessReversalMapData(markIIMapData) {
    const map = createCooperativeConsequenceUseMapData(markIIMapData);
    const parentNetwork = map.moveNetworkDefinition;
    const requiredClips = Object.values(COOPERATIVE_ACCESS_REVERSAL_CLIPS)
        .filter((clipId) => clipId !== TROLLEY_RETURN_CLIP.id);
    for (const clipId of requiredClips) {
        if (!map.motionClips.some((clip) => clip.id === clipId)) {
            throw new Error(`Cooperative access reversal requires existing Motion clip: ${clipId}`);
        }
    }

    map.motionClips.push(structuredClone(TROLLEY_RETURN_CLIP));
    map.sceneId = COOPERATIVE_ACCESS_REVERSAL_SCENE_ID;
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: COOPERATIVE_ACCESS_REVERSAL_SCENE_ID,
        label: 'Cyclops Cooperative Return / Access Reversal v1',
        map: COOPERATIVE_ACCESS_REVERSAL_SCENE_ID,
        bindings: [...map.sceneDefinition.bindings, ...reversalBindings()],
    };

    const bypassFrom = COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS.crossArrive;
    const bypassTo = COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS.approach;
    map.moveNetworkDefinition = {
        ...parentNetwork,
        id: COOPERATIVE_ACCESS_REVERSAL_NETWORK_ID,
        label: 'Cyclops Cooperative Return / Access Reversal v1 — Finite Reversible Availability',
        moves: [...parentNetwork.moves, ...reversalMoves()],
        links: [
            ...parentNetwork.links.filter((link) => !(link.from === bypassFrom && link.to === bypassTo)),
            ...reversalLinks(),
        ],
        routes: reversalRoutes(parentNetwork.routes),
        directControl: {
            roles: [...parentNetwork.directControl.roles, ...reversalRoles()],
        },
    };
    return map;
}

export const COOPERATIVE_ACCESS_REVERSAL_PRESSURE = Object.freeze({
    finiteReversibleAvailability: 'SUFFICIENT — 11 MOVES, 16 NEW LINKS, 4 REPLACED ROUTES, 4 ROLES, 10 EVENTS AND 1 AUTHORED RETURN CLIP REMAIN EXPLICIT',
    worldConditionedAvailability: 'NOT EARNED — CURRENT COMPLETED MOVE IDENTITY REMOVES RETURN WHILE CLOSED AND RESTORES IT ONLY AFTER EXPLICIT REOPEN',
    generalizedPredicates: 'NOT EARNED',
    explicitAccessState: 'NOT EARNED — PHYSICAL BARRIER MOTION AND FINITE LINKS EXPRESS THIS ONE ROUTE',
    zoneAreaSemantics: 'NOT EARNED — COMMITTED WORLD POSITION AND LOCAL LINKS REMAIN SUFFICIENT',
    cooperativeTaskState: 'NOT EARNED',
    navigation: 'NOT EARNED — ONE AUTHORED RETURN MOTION IS SUFFICIENT',
    persistentRuntimeState: 'NOT EARNED — REVERSAL TRUTH REMAINS DISPOSABLE PLAY STATE',
    directRoleRouteAuthoringSeam: 'RECURRING AUTHORING PRESSURE, NOT EARNED — FINITE SOURCE AUTHORING IS DENSE BUT STILL EXPLICIT AND READABLE',
    trolleySideReversal: 'NOT FORCED — ONLY THE PROBE HAS AN EXISTING REVERSIBLE PHYSICAL RELATIONSHIP; INVENTING A REMOTE REGULATOR RESET FOR SYMMETRY WOULD NOT BE HONEST REUSE',
    runtimeArchitecture: 'NO NEW SEAM EARNED — SCENE, MOTION, SPATIAL COMMIT, MOVE, MANAIC AND DOMAIN OWNERS REMAIN SUFFICIENT',
});
