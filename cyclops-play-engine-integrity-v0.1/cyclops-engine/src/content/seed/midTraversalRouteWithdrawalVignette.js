// Cyclops Mid-Traversal Route Withdrawal v1.
//
// This pressure creation changes no runtime owner. It adds only the finite
// authored relationship needed to make the already-proven probe-withdrawal
// operation discoverable while the trolley's already-accepted return Motion
// is live. The resulting behaviour is deliberately observed by the focused
// validation before any semantic verdict is promoted.

import {
    createOpenRouteCancellationMapData,
    OPEN_ROUTE_CANCELLATION_MOVE_IDS,
} from './openRouteCancellationVignette.js?v=mid-traversal-route-withdrawal-v1-1';
import {
    COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS,
} from './cooperativeAccessReversalVignette.js?v=mid-traversal-route-withdrawal-v1-1';
import { SEPARATED_SIDE_RECOVERY_MOVE_IDS } from './separatedSideCooperativeRecoveryVignette.js?v=mid-traversal-route-withdrawal-v1-1';

export const MID_TRAVERSAL_ROUTE_WITHDRAWAL_SCENE_ID = 'cyclops-mid-traversal-route-withdrawal-v1';
export const MID_TRAVERSAL_ROUTE_WITHDRAWAL_NETWORK_ID = 'cyclops-mid-traversal-route-withdrawal-v1';

export const MID_TRAVERSAL_ROUTE_WITHDRAWAL_MOVE_IDS = Object.freeze({
    prepare: 'mid-traversal-route-withdrawal-prepare',
    withdraw: 'mid-traversal-route-withdrawal-withdraw',
    withdrawArrive: 'mid-traversal-route-withdrawal-withdraw-arrive',
    restore: 'mid-traversal-route-withdrawal-restore',
    restoreInterrupt: 'mid-traversal-route-withdrawal-restore-interrupt',
    restoreResume: 'mid-traversal-route-withdrawal-restore-resume',
    restoreArrive: 'mid-traversal-route-withdrawal-restore-arrive',
    reopen: 'mid-traversal-route-withdrawal-reopen',
});

const completeOnly = Object.freeze({ entering: 'invalid', active: 'invalid', exiting: 'invalid', complete: 'clean' });
const completeLink = (from, to) => ({ from, to, compatibility: 'clean', phaseCompatibility: { ...completeOnly } });
const interruptLink = (from, to) => ({
    from, to, compatibility: 'workable',
    phaseCompatibility: { entering: 'workable', active: 'workable', exiting: 'workable', complete: 'invalid' },
});

const CONTEXTUAL_SOURCES = Object.freeze([
    ['prepare', 'prepare', 'Prepare Probe Withdrawal After Traversal Commit'],
    ['withdraw', 'withdraw', 'Withdraw Probe After Traversal Commit'],
    ['withdrawArrive', 'withdrawArrive', 'Confirm Closed Route Around Paused Traversal'],
    ['restore', 'restore', 'Restore Probe While Traversal Remains Paused'],
    ['restoreInterrupt', 'restoreInterrupt', 'Interrupt Probe Restoration With Traversal Paused'],
    ['restoreResume', 'restoreResume', 'Resume Probe Restoration With Traversal Paused'],
    ['restoreArrive', 'restoreArrive', 'Confirm Restored Cause; Traversal Still Paused'],
    ['reopen', 'reopen', 'Operate Fresh Shared Press Before Traversal Resume'],
]);

function contextualMoves(parentNetwork) {
    const id = MID_TRAVERSAL_ROUTE_WITHDRAWAL_MOVE_IDS;
    const cancellation = OPEN_ROUTE_CANCELLATION_MOVE_IDS;
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    const sourceIds = {
        prepare: cancellation.prepare,
        withdraw: reversal.withdraw,
        withdrawArrive: reversal.withdrawArrive,
        restore: reversal.restore,
        restoreInterrupt: reversal.restoreInterrupt,
        restoreResume: reversal.restoreResume,
        restoreArrive: reversal.restoreArrive,
        reopen: reversal.reopen,
    };
    return CONTEXTUAL_SOURCES.map(([key, sourceKey, label]) => {
        const source = parentNetwork.moves.find((entry) => entry.id === sourceIds[sourceKey]);
        if (!source) throw new Error(`Mid-traversal withdrawal requires preserved Move: ${sourceIds[sourceKey]}`);
        return { ...structuredClone(source), id: id[key], label: `Mid-Traversal — ${label}` };
    });
}

function contextualLinks() {
    const id = MID_TRAVERSAL_ROUTE_WITHDRAWAL_MOVE_IDS;
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    return [
        completeLink(reversal.returnInterrupt, id.prepare),
        completeLink(id.prepare, id.withdraw),
        completeLink(id.withdraw, id.withdrawArrive),
        completeLink(id.withdrawArrive, id.restore),
        interruptLink(id.restore, id.restoreInterrupt),
        completeLink(id.restoreInterrupt, id.restoreResume),
        interruptLink(id.restoreResume, id.restoreInterrupt),
        completeLink(id.restore, id.restoreArrive),
        completeLink(id.restoreResume, id.restoreArrive),
        completeLink(id.restoreArrive, id.reopen),
        completeLink(id.reopen, reversal.returnResume),
    ];
}

function updateRoles(directControl) {
    const id = MID_TRAVERSAL_ROUTE_WITHDRAWAL_MOVE_IDS;
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    const copy = structuredClone(directControl);
    for (const role of copy.roles ?? []) {
        if (role.id === 'open-route-cancellation-probe') {
            role.moveIds.unshift(reversal.returnInterrupt, id.prepare);
            role.moveIds.push(id.withdraw, id.withdrawArrive, id.restore, id.restoreResume, id.restoreArrive);
        }
        if (role.id === 'open-route-cancellation-interrupt') {
            role.moveIds.push(id.restoreInterrupt);
        }
        if (role.id === 'cooperative-reversal-reopen') {
            role.moveIds.push(id.reopen);
        }
    }
    return copy;
}

function canonicalPressureRoute(parentRoutes) {
    const id = MID_TRAVERSAL_ROUTE_WITHDRAWAL_MOVE_IDS;
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    const source = parentRoutes.find((route) => route.id === 'separated-side-recovery-mark-first');
    if (!source) throw new Error('Mid-traversal withdrawal requires the preserved Mark-first separated route');
    const readyIndex = source.moveIds.indexOf(SEPARATED_SIDE_RECOVERY_MOVE_IDS.trolleyRestoredAfterMark);
    if (readyIndex < 0) throw new Error('Mid-traversal withdrawal requires genuine both-ready truth');
    return {
        id: 'mid-traversal-route-withdrawal-mark-first',
        label: 'Mid-traversal withdrawal — interrupt → reverse cause → restore → fresh press → resume',
        moveIds: [
            ...source.moveIds.slice(0, readyIndex + 1),
            reversal.reopen,
            reversal.return,
            reversal.returnInterrupt,
            id.prepare,
            id.withdraw,
            id.withdrawArrive,
            id.restore,
            id.restoreArrive,
            id.reopen,
            reversal.returnResume,
            reversal.returnArrive,
        ],
    };
}

/**
 * Expose the genuine existing probe preparation while an accepted trolley
 * return is physically live. Nothing here chooses its outcome: Scene still
 * conducts the probe operation, Motion still advances both performances,
 * Move still owns the finite accepted identity, and Spatial Commit still
 * owns every change to World position.
 */
export function createMidTraversalRouteWithdrawalMapData(markIIMapData) {
    const map = createOpenRouteCancellationMapData(markIIMapData);
    const parentNetwork = map.moveNetworkDefinition;

    map.sceneId = MID_TRAVERSAL_ROUTE_WITHDRAWAL_SCENE_ID;
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: MID_TRAVERSAL_ROUTE_WITHDRAWAL_SCENE_ID,
        label: 'Cyclops Mid-Traversal Route Withdrawal v1',
        map: MID_TRAVERSAL_ROUTE_WITHDRAWAL_SCENE_ID,
        bindings: map.sceneDefinition.bindings.map((binding) => structuredClone(binding)),
    };
    map.moveNetworkDefinition = {
        ...parentNetwork,
        id: MID_TRAVERSAL_ROUTE_WITHDRAWAL_NETWORK_ID,
        label: 'Cyclops Mid-Traversal Route Withdrawal v1 — Accepted Physical Action Pressure',
        moves: [
            ...parentNetwork.moves.map((entry) => structuredClone(entry)),
            ...contextualMoves(parentNetwork),
        ],
        links: [
            ...parentNetwork.links.map((entry) => structuredClone(entry)),
            ...contextualLinks(),
        ],
        routes: [
            ...parentNetwork.routes.map((entry) => structuredClone(entry)),
            canonicalPressureRoute(parentNetwork.routes),
        ],
        directControl: updateRoles(parentNetwork.directControl),
    };
    return map;
}

export const MID_TRAVERSAL_ROUTE_WITHDRAWAL_PRESSURE = Object.freeze({
    acceptedActionAuthority: 'SUFFICIENT — THE ACCEPTED MOVE REMAINS AUTHORITATIVE UNTIL AN EXPLICIT LINKED INTERRUPTION COMMITS ITS LIVE TRANSLATION',
    actionCancellationSemantics: 'NOT EARNED — ZERO-DURATION INTERACTION/ACTION HAS ALREADY HANDED AUTHORITY TO MOVE AND MOTION',
    motionCancellationSemantics: 'NOT EARNED — EXISTING PAUSE/RESUME RETAINS THE SAME CLIP AND PLAYHEAD',
    routeOccupancy: 'NOT EARNED — THE AUTHORED INTERRUPTION COMMITS BEFORE PHYSICAL CLOSURE; SAMPLED WORLD GEOMETRY REMAINS INSPECTABLE',
    deferredClosure: 'NOT EARNED — CAUSE REVERSAL STARTS ONLY AFTER TRAVERSAL HAS TRUTHFULLY PAUSED',
    worldConditions: 'NOT EARNED',
    generalizedPredicates: 'NOT EARNED',
    reservationsOpportunities: 'NOT EARNED — UNACCEPTED INTERACTIONS STILL REVALIDATE; ACCEPTED WORK USES CURRENT MOVE/MOTION TRUTH',
    rollback: 'NOT EARNED — NO PRESENTED OR WORLD POSITION IS REVERSED',
    transactionalMovement: 'NOT EARNED — EXPLICIT SPATIAL COMMIT AND EXISTING RESUME ARE SUFFICIENT',
    explicitAccessState: 'NOT EARNED — THE PHYSICAL BARRIER AND FINITE MOVE IDENTITY REMAIN THE ACCESS TRUTH',
    generalizedDynamicWorldConstraints: 'NOT EARNED',
    naiveDirectComposition: 'REJECTED — REPLACING MOVE IDENTITY WITHOUT FIRST COMMITTING THE LIVE CARRIER ORPHANS ARRIVAL SEMANTICS',
    runtimeArchitecture: 'NO NEW SEAM EARNED — FINITE LINKS REUSE INTERACTION, MOVE, SCENE, MOTION AND SPATIAL COMMIT',
});
