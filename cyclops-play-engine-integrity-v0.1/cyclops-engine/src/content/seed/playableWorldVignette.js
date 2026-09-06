// Cyclops Playable World v1 — direct authored possibility.
//
// The readable direct-control workshop gains three small, independent
// opportunities. They are ordinary authored Move/Scene/Motion choices, not an
// objective, scheduler or new world-condition owner. Any choice may follow any
// other; choosing a different one replaces the previous existing `transient`
// Motion slot through Presentation's established last-request-wins behaviour.

import { createDirectControlWorkshopMapData } from './directControlWorkshopVignette.js?v=playable-world-v1-1';
import { DRAWPLAYER_CORE_ID, DRAWPLAYER_PART_TAG } from './drawplayerMarkIIIWorldVignette.js?v=9';
import {
    ALIGNMENT_APPROACH_MOVE_ID,
    ALIGNMENT_FIXTURE_LIGHT_ID,
} from './drawplayerTwoHandAlignmentVignette.js?v=direct-control-workshop-v1-1';
import {
    DOWNSTREAM_PARTICIPANT_CORE_ID,
    DOWNSTREAM_TARGET_CORE_ID,
} from './installedBeamDownstreamTaskVignette.js?v=direct-control-workshop-v1-1';
import { ALIGNMENT_FIXTURE_PART_TAG } from '../drawplayerAlignmentContent.js?v=two-hand-alignment-v1-1';
import { OPEN_GATE_TRAVELLER_TAG } from '../openGateTravellerContent.js?v=open-gate-traversal-v1-1';
import { FAR_SIDE_SERVICE_TARGET_TAG } from '../farSideServiceContent.js?v=far-side-maintenance-v1-1';

export const PLAYABLE_WORLD_SCENE_ID = 'cyclops-playable-world-v1';
export const PLAYABLE_WORLD_NETWORK_ID = 'cyclops-playable-world-v1';

export const FIXTURE_OBSERVE_EVENT = 'playable-world.fixture.observe';
export const TROLLEY_EXERCISE_EVENT = 'playable-world.trolley.exercise';
export const RELAY_PING_EVENT = 'playable-world.relay.ping';

export const FIXTURE_OBSERVE_MOVE_ID = 'playable-world-fixture-observe';
export const TROLLEY_EXERCISE_MOVE_ID = 'playable-world-trolley-exercise';
export const RELAY_PING_MOVE_ID = 'playable-world-relay-ping';

export const PLAYER_SURVEY_CLIP_ID = 'playable-world-mark-iii-survey';
export const FIXTURE_RESPONSE_CLIP_ID = 'playable-world-fixture-response';
export const TROLLEY_RESPONSE_CLIP_ID = 'playable-world-trolley-response';
export const RELAY_RESPONSE_CLIP_ID = 'playable-world-relay-response';
export const CHOICE_SETTLE_CLIP_ID = 'playable-world-choice-settle';

const CHOICE_SLOT = 'transient';
const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });

const CHOICE_CLIPS = Object.freeze([
    {
        id: PLAYER_SURVEY_CLIP_ID,
        label: 'Playable World — Mark III Surveys Fixture',
        duration: 820,
        loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(280, 7), k(520, 11), k(820, 0)]),
            track('offsetY', [k(0, 0), k(360, -2), k(820, 0)]),
            track('brightness', [k(0, 1), k(430, 1.055), k(820, 1)]),
        ],
    },
    {
        id: FIXTURE_RESPONSE_CLIP_ID,
        label: 'Playable World — Fixture Answers Observation',
        duration: 820,
        loop: false,
        tracks: [
            track('scale', [k(0, 1), k(310, 1.035), k(560, 1.018), k(820, 1)]),
            track('brightness', [k(0, 1), k(260, 1.16), k(590, 1.07), k(820, 1)]),
        ],
    },
    {
        id: TROLLEY_RESPONSE_CLIP_ID,
        label: 'Playable World — Inspection Trolley Sensor Exercise',
        duration: 760,
        loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(230, 6), k(470, -3), k(760, 0)]),
            track('brightness', [k(0, 1), k(290, 1.13), k(760, 1)]),
        ],
    },
    {
        id: RELAY_RESPONSE_CLIP_ID,
        label: 'Playable World — Far-Side Relay Ping',
        duration: 900,
        loop: false,
        tracks: [
            track('rotation', [k(0, 0), k(300, 0.12), k(610, -0.07), k(900, 0)]),
            track('brightness', [k(0, 1), k(240, 1.18), k(620, 1.08), k(900, 1)]),
        ],
    },
    {
        id: CHOICE_SETTLE_CLIP_ID,
        label: 'Playable World — Previous Opportunity Settles',
        duration: 1,
        loop: false,
        tracks: [track('brightness', [k(0, 1), k(1, 1)])],
    },
]);

const motion = (targetTag, motionClip) => ({
    system: 'motion', targetTag, motionClip, slot: CHOICE_SLOT, hold: false, resume: false,
});

function binding(event, activeResponses, resetTags) {
    return {
        event,
        cooldownMs: 0,
        responses: [
            ...activeResponses,
            ...resetTags.map((targetTag) => motion(targetTag, CHOICE_SETTLE_CLIP_ID)),
        ],
    };
}

const choiceMoves = () => [
    {
        id: FIXTURE_OBSERVE_MOVE_ID,
        label: 'Observe Alignment Fixture',
        kind: 'bounded',
        performance: { sceneEvent: FIXTURE_OBSERVE_EVENT },
        entry: 'fixture quiet; Mark III free to choose',
        exit: 'fixture acknowledged without changing workshop truth',
        phaseSource: { entityId: ALIGNMENT_FIXTURE_LIGHT_ID, slot: CHOICE_SLOT, motionClipId: FIXTURE_RESPONSE_CLIP_ID },
        phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
    },
    {
        id: TROLLEY_EXERCISE_MOVE_ID,
        label: 'Exercise Inspection Trolley',
        kind: 'bounded',
        performance: { sceneEvent: TROLLEY_EXERCISE_EVENT },
        entry: 'trolley available as an ordinary participant',
        exit: 'sensor exercise complete; position truth unchanged',
        phaseSource: { entityId: DOWNSTREAM_PARTICIPANT_CORE_ID, slot: CHOICE_SLOT, motionClipId: TROLLEY_RESPONSE_CLIP_ID },
        phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
    },
    {
        id: RELAY_PING_MOVE_ID,
        label: 'Ping Far-Side Relay',
        kind: 'bounded',
        performance: { sceneEvent: RELAY_PING_EVENT },
        entry: 'relay present; no task or arrival implied',
        exit: 'relay answered locally without becoming completed work',
        phaseSource: { entityId: DOWNSTREAM_TARGET_CORE_ID, slot: CHOICE_SLOT, motionClipId: RELAY_RESPONSE_CLIP_ID },
        phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
    },
];

const CHOICE_MOVE_IDS = Object.freeze([
    FIXTURE_OBSERVE_MOVE_ID,
    TROLLEY_EXERCISE_MOVE_ID,
    RELAY_PING_MOVE_ID,
]);

function choiceLinks() {
    const links = CHOICE_MOVE_IDS.map((to) => ({ from: 'idle', to, compatibility: 'clean' }));
    for (const from of CHOICE_MOVE_IDS) {
        for (const to of CHOICE_MOVE_IDS) {
            links.push({
                from,
                to,
                compatibility: 'clean',
                phaseCompatibility: {
                    entering: from === to ? 'invalid' : 'workable',
                    active: from === to ? 'invalid' : 'workable',
                    exiting: from === to ? 'invalid' : 'workable',
                    complete: 'clean',
                },
            });
        }
        links.push({
            from,
            to: ALIGNMENT_APPROACH_MOVE_ID,
            compatibility: 'clean',
            phaseCompatibility: { entering: 'invalid', active: 'invalid', exiting: 'invalid', complete: 'clean' },
        });
    }
    return links;
}

/** Extend the real direct-control workshop with three finite free choices. */
export function createPlayableWorldMapData(markIIMapData) {
    const map = createDirectControlWorkshopMapData(markIIMapData);
    map.sceneId = PLAYABLE_WORLD_SCENE_ID;
    map.motionClips.push(...CHOICE_CLIPS.map((clip) => structuredClone(clip)));
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: PLAYABLE_WORLD_SCENE_ID,
        label: 'Cyclops Playable World v1 — Direct Authored Possibility',
        map: PLAYABLE_WORLD_SCENE_ID,
        bindings: [
            ...map.sceneDefinition.bindings,
            binding(FIXTURE_OBSERVE_EVENT, [
                motion(DRAWPLAYER_PART_TAG, PLAYER_SURVEY_CLIP_ID),
                motion(ALIGNMENT_FIXTURE_PART_TAG, FIXTURE_RESPONSE_CLIP_ID),
            ], [OPEN_GATE_TRAVELLER_TAG, FAR_SIDE_SERVICE_TARGET_TAG]),
            binding(TROLLEY_EXERCISE_EVENT, [
                motion(OPEN_GATE_TRAVELLER_TAG, TROLLEY_RESPONSE_CLIP_ID),
            ], [DRAWPLAYER_PART_TAG, ALIGNMENT_FIXTURE_PART_TAG, FAR_SIDE_SERVICE_TARGET_TAG]),
            binding(RELAY_PING_EVENT, [
                motion(FAR_SIDE_SERVICE_TARGET_TAG, RELAY_RESPONSE_CLIP_ID),
            ], [DRAWPLAYER_PART_TAG, ALIGNMENT_FIXTURE_PART_TAG, OPEN_GATE_TRAVELLER_TAG]),
        ],
    };

    map.moveNetworkDefinition = {
        ...map.moveNetworkDefinition,
        id: PLAYABLE_WORLD_NETWORK_ID,
        label: 'Cyclops Playable World v1 — Three Legitimate Opportunities',
        moves: [...map.moveNetworkDefinition.moves, ...choiceMoves()],
        links: [...map.moveNetworkDefinition.links, ...choiceLinks()],
        directControl: {
            roles: [
                ...map.moveNetworkDefinition.directControl.roles,
                {
                    id: 'free-fixture-observation',
                    label: 'Observe Alignment Fixture',
                    targetTags: [ALIGNMENT_FIXTURE_PART_TAG],
                    focusTags: [ALIGNMENT_FIXTURE_PART_TAG],
                    moveIds: [FIXTURE_OBSERVE_MOVE_ID],
                },
                {
                    id: 'free-trolley-exercise',
                    label: 'Exercise Inspection Trolley',
                    targetTags: [OPEN_GATE_TRAVELLER_TAG],
                    focusTags: [OPEN_GATE_TRAVELLER_TAG],
                    moveIds: [TROLLEY_EXERCISE_MOVE_ID],
                },
                {
                    id: 'free-relay-ping',
                    label: 'Ping Far-Side Relay',
                    targetTags: [FAR_SIDE_SERVICE_TARGET_TAG],
                    focusTags: [FAR_SIDE_SERVICE_TARGET_TAG],
                    moveIds: [RELAY_PING_MOVE_ID],
                },
            ],
        },
    };
    return map;
}

export const PLAYABLE_WORLD_PRESSURE = Object.freeze({
    contextualActionAvailability: 'ALREADY SUFFICIENT — FINITE LINKS PLUS AUTHORED ROLES',
    worldConditionedAvailability: 'NOT EARNED',
    moveNetworkV2: 'NOT EARNED',
    actionScoring: 'NOT EARNED',
    influencer: 'NOT EARNED',
    mood: 'NOT EARNED',
    aiIntent: 'NOT EARNED',
    navigation: 'NOT EARNED',
    objectiveSystem: 'NOT EARNED',
    capabilitySemantics: 'NOT EARNED',
});
