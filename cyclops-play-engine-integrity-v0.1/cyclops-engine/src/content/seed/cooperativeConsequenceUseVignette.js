// Cyclops Cooperative Consequence Use v1 — shared work enables downstream action.
//
// The exact Cooperative Calibration world is retained. Mark III seats the
// existing probe and the trolley regulates the existing Zone B mechanism in
// either order. The existing shared press must then be explicitly operated.
// Only after that real barrier-opening Move completes may the same ordinary
// trolley cross, approach the existing far-side relay, and explicitly perform
// its already-authored useful calibration. The continuation reuses existing
// Scene events, Motion clips, Spatial Commit, Manaic and domain responses. No
// cooperative state, condition, objective, navigation, capability, persistent
// PLAY truth, or direct-route authoring runtime is introduced.

import {
    createCooperativeCalibrationMapData,
    COOPERATIVE_CALIBRATION_MOVE_IDS,
} from './cooperativeCalibrationVignette.js?v=cooperative-consequence-use-v1-1';
import {
    DOWNSTREAM_PARTICIPANT_CORE_ID,
    DOWNSTREAM_PARTICIPANT_LENS_ID,
    DOWNSTREAM_TARGET_CORE_ID,
    DOWNSTREAM_CROSS_EVENT,
    DOWNSTREAM_CROSS_INTERRUPT_EVENT,
    DOWNSTREAM_CROSS_RESUME_EVENT,
    DOWNSTREAM_CROSS_ARRIVE_EVENT,
    DOWNSTREAM_APPROACH_EVENT,
    DOWNSTREAM_APPROACH_ARRIVE_EVENT,
    DOWNSTREAM_WORK_EVENT,
    DOWNSTREAM_WORK_COMPLETE_EVENT,
    DOWNSTREAM_CROSS_MOVE_ID,
    DOWNSTREAM_CROSS_INTERRUPT_MOVE_ID,
    DOWNSTREAM_CROSS_RESUME_MOVE_ID,
    DOWNSTREAM_CROSS_ARRIVE_MOVE_ID,
    DOWNSTREAM_APPROACH_MOVE_ID,
    DOWNSTREAM_APPROACH_ARRIVE_MOVE_ID,
    DOWNSTREAM_WORK_MOVE_ID,
    DOWNSTREAM_WORK_COMPLETE_MOVE_ID,
    DOWNSTREAM_CROSS_CLIP,
    DOWNSTREAM_APPROACH_CLIP,
    DOWNSTREAM_WORK_CLIP,
} from './installedBeamDownstreamTaskVignette.js?v=cooperative-consequence-use-v1-1';
import { DRAWPLAYER_PART_TAG } from './drawplayerMarkIIIWorldVignette.js?v=9';
import { OPEN_GATE_TRAVELLER_TAG } from '../openGateTravellerContent.js?v=open-gate-traversal-v1-1';
import { FAR_SIDE_SERVICE_TARGET_TAG } from '../farSideServiceContent.js?v=far-side-maintenance-v1-1';

export const COOPERATIVE_CONSEQUENCE_USE_SCENE_ID = 'cyclops-cooperative-consequence-use-v1';
export const COOPERATIVE_CONSEQUENCE_USE_NETWORK_ID = 'cyclops-cooperative-consequence-use-v1';

export const COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS = Object.freeze({
    cross: DOWNSTREAM_CROSS_MOVE_ID,
    crossInterrupt: DOWNSTREAM_CROSS_INTERRUPT_MOVE_ID,
    crossResume: DOWNSTREAM_CROSS_RESUME_MOVE_ID,
    crossArrive: DOWNSTREAM_CROSS_ARRIVE_MOVE_ID,
    approach: DOWNSTREAM_APPROACH_MOVE_ID,
    approachArrive: DOWNSTREAM_APPROACH_ARRIVE_MOVE_ID,
    work: DOWNSTREAM_WORK_MOVE_ID,
    workComplete: DOWNSTREAM_WORK_COMPLETE_MOVE_ID,
});

export const COOPERATIVE_CONSEQUENCE_USE_EVENTS = Object.freeze({
    cross: DOWNSTREAM_CROSS_EVENT,
    crossInterrupt: DOWNSTREAM_CROSS_INTERRUPT_EVENT,
    crossResume: DOWNSTREAM_CROSS_RESUME_EVENT,
    crossArrive: DOWNSTREAM_CROSS_ARRIVE_EVENT,
    approach: DOWNSTREAM_APPROACH_EVENT,
    approachArrive: DOWNSTREAM_APPROACH_ARRIVE_EVENT,
    work: DOWNSTREAM_WORK_EVENT,
    workComplete: DOWNSTREAM_WORK_COMPLETE_EVENT,
});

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

function consequenceMoves() {
    return [
        move(DOWNSTREAM_CROSS_MOVE_ID, 'Use Cooperatively Opened Access', DOWNSTREAM_CROSS_EVENT,
            DOWNSTREAM_PARTICIPANT_CORE_ID, DOWNSTREAM_CROSS_CLIP,
            'both contributions and explicit shared press operation complete; barrier visibly open',
            'ordinary trolley traverses the opened world route'),
        move(DOWNSTREAM_CROSS_INTERRUPT_MOVE_ID, 'Interrupt Open-Access Traversal', DOWNSTREAM_CROSS_INTERRUPT_EVENT,
            DOWNSTREAM_PARTICIPANT_LENS_ID, 'installed-beam-trolley-cross-interrupted',
            'crossing active; switching control does not imply arrival',
            'trolley commits at its current passage position', 'ambient'),
        move(DOWNSTREAM_CROSS_RESUME_MOVE_ID, 'Resume Open-Access Traversal', DOWNSTREAM_CROSS_RESUME_EVENT,
            DOWNSTREAM_PARTICIPANT_CORE_ID, DOWNSTREAM_CROSS_CLIP,
            'same trolley journey paused at truthful World position',
            'ordinary trolley completes the opened route'),
        move(DOWNSTREAM_CROSS_ARRIVE_MOVE_ID, 'Confirm Downstream Arrival', DOWNSTREAM_CROSS_ARRIVE_EVENT,
            DOWNSTREAM_PARTICIPANT_CORE_ID, DOWNSTREAM_CROSS_CLIP,
            'crossing motion complete', 'trolley position truthfully committed beyond the barrier'),
        move(DOWNSTREAM_APPROACH_MOVE_ID, 'Approach Existing Far-Side Relay', DOWNSTREAM_APPROACH_EVENT,
            DOWNSTREAM_PARTICIPANT_CORE_ID, DOWNSTREAM_APPROACH_CLIP,
            'trolley is beyond opened access; work remains unrequested',
            'trolley arrives beside the existing relay'),
        move(DOWNSTREAM_APPROACH_ARRIVE_MOVE_ID, 'Confirm Relay Arrival', DOWNSTREAM_APPROACH_ARRIVE_EVENT,
            DOWNSTREAM_PARTICIPANT_CORE_ID, DOWNSTREAM_APPROACH_CLIP,
            'approach motion complete', 'arrival committed; target remains unchanged'),
        move(DOWNSTREAM_WORK_MOVE_ID, 'Perform Useful Far-Side Calibration', DOWNSTREAM_WORK_EVENT,
            DOWNSTREAM_TARGET_CORE_ID, DOWNSTREAM_WORK_CLIP,
            'opened access and arrival alone do not perform work',
            'existing relay answers explicit useful calibration', 'ambient'),
        move(DOWNSTREAM_WORK_COMPLETE_MOVE_ID, 'Confirm Useful Downstream Work', DOWNSTREAM_WORK_COMPLETE_EVENT,
            DOWNSTREAM_TARGET_CORE_ID, DOWNSTREAM_WORK_CLIP,
            'relay calibration motion complete',
            'ordinary downstream work is visibly committed', 'ambient'),
    ];
}

function consequenceLinks() {
    const id = COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS;
    return [
        completeLink(COOPERATIVE_CALIBRATION_MOVE_IDS.finalOperate, id.cross),
        interruptLink(id.cross, id.crossInterrupt),
        completeLink(id.crossInterrupt, id.crossResume),
        interruptLink(id.crossResume, id.crossInterrupt),
        completeLink(id.cross, id.crossArrive),
        completeLink(id.crossResume, id.crossArrive),
        completeLink(id.crossArrive, id.approach),
        completeLink(id.approach, id.approachArrive),
        completeLink(id.approachArrive, id.work),
        completeLink(id.work, id.workComplete),
    ];
}

function extendedRoutes(parentRoutes) {
    const id = COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS;
    const finish = [id.cross, id.crossArrive, id.approach, id.approachArrive, id.work, id.workComplete];
    return parentRoutes.map((route, index) => ({
        id: `cooperative-consequence-use-${index + 1}`,
        label: `${route.label} → enter opened world → useful relay work`,
        moveIds: [
            ...route.moveIds,
            ...(index === 2 ? [id.cross, id.crossInterrupt, id.crossResume, ...finish.slice(1)] : finish),
        ],
    }));
}

const role = (id, label, targetTags, focusTags, moveIds) => ({ id, label, targetTags, focusTags, moveIds });

function consequenceRoles() {
    const id = COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS;
    return [
        role('cooperative-use-trolley-traverse', 'Trolley → Use Opened Access',
            [OPEN_GATE_TRAVELLER_TAG], [OPEN_GATE_TRAVELLER_TAG],
            [id.cross, id.crossResume, id.crossArrive, id.approach]),
        role('cooperative-use-mark-interrupt', 'Mark III → Hold Trolley Passage',
            [DRAWPLAYER_PART_TAG], [DRAWPLAYER_PART_TAG], [id.crossInterrupt]),
        role('cooperative-use-far-side-work', 'Far-Side Relay → Useful Calibration',
            [FAR_SIDE_SERVICE_TARGET_TAG], [FAR_SIDE_SERVICE_TARGET_TAG],
            [id.approachArrive, id.work, id.workComplete]),
    ];
}

/** Build one downstream-use creation over the exact cooperative world. */
export function createCooperativeConsequenceUseMapData(markIIMapData) {
    const map = createCooperativeCalibrationMapData(markIIMapData);
    const parentNetwork = map.moveNetworkDefinition;
    const parentBindings = map.sceneDefinition.bindings;

    for (const event of Object.values(COOPERATIVE_CONSEQUENCE_USE_EVENTS)) {
        if (!parentBindings.some((binding) => binding.event === event)) {
            throw new Error(`Cooperative consequence use requires existing Scene event: ${event}`);
        }
    }

    map.sceneId = COOPERATIVE_CONSEQUENCE_USE_SCENE_ID;
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: COOPERATIVE_CONSEQUENCE_USE_SCENE_ID,
        label: 'Cyclops Cooperative Consequence Use v1 — Shared Work Opens Useful World',
        map: COOPERATIVE_CONSEQUENCE_USE_SCENE_ID,
        // Existing owners already express every downstream action.
        bindings: parentBindings,
    };
    map.moveNetworkDefinition = {
        ...parentNetwork,
        id: COOPERATIVE_CONSEQUENCE_USE_NETWORK_ID,
        label: 'Cyclops Cooperative Consequence Use v1 — Opened World Continuation',
        moves: [...parentNetwork.moves, ...consequenceMoves()],
        links: [...parentNetwork.links, ...consequenceLinks()],
        routes: [...parentNetwork.routes, ...extendedRoutes(parentNetwork.routes)],
        directControl: {
            roles: [...parentNetwork.directControl.roles, ...consequenceRoles()],
        },
    };
    return map;
}

export const COOPERATIVE_CONSEQUENCE_USE_PRESSURE = Object.freeze({
    finiteCooperativeConsequenceUse: 'SUFFICIENT — 8 REUSED MOVES, 10 LINKS, 4 ROUTES, 3 ROLES AND 0 NEW SCENE EVENTS REMAIN EXPLICIT',
    worldConditionedAvailability: 'NOT EARNED — COMPLETED SHARED-PRESS MOVE IDENTITY GATES THE ONE DOWNSTREAM CONTINUATION',
    generalizedPredicates: 'NOT EARNED',
    cooperativeTaskState: 'NOT EARNED',
    objectives: 'NOT EARNED',
    navigation: 'NOT EARNED — ONE AUTHORED MOTION PATH REMAINS SUFFICIENT',
    capabilitySemantics: 'NOT EARNED',
    persistentWorldState: 'NOT EARNED — PLAY CONSEQUENCE REMAINS TRANSIENT AND STOP-CLEAN',
    directRoleRouteAuthoringSeam: 'NOT EARNED — SOURCE AUTHORING IS VERBOSE BUT THE FINITE CONTINUATION REMAINS READABLE',
    moveObservationIdentity: 'EARNED AND CLOSED — COMPLETED HELD MOTION MAY NOT REPLACE THE ACCEPTED MOVE; GENUINELY LIVE EXTERNAL MOTION REMAINS OBSERVABLE',
    authoring: 'RECURRING DENSE SOURCE AUTHORING PRESSURE — NON-BLOCKING; REUSE AVOIDED NEW CONTENT AND RUNTIME OWNERSHIP',
});
