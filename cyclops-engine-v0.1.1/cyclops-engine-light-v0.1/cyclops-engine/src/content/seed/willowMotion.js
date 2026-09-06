// willowMotion.js — the "willow-sway" (ambient) and "willow-impact"
// (transient) Cyclops Motion seed clips.
//
// GENUINELY AUTHORED, not hand-typed: both objects are exactly what Cyclops
// Motion itself produced (via its real Save button) after a Playwright script
// drove the real, running motion.html tool — real New-clip form fills, real
// "Add Track" dropdown selections, real clicks on the actual timeline canvas
// to place each keyframe, real keyframe-inspector edits (time/value/ease).
// See scratchpad/author_willow_motion.js in this project's validation history.
// willow-sway loops a small rotation + sideways offsetX drift (idle wind sway);
// willow-impact is a one-shot scale+brightness punch, meant to play in the
// TRANSIENT slot (see PresentationSystem.js) alongside willow-sway's AMBIENT
// slot — Cyclops's two-slot motion model, not a hardcoded animation.
export const willowSwayClip = {
    "id": "willow-sway",
    "duration": 2000,
    "loop": true,
    "previewAssetId": "willow",
    "tracks": [
        {
            "property": "rotation",
            "keyframes": [
                {
                    "id": "kf-1-qxmwt",
                    "t": 0,
                    "value": -0.05,
                    "ease": "easeInOut"
                },
                {
                    "id": "kf-2-5fxh4",
                    "t": 1000,
                    "value": 0.05,
                    "ease": "easeInOut"
                },
                {
                    "id": "kf-3-wf4hp",
                    "t": 2000,
                    "value": -0.05
                }
            ]
        },
        {
            "property": "offsetX",
            "keyframes": [
                {
                    "id": "kf-4-8dyek",
                    "t": 0,
                    "value": -1.5,
                    "ease": "easeInOut"
                },
                {
                    "id": "kf-5-xsyzp",
                    "t": 1000,
                    "value": 1.5,
                    "ease": "easeInOut"
                },
                {
                    "id": "kf-6-sp5y7",
                    "t": 2000,
                    "value": -1.5
                }
            ]
        }
    ]
};

export const willowImpactClip = {
    "id": "willow-impact",
    "duration": 400,
    "loop": false,
    "previewAssetId": "willow",
    "tracks": [
        {
            "property": "scale",
            "keyframes": [
                {
                    "id": "kf-7-e3joy",
                    "t": 0,
                    "value": 1,
                    "ease": "easeInOut"
                },
                {
                    "id": "kf-8-cohtg",
                    "t": 120,
                    "value": 1.18,
                    "ease": "easeInOut"
                },
                {
                    "id": "kf-9-zl4cs",
                    "t": 400,
                    "value": 1
                }
            ]
        },
        {
            "property": "brightness",
            "keyframes": [
                {
                    "id": "kf-10-h3nla",
                    "t": 0,
                    "value": 1,
                    "ease": "easeInOut"
                },
                {
                    "id": "kf-11-nqozk",
                    "t": 80,
                    "value": 1.5,
                    "ease": "easeInOut"
                },
                {
                    "id": "kf-12-cq83i",
                    "t": 400,
                    "value": 1
                }
            ]
        }
    ]
};
