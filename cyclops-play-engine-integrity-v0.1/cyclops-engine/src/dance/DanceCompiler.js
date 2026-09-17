// DanceCompiler — authored choreography -> the vocabulary Cyclops already has.
//
// This is the whole of ZiloDance's cleverness, and it is deliberately one
// pure function per level. Nothing here touches a World, an Entity, a
// PresentationSystem, a clock or a playhead. Give it authored data and a
// tempo and it returns a plain, serializable, deterministic result. Compile
// the same Move twice and you get byte-identical output.
//
// WHAT IT PRODUCES, AND WHY THAT IS THE POINT
//
//   compileMove  -> ordinary MotionClips + explicit commit requests
//   compileDance -> one flat, sorted CUE LIST
//
// A compiled clip is not a ZiloDance object. It is an ordinary MotionClip,
// the exact same `{id, duration, loop, tracks:[{property, keyframes}]}`
// that Cyclops Motion authors by hand and that PresentationSystem already
// plays. ZiloDance therefore adds NO second sampler, NO second playback
// path and NO second animation format. It writes into the one that exists.
//
// The cue list is what keeps the runtime honest. Every difference between
// two dances lives in their cue lists; the runtime that performs them is
// the same dumb dispatcher either way. If performing a new dance ever
// required new runtime code, this abstraction would have failed — so the
// second proof dance exists specifically to test that.
//
// POSE SEMANTICS
//
// An authored state is a POSE of a whole channel at one moment, not one
// property's keyframe. So every property the channel mentions ANYWHERE
// receives a keyframe at EVERY state: a state that does not restate a
// property carries forward the last authored value, and a property not yet
// authored sits at its REST value. Without this, authoring `rotation` only
// at pulse 1 would leave the part rotated from pulse 0, because a track's
// first keyframe clamps backwards. Pose semantics is the difference between
// "multi-part pose authoring" and "hand-writing tracks again".

import { pulsesToMs, normalizeTempo } from './DanceTime.js';
import { describeTarget, TRANSLATION_PATHS, ORIENTATION_PATH } from './DanceDefinition.js';

/** Where an unauthored expressive property sits. Identity for the renderer, not a style choice. */
const REST = Object.freeze({ scale: 1, opacity: 1, brightness: 1 });
const restValue = (path) => REST[path] ?? 0;

/** Deterministic id for a compiled clip — stable across runs, namespaced away from hand-authored clips. */
export function compiledClipId(moveId, channelId) {
    return `zilodance:${moveId}:${channelId}`;
}

/**
 * One authored channel -> one ordinary MotionClip.
 * Pure. `loop` is always false: a Move is a one-shot shape; only a Dance loops.
 */
export function compileChannel(move, channel, tempo) {
    const totalMs = pulsesToMs(move.durationPulses + move.holdPulses, tempo);
    const paths = [];
    for (const state of channel.states) {
        for (const path of Object.keys(state.values)) if (!paths.includes(path)) paths.push(path);
    }
    const tracks = [];
    if (paths.length && channel.states.length) {
        const carried = {};
        // One pass over the states, building every track in lockstep so the
        // carry-forward above is applied identically to all of them.
        const rows = channel.states.map((state) => {
            const row = { t: pulsesToMs(state.atPulses, tempo), ease: state.ease, values: {} };
            for (const path of paths) {
                const authored = state.values[path];
                const value = authored !== undefined ? authored : (carried[path] ?? restValue(path));
                carried[path] = value;
                row.values[path] = value;
            }
            return row;
        });
        for (const path of paths) {
            tracks.push({
                property: path,
                keyframes: rows.map((row) => ({ t: row.t, value: row.values[path], ease: row.ease })),
            });
        }
    }
    return {
        channelId: channel.id,
        target: channel.target,
        targetLabel: describeTarget(channel.target),
        slot: channel.slot,
        clip: {
            id: compiledClipId(move.id, channel.id),
            label: `${move.label} — ${describeTarget(channel.target)}`,
            duration: totalMs,
            loop: false,
            tracks,
        },
    };
}

/**
 * One authored Move -> its clips and its explicit commit requests.
 * Commits are carried through exactly as authored: a commit is never
 * derived from `travel`, never added at a Move boundary, and never moved.
 */
export function compileMove(move, tempo) {
    const resolvedTempo = normalizeTempo(tempo);
    const channels = move.channels.map((channel) => compileChannel(move, channel, resolvedTempo));
    const commits = move.commits.map((commit) => ({
        commitId: commit.id,
        atMs: pulsesToMs(commit.atPulses, resolvedTempo),
        atPulses: commit.atPulses,
        target: commit.target,
        targetLabel: describeTarget(commit.target),
        slot: commit.slot,
        includeOrientation: commit.includeOrientation,
        label: commit.label,
    }));
    return {
        moveId: move.id,
        label: move.label,
        travel: move.travel,
        tempo: resolvedTempo,
        durationMs: pulsesToMs(move.durationPulses, resolvedTempo),
        totalMs: pulsesToMs(move.durationPulses + move.holdPulses, resolvedTempo),
        channels,
        commits,
    };
}

// Cue ordering at one instant. A commit settles what has just been
// expressed, so it must run BEFORE a new clip replaces that slot's sample;
// otherwise a step landing exactly where the next step begins would commit
// the incoming pose instead of the outgoing one.
const CUE_ORDER = { commit: 0, motion: 1 };

/**
 * One authored Dance -> one flat cue list.
 *
 * `library` resolves a moveId to an authored Move. A step naming a Move
 * that is not in the library is reported in `missing` and skipped — a
 * half-authored Dance still compiles and still performs what it does have.
 */
export function compileDance(dance, library, { tempo = null } = {}) {
    const resolvedTempo = normalizeTempo(tempo ?? dance.tempo);
    const cues = [];
    const missing = [];
    const steps = [];
    let durationMs = 0;

    for (const step of dance.steps) {
        const move = library?.getMove ? library.getMove(step.moveId) : library?.[step.moveId];
        if (!move) { missing.push(step.moveId); continue; }
        const compiled = compileMove(move, resolvedTempo);
        const startMs = pulsesToMs(step.atPulses, resolvedTempo);
        steps.push({
            stepId: step.id,
            moveId: move.id,
            label: step.label ?? move.label,
            atPulses: step.atPulses,
            startMs,
            endMs: startMs + compiled.totalMs,
            travel: compiled.travel,
        });
        for (const channel of compiled.channels) {
            cues.push({
                kind: 'motion',
                atMs: startMs,
                stepId: step.id,
                moveId: move.id,
                channelId: channel.channelId,
                target: channel.target,
                targetLabel: channel.targetLabel,
                slot: channel.slot,
                clip: channel.clip,
            });
        }
        for (const commit of compiled.commits) {
            cues.push({
                kind: 'commit',
                atMs: startMs + commit.atMs,
                stepId: step.id,
                moveId: move.id,
                commitId: commit.commitId,
                target: commit.target,
                targetLabel: commit.targetLabel,
                slot: commit.slot,
                includeOrientation: commit.includeOrientation,
                label: commit.label,
            });
        }
        durationMs = Math.max(durationMs, startMs + compiled.totalMs);
    }

    cues.sort((a, b) => a.atMs - b.atMs
        || CUE_ORDER[a.kind] - CUE_ORDER[b.kind]
        || String(a.stepId).localeCompare(String(b.stepId))
        || String(a.channelId ?? a.commitId).localeCompare(String(b.channelId ?? b.commitId)));
    cues.forEach((cue, index) => { cue.index = index; });

    return {
        danceId: dance.id,
        label: dance.label,
        performer: dance.performer,
        tempo: resolvedTempo,
        loop: dance.loop,
        durationMs,
        steps,
        cues,
        missing,
        conflicts: findConflicts(cues),
    };
}

/**
 * Composition compatibility, reported rather than enforced.
 *
 * Two Moves may be performed simultaneously by giving their steps the same
 * start pulse. They are COMPATIBLE when they express different parts, or
 * the same part on different slots. They CONFLICT when two motion cues
 * start at the same instant on the same (target, slot): PresentationSystem
 * documents that starting a clip in a slot replaces whatever was there, so
 * the later cue simply wins.
 *
 * V1 deliberately does not blend, arbitrate or reject. It names the
 * collision so an author can see it and choose — the data model for
 * composition is established; the blend stack stays unearned.
 */
export function findConflicts(cues) {
    const seen = new Map();
    const conflicts = [];
    for (const cue of cues) {
        if (cue.kind !== 'motion') continue;
        const key = `${cue.atMs}|${describeTarget(cue.target)}|${cue.slot}`;
        const previous = seen.get(key);
        if (previous) {
            conflicts.push({
                atMs: cue.atMs,
                target: cue.targetLabel,
                slot: cue.slot,
                moves: [previous.moveId, cue.moveId],
                resolution: 'later cue replaces the slot',
            });
        } else seen.set(key, cue);
    }
    return conflicts;
}

/**
 * Which expressive paths a compiled dance can actually turn into World
 * truth, and which it cannot. Reporting only — inspection for the editor
 * and for validation, never a runtime decision.
 */
export function inspectCompiledDance(compiled) {
    const committedKeys = new Set(compiled.cues.filter((c) => c.kind === 'commit').map((c) => `${c.targetLabel}|${c.slot}`));
    const expressive = [];
    for (const cue of compiled.cues) {
        if (cue.kind !== 'motion') continue;
        const paths = cue.clip.tracks.map((t) => t.property);
        expressive.push({
            atMs: cue.atMs,
            moveId: cue.moveId,
            target: cue.targetLabel,
            slot: cue.slot,
            paths,
            translates: paths.some((p) => TRANSLATION_PATHS.includes(p)),
            rotates: paths.includes(ORIENTATION_PATH),
            reachesWorld: committedKeys.has(`${cue.targetLabel}|${cue.slot}`),
        });
    }
    return {
        danceId: compiled.danceId,
        cueCount: compiled.cues.length,
        motionCues: expressive.length,
        commitCues: compiled.cues.length - expressive.length,
        durationMs: compiled.durationMs,
        expressive,
        conflicts: compiled.conflicts,
        missing: compiled.missing,
    };
}
