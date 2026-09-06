// particleSeed.js — hand-authored Cyclops Particles EmitterDefinitions
// (Cyclops Particles v0.1). Unlike "willow"/"torch-flicker" (genuinely
// authored through the Cyclops Art/Motion tools), no dedicated Cyclops
// Particle authoring tool exists in v0.1 (spec: "do NOT build a separate
// Cyclops Particle application... a dedicated tool must earn its
// existence") — these are plain, hand-written EmitterDefinition data,
// registered the same module-level-side-effect way lightSeed.js/
// willowSeed.js already register their own content. Cyclops Map's existing
// Inspector State field (ON/OFF) is the entire "authoring surface" an
// EmitterInstance needs in v0.1, exactly the same minimal surface a placed
// Light already gets.
//
// Each definition below exists to make one of the spec's five MANDATORY
// test effects real, not as a showcase of every possible parameter:
//   campfire-embers  -> Test 1 (Campfire Embers)
//   tree-leaf-burst  -> Test 2 (Tree Impact, via createTree's actionCompleted response)
//   screen-snow      -> Test 3 (Screen Particles)
//   snow-far/mid/near -> Test 4 (Depth Storm)
//   spell-discharge  -> Test 5 (Light + Particle Event, via PRESENTATION_DEFAULTS.spellImpact)

import { registerEmitterDefinition } from '../particles/EmitterRegistry.js?v=particle-authoring-3';

// ---- Test 1: Campfire Embers ---------------------------------------------
// Continuous, world-space, emissive (rendering-only — this never creates a
// Light; a real placed Light entity nearby is what gives 500 embers ONE
// aggregate campfire glow — see src/content/entities.js's 'emitter-campfire'
// registration, which places both together).
registerEmitterDefinition({
    id: 'campfire-embers',
    label: 'Campfire Embers',
    space: 'world',
    shape: 'point',
    emission: { mode: 'continuous', rate: 22 },
    maxParticles: 90,
    lifetimeMs: [700, 1400],
    speed: [15, 45],
    angleDeg: [-115, -65], // a cone around straight up (-90)
    size: [2, 4],
    gravity: { x: 0, y: -14 }, // heat rising — a cheap constant accel, never World physics
    visualDepth: 0,
    color: { base: 'orange', influence: 'ember' },
    opacityStops: [{ t: 0, value: 0.95 }, { t: 0.7, value: 0.6 }, { t: 1, value: 0 }],
    scaleStops: [{ t: 0, value: 1 }, { t: 1, value: 0.4 }],
    emissive: true,
    blend: 'additive',
    renderShape: 'circle',
});

// ---- Test 2: Tree Impact --------------------------------------------------
// One-shot burst only (never placed via the palette) — triggered by
// createTree's existing `actionCompleted` response (see entities.js),
// reusing the Chop interaction's own existing trigger rather than
// inventing a new one.
registerEmitterDefinition({
    id: 'tree-leaf-burst',
    label: 'Tree Leaf/Debris Burst',
    space: 'world',
    shape: 'point',
    emission: { mode: 'burst', burstCount: 14 },
    maxParticles: 14,
    lifetimeMs: [450, 850],
    speed: [50, 130],
    angleDeg: [-150, -30], // an outward-and-up cone of debris
    size: [3, 5],
    gravity: { x: 0, y: 260 }, // falls back down like real debris
    visualDepth: 0,
    color: { base: 'green', influence: { warmth: 0.1, lightness: -0.05 } },
    opacityStops: [{ t: 0, value: 1 }, { t: 0.6, value: 0.8 }, { t: 1, value: 0 }],
    scaleStops: [{ t: 0, value: 1 }, { t: 1, value: 0.7 }],
    emissive: false,
    blend: 'normal',
    renderShape: 'rect',
});

// ---- Test 3: Screen Particles ----------------------------------------------
// Screen-space, continuous — spawns across a thin band at the top of the
// viewport and drifts down; NEVER projected through the camera (see
// ParticleSystem._spawnPosition/getRenderParticles) so it stays
// screen-relative under camera pan/zoom, proving the World/Screen boundary.
registerEmitterDefinition({
    id: 'screen-snow',
    label: 'Screen Snow',
    space: 'screen',
    screenArea: { x: 0, y: 0, width: 1, height: 0.02 },
    emission: { mode: 'continuous', rate: 12 },
    maxParticles: 140,
    lifetimeMs: [4000, 7000],
    speed: [30, 70],
    angleDeg: [80, 100], // mostly straight down, slight drift
    size: [1.5, 3],
    gravity: { x: 0, y: 0 }, // constant drift, no acceleration
    color: { base: 'white', influence: { lightness: 0.02 } },
    opacityStops: [{ t: 0, value: 0 }, { t: 0.1, value: 0.85 }, { t: 0.9, value: 0.85 }, { t: 1, value: 0 }],
    scaleStops: [{ t: 0, value: 1 }, { t: 1, value: 1 }],
    emissive: false,
    blend: 'normal',
    renderShape: 'circle',
});

// ---- Test 4: Depth Storm ----------------------------------------------------
// Three world-space bands at different REAL visualDepth values (spec: "the
// primary proof that particles are genuinely layered") — same falling-snow
// behaviour, differentiated only by depth/size/speed, exactly the way
// Cyclops Light differentiates BACK/MID/FRONT receivers by the same
// visualDepth number. Placed as three separate EmitterInstances (spec's own
// explicit permission to reuse existing placement machinery rather than
// invent an "EffectDefinition" grouping abstraction).
function snowBand(id, label, depth, sizeRange, speedRange) {
    registerEmitterDefinition({
        id,
        label,
        space: 'world',
        shape: 'rect',
        shapeSize: { width: 420, height: 4 },
        emission: { mode: 'continuous', rate: 18 },
        maxParticles: 150,
        lifetimeMs: [2200, 3600],
        speed: speedRange,
        angleDeg: [85, 95],
        size: sizeRange,
        gravity: { x: 0, y: 6 },
        visualDepth: depth,
        color: { base: 'cyan', influence: { lightness: 0.08, saturation: -0.05 } },
        opacityStops: [{ t: 0, value: 0 }, { t: 0.15, value: 0.8 }, { t: 0.85, value: 0.8 }, { t: 1, value: 0 }],
        scaleStops: [{ t: 0, value: 1 }, { t: 1, value: 1 }],
        emissive: false,
        blend: 'normal',
        renderShape: 'circle',
    });
}
snowBand('snow-far', 'Snow — Far', -90, [1, 1.8], [12, 22]);
snowBand('snow-mid', 'Snow — Mid', 0, [1.8, 2.8], [24, 40]);
snowBand('snow-near', 'Snow — Near', 90, [2.8, 4.2], [45, 70]);

// ---- Test 5: Light + Particle Event -----------------------------------------
// One-shot burst only (fired via PRESENTATION_DEFAULTS.spellImpact — see
// PresentationState.js — alongside an existing Light flash, never placed
// via the palette).
registerEmitterDefinition({
    id: 'spell-discharge',
    label: 'Spell Discharge',
    space: 'world',
    shape: 'point',
    emission: { mode: 'burst', burstCount: 26 },
    maxParticles: 26,
    lifetimeMs: [250, 550],
    speed: [90, 220],
    angleDeg: [0, 360], // omnidirectional
    size: [2, 4],
    gravity: { x: 0, y: 0 },
    visualDepth: 0,
    color: { base: 'violet', influence: 'toxic' },
    opacityStops: [{ t: 0, value: 1 }, { t: 0.7, value: 0.5 }, { t: 1, value: 0 }],
    scaleStops: [{ t: 0, value: 1 }, { t: 1, value: 0.5 }],
    emissive: true,
    blend: 'additive',
    renderShape: 'circle',
});
