// MotionClipRegistry — a runtime catalog of saved MotionClips, the same
// shape of thing ContentRegistry (src/content/ContentRegistry.js) is for
// placeable entity definitions and AssetRegistry (src/art/AssetRegistry.js)
// is for Art assets.
//
// This is what lets content author `visual.motionClip: 'willow-sway'`
// (a plain string id — spec's Motion+Presentation example) instead of
// embedding an entire clip inline, and what lets PresentationSystem
// resolve that id to an actual playable MotionClip without knowing
// anything about where clips come from (a seed file at startup, the
// Motion tool's save format, or — someday — a live edit while the Motion
// tool and the runtime share a page). PresentationSystem only ever calls
// `getMotionClip(id)`; it never imports this module's storage details.
import { isValidClip } from './MotionClip.js';

const clips = new Map();

/** Register (or overwrite) a clip by its own `id`. Silently ignores structurally invalid clips. */
export function registerMotionClip(clip) {
    if (!isValidClip(clip)) {
        console.warn('MotionClipRegistry: refusing to register an invalid clip', clip);
        return;
    }
    clips.set(clip.id, clip);
}

export function getMotionClip(id) {
    return clips.get(id) ?? null;
}

export function listMotionClips() {
    return [...clips.values()];
}

export function clearMotionClips() {
    clips.clear();
}
