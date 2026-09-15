// Cyclops Separated-Side Readiness Withdrawal v1.
//
// This continues the exact separated recovery world. After both ordinary local
// contributions are genuinely complete, Mark may prepare, interrupt, resume
// and explicitly withdraw the same near-side probe before the shared press is
// operated. The trolley's completed far-side relay work is untouched. Current
// finite Move identity removes press availability only after the real removal
// action begins, and restoration of the same probe returns both-ready truth.
// No predicate, dependency, cooperative state, rollback or synchronization
// owner is introduced. The relay has no honest inverse in current content, so
// a fake trolley-side reset is deliberately absent.

import {
    createSeparatedSideCooperativeRecoveryMapData,
    SEPARATED_SIDE_RECOVERY_MOVE_IDS,
} from './separatedSideCooperativeRecoveryVignette.js?v=separated-side-readiness-withdrawal-v1-1';
import {
    COOPERATIVE_ACCESS_REVERSAL_EVENTS,
    COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS,
    COOPERATIVE_ACCESS_REVERSAL_CLIPS,
} from './cooperativeAccessReversalVignette.js?v=separated-side-readiness-withdrawal-v1-1';
import {
    COOPERATIVE_CALIBRATION_CLIPS,
} from './cooperativeCalibrationVignette.js?v=separated-side-readiness-withdrawal-v1-1';
import {
    DRAWPLAYER_PART_TAG,
    DRAWPLAYER_RIGHT_HAND_ID,
} from './drawplayerMarkIIIWorldVignette.js?v=9';
import {
    RECIPROCAL_TOOL_CORE_ID,
} from './reciprocalToolServiceVignette.js?v=mark-trolley-probe-handoff-v1-1';
import {
    BEAM_MACHINE_ID,
} from './installedBeamMachineConsequenceVignette.js?v=installed-beam-downstream-task-v1-1';
import { CALIBRATED_SAMPLE_PART_TAG } from '../calibratedSampleContent.js?v=calibrated-sample-return-v1-1';

export const SEPARATED_READINESS_WITHDRAWAL_SCENE_ID = 'cyclops-separated-side-readiness-withdrawal-v1';
export const SEPARATED_READINESS_WITHDRAWAL_NETWORK_ID = 'cyclops-separated-side-readiness-withdrawal-v1';

export const SEPARATED_READINESS_WITHDRAWAL_EVENTS = Object.freeze({
    prepare: 'separated-readiness-withdrawal.mark.prepare',
    prepareInterrupt: 'separated-readiness-withdrawal.mark.prepare-interrupt',
    prepareResume: 'separated-readiness-withdrawal.mark.prepare-resume',
    withdraw: 'separated-readiness-withdrawal.mark.withdraw',
    withdrawArrive: 'separated-readiness-withdrawal.mark.withdraw-arrive',
});

export const SEPARATED_READINESS_WITHDRAWAL_MOVE_IDS = Object.freeze({
    prepare: 'separated-readiness-withdrawal-prepare',
    prepareInterrupt: 'separated-readiness-withdrawal-prepare-interrupt',
    prepareResume: 'separated-readiness-withdrawal-prepare-resume',
    withdraw: 'separated-readiness-withdrawal-withdraw',
    withdrawArrive: 'separated-readiness-withdrawal-withdraw-arrive',
});

export const SEPARATED_READINESS_WITHDRAWAL_CLIPS = Object.freeze({
    unlatch: 'separated-readiness-withdrawal-probe-unlatch',
});

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const UNLATCH_CLIP = Object.freeze({
    id: SEPARATED_READINESS_WITHDRAWAL_CLIPS.unlatch,
    label: 'Separated Readiness — Mark III Unlatches Seated Probe',
    duration: 720,
    loop: false,
    tracks: [
        track('rotation', [k(0, 0), k(260, -0.035), k(510, 0.025), k(720, 0)]),
        track('brightness', [k(0, 1), k(320, 1.13), k(720, 1.04)]),
    ],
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

function withdrawalBindings() {
    const event = SEPARATED_READINESS_WITHDRAWAL_EVENTS;
    const clip = SEPARATED_READINESS_WITHDRAWAL_CLIPS;
    return [
        {
            event: event.prepare, cooldownMs: 0,
            // Preparation is visible but does not alter probe relationship or
            // shared readiness. It may be interrupted without counting.
            responses: [motionId(DRAWPLAYER_RIGHT_HAND_ID, clip.unlatch)],
        },
        {
            event: event.prepareInterrupt, cooldownMs: 0,
            responses: [
                commit(DRAWPLAYER_PART_TAG),
                motionId(RECIPROCAL_TOOL_CORE_ID, COOPERATIVE_ACCESS_REVERSAL_CLIPS.interrupted),
            ],
        },
        {
            event: event.prepareResume, cooldownMs: 0,
            responses: [motionId(DRAWPLAYER_RIGHT_HAND_ID, clip.unlatch, { resume: true })],
        },
        {
            event: event.withdraw, cooldownMs: 0,
            // This is the first real reversal. The already-closed barrier and
            // the far-side relay are deliberately untouched.
            responses: [
                probeFollow('release-translation-follow'),
                probeFollow('establish-translation-follow', DRAWPLAYER_RIGHT_HAND_ID, 'transient'),
                motionId(DRAWPLAYER_RIGHT_HAND_ID, COOPERATIVE_ACCESS_REVERSAL_CLIPS.probeWithdraw),
            ],
        },
        {
            event: event.withdrawArrive, cooldownMs: 0,
            responses: [
                commit(DRAWPLAYER_PART_TAG),
                motionId(RECIPROCAL_TOOL_CORE_ID, COOPERATIVE_ACCESS_REVERSAL_CLIPS.withdrawArrived),
                motionId(`${BEAM_MACHINE_ID}--status`, COOPERATIVE_ACCESS_REVERSAL_CLIPS.withdrawArrived, { slot: 'ambient' }),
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

function withdrawalMoves() {
    const id = SEPARATED_READINESS_WITHDRAWAL_MOVE_IDS;
    const event = SEPARATED_READINESS_WITHDRAWAL_EVENTS;
    const clip = SEPARATED_READINESS_WITHDRAWAL_CLIPS;
    return [
        move(id.prepare, 'Mark III — Prepare to Withdraw Ready Probe', event.prepare,
            DRAWPLAYER_RIGHT_HAND_ID, clip.unlatch,
            'both local contributions true; shared press available',
            'probe latch deliberately prepared; contribution remains true'),
        move(id.prepareInterrupt, 'Interrupt Probe Withdrawal Preparation', event.prepareInterrupt,
            RECIPROCAL_TOOL_CORE_ID, COOPERATIVE_ACCESS_REVERSAL_CLIPS.interrupted,
            'withdrawal preparation active',
            'preparation paused; seated probe and shared readiness remain true'),
        move(id.prepareResume, 'Resume Probe Withdrawal Preparation', event.prepareResume,
            DRAWPLAYER_RIGHT_HAND_ID, clip.unlatch,
            'same preparation paused',
            'probe latch deliberately prepared; contribution remains true'),
        move(id.withdraw, 'Mark III — Withdraw Prepared Probe', event.withdraw,
            DRAWPLAYER_RIGHT_HAND_ID, COOPERATIVE_ACCESS_REVERSAL_CLIPS.probeWithdraw,
            'both-ready probe is still physically seated',
            'same probe removed; far-side relay contribution remains true'),
        move(id.withdrawArrive, 'Confirm Mark Contribution Withdrawn', event.withdrawArrive,
            RECIPROCAL_TOOL_CORE_ID, COOPERATIVE_ACCESS_REVERSAL_CLIPS.withdrawArrived,
            'probe withdrawal Motion complete',
            'trolley-only truth remains; shared press is unavailable'),
    ];
}

function withdrawalLinks() {
    const id = SEPARATED_READINESS_WITHDRAWAL_MOVE_IDS;
    const recovery = SEPARATED_SIDE_RECOVERY_MOVE_IDS;
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    return [
        completeLink(recovery.trolleyRestoredAfterMark, id.prepare),
        completeLink(reversal.restoreArrive, id.prepare),
        interruptLink(id.prepare, id.prepareInterrupt),
        interruptLink(id.prepareResume, id.prepareInterrupt),
        completeLink(id.prepareInterrupt, id.prepareResume),
        completeLink(id.prepareInterrupt, reversal.reopen),
        completeLink(id.prepare, id.withdraw),
        completeLink(id.prepareResume, id.withdraw),
        completeLink(id.withdraw, id.withdrawArrive),
        completeLink(id.withdrawArrive, reversal.restore),
    ];
}

function throughBothReady(route) {
    const candidates = new Set([
        SEPARATED_SIDE_RECOVERY_MOVE_IDS.trolleyRestoredAfterMark,
        COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS.restoreArrive,
    ]);
    const index = route.moveIds.findIndex((moveId) => candidates.has(moveId));
    if (index < 0) throw new Error(`Readiness withdrawal route requires genuine both-ready point: ${route.id}`);
    return route.moveIds.slice(0, index + 1);
}

function withdrawalRoutes(parentRoutes) {
    const id = SEPARATED_READINESS_WITHDRAWAL_MOVE_IDS;
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    const byId = (routeId) => {
        const route = parentRoutes.find((candidate) => candidate.id === routeId);
        if (!route) throw new Error(`Readiness withdrawal requires recovery route: ${routeId}`);
        return route;
    };
    const cycle = [id.prepare, id.withdraw, id.withdrawArrive, reversal.restore, reversal.restoreArrive];
    const route = (idValue, label, sourceId, moveIds) => ({
        id: idValue, label, moveIds: [...throughBothReady(byId(sourceId)), ...moveIds],
    });
    return [
        ...parentRoutes.map((entry) => structuredClone(entry)),
        route('separated-readiness-withdrawal-mark-first',
            'Readiness withdrawal — Mark-first recovery → withdraw → restore',
            'separated-side-recovery-mark-first', cycle),
        route('separated-readiness-withdrawal-trolley-first',
            'Readiness withdrawal — trolley-first recovery → withdraw → restore',
            'separated-side-recovery-trolley-first', cycle),
        route('separated-readiness-withdrawal-interrupted',
            'Readiness withdrawal — interrupt preparation and restoration',
            'separated-side-recovery-mark-first', [
                id.prepare, id.prepareInterrupt, id.prepareResume,
                id.withdraw, id.withdrawArrive,
                reversal.restore, reversal.restoreInterrupt, reversal.restoreResume, reversal.restoreArrive,
            ]),
        route('separated-readiness-withdrawal-rapid-cycle',
            'Readiness withdrawal — two complete current-truth cycles',
            'separated-side-recovery-mark-first', [...cycle, ...cycle]),
    ];
}

const role = (id, label, targetTags, focusTags, moveIds) => ({ id, label, targetTags, focusTags, moveIds });

function withdrawalRoles() {
    const id = SEPARATED_READINESS_WITHDRAWAL_MOVE_IDS;
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    return [
        role('separated-readiness-probe', 'Mark III → Withdraw / Restore Current Probe Truth',
            [CALIBRATED_SAMPLE_PART_TAG], [CALIBRATED_SAMPLE_PART_TAG], [
                id.prepare, id.prepareResume, id.withdraw, id.withdrawArrive,
                reversal.restore, reversal.restoreResume, reversal.restoreArrive,
            ]),
        role('separated-readiness-interrupt', 'Mark III → Interrupt Current Probe Work',
            [DRAWPLAYER_PART_TAG], [DRAWPLAYER_PART_TAG], [id.prepareInterrupt, reversal.restoreInterrupt]),
    ];
}

/** Build one reversible shared-readiness creation over the preserved recovery. */
export function createSeparatedSideReadinessWithdrawalMapData(markIIMapData) {
    const map = createSeparatedSideCooperativeRecoveryMapData(markIIMapData);
    const parentNetwork = map.moveNetworkDefinition;
    map.motionClips.push(structuredClone(UNLATCH_CLIP));
    map.sceneId = SEPARATED_READINESS_WITHDRAWAL_SCENE_ID;
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: SEPARATED_READINESS_WITHDRAWAL_SCENE_ID,
        label: 'Cyclops Separated-Side Readiness Withdrawal v1',
        map: SEPARATED_READINESS_WITHDRAWAL_SCENE_ID,
        bindings: [...map.sceneDefinition.bindings, ...withdrawalBindings()],
    };
    map.moveNetworkDefinition = {
        ...parentNetwork,
        id: SEPARATED_READINESS_WITHDRAWAL_NETWORK_ID,
        label: 'Cyclops Separated-Side Readiness Withdrawal v1 — Current Shared Truth',
        moves: [...parentNetwork.moves, ...withdrawalMoves()],
        links: [...parentNetwork.links, ...withdrawalLinks()],
        routes: withdrawalRoutes(parentNetwork.routes),
        directControl: {
            roles: [...parentNetwork.directControl.roles, ...withdrawalRoles()],
        },
    };
    return map;
}

export const SEPARATED_READINESS_WITHDRAWAL_PRESSURE = Object.freeze({
    finiteReversibleSharedReadiness: 'SUFFICIENT — 5 MOVES, 10 LINKS, 4 ROUTES, 2 ROLES, 5 EVENTS AND 1 AUTHORED CLIP REMAIN EXPLICIT',
    worldConditionedAvailability: 'NOT EARNED — CURRENT COMPLETED MOVE IDENTITY REMOVES AND RESTORES THIS EXACT SHARED OPPORTUNITY',
    generalizedPredicates: 'NOT EARNED',
    dependencyStateGraph: 'NOT EARNED',
    cooperativeStateAbstraction: 'NOT EARNED',
    rollbackSemantics: 'NOT EARNED — A NEW HUMAN ACTION PHYSICALLY REVERSES THE PRIOR WORLD CAUSE',
    synchronization: 'NOT EARNED',
    trolleySideReversal: 'NOT IMPLEMENTED — THE FAR-SIDE RELAY HAS FORWARD CALIBRATION EXPRESSION BUT NO HONEST RESET CAUSE OR INVERSE PERFORMANCE',
    directRoleRouteAuthoringSeam: 'RECURRING AUTHORING PRESSURE, NOT EARNED — THE REVERSAL GRAPH REMAINS FINITE AND INSPECTABLE',
    runtimeArchitecture: 'NO NEW SEAM EARNED — MOVE, SCENE, MOTION, SPATIAL COMMIT AND EXISTING DOMAIN OWNERS REMAIN SUFFICIENT',
});
