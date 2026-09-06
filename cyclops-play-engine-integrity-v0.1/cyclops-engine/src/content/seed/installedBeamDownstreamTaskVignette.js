// Installed-Beam Access → Downstream Task v1.
//
// This extends the exact Installed Beam → Machine Consequence world with an
// independent inspection trolley and one far-side calibration relay. The
// trolley may cross only through the finite authored path that follows the
// real beam seating and barrier-opening cause. After it reaches the far side,
// removing the same beam closes access while the already-arrived trolley may
// still perform local work. No installed-state, condition, predicate,
// collision, navigation, task, objective or capability runtime is added.

import {
    createInstalledBeamMachineConsequenceMapData,
    INSTALLED_BEAM_MACHINE_ROUTE_ID,
    MACHINE_OPERATION_ARRIVE_MOVE_ID,
    ALIGNMENT_REMOVE_MOVE_ID,
    ALIGNMENT_REMOVE_ARRIVE_MOVE_ID,
} from './installedBeamMachineConsequenceVignette.js?v=installed-beam-downstream-task-v1-1';
import {
    OPEN_GATE_TRAVELLER_CHILDREN,
} from './openGateTraversalVignette.js?v=installed-beam-downstream-task-v1-1';
import {
    FAR_SIDE_SERVICE_CHILDREN,
} from './farSideMaintenanceVignette.js?v=installed-beam-downstream-task-v1-1';
import { ALIGNMENT_BEAM_CORE_ID } from './drawplayerTwoHandAlignmentVignette.js?v=installed-beam-machine-v1-1';
import { DRAWPLAYER_RIGHT_HAND_ID } from './drawplayerMarkIIIWorldVignette.js?v=9';
import { OPEN_GATE_TRAVELLER_TAG } from '../openGateTravellerContent.js?v=open-gate-traversal-v1-1';
import { FAR_SIDE_SERVICE_ACTUATOR_TAG } from '../farSideServiceContent.js?v=far-side-maintenance-v1-1';

export const INSTALLED_BEAM_DOWNSTREAM_SCENE_ID = 'installed-beam-access-downstream-task-v1';
export const INSTALLED_BEAM_DOWNSTREAM_NETWORK_ID = 'installed-beam-access-downstream-task-v1';
export const INSTALLED_BEAM_DOWNSTREAM_ROUTE_ID = 'installed-beam-access-downstream-task-route-v1';

export const DOWNSTREAM_PARTICIPANT_ID = 'installed-beam-inspection-trolley-1';
export const DOWNSTREAM_PARTICIPANT_DEFINITION_ID = 'installed-beam-inspection-trolley-v1';
export const DOWNSTREAM_PARTICIPANT_CORE_ID = `${DOWNSTREAM_PARTICIPANT_ID}--body`;
export const DOWNSTREAM_PARTICIPANT_LENS_ID = `${DOWNSTREAM_PARTICIPANT_ID}--lens`;
export const DOWNSTREAM_TARGET_ID = 'installed-beam-far-side-relay-1';
export const DOWNSTREAM_TARGET_DEFINITION_ID = 'installed-beam-far-side-relay-v1';
export const DOWNSTREAM_TARGET_CORE_ID = `${DOWNSTREAM_TARGET_ID}--core`;
export const DOWNSTREAM_TARGET_LENS_ID = `${DOWNSTREAM_TARGET_ID}--lens`;
export const DOWNSTREAM_TARGET_SURFACE_ID = `${DOWNSTREAM_TARGET_ID}--service-bed`;
export const DOWNSTREAM_TARGET_LIGHT_ID = `${DOWNSTREAM_TARGET_ID}--work-light`;

export const DOWNSTREAM_CROSS_EVENT = 'installed-beam.downstream.cross';
export const DOWNSTREAM_CROSS_INTERRUPT_EVENT = 'installed-beam.downstream.cross-interrupt';
export const DOWNSTREAM_CROSS_RESUME_EVENT = 'installed-beam.downstream.cross-resume';
export const DOWNSTREAM_CROSS_ARRIVE_EVENT = 'installed-beam.downstream.cross-arrive';
export const DOWNSTREAM_APPROACH_EVENT = 'installed-beam.downstream.approach';
export const DOWNSTREAM_APPROACH_ARRIVE_EVENT = 'installed-beam.downstream.approach-arrive';
export const DOWNSTREAM_WORK_EVENT = 'installed-beam.downstream.work';
export const DOWNSTREAM_WORK_COMPLETE_EVENT = 'installed-beam.downstream.work-complete';

export const DOWNSTREAM_CROSS_MOVE_ID = 'installed-beam-downstream-cross';
export const DOWNSTREAM_CROSS_INTERRUPT_MOVE_ID = 'installed-beam-downstream-cross-interrupt';
export const DOWNSTREAM_CROSS_RESUME_MOVE_ID = 'installed-beam-downstream-cross-resume';
export const DOWNSTREAM_CROSS_ARRIVE_MOVE_ID = 'installed-beam-downstream-cross-arrive';
export const DOWNSTREAM_APPROACH_MOVE_ID = 'installed-beam-downstream-approach';
export const DOWNSTREAM_APPROACH_ARRIVE_MOVE_ID = 'installed-beam-downstream-approach-arrive';
export const DOWNSTREAM_WORK_MOVE_ID = 'installed-beam-downstream-work';
export const DOWNSTREAM_WORK_COMPLETE_MOVE_ID = 'installed-beam-downstream-work-complete';

export const DOWNSTREAM_CROSS_CLIP = 'installed-beam-trolley-cross-open-access';
export const DOWNSTREAM_APPROACH_CLIP = 'installed-beam-trolley-approach-relay';
export const DOWNSTREAM_WORK_CLIP = 'installed-beam-relay-useful-calibration';
export const DOWNSTREAM_WORK_PROFILE_ID = 'installed-beam-downstream-calibration-v1';
export const DOWNSTREAM_WORK_KIND = 'installed-beam-downstream-calibration';

export const DOWNSTREAM_START_POSITION = Object.freeze({ x: 760, y: 350 });
export const DOWNSTREAM_FAR_POSITION = Object.freeze({ x: 905, y: 350 });
export const DOWNSTREAM_WORK_POSITION = Object.freeze({ x: 900, y: 300 });
export const DOWNSTREAM_TARGET_ANCHOR = Object.freeze({ x: 920, y: 205 });
export const DOWNSTREAM_CROSS_TRAVEL = Object.freeze({
    x: DOWNSTREAM_FAR_POSITION.x - DOWNSTREAM_START_POSITION.x,
    y: DOWNSTREAM_FAR_POSITION.y - DOWNSTREAM_START_POSITION.y,
});
export const DOWNSTREAM_APPROACH_TRAVEL = Object.freeze({
    x: DOWNSTREAM_WORK_POSITION.x - DOWNSTREAM_FAR_POSITION.x,
    y: DOWNSTREAM_WORK_POSITION.y - DOWNSTREAM_FAR_POSITION.y,
});

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const confirmClip = (id, label) => ({
    id, label, duration: 1, loop: false,
    tracks: [track('brightness', [k(0, 1), k(1, 1)])],
});

const CROSS_CLIP = Object.freeze({
    id: DOWNSTREAM_CROSS_CLIP,
    label: 'Installed-Beam Trolley — Cross Open Access',
    duration: 1500,
    loop: false,
    tracks: [
        track('offsetX', [k(0, 0), k(420, 38), k(980, 101), k(1500, DOWNSTREAM_CROSS_TRAVEL.x)]),
        track('offsetY', [k(0, 0), k(480, -2), k(1050, 1), k(1500, 0)]),
        track('brightness', [k(0, 1), k(760, 1.07), k(1500, 1)]),
    ],
});
const CROSS_INTERRUPT_CONFIRM_CLIP = Object.freeze(confirmClip(
    'installed-beam-trolley-cross-interrupted',
    'Installed-Beam Trolley — Crossing Interrupted',
));
const CLEAR_CONFIRM_CLIP = Object.freeze(confirmClip(
    'installed-beam-downstream-clear-confirmation',
    'Installed-Beam Downstream — Continue',
));
const APPROACH_CLIP = Object.freeze({
    id: DOWNSTREAM_APPROACH_CLIP,
    label: 'Installed-Beam Trolley — Approach Far-Side Relay',
    duration: 980,
    loop: false,
    tracks: [
        track('offsetX', [k(0, 0), k(420, -2), k(980, DOWNSTREAM_APPROACH_TRAVEL.x)]),
        track('offsetY', [k(0, 0), k(420, -18), k(980, DOWNSTREAM_APPROACH_TRAVEL.y)]),
        track('brightness', [k(0, 1), k(980, 1.04)]),
    ],
});
const WORK_CLIP = Object.freeze({
    id: DOWNSTREAM_WORK_CLIP,
    label: 'Installed-Beam Relay — Useful Calibration',
    duration: 1220,
    loop: false,
    tracks: [
        track('offsetY', [k(0, 0), k(360, -3), k(820, -7), k(1220, -9)]),
        track('rotation', [k(0, 0), k(360, 0.42), k(820, 1.06), k(1220, 1.57)]),
        track('brightness', [k(0, 1), k(340, 1.2), k(820, 1.12), k(1220, 1.07)]),
    ],
});

const motion = (targetTag, motionClip, { slot = 'transient', hold = true, resume = true } = {}) => ({
    system: 'motion', targetTag, motionClip, slot, hold, resume,
});
const motionId = (targetId, motionClip, { slot = 'ambient', hold = true, resume = false } = {}) => ({
    system: 'motion', targetId, motionClip, slot, hold, resume,
});
const commit = (targetTag, slot = 'transient') => ({
    system: 'spatial', effect: 'commit-motion-translation', targetTag, slot,
});
const workImpulse = () => ({
    system: 'manaic', effect: DOWNSTREAM_WORK_PROFILE_ID,
    positionEntity: DOWNSTREAM_TARGET_CORE_ID,
    params: { magnitude: 0.76, direction: { x: 0, y: -1 } },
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

function downstreamBindings() {
    return [
        {
            event: DOWNSTREAM_CROSS_EVENT, cooldownMs: 0,
            responses: [
                motion(OPEN_GATE_TRAVELLER_TAG, CROSS_CLIP.id, { resume: false }),
                motionId(ALIGNMENT_BEAM_CORE_ID, CLEAR_CONFIRM_CLIP.id, { slot: 'transient', hold: false }),
                motionId(DRAWPLAYER_RIGHT_HAND_ID, CLEAR_CONFIRM_CLIP.id, { slot: 'transient', hold: false }),
            ],
        },
        {
            event: DOWNSTREAM_CROSS_INTERRUPT_EVENT, cooldownMs: 0,
            responses: [
                commit(OPEN_GATE_TRAVELLER_TAG),
                motionId(DOWNSTREAM_PARTICIPANT_LENS_ID, CROSS_INTERRUPT_CONFIRM_CLIP.id),
            ],
        },
        {
            event: DOWNSTREAM_CROSS_RESUME_EVENT, cooldownMs: 0,
            responses: [
                motion(OPEN_GATE_TRAVELLER_TAG, CROSS_CLIP.id),
                motionId(DOWNSTREAM_PARTICIPANT_LENS_ID, CLEAR_CONFIRM_CLIP.id, { hold: false }),
            ],
        },
        {
            event: DOWNSTREAM_CROSS_ARRIVE_EVENT, cooldownMs: 0,
            responses: [commit(OPEN_GATE_TRAVELLER_TAG)],
        },
        {
            event: DOWNSTREAM_APPROACH_EVENT, cooldownMs: 0,
            responses: [
                motion(OPEN_GATE_TRAVELLER_TAG, APPROACH_CLIP.id, { resume: false }),
                motionId(ALIGNMENT_BEAM_CORE_ID, CLEAR_CONFIRM_CLIP.id, { slot: 'transient', hold: false }),
            ],
        },
        {
            event: DOWNSTREAM_APPROACH_ARRIVE_EVENT, cooldownMs: 0,
            responses: [commit(OPEN_GATE_TRAVELLER_TAG)],
        },
        {
            event: DOWNSTREAM_WORK_EVENT, cooldownMs: 0,
            responses: [motion(FAR_SIDE_SERVICE_ACTUATOR_TAG, WORK_CLIP.id, { slot: 'ambient', resume: false }), workImpulse()],
        },
        {
            event: DOWNSTREAM_WORK_COMPLETE_EVENT, cooldownMs: 0,
            responses: [commit(FAR_SIDE_SERVICE_ACTUATOR_TAG, 'ambient')],
        },
    ];
}

function downstreamMoves() {
    return [
        move(DOWNSTREAM_CROSS_MOVE_ID, 'Cross Beam-Opened Access', DOWNSTREAM_CROSS_EVENT,
            DOWNSTREAM_PARTICIPANT_CORE_ID, CROSS_CLIP.id,
            'same beam seated; machine operation complete; barrier open', 'ordinary trolley across the real barrier'),
        move(DOWNSTREAM_CROSS_INTERRUPT_MOVE_ID, 'Interrupt Access Crossing', DOWNSTREAM_CROSS_INTERRUPT_EVENT,
            DOWNSTREAM_PARTICIPANT_LENS_ID, CROSS_INTERRUPT_CONFIRM_CLIP.id,
            'crossing active', 'trolley committed at current passage position', 'ambient'),
        move(DOWNSTREAM_CROSS_RESUME_MOVE_ID, 'Resume Access Crossing', DOWNSTREAM_CROSS_RESUME_EVENT,
            DOWNSTREAM_PARTICIPANT_CORE_ID, CROSS_CLIP.id,
            'crossing interrupted', 'ordinary trolley across the real barrier'),
        move(DOWNSTREAM_CROSS_ARRIVE_MOVE_ID, 'Confirm Far-Side Arrival', DOWNSTREAM_CROSS_ARRIVE_EVENT,
            DOWNSTREAM_PARTICIPANT_CORE_ID, CROSS_CLIP.id,
            'crossing complete', 'trolley truthfully committed far-side'),
        move(DOWNSTREAM_APPROACH_MOVE_ID, 'Approach Far-Side Relay', DOWNSTREAM_APPROACH_EVENT,
            DOWNSTREAM_PARTICIPANT_CORE_ID, APPROACH_CLIP.id,
            'trolley far-side; barrier may be closed behind it', 'trolley beside dormant relay'),
        move(DOWNSTREAM_APPROACH_ARRIVE_MOVE_ID, 'Confirm Relay Arrival', DOWNSTREAM_APPROACH_ARRIVE_EVENT,
            DOWNSTREAM_PARTICIPANT_CORE_ID, APPROACH_CLIP.id,
            'approach complete', 'arrival recorded; useful work still requires explicit intent'),
        move(DOWNSTREAM_WORK_MOVE_ID, 'Calibrate Far-Side Relay', DOWNSTREAM_WORK_EVENT,
            DOWNSTREAM_TARGET_CORE_ID, WORK_CLIP.id,
            'arrival alone changes nothing; explicit work requested', 'ordinary relay calibrated', 'ambient'),
        move(DOWNSTREAM_WORK_COMPLETE_MOVE_ID, 'Confirm Downstream Work', DOWNSTREAM_WORK_COMPLETE_EVENT,
            DOWNSTREAM_TARGET_CORE_ID, WORK_CLIP.id,
            'calibration motion complete', 'useful far-side work committed', 'ambient'),
    ];
}

function participantEntities() {
    return OPEN_GATE_TRAVELLER_CHILDREN.map((child) => ({
        definition: child.definition,
        id: `${DOWNSTREAM_PARTICIPANT_ID}--${child.key}`,
        position: {
            x: DOWNSTREAM_START_POSITION.x + child.offset.x,
            y: DOWNSTREAM_START_POSITION.y + child.offset.y,
        },
        initialState: child.initialState,
    }));
}

function targetChildren() {
    return FAR_SIDE_SERVICE_CHILDREN.map((child) => {
        const next = structuredClone(child);
        if (next.key === 'service-bed') {
            next.params.manaicSurfaceResponse.id = `${DOWNSTREAM_TARGET_SURFACE_ID}:calibration-v1`;
            next.params.manaicSurfaceResponse.kinds = [DOWNSTREAM_WORK_KIND];
        }
        if (next.key === 'work-light') {
            next.params.manaicLightResponse.id = `${DOWNSTREAM_TARGET_LIGHT_ID}:calibration-v1`;
            next.params.manaicLightResponse.kinds = [DOWNSTREAM_WORK_KIND];
        }
        return next;
    });
}

function targetEntities(children) {
    return children.map((child) => ({
        definition: child.definition,
        id: `${DOWNSTREAM_TARGET_ID}--${child.key}`,
        position: {
            x: DOWNSTREAM_TARGET_ANCHOR.x + child.offset.x,
            y: DOWNSTREAM_TARGET_ANCHOR.y + child.offset.y,
        },
        initialState: child.initialState,
        ...(child.params ? { params: structuredClone(child.params) } : {}),
    }));
}

/** Build one portable creation over the exact installed-beam world. */
export function createInstalledBeamDownstreamTaskMapData(markIIMapData) {
    const map = createInstalledBeamMachineConsequenceMapData(markIIMapData);
    const parentRoute = map.moveNetworkDefinition.routes
        .find((route) => route.id === INSTALLED_BEAM_MACHINE_ROUTE_ID);
    const openIndex = parentRoute?.moveIds.indexOf(MACHINE_OPERATION_ARRIVE_MOVE_ID) ?? -1;
    if (openIndex < 0) throw new Error('Downstream task requires the canonical installed-beam open-access route');

    const targetChildrenList = targetChildren();
    map.sceneId = INSTALLED_BEAM_DOWNSTREAM_SCENE_ID;
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: INSTALLED_BEAM_DOWNSTREAM_SCENE_ID,
        label: 'Installed-Beam Access → Downstream Task v1',
        map: INSTALLED_BEAM_DOWNSTREAM_SCENE_ID,
        bindings: [...map.sceneDefinition.bindings, ...downstreamBindings()],
    };
    map.entities.push(...participantEntities(), ...targetEntities(targetChildrenList));
    map.compoundDefinitions.push(
        {
            id: DOWNSTREAM_PARTICIPANT_DEFINITION_ID,
            label: 'Installed-Beam Access Inspection Trolley',
            children: structuredClone(OPEN_GATE_TRAVELLER_CHILDREN),
        },
        {
            id: DOWNSTREAM_TARGET_DEFINITION_ID,
            label: 'Installed-Beam Far-Side Calibration Relay',
            children: structuredClone(targetChildrenList),
        },
    );
    map.compounds.push(
        {
            id: DOWNSTREAM_PARTICIPANT_ID,
            definitionId: DOWNSTREAM_PARTICIPANT_DEFINITION_ID,
            anchor: { ...DOWNSTREAM_START_POSITION },
            childIds: OPEN_GATE_TRAVELLER_CHILDREN.map((child) => `${DOWNSTREAM_PARTICIPANT_ID}--${child.key}`),
        },
        {
            id: DOWNSTREAM_TARGET_ID,
            definitionId: DOWNSTREAM_TARGET_DEFINITION_ID,
            anchor: { ...DOWNSTREAM_TARGET_ANCHOR },
            childIds: targetChildrenList.map((child) => `${DOWNSTREAM_TARGET_ID}--${child.key}`),
        },
    );
    map.motionClips.push(
        structuredClone(CROSS_CLIP), structuredClone(CROSS_INTERRUPT_CONFIRM_CLIP),
        structuredClone(CLEAR_CONFIRM_CLIP), structuredClone(APPROACH_CLIP),
        structuredClone(WORK_CLIP),
    );
    map.particleDefinitions.push({
        id: 'installed-beam-downstream-calibration-trace',
        label: 'Installed-Beam Downstream Relay — restrained calibration trace',
        space: 'world', shape: 'point', shapeSize: { width: 0, height: 0 },
        screenArea: { x: 0, y: 0, width: 1, height: 0.05 },
        emission: { mode: 'burst', rate: 8, burstCount: 5 }, previewSeed: null,
        maxParticles: 5, lifetimeMs: [220, 420], speed: [14, 32], angleDeg: [-145, -35],
        size: [1, 1.8], gravity: { x: 0, y: 42 }, visualDepth: 7, depthJitter: 0,
        color: { base: 'cyan', influence: { saturation: -0.28, lightness: 0.07 } },
        opacityStops: [{ t: 0, value: 0.62 }, { t: 1, value: 0 }],
        scaleStops: [{ t: 0, value: 1 }, { t: 1, value: 0.5 }],
        emissive: true, blend: 'additive', renderShape: 'circle', assetId: null,
    });
    map.manaicDefinition.impulseProfiles.push({
        id: DOWNSTREAM_WORK_PROFILE_ID,
        kind: DOWNSTREAM_WORK_KIND,
        magnitudeScale: 1,
        radius: 210,
        deliveryMode: 'instant',
    });
    map.manaicDefinition.particleResponses.push({
        id: 'installed-beam-downstream-calibration-particles-v1',
        kind: DOWNSTREAM_WORK_KIND,
        definitionId: 'installed-beam-downstream-calibration-trace',
        speedScale: 0.1,
        enabled: true,
    });

    const moves = downstreamMoves();
    const existing = map.moveNetworkDefinition;
    map.moveNetworkDefinition = {
        ...existing,
        id: INSTALLED_BEAM_DOWNSTREAM_NETWORK_ID,
        label: 'Installed-Beam Access → Downstream Task v1',
        subject: { compoundId: DOWNSTREAM_PARTICIPANT_ID },
        moves: [...moves, ...existing.moves],
        links: [
            ...existing.links,
            completeLink(MACHINE_OPERATION_ARRIVE_MOVE_ID, DOWNSTREAM_CROSS_MOVE_ID),
            interruptLink(DOWNSTREAM_CROSS_MOVE_ID, DOWNSTREAM_CROSS_INTERRUPT_MOVE_ID),
            completeLink(DOWNSTREAM_CROSS_INTERRUPT_MOVE_ID, DOWNSTREAM_CROSS_RESUME_MOVE_ID),
            interruptLink(DOWNSTREAM_CROSS_RESUME_MOVE_ID, DOWNSTREAM_CROSS_INTERRUPT_MOVE_ID),
            completeLink(DOWNSTREAM_CROSS_MOVE_ID, DOWNSTREAM_CROSS_ARRIVE_MOVE_ID),
            completeLink(DOWNSTREAM_CROSS_RESUME_MOVE_ID, DOWNSTREAM_CROSS_ARRIVE_MOVE_ID),
            completeLink(DOWNSTREAM_CROSS_ARRIVE_MOVE_ID, ALIGNMENT_REMOVE_MOVE_ID),
            completeLink(ALIGNMENT_REMOVE_ARRIVE_MOVE_ID, DOWNSTREAM_APPROACH_MOVE_ID),
            completeLink(DOWNSTREAM_APPROACH_MOVE_ID, DOWNSTREAM_APPROACH_ARRIVE_MOVE_ID),
            completeLink(DOWNSTREAM_APPROACH_ARRIVE_MOVE_ID, DOWNSTREAM_WORK_MOVE_ID),
            completeLink(DOWNSTREAM_WORK_MOVE_ID, DOWNSTREAM_WORK_COMPLETE_MOVE_ID),
        ],
        routes: [{
            id: INSTALLED_BEAM_DOWNSTREAM_ROUTE_ID,
            label: 'Install beam → open access → cross → close access → useful work',
            moveIds: [
                ...parentRoute.moveIds.slice(0, openIndex + 1)
                    .filter((moveId) => !moveId.includes('-interrupt') && !moveId.includes('-resume')),
                DOWNSTREAM_CROSS_MOVE_ID,
                DOWNSTREAM_CROSS_ARRIVE_MOVE_ID,
                ALIGNMENT_REMOVE_MOVE_ID,
                ALIGNMENT_REMOVE_ARRIVE_MOVE_ID,
                DOWNSTREAM_APPROACH_MOVE_ID,
                DOWNSTREAM_APPROACH_ARRIVE_MOVE_ID,
                DOWNSTREAM_WORK_MOVE_ID,
                DOWNSTREAM_WORK_COMPLETE_MOVE_ID,
            ],
        }],
    };
    return map;
}

export const getDownstreamParticipantPartIds = () =>
    OPEN_GATE_TRAVELLER_CHILDREN.map((child) => `${DOWNSTREAM_PARTICIPANT_ID}--${child.key}`);

export const getDownstreamTargetPartIds = () =>
    FAR_SIDE_SERVICE_CHILDREN.map((child) => `${DOWNSTREAM_TARGET_ID}--${child.key}`);

export const getDownstreamTargetActuatorPartIds = () =>
    FAR_SIDE_SERVICE_CHILDREN
        .filter((child) => ['far-side-relay-core', 'far-side-relay-vane'].includes(child.definition))
        .map((child) => `${DOWNSTREAM_TARGET_ID}--${child.key}`);

export const INSTALLED_BEAM_DOWNSTREAM_PRESSURE = Object.freeze({
    generalizedInstalledStateSemantics: 'NOT EARNED',
    worldConditionedAvailability: 'NOT EARNED',
    predicateRequirementLanguage: 'NOT EARNED',
    collision: 'NOT EARNED',
    navigationPathfinding: 'NOT EARNED',
    capabilitySemantics: 'NOT EARNED',
    questObjectiveSemantics: 'NOT EARNED',
    persistentWorldStateBeyondPlay: 'NOT EARNED',
});
