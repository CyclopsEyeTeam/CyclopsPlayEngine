// DanceDefinition — ZiloDance's authored data shapes: Move and Dance.
//
// Same discipline as every other Cyclops DEFINITION (SceneDefinition,
// MotionClip, SurfaceDefinition, MoveNetworkDefinition): authored data is
// content, never engine code, and this file's only job is turning loosely
// shaped authored input into an always-safe, always-complete object every
// reader can trust. Nothing here touches a live World, Entity,
// PresentationSystem or playhead. It is pure data shaping and it never
// throws — a malformed field is dropped or defaulted.
//
// ---------------------------------------------------------------------
// A MOVE is the smallest reusable unit of authored movement.
//
//   {
//     kind: 'zilodance.move',
//     id: 'zd-lean', label: 'Lean',
//     performer: 'drawplayer-mark-i',   // which performer vocabulary it addresses
//     durationPulses: 2,                // authored length, tempo-free
//     holdPulses: 0,                    // pose held after the last state
//     travel: 'in-place' | 'world',     // AUTHORED INTENT ONLY (see below)
//     channels: [ Channel, ... ],
//     commits: [ Commit, ... ],
//   }
//
// A CHANNEL addresses one performer part or group and describes how that
// part's EXPRESSION changes over authored time:
//
//   { target: { all } | { group } | { role } | { entityId },
//     slot: 'transient',
//     states: [ { atPulses, values: { offsetX, rotation, ... }, ease }, ... ] }
//
// A STATE is a POSE of that channel at one authored moment — not a single
// property keyframe. This is the whole point: an author says "at pulse 1
// this group is here, leaning this far, this bright", and the compiler
// explodes that pose into the per-property tracks MotionClip already
// understands. `ease` describes the segment LEADING OUT of this state,
// matching MotionClip's own keyframe convention exactly so the two never
// disagree about what an ease means.
//
// `values` keys are generic Presentation property paths — the SAME
// vocabulary PresentationState.computeState() already combines. ZiloDance
// invents no property and hard-codes no per-part behaviour.
//
// ---------------------------------------------------------------------
// TRAVEL INTENT AND COMMITS ARE SEPARATE AUTHORED FACTS.
//
// `travel` says what the author MEANT: 'in-place' (the performer expresses
// movement without leaving its authoritative World position) or 'world'
// (this Move is intended to genuinely relocate the performer).
//
// `commits` says WHERE that becomes World truth — explicitly, as data:
//
//   { atPulses, target, slot, includeOrientation, label }
//
// A Move boundary is NOT a World boundary. `travel: 'world'` never implies
// a commit at the end, and a Dance may contain
//   step -> commit -> rotate expressively -> step -> commit -> settle
// because each commit is its own authored point in time. A 'world' Move
// with no commits is structurally VALID — it is simply an intent that has
// not yet been given a commit point, and inspection reports exactly that
// rather than silently inventing one.
//
// SpatialCommitSystem remains the only thing that turns expression into
// World truth. A commit here is a REQUEST addressed to it, nothing more.
//
// ---------------------------------------------------------------------
// A DANCE arranges Moves in authored time:
//
//   { kind: 'zilodance.dance', id, label, performer,
//     tempo: { pulseMs, pulsesPerBar },
//     loop: false,
//     steps: [ { moveId, atPulses, label? }, ... ] }
//
// Every step carries its OWN start pulse rather than being implicitly
// back-to-back. Sequencing (A then B then C) is two steps at different
// pulses; simultaneity (A + B together) is two steps at the SAME pulse.
// One authored field expresses both, so composition needs no second
// mechanism — see DanceCompiler for the compatibility rules that decide
// whether a given simultaneous pair can actually be performed.

import { normalizeTempo } from './DanceTime.js';

export const MOVE_KIND = 'zilodance.move';
export const DANCE_KIND = 'zilodance.dance';

/**
 * The expressive channels a Move may author. Every one is an existing
 * generic Presentation property path — this list is a readable authoring
 * vocabulary and an inspection aid, NOT a new property system. A value
 * whose path is not here is dropped at normalize time so a typo can never
 * reach a compiled clip and silently do nothing.
 */
export const EXPRESSIVE_CHANNELS = Object.freeze([
    { path: 'offsetX', label: 'Offset X', unit: 'px', kind: 'translation' },
    { path: 'offsetY', label: 'Offset Y', unit: 'px', kind: 'translation' },
    { path: 'rotation', label: 'Rotation', unit: 'rad', kind: 'orientation' },
    { path: 'scale', label: 'Scale', unit: '×', kind: 'form' },
    { path: 'opacity', label: 'Opacity', unit: '', kind: 'form' },
    { path: 'brightness', label: 'Brightness', unit: '', kind: 'form' },
    { path: 'elevation', label: 'Elevation', unit: 'px', kind: 'form' },
    { path: 'colorInfluence.warmth', label: 'Warmth', unit: '', kind: 'colour' },
    { path: 'colorInfluence.coolness', label: 'Coolness', unit: '', kind: 'colour' },
    { path: 'colorInfluence.lightness', label: 'Lightness', unit: '', kind: 'colour' },
    { path: 'colorInfluence.saturation', label: 'Saturation', unit: '', kind: 'colour' },
]);

const CHANNEL_PATHS = new Set(EXPRESSIVE_CHANNELS.map((c) => c.path));

/** Only the two translation paths can become World position; only rotation can become World orientation. */
export const TRANSLATION_PATHS = Object.freeze(['offsetX', 'offsetY']);
export const ORIENTATION_PATH = 'rotation';

export const TRAVEL_INTENTS = Object.freeze(['in-place', 'world']);

/** Motion slots ZiloDance is allowed to author into — the base slots PresentationSystem already owns. */
export const AUTHORABLE_SLOTS = Object.freeze(['transient', 'ambient']);

const EASES = new Set(['linear', 'easeInOut']);

// Fallback ids are POSITIONAL, never random. Normalizing the same authored
// document twice must produce byte-identical output, or "save, reload and
// compare" could never be a real test.
const str = (v, fallback = null) => (typeof v === 'string' && v ? v : fallback);
const num = (v, fallback = 0) => (Number.isFinite(Number(v)) ? Number(v) : fallback);

/**
 * A target names part of the performer. Exactly one addressing mode wins,
 * most specific first.
 *
 *   { entityId } one exact entity in this World
 *   { role }     every part declaring that role
 *   { group }    every part carrying that tag
 *   { all }      every part of the performer — the performer ROOT
 *
 * `all` exists because no creation is obliged to declare a tag that happens
 * to cover its whole body (DrawPlayer Mark I's `attention-body` excludes the
 * head), and root travel has to mean ALL of it or the head gets left behind.
 * The performer PROFILE already defines what "every part" means, so this
 * addresses that definition rather than guessing a tag.
 */
function normalizeTarget(target) {
    if (!target || typeof target !== 'object') return null;
    if (target.all === true) return { all: true };
    const entityId = str(target.entityId);
    if (entityId) return { entityId };
    const role = str(target.role);
    if (role) return { role };
    const group = str(target.group);
    if (group) return { group };
    return null;
}

export function describeTarget(target) {
    if (!target) return '(unaddressed)';
    if (target.all) return 'performer:all';
    if (target.entityId) return `entity:${target.entityId}`;
    if (target.role) return `role:${target.role}`;
    return `group:${target.group}`;
}

function normalizeValues(values) {
    if (!values || typeof values !== 'object') return {};
    const out = {};
    for (const [path, raw] of Object.entries(values)) {
        if (!CHANNEL_PATHS.has(path)) continue;
        const value = Number(raw);
        if (!Number.isFinite(value)) continue;
        out[path] = value;
    }
    return out;
}

function normalizeState(state, index) {
    if (!state || typeof state !== 'object') return null;
    const values = normalizeValues(state.values);
    return {
        id: str(state?.id, `st-${index}`),
        atPulses: Math.max(0, num(state.atPulses)),
        values,
        ease: EASES.has(state.ease) ? state.ease : 'easeInOut',
    };
}

function normalizeChannel(channel, index) {
    const target = normalizeTarget(channel?.target);
    if (!target) return null;
    const states = (Array.isArray(channel.states) ? channel.states : [])
        .map((state, i) => normalizeState(state, i))
        .filter(Boolean)
        .sort((a, b) => a.atPulses - b.atPulses);
    return {
        id: str(channel?.id, `ch-${index}`),
        target,
        slot: AUTHORABLE_SLOTS.includes(channel.slot) ? channel.slot : 'transient',
        states,
    };
}

function normalizeCommit(commit, index) {
    const target = normalizeTarget(commit?.target);
    if (!target) return null;
    return {
        id: str(commit?.id, `cm-${index}`),
        atPulses: Math.max(0, num(commit.atPulses)),
        target,
        slot: AUTHORABLE_SLOTS.includes(commit.slot) ? commit.slot : 'transient',
        includeOrientation: commit.includeOrientation === true,
        label: str(commit.label, 'commit'),
    };
}

/** Turn loose authored input into an always-safe Move. Never throws. */
export function normalizeMove(move) {
    const channels = (Array.isArray(move?.channels) ? move.channels : [])
        .map((channel, i) => normalizeChannel(channel, i)).filter(Boolean);
    const commits = (Array.isArray(move?.commits) ? move.commits : [])
        .map((commit, i) => normalizeCommit(commit, i)).filter(Boolean)
        .sort((a, b) => a.atPulses - b.atPulses);
    const authoredDuration = num(move?.durationPulses, 0);
    // A duration shorter than the last authored state would silently clip
    // choreography, so the effective duration is never below it.
    const lastState = channels.reduce((max, c) => Math.max(max, c.states.at(-1)?.atPulses ?? 0), 0);
    const lastCommit = commits.reduce((max, c) => Math.max(max, c.atPulses), 0);
    const id = str(move?.id, 'zd-move');
    return {
        kind: MOVE_KIND,
        id,
        label: str(move?.label, id),
        performer: str(move?.performer, 'drawplayer-mark-i'),
        durationPulses: Math.max(authoredDuration, lastState, lastCommit),
        holdPulses: Math.max(0, num(move?.holdPulses, 0)),
        travel: TRAVEL_INTENTS.includes(move?.travel) ? move.travel : 'in-place',
        notes: str(move?.notes, ''),
        channels,
        commits,
    };
}

/** Turn loose authored input into an always-safe Dance. Never throws. */
export function normalizeDance(dance) {
    const steps = (Array.isArray(dance?.steps) ? dance.steps : [])
        .map((step, index) => {
            const moveId = str(step?.moveId);
            if (!moveId) return null;
            return {
                id: str(step?.id, `sp-${index}`),
                moveId,
                atPulses: Math.max(0, num(step?.atPulses)),
                label: str(step?.label, null),
            };
        })
        .filter(Boolean)
        .sort((a, b) => a.atPulses - b.atPulses);
    const id = str(dance?.id, 'zd-dance');
    return {
        kind: DANCE_KIND,
        id,
        label: str(dance?.label, id),
        performer: str(dance?.performer, 'drawplayer-mark-i'),
        tempo: normalizeTempo(dance?.tempo),
        loop: dance?.loop === true,
        notes: str(dance?.notes, ''),
        steps,
    };
}

export function isValidMove(move) {
    return !!move && move.kind === MOVE_KIND && typeof move.id === 'string' && !!move.id && Array.isArray(move.channels);
}

export function isValidDance(dance) {
    return !!dance && dance.kind === DANCE_KIND && typeof dance.id === 'string' && !!dance.id && Array.isArray(dance.steps);
}

/**
 * Structural observations about ONE authored Move. Pure reporting for the
 * editor and validation — this never repairs anything and never decides a
 * Move is unusable. An authored intent that has not yet been given a commit
 * point is reported, not corrected.
 */
export function inspectMove(move) {
    const notices = [];
    const translating = move.channels.filter((c) => c.states.some((s) => TRANSLATION_PATHS.some((p) => p in s.values)));
    const rotating = move.channels.filter((c) => c.states.some((s) => ORIENTATION_PATH in s.values));
    if (move.travel === 'world' && move.commits.length === 0) {
        notices.push({ level: 'intent', message: 'authored as world travel but declares no commit point — expression will not reach World' });
    }
    if (move.travel === 'in-place' && move.commits.length > 0) {
        notices.push({ level: 'intent', message: 'authored as in-place yet declares commit points — those commits will still reach World' });
    }
    for (const commit of move.commits) {
        const covering = move.channels.filter((c) => describeTarget(c.target) === describeTarget(commit.target) && c.slot === commit.slot);
        if (covering.length === 0) {
            notices.push({ level: 'commit', message: `commit "${commit.label}" addresses ${describeTarget(commit.target)} on slot "${commit.slot}", which this Move never expresses` });
        }
    }
    if (move.channels.length === 0) notices.push({ level: 'shape', message: 'no expressive channels authored' });
    return {
        moveId: move.id,
        durationPulses: move.durationPulses,
        holdPulses: move.holdPulses,
        travel: move.travel,
        channelCount: move.channels.length,
        stateCount: move.channels.reduce((n, c) => n + c.states.length, 0),
        commitCount: move.commits.length,
        translatingChannels: translating.length,
        rotatingChannels: rotating.length,
        notices,
    };
}
