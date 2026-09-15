// Cyclops Open-Route Cancellation Before Traversal v1.
//
// The separated world reaches genuine both-ready truth and a human operates
// the existing shared press. While the trolley's return is legitimately
// available but still unused, Mark may prepare and physically withdraw the
// exact seated probe. The existing access-reversal performance closes the
// barrier; it does not revoke a token or mutate hidden access state. Restoring
// the same probe returns both-ready truth, but another explicit press is still
// required before the same trolley may traverse.

import {
    createSeparatedSideReadinessWithdrawalMapData,
    SEPARATED_READINESS_WITHDRAWAL_EVENTS,
    SEPARATED_READINESS_WITHDRAWAL_CLIPS,
} from './separatedSideReadinessWithdrawalVignette.js?v=open-route-cancellation-v1-1';
import {
    SEPARATED_SIDE_RECOVERY_MOVE_IDS,
} from './separatedSideCooperativeRecoveryVignette.js?v=open-route-cancellation-v1-1';
import {
    COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS,
    COOPERATIVE_ACCESS_REVERSAL_CLIPS,
} from './cooperativeAccessReversalVignette.js?v=open-route-cancellation-v1-1';
import {
    DRAWPLAYER_PART_TAG,
    DRAWPLAYER_RIGHT_HAND_ID,
} from './drawplayerMarkIIIWorldVignette.js?v=9';
import { RECIPROCAL_TOOL_CORE_ID } from './reciprocalToolServiceVignette.js?v=mark-trolley-probe-handoff-v1-1';
import { CALIBRATED_SAMPLE_PART_TAG } from '../calibratedSampleContent.js?v=calibrated-sample-return-v1-1';

export const OPEN_ROUTE_CANCELLATION_SCENE_ID = 'cyclops-open-route-cancellation-v1';
export const OPEN_ROUTE_CANCELLATION_NETWORK_ID = 'cyclops-open-route-cancellation-v1';

export const OPEN_ROUTE_CANCELLATION_MOVE_IDS = Object.freeze({
    prepare: 'open-route-cancellation-prepare',
    prepareInterrupt: 'open-route-cancellation-prepare-interrupt',
    prepareResume: 'open-route-cancellation-prepare-resume',
});

const completeOnly = Object.freeze({ entering: 'invalid', active: 'invalid', exiting: 'invalid', complete: 'clean' });
const completeLink = (from, to) => ({ from, to, compatibility: 'clean', phaseCompatibility: { ...completeOnly } });
const unrestrictedLink = (from, to) => ({ from, to, compatibility: 'clean' });
const interruptLink = (from, to) => ({
    from, to, compatibility: 'workable',
    phaseCompatibility: { entering: 'workable', active: 'workable', exiting: 'workable', complete: 'invalid' },
});
const move = (id, label, sceneEvent, entityId, motionClipId, entry, exit, slot = 'transient') => ({
    id, label, kind: 'bounded', performance: { sceneEvent }, entry, exit,
    phaseSource: { entityId, slot, motionClipId },
    phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
});

function cancellationMoves() {
    const id = OPEN_ROUTE_CANCELLATION_MOVE_IDS;
    const event = SEPARATED_READINESS_WITHDRAWAL_EVENTS;
    return [
        move(id.prepare, 'Mark III — Prepare to Withdraw Probe While Route Is Open', event.prepare,
            DRAWPLAYER_RIGHT_HAND_ID, SEPARATED_READINESS_WITHDRAWAL_CLIPS.unlatch,
            'route physically open; same probe seated; trolley traversal unused',
            'probe latch prepared; route and traversal remain legitimate'),
        move(id.prepareInterrupt, 'Interrupt Open-Route Withdrawal Preparation', event.prepareInterrupt,
            RECIPROCAL_TOOL_CORE_ID, COOPERATIVE_ACCESS_REVERSAL_CLIPS.interrupted,
            'open-route withdrawal preparation active',
            'preparation paused; probe seated and route remains open'),
        move(id.prepareResume, 'Resume Open-Route Withdrawal Preparation', event.prepareResume,
            DRAWPLAYER_RIGHT_HAND_ID, SEPARATED_READINESS_WITHDRAWAL_CLIPS.unlatch,
            'same open-route preparation paused',
            'probe latch prepared; route and traversal remain legitimate'),
    ];
}

function cancellationLinks() {
    const id = OPEN_ROUTE_CANCELLATION_MOVE_IDS;
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    return [
        completeLink(reversal.reopen, id.prepare),
        interruptLink(id.prepare, id.prepareInterrupt),
        interruptLink(id.prepareResume, id.prepareInterrupt),
        completeLink(id.prepareInterrupt, id.prepareResume),
        completeLink(id.prepare, reversal.withdraw),
        completeLink(id.prepareResume, reversal.withdraw),
        // Preparing is not cancellation. Until the real probe relationship is
        // reversed, the already-open physical route remains usable.
        unrestrictedLink(id.prepare, reversal.return),
        unrestrictedLink(id.prepareResume, reversal.return),
        completeLink(id.prepareInterrupt, reversal.return),
        completeLink(reversal.withdrawArrive, reversal.restore),
    ];
}

function throughBothReady(route) {
    const candidates = new Set([
        SEPARATED_SIDE_RECOVERY_MOVE_IDS.trolleyRestoredAfterMark,
        COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS.restoreArrive,
    ]);
    const index = route.moveIds.findIndex((moveId) => candidates.has(moveId));
    if (index < 0) throw new Error(`Open-route cancellation route requires genuine both-ready truth: ${route.id}`);
    return route.moveIds.slice(0, index + 1);
}

function cancellationRoutes(parentRoutes) {
    const id = OPEN_ROUTE_CANCELLATION_MOVE_IDS;
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    const byId = (routeId) => {
        const found = parentRoutes.find((route) => route.id === routeId);
        if (!found) throw new Error(`Open-route cancellation requires preserved route: ${routeId}`);
        return found;
    };
    const cycle = [
        reversal.reopen,
        id.prepare,
        reversal.withdraw,
        reversal.withdrawArrive,
        reversal.restore,
        reversal.restoreArrive,
        reversal.reopen,
    ];
    const route = (routeId, label, sourceId, moveIds) => ({
        id: routeId,
        label,
        moveIds: [...throughBothReady(byId(sourceId)), ...moveIds],
    });
    return [
        ...parentRoutes.map((entry) => structuredClone(entry)),
        route('open-route-cancellation-mark-first',
            'Open cancellation — Mark-first → open → withdraw → reopen → return',
            'separated-side-recovery-mark-first', [...cycle, reversal.return, reversal.returnArrive]),
        route('open-route-cancellation-trolley-first',
            'Open cancellation — trolley-first → open → withdraw → reopen → return',
            'separated-side-recovery-trolley-first', [...cycle, reversal.return, reversal.returnArrive]),
        route('open-route-cancellation-stale-action',
            'Open cancellation — discover return → world changes → reject stale intent → recover',
            'separated-side-recovery-mark-first', [...cycle, reversal.return, reversal.returnArrive]),
        route('open-route-cancellation-interrupted',
            'Open cancellation — interrupt preparation, restoration and final traversal',
            'separated-side-recovery-mark-interrupted', [
                reversal.reopen,
                id.prepare, id.prepareInterrupt, id.prepareResume,
                reversal.withdraw, reversal.withdrawArrive,
                reversal.restore, reversal.restoreInterrupt, reversal.restoreResume, reversal.restoreArrive,
                reversal.reopen,
                reversal.return, reversal.returnInterrupt, reversal.returnResume, reversal.returnArrive,
            ]),
        route('open-route-cancellation-rapid-cycle',
            'Open cancellation — cancel/reopen twice → interrupted return',
            'separated-side-recovery-mark-first', [
                ...cycle,
                id.prepare, reversal.withdraw, reversal.withdrawArrive,
                reversal.restore, reversal.restoreArrive, reversal.reopen,
                reversal.return, reversal.returnInterrupt, reversal.returnResume, reversal.returnArrive,
            ]),
    ];
}

const role = (id, label, targetTags, focusTags, moveIds) => ({ id, label, targetTags, focusTags, moveIds });

function cancellationRoles() {
    const id = OPEN_ROUTE_CANCELLATION_MOVE_IDS;
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    return [
        role('open-route-cancellation-probe', 'Mark III → Withdraw / Restore Real Open-Route Cause',
            [CALIBRATED_SAMPLE_PART_TAG], [CALIBRATED_SAMPLE_PART_TAG], [
                id.prepare, id.prepareResume,
                reversal.withdraw, reversal.withdrawArrive,
                reversal.restore, reversal.restoreResume, reversal.restoreArrive,
            ]),
        role('open-route-cancellation-interrupt', 'Mark III → Interrupt Current Open-Route Work',
            [DRAWPLAYER_PART_TAG], [DRAWPLAYER_PART_TAG], [
                id.prepareInterrupt, reversal.restoreInterrupt, reversal.returnInterrupt,
            ]),
    ];
}

/** Build one open-route cancellation creation over current readiness truth. */
export function createOpenRouteCancellationMapData(markIIMapData) {
    const map = createSeparatedSideReadinessWithdrawalMapData(markIIMapData);
    const parentNetwork = map.moveNetworkDefinition;
    map.sceneId = OPEN_ROUTE_CANCELLATION_SCENE_ID;
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: OPEN_ROUTE_CANCELLATION_SCENE_ID,
        label: 'Cyclops Open-Route Cancellation Before Traversal v1',
        map: OPEN_ROUTE_CANCELLATION_SCENE_ID,
        // All expression is already owned by the readiness preparation and
        // physical access-reversal Scene events. No new binding is needed.
        bindings: map.sceneDefinition.bindings.map((binding) => structuredClone(binding)),
    };
    map.moveNetworkDefinition = {
        ...parentNetwork,
        id: OPEN_ROUTE_CANCELLATION_NETWORK_ID,
        label: 'Cyclops Open-Route Cancellation v1 — Current Opportunity Follows World Truth',
        moves: [...parentNetwork.moves, ...cancellationMoves()],
        links: [...parentNetwork.links, ...cancellationLinks()],
        routes: cancellationRoutes(parentNetwork.routes),
        directControl: {
            roles: [...parentNetwork.directControl.roles, ...cancellationRoles()],
        },
    };
    return map;
}

export const OPEN_ROUTE_CANCELLATION_PRESSURE = Object.freeze({
    finiteCancellableAvailability: 'SUFFICIENT — 3 MOVES, 10 LINKS, 5 ROUTES, 2 ROLES, 0 EVENTS AND 0 CLIPS REUSE THE REAL WORLD INVERSE',
    actionRevalidationAtRequestTime: 'SUFFICIENT — INTERACTION AND MOVE NETWORK RE-EVALUATE CURRENT AVAILABILITY WHEN STALE INTENT IS REQUESTED',
    opportunityReservationSemantics: 'NOT EARNED — AN UNUSED OUTGOING MOVE IS NOT STORED OR PROMISED',
    worldConditionedAvailability: 'NOT EARNED — CURRENT FINITE MOVE IDENTITY REMOVES AND RESTORES THIS EXACT TRAVERSAL PATH',
    generalizedPredicates: 'NOT EARNED',
    explicitAccessState: 'NOT EARNED — EXISTING BARRIER MOTION AND CURRENT MOVE LINKS EXPRESS THE OPEN/CLOSED WORLD',
    rollbackCancellationArchitecture: 'NOT EARNED — A NEW HUMAN ACTION PHYSICALLY REVERSES THE PROBE CAUSE',
    directRoleRouteAuthoringSeam: 'RECURRING AUTHORING PRESSURE, NOT EARNED — THE 61-MOVE/85-LINK GRAPH REMAINS EXPLICIT AND INSPECTABLE',
    runtimeArchitecture: 'NO NEW SEAM EARNED — INTERACTION, MOVE, SCENE, MOTION AND SPATIAL COMMIT REMAIN SUFFICIENT',
});
