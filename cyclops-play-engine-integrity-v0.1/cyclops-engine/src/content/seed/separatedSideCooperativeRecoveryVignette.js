// Cyclops Separated-Side Cooperative Recovery v1.
//
// The exact Cooperative Access Reversal world is retained. The trolley first
// reaches a truthful far-side position and Mark III removes the same probe so
// the physical barrier closes between them. Recovery then has two independent
// local branches: Mark restores the existing near-side probe while the trolley
// services the existing far-side relay. Either branch may finish first and an
// interrupted branch resumes its own existing Motion playhead. Only the two
// completed world contributions expose the already-authored shared press; a
// fresh human request still opens the barrier before the trolley can return.
// Finite Move identity expresses this one authored truth table. No predicate,
// access, task, zone, synchronization, navigation or persistence runtime is
// introduced.

import {
    createCooperativeAccessReversalMapData,
    COOPERATIVE_ACCESS_REVERSAL_EVENTS,
    COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS,
    COOPERATIVE_ACCESS_REVERSAL_CLIPS,
} from './cooperativeAccessReversalVignette.js?v=separated-side-cooperative-recovery-v1-1';
import {
    COOPERATIVE_CONSEQUENCE_USE_EVENTS,
    COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS,
} from './cooperativeConsequenceUseVignette.js?v=separated-side-cooperative-recovery-v1-1';
import {
    COOPERATIVE_CALIBRATION_CLIPS,
} from './cooperativeCalibrationVignette.js?v=separated-side-cooperative-recovery-v1-1';
import {
    DRAWPLAYER_PART_TAG,
} from './drawplayerMarkIIIWorldVignette.js?v=9';
import {
    DOWNSTREAM_PARTICIPANT_CORE_ID,
    DOWNSTREAM_PARTICIPANT_LENS_ID,
    DOWNSTREAM_TARGET_CORE_ID,
    DOWNSTREAM_APPROACH_CLIP,
    DOWNSTREAM_WORK_CLIP,
} from './installedBeamDownstreamTaskVignette.js?v=separated-side-cooperative-recovery-v1-1';
import {
    BEAM_MACHINE_ID,
} from './installedBeamMachineConsequenceVignette.js?v=installed-beam-downstream-task-v1-1';
import { CALIBRATED_SAMPLE_PART_TAG } from '../calibratedSampleContent.js?v=calibrated-sample-return-v1-1';
import { BEAM_MACHINE_ACTUATOR_TAG } from '../installedBeamMachineContent.js?v=installed-beam-machine-v1-1';
import {
    FAR_SIDE_SERVICE_ACTUATOR_TAG,
    FAR_SIDE_SERVICE_TARGET_TAG,
} from '../farSideServiceContent.js?v=far-side-maintenance-v1-1';
import { OPEN_GATE_TRAVELLER_TAG } from '../openGateTravellerContent.js?v=open-gate-traversal-v1-1';

export const SEPARATED_SIDE_RECOVERY_SCENE_ID = 'cyclops-separated-side-cooperative-recovery-v1';
export const SEPARATED_SIDE_RECOVERY_NETWORK_ID = 'cyclops-separated-side-cooperative-recovery-v1';

export const SEPARATED_SIDE_RECOVERY_EVENTS = Object.freeze({
    markRestoredFirst: 'separated-side-recovery.mark.restored-first',
    trolleyApproachDuringMark: 'separated-side-recovery.trolley.approach-during-mark',
    trolleyServiceInterrupt: 'separated-side-recovery.trolley.service-interrupt',
    trolleyServiceResume: 'separated-side-recovery.trolley.service-resume',
    trolleyRestoredAfterMark: 'separated-side-recovery.trolley.restored-after-mark',
});

export const SEPARATED_SIDE_RECOVERY_MOVE_IDS = Object.freeze({
    markRestoreFirst: 'separated-side-recovery-mark-restore-first',
    markRestoredFirst: 'separated-side-recovery-mark-restored-first',

    trolleyApproachAfterMark: 'separated-side-recovery-trolley-approach-after-mark',
    trolleyApproachAfterMarkArrive: 'separated-side-recovery-trolley-approach-after-mark-arrive',
    trolleyServiceAfterMark: 'separated-side-recovery-trolley-service-after-mark',
    trolleyServiceInterrupt: 'separated-side-recovery-trolley-service-interrupt',
    trolleyServiceResume: 'separated-side-recovery-trolley-service-resume',
    trolleyRestoredAfterMark: 'separated-side-recovery-trolley-restored-after-mark',

    trolleyApproachDuringMark: 'separated-side-recovery-trolley-approach-during-mark',
    trolleyApproachDuringMarkArrive: 'separated-side-recovery-trolley-approach-during-mark-arrive',
    trolleyServiceDuringMark: 'separated-side-recovery-trolley-service-during-mark',
    trolleyRestoredDuringMark: 'separated-side-recovery-trolley-restored-during-mark',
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

function bindingByEvent(map, event) {
    const found = map.sceneDefinition.bindings.find((candidate) => candidate.event === event);
    if (!found) throw new Error(`Separated-side recovery requires Scene event: ${event}`);
    return structuredClone(found);
}

function recoveryBindings(map) {
    const event = SEPARATED_SIDE_RECOVERY_EVENTS;
    const markArrived = bindingByEvent(map, COOPERATIVE_ACCESS_REVERSAL_EVENTS.restoreArrive);
    const trolleyApproach = bindingByEvent(map, COOPERATIVE_CONSEQUENCE_USE_EVENTS.approach);
    const trolleyWorkComplete = bindingByEvent(map, COOPERATIVE_CONSEQUENCE_USE_EVENTS.workComplete);
    return [
        {
            ...markArrived,
            event: event.markRestoredFirst,
            // Mark is ready, but the far-side relay has not yet been serviced.
            // Do not present the shared machine as ready from one contribution.
            responses: markArrived.responses.filter((response) => response.motionClip !== COOPERATIVE_CALIBRATION_CLIPS.centralReady),
        },
        {
            ...trolleyApproach,
            event: event.trolleyApproachDuringMark,
            // Choosing the separated trolley while Mark is restoring commits
            // and pauses only Mark's current Motion. The existing trolley
            // approach then remains the sole travel owner.
            responses: [commit(DRAWPLAYER_PART_TAG), ...trolleyApproach.responses],
        },
        {
            event: event.trolleyServiceInterrupt,
            cooldownMs: 0,
            responses: [
                commit(FAR_SIDE_SERVICE_ACTUATOR_TAG, 'ambient'),
                motionId(DOWNSTREAM_PARTICIPANT_LENS_ID, COOPERATIVE_ACCESS_REVERSAL_CLIPS.trolleyInterrupt, { slot: 'ambient' }),
            ],
        },
        {
            event: event.trolleyServiceResume,
            cooldownMs: 0,
            responses: [motion(FAR_SIDE_SERVICE_ACTUATOR_TAG, DOWNSTREAM_WORK_CLIP, { slot: 'ambient', resume: true })],
        },
        {
            ...trolleyWorkComplete,
            event: event.trolleyRestoredAfterMark,
            responses: [
                ...trolleyWorkComplete.responses,
                motionId(`${BEAM_MACHINE_ID}--status`, COOPERATIVE_CALIBRATION_CLIPS.centralReady, { slot: 'ambient' }),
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

function sourceMove(network, sourceId, id, label, sceneEvent = null) {
    const found = network.moves.find((candidate) => candidate.id === sourceId);
    if (!found) throw new Error(`Separated-side recovery requires Move: ${sourceId}`);
    const next = structuredClone(found);
    next.id = id;
    next.label = label;
    if (sceneEvent) next.performance.sceneEvent = sceneEvent;
    return next;
}

const move = (id, label, sceneEvent, entityId, motionClipId, entry, exit, slot = 'transient') => ({
    id, label, kind: 'bounded', performance: { sceneEvent }, entry, exit,
    phaseSource: { entityId, slot, motionClipId },
    phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
});

function recoveryMoves(network) {
    const next = SEPARATED_SIDE_RECOVERY_MOVE_IDS;
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    const use = COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS;
    const event = SEPARATED_SIDE_RECOVERY_EVENTS;
    return [
        sourceMove(network, reversal.restore, next.markRestoreFirst,
            'Mark III — Restore Near-Side Probe First'),
        sourceMove(network, reversal.restoreArrive, next.markRestoredFirst,
            'Confirm Near-Side Probe Restored; Relay Still Required', event.markRestoredFirst),

        sourceMove(network, use.approach, next.trolleyApproachAfterMark,
            'Trolley — Approach Far-Side Relay After Probe Restoration'),
        sourceMove(network, use.approachArrive, next.trolleyApproachAfterMarkArrive,
            'Confirm Far-Side Relay Arrival After Probe Restoration'),
        sourceMove(network, use.work, next.trolleyServiceAfterMark,
            'Trolley — Service Far-Side Relay After Probe Restoration'),
        move(next.trolleyServiceInterrupt, 'Switch to Mark III — Pause Far-Side Relay Service',
            event.trolleyServiceInterrupt, DOWNSTREAM_PARTICIPANT_LENS_ID,
            COOPERATIVE_ACCESS_REVERSAL_CLIPS.trolleyInterrupt,
            'far-side relay service active; Mark contribution already complete',
            'relay service pauses without counting as a contribution', 'ambient'),
        sourceMove(network, use.work, next.trolleyServiceResume,
            'Return to Trolley — Resume Far-Side Relay Service', event.trolleyServiceResume),
        sourceMove(network, use.workComplete, next.trolleyRestoredAfterMark,
            'Confirm Far-Side Relay Restored; Both Sides Ready', event.trolleyRestoredAfterMark),

        sourceMove(network, use.approach, next.trolleyApproachDuringMark,
            'Switch to Trolley — Pause Mark and Approach Far-Side Relay', event.trolleyApproachDuringMark),
        sourceMove(network, use.approachArrive, next.trolleyApproachDuringMarkArrive,
            'Confirm Far-Side Arrival While Mark Waits'),
        sourceMove(network, use.work, next.trolleyServiceDuringMark,
            'Trolley — Service Far-Side Relay While Mark Waits'),
        sourceMove(network, use.workComplete, next.trolleyRestoredDuringMark,
            'Confirm Far-Side Relay Restored; Mark Still Required'),
    ];
}

function recoveryLinks() {
    const next = SEPARATED_SIDE_RECOVERY_MOVE_IDS;
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    return [
        completeLink(reversal.withdrawArrive, next.markRestoreFirst),
        completeLink(next.markRestoreFirst, next.markRestoredFirst),
        interruptLink(next.markRestoreFirst, next.trolleyApproachDuringMark),

        completeLink(next.markRestoredFirst, next.trolleyApproachAfterMark),
        completeLink(next.trolleyApproachAfterMark, next.trolleyApproachAfterMarkArrive),
        completeLink(next.trolleyApproachAfterMarkArrive, next.trolleyServiceAfterMark),
        interruptLink(next.trolleyServiceAfterMark, next.trolleyServiceInterrupt),
        completeLink(next.trolleyServiceInterrupt, next.trolleyServiceResume),
        interruptLink(next.trolleyServiceResume, next.trolleyServiceInterrupt),
        completeLink(next.trolleyServiceAfterMark, next.trolleyRestoredAfterMark),
        completeLink(next.trolleyServiceResume, next.trolleyRestoredAfterMark),
        completeLink(next.trolleyRestoredAfterMark, reversal.reopen),

        completeLink(next.trolleyApproachDuringMark, next.trolleyApproachDuringMarkArrive),
        completeLink(next.trolleyApproachDuringMarkArrive, next.trolleyServiceDuringMark),
        completeLink(next.trolleyServiceDuringMark, next.trolleyRestoredDuringMark),
        completeLink(next.trolleyRestoredDuringMark, reversal.restoreResume),
    ];
}

function routePrefix(route) {
    const closeIndex = route.moveIds.indexOf(COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS.withdrawArrive);
    if (closeIndex < 0) throw new Error(`Separated-side recovery route requires real closed-access prefix: ${route.id}`);
    return route.moveIds.slice(0, closeIndex + 1);
}

function recoveryRoutes(parentRoutes) {
    const reversalRoutes = parentRoutes.filter((route) => route.id.startsWith('cooperative-access-reversal-'));
    if (reversalRoutes.length !== 4) throw new Error('Separated-side recovery requires four preserved reversal routes');
    const retained = parentRoutes
        .filter((route) => !route.id.startsWith('cooperative-access-reversal-'))
        .map((route) => structuredClone(route));
    const next = SEPARATED_SIDE_RECOVERY_MOVE_IDS;
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    const use = COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS;
    const finish = [reversal.reopen, reversal.return, reversal.returnArrive];
    const route = (id, label, source, moveIds) => ({
        id, label, moveIds: [...routePrefix(source), ...moveIds],
    });
    return [
        ...retained,
        route('separated-side-recovery-mark-first',
            'Separated recovery — Mark first → trolley second → press → return', reversalRoutes[0], [
                next.markRestoreFirst, next.markRestoredFirst,
                next.trolleyApproachAfterMark, next.trolleyApproachAfterMarkArrive,
                next.trolleyServiceAfterMark, next.trolleyRestoredAfterMark, ...finish,
            ]),
        route('separated-side-recovery-trolley-first',
            'Separated recovery — trolley first → Mark second → press → return', reversalRoutes[1], [
                use.approach, use.approachArrive, use.work, use.workComplete,
                reversal.restore, reversal.restoreArrive, ...finish,
            ]),
        route('separated-side-recovery-mark-interrupted',
            'Separated recovery — interrupt Mark → trolley completes → Mark resumes', reversalRoutes[2], [
                next.markRestoreFirst, next.trolleyApproachDuringMark, next.trolleyApproachDuringMarkArrive,
                next.trolleyServiceDuringMark, next.trolleyRestoredDuringMark,
                reversal.restoreResume, reversal.restoreArrive, ...finish,
            ]),
        route('separated-side-recovery-trolley-interrupted',
            'Separated recovery — Mark completes → interrupt trolley → resume trolley', reversalRoutes[3], [
                next.markRestoreFirst, next.markRestoredFirst,
                next.trolleyApproachAfterMark, next.trolleyApproachAfterMarkArrive,
                next.trolleyServiceAfterMark, next.trolleyServiceInterrupt,
                next.trolleyServiceResume, next.trolleyRestoredAfterMark, ...finish,
            ]),
        route('separated-side-recovery-switch-stress',
            'Separated recovery — repeated participant switches → explicit press → interrupted return', reversalRoutes[0], [
                next.markRestoreFirst, next.trolleyApproachDuringMark, next.trolleyApproachDuringMarkArrive,
                next.trolleyServiceDuringMark, next.trolleyRestoredDuringMark,
                reversal.restoreResume, reversal.restoreInterrupt, reversal.restoreResume,
                reversal.restoreArrive, reversal.reopen,
                reversal.return, reversal.returnInterrupt, reversal.returnResume, reversal.returnArrive,
            ]),
    ];
}

const role = (id, label, targetTags, focusTags, moveIds) => ({ id, label, targetTags, focusTags, moveIds });

function recoveryRoles() {
    const next = SEPARATED_SIDE_RECOVERY_MOVE_IDS;
    return [
        role('separated-recovery-mark', 'Mark III → Restore Near-Side Probe',
            [CALIBRATED_SAMPLE_PART_TAG], [CALIBRATED_SAMPLE_PART_TAG],
            [next.markRestoreFirst, next.markRestoredFirst]),
        role('separated-recovery-trolley', 'Trolley → Approach Far-Side Recovery Relay',
            [OPEN_GATE_TRAVELLER_TAG], [OPEN_GATE_TRAVELLER_TAG],
            [next.trolleyApproachAfterMark, next.trolleyApproachDuringMark]),
        role('separated-recovery-relay', 'Far-Side Relay → Complete Local Recovery Work',
            [FAR_SIDE_SERVICE_TARGET_TAG], [FAR_SIDE_SERVICE_TARGET_TAG], [
                next.trolleyApproachAfterMarkArrive, next.trolleyServiceAfterMark,
                next.trolleyServiceResume, next.trolleyRestoredAfterMark,
                next.trolleyApproachDuringMarkArrive, next.trolleyServiceDuringMark,
                next.trolleyRestoredDuringMark,
            ]),
        role('separated-recovery-switch', 'Mark III → Hold Incomplete Far-Side Work',
            [DRAWPLAYER_PART_TAG], [DRAWPLAYER_PART_TAG], [next.trolleyServiceInterrupt]),
    ];
}

/** Build one separated-side recovery over the exact preserved reversal world. */
export function createSeparatedSideCooperativeRecoveryMapData(markIIMapData) {
    const map = createCooperativeAccessReversalMapData(markIIMapData);
    const parentNetwork = map.moveNetworkDefinition;
    const inheritedBindings = map.sceneDefinition.bindings.map((binding) => binding.event
        === COOPERATIVE_ACCESS_REVERSAL_EVENTS.withdrawArrive
        ? {
            ...binding,
            // Retire the original both-ready hold when the real probe has
            // been withdrawn and access has physically settled closed.
            responses: [
                ...binding.responses,
                motionId(`${BEAM_MACHINE_ID}--status`, COOPERATIVE_ACCESS_REVERSAL_CLIPS.withdrawArrived, { slot: 'ambient' }),
            ],
        }
        : structuredClone(binding));

    map.sceneId = SEPARATED_SIDE_RECOVERY_SCENE_ID;
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: SEPARATED_SIDE_RECOVERY_SCENE_ID,
        label: 'Cyclops Separated-Side Cooperative Recovery v1',
        map: SEPARATED_SIDE_RECOVERY_SCENE_ID,
        bindings: [...inheritedBindings, ...recoveryBindings(map)],
    };
    map.moveNetworkDefinition = {
        ...parentNetwork,
        id: SEPARATED_SIDE_RECOVERY_NETWORK_ID,
        label: 'Cyclops Separated-Side Cooperative Recovery v1 — Two Local Truths, One Shared Route',
        moves: [...parentNetwork.moves, ...recoveryMoves(parentNetwork)],
        links: [...parentNetwork.links, ...recoveryLinks()],
        routes: recoveryRoutes(parentNetwork.routes),
        directControl: {
            roles: [...parentNetwork.directControl.roles, ...recoveryRoles()],
        },
    };
    return map;
}

export const SEPARATED_SIDE_RECOVERY_PRESSURE = Object.freeze({
    finiteSeparatedReadiness: 'SUFFICIENT — 12 MOVES, 16 LINKS, 5 REPLACED ROUTES, 4 ROLES, 5 EVENTS AND 0 NEW CLIPS REMAIN EXPLICIT',
    worldConditionedAvailability: 'NOT EARNED — CURRENT COMPLETED MOVE IDENTITY REPRESENTS NEITHER, MARK-ONLY, TROLLEY-ONLY AND BOTH-READY FOR THIS CREATION',
    generalizedPredicates: 'NOT EARNED',
    participantSynchronization: 'NOT EARNED — CONTRIBUTIONS COMPLETE IN EITHER ORDER AND AT DIFFERENT TIMES',
    cooperativeTaskState: 'NOT EARNED',
    remoteInteractionSemantics: 'NOT EARNED — EACH PARTICIPANT DIRECTLY AFFECTS ONLY ITS EXISTING LOCAL WORLD OBJECT',
    zoneAreaSemantics: 'NOT EARNED — COMMITTED WORLD POSITION AND FINITE LOCAL AVAILABILITY REMAIN SUFFICIENT',
    navigation: 'NOT EARNED — EXISTING AUTHORED TRAVEL AND RETURN MOTION REMAINS SUFFICIENT',
    persistentRuntimeState: 'NOT EARNED — BOTH CONTRIBUTIONS AND ACCESS REMAIN DISPOSABLE PLAY TRUTH',
    directRoleRouteAuthoringSeam: 'RECURRING AUTHORING PRESSURE, NOT EARNED — THE TWO-BRANCH GRAPH IS DENSE BUT EXPLICIT, INSPECTABLE AND FINITE',
    runtimeArchitecture: 'NO NEW SEAM EARNED — INTERACTION, MOVE, SCENE, MOTION, SPATIAL COMMIT, MANAIC AND DOMAIN OWNERS REMAIN SUFFICIENT',
});
