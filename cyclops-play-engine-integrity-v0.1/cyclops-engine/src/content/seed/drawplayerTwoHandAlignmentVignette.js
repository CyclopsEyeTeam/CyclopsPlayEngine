// DrawPlayer Mark III — Two-Hand Workshop Alignment pressure test.
//
// One ordinary alignment beam is carried by the genuine right-hand entity.
// The left hand is a second visible participant through ordinary authored
// Motion. Spatial Commit therefore resolves one truthful translation instead
// of pretending that a rigid object can have two mathematical owners. Scene
// conducts acquire/brace/align/seat/release intent; Manaic delivers the seat
// consequence to ordinary fixture receivers. No character, hand, grip, socket,
// constraint, alignment, IK or blending runtime exists here.

import {
    DRAWPLAYER_COMPOUND_ID,
    DRAWPLAYER_CORE_ID,
    DRAWPLAYER_RIGHT_HAND_ID,
    DRAWPLAYER_PART_TAG,
} from './drawplayerMarkIIIWorldVignette.js?v=9';
import {
    ALIGNMENT_BEAM_PART_TAG,
    ALIGNMENT_SEAT_KIND,
} from '../drawplayerAlignmentContent.js?v=two-hand-alignment-v1-1';

export const TWO_HAND_ALIGNMENT_SCENE_ID = 'drawplayer-mark-iii-two-hand-alignment-v1';
export const TWO_HAND_ALIGNMENT_NETWORK_ID = 'drawplayer-mark-iii-two-hand-alignment-v1';
export const TWO_HAND_ALIGNMENT_ROUTE_ID = 'two-hand-workshop-alignment-v1';
export const DRAWPLAYER_LEFT_HAND_ID = 'drawplayer-mark-i-left-hand-1';
export const ALIGNMENT_BEAM_ID = 'workshop-alignment-beam-1';
export const ALIGNMENT_BEAM_DEFINITION_ID = 'workshop-alignment-beam-v1';
export const ALIGNMENT_BEAM_CORE_ID = `${ALIGNMENT_BEAM_ID}--body`;
export const ALIGNMENT_FIXTURE_ID = 'workshop-alignment-fixture-1';
export const ALIGNMENT_FIXTURE_DEFINITION_ID = 'workshop-alignment-fixture-v1';
export const ALIGNMENT_FIXTURE_LIGHT_ID = `${ALIGNMENT_FIXTURE_ID}--lamp`;
export const ALIGNMENT_FIXTURE_SURFACE_ID = `${ALIGNMENT_FIXTURE_ID}--base`;

export const ALIGNMENT_START_ANCHOR = Object.freeze({ x: 220, y: 239.59895833333334 });
export const ALIGNMENT_OBJECT_POSITION = Object.freeze({ x: 300, y: 250.265625 });
export const ALIGNMENT_ACQUIRE_ANCHOR = Object.freeze({ x: 300, y: 239.59895833333334 });
export const ALIGNMENT_CARRY_ANCHOR = Object.freeze({ x: 512, y: 239.59895833333334 });
export const ALIGNMENT_COARSE_ANCHOR = Object.freeze({ x: 526, y: 239.59895833333334 });
export const ALIGNMENT_SEAT_POSITION = Object.freeze({ x: 532, y: 250.265625 });
export const ALIGNMENT_SETTLE_ANCHOR = Object.freeze({ x: 430, y: 239.59895833333334 });

export const ALIGNMENT_APPROACH_EVENT = 'workshop.alignment.approach';
export const ALIGNMENT_APPROACH_INTERRUPT_EVENT = 'workshop.alignment.approach-interrupt';
export const ALIGNMENT_APPROACH_RESUME_EVENT = 'workshop.alignment.approach-resume';
export const ALIGNMENT_APPROACH_ARRIVE_EVENT = 'workshop.alignment.approach-arrive';
export const ALIGNMENT_ACQUIRE_RIGHT_EVENT = 'workshop.alignment.acquire-right';
export const ALIGNMENT_ACQUIRE_INTERRUPT_EVENT = 'workshop.alignment.acquire-interrupt';
export const ALIGNMENT_ACQUIRE_RESUME_EVENT = 'workshop.alignment.acquire-resume';
export const ALIGNMENT_BRACE_LEFT_EVENT = 'workshop.alignment.brace-left';
export const ALIGNMENT_BRACE_INTERRUPT_EVENT = 'workshop.alignment.brace-interrupt';
export const ALIGNMENT_BRACE_RESUME_EVENT = 'workshop.alignment.brace-resume';
export const ALIGNMENT_CARRY_EVENT = 'workshop.alignment.carry';
export const ALIGNMENT_CARRY_INTERRUPT_EVENT = 'workshop.alignment.carry-interrupt';
export const ALIGNMENT_CARRY_RESUME_EVENT = 'workshop.alignment.carry-resume';
export const ALIGNMENT_CARRY_ARRIVE_EVENT = 'workshop.alignment.carry-arrive';
export const ALIGNMENT_COARSE_EVENT = 'workshop.alignment.coarse';
export const ALIGNMENT_COARSE_INTERRUPT_EVENT = 'workshop.alignment.coarse-interrupt';
export const ALIGNMENT_COARSE_RESUME_EVENT = 'workshop.alignment.coarse-resume';
export const ALIGNMENT_COARSE_ARRIVE_EVENT = 'workshop.alignment.coarse-arrive';
export const ALIGNMENT_RELEASE_LEFT_EVENT = 'workshop.alignment.release-left';
export const ALIGNMENT_RELEASE_LEFT_ARRIVE_EVENT = 'workshop.alignment.release-left-arrive';
export const ALIGNMENT_ADJUST_EVENT = 'workshop.alignment.adjust';
export const ALIGNMENT_ADJUST_ARRIVE_EVENT = 'workshop.alignment.adjust-arrive';
export const ALIGNMENT_SEAT_EVENT = 'workshop.alignment.seat';
export const ALIGNMENT_RELEASE_RIGHT_EVENT = 'workshop.alignment.release-right';
export const ALIGNMENT_WALK_AWAY_EVENT = 'workshop.alignment.walk-away';
export const ALIGNMENT_WALK_AWAY_ARRIVE_EVENT = 'workshop.alignment.walk-away-arrive';

export const ALIGNMENT_APPROACH_MOVE_ID = 'alignment-approach-object';
export const ALIGNMENT_APPROACH_INTERRUPT_MOVE_ID = 'alignment-approach-interrupt';
export const ALIGNMENT_APPROACH_RESUME_MOVE_ID = 'alignment-approach-resume';
export const ALIGNMENT_ACQUIRE_RIGHT_MOVE_ID = 'alignment-acquire-right';
export const ALIGNMENT_ACQUIRE_INTERRUPT_MOVE_ID = 'alignment-acquire-interrupt';
export const ALIGNMENT_ACQUIRE_RESUME_MOVE_ID = 'alignment-acquire-resume';
export const ALIGNMENT_BRACE_LEFT_MOVE_ID = 'alignment-brace-left';
export const ALIGNMENT_BRACE_INTERRUPT_MOVE_ID = 'alignment-brace-interrupt';
export const ALIGNMENT_BRACE_RESUME_MOVE_ID = 'alignment-brace-resume';
export const ALIGNMENT_CARRY_MOVE_ID = 'alignment-carry';
export const ALIGNMENT_CARRY_INTERRUPT_MOVE_ID = 'alignment-carry-interrupt';
export const ALIGNMENT_CARRY_RESUME_MOVE_ID = 'alignment-carry-resume';
export const ALIGNMENT_COARSE_MOVE_ID = 'alignment-coarse';
export const ALIGNMENT_COARSE_INTERRUPT_MOVE_ID = 'alignment-coarse-interrupt';
export const ALIGNMENT_COARSE_RESUME_MOVE_ID = 'alignment-coarse-resume';
export const ALIGNMENT_RELEASE_LEFT_MOVE_ID = 'alignment-release-left';
export const ALIGNMENT_ADJUST_MOVE_ID = 'alignment-adjust';
export const ALIGNMENT_SEAT_MOVE_ID = 'alignment-seat';
export const ALIGNMENT_RELEASE_RIGHT_MOVE_ID = 'alignment-release-right';
export const ALIGNMENT_WALK_AWAY_MOVE_ID = 'alignment-walk-away';

const BEAM_CHILDREN = Object.freeze([
    { key: 'body', definition: 'workshop-alignment-beam-body', offset: { x: 0, y: 0 }, initialState: 'ON' },
    { key: 'left-collar', definition: 'workshop-alignment-beam-collar', offset: { x: -44, y: 0 }, initialState: 'ON' },
    { key: 'right-collar', definition: 'workshop-alignment-beam-collar', offset: { x: 44, y: 0 }, initialState: 'ON' },
]);
const FIXTURE_CHILDREN = Object.freeze([
    { key: 'base', definition: 'workshop-alignment-fixture-base', offset: { x: 0, y: 27 }, initialState: 'READY' },
    { key: 'left-jaw', definition: 'workshop-alignment-fixture-jaw', offset: { x: -61, y: 4 }, initialState: 'READY' },
    { key: 'right-jaw', definition: 'workshop-alignment-fixture-jaw', offset: { x: 61, y: 4 }, initialState: 'READY' },
    { key: 'lamp', definition: 'workshop-alignment-fixture-lamp', offset: { x: 0, y: -27 }, initialState: 'READY' },
]);

const GROUPS = Object.freeze([
    { key: 'core', tag: 'drawplayer-mark-i-core-line', gait: 0.012 },
    { key: 'left-leg', tag: 'drawplayer-mark-i-left-leg', gait: -0.16 },
    { key: 'right-leg', tag: 'drawplayer-mark-i-right-leg', gait: 0.16 },
    { key: 'left-arm', tag: 'drawplayer-mark-i-left-arm', gait: 0.07 },
    { key: 'right-arm', tag: 'drawplayer-mark-i-right-arm', gait: -0.07 },
]);
const TRAVELS = Object.freeze([
    { key: 'approach', from: ALIGNMENT_START_ANCHOR, to: ALIGNMENT_ACQUIRE_ANCHOR, duration: 980 },
    { key: 'carry', from: ALIGNMENT_ACQUIRE_ANCHOR, to: ALIGNMENT_CARRY_ANCHOR, duration: 1720 },
    { key: 'coarse', from: ALIGNMENT_CARRY_ANCHOR, to: ALIGNMENT_COARSE_ANCHOR, duration: 720 },
    { key: 'adjust', from: ALIGNMENT_COARSE_ANCHOR, to: { x: ALIGNMENT_SEAT_POSITION.x, y: ALIGNMENT_COARSE_ANCHOR.y }, duration: 620 },
    { key: 'walk-away', from: { x: ALIGNMENT_SEAT_POSITION.x, y: ALIGNMENT_COARSE_ANCHOR.y }, to: ALIGNMENT_SETTLE_ANCHOR, duration: 1180 },
]);

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const clipId = (travelKey, groupKey) => `drawplayer-alignment-${travelKey}-${groupKey}`;

function travelClip(travel, group) {
    const x = travel.to.x - travel.from.x;
    const y = travel.to.y - travel.from.y;
    const d = travel.duration;
    const restrainedGait = (travel.key === 'coarse' || travel.key === 'adjust') ? group.gait * 0.18 : group.gait;
    return {
        id: clipId(travel.key, group.key),
        label: `Two-Hand Alignment — ${travel.key} / ${group.key}`,
        duration: d,
        loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(d * 0.28, x * 0.18), k(d * 0.64, x * 0.68), k(d, x)]),
            track('offsetY', [k(0, 0), k(d * 0.35, y + (travel.key === 'carry' ? -3 : 0)), k(d, y)]),
            track('rotation', [k(0, 0), k(d * 0.3, restrainedGait), k(d * 0.68, -restrainedGait), k(d, 0)]),
        ],
    };
}

const RELEASE_LEFT_CLIP = Object.freeze({
    id: 'drawplayer-alignment-release-left-arm',
    label: 'Two-Hand Alignment — Left Hand Releases First',
    duration: 760,
    loop: false,
    tracks: [
        track('offsetX', [k(0, 0), k(260, -5), k(520, -12), k(760, -12)]),
        track('offsetY', [k(0, 0), k(260, -3), k(760, -5)]),
        track('rotation', [k(0, 0), k(420, -0.16), k(760, -0.1)]),
    ],
});
const ACQUIRE_RIGHT_CLIP = Object.freeze({
    id: 'drawplayer-alignment-acquire-right-arm',
    label: 'Two-Hand Alignment — Right Hand Acquires In Place',
    duration: 860,
    loop: false,
    tracks: [
        // The authored hand already meets the beam collar. Acquisition is a
        // restrained brace, not a generic reach that drags the rigid beam off
        // centre. A small vertical compression still gives Spatial Commit a
        // real interruptible translation sample.
        track('offsetY', [k(0, 0), k(280, -3), k(560, -2), k(860, 0)]),
        track('rotation', [k(0, 0), k(300, -0.1), k(620, -0.07), k(860, 0)]),
        track('scale', [k(0, 1), k(300, 1.055), k(860, 1)]),
    ],
});
const BRACE_LEFT_CLIP = Object.freeze({
    id: 'drawplayer-alignment-brace-left-arm',
    label: 'Two-Hand Alignment — Left Hand Braces In Place',
    duration: 860,
    loop: false,
    tracks: [
        track('offsetY', [k(0, 0), k(280, -3), k(560, -2), k(860, 0)]),
        track('rotation', [k(0, 0), k(300, 0.1), k(620, 0.07), k(860, 0)]),
        track('scale', [k(0, 1), k(300, 1.055), k(860, 1)]),
    ],
});
const HOLD_RIGHT_CLIP = Object.freeze({
    id: 'drawplayer-alignment-hold-right-hand',
    label: 'Two-Hand Alignment — Right Hand Holds While Left Braces',
    duration: 1050,
    loop: false,
    tracks: [
        track('scale', [k(0, 1), k(320, 1.035), k(760, 1.025), k(1050, 1)]),
        track('brightness', [k(0, 1), k(420, 1.045), k(1050, 1)]),
    ],
});
const RELEASE_RIGHT_CLIP = Object.freeze({
    id: 'drawplayer-alignment-release-right-arm',
    label: 'Two-Hand Alignment — Right Hand Releases Second',
    duration: 720,
    loop: false,
    tracks: [
        track('offsetX', [k(0, 0), k(250, 5), k(520, 12), k(720, 12)]),
        track('offsetY', [k(0, 0), k(300, -3), k(720, -5)]),
        track('rotation', [k(0, 0), k(420, 0.16), k(720, 0.1)]),
    ],
});
const SEAT_CLIP = Object.freeze({
    id: 'workshop-alignment-seat-confirmation',
    label: 'Alignment Beam — Restrained Seat Confirmation',
    duration: 520,
    loop: false,
    tracks: [
        track('scale', [k(0, 1), k(170, 0.985), k(340, 1.018), k(520, 1)]),
        track('brightness', [k(0, 1), k(220, 1.12), k(520, 1)]),
    ],
});

const compoundEntities = (id, anchor, children) => children.map((child) => ({
    definition: child.definition,
    id: `${id}--${child.key}`,
    position: { x: anchor.x + child.offset.x, y: anchor.y + child.offset.y },
    initialState: child.initialState,
}));
const compoundDefinition = (id, label, children) => ({ id, label, children: structuredClone(children) });
const compoundInstance = (id, definitionId, anchor, children) => ({
    id, definitionId, anchor: { ...anchor }, childIds: children.map((child) => `${id}--${child.key}`),
});
const motion = (targetTag, motionClip, options = {}) => ({
    system: 'motion', targetTag, motionClip, slot: 'transient', hold: true, resume: true, ...options,
});
const motionId = (targetId, motionClip, options = {}) => ({
    system: 'motion', targetId, motionClip, slot: 'transient', hold: true, resume: true, ...options,
});
const commitBody = () => ({
    system: 'spatial', effect: 'commit-motion-translation', targetTag: DRAWPLAYER_PART_TAG, slot: 'transient',
});
const commitTag = (targetTag) => ({
    system: 'spatial', effect: 'commit-motion-translation', targetTag, slot: 'transient',
});
const beamFollow = (effect) => ({
    system: 'spatial', effect, targetTag: ALIGNMENT_BEAM_PART_TAG,
    ...(effect === 'establish-translation-follow'
        ? { carrierId: DRAWPLAYER_RIGHT_HAND_ID, slot: 'transient' }
        : {}),
});
const seatImpulse = () => ({
    system: 'manaic', effect: 'workshop-alignment-seat-v1', positionEntity: ALIGNMENT_FIXTURE_LIGHT_ID,
    params: { magnitude: 0.62, direction: { x: 0, y: -1 } },
});
const travelResponses = (key, { resume = true } = {}) => [
    ...GROUPS.map((group) => motion(group.tag, clipId(key, group.key), { resume })),
];

function replaceBinding(bindings, event, responses) {
    return [...bindings.filter((binding) => binding.event !== event), {
        event, cooldownMs: 0, responses: structuredClone(responses),
    }];
}

const completeOnly = Object.freeze({ entering: 'invalid', active: 'invalid', exiting: 'invalid', complete: 'clean' });
const completeLink = (from, to) => ({ from, to, compatibility: 'clean', phaseCompatibility: { ...completeOnly } });
const interruptLink = (from, to) => ({
    from, to, compatibility: 'workable',
    phaseCompatibility: { entering: 'workable', active: 'workable', exiting: 'workable', complete: 'invalid' },
});
const move = (id, label, sceneEvent, motionClipId, entry, exit, entityId = DRAWPLAYER_CORE_ID) => ({
    id, label, kind: 'bounded', performance: { sceneEvent }, entry, exit,
    phaseSource: { entityId, slot: 'transient', motionClipId },
    phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
});

function taskMoves() {
    return [
        move(ALIGNMENT_APPROACH_MOVE_ID, 'Approach Alignment Beam', ALIGNMENT_APPROACH_EVENT,
            clipId('approach', 'core'), 'idle beside workshop', 'both hands positioned around beam'),
        move(ALIGNMENT_APPROACH_INTERRUPT_MOVE_ID, 'Interrupt Beam Approach', ALIGNMENT_APPROACH_INTERRUPT_EVENT,
            clipId('approach', 'core'), 'approach active', 'current body position committed'),
        move(ALIGNMENT_APPROACH_RESUME_MOVE_ID, 'Resume Beam Approach', ALIGNMENT_APPROACH_RESUME_EVENT,
            clipId('approach', 'core'), 'approach paused', 'both hands positioned around beam'),
        move(ALIGNMENT_ACQUIRE_RIGHT_MOVE_ID, 'Acquire Beam — Right Hand', ALIGNMENT_ACQUIRE_RIGHT_EVENT,
            ACQUIRE_RIGHT_CLIP.id, 'at beam; no relationship', 'beam follows genuine right hand', DRAWPLAYER_RIGHT_HAND_ID),
        move(ALIGNMENT_ACQUIRE_INTERRUPT_MOVE_ID, 'Interrupt Right-Hand Acquire', ALIGNMENT_ACQUIRE_INTERRUPT_EVENT,
            ACQUIRE_RIGHT_CLIP.id, 'right-hand acquire active', 'carrier and beam committed together', DRAWPLAYER_RIGHT_HAND_ID),
        move(ALIGNMENT_ACQUIRE_RESUME_MOVE_ID, 'Resume Right-Hand Acquire', ALIGNMENT_ACQUIRE_RESUME_EVENT,
            ACQUIRE_RIGHT_CLIP.id, 'right-hand acquire paused', 'same beam follows same right hand', DRAWPLAYER_RIGHT_HAND_ID),
        move(ALIGNMENT_BRACE_LEFT_MOVE_ID, 'Brace Beam — Left Hand', ALIGNMENT_BRACE_LEFT_EVENT,
            BRACE_LEFT_CLIP.id, 'right hand carrying; left available', 'both hands visibly participate', DRAWPLAYER_LEFT_HAND_ID),
        move(ALIGNMENT_BRACE_INTERRUPT_MOVE_ID, 'Interrupt Left-Hand Brace', ALIGNMENT_BRACE_INTERRUPT_EVENT,
            BRACE_LEFT_CLIP.id, 'two-hand brace active', 'body and beam remain stable', DRAWPLAYER_LEFT_HAND_ID),
        move(ALIGNMENT_BRACE_RESUME_MOVE_ID, 'Resume Left-Hand Brace', ALIGNMENT_BRACE_RESUME_EVENT,
            BRACE_LEFT_CLIP.id, 'brace paused', 'both hands visibly participate', DRAWPLAYER_LEFT_HAND_ID),
        move(ALIGNMENT_CARRY_MOVE_ID, 'Carry Beam to Alignment Fixture', ALIGNMENT_CARRY_EVENT,
            clipId('carry', 'core'), 'two-hand control established', 'beam held at fixture approach'),
        move(ALIGNMENT_CARRY_INTERRUPT_MOVE_ID, 'Interrupt Beam Carry', ALIGNMENT_CARRY_INTERRUPT_EVENT,
            clipId('carry', 'core'), 'carry active', 'body and beam committed once'),
        move(ALIGNMENT_CARRY_RESUME_MOVE_ID, 'Resume Beam Carry', ALIGNMENT_CARRY_RESUME_EVENT,
            clipId('carry', 'core'), 'carry paused', 'beam held at fixture approach'),
        move(ALIGNMENT_COARSE_MOVE_ID, 'Align Beam Between Fixture Jaws', ALIGNMENT_COARSE_EVENT,
            clipId('coarse', 'core'), 'beam at fixture approach', 'beam deliberately coarsely aligned'),
        move(ALIGNMENT_COARSE_INTERRUPT_MOVE_ID, 'Interrupt Beam Alignment', ALIGNMENT_COARSE_INTERRUPT_EVENT,
            clipId('coarse', 'core'), 'alignment active', 'body and beam committed once'),
        move(ALIGNMENT_COARSE_RESUME_MOVE_ID, 'Resume Beam Alignment', ALIGNMENT_COARSE_RESUME_EVENT,
            clipId('coarse', 'core'), 'alignment paused', 'beam deliberately coarsely aligned'),
        move(ALIGNMENT_RELEASE_LEFT_MOVE_ID, 'Release Left Hand First', ALIGNMENT_RELEASE_LEFT_EVENT,
            RELEASE_LEFT_CLIP.id, 'coarse alignment complete', 'left hand withdrawn; right still carries', DRAWPLAYER_LEFT_HAND_ID),
        move(ALIGNMENT_ADJUST_MOVE_ID, 'Right-Hand Final Adjustment', ALIGNMENT_ADJUST_EVENT,
            clipId('adjust', 'core'), 'left released; beam still held', 'beam reaches seat position'),
        move(ALIGNMENT_SEAT_MOVE_ID, 'Explicitly Seat Alignment Beam', ALIGNMENT_SEAT_EVENT,
            SEAT_CLIP.id, 'position correct; placement not complete', 'fixture accepts explicit seat', ALIGNMENT_BEAM_CORE_ID),
        move(ALIGNMENT_RELEASE_RIGHT_MOVE_ID, 'Release Right Hand Second', ALIGNMENT_RELEASE_RIGHT_EVENT,
            RELEASE_RIGHT_CLIP.id, 'beam seated; right relationship remains', 'beam and both hands independent', DRAWPLAYER_RIGHT_HAND_ID),
        move(ALIGNMENT_WALK_AWAY_MOVE_ID, 'Walk Away from Seated Beam', ALIGNMENT_WALK_AWAY_EVENT,
            clipId('walk-away', 'core'), 'beam seated and released', 'character settled independently'),
    ];
}

function taskLinks() {
    return [
        // Mark II IDLE intentionally loops forever; leaving it is a clean
        // authored choice, not something that waits for a nonexistent end.
        { from: 'idle', to: ALIGNMENT_APPROACH_MOVE_ID, compatibility: 'clean' },
        interruptLink(ALIGNMENT_APPROACH_MOVE_ID, ALIGNMENT_APPROACH_INTERRUPT_MOVE_ID),
        completeLink(ALIGNMENT_APPROACH_INTERRUPT_MOVE_ID, ALIGNMENT_APPROACH_RESUME_MOVE_ID),
        interruptLink(ALIGNMENT_APPROACH_RESUME_MOVE_ID, ALIGNMENT_APPROACH_INTERRUPT_MOVE_ID),
        completeLink(ALIGNMENT_APPROACH_MOVE_ID, ALIGNMENT_ACQUIRE_RIGHT_MOVE_ID),
        completeLink(ALIGNMENT_APPROACH_RESUME_MOVE_ID, ALIGNMENT_ACQUIRE_RIGHT_MOVE_ID),
        interruptLink(ALIGNMENT_ACQUIRE_RIGHT_MOVE_ID, ALIGNMENT_ACQUIRE_INTERRUPT_MOVE_ID),
        completeLink(ALIGNMENT_ACQUIRE_INTERRUPT_MOVE_ID, ALIGNMENT_ACQUIRE_RESUME_MOVE_ID),
        interruptLink(ALIGNMENT_ACQUIRE_RESUME_MOVE_ID, ALIGNMENT_ACQUIRE_INTERRUPT_MOVE_ID),
        completeLink(ALIGNMENT_ACQUIRE_RIGHT_MOVE_ID, ALIGNMENT_BRACE_LEFT_MOVE_ID),
        completeLink(ALIGNMENT_ACQUIRE_RESUME_MOVE_ID, ALIGNMENT_BRACE_LEFT_MOVE_ID),
        interruptLink(ALIGNMENT_BRACE_LEFT_MOVE_ID, ALIGNMENT_BRACE_INTERRUPT_MOVE_ID),
        completeLink(ALIGNMENT_BRACE_INTERRUPT_MOVE_ID, ALIGNMENT_BRACE_RESUME_MOVE_ID),
        interruptLink(ALIGNMENT_BRACE_RESUME_MOVE_ID, ALIGNMENT_BRACE_INTERRUPT_MOVE_ID),
        completeLink(ALIGNMENT_BRACE_LEFT_MOVE_ID, ALIGNMENT_CARRY_MOVE_ID),
        completeLink(ALIGNMENT_BRACE_RESUME_MOVE_ID, ALIGNMENT_CARRY_MOVE_ID),
        interruptLink(ALIGNMENT_CARRY_MOVE_ID, ALIGNMENT_CARRY_INTERRUPT_MOVE_ID),
        completeLink(ALIGNMENT_CARRY_INTERRUPT_MOVE_ID, ALIGNMENT_CARRY_RESUME_MOVE_ID),
        interruptLink(ALIGNMENT_CARRY_RESUME_MOVE_ID, ALIGNMENT_CARRY_INTERRUPT_MOVE_ID),
        completeLink(ALIGNMENT_CARRY_MOVE_ID, ALIGNMENT_COARSE_MOVE_ID),
        completeLink(ALIGNMENT_CARRY_RESUME_MOVE_ID, ALIGNMENT_COARSE_MOVE_ID),
        interruptLink(ALIGNMENT_COARSE_MOVE_ID, ALIGNMENT_COARSE_INTERRUPT_MOVE_ID),
        completeLink(ALIGNMENT_COARSE_INTERRUPT_MOVE_ID, ALIGNMENT_COARSE_RESUME_MOVE_ID),
        interruptLink(ALIGNMENT_COARSE_RESUME_MOVE_ID, ALIGNMENT_COARSE_INTERRUPT_MOVE_ID),
        completeLink(ALIGNMENT_COARSE_MOVE_ID, ALIGNMENT_RELEASE_LEFT_MOVE_ID),
        completeLink(ALIGNMENT_COARSE_RESUME_MOVE_ID, ALIGNMENT_RELEASE_LEFT_MOVE_ID),
        completeLink(ALIGNMENT_RELEASE_LEFT_MOVE_ID, ALIGNMENT_ADJUST_MOVE_ID),
        completeLink(ALIGNMENT_ADJUST_MOVE_ID, ALIGNMENT_SEAT_MOVE_ID),
        completeLink(ALIGNMENT_SEAT_MOVE_ID, ALIGNMENT_RELEASE_RIGHT_MOVE_ID),
        completeLink(ALIGNMENT_RELEASE_RIGHT_MOVE_ID, ALIGNMENT_WALK_AWAY_MOVE_ID),
        completeLink(ALIGNMENT_WALK_AWAY_MOVE_ID, 'idle'),
    ];
}

function taskRoute() {
    return {
        id: TWO_HAND_ALIGNMENT_ROUTE_ID,
        label: 'Idle → approach → acquire → brace → carry → align → release → adjust → seat → release → settle',
        moveIds: [
            'idle', ALIGNMENT_APPROACH_MOVE_ID, ALIGNMENT_APPROACH_INTERRUPT_MOVE_ID, ALIGNMENT_APPROACH_RESUME_MOVE_ID,
            ALIGNMENT_ACQUIRE_RIGHT_MOVE_ID, ALIGNMENT_ACQUIRE_INTERRUPT_MOVE_ID, ALIGNMENT_ACQUIRE_RESUME_MOVE_ID,
            ALIGNMENT_BRACE_LEFT_MOVE_ID, ALIGNMENT_BRACE_INTERRUPT_MOVE_ID, ALIGNMENT_BRACE_RESUME_MOVE_ID,
            ALIGNMENT_CARRY_MOVE_ID, ALIGNMENT_CARRY_INTERRUPT_MOVE_ID, ALIGNMENT_CARRY_RESUME_MOVE_ID,
            ALIGNMENT_COARSE_MOVE_ID, ALIGNMENT_COARSE_INTERRUPT_MOVE_ID, ALIGNMENT_COARSE_RESUME_MOVE_ID,
            ALIGNMENT_RELEASE_LEFT_MOVE_ID, ALIGNMENT_ADJUST_MOVE_ID, ALIGNMENT_SEAT_MOVE_ID,
            ALIGNMENT_RELEASE_RIGHT_MOVE_ID, ALIGNMENT_WALK_AWAY_MOVE_ID, 'idle',
        ],
    };
}

function shiftDrawPlayer(map, anchor) {
    const instance = map.compounds.find((entry) => entry.id === DRAWPLAYER_COMPOUND_ID);
    if (!instance) throw new Error('Two-hand alignment needs the canonical DrawPlayer Mark II/III Compound');
    const dx = anchor.x - instance.anchor.x;
    const dy = anchor.y - instance.anchor.y;
    const ids = new Set(instance.childIds);
    instance.anchor = { ...anchor };
    for (const entity of map.entities) {
        if (ids.has(entity.id)) entity.position = { x: entity.position.x + dx, y: entity.position.y + dy };
    }
}

/** Build one portable, standalone pressure-test MapData from canonical Mark II. */
export function createDrawPlayerTwoHandAlignmentMapData(markIIMapData) {
    if (!markIIMapData?.moveNetworkDefinition || !markIIMapData?.sceneDefinition) {
        throw new Error('Two-hand alignment needs canonical DrawPlayer Mark II MapData');
    }
    const map = structuredClone(markIIMapData);
    shiftDrawPlayer(map, ALIGNMENT_START_ANCHOR);
    map.sceneId = TWO_HAND_ALIGNMENT_SCENE_ID;
    map.entities.push(
        ...compoundEntities(ALIGNMENT_BEAM_ID, ALIGNMENT_OBJECT_POSITION, BEAM_CHILDREN),
        ...compoundEntities(ALIGNMENT_FIXTURE_ID, ALIGNMENT_SEAT_POSITION, FIXTURE_CHILDREN),
    );
    map.compoundDefinitions.push(
        compoundDefinition(ALIGNMENT_BEAM_DEFINITION_ID, 'Calibration Alignment Beam', BEAM_CHILDREN),
        compoundDefinition(ALIGNMENT_FIXTURE_DEFINITION_ID, 'Alignment Receiving Fixture', FIXTURE_CHILDREN),
    );
    map.compounds.push(
        compoundInstance(ALIGNMENT_BEAM_ID, ALIGNMENT_BEAM_DEFINITION_ID, ALIGNMENT_OBJECT_POSITION, BEAM_CHILDREN),
        compoundInstance(ALIGNMENT_FIXTURE_ID, ALIGNMENT_FIXTURE_DEFINITION_ID, ALIGNMENT_SEAT_POSITION, FIXTURE_CHILDREN),
    );

    for (const travel of TRAVELS) {
        for (const group of GROUPS) map.motionClips.push(travelClip(travel, group));
    }
    map.motionClips.push(
        structuredClone(RELEASE_LEFT_CLIP), structuredClone(ACQUIRE_RIGHT_CLIP),
        structuredClone(BRACE_LEFT_CLIP), structuredClone(HOLD_RIGHT_CLIP),
        structuredClone(RELEASE_RIGHT_CLIP), structuredClone(SEAT_CLIP),
    );

    let bindings = map.sceneDefinition.bindings.slice();
    bindings = replaceBinding(bindings, ALIGNMENT_APPROACH_EVENT, travelResponses('approach', { resume: false }));
    bindings = replaceBinding(bindings, ALIGNMENT_APPROACH_INTERRUPT_EVENT, [commitBody()]);
    bindings = replaceBinding(bindings, ALIGNMENT_APPROACH_RESUME_EVENT, travelResponses('approach'));
    bindings = replaceBinding(bindings, ALIGNMENT_APPROACH_ARRIVE_EVENT, [commitBody()]);
    bindings = replaceBinding(bindings, ALIGNMENT_ACQUIRE_RIGHT_EVENT, [
        beamFollow('establish-translation-follow'),
        motion('drawplayer-mark-i-right-arm', ACQUIRE_RIGHT_CLIP.id, { resume: false }),
    ]);
    bindings = replaceBinding(bindings, ALIGNMENT_ACQUIRE_INTERRUPT_EVENT, [commitBody()]);
    bindings = replaceBinding(bindings, ALIGNMENT_ACQUIRE_RESUME_EVENT, [
        motion('drawplayer-mark-i-right-arm', ACQUIRE_RIGHT_CLIP.id),
    ]);
    bindings = replaceBinding(bindings, ALIGNMENT_BRACE_LEFT_EVENT, [
        motion('drawplayer-mark-i-left-arm', BRACE_LEFT_CLIP.id, { resume: false }),
        // Replace the completed acquire clip on the phase-source hand with a
        // neutral hold. Move Network can then truthfully observe the left
        // brace instead of mistaking a retained final acquire sample for the
        // still-current Move.
        motionId(DRAWPLAYER_RIGHT_HAND_ID, HOLD_RIGHT_CLIP.id, { resume: false }),
    ]);
    bindings = replaceBinding(bindings, ALIGNMENT_BRACE_INTERRUPT_EVENT, [commitBody()]);
    bindings = replaceBinding(bindings, ALIGNMENT_BRACE_RESUME_EVENT, [
        motion('drawplayer-mark-i-left-arm', BRACE_LEFT_CLIP.id),
        motionId(DRAWPLAYER_RIGHT_HAND_ID, HOLD_RIGHT_CLIP.id),
    ]);
    bindings = replaceBinding(bindings, ALIGNMENT_CARRY_EVENT, travelResponses('carry', { resume: false }));
    bindings = replaceBinding(bindings, ALIGNMENT_CARRY_INTERRUPT_EVENT, [commitBody()]);
    bindings = replaceBinding(bindings, ALIGNMENT_CARRY_RESUME_EVENT, travelResponses('carry'));
    bindings = replaceBinding(bindings, ALIGNMENT_CARRY_ARRIVE_EVENT, [commitBody()]);
    bindings = replaceBinding(bindings, ALIGNMENT_COARSE_EVENT, travelResponses('coarse', { resume: false }));
    bindings = replaceBinding(bindings, ALIGNMENT_COARSE_INTERRUPT_EVENT, [commitBody()]);
    bindings = replaceBinding(bindings, ALIGNMENT_COARSE_RESUME_EVENT, travelResponses('coarse'));
    bindings = replaceBinding(bindings, ALIGNMENT_COARSE_ARRIVE_EVENT, [commitBody()]);
    bindings = replaceBinding(bindings, ALIGNMENT_RELEASE_LEFT_EVENT, [
        motion('drawplayer-mark-i-left-arm', RELEASE_LEFT_CLIP.id, { resume: false }),
    ]);
    bindings = replaceBinding(bindings, ALIGNMENT_RELEASE_LEFT_ARRIVE_EVENT, [commitTag('drawplayer-mark-i-left-arm')]);
    bindings = replaceBinding(bindings, ALIGNMENT_ADJUST_EVENT, travelResponses('adjust', { resume: false }));
    bindings = replaceBinding(bindings, ALIGNMENT_ADJUST_ARRIVE_EVENT, [commitBody()]);
    bindings = replaceBinding(bindings, ALIGNMENT_SEAT_EVENT, [
        motion(ALIGNMENT_BEAM_PART_TAG, SEAT_CLIP.id, { hold: false, resume: false }),
        seatImpulse(),
    ]);
    bindings = replaceBinding(bindings, ALIGNMENT_RELEASE_RIGHT_EVENT, [
        beamFollow('release-translation-follow'),
        motion('drawplayer-mark-i-right-arm', RELEASE_RIGHT_CLIP.id, { resume: false }),
    ]);
    bindings = replaceBinding(bindings, ALIGNMENT_WALK_AWAY_EVENT, travelResponses('walk-away', { resume: false }));
    bindings = replaceBinding(bindings, ALIGNMENT_WALK_AWAY_ARRIVE_EVENT, [commitBody()]);
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: TWO_HAND_ALIGNMENT_SCENE_ID,
        label: 'DrawPlayer Mark III — Two-Hand Workshop Alignment v1',
        map: TWO_HAND_ALIGNMENT_SCENE_ID,
        bindings,
    };

    map.particleDefinitions = map.particleDefinitions ?? [];
    map.particleDefinitions.push({
        id: 'workshop-alignment-seat-sparks', label: 'Alignment Seat — restrained contact sparks',
        space: 'world', shape: 'point', shapeSize: { width: 0, height: 0 },
        screenArea: { x: 0, y: 0, width: 1, height: 0.05 },
        emission: { mode: 'burst', rate: 8, burstCount: 5 }, previewSeed: null,
        maxParticles: 5, lifetimeMs: [160, 310], speed: [20, 46], angleDeg: [-145, -35],
        size: [1.1, 2], gravity: { x: 0, y: 82 }, visualDepth: 3, depthJitter: 0,
        color: { base: 'cyan', influence: { saturation: -0.24, lightness: -0.02 } },
        opacityStops: [{ t: 0, value: 0.68 }, { t: 1, value: 0 }],
        scaleStops: [{ t: 0, value: 1 }, { t: 1, value: 0.42 }],
        emissive: true, blend: 'additive', renderShape: 'circle', assetId: null,
    });
    map.manaicDefinition = map.manaicDefinition ?? { bindings: [], impulseProfiles: [], particleResponses: [] };
    map.manaicDefinition.impulseProfiles.push({
        id: 'workshop-alignment-seat-v1', kind: ALIGNMENT_SEAT_KIND,
        magnitudeScale: 1, radius: 112, deliveryMode: 'instant',
    });
    map.manaicDefinition.particleResponses.push({
        id: 'workshop-alignment-seat-particles-v1', kind: ALIGNMENT_SEAT_KIND,
        definitionId: 'workshop-alignment-seat-sparks', speedScale: 0.12, enabled: true,
    });

    const newMoves = taskMoves();
    map.moveNetworkDefinition = {
        id: TWO_HAND_ALIGNMENT_NETWORK_ID,
        label: 'DrawPlayer Mark III — Two-Hand Workshop Alignment',
        subject: { compoundId: DRAWPLAYER_COMPOUND_ID },
        initialMoveId: 'idle',
        moves: [...newMoves, ...map.moveNetworkDefinition.moves],
        links: [...map.moveNetworkDefinition.links, ...taskLinks()],
        routes: [taskRoute()],
    };
    return map;
}

export const getAlignmentBeamPartIds = () => BEAM_CHILDREN.map((child) => `${ALIGNMENT_BEAM_ID}--${child.key}`);
export const getAlignmentFixturePartIds = () => FIXTURE_CHILDREN.map((child) => `${ALIGNMENT_FIXTURE_ID}--${child.key}`);
export const getAlignmentTravelClipIds = () => TRAVELS.flatMap((travel) => GROUPS.map((group) => clipId(travel.key, group.key)));

// This pressure test deliberately records the current frontier. Existing
// composition was sufficient, so every candidate below remains unpromoted.
export const TWO_HAND_ALIGNMENT_PRESSURE = Object.freeze({
    multipleSimultaneousSpatialRelationships: 'NOT EARNED',
    localOffsetRelationship: 'NOT EARNED',
    rotationInheritance: 'NOT EARNED',
    gripSocketSemantics: 'NOT EARNED',
    explicitAlignmentSystem: 'NOT EARNED',
    contextualMoveAvailability: 'NOT EARNED',
    inverseKinematics: 'NOT EARNED',
    constraints: 'NOT EARNED',
    generalBlending: 'NOT EARNED',
});
