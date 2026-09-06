// MotionClip — Cyclops Motion's core data format + pure sampling function.
//
// "MOTION PRINCIPLE: motion expresses change, it does not own truth."
// A MotionClip only ever describes how PRESENTATION properties change
// over time — the exact same generic vocabulary PresentationState's
// computeState() already understands (rotation, scale, offsetX, offsetY,
// opacity, brightness, elevation, depth, colorInfluence.warmth/coolness/
// lightness/saturation). It never touches entity.position, collision,
// interaction range, or any other authoritative World/Action truth. If a
// future gameplay system wants a visual motion to also mean something for
// simulation, that has to be built as its OWN explicit relationship (spec
// Part S) — this file has no idea gameplay exists.
//
// A clip is intentionally small and serializable — understandable and
// editable without executing arbitrary JS (spec Part A: "avoid animation
// systems that depend on executing arbitrary JavaScript callbacks"):
//
//   {
//     id: 'willow-sway',
//     duration: 1400,        // ms; omit to infer from the last keyframe
//     loop: true,            // ambient motions loop; reactive ones usually don't
//     tracks: [
//       { property: 'rotation', keyframes: [
//         { t: 0,   value: 0 },
//         { t: 700, value: 0.06, ease: 'easeInOut' },
//         { t: 1400, value: 0 },
//       ] },
//     ],
//   }
//
// `property` is a generic PROPERTY PATH, not a hardcoded enum (spec: "Do
// not hard-code a giant list if the existing Presentation property
// architecture already provides a cleaner generic property-path model") —
// a dotted path like 'colorInfluence.warmth' addresses a nested field the
// same way a plain 'rotation' addresses a top-level one. PresentationState
// doesn't need to know Motion exists; Motion just produces values in the
// vocabulary PresentationState already combines.
//
// Keyframes are `{t (ms, ascending), value, ease}`, where `ease` describes
// the segment LEADING OUT of this keyframe toward the next one: 'linear'
// (default) or 'easeInOut' (a plain smoothstep S-curve). Deliberately not
// a bezier/curve-editor system (spec: "do NOT build a full curve editor").

/** Simple ease-in-out S-curve — not a curve editor, just one built-in shape. */
function smoothstep(t) {
    return t * t * (3 - 2 * t);
}

function interpolate(a, b, t, ease) {
    if (typeof a !== 'number' || typeof b !== 'number') return t < 1 ? a : b; // non-numeric values just switch over
    const tt = ease === 'easeInOut' ? smoothstep(t) : t;
    return a + (b - a) * tt;
}

function sampleTrack(track, timeMs) {
    const kfs = track.keyframes;
    if (!kfs || kfs.length === 0) return undefined;
    if (kfs.length === 1 || timeMs <= kfs[0].t) return kfs[0].value;
    const last = kfs[kfs.length - 1];
    if (timeMs >= last.t) return last.value;
    for (let i = 0; i < kfs.length - 1; i++) {
        const a = kfs[i];
        const b = kfs[i + 1];
        if (timeMs >= a.t && timeMs <= b.t) {
            const span = b.t - a.t;
            const t = span <= 0 ? 1 : (timeMs - a.t) / span;
            return interpolate(a.value, b.value, t, a.ease);
        }
    }
    return last.value;
}

/** A clip's effective duration: authored explicitly, or inferred from its latest keyframe. */
export function clipDuration(clip) {
    if (clip.duration != null) return clip.duration;
    let max = 0;
    for (const track of clip.tracks ?? []) {
        for (const kf of track.keyframes ?? []) max = Math.max(max, kf.t);
    }
    return max;
}

/**
 * Pure: sample every track of a clip at `timeMs`, returning a flat
 * `{ 'property.path': value }` object. No DOM, no entity, no randomness —
 * mirrors PresentationState.computeState()'s purity so it's trivially
 * unit-testable and safe to call every render frame for a live preview.
 */
export function sampleMotionClip(clip, timeMs) {
    const duration = clipDuration(clip);
    let t = timeMs;
    if (clip.loop && duration > 0) t = ((timeMs % duration) + duration) % duration;
    else t = Math.max(0, Math.min(timeMs, duration));
    const result = {};
    for (const track of clip.tracks ?? []) {
        const value = sampleTrack(track, t);
        if (value !== undefined) result[track.property] = value;
    }
    return result;
}

/** Has a non-looping clip finished playing by `timeMs`? Looping clips never "finish" on their own. */
export function isClipFinished(clip, timeMs) {
    if (clip.loop) return false;
    return timeMs >= clipDuration(clip);
}

/**
 * Expand a flat sampled `{ 'a.b': value }` object (as returned by
 * sampleMotionClip) into the nested shape PresentationState's `visual`
 * fragments already use (e.g. `{ colorInfluence: { warmth: value } }`),
 * so a motion-sampled frame can be combined by computeState() exactly
 * like any ordinary response's `visual` object — no separate code path.
 */
export function sampledToVisual(sampled) {
    const visual = {};
    for (const [path, value] of Object.entries(sampled)) {
        const parts = path.split('.');
        let node = visual;
        for (let i = 0; i < parts.length - 1; i++) {
            node[parts[i]] = node[parts[i]] ?? {};
            node = node[parts[i]];
        }
        node[parts[parts.length - 1]] = value;
    }
    return visual;
}

// ---- pure editing helpers (Cyclops Motion's authoring surface) -----------
//
// Exactly the same style as AssetModel.js's layer/pixel helpers: pure
// functions that return a NEW clip, never mutate the input. The Motion
// tool's CommandHistory (see commands.js) wraps these in undoable
// commands; this module itself has no undo concept.

let _autoId = 0;
function nextId(prefix) { return `${prefix}-${++_autoId}-${Math.random().toString(36).slice(2, 7)}`; }

/** A new, empty clip referencing an Art asset for the tool's own preview (spec Motion+Art: "Motion references an existing asset by id"). */
export function createClip({ id, duration = 1000, loop = false, previewAssetId = null } = {}) {
    return { id, duration, loop, previewAssetId, tracks: [] };
}

export function setClipMeta(clip, meta) {
    return { ...clip, ...meta };
}

export function addTrack(clip, property) {
    return { ...clip, tracks: [...clip.tracks, { property, keyframes: [] }] };
}

export function removeTrack(clip, property) {
    return { ...clip, tracks: clip.tracks.filter((t) => t.property !== property) };
}

/** Insert a keyframe in ascending-time order (keyframes must always stay sorted for sampleTrack's scan to work). Returns the new clip AND the generated keyframe id. */
export function addKeyframe(clip, property, t, value, ease) {
    const id = nextId('kf');
    const tracks = clip.tracks.map((track) => {
        if (track.property !== property) return track;
        const keyframes = [...track.keyframes, { id, t, value, ...(ease ? { ease } : {}) }].sort((a, b) => a.t - b.t);
        return { ...track, keyframes };
    });
    return [{ ...clip, tracks }, id];
}

export function removeKeyframe(clip, property, keyframeId) {
    return {
        ...clip,
        tracks: clip.tracks.map((track) => (track.property !== property ? track : { ...track, keyframes: track.keyframes.filter((kf) => kf.id !== keyframeId) })),
    };
}

export function moveKeyframe(clip, property, keyframeId, newT) {
    return {
        ...clip,
        tracks: clip.tracks.map((track) => {
            if (track.property !== property) return track;
            const keyframes = track.keyframes.map((kf) => (kf.id === keyframeId ? { ...kf, t: newT } : kf)).sort((a, b) => a.t - b.t);
            return { ...track, keyframes };
        }),
    };
}

export function setKeyframeValue(clip, property, keyframeId, value) {
    return {
        ...clip,
        tracks: clip.tracks.map((track) => (track.property !== property ? track : { ...track, keyframes: track.keyframes.map((kf) => (kf.id === keyframeId ? { ...kf, value } : kf)) })),
    };
}

export function setKeyframeEase(clip, property, keyframeId, ease) {
    return {
        ...clip,
        tracks: clip.tracks.map((track) => (track.property !== property ? track : { ...track, keyframes: track.keyframes.map((kf) => (kf.id === keyframeId ? { ...kf, ease } : kf)) })),
    };
}

/** Basic structural validation — enough to catch a malformed authored/loaded clip early. */
export function isValidClip(clip) {
    if (!clip || typeof clip !== 'object') return false;
    if (typeof clip.id !== 'string' || !clip.id) return false;
    if (!Array.isArray(clip.tracks)) return false;
    return clip.tracks.every((track) => typeof track.property === 'string' && Array.isArray(track.keyframes) && track.keyframes.every((kf) => typeof kf.t === 'number'));
}
