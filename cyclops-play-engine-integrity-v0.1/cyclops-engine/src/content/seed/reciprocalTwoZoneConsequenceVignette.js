// Cyclops Reciprocal Two-Zone Consequence v1 — world reactivity.
//
// This creation keeps the exact Two-Zone Field Service place and changes only
// its finite authored Move/Scene composition. Completing Zone A first deploys
// a visible manual guide at Zone B, making Mark III the legitimate finisher.
// Completing Zone B first releases a visible sensor cradle at Zone A, making
// the ordinary trolley the legitimate finisher. The Move Network owns those
// bounded alternatives; Scene/Motion/Manaic and their existing domain owners
// perform the world response. There is no predicate, capability, objective,
// participant, navigation, task, or persistent PLAY-state runtime.

import {
    createTwoZoneFieldServiceMapData,
    FIELD_SERVICE_MOVE_IDS,
    FIELD_SERVICE_POSITIONS,
} from './twoZoneFieldServiceVignette.js?v=reciprocal-two-zone-v1-1';
import {
    DRAWPLAYER_CORE_ID,
    DRAWPLAYER_PART_TAG,
} from './drawplayerMarkIIIWorldVignette.js?v=9';
import {
    ALIGNMENT_FIXTURE_LIGHT_ID,
} from './drawplayerTwoHandAlignmentVignette.js?v=direct-control-workshop-v1-1';
import {
    DOWNSTREAM_PARTICIPANT_CORE_ID,
    DOWNSTREAM_TARGET_LENS_ID,
} from './installedBeamDownstreamTaskVignette.js?v=direct-control-workshop-v1-1';
import { ALIGNMENT_FIXTURE_PART_TAG } from '../drawplayerAlignmentContent.js?v=two-hand-alignment-v1-1';
import { OPEN_GATE_TRAVELLER_TAG } from '../openGateTravellerContent.js?v=open-gate-traversal-v1-1';
import { FAR_SIDE_SERVICE_TARGET_TAG } from '../farSideServiceContent.js?v=far-side-maintenance-v1-1';

export const RECIPROCAL_TWO_ZONE_SCENE_ID = 'cyclops-reciprocal-two-zone-consequence-v1';
export const RECIPROCAL_TWO_ZONE_NETWORK_ID = 'cyclops-reciprocal-two-zone-consequence-v1';

export const RECIPROCAL_MOVE_IDS = Object.freeze({
    ...FIELD_SERVICE_MOVE_IDS,
    markAtoBTravel: 'reciprocal-mark-zone-a-to-zone-b-travel',
    trolleyBtoATravel: 'reciprocal-trolley-zone-b-to-zone-a-travel',
});

export const RECIPROCAL_EVENTS = Object.freeze({
    markAFirst: 'reciprocal.zone-a.first.mark.service',
    trolleyAFirst: 'reciprocal.zone-a.first.trolley.service',
    markBFirst: 'reciprocal.zone-b.first.mark.service',
    trolleyBFirst: 'reciprocal.zone-b.first.trolley.service',
    trolleyBDetour: 'reciprocal.zone-b.first.trolley.detour-service',
    markAtoBTravel: 'reciprocal.mark.zone-a-to-zone-b.travel',
    trolleyBtoATravel: 'reciprocal.trolley.zone-b-to-zone-a.travel',
});

export const ZONE_B_MANUAL_GUIDE_CLIP_ID = 'reciprocal-zone-b-manual-guide-deploy';
export const ZONE_A_SENSOR_CRADLE_CLIP_ID = 'reciprocal-zone-a-sensor-cradle-release';

const GROUPS = Object.freeze([
    { key: 'core', tag: 'drawplayer-mark-i-core-line', gait: 0.015 },
    { key: 'left-leg', tag: 'drawplayer-mark-i-left-leg', gait: -0.18 },
    { key: 'right-leg', tag: 'drawplayer-mark-i-right-leg', gait: 0.18 },
    { key: 'left-arm', tag: 'drawplayer-mark-i-left-arm', gait: 0.085 },
    { key: 'right-arm', tag: 'drawplayer-mark-i-right-arm', gait: -0.085 },
]);

const CROSS_TRAVELS = Object.freeze({
    markAtoB: Object.freeze({
        key: 'mark-zone-a-to-zone-b', actor: 'mark',
        from: FIELD_SERVICE_POSITIONS.markA, to: FIELD_SERVICE_POSITIONS.markB,
        duration: 1760, event: RECIPROCAL_EVENTS.markAtoBTravel,
    }),
    trolleyBtoA: Object.freeze({
        key: 'trolley-zone-b-to-zone-a', actor: 'trolley',
        from: FIELD_SERVICE_POSITIONS.trolleyB, to: FIELD_SERVICE_POSITIONS.trolleyA,
        duration: 1720, event: RECIPROCAL_EVENTS.trolleyBtoATravel,
    }),
});

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const crossClipId = (travel, group = null) => `reciprocal-${travel.key}${group ? `-${group.key}` : ''}`;

function markCrossClip(travel, group) {
    const x = travel.to.x - travel.from.x;
    const y = travel.to.y - travel.from.y;
    const d = travel.duration;
    return {
        id: crossClipId(travel, group),
        label: `Reciprocal Two-Zone — ${travel.key} / ${group.key}`,
        duration: d,
        loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(d * 0.3, x * 0.23), k(d * 0.7, x * 0.72), k(d, x)]),
            track('offsetY', [k(0, 0), k(d * 0.34, y - 3), k(d * 0.72, y + 1), k(d, y)]),
            track('rotation', [k(0, 0), k(d * 0.28, group.gait), k(d * 0.64, -group.gait), k(d, 0)]),
        ],
    };
}

function trolleyCrossClip(travel) {
    const x = travel.to.x - travel.from.x;
    const y = travel.to.y - travel.from.y;
    const d = travel.duration;
    return {
        id: crossClipId(travel),
        label: `Reciprocal Two-Zone — ${travel.key}`,
        duration: d,
        loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(d * 0.31, x * 0.24), k(d * 0.7, x * 0.74), k(d, x)]),
            track('offsetY', [k(0, 0), k(d * 0.32, y * 0.23 - 2), k(d * 0.72, y * 0.76 + 1), k(d, y)]),
            track('brightness', [k(0, 1), k(d * 0.45, 1.07), k(d, 1)]),
        ],
    };
}

const ZONE_B_MANUAL_GUIDE_CLIP = Object.freeze({
    id: ZONE_B_MANUAL_GUIDE_CLIP_ID,
    label: 'Zone A consequence — deploy Zone B manual guide',
    duration: 880,
    loop: false,
    tracks: [
        track('offsetY', [k(0, 0), k(360, -13), k(880, -10)]),
        track('rotation', [k(0, 0), k(420, 0.34), k(880, 0.29)]),
        track('brightness', [k(0, 1), k(350, 1.27), k(880, 1.09)]),
    ],
});

const ZONE_A_SENSOR_CRADLE_CLIP = Object.freeze({
    id: ZONE_A_SENSOR_CRADLE_CLIP_ID,
    label: 'Zone B consequence — release Zone A sensor cradle',
    duration: 900,
    loop: false,
    tracks: [
        track('offsetX', [k(0, 0), k(370, 10), k(900, 7)]),
        track('scale', [k(0, 1), k(390, 1.2), k(900, 1.12)]),
        track('brightness', [k(0, 1), k(330, 1.3), k(900, 1.1)]),
    ],
});

const motion = (targetTag, motionClip, options = {}) => ({
    system: 'motion', targetTag, motionClip, slot: 'transient', hold: true, resume: true, ...options,
});
const motionId = (targetId, motionClip, options = {}) => ({
    system: 'motion', targetId, motionClip, slot: 'ambient', hold: true, resume: false, ...options,
});
const commit = (targetTag) => ({
    system: 'spatial', effect: 'commit-motion-translation', targetTag, slot: 'transient',
});

function crossTravelResponses(travel) {
    const otherTag = travel.actor === 'mark' ? OPEN_GATE_TRAVELLER_TAG : DRAWPLAYER_PART_TAG;
    return [
        commit(otherTag),
        ...(travel.actor === 'mark'
            ? GROUPS.map((group) => motion(group.tag, crossClipId(travel, group), { resume: false }))
            : [motion(OPEN_GATE_TRAVELLER_TAG, crossClipId(travel), { resume: false })]),
    ];
}

function crossTravelMove(id, travel, label) {
    return {
        id,
        label,
        kind: 'bounded',
        performance: { sceneEvent: travel.event },
        entry: `${travel.actor} leaves the first successfully serviced zone`,
        exit: `${travel.actor} arrives through the newly legitimate ${travel.zone ?? 'reciprocal'} path`,
        phaseSource: {
            entityId: travel.actor === 'mark' ? DRAWPLAYER_CORE_ID : DOWNSTREAM_PARTICIPANT_CORE_ID,
            slot: 'transient',
            motionClipId: travel.actor === 'mark' ? crossClipId(travel, GROUPS[0]) : crossClipId(travel),
        },
        phaseWindow: { entryEnd: 0.18, exitStart: 0.84 },
    };
}

const completeOnly = Object.freeze({ entering: 'invalid', active: 'invalid', exiting: 'invalid', complete: 'clean' });
const completeLink = (from, to) => ({ from, to, compatibility: 'clean', phaseCompatibility: { ...completeOnly } });
const interruptLink = (from, to) => ({
    from, to, compatibility: 'workable',
    phaseCompatibility: { entering: 'workable', active: 'workable', exiting: 'workable', complete: 'invalid' },
});
const unrestrictedLink = (from, to) => ({ from, to, compatibility: 'clean' });

function moveById(network, moveId) {
    const move = network.moves.find((candidate) => candidate.id === moveId);
    if (!move) throw new Error(`Reciprocal two-zone creation requires Move: ${moveId}`);
    return structuredClone(move);
}

function bindingByEvent(map, event) {
    const binding = map.sceneDefinition.bindings.find((candidate) => candidate.event === event);
    if (!binding) throw new Error(`Reciprocal two-zone creation requires Scene event: ${event}`);
    return structuredClone(binding);
}

function retimeAuthoredClips(map, prefix, scale) {
    for (const clip of map.motionClips.filter((candidate) => candidate.id.startsWith(prefix))) {
        clip.duration *= scale;
        for (const authoredTrack of clip.tracks ?? []) {
            for (const keyframe of authoredTrack.keyframes ?? []) keyframe.t *= scale;
        }
    }
}

function firstServiceMove(network, moveId, event, label) {
    const move = moveById(network, moveId);
    move.label = label;
    move.performance.sceneEvent = event;
    move.exit = 'successful service changes the other zone and its legitimate handling path';
    return move;
}

function firstServiceBinding(map, sourceEvent, event, consequence) {
    const binding = bindingByEvent(map, sourceEvent);
    binding.event = event;
    binding.responses.push(consequence);
    return binding;
}

function role(id, label, targetTags, focusTags, moveIds) {
    return { id, label, targetTags, focusTags, moveIds };
}

function reciprocalRoles(id) {
    const markA = [id.markAFirstTravel, id.markAFirstService];
    const markB = [id.markBFirstTravel, id.markBFirstService, id.markBSecondTravel, id.markAtoBTravel, id.markBFinalService];
    const trolleyA = [id.trolleyAFirstTravel, id.trolleyAFirstService, id.trolleyASecondTravel, id.trolleyBtoATravel, id.trolleyAFinalService];
    const trolleyB = [id.trolleyBDetourTravel, id.trolleyBDetourService, id.trolleyBFirstTravel, id.trolleyBFirstService];
    return [
        role('reciprocal-mark-a', 'Mark III → Zone A', [DRAWPLAYER_PART_TAG], [DRAWPLAYER_PART_TAG], markA),
        role('reciprocal-mark-b', 'Mark III → Zone B', [DRAWPLAYER_PART_TAG], [DRAWPLAYER_PART_TAG], markB),
        role('reciprocal-trolley-b', 'Trolley → Zone B', [OPEN_GATE_TRAVELLER_TAG], [OPEN_GATE_TRAVELLER_TAG], trolleyB),
        role('reciprocal-trolley-a', 'Trolley → Zone A', [OPEN_GATE_TRAVELLER_TAG], [OPEN_GATE_TRAVELLER_TAG], trolleyA),
        role('reciprocal-zone-a-mark', 'Zone A ← Mark III', [ALIGNMENT_FIXTURE_PART_TAG], [ALIGNMENT_FIXTURE_PART_TAG], markA),
        role('reciprocal-zone-a-trolley', 'Zone A ← Trolley', [ALIGNMENT_FIXTURE_PART_TAG], [ALIGNMENT_FIXTURE_PART_TAG], trolleyA),
        role('reciprocal-zone-b-trolley', 'Zone B ← Trolley', [FAR_SIDE_SERVICE_TARGET_TAG], [FAR_SIDE_SERVICE_TARGET_TAG], trolleyB),
        role('reciprocal-zone-b-mark', 'Zone B ← Mark III', [FAR_SIDE_SERVICE_TARGET_TAG], [FAR_SIDE_SERVICE_TARGET_TAG], markB),
    ];
}

function reciprocalMoves(network, id) {
    const keep = (moveId) => moveById(network, moveId);
    const markBSecond = keep(id.markBSecondTravel);
    markBSecond.label = 'Send Mark III to Zone B Through the Deployed Manual Guide';
    const markBFinal = keep(id.markBFinalService);
    markBFinal.label = 'Mark III — Use Zone B Released Manual Path';
    const trolleyASecond = keep(id.trolleyASecondTravel);
    trolleyASecond.label = 'Send Trolley to Zone A Through the Released Sensor Cradle';
    const trolleyAFinal = keep(id.trolleyAFinalService);
    trolleyAFinal.label = 'Trolley — Use Zone A Released Sensor Path';
    return [
        keep('idle'),
        keep(id.markAFirstTravel),
        firstServiceMove(network, id.markAFirstService, RECIPROCAL_EVENTS.markAFirst,
            'Mark III — Service Zone A and Deploy Zone B Manual Guide'),
        keep(id.trolleyAFirstTravel),
        firstServiceMove(network, id.trolleyAFirstService, RECIPROCAL_EVENTS.trolleyAFirst,
            'Trolley — Service Zone A and Deploy Zone B Manual Guide'),
        keep(id.markBFirstTravel),
        firstServiceMove(network, id.markBFirstService, RECIPROCAL_EVENTS.markBFirst,
            'Mark III — Service Zone B and Release Zone A Sensor Cradle'),
        keep(id.trolleyBFirstTravel),
        firstServiceMove(network, id.trolleyBFirstService, RECIPROCAL_EVENTS.trolleyBFirst,
            'Trolley — Service Zone B and Release Zone A Sensor Cradle'),
        keep(id.trolleyBDetourTravel),
        firstServiceMove(network, id.trolleyBDetourService, RECIPROCAL_EVENTS.trolleyBDetour,
            'Trolley — Finish Zone B and Release Zone A Sensor Cradle'),
        markBSecond,
        markBFinal,
        trolleyASecond,
        trolleyAFinal,
        crossTravelMove(id.markAtoBTravel, CROSS_TRAVELS.markAtoB,
            'Continue Mark III from Zone A Through the Deployed Zone B Guide'),
        crossTravelMove(id.trolleyBtoATravel, CROSS_TRAVELS.trolleyBtoA,
            'Continue Trolley from Zone B Through the Released Zone A Cradle'),
    ];
}

function reciprocalLinks(id) {
    return [
        unrestrictedLink('idle', id.markAFirstTravel),
        unrestrictedLink('idle', id.markBFirstTravel),
        unrestrictedLink('idle', id.trolleyAFirstTravel),
        unrestrictedLink('idle', id.trolleyBFirstTravel),

        completeLink(id.markAFirstTravel, id.markAFirstService),
        completeLink(id.trolleyAFirstTravel, id.trolleyAFirstService),
        completeLink(id.markBFirstTravel, id.markBFirstService),
        completeLink(id.trolleyBFirstTravel, id.trolleyBFirstService),

        // Zone A first: the remote manual guide makes Mark III the one
        // legitimate Zone B finisher. When Mark already handled A it travels
        // from committed A truth; otherwise it travels from its start station.
        completeLink(id.markAFirstService, id.markAtoBTravel),
        completeLink(id.trolleyAFirstService, id.markBSecondTravel),
        completeLink(id.markAtoBTravel, id.markBFinalService),
        completeLink(id.markBSecondTravel, id.markBFinalService),

        // Zone B first: the remote sensor cradle makes the trolley the one
        // legitimate Zone A finisher, with the same current-position split.
        completeLink(id.trolleyBFirstService, id.trolleyBtoATravel),
        completeLink(id.markBFirstService, id.trolleyASecondTravel),
        completeLink(id.trolleyBtoATravel, id.trolleyAFinalService),
        completeLink(id.trolleyASecondTravel, id.trolleyAFinalService),

        // Real interruption paths trigger nothing until an explicit service
        // event succeeds. B-first then invalidates the paused Mark return and
        // exposes the trolley's released Zone A route instead.
        interruptLink(id.markAFirstTravel, id.trolleyBDetourTravel),
        completeLink(id.trolleyBDetourTravel, id.trolleyBDetourService),
        completeLink(id.trolleyBDetourService, id.trolleyBtoATravel),
        interruptLink(id.trolleyBFirstTravel, id.markAFirstTravel),
    ];
}

function reciprocalRoutes(id) {
    const route = (routeId, label, moveIds) => ({ id: routeId, label, moveIds });
    return [
        route('reciprocal-mark-a-then-mark-b', 'Mark III A → deployed guide → Mark III B',
            [id.markAFirstTravel, id.markAFirstService, id.markAtoBTravel, id.markBFinalService]),
        route('reciprocal-trolley-a-then-mark-b', 'Trolley A → deployed guide → Mark III B',
            [id.trolleyAFirstTravel, id.trolleyAFirstService, id.markBSecondTravel, id.markBFinalService]),
        route('reciprocal-trolley-b-then-trolley-a', 'Trolley B → released cradle → Trolley A',
            [id.trolleyBFirstTravel, id.trolleyBFirstService, id.trolleyBtoATravel, id.trolleyAFinalService]),
        route('reciprocal-mark-b-then-trolley-a', 'Mark III B → released cradle → Trolley A',
            [id.markBFirstTravel, id.markBFirstService, id.trolleyASecondTravel, id.trolleyAFinalService]),
        route('reciprocal-interrupt-a-for-b', 'Interrupt A → B succeeds → trolley finishes released A path',
            [id.markAFirstTravel, id.trolleyBDetourTravel, id.trolleyBDetourService, id.trolleyBtoATravel, id.trolleyAFinalService]),
        route('reciprocal-interrupt-b-for-a', 'Interrupt B → A succeeds → Mark finishes deployed B path',
            [id.trolleyBFirstTravel, id.markAFirstTravel, id.markAFirstService, id.markAtoBTravel, id.markBFinalService]),
    ];
}

/** Build the reciprocal creation over the exact preserved two-zone place. */
export function createReciprocalTwoZoneConsequenceMapData(markIIMapData) {
    const map = createTwoZoneFieldServiceMapData(markIIMapData);
    const baseNetwork = map.moveNetworkDefinition;
    const id = RECIPROCAL_MOVE_IDS;

    // The two interruptible first journeys deliberately leave enough time for
    // a human to identify and click the other ordinary participant. This is
    // authored cadence, not scheduling/cancellation machinery.
    retimeAuthoredClips(map, 'field-service-mark-a-travel-', 1.55);
    retimeAuthoredClips(map, 'field-service-trolley-b-travel', 1.45);

    for (const group of GROUPS) map.motionClips.push(markCrossClip(CROSS_TRAVELS.markAtoB, group));
    map.motionClips.push(
        trolleyCrossClip(CROSS_TRAVELS.trolleyBtoA),
        structuredClone(ZONE_B_MANUAL_GUIDE_CLIP),
        structuredClone(ZONE_A_SENSOR_CRADLE_CLIP),
    );

    const guide = motionId(DOWNSTREAM_TARGET_LENS_ID, ZONE_B_MANUAL_GUIDE_CLIP_ID);
    const cradle = motionId(ALIGNMENT_FIXTURE_LIGHT_ID, ZONE_A_SENSOR_CRADLE_CLIP_ID);
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: RECIPROCAL_TWO_ZONE_SCENE_ID,
        label: 'Cyclops Reciprocal Two-Zone Consequence v1 — World Reactivity',
        map: RECIPROCAL_TWO_ZONE_SCENE_ID,
        bindings: [
            ...map.sceneDefinition.bindings,
            firstServiceBinding(map, 'field-service.mark.a.service', RECIPROCAL_EVENTS.markAFirst, guide),
            firstServiceBinding(map, 'field-service.trolley.a.service', RECIPROCAL_EVENTS.trolleyAFirst, guide),
            firstServiceBinding(map, 'field-service.mark.b.service', RECIPROCAL_EVENTS.markBFirst, cradle),
            firstServiceBinding(map, 'field-service.trolley.b.service', RECIPROCAL_EVENTS.trolleyBFirst, cradle),
            firstServiceBinding(map, 'field-service.trolley.b.service', RECIPROCAL_EVENTS.trolleyBDetour, cradle),
            { event: RECIPROCAL_EVENTS.markAtoBTravel, cooldownMs: 0, responses: crossTravelResponses(CROSS_TRAVELS.markAtoB) },
            { event: RECIPROCAL_EVENTS.trolleyBtoATravel, cooldownMs: 0, responses: crossTravelResponses(CROSS_TRAVELS.trolleyBtoA) },
        ],
    };
    map.sceneId = RECIPROCAL_TWO_ZONE_SCENE_ID;
    map.moveNetworkDefinition = {
        id: RECIPROCAL_TWO_ZONE_NETWORK_ID,
        label: 'Cyclops Reciprocal Two-Zone Consequence v1 — Finite World Reactivity',
        subject: { compoundId: baseNetwork.subject?.compoundId },
        initialMoveId: 'idle',
        moves: reciprocalMoves(baseNetwork, id),
        links: reciprocalLinks(id),
        routes: reciprocalRoutes(id),
        directControl: { roles: reciprocalRoles(id) },
    };
    return map;
}

export const RECIPROCAL_TWO_ZONE_PRESSURE = Object.freeze({
    finiteReciprocalAvailability: 'SUFFICIENT — 17 MOVES, 20 LINKS AND 6 ROUTES REMAIN BOUNDED AND EXPLICIT',
    worldConditionedAvailability: 'NOT EARNED — CURRENT MOVE IDENTITY ALREADY EXPRESSES THIS FINITE CAUSAL HISTORY',
    generalizedPredicates: 'NOT EARNED',
    capabilitySemantics: 'NOT EARNED',
    objectiveTaskState: 'NOT EARNED',
    navigation: 'NOT EARNED',
    persistentWorldStateBeyondPlay: 'NOT EARNED',
    participantCapabilitySemantics: 'NOT EARNED',
    authoring: 'FINITE RECIPROCAL BRANCHES ARE VERBOSE BUT DIRECTLY INSPECTABLE; NO RUNTIME SEAM EARNED',
});
