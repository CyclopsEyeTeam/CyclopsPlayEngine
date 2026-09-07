// Cyclops Two-Zone Field Service v1 — spatial player choice.
//
// The exact production-readable workshop is retained. Two existing ordinary
// mechanisms become spatially separated service zones and Mark III plus the
// existing inspection trolley become two legitimate participants. A finite
// authored Move graph owns only this creation's possible orderings. Motion
// performs travel/service, Spatial Commit preserves runtime position, Scene
// conducts meaning, and Manaic delivers restrained Light/Surface responses.
// No participant, zone, objective, predicate, navigation or task runtime is
// introduced.

import { createPlayableWorldMapData } from './playableWorldVignette.js?v=two-zone-field-service-v1-1';
import {
    DRAWPLAYER_CORE_ID,
    DRAWPLAYER_RIGHT_HAND_ID,
    DRAWPLAYER_PART_TAG,
} from './drawplayerMarkIIIWorldVignette.js?v=9';
import {
    ALIGNMENT_FIXTURE_LIGHT_ID,
    ALIGNMENT_FIXTURE_SURFACE_ID,
} from './drawplayerTwoHandAlignmentVignette.js?v=direct-control-workshop-v1-1';
import {
    DOWNSTREAM_PARTICIPANT_CORE_ID,
    DOWNSTREAM_PARTICIPANT_LENS_ID,
    DOWNSTREAM_TARGET_CORE_ID,
    DOWNSTREAM_TARGET_LENS_ID,
    DOWNSTREAM_TARGET_LIGHT_ID,
    DOWNSTREAM_TARGET_SURFACE_ID,
} from './installedBeamDownstreamTaskVignette.js?v=direct-control-workshop-v1-1';
import { ALIGNMENT_FIXTURE_PART_TAG } from '../drawplayerAlignmentContent.js?v=two-hand-alignment-v1-1';
import { OPEN_GATE_TRAVELLER_TAG } from '../openGateTravellerContent.js?v=open-gate-traversal-v1-1';
import {
    FAR_SIDE_SERVICE_ACTUATOR_TAG,
    FAR_SIDE_SERVICE_TARGET_TAG,
} from '../farSideServiceContent.js?v=far-side-maintenance-v1-1';

export const TWO_ZONE_FIELD_SERVICE_SCENE_ID = 'cyclops-two-zone-field-service-v1';
export const TWO_ZONE_FIELD_SERVICE_NETWORK_ID = 'cyclops-two-zone-field-service-v1';

export const FIELD_SERVICE_ZONE_A_KIND = 'field-service-zone-a-alignment';
export const FIELD_SERVICE_ZONE_B_KIND = 'field-service-zone-b-relay';
export const FIELD_SERVICE_ZONE_A_PROFILE = 'field-service-zone-a-v1';
export const FIELD_SERVICE_ZONE_B_PROFILE = 'field-service-zone-b-v1';

export const FIELD_SERVICE_POSITIONS = Object.freeze({
    markStart: Object.freeze({ x: 100, y: 239.59895833333334 }),
    trolleyStart: Object.freeze({ x: 530, y: 390 }),
    markA: Object.freeze({ x: 330, y: 239.59895833333334 }),
    markB: Object.freeze({ x: 565, y: 220 }),
    trolleyA: Object.freeze({ x: 345, y: 330 }),
    trolleyB: Object.freeze({ x: 610, y: 270 }),
});

const GROUPS = Object.freeze([
    { key: 'core', tag: 'drawplayer-mark-i-core-line', gait: 0.015 },
    { key: 'left-leg', tag: 'drawplayer-mark-i-left-leg', gait: -0.18 },
    { key: 'right-leg', tag: 'drawplayer-mark-i-right-leg', gait: 0.18 },
    { key: 'left-arm', tag: 'drawplayer-mark-i-left-arm', gait: 0.085 },
    { key: 'right-arm', tag: 'drawplayer-mark-i-right-arm', gait: -0.085 },
]);

const TRAVELS = Object.freeze({
    markA: Object.freeze({
        key: 'mark-a', actor: 'mark', zone: 'a', from: FIELD_SERVICE_POSITIONS.markStart,
        to: FIELD_SERVICE_POSITIONS.markA, duration: 1680,
        event: 'field-service.mark.a.travel',
    }),
    markB: Object.freeze({
        key: 'mark-b', actor: 'mark', zone: 'b', from: FIELD_SERVICE_POSITIONS.markStart,
        to: FIELD_SERVICE_POSITIONS.markB, duration: 2240,
        event: 'field-service.mark.b.travel',
    }),
    trolleyA: Object.freeze({
        key: 'trolley-a', actor: 'trolley', zone: 'a', from: FIELD_SERVICE_POSITIONS.trolleyStart,
        to: FIELD_SERVICE_POSITIONS.trolleyA, duration: 1580,
        event: 'field-service.trolley.a.travel',
    }),
    trolleyB: Object.freeze({
        key: 'trolley-b', actor: 'trolley', zone: 'b', from: FIELD_SERVICE_POSITIONS.trolleyStart,
        to: FIELD_SERVICE_POSITIONS.trolleyB, duration: 1420,
        event: 'field-service.trolley.b.travel',
    }),
});

const SERVICES = Object.freeze({
    markA: Object.freeze({
        key: 'mark-a', actor: 'mark', zone: 'a', event: 'field-service.mark.a.service',
        targetId: ALIGNMENT_FIXTURE_SURFACE_ID, targetTag: ALIGNMENT_FIXTURE_PART_TAG,
        targetClip: 'field-service-zone-a-manual-alignment',
    }),
    markB: Object.freeze({
        key: 'mark-b', actor: 'mark', zone: 'b', event: 'field-service.mark.b.service',
        targetId: DOWNSTREAM_TARGET_CORE_ID, targetTag: FAR_SIDE_SERVICE_ACTUATOR_TAG,
        targetClip: 'field-service-zone-b-manual-trim',
    }),
    trolleyA: Object.freeze({
        key: 'trolley-a', actor: 'trolley', zone: 'a', event: 'field-service.trolley.a.service',
        targetId: ALIGNMENT_FIXTURE_LIGHT_ID, targetTag: null,
        targetClip: 'field-service-zone-a-sensor-calibration',
    }),
    trolleyB: Object.freeze({
        key: 'trolley-b', actor: 'trolley', zone: 'b', event: 'field-service.trolley.b.service',
        targetId: DOWNSTREAM_TARGET_LENS_ID, targetTag: null,
        targetClip: 'field-service-zone-b-sensor-calibration',
    }),
});

export const FIELD_SERVICE_MOVE_IDS = Object.freeze({
    markAFirstTravel: 'field-service-mark-a-travel-first',
    markAFirstService: 'field-service-mark-a-service-first',
    markASecondTravel: 'field-service-mark-a-travel-second',
    markAFinalService: 'field-service-mark-a-service-final',
    markAResume: 'field-service-mark-a-travel-resume',
    markBFirstTravel: 'field-service-mark-b-travel-first',
    markBFirstService: 'field-service-mark-b-service-first',
    markBSecondTravel: 'field-service-mark-b-travel-second',
    markBFinalService: 'field-service-mark-b-service-final',
    trolleyAFirstTravel: 'field-service-trolley-a-travel-first',
    trolleyAFirstService: 'field-service-trolley-a-service-first',
    trolleyASecondTravel: 'field-service-trolley-a-travel-second',
    trolleyAFinalService: 'field-service-trolley-a-service-final',
    trolleyBFirstTravel: 'field-service-trolley-b-travel-first',
    trolleyBFirstService: 'field-service-trolley-b-service-first',
    trolleyBSecondTravel: 'field-service-trolley-b-travel-second',
    trolleyBFinalService: 'field-service-trolley-b-service-final',
    trolleyBDetourTravel: 'field-service-trolley-b-travel-during-mark-a',
    trolleyBDetourService: 'field-service-trolley-b-service-during-mark-a',
});

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const travelClipId = (travel, group = null) => `field-service-${travel.key}-travel${group ? `-${group.key}` : ''}`;

function markTravelClip(travel, group) {
    const x = travel.to.x - travel.from.x;
    const y = travel.to.y - travel.from.y;
    const d = travel.duration;
    return {
        id: travelClipId(travel, group),
        label: `Two-Zone Field Service — ${travel.key} / ${group.key}`,
        duration: d,
        loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(d * 0.3, x * 0.21), k(d * 0.68, x * 0.7), k(d, x)]),
            track('offsetY', [k(0, 0), k(d * 0.36, y - 3), k(d * 0.7, y + 1), k(d, y)]),
            track('rotation', [k(0, 0), k(d * 0.27, group.gait), k(d * 0.61, -group.gait), k(d, 0)]),
        ],
    };
}

function trolleyTravelClip(travel) {
    const x = travel.to.x - travel.from.x;
    const y = travel.to.y - travel.from.y;
    const d = travel.duration;
    return {
        id: travelClipId(travel),
        label: `Two-Zone Field Service — ${travel.key}`,
        duration: d,
        loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(d * 0.28, x * 0.22), k(d * 0.7, x * 0.73), k(d, x)]),
            track('offsetY', [k(0, 0), k(d * 0.34, y * 0.22 - 2), k(d * 0.72, y * 0.74 + 1), k(d, y)]),
            track('brightness', [k(0, 1), k(d * 0.46, 1.065), k(d, 1)]),
        ],
    };
}

const MARK_SERVICE_CLIP = Object.freeze({
    id: 'field-service-mark-manual-contact', label: 'Two-Zone Field Service — Mark III Manual Contact',
    duration: 920, loop: false,
    tracks: [
        track('offsetX', [k(0, 0), k(300, 9), k(620, 13), k(920, 0)]),
        track('offsetY', [k(0, 0), k(360, -4), k(920, 0)]),
        track('rotation', [k(0, 0), k(340, -0.12), k(650, -0.07), k(920, 0)]),
    ],
});
const TROLLEY_SERVICE_CLIP = Object.freeze({
    id: 'field-service-trolley-sensor-contact', label: 'Two-Zone Field Service — Trolley Sensor Contact',
    duration: 920, loop: false,
    tracks: [
        track('scale', [k(0, 1), k(260, 1.12), k(570, 0.96), k(920, 1)]),
        track('brightness', [k(0, 1), k(280, 1.19), k(640, 1.08), k(920, 1)]),
    ],
});
const TARGET_CLIPS = Object.freeze([
    {
        id: SERVICES.markA.targetClip, label: 'Zone A — Manual Fixture Alignment', duration: 1120, loop: false,
        tracks: [
            track('scale', [k(0, 1), k(320, 0.985), k(710, 1.025), k(1120, 1.012)]),
            track('brightness', [k(0, 1), k(330, 1.11), k(760, 1.055), k(1120, 1.025)]),
        ],
    },
    {
        id: SERVICES.trolleyA.targetClip, label: 'Zone A — Sensor Fixture Calibration', duration: 1080, loop: false,
        tracks: [
            track('scale', [k(0, 1), k(250, 1.17), k(600, 1.045), k(1080, 1.025)]),
            track('brightness', [k(0, 1), k(230, 1.24), k(650, 1.1), k(1080, 1.035)]),
        ],
    },
    {
        id: SERVICES.markB.targetClip, label: 'Zone B — Manual Relay Trim', duration: 1180, loop: false,
        tracks: [
            track('rotation', [k(0, 0), k(360, 0.22), k(790, 0.46), k(1180, 0.36)]),
            track('brightness', [k(0, 1), k(320, 1.16), k(790, 1.08), k(1180, 1.03)]),
        ],
    },
    {
        id: SERVICES.trolleyB.targetClip, label: 'Zone B — Sensor Relay Calibration', duration: 1080, loop: false,
        tracks: [
            track('scale', [k(0, 1), k(270, 1.16), k(610, 0.98), k(1080, 1.035)]),
            track('brightness', [k(0, 1), k(260, 1.26), k(650, 1.11), k(1080, 1.04)]),
        ],
    },
]);
const ZONE_A_ACK_CLIP = Object.freeze({
    id: 'field-service-zone-a-remote-ack', label: 'Zone A — Restrained Remote Acknowledgement',
    duration: 720, loop: false,
    tracks: [track('brightness', [k(0, 1), k(270, 1.1), k(720, 1.025)])],
});
const ZONE_B_ACK_CLIP = Object.freeze({
    id: 'field-service-zone-b-remote-ack', label: 'Zone B — Restrained Remote Acknowledgement',
    duration: 720, loop: false,
    tracks: [track('brightness', [k(0, 1), k(270, 1.11), k(720, 1.025)])],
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
const impulse = (profile, positionEntity) => ({
    system: 'manaic', effect: profile, positionEntity,
    params: { magnitude: 0.62, direction: { x: 0, y: -1 } },
});

function travelResponses(travel, { resume = false } = {}) {
    const otherTag = travel.actor === 'mark' ? OPEN_GATE_TRAVELLER_TAG : DRAWPLAYER_PART_TAG;
    return [
        // Switching participants truthfully commits and pauses only the other
        // participant's current transient Motion. A later resume reuses that
        // same per-entity playhead; nothing teleports or restarts implicitly.
        commit(otherTag),
        ...(travel.actor === 'mark'
            ? GROUPS.map((group) => motion(group.tag, travelClipId(travel, group), { resume }))
            : [motion(OPEN_GATE_TRAVELLER_TAG, travelClipId(travel), { resume })]),
    ];
}

function serviceResponses(service) {
    const actorTag = service.actor === 'mark' ? DRAWPLAYER_PART_TAG : OPEN_GATE_TRAVELLER_TAG;
    const actorResponse = service.actor === 'mark'
        ? motion('drawplayer-mark-i-right-arm', MARK_SERVICE_CLIP.id, { hold: false, resume: false })
        : motionId(DOWNSTREAM_PARTICIPANT_LENS_ID, TROLLEY_SERVICE_CLIP.id, {
            slot: 'transient', hold: false, resume: false,
        });
    const targetResponse = service.targetTag
        ? motion(service.targetTag, service.targetClip, { slot: 'ambient', resume: false })
        : motionId(service.targetId, service.targetClip);
    const profile = service.zone === 'a' ? FIELD_SERVICE_ZONE_A_PROFILE : FIELD_SERVICE_ZONE_B_PROFILE;
    const remoteAck = service.zone === 'a'
        ? motionId(DOWNSTREAM_TARGET_LENS_ID, ZONE_B_ACK_CLIP.id)
        : motionId(ALIGNMENT_FIXTURE_LIGHT_ID, ZONE_A_ACK_CLIP.id);
    return [commit(actorTag), actorResponse, targetResponse, remoteAck, impulse(profile, service.targetId)];
}

const completeOnly = Object.freeze({ entering: 'invalid', active: 'invalid', exiting: 'invalid', complete: 'clean' });
const completeLink = (from, to) => ({
    from, to, compatibility: 'clean', phaseCompatibility: { ...completeOnly },
});
const interruptLink = (from, to) => ({
    from, to, compatibility: 'workable',
    phaseCompatibility: { entering: 'workable', active: 'workable', exiting: 'workable', complete: 'invalid' },
});
const unrestrictedLink = (from, to) => ({ from, to, compatibility: 'clean' });

function travelMove(id, travel, label, { resume = false } = {}) {
    return {
        id, label, kind: 'bounded', performance: { sceneEvent: resume ? `${travel.event}.resume` : travel.event },
        entry: resume ? 'same participant journey paused at committed truth' : 'participant at its current authored station',
        exit: `${travel.actor} arrives beside service zone ${travel.zone.toUpperCase()}`,
        phaseSource: {
            entityId: travel.actor === 'mark' ? DRAWPLAYER_CORE_ID : DOWNSTREAM_PARTICIPANT_CORE_ID,
            slot: 'transient',
            motionClipId: travel.actor === 'mark' ? travelClipId(travel, GROUPS[0]) : travelClipId(travel),
        },
        phaseWindow: { entryEnd: 0.18, exitStart: 0.84 },
    };
}

function serviceMove(id, service, label) {
    return {
        id, label, kind: 'bounded', performance: { sceneEvent: service.event },
        entry: `${service.actor} has arrived; service still requires explicit intent`,
        exit: `zone ${service.zone.toUpperCase()} answers ${service.actor} through ordinary world systems`,
        phaseSource: { entityId: service.targetId, slot: 'ambient', motionClipId: service.targetClip },
        phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
    };
}

function fieldMoves() {
    const id = FIELD_SERVICE_MOVE_IDS;
    return [
        travelMove(id.markAFirstTravel, TRAVELS.markA, 'Send Mark III to Zone A'),
        serviceMove(id.markAFirstService, SERVICES.markA, 'Mark III — Align Zone A Fixture'),
        travelMove(id.markASecondTravel, TRAVELS.markA, 'Send Mark III to Zone A After Relay Service'),
        serviceMove(id.markAFinalService, SERVICES.markA, 'Mark III — Complete Zone A Field Service'),
        travelMove(id.markAResume, TRAVELS.markA, 'Return to Mark III — Resume Zone A Journey', { resume: true }),
        travelMove(id.markBFirstTravel, TRAVELS.markB, 'Send Mark III to Zone B'),
        serviceMove(id.markBFirstService, SERVICES.markB, 'Mark III — Trim Zone B Relay'),
        travelMove(id.markBSecondTravel, TRAVELS.markB, 'Send Mark III to Zone B After Fixture Service'),
        serviceMove(id.markBFinalService, SERVICES.markB, 'Mark III — Complete Zone B Field Service'),
        travelMove(id.trolleyAFirstTravel, TRAVELS.trolleyA, 'Send Inspection Trolley to Zone A'),
        serviceMove(id.trolleyAFirstService, SERVICES.trolleyA, 'Trolley — Calibrate Zone A Sensor'),
        travelMove(id.trolleyASecondTravel, TRAVELS.trolleyA, 'Send Trolley to Zone A After Relay Service'),
        serviceMove(id.trolleyAFinalService, SERVICES.trolleyA, 'Trolley — Complete Zone A Field Service'),
        travelMove(id.trolleyBFirstTravel, TRAVELS.trolleyB, 'Send Inspection Trolley to Zone B'),
        serviceMove(id.trolleyBFirstService, SERVICES.trolleyB, 'Trolley — Calibrate Zone B Sensor'),
        travelMove(id.trolleyBSecondTravel, TRAVELS.trolleyB, 'Send Trolley to Zone B After Fixture Service'),
        serviceMove(id.trolleyBFinalService, SERVICES.trolleyB, 'Trolley — Complete Zone B Field Service'),
        travelMove(id.trolleyBDetourTravel, TRAVELS.trolleyB, 'Switch to Trolley — Service Zone B First'),
        serviceMove(id.trolleyBDetourService, SERVICES.trolleyB, 'Trolley — Service Zone B While Mark III Waits'),
    ];
}

function fieldLinks() {
    const id = FIELD_SERVICE_MOVE_IDS;
    return [
        unrestrictedLink('idle', id.markAFirstTravel),
        unrestrictedLink('idle', id.markBFirstTravel),
        unrestrictedLink('idle', id.trolleyAFirstTravel),
        unrestrictedLink('idle', id.trolleyBFirstTravel),

        completeLink(id.markAFirstTravel, id.markAFirstService),
        completeLink(id.markAFirstService, id.trolleyBSecondTravel),
        completeLink(id.trolleyBSecondTravel, id.trolleyBFinalService),

        completeLink(id.trolleyBFirstTravel, id.trolleyBFirstService),
        completeLink(id.trolleyBFirstService, id.markASecondTravel),
        completeLink(id.markASecondTravel, id.markAFinalService),

        completeLink(id.markBFirstTravel, id.markBFirstService),
        completeLink(id.markBFirstService, id.trolleyASecondTravel),
        completeLink(id.trolleyASecondTravel, id.trolleyAFinalService),

        completeLink(id.trolleyAFirstTravel, id.trolleyAFirstService),
        completeLink(id.trolleyAFirstService, id.markBSecondTravel),
        completeLink(id.markBSecondTravel, id.markBFinalService),

        // One real abandonment path proves replacement, accumulated World
        // position, unrelated work, and return to the exact paused playhead.
        interruptLink(id.markAFirstTravel, id.trolleyBDetourTravel),
        completeLink(id.trolleyBDetourTravel, id.trolleyBDetourService),
        completeLink(id.trolleyBDetourService, id.markAResume),
        completeLink(id.markAResume, id.markAFinalService),
    ];
}

function fieldRoutes() {
    const id = FIELD_SERVICE_MOVE_IDS;
    const route = (routeId, label, moveIds) => ({ id: routeId, label, moveIds });
    return [
        route('field-service-mark-a-then-trolley-b', 'Mark III → Zone A → Trolley → Zone B',
            [id.markAFirstTravel, id.markAFirstService, id.trolleyBSecondTravel, id.trolleyBFinalService]),
        route('field-service-trolley-b-then-mark-a', 'Trolley → Zone B → Mark III → Zone A',
            [id.trolleyBFirstTravel, id.trolleyBFirstService, id.markASecondTravel, id.markAFinalService]),
        route('field-service-mark-b-then-trolley-a', 'Mark III → Zone B → Trolley → Zone A',
            [id.markBFirstTravel, id.markBFirstService, id.trolleyASecondTravel, id.trolleyAFinalService]),
        route('field-service-trolley-a-then-mark-b', 'Trolley → Zone A → Mark III → Zone B',
            [id.trolleyAFirstTravel, id.trolleyAFirstService, id.markBSecondTravel, id.markBFinalService]),
        route('field-service-abandon-return-a', 'Start Zone A → switch → service Zone B → return to Zone A',
            [id.markAFirstTravel, id.trolleyBDetourTravel, id.trolleyBDetourService, id.markAResume, id.markAFinalService]),
    ];
}

function role(id, label, targetTags, focusTags, moveIds) {
    return { id, label, targetTags, focusTags, moveIds };
}

function directControlRoles() {
    const id = FIELD_SERVICE_MOVE_IDS;
    const markA = [id.markAFirstTravel, id.markAFirstService, id.markASecondTravel, id.markAResume, id.markAFinalService];
    const markB = [id.markBFirstTravel, id.markBFirstService, id.markBSecondTravel, id.markBFinalService];
    const trolleyA = [id.trolleyAFirstTravel, id.trolleyAFirstService, id.trolleyASecondTravel, id.trolleyAFinalService];
    const trolleyB = [
        id.trolleyBDetourTravel, id.trolleyBDetourService,
        id.trolleyBFirstTravel, id.trolleyBFirstService, id.trolleyBSecondTravel, id.trolleyBFinalService,
    ];
    return [
        // Participant-side interactions make actor choice direct. The target-
        // side mirrors let the same finite options be discovered in the world.
        role('field-mark-a', 'Mark III → Zone A', [DRAWPLAYER_PART_TAG], [DRAWPLAYER_PART_TAG], markA),
        role('field-mark-b', 'Mark III → Zone B', [DRAWPLAYER_PART_TAG], [DRAWPLAYER_PART_TAG], markB),
        role('field-trolley-b', 'Trolley → Zone B', [OPEN_GATE_TRAVELLER_TAG], [OPEN_GATE_TRAVELLER_TAG], trolleyB),
        role('field-trolley-a', 'Trolley → Zone A', [OPEN_GATE_TRAVELLER_TAG], [OPEN_GATE_TRAVELLER_TAG], trolleyA),
        role('field-zone-a-mark', 'Zone A ← Mark III', [ALIGNMENT_FIXTURE_PART_TAG], [ALIGNMENT_FIXTURE_PART_TAG], markA),
        role('field-zone-a-trolley', 'Zone A ← Trolley', [ALIGNMENT_FIXTURE_PART_TAG], [ALIGNMENT_FIXTURE_PART_TAG], trolleyA),
        role('field-zone-b-trolley', 'Zone B ← Trolley', [FAR_SIDE_SERVICE_TARGET_TAG], [FAR_SIDE_SERVICE_TARGET_TAG], trolleyB),
        role('field-zone-b-mark', 'Zone B ← Mark III', [FAR_SIDE_SERVICE_TARGET_TAG], [FAR_SIDE_SERVICE_TARGET_TAG], markB),
    ];
}

function entity(map, id) {
    const found = map.entities.find((entry) => entry.id === id);
    if (!found) throw new Error(`Two-zone field service requires entity: ${id}`);
    return found;
}

function includeResponseKind(map, id, responseKey, kind) {
    const entry = entity(map, id);
    entry.params = entry.params ?? {};
    const response = entry.params[responseKey] ?? {};
    entry.params[responseKey] = {
        ...response,
        enabled: true,
        kinds: [...new Set([...(response.kinds ?? []), kind])],
    };
}

/** Build one portable two-zone creation over the exact Playable World. */
export function createTwoZoneFieldServiceMapData(markIIMapData) {
    const map = createPlayableWorldMapData(markIIMapData);
    const existing = map.moveNetworkDefinition;
    const idle = existing.moves.find((move) => move.id === 'idle');
    if (!idle) throw new Error('Two-zone field service requires the canonical idle Move');

    for (const travel of Object.values(TRAVELS)) {
        if (travel.actor === 'mark') {
            for (const group of GROUPS) map.motionClips.push(markTravelClip(travel, group));
        } else {
            map.motionClips.push(trolleyTravelClip(travel));
        }
    }
    map.motionClips.push(
        structuredClone(MARK_SERVICE_CLIP), structuredClone(TROLLEY_SERVICE_CLIP),
        ...TARGET_CLIPS.map((clip) => structuredClone(clip)),
        structuredClone(ZONE_A_ACK_CLIP), structuredClone(ZONE_B_ACK_CLIP),
    );

    const bindings = [];
    for (const travel of Object.values(TRAVELS)) {
        bindings.push({ event: travel.event, cooldownMs: 0, responses: travelResponses(travel) });
        if (travel.key === 'mark-a') {
            bindings.push({ event: `${travel.event}.resume`, cooldownMs: 0, responses: travelResponses(travel, { resume: true }) });
        }
    }
    for (const service of Object.values(SERVICES)) {
        bindings.push({ event: service.event, cooldownMs: 0, responses: serviceResponses(service) });
    }
    map.sceneId = TWO_ZONE_FIELD_SERVICE_SCENE_ID;
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: TWO_ZONE_FIELD_SERVICE_SCENE_ID,
        label: 'Cyclops Two-Zone Field Service v1 — Spatial Player Choice',
        map: TWO_ZONE_FIELD_SERVICE_SCENE_ID,
        bindings: [...map.sceneDefinition.bindings, ...bindings],
    };

    includeResponseKind(map, ALIGNMENT_FIXTURE_LIGHT_ID, 'manaicLightResponse', FIELD_SERVICE_ZONE_A_KIND);
    includeResponseKind(map, ALIGNMENT_FIXTURE_SURFACE_ID, 'manaicSurfaceResponse', FIELD_SERVICE_ZONE_A_KIND);
    includeResponseKind(map, DOWNSTREAM_TARGET_LIGHT_ID, 'manaicLightResponse', FIELD_SERVICE_ZONE_B_KIND);
    includeResponseKind(map, DOWNSTREAM_TARGET_SURFACE_ID, 'manaicSurfaceResponse', FIELD_SERVICE_ZONE_B_KIND);
    map.manaicDefinition.impulseProfiles.push(
        {
            id: FIELD_SERVICE_ZONE_A_PROFILE, kind: FIELD_SERVICE_ZONE_A_KIND,
            magnitudeScale: 1, radius: 132, deliveryMode: 'instant',
        },
        {
            id: FIELD_SERVICE_ZONE_B_PROFILE, kind: FIELD_SERVICE_ZONE_B_KIND,
            magnitudeScale: 1, radius: 142, deliveryMode: 'instant',
        },
    );

    map.moveNetworkDefinition = {
        id: TWO_ZONE_FIELD_SERVICE_NETWORK_ID,
        label: 'Cyclops Two-Zone Field Service v1 — Finite Player Choice',
        subject: { compoundId: existing.subject?.compoundId },
        initialMoveId: 'idle',
        moves: [structuredClone(idle), ...fieldMoves()],
        links: fieldLinks(),
        routes: fieldRoutes(),
        directControl: { roles: directControlRoles() },
    };
    return map;
}

export const TWO_ZONE_FIELD_SERVICE_PRESSURE = Object.freeze({
    authoring: 'FINITE GRAPH VARIANTS ARE VERBOSE BUT CLEAR; NO RUNTIME SEAM EARNED',
    animation: 'EXISTING NAMED SLOTS AND PER-ENTITY RESUME ARE SUFFICIENT',
    movement: 'EXISTING MOTION PLUS SPATIAL COMMIT ARE SUFFICIENT',
    spatialCommit: 'ONE PARTICIPANT TAG AT A TIME REMAINS UNAMBIGUOUS',
    interaction: 'EXISTING DIRECT INTERACTION ROLES EXPRESS ACTOR AND DESTINATION CHOICE',
    inspection: 'EXISTING BOUNDED INPUT, MOVE, SCENE AND SPATIAL TRAILS ARE SUFFICIENT',
    content: 'TWO SERVICE ORDERINGS PLUS ONE ABANDON/RETURN PATH REMAIN DELIBERATELY BOUNDED',
    tooling: 'NO RECURRING AUTHORING FRICTION YET JUSTIFIES A NEW TOOL',
    performance: 'NO NEW PER-FRAME SYSTEM OR QUERY; EXISTING 61-ENTRY WORLD IS REUSED',
    navigation: 'NOT EARNED',
    objectiveSystem: 'NOT EARNED',
    capabilitySemantics: 'NOT EARNED',
    generalizedWorldPredicates: 'NOT EARNED',
});
