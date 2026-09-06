// lightMotion.js — the "torch-flicker" Cyclops Motion seed clip (Cyclops
// Light v0.1).
//
// GENUINELY AUTHORED, not hand-typed: this object is exactly what Cyclops
// Motion itself produced (via its real Save button) after a Playwright
// script drove the real, running motion.html tool — a real New-clip form
// fill, a real "Add Track" dropdown selection for `brightness`, real
// clicks on the actual timeline canvas to place each keyframe, real
// keyframe-inspector edits. See scratchpad/author_torch_motion.js in this
// project's validation history (same pattern as willowMotion.js's own
// header for willow-sway/willow-impact).
//
// This is Cyclops Light's proof that "Motion drives Light's own live
// properties" needs ZERO new plumbing: a Light entity's `brightness` is
// the SAME generic PresentationState property every entity already has
// (willow-impact already animates it too, transiently) — LightSystem.js
// reads a light source's resolved `brightness` as its live intensity
// multiplier, so playing this clip in a light entity's AMBIENT slot (via
// `renderable.ambientMotion: 'torch-flicker'`, the exact same generic
// field willow's sway already uses) makes it flicker with no Light-
// specific animation code anywhere.
export const torchFlickerClip = {
    "id": "torch-flicker",
    "duration": 1200,
    "loop": true,
    "previewAssetId": null,
    "tracks": [
        {
            "property": "brightness",
            "keyframes": [
                { "id": "kf-1-wnq39", "t": 0, "value": 1, "ease": "linear" },
                { "id": "kf-2-v33az", "t": 300, "value": 0.65, "ease": "linear" },
                { "id": "kf-3-i1cx4", "t": 600, "value": 1.15, "ease": "linear" },
                { "id": "kf-4-8td9s", "t": 900, "value": 0.8, "ease": "linear" },
                { "id": "kf-5-hzvrz", "t": 1200, "value": 1 }
            ]
        }
    ]
};
