// Cyclops Reciprocal Tool / Component Service v1 — reactive object handling.
//
// One ordinary three-part probe waits visibly but unavailable in a central
// dock. An exact successful first-zone service releases that SAME probe to the
// participant/path made legitimate by the reciprocal world consequence:
// Zone A first -> Mark III carries it to Zone B; Zone B first -> the trolley
// carries it to Zone A. Existing finite Move/Scene composition owns
// availability, Spatial Commit owns current position and translation-follow,
// and Motion/Presentation own expression. There is no Tool, Item, Inventory,
// capability, ownership, socket, predicate, task, navigation or persistent
// PLAY-state runtime.

import {
    createReciprocalTwoZoneConsequenceMapData,
    RECIPROCAL_EVENTS,
    RECIPROCAL_MOVE_IDS,
} from './reciprocalTwoZoneConsequenceVignette.js?v=reciprocal-two-zone-v1-1';
import {
    DRAWPLAYER_CORE_ID,
    DRAWPLAYER_RIGHT_HAND_ID,
    DRAWPLAYER_PART_TAG,
} from './drawplayerMarkIIIWorldVignette.js?v=9';
import {
    DOWNSTREAM_PARTICIPANT_CORE_ID,
} from './installedBeamDownstreamTaskVignette.js?v=direct-control-workshop-v1-1';
import { OPEN_GATE_TRAVELLER_TAG } from '../openGateTravellerContent.js?v=open-gate-traversal-v1-1';
import {
    CALIBRATED_SAMPLE_PART_TAG,
    CALIBRATED_SAMPLE_WITHHELD_CLIP,
} from '../calibratedSampleContent.js?v=calibrated-sample-return-v1-1';

export const RECIPROCAL_TOOL_SCENE_ID = 'cyclops-reciprocal-tool-service-v1';
export const RECIPROCAL_TOOL_NETWORK_ID = 'cyclops-reciprocal-tool-service-v1';
export const RECIPROCAL_TOOL_ID = 'reciprocal-service-probe-1';
export const RECIPROCAL_TOOL_DEFINITION_ID = 'reciprocal-service-probe-v1';
export const RECIPROCAL_TOOL_CORE_ID = `${RECIPROCAL_TOOL_ID}--core`;
export const RECIPROCAL_TOOL_ANCHOR = Object.freeze({ x: 470, y: 300 });

const TOOL_CHILDREN = Object.freeze([
    { key: 'shell', definition: 'calibrated-sample-shell', offset: { x: 0, y: 1 }, initialState: 'ON' },
    { key: 'body', definition: 'calibrated-sample-body', offset: { x: 0, y: -1 }, initialState: 'ON' },
    { key: 'core', definition: 'calibrated-sample-core', offset: { x: 0, y: -3 }, initialState: 'ON' },
]);

const TOOL_DESTINATIONS = Object.freeze({
    markAtA: Object.freeze({ x: 374, y: 250 }),
    markAtStart: Object.freeze({ x: 144, y: 250 }),
    trolleyAtB: Object.freeze({ x: 600, y: 252 }),
    trolleyAtStart: Object.freeze({ x: 520, y: 372 }),
});

export const RECIPROCAL_TOOL_EVENTS = Object.freeze({
    markPickupAtA: 'reciprocal-tool.mark.pickup-at-a',
    markPickupAtStart: 'reciprocal-tool.mark.pickup-at-start',
    trolleyPickupAtB: 'reciprocal-tool.trolley.pickup-at-b',
    trolleyPickupAtStart: 'reciprocal-tool.trolley.pickup-at-start',
    markPickupInterrupt: 'reciprocal-tool.mark.pickup-interrupt',
    markPickupResume: 'reciprocal-tool.mark.pickup-resume',
    trolleyWitnessPickup: 'reciprocal-tool.trolley.witness-pickup-interrupt',
    markCarryInterrupt: 'reciprocal-tool.mark.carry-interrupt',
    markCarryResume: 'reciprocal-tool.mark.carry-resume',
    trolleyWitnessCarry: 'reciprocal-tool.trolley.witness-carry-interrupt',
    markUseAtB: 'reciprocal-tool.mark.use-at-b',
    trolleyUseAtA: 'reciprocal-tool.trolley.use-at-a',
});

export const RECIPROCAL_TOOL_MOVE_IDS = Object.freeze({
    ...RECIPROCAL_MOVE_IDS,
    markPickupAtA: 'reciprocal-tool-mark-pickup-at-a',
    markPickupAtStart: 'reciprocal-tool-mark-pickup-at-start',
    trolleyPickupAtB: 'reciprocal-tool-trolley-pickup-at-b',
    trolleyPickupAtStart: 'reciprocal-tool-trolley-pickup-at-start',
    markPickupInterrupt: 'reciprocal-tool-mark-pickup-interrupt',
    markPickupResume: 'reciprocal-tool-mark-pickup-resume',
    trolleyWitnessPickup: 'reciprocal-tool-trolley-witness-pickup',
    markCarryInterrupt: 'reciprocal-tool-mark-carry-interrupt',
    markCarryResume: 'reciprocal-tool-mark-carry-resume',
    trolleyWitnessCarry: 'reciprocal-tool-trolley-witness-carry',
});

export const RECIPROCAL_TOOL_CLIPS = Object.freeze({
    releaseMarkAtA: 'reciprocal-tool-release-mark-at-a',
    releaseMarkAtStart: 'reciprocal-tool-release-mark-at-start',
    releaseTrolleyAtB: 'reciprocal-tool-release-trolley-at-b',
    releaseTrolleyAtStart: 'reciprocal-tool-release-trolley-at-start',
    markPickup: 'reciprocal-tool-mark-pickup',
    trolleyPickup: 'reciprocal-tool-trolley-pickup',
    pickupInterrupted: 'reciprocal-tool-pickup-interrupted',
    carryInterrupted: 'reciprocal-tool-carry-interrupted',
    use: 'reciprocal-tool-use',
});

const MARK_CROSS_CORE_CLIP = 'reciprocal-mark-zone-a-to-zone-b-core';
const MARK_CROSS_GROUPS = Object.freeze([
    ['drawplayer-mark-i-core-line', 'reciprocal-mark-zone-a-to-zone-b-core'],
    ['drawplayer-mark-i-left-leg', 'reciprocal-mark-zone-a-to-zone-b-left-leg'],
    ['drawplayer-mark-i-right-leg', 'reciprocal-mark-zone-a-to-zone-b-right-leg'],
    ['drawplayer-mark-i-left-arm', 'reciprocal-mark-zone-a-to-zone-b-left-arm'],
    ['drawplayer-mark-i-right-arm', 'reciprocal-mark-zone-a-to-zone-b-right-arm'],
]);

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });

const DOCKED_CLIP = Object.freeze({
    id: CALIBRATED_SAMPLE_WITHHELD_CLIP,
    label: 'Reciprocal Service Probe — Docked and Unavailable',
    duration: 1,
    loop: true,
    tracks: [
        track('visible', [k(0, true), k(1, true)]),
        track('opacity', [k(0, 0.42), k(1, 0.42)]),
        track('scale', [k(0, 0.82), k(1, 0.82)]),
        track('brightness', [k(0, 0.72), k(1, 0.72)]),
    ],
});

function releaseClip(id, label, destination) {
    const dx = destination.x - RECIPROCAL_TOOL_ANCHOR.x;
    const dy = destination.y - RECIPROCAL_TOOL_ANCHOR.y;
    return {
        id, label, duration: 760, loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(260, dx * 0.34), k(560, dx * 0.82), k(760, dx)]),
            track('offsetY', [k(0, 0), k(260, dy * 0.24 - 5), k(560, dy * 0.8 - 2), k(760, dy)]),
            track('opacity', [k(0, 0.42), k(260, 0.7), k(760, 1)]),
            track('scale', [k(0, 0.82), k(310, 0.94), k(610, 1.08), k(760, 1)]),
            track('brightness', [k(0, 0.72), k(420, 1.24), k(760, 1.06)]),
        ],
    };
}

const MARK_PICKUP_CLIP = Object.freeze({
    id: RECIPROCAL_TOOL_CLIPS.markPickup,
    label: 'Reciprocal Service Probe — Mark III Right-Hand Pickup',
    duration: 980,
    loop: false,
    tracks: [
        track('offsetX', [k(0, 0), k(300, 7), k(620, 3), k(980, 0)]),
        track('offsetY', [k(0, 0), k(300, -6), k(620, -10), k(980, 0)]),
        track('scale', [k(0, 1), k(320, 1.1), k(980, 1)]),
    ],
});

const TROLLEY_PICKUP_CLIP = Object.freeze({
    id: RECIPROCAL_TOOL_CLIPS.trolleyPickup,
    label: 'Reciprocal Service Probe — Trolley Sensor Pickup',
    duration: 820,
    loop: false,
    tracks: [
        track('scale', [k(0, 1), k(260, 1.1), k(520, 0.97), k(820, 1)]),
        track('brightness', [k(0, 1), k(270, 1.2), k(820, 1.04)]),
    ],
});

const TOOL_PICKUP_ACK_CLIP = Object.freeze({
    id: 'reciprocal-tool-pickup-ack',
    label: 'Reciprocal Service Probe — Explicit Pickup',
    duration: 420,
    loop: false,
    tracks: [
        track('scale', [k(0, 1), k(180, 1.13), k(420, 1)]),
        track('brightness', [k(0, 1.04), k(180, 1.3), k(420, 1.08)]),
    ],
});

const TOOL_PICKUP_INTERRUPTED_CLIP = Object.freeze({
    id: RECIPROCAL_TOOL_CLIPS.pickupInterrupted,
    label: 'Reciprocal Service Probe — Pickup Paused in World',
    duration: 260,
    loop: false,
    tracks: [
        track('scale', [k(0, 1), k(120, 0.96), k(260, 1)]),
        track('brightness', [k(0, 1.08), k(130, 0.84), k(260, 0.94)]),
    ],
});

const TOOL_CARRY_INTERRUPTED_CLIP = Object.freeze({
    id: RECIPROCAL_TOOL_CLIPS.carryInterrupted,
    label: 'Reciprocal Service Probe — Carry Paused with Carrier',
    duration: 280,
    loop: false,
    tracks: [
        track('scale', [k(0, 1), k(140, 1.06), k(280, 1)]),
        track('brightness', [k(0, 1.08), k(140, 1.2), k(280, 1.02)]),
    ],
});

const TOOL_USE_CLIP = Object.freeze({
    id: RECIPROCAL_TOOL_CLIPS.use,
    label: 'Reciprocal Service Probe — Explicit Use and Release',
    duration: 840,
    loop: false,
    tracks: [
        track('rotation', [k(0, 0), k(270, -0.16), k(560, 0.12), k(840, 0)]),
        track('scale', [k(0, 1), k(300, 1.16), k(840, 1.02)]),
        track('brightness', [k(0, 1.06), k(300, 1.4), k(840, 1.1)]),
        track('colorInfluence.coolness', [k(0, 0.02), k(320, 0.18), k(840, 0.05)]),
    ],
});

const RELEASE_CLIPS = Object.freeze([
    releaseClip(RECIPROCAL_TOOL_CLIPS.releaseMarkAtA,
        'Zone A First — Release Probe to Mark III at A', TOOL_DESTINATIONS.markAtA),
    releaseClip(RECIPROCAL_TOOL_CLIPS.releaseMarkAtStart,
        'Zone A First — Route Probe to Mark III Start', TOOL_DESTINATIONS.markAtStart),
    releaseClip(RECIPROCAL_TOOL_CLIPS.releaseTrolleyAtB,
        'Zone B First — Release Probe to Trolley at B', TOOL_DESTINATIONS.trolleyAtB),
    releaseClip(RECIPROCAL_TOOL_CLIPS.releaseTrolleyAtStart,
        'Zone B First — Route Probe to Trolley Start', TOOL_DESTINATIONS.trolleyAtStart),
]);

const motionTag = (targetTag, motionClip, options = {}) => ({
    system: 'motion', targetTag, motionClip, slot: 'transient', hold: true, resume: true, ...options,
});
const motionId = (targetId, motionClip, options = {}) => ({
    system: 'motion', targetId, motionClip, slot: 'transient', hold: true, resume: true, ...options,
});
const commit = (targetTag, slot = 'transient') => ({
    system: 'spatial', effect: 'commit-motion-translation', targetTag, slot,
});
const followTool = (effect, carrierId = null) => ({
    system: 'spatial', effect, targetTag: CALIBRATED_SAMPLE_PART_TAG,
    ...(effect === 'establish-translation-follow' ? { carrierId, slot: 'transient' } : {}),
});

const completeOnly = Object.freeze({ entering: 'invalid', active: 'invalid', exiting: 'invalid', complete: 'clean' });
const completeLink = (from, to) => ({ from, to, compatibility: 'clean', phaseCompatibility: { ...completeOnly } });
const interruptLink = (from, to) => ({
    from, to, compatibility: 'workable',
    phaseCompatibility: { entering: 'workable', active: 'workable', exiting: 'workable', complete: 'invalid' },
});

const move = (id, label, event, entityId, motionClipId, entry, exit) => ({
    id, label, kind: 'bounded', performance: { sceneEvent: event }, entry, exit,
    phaseSource: { entityId, slot: 'transient', motionClipId },
    phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
});

function toolEntities() {
    return TOOL_CHILDREN.map((child) => ({
        definition: child.definition,
        id: `${RECIPROCAL_TOOL_ID}--${child.key}`,
        position: {
            x: RECIPROCAL_TOOL_ANCHOR.x + child.offset.x,
            y: RECIPROCAL_TOOL_ANCHOR.y + child.offset.y,
        },
        initialState: child.initialState,
    }));
}

function releaseFor(event) {
    return new Map([
        [RECIPROCAL_EVENTS.markAFirst, RECIPROCAL_TOOL_CLIPS.releaseMarkAtA],
        [RECIPROCAL_EVENTS.trolleyAFirst, RECIPROCAL_TOOL_CLIPS.releaseMarkAtStart],
        [RECIPROCAL_EVENTS.markBFirst, RECIPROCAL_TOOL_CLIPS.releaseTrolleyAtStart],
        [RECIPROCAL_EVENTS.trolleyBFirst, RECIPROCAL_TOOL_CLIPS.releaseTrolleyAtB],
        [RECIPROCAL_EVENTS.trolleyBDetour, RECIPROCAL_TOOL_CLIPS.releaseTrolleyAtB],
    ]).get(event) ?? null;
}

function bindingByEvent(map, event) {
    const binding = map.sceneDefinition.bindings.find((candidate) => candidate.event === event);
    if (!binding) throw new Error(`Reciprocal tool creation requires Scene event: ${event}`);
    return structuredClone(binding);
}

function pickupResponses(carrierId, carrierTag, carrierClip, { resume = false } = {}) {
    return [
        commit(CALIBRATED_SAMPLE_PART_TAG, 'ambient'),
        followTool('establish-translation-follow', carrierId),
        ...(carrierId === DRAWPLAYER_RIGHT_HAND_ID
            ? [motionId(carrierId, carrierClip, { hold: true, resume })]
            : [motionTag(carrierTag, carrierClip, { hold: true, resume })]),
        motionTag(CALIBRATED_SAMPLE_PART_TAG, TOOL_PICKUP_ACK_CLIP.id, { hold: false, resume }),
    ];
}

function useBinding(map, sourceEvent, event) {
    const source = bindingByEvent(map, sourceEvent);
    return {
        event,
        cooldownMs: 0,
        responses: [
            ...source.responses,
            followTool('release-translation-follow'),
            motionTag(CALIBRATED_SAMPLE_PART_TAG, TOOL_USE_CLIP.id, { hold: true, resume: false }),
        ],
    };
}

function toolBindings(map) {
    return [
        {
            event: RECIPROCAL_TOOL_EVENTS.markPickupAtA, cooldownMs: 0,
            responses: pickupResponses(DRAWPLAYER_RIGHT_HAND_ID, 'drawplayer-mark-i-right-hand', MARK_PICKUP_CLIP.id),
        },
        {
            event: RECIPROCAL_TOOL_EVENTS.markPickupAtStart, cooldownMs: 0,
            responses: pickupResponses(DRAWPLAYER_RIGHT_HAND_ID, 'drawplayer-mark-i-right-hand', MARK_PICKUP_CLIP.id),
        },
        {
            event: RECIPROCAL_TOOL_EVENTS.trolleyPickupAtB, cooldownMs: 0,
            responses: pickupResponses(DOWNSTREAM_PARTICIPANT_CORE_ID, OPEN_GATE_TRAVELLER_TAG, TROLLEY_PICKUP_CLIP.id),
        },
        {
            event: RECIPROCAL_TOOL_EVENTS.trolleyPickupAtStart, cooldownMs: 0,
            responses: pickupResponses(DOWNSTREAM_PARTICIPANT_CORE_ID, OPEN_GATE_TRAVELLER_TAG, TROLLEY_PICKUP_CLIP.id),
        },
        {
            event: RECIPROCAL_TOOL_EVENTS.markPickupInterrupt, cooldownMs: 0,
            responses: [
                commit(DRAWPLAYER_PART_TAG),
                followTool('release-translation-follow'),
                motionTag(CALIBRATED_SAMPLE_PART_TAG, TOOL_PICKUP_INTERRUPTED_CLIP.id, { hold: true, resume: false }),
            ],
        },
        {
            event: RECIPROCAL_TOOL_EVENTS.markPickupResume, cooldownMs: 0,
            responses: pickupResponses(DRAWPLAYER_RIGHT_HAND_ID, 'drawplayer-mark-i-right-hand', MARK_PICKUP_CLIP.id, { resume: true }),
        },
        {
            event: RECIPROCAL_TOOL_EVENTS.trolleyWitnessPickup, cooldownMs: 0,
            responses: [motionTag(OPEN_GATE_TRAVELLER_TAG, 'field-service-trolley-sensor-contact', { hold: true, resume: false })],
        },
        {
            event: RECIPROCAL_TOOL_EVENTS.markCarryInterrupt, cooldownMs: 0,
            responses: [
                commit(DRAWPLAYER_PART_TAG),
                motionTag(CALIBRATED_SAMPLE_PART_TAG, TOOL_CARRY_INTERRUPTED_CLIP.id, { hold: true, resume: false }),
            ],
        },
        {
            event: RECIPROCAL_TOOL_EVENTS.markCarryResume, cooldownMs: 0,
            responses: MARK_CROSS_GROUPS.map(([tag, clip]) => motionTag(tag, clip, { resume: true })),
        },
        {
            event: RECIPROCAL_TOOL_EVENTS.trolleyWitnessCarry, cooldownMs: 0,
            responses: [motionTag(OPEN_GATE_TRAVELLER_TAG, 'field-service-trolley-sensor-contact', { hold: true, resume: false })],
        },
        useBinding(map, 'field-service.mark.b.service', RECIPROCAL_TOOL_EVENTS.markUseAtB),
        useBinding(map, 'field-service.trolley.a.service', RECIPROCAL_TOOL_EVENTS.trolleyUseAtA),
    ];
}

function toolMoves(base) {
    const id = RECIPROCAL_TOOL_MOVE_IDS;
    const moves = structuredClone(base.moves);
    const replace = (moveId, next) => {
        const index = moves.findIndex((candidate) => candidate.id === moveId);
        if (index < 0) throw new Error(`Reciprocal tool creation requires Move: ${moveId}`);
        moves[index] = next;
    };
    replace(id.markBFinalService, move(id.markBFinalService,
        'Mark III — Use and Release Probe at Zone B', RECIPROCAL_TOOL_EVENTS.markUseAtB,
        RECIPROCAL_TOOL_CORE_ID, TOOL_USE_CLIP.id,
        'Mark III and the same probe have arrived at B', 'probe released; Zone B answers explicit use'));
    replace(id.trolleyAFinalService, move(id.trolleyAFinalService,
        'Trolley — Use and Release Probe at Zone A', RECIPROCAL_TOOL_EVENTS.trolleyUseAtA,
        RECIPROCAL_TOOL_CORE_ID, TOOL_USE_CLIP.id,
        'trolley and the same probe have arrived at A', 'probe released; Zone A answers explicit use'));
    moves.push(
        move(id.markPickupAtA, 'Mark III — Pick Up Released Probe at Zone A', RECIPROCAL_TOOL_EVENTS.markPickupAtA,
            DRAWPLAYER_RIGHT_HAND_ID, MARK_PICKUP_CLIP.id, 'probe released beside Mark III at A', 'same probe follows right hand'),
        move(id.markPickupAtStart, 'Mark III — Pick Up Routed Probe at Start', RECIPROCAL_TOOL_EVENTS.markPickupAtStart,
            DRAWPLAYER_RIGHT_HAND_ID, MARK_PICKUP_CLIP.id, 'probe routed to waiting Mark III', 'same probe follows right hand'),
        move(id.trolleyPickupAtB, 'Trolley — Pick Up Released Probe at Zone B', RECIPROCAL_TOOL_EVENTS.trolleyPickupAtB,
            DOWNSTREAM_PARTICIPANT_CORE_ID, TROLLEY_PICKUP_CLIP.id, 'probe released beside trolley at B', 'same probe follows trolley'),
        move(id.trolleyPickupAtStart, 'Trolley — Pick Up Routed Probe at Start', RECIPROCAL_TOOL_EVENTS.trolleyPickupAtStart,
            DOWNSTREAM_PARTICIPANT_CORE_ID, TROLLEY_PICKUP_CLIP.id, 'probe routed to waiting trolley', 'same probe follows trolley'),
        move(id.markPickupInterrupt, 'Interrupt Mark III Probe Pickup', RECIPROCAL_TOOL_EVENTS.markPickupInterrupt,
            RECIPROCAL_TOOL_CORE_ID, TOOL_PICKUP_INTERRUPTED_CLIP.id,
            'pickup active', 'probe and hand positions committed; relation released'),
        move(id.markPickupResume, 'Resume Mark III Probe Pickup', RECIPROCAL_TOOL_EVENTS.markPickupResume,
            DRAWPLAYER_RIGHT_HAND_ID, MARK_PICKUP_CLIP.id, 'pickup paused with same probe', 'same probe follows right hand again'),
        move(id.trolleyWitnessPickup, 'Switch to Trolley — Inspect Interrupted Pickup', RECIPROCAL_TOOL_EVENTS.trolleyWitnessPickup,
            DOWNSTREAM_PARTICIPANT_CORE_ID, 'field-service-trolley-sensor-contact', 'Mark III pickup paused', 'ordinary trolley inspection complete'),
        move(id.markCarryInterrupt, 'Interrupt Mark III Probe Carry', RECIPROCAL_TOOL_EVENTS.markCarryInterrupt,
            RECIPROCAL_TOOL_CORE_ID, TOOL_CARRY_INTERRUPTED_CLIP.id,
            'carry active', 'Mark III and held probe committed together'),
        move(id.markCarryResume, 'Resume Mark III Probe Carry', RECIPROCAL_TOOL_EVENTS.markCarryResume,
            DRAWPLAYER_CORE_ID, MARK_CROSS_CORE_CLIP, 'carry paused with stable relationship', 'Mark III and probe arrive at B'),
        move(id.trolleyWitnessCarry, 'Switch to Trolley — Inspect Interrupted Carry', RECIPROCAL_TOOL_EVENTS.trolleyWitnessCarry,
            DOWNSTREAM_PARTICIPANT_CORE_ID, 'field-service-trolley-sensor-contact', 'Mark III carry paused', 'ordinary trolley inspection complete'),
    );
    return moves;
}

function toolLinks(base) {
    const id = RECIPROCAL_TOOL_MOVE_IDS;
    const removed = new Set([
        `${id.markAFirstService}->${id.markAtoBTravel}`,
        `${id.trolleyAFirstService}->${id.markBSecondTravel}`,
        `${id.trolleyBFirstService}->${id.trolleyBtoATravel}`,
        `${id.markBFirstService}->${id.trolleyASecondTravel}`,
        `${id.trolleyBDetourService}->${id.trolleyBtoATravel}`,
        `${id.markAtoBTravel}->${id.markBFinalService}`,
        `${id.markBSecondTravel}->${id.markBFinalService}`,
        `${id.trolleyBtoATravel}->${id.trolleyAFinalService}`,
        `${id.trolleyASecondTravel}->${id.trolleyAFinalService}`,
    ]);
    const links = structuredClone(base.links).filter((link) => !removed.has(`${link.from}->${link.to}`));
    links.push(
        completeLink(id.markAFirstService, id.markPickupAtA),
        completeLink(id.trolleyAFirstService, id.markPickupAtStart),
        completeLink(id.trolleyBFirstService, id.trolleyPickupAtB),
        completeLink(id.markBFirstService, id.trolleyPickupAtStart),
        completeLink(id.trolleyBDetourService, id.trolleyPickupAtB),

        completeLink(id.markPickupAtA, id.markAtoBTravel),
        completeLink(id.markPickupAtStart, id.markBSecondTravel),
        completeLink(id.trolleyPickupAtB, id.trolleyBtoATravel),
        completeLink(id.trolleyPickupAtStart, id.trolleyASecondTravel),
        completeLink(id.markAtoBTravel, id.markBFinalService),
        completeLink(id.markBSecondTravel, id.markBFinalService),
        completeLink(id.trolleyBtoATravel, id.trolleyAFinalService),
        completeLink(id.trolleyASecondTravel, id.trolleyAFinalService),

        interruptLink(id.markPickupAtA, id.markPickupInterrupt),
        completeLink(id.markPickupInterrupt, id.trolleyWitnessPickup),
        completeLink(id.trolleyWitnessPickup, id.markPickupResume),
        completeLink(id.markPickupResume, id.markAtoBTravel),
        interruptLink(id.markAtoBTravel, id.markCarryInterrupt),
        completeLink(id.markCarryInterrupt, id.trolleyWitnessCarry),
        completeLink(id.trolleyWitnessCarry, id.markCarryResume),
        completeLink(id.markCarryResume, id.markBFinalService),
    );
    return links;
}

function toolRoutes() {
    const id = RECIPROCAL_TOOL_MOVE_IDS;
    const route = (routeId, label, moveIds) => ({ id: routeId, label, moveIds });
    return [
        route('reciprocal-tool-mark-a-then-b', 'A first → Mark III probe carry → B use',
            [id.markAFirstTravel, id.markAFirstService, id.markPickupAtA, id.markAtoBTravel, id.markBFinalService]),
        route('reciprocal-tool-trolley-a-mark-b', 'Trolley A first → probe routes to Mark III → B use',
            [id.trolleyAFirstTravel, id.trolleyAFirstService, id.markPickupAtStart, id.markBSecondTravel, id.markBFinalService]),
        route('reciprocal-tool-trolley-b-then-a', 'B first → trolley probe carry → A use',
            [id.trolleyBFirstTravel, id.trolleyBFirstService, id.trolleyPickupAtB, id.trolleyBtoATravel, id.trolleyAFinalService]),
        route('reciprocal-tool-mark-b-trolley-a', 'Mark III B first → probe routes to trolley → A use',
            [id.markBFirstTravel, id.markBFirstService, id.trolleyPickupAtStart, id.trolleyASecondTravel, id.trolleyAFinalService]),
        route('reciprocal-tool-interrupt-pickup-carry', 'A first → interrupt pickup/carry → switch → resume → use',
            [id.markAFirstTravel, id.markAFirstService, id.markPickupAtA, id.markPickupInterrupt,
                id.trolleyWitnessPickup, id.markPickupResume, id.markAtoBTravel, id.markCarryInterrupt,
                id.trolleyWitnessCarry, id.markCarryResume, id.markBFinalService]),
        route('reciprocal-tool-interrupt-first-zone', 'Interrupt A → B first → trolley probe carry → A use',
            [id.markAFirstTravel, id.trolleyBDetourTravel, id.trolleyBDetourService,
                id.trolleyPickupAtB, id.trolleyBtoATravel, id.trolleyAFinalService]),
    ];
}

function toolRoles(base) {
    const id = RECIPROCAL_TOOL_MOVE_IDS;
    return [
        ...structuredClone(base.directControl?.roles ?? []),
        {
            id: 'reciprocal-tool-probe-mark', label: 'Probe → Mark III',
            targetTags: [CALIBRATED_SAMPLE_PART_TAG], focusTags: [CALIBRATED_SAMPLE_PART_TAG],
            moveIds: [id.markPickupAtA, id.markPickupAtStart, id.markPickupInterrupt, id.markPickupResume],
        },
        {
            id: 'reciprocal-tool-probe-trolley', label: 'Probe → Trolley',
            targetTags: [CALIBRATED_SAMPLE_PART_TAG], focusTags: [CALIBRATED_SAMPLE_PART_TAG],
            moveIds: [id.trolleyPickupAtB, id.trolleyPickupAtStart],
        },
        {
            id: 'reciprocal-tool-trolley-support', label: 'Trolley support',
            targetTags: [OPEN_GATE_TRAVELLER_TAG], focusTags: [OPEN_GATE_TRAVELLER_TAG],
            moveIds: [id.trolleyWitnessPickup, id.trolleyWitnessCarry],
        },
        {
            id: 'reciprocal-tool-mark-carry', label: 'Mark III probe carry',
            targetTags: [DRAWPLAYER_PART_TAG], focusTags: [DRAWPLAYER_PART_TAG],
            moveIds: [id.markCarryInterrupt, id.markCarryResume],
        },
    ];
}

/** Build the physical reciprocal consequence over the preserved 61-entry place. */
export function createReciprocalToolServiceMapData(markIIMapData) {
    const map = createReciprocalTwoZoneConsequenceMapData(markIIMapData);
    const baseNetwork = map.moveNetworkDefinition;

    map.entities.push(...toolEntities());
    map.compoundDefinitions.push({
        id: RECIPROCAL_TOOL_DEFINITION_ID,
        label: 'Reciprocal Service Probe',
        children: structuredClone(TOOL_CHILDREN),
    });
    map.compounds.push({
        id: RECIPROCAL_TOOL_ID,
        definitionId: RECIPROCAL_TOOL_DEFINITION_ID,
        anchor: { ...RECIPROCAL_TOOL_ANCHOR },
        childIds: TOOL_CHILDREN.map((child) => `${RECIPROCAL_TOOL_ID}--${child.key}`),
    });
    map.motionClips.push(
        structuredClone(DOCKED_CLIP),
        ...structuredClone(RELEASE_CLIPS),
        structuredClone(MARK_PICKUP_CLIP),
        structuredClone(TROLLEY_PICKUP_CLIP),
        structuredClone(TOOL_PICKUP_ACK_CLIP),
        structuredClone(TOOL_PICKUP_INTERRUPTED_CLIP),
        structuredClone(TOOL_CARRY_INTERRUPTED_CLIP),
        structuredClone(TOOL_USE_CLIP),
    );

    map.sceneId = RECIPROCAL_TOOL_SCENE_ID;
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: RECIPROCAL_TOOL_SCENE_ID,
        label: 'Cyclops Reciprocal Tool / Component Service v1 — Reactive Object Handling',
        map: RECIPROCAL_TOOL_SCENE_ID,
        bindings: [
            ...map.sceneDefinition.bindings.map((binding) => {
                const clip = releaseFor(binding.event);
                return clip ? {
                    ...binding,
                    responses: [
                        ...binding.responses,
                        motionTag(CALIBRATED_SAMPLE_PART_TAG, clip, { slot: 'ambient', hold: true, resume: false }),
                    ],
                } : binding;
            }),
            ...toolBindings(map),
        ],
    };
    map.moveNetworkDefinition = {
        id: RECIPROCAL_TOOL_NETWORK_ID,
        label: 'Cyclops Reciprocal Tool / Component Service v1 — Finite Physical Consequence',
        subject: structuredClone(baseNetwork.subject),
        initialMoveId: 'idle',
        moves: toolMoves(baseNetwork),
        links: toolLinks(baseNetwork),
        routes: toolRoutes(),
        directControl: { roles: toolRoles(baseNetwork) },
    };
    return map;
}

export const getReciprocalToolPartIds = () =>
    TOOL_CHILDREN.map((child) => `${RECIPROCAL_TOOL_ID}--${child.key}`);

export const RECIPROCAL_TOOL_PRESSURE = Object.freeze({
    finiteReciprocalObjectHandling: 'SUFFICIENT — ONE IDENTITY, 27 MOVES, 32 LINKS AND 6 ROUTES REMAIN EXPLICIT',
    worldConditionedAvailability: 'NOT EARNED — COMPLETED MOVE IDENTITY OWNS THE FINITE RELEASE/HANDLING PATH',
    generalizedPredicates: 'NOT EARNED',
    capabilitySemantics: 'NOT EARNED',
    inventory: 'NOT EARNED',
    ownership: 'NOT EARNED — ONE TRANSIENT TRANSLATION RELATION IS NOT OWNERSHIP',
    localOffsetRelationship: 'NOT EARNED — AUTHORED PROXIMITY PLUS TRANSLATION FOLLOW REMAIN VISUALLY HONEST',
    rotationInheritance: 'NOT EARNED',
    participantCapabilitySemantics: 'NOT EARNED',
    navigationObjectives: 'NOT EARNED',
    authoring: 'FINITE OBJECT BRANCHES ARE VERBOSE BUT INSPECTABLE; NO RUNTIME SEAM EARNED',
});
