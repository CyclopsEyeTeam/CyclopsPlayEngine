// Cyclops Mark III ↔ Trolley Probe Handoff v1 — participant cooperation.
//
// The exact Reciprocal Tool Service place and SAME three-part probe are kept.
// Mark III and the ordinary trolley reach one authored rendezvous, then two
// deliberate inputs release the old translation-follow and establish the new
// one. A second rendezvous returns the probe before final release. The finite
// Move graph owns availability; Scene conducts explicit intent; Motion performs
// travel and acknowledgement; Spatial Commit alone owns runtime position and
// the one-carrier relationship. No transfer transaction, offer state,
// inventory, ownership, participant, capability, task, socket or AI runtime is
// introduced.

import {
    createReciprocalToolServiceMapData,
    RECIPROCAL_TOOL_CORE_ID,
    RECIPROCAL_TOOL_EVENTS,
    RECIPROCAL_TOOL_MOVE_IDS,
} from './reciprocalToolServiceVignette.js?v=mark-trolley-probe-handoff-v1-1';
import {
    DRAWPLAYER_CORE_ID,
    DRAWPLAYER_RIGHT_HAND_ID,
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
import { CALIBRATED_SAMPLE_PART_TAG } from '../calibratedSampleContent.js?v=calibrated-sample-return-v1-1';

export const PROBE_HANDOFF_SCENE_ID = 'cyclops-mark-trolley-probe-handoff-v1';
export const PROBE_HANDOFF_NETWORK_ID = 'cyclops-mark-trolley-probe-handoff-v1';

export const PROBE_HANDOFF_POSITIONS = Object.freeze({
    markRendezvous: Object.freeze({ x: 425, y: 270 }),
    trolleyRendezvous: Object.freeze({ x: 485, y: 290 }),
    trolleyUseB: Object.freeze({ x: 610, y: 270 }),
    markRelease: Object.freeze({ x: 350, y: 360 }),
    markDeparted: Object.freeze({ x: 270, y: 360 }),
    trolleyDeparted: Object.freeze({ x: 560, y: 360 }),
});

export const PROBE_HANDOFF_EVENTS = Object.freeze({
    markRendezvous: 'probe-handoff.mark.rendezvous',
    markRendezvousResume: 'probe-handoff.mark.rendezvous-resume',
    trolleyRendezvous: 'probe-handoff.trolley.rendezvous',
    markOffer: 'probe-handoff.mark.offer-release',
    markReacquire: 'probe-handoff.mark.reacquire',
    markReoffer: 'probe-handoff.mark.reoffer-release',
    trolleyAccept: 'probe-handoff.trolley.accept',
    trolleyCarryToB: 'probe-handoff.trolley.carry-to-b',
    trolleyCarryInterrupt: 'probe-handoff.trolley.carry-interrupt',
    trolleyCarryResume: 'probe-handoff.trolley.carry-resume',
    trolleyUseB: 'probe-handoff.trolley.use-at-b',
    trolleyReturn: 'probe-handoff.trolley.return-rendezvous',
    trolleyOffer: 'probe-handoff.trolley.offer-release',
    markAccept: 'probe-handoff.mark.accept-return',
    markCarryAway: 'probe-handoff.mark.carry-away',
    markFinalRelease: 'probe-handoff.mark.final-release',
    markDepart: 'probe-handoff.mark.depart',
    trolleyDepart: 'probe-handoff.trolley.depart',
});

export const PROBE_HANDOFF_MOVE_IDS = Object.freeze({
    markStart: RECIPROCAL_TOOL_MOVE_IDS.markAFirstTravel,
    markServiceA: RECIPROCAL_TOOL_MOVE_IDS.markAFirstService,
    markAcquire: RECIPROCAL_TOOL_MOVE_IDS.markPickupAtA,
    markRendezvousFirst: 'probe-handoff-mark-rendezvous-first',
    trolleyRendezvousAfterMark: 'probe-handoff-trolley-rendezvous-after-mark',
    trolleyRendezvousFirst: 'probe-handoff-trolley-rendezvous-first',
    markRendezvousAfterTrolley: 'probe-handoff-mark-rendezvous-after-trolley',
    trolleyRendezvousDuringMark: 'probe-handoff-trolley-rendezvous-during-mark',
    markRendezvousResume: 'probe-handoff-mark-rendezvous-resume',
    markOffer: 'probe-handoff-mark-offer-release',
    markReacquire: 'probe-handoff-mark-reacquire',
    markReoffer: 'probe-handoff-mark-reoffer-release',
    trolleyAccept: 'probe-handoff-trolley-accept',
    trolleyCarryToB: 'probe-handoff-trolley-carry-to-b',
    trolleyCarryInterrupt: 'probe-handoff-trolley-carry-interrupt',
    trolleyCarryResume: 'probe-handoff-trolley-carry-resume',
    trolleyUseB: 'probe-handoff-trolley-use-at-b',
    trolleyReturn: 'probe-handoff-trolley-return-rendezvous',
    trolleyOffer: 'probe-handoff-trolley-offer-release',
    markAccept: 'probe-handoff-mark-accept-return',
    markCarryAway: 'probe-handoff-mark-carry-away',
    markFinalRelease: 'probe-handoff-mark-final-release',
    markDepart: 'probe-handoff-mark-depart',
    trolleyDepart: 'probe-handoff-trolley-depart',
});

export const PROBE_HANDOFF_CLIPS = Object.freeze({
    markRendezvous: 'probe-handoff-mark-rendezvous',
    trolleyRendezvous: 'probe-handoff-trolley-rendezvous',
    offer: 'probe-handoff-offer-release',
    accept: 'probe-handoff-explicit-accept',
    trolleyCarryToB: 'probe-handoff-trolley-carry-to-b',
    carryInterrupted: 'probe-handoff-carry-interrupted',
    use: 'probe-handoff-use-at-b',
    trolleyReturn: 'probe-handoff-trolley-return',
    markCarryAway: 'probe-handoff-mark-carry-away',
    finalRelease: 'probe-handoff-final-release',
    markDepart: 'probe-handoff-mark-depart',
    trolleyDepart: 'probe-handoff-trolley-depart',
});

const MARK_AT_A = Object.freeze({ x: 330, y: 239.59895833333334 });
const TROLLEY_START = Object.freeze({ x: 530, y: 390 });

const GROUPS = Object.freeze([
    { key: 'core', tag: 'drawplayer-mark-i-core-line', gait: 0.015 },
    { key: 'left-leg', tag: 'drawplayer-mark-i-left-leg', gait: -0.18 },
    { key: 'right-leg', tag: 'drawplayer-mark-i-right-leg', gait: 0.18 },
    { key: 'left-arm', tag: 'drawplayer-mark-i-left-arm', gait: 0.085 },
    { key: 'right-arm', tag: 'drawplayer-mark-i-right-arm', gait: -0.085 },
]);

const TRAVELS = Object.freeze({
    markRendezvous: Object.freeze({
        kind: 'mark', clip: PROBE_HANDOFF_CLIPS.markRendezvous,
        from: MARK_AT_A, to: PROBE_HANDOFF_POSITIONS.markRendezvous, duration: 1160,
    }),
    trolleyRendezvous: Object.freeze({
        kind: 'trolley', clip: PROBE_HANDOFF_CLIPS.trolleyRendezvous,
        from: TROLLEY_START, to: PROBE_HANDOFF_POSITIONS.trolleyRendezvous, duration: 1260,
    }),
    trolleyCarryToB: Object.freeze({
        kind: 'trolley', clip: PROBE_HANDOFF_CLIPS.trolleyCarryToB,
        from: PROBE_HANDOFF_POSITIONS.trolleyRendezvous, to: PROBE_HANDOFF_POSITIONS.trolleyUseB, duration: 1320,
    }),
    trolleyReturn: Object.freeze({
        kind: 'trolley', clip: PROBE_HANDOFF_CLIPS.trolleyReturn,
        from: PROBE_HANDOFF_POSITIONS.trolleyUseB, to: PROBE_HANDOFF_POSITIONS.trolleyRendezvous, duration: 1320,
    }),
    markCarryAway: Object.freeze({
        kind: 'mark', clip: PROBE_HANDOFF_CLIPS.markCarryAway,
        from: PROBE_HANDOFF_POSITIONS.markRendezvous, to: PROBE_HANDOFF_POSITIONS.markRelease, duration: 1180,
    }),
    markDepart: Object.freeze({
        kind: 'mark', clip: PROBE_HANDOFF_CLIPS.markDepart,
        from: PROBE_HANDOFF_POSITIONS.markRelease, to: PROBE_HANDOFF_POSITIONS.markDeparted, duration: 920,
    }),
    trolleyDepart: Object.freeze({
        kind: 'trolley', clip: PROBE_HANDOFF_CLIPS.trolleyDepart,
        from: PROBE_HANDOFF_POSITIONS.trolleyRendezvous, to: PROBE_HANDOFF_POSITIONS.trolleyDeparted, duration: 980,
    }),
});

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const clipId = (travel, group = null) => `${travel.clip}${group ? `-${group.key}` : ''}`;

function markTravelClip(travel, group) {
    const x = travel.to.x - travel.from.x;
    const y = travel.to.y - travel.from.y;
    const d = travel.duration;
    return {
        id: clipId(travel, group),
        label: `Probe Handoff — ${travel.clip} / ${group.key}`,
        duration: d,
        loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(d * 0.3, x * 0.22), k(d * 0.7, x * 0.72), k(d, x)]),
            track('offsetY', [k(0, 0), k(d * 0.34, y - 3), k(d * 0.72, y + 1), k(d, y)]),
            track('rotation', [k(0, 0), k(d * 0.28, group.gait), k(d * 0.64, -group.gait), k(d, 0)]),
        ],
    };
}

function trolleyTravelClip(travel) {
    const x = travel.to.x - travel.from.x;
    const y = travel.to.y - travel.from.y;
    const d = travel.duration;
    return {
        id: clipId(travel),
        label: `Probe Handoff — ${travel.clip}`,
        duration: d,
        loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(d * 0.3, x * 0.23), k(d * 0.7, x * 0.73), k(d, x)]),
            track('offsetY', [k(0, 0), k(d * 0.34, y * 0.24 - 2), k(d * 0.72, y * 0.75 + 1), k(d, y)]),
            track('brightness', [k(0, 1), k(d * 0.48, 1.07), k(d, 1)]),
        ],
    };
}

const OFFER_CLIP = Object.freeze({
    id: PROBE_HANDOFF_CLIPS.offer,
    label: 'Probe Handoff — Old Carrier Releases',
    duration: 520,
    loop: false,
    tracks: [
        track('offsetY', [k(0, 0), k(190, -5), k(520, 0)]),
        track('scale', [k(0, 1), k(210, 1.12), k(520, 1.02)]),
        track('brightness', [k(0, 1.04), k(210, 1.27), k(520, 1.08)]),
    ],
});

const ACCEPT_CLIP = Object.freeze({
    id: PROBE_HANDOFF_CLIPS.accept,
    label: 'Probe Handoff — New Carrier Explicitly Accepts',
    duration: 540,
    loop: false,
    tracks: [
        track('offsetX', [k(0, 0), k(190, 4), k(540, 0)]),
        track('scale', [k(0, 1.02), k(230, 0.94), k(540, 1)]),
        track('brightness', [k(0, 1.08), k(230, 1.32), k(540, 1.08)]),
    ],
});

const INTERRUPTED_CLIP = Object.freeze({
    id: PROBE_HANDOFF_CLIPS.carryInterrupted,
    label: 'Probe Handoff — Trolley Carry Paused Truthfully',
    duration: 280,
    loop: false,
    tracks: [
        track('scale', [k(0, 1), k(140, 1.06), k(280, 1)]),
        track('brightness', [k(0, 1.08), k(140, 1.2), k(280, 1.03)]),
    ],
});

const USE_CLIP = Object.freeze({
    id: PROBE_HANDOFF_CLIPS.use,
    label: 'Probe Handoff — Same Probe Used at Zone B',
    duration: 760,
    loop: false,
    tracks: [
        track('rotation', [k(0, 0), k(250, -0.15), k(510, 0.11), k(760, 0)]),
        track('scale', [k(0, 1), k(270, 1.15), k(760, 1.02)]),
        track('brightness', [k(0, 1.06), k(270, 1.38), k(760, 1.09)]),
        track('colorInfluence.coolness', [k(0, 0.02), k(300, 0.17), k(760, 0.05)]),
    ],
});

const FINAL_RELEASE_CLIP = Object.freeze({
    id: PROBE_HANDOFF_CLIPS.finalRelease,
    label: 'Probe Handoff — Final World Release',
    duration: 620,
    loop: false,
    tracks: [
        track('offsetY', [k(0, 0), k(240, 5), k(620, 8)]),
        track('scale', [k(0, 1), k(260, 1.08), k(620, 1)]),
        track('brightness', [k(0, 1.08), k(260, 1.24), k(620, 1.02)]),
    ],
});

const motionTag = (targetTag, motionClip, options = {}) => ({
    system: 'motion', targetTag, motionClip, slot: 'transient', hold: true, resume: false, ...options,
});
const motionId = (targetId, motionClip, options = {}) => ({
    system: 'motion', targetId, motionClip, slot: 'transient', hold: true, resume: false, ...options,
});
const commit = (targetTag) => ({
    system: 'spatial', effect: 'commit-motion-translation', targetTag, slot: 'transient',
});
const followProbe = (effect, carrierId = null) => ({
    system: 'spatial', effect, targetTag: CALIBRATED_SAMPLE_PART_TAG,
    ...(effect === 'establish-translation-follow' ? { carrierId, slot: 'transient' } : {}),
});

function markTravelResponses(travel, { resume = false } = {}) {
    return [
        commit(OPEN_GATE_TRAVELLER_TAG),
        ...GROUPS.map((group) => motionTag(group.tag, clipId(travel, group), { resume })),
    ];
}

function trolleyTravelResponses(travel, { resume = false } = {}) {
    return [
        commit(DRAWPLAYER_PART_TAG),
        motionTag(OPEN_GATE_TRAVELLER_TAG, clipId(travel), { resume }),
    ];
}

function bindingByEvent(map, event) {
    const binding = map.sceneDefinition.bindings.find((candidate) => candidate.event === event);
    if (!binding) throw new Error(`Probe handoff requires Scene event: ${event}`);
    return structuredClone(binding);
}

function transferBindings(map) {
    const event = PROBE_HANDOFF_EVENTS;
    const zoneB = bindingByEvent(map, 'field-service.trolley.b.service');
    return [
        { event: event.markRendezvous, cooldownMs: 0, responses: markTravelResponses(TRAVELS.markRendezvous) },
        { event: event.markRendezvousResume, cooldownMs: 0, responses: markTravelResponses(TRAVELS.markRendezvous, { resume: true }) },
        { event: event.trolleyRendezvous, cooldownMs: 0, responses: trolleyTravelResponses(TRAVELS.trolleyRendezvous) },
        {
            event: event.markOffer, cooldownMs: 0,
            responses: [
                commit(DRAWPLAYER_PART_TAG),
                followProbe('release-translation-follow'),
                motionId(DRAWPLAYER_RIGHT_HAND_ID, OFFER_CLIP.id),
                motionTag(CALIBRATED_SAMPLE_PART_TAG, OFFER_CLIP.id),
            ],
        },
        {
            event: event.markReacquire, cooldownMs: 0,
            responses: [
                commit(DRAWPLAYER_PART_TAG),
                followProbe('establish-translation-follow', DRAWPLAYER_RIGHT_HAND_ID),
                motionId(DRAWPLAYER_RIGHT_HAND_ID, ACCEPT_CLIP.id),
                motionTag(CALIBRATED_SAMPLE_PART_TAG, ACCEPT_CLIP.id),
            ],
        },
        {
            event: event.markReoffer, cooldownMs: 0,
            responses: [
                commit(DRAWPLAYER_PART_TAG),
                followProbe('release-translation-follow'),
                motionId(DRAWPLAYER_RIGHT_HAND_ID, OFFER_CLIP.id),
                motionTag(CALIBRATED_SAMPLE_PART_TAG, OFFER_CLIP.id),
            ],
        },
        {
            event: event.trolleyAccept, cooldownMs: 0,
            responses: [
                commit(OPEN_GATE_TRAVELLER_TAG),
                followProbe('establish-translation-follow', DOWNSTREAM_PARTICIPANT_CORE_ID),
                motionTag(OPEN_GATE_TRAVELLER_TAG, ACCEPT_CLIP.id),
                motionTag(CALIBRATED_SAMPLE_PART_TAG, ACCEPT_CLIP.id),
            ],
        },
        { event: event.trolleyCarryToB, cooldownMs: 0, responses: trolleyTravelResponses(TRAVELS.trolleyCarryToB) },
        {
            event: event.trolleyCarryInterrupt, cooldownMs: 0,
            responses: [
                commit(OPEN_GATE_TRAVELLER_TAG),
                motionTag(CALIBRATED_SAMPLE_PART_TAG, INTERRUPTED_CLIP.id),
            ],
        },
        { event: event.trolleyCarryResume, cooldownMs: 0, responses: trolleyTravelResponses(TRAVELS.trolleyCarryToB, { resume: true }) },
        {
            event: event.trolleyUseB,
            cooldownMs: 0,
            responses: [
                ...zoneB.responses,
                motionTag(CALIBRATED_SAMPLE_PART_TAG, USE_CLIP.id),
            ],
        },
        { event: event.trolleyReturn, cooldownMs: 0, responses: trolleyTravelResponses(TRAVELS.trolleyReturn) },
        {
            event: event.trolleyOffer, cooldownMs: 0,
            responses: [
                commit(OPEN_GATE_TRAVELLER_TAG),
                followProbe('release-translation-follow'),
                motionTag(OPEN_GATE_TRAVELLER_TAG, OFFER_CLIP.id),
                motionTag(CALIBRATED_SAMPLE_PART_TAG, OFFER_CLIP.id),
            ],
        },
        {
            event: event.markAccept, cooldownMs: 0,
            responses: [
                commit(DRAWPLAYER_PART_TAG),
                followProbe('establish-translation-follow', DRAWPLAYER_RIGHT_HAND_ID),
                motionId(DRAWPLAYER_RIGHT_HAND_ID, ACCEPT_CLIP.id),
                motionTag(CALIBRATED_SAMPLE_PART_TAG, ACCEPT_CLIP.id),
            ],
        },
        { event: event.markCarryAway, cooldownMs: 0, responses: markTravelResponses(TRAVELS.markCarryAway) },
        {
            event: event.markFinalRelease, cooldownMs: 0,
            responses: [
                commit(DRAWPLAYER_PART_TAG),
                followProbe('release-translation-follow'),
                motionId(DRAWPLAYER_RIGHT_HAND_ID, FINAL_RELEASE_CLIP.id),
                motionTag(CALIBRATED_SAMPLE_PART_TAG, FINAL_RELEASE_CLIP.id),
            ],
        },
        { event: event.markDepart, cooldownMs: 0, responses: markTravelResponses(TRAVELS.markDepart) },
        { event: event.trolleyDepart, cooldownMs: 0, responses: trolleyTravelResponses(TRAVELS.trolleyDepart) },
    ];
}

const completeOnly = Object.freeze({ entering: 'invalid', active: 'invalid', exiting: 'invalid', complete: 'clean' });
const completeLink = (from, to) => ({ from, to, compatibility: 'clean', phaseCompatibility: { ...completeOnly } });
const unrestrictedLink = (from, to) => ({ from, to, compatibility: 'clean' });
const interruptLink = (from, to) => ({
    from, to, compatibility: 'workable',
    phaseCompatibility: { entering: 'workable', active: 'workable', exiting: 'workable', complete: 'invalid' },
});

function sourceMove(network, id) {
    const found = network.moves.find((candidate) => candidate.id === id);
    if (!found) throw new Error(`Probe handoff requires Move: ${id}`);
    return structuredClone(found);
}

const boundedMove = (id, label, event, entityId, motionClipId, entry, exit) => ({
    id, label, kind: 'bounded', performance: { sceneEvent: event }, entry, exit,
    phaseSource: { entityId, slot: 'transient', motionClipId },
    phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
});

function markTravelMove(id, label, travel, event = PROBE_HANDOFF_EVENTS.markRendezvous) {
    return boundedMove(id, label, event, DRAWPLAYER_CORE_ID, clipId(travel, GROUPS[0]),
        'Mark III begins from current committed World truth', 'Mark III reaches the authored handoff area');
}

function trolleyTravelMove(id, label, travel, event = PROBE_HANDOFF_EVENTS.trolleyRendezvous) {
    return boundedMove(id, label, event, DOWNSTREAM_PARTICIPANT_CORE_ID, clipId(travel),
        'trolley begins from current committed World truth', 'trolley reaches the authored destination');
}

function handoffMoves(base) {
    const id = PROBE_HANDOFF_MOVE_IDS;
    const event = PROBE_HANDOFF_EVENTS;
    return [
        sourceMove(base, 'idle'),
        sourceMove(base, id.markStart),
        sourceMove(base, id.markServiceA),
        sourceMove(base, id.markAcquire),
        markTravelMove(id.markRendezvousFirst, 'Mark III — Carry Probe to Rendezvous', TRAVELS.markRendezvous),
        trolleyTravelMove(id.trolleyRendezvousAfterMark, 'Trolley — Join Mark III at Rendezvous', TRAVELS.trolleyRendezvous),
        trolleyTravelMove(id.trolleyRendezvousFirst, 'Switch to Trolley — Reach Rendezvous First', TRAVELS.trolleyRendezvous),
        markTravelMove(id.markRendezvousAfterTrolley, 'Return to Mark III — Carry Probe to Waiting Trolley', TRAVELS.markRendezvous),
        trolleyTravelMove(id.trolleyRendezvousDuringMark, 'Interrupt Mark III — Move Trolley to Rendezvous', TRAVELS.trolleyRendezvous),
        markTravelMove(id.markRendezvousResume, 'Return to Mark III — Resume Probe Carry', TRAVELS.markRendezvous, event.markRendezvousResume),
        boundedMove(id.markOffer, 'Mark III Right Hand — Release Probe for Trolley', event.markOffer,
            RECIPROCAL_TOOL_CORE_ID, OFFER_CLIP.id,
            'both participants are present; the probe still follows only Mark III',
            'old carrier cleared; probe waits as stable World truth'),
        boundedMove(id.markReacquire, 'Mark III Right Hand — Abort Transfer and Reacquire', event.markReacquire,
            RECIPROCAL_TOOL_CORE_ID, ACCEPT_CLIP.id,
            'released probe waits between participants', 'probe follows only Mark III again'),
        boundedMove(id.markReoffer, 'Mark III Right Hand — Re-release Probe', event.markReoffer,
            RECIPROCAL_TOOL_CORE_ID, OFFER_CLIP.id,
            'Mark III reacquired the same waiting probe', 'probe returns to stable uncarried World truth'),
        boundedMove(id.trolleyAccept, 'Trolley — Explicitly Accept Released Probe', event.trolleyAccept,
            RECIPROCAL_TOOL_CORE_ID, ACCEPT_CLIP.id,
            'old carrier is already clear and the same probe waits', 'probe follows only the trolley'),
        trolleyTravelMove(id.trolleyCarryToB, 'Trolley — Carry Same Probe to Zone B', TRAVELS.trolleyCarryToB, event.trolleyCarryToB),
        boundedMove(id.trolleyCarryInterrupt, 'Interrupt Trolley Probe Carry', event.trolleyCarryInterrupt,
            RECIPROCAL_TOOL_CORE_ID, INTERRUPTED_CLIP.id,
            'trolley carry is active', 'trolley and probe share committed current World truth'),
        trolleyTravelMove(id.trolleyCarryResume, 'Resume Trolley Probe Carry', TRAVELS.trolleyCarryToB, event.trolleyCarryResume),
        boundedMove(id.trolleyUseB, 'Trolley — Use Same Probe at Zone B', event.trolleyUseB,
            RECIPROCAL_TOOL_CORE_ID, USE_CLIP.id,
            'trolley and probe have genuinely arrived at Zone B',
            'existing Zone B owners answer while the trolley retains the probe'),
        trolleyTravelMove(id.trolleyReturn, 'Trolley — Return Probe to Rendezvous', TRAVELS.trolleyReturn, event.trolleyReturn),
        boundedMove(id.trolleyOffer, 'Trolley — Release Probe Back to Mark III', event.trolleyOffer,
            RECIPROCAL_TOOL_CORE_ID, OFFER_CLIP.id,
            'both participants are together; only trolley carries the probe',
            'trolley carrier cleared; probe waits as stable World truth'),
        boundedMove(id.markAccept, 'Mark III Right Hand — Explicitly Accept Returned Probe', event.markAccept,
            RECIPROCAL_TOOL_CORE_ID, ACCEPT_CLIP.id,
            'trolley has already released the same probe', 'probe follows only Mark III right hand'),
        markTravelMove(id.markCarryAway, 'Mark III — Carry Returned Probe Away', TRAVELS.markCarryAway, event.markCarryAway),
        boundedMove(id.markFinalRelease, 'Mark III Right Hand — Final World Release', event.markFinalRelease,
            RECIPROCAL_TOOL_CORE_ID, FINAL_RELEASE_CLIP.id,
            'Mark III has moved away with the returned probe', 'probe is stable and completely independent'),
        markTravelMove(id.markDepart, 'Move Mark III Independently After Release', TRAVELS.markDepart, event.markDepart),
        trolleyTravelMove(id.trolleyDepart, 'Move Trolley Independently After Release', TRAVELS.trolleyDepart, event.trolleyDepart),
    ];
}

function handoffLinks() {
    const id = PROBE_HANDOFF_MOVE_IDS;
    return [
        unrestrictedLink('idle', id.markStart),
        completeLink(id.markStart, id.markServiceA),
        completeLink(id.markServiceA, id.markAcquire),
        completeLink(id.markAcquire, id.markRendezvousFirst),
        completeLink(id.markAcquire, id.trolleyRendezvousFirst),

        completeLink(id.markRendezvousFirst, id.trolleyRendezvousAfterMark),
        completeLink(id.trolleyRendezvousAfterMark, id.markOffer),
        completeLink(id.trolleyRendezvousFirst, id.markRendezvousAfterTrolley),
        completeLink(id.markRendezvousAfterTrolley, id.markOffer),

        interruptLink(id.markRendezvousFirst, id.trolleyRendezvousDuringMark),
        completeLink(id.trolleyRendezvousDuringMark, id.markRendezvousResume),
        completeLink(id.markRendezvousResume, id.markOffer),

        completeLink(id.markOffer, id.trolleyAccept),
        completeLink(id.markOffer, id.markReacquire),
        completeLink(id.markReacquire, id.markReoffer),
        completeLink(id.markReoffer, id.trolleyAccept),
        completeLink(id.markReoffer, id.markReacquire),

        completeLink(id.trolleyAccept, id.trolleyCarryToB),
        interruptLink(id.trolleyCarryToB, id.trolleyCarryInterrupt),
        completeLink(id.trolleyCarryInterrupt, id.trolleyCarryResume),
        completeLink(id.trolleyCarryToB, id.trolleyUseB),
        completeLink(id.trolleyCarryResume, id.trolleyUseB),
        completeLink(id.trolleyUseB, id.trolleyReturn),
        completeLink(id.trolleyReturn, id.trolleyOffer),
        completeLink(id.trolleyOffer, id.markAccept),
        completeLink(id.markAccept, id.markCarryAway),
        completeLink(id.markCarryAway, id.markFinalRelease),

        completeLink(id.markFinalRelease, id.markDepart),
        completeLink(id.markFinalRelease, id.trolleyDepart),
        completeLink(id.markDepart, id.trolleyDepart),
        completeLink(id.trolleyDepart, id.markDepart),
    ];
}

function handoffRoutes() {
    const id = PROBE_HANDOFF_MOVE_IDS;
    const route = (routeId, label, moveIds) => ({ id: routeId, label, moveIds });
    const prefix = [id.markStart, id.markServiceA, id.markAcquire];
    const suffix = [id.markOffer, id.trolleyAccept, id.trolleyCarryToB, id.trolleyUseB,
        id.trolleyReturn, id.trolleyOffer, id.markAccept, id.markCarryAway, id.markFinalRelease,
        id.markDepart, id.trolleyDepart];
    return [
        route('probe-handoff-mark-first', 'Mark acquires → rendezvous → trolley use → return → release',
            [...prefix, id.markRendezvousFirst, id.trolleyRendezvousAfterMark, ...suffix]),
        route('probe-handoff-trolley-first', 'Trolley waits first → Mark arrives with probe → handoff cycle',
            [...prefix, id.trolleyRendezvousFirst, id.markRendezvousAfterTrolley, ...suffix]),
        route('probe-handoff-interrupted', 'Interrupted approach and carry → truthful resume → complete cooperation',
            [...prefix, id.markRendezvousFirst, id.trolleyRendezvousDuringMark, id.markRendezvousResume,
                id.markOffer, id.markReacquire, id.markReoffer, id.trolleyAccept,
                id.trolleyCarryToB, id.trolleyCarryInterrupt, id.trolleyCarryResume,
                id.trolleyUseB, id.trolleyReturn, id.trolleyOffer, id.markAccept,
                id.markCarryAway, id.markFinalRelease]),
    ];
}

function role(id, label, targetTags, focusTags, moveIds) {
    return { id, label, targetTags, focusTags, moveIds };
}

function handoffRoles() {
    const id = PROBE_HANDOFF_MOVE_IDS;
    return [
        role('probe-handoff-mark-travel', 'Control Mark III', [DRAWPLAYER_PART_TAG], [DRAWPLAYER_PART_TAG],
            [id.markStart, id.markRendezvousFirst, id.markRendezvousAfterTrolley,
                id.markRendezvousResume, id.markCarryAway, id.markDepart]),
        role('probe-handoff-zone-a', 'Service Zone A', [ALIGNMENT_FIXTURE_PART_TAG], [ALIGNMENT_FIXTURE_PART_TAG],
            [id.markServiceA]),
        role('probe-handoff-probe-acquire', 'Acquire Service Probe', [CALIBRATED_SAMPLE_PART_TAG], [CALIBRATED_SAMPLE_PART_TAG],
            [id.markAcquire]),
        // The actual carrier and authored performance remain the right hand.
        // The whole 18-part body is the selection surface because several
        // ordinary Mark parts overlap that small hand in screen space.
        role('probe-handoff-mark-hand', 'Mark III Right-Hand Handoff', [DRAWPLAYER_PART_TAG], [DRAWPLAYER_PART_TAG],
            [id.markOffer, id.markReacquire, id.markReoffer, id.markAccept, id.markFinalRelease]),
        role('probe-handoff-trolley-control', 'Control Trolley', [OPEN_GATE_TRAVELLER_TAG], [OPEN_GATE_TRAVELLER_TAG],
            [id.trolleyRendezvousAfterMark, id.trolleyRendezvousFirst, id.trolleyRendezvousDuringMark,
                id.trolleyCarryToB, id.trolleyCarryInterrupt, id.trolleyCarryResume,
                id.trolleyReturn, id.trolleyAccept, id.trolleyOffer, id.trolleyDepart]),
        role('probe-handoff-zone-b', 'Use Probe at Zone B', [FAR_SIDE_SERVICE_TARGET_TAG], [FAR_SIDE_SERVICE_TARGET_TAG],
            [id.trolleyUseB]),
    ];
}

/** Build the bounded two-participant cooperation over the exact 64-entry place. */
export function createMarkTrolleyProbeHandoffMapData(markIIMapData) {
    const map = createReciprocalToolServiceMapData(markIIMapData);
    const baseNetwork = map.moveNetworkDefinition;

    for (const travel of Object.values(TRAVELS)) {
        if (travel.kind === 'mark') {
            for (const group of GROUPS) map.motionClips.push(markTravelClip(travel, group));
        } else {
            map.motionClips.push(trolleyTravelClip(travel));
        }
    }
    map.motionClips.push(
        structuredClone(OFFER_CLIP),
        structuredClone(ACCEPT_CLIP),
        structuredClone(INTERRUPTED_CLIP),
        structuredClone(USE_CLIP),
        structuredClone(FINAL_RELEASE_CLIP),
    );

    map.sceneId = PROBE_HANDOFF_SCENE_ID;
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: PROBE_HANDOFF_SCENE_ID,
        label: 'Cyclops Mark III ↔ Trolley Probe Handoff v1 — Participant Cooperation',
        map: PROBE_HANDOFF_SCENE_ID,
        bindings: [...map.sceneDefinition.bindings, ...transferBindings(map)],
    };
    map.moveNetworkDefinition = {
        id: PROBE_HANDOFF_NETWORK_ID,
        label: 'Cyclops Mark III ↔ Trolley Probe Handoff v1 — Explicit Sequential Transfer',
        subject: structuredClone(baseNetwork.subject),
        initialMoveId: 'idle',
        moves: handoffMoves(baseNetwork),
        links: handoffLinks(),
        routes: handoffRoutes(),
        directControl: { roles: handoffRoles() },
    };
    return map;
}

export const PROBE_HANDOFF_PRESSURE = Object.freeze({
    explicitParticipantHandoff: 'SUFFICIENT — TWO EXPLICIT ACTIONS AND ONE STABLE UN-CARRIED WORLD STATE',
    transferTransactionSemantics: 'NOT EARNED',
    offerAcceptSemantics: 'NOT EARNED — FINITE MOVE IDENTITY AND ORDINARY SCENE EVENTS ARE CLEAR',
    dualMultipleCarrier: 'NOT EARNED — SPATIAL COMMIT CORRECTLY REJECTS A SECOND CARRIER',
    inventory: 'NOT EARNED',
    ownership: 'NOT EARNED — TRANSLATION-FOLLOW IS TEMPORARY MOTION, NOT POSSESSION',
    localOffsetRelationship: 'NOT EARNED — AUTHORED RENDEZVOUS AND CURRENT TRANSLATION BASELINE ARE SUFFICIENT',
    socketsGrips: 'NOT EARNED',
    capabilitySemantics: 'NOT EARNED',
    cooperationTaskSemantics: 'NOT EARNED — HUMAN-DIRECTED FINITE COMPOSITION REMAINS LEGIBLE',
    characterAsInterface: 'SUFFICIENT — MARK BODY SELECTS THE RIGHT-HAND ACTION; TROLLEY, PROBE AND TARGET REMAIN DIRECT',
});
