// SurfaceDefinition — Cyclops Surface's shared data shape (MILESTONE:
// CYCLOPS SURFACE / REFLECTION v0.1), following the EXACT DEFINITION/
// INSTANCE split Cyclops Art (AssetModel.js), Cyclops Motion (MotionClip.js)
// and Cyclops Particles (EmitterDefinition.js) already established: this
// file is plain data plus pure functions over that data — no World, no
// Entity, no canvas, no reflection math. A SurfaceDefinition describes WHAT
// a material's response to its surroundings is (how strongly it reflects,
// how rough/clear that reflection reads, how much it responds to Light vs.
// environment colour, whether it earns full image reflection at all); a
// placed SurfaceInstance (an ordinary Entity with a `surface` component —
// see src/content/surfaceSeed.js's createSurface) is WHERE one actually
// sits in the world.
//
// SURFACE PRINCIPLE: A SURFACE DESCRIBES HOW VISUAL MATERIAL RESPONDS. It
// does not own Light (LightSystem still owns illumination — see Light-
// response below), does not own Depth (DepthSystem still owns spatial
// relationships — Surface only ever SELECTS a range of them), and does not
// own Art (a Surface never bakes a permanent look into an asset). This file
// never imports LightSystem/DepthSystem/AssetRegistry — it is pure data.
//
// VALIDATION (spec's mandatory error-handling requirement: "malformed
// Surface data must fail safely... no NaN transforms, no invalid Canvas
// state"): every numeric field is normalized through Number.isFinite
// guards, clamped into its documented safe range, with a sensible fallback
// — the exact same discipline EmitterDefinition.js already established for
// Cyclops Particles.
//
// SCHEMA (spec section 7's suggested shape, not a mandatory exact schema —
// this is Cyclops's own smallest justified model):
//   reflectivity        0..1  overall strength of any reflected information
//   roughness           0..1  0 = clear/crisp reflection, 1 = soft/weak/distorted
//   lightResponse       0..N  how strongly this surface's own highlight
//                              reacts to nearby Light (LightSystem.sampleAt)
//   environmentResponse 0..N  how strongly ambient/world colour context
//                              tints this surface's expression
//   reflectionTint       an Infinite Colour influence fragment (object) or
//                        a named influence string — see src/color/InfiniteColor.js
//   reflectionOpacity   0..1  baseline strength of an actual IMAGE reflection
//   imageReflection     bool  whether this Surface earns Level 3 (full
//                              image) reflection at all, or stays at Level
//                              0-2 (light/environment/colour response only —
//                              spec's "not every reflective object needs a
//                              duplicated image", e.g. Polished Metal)
//   planarReflection    bool  whether the normal Surface participates in
//                              the bounded reflected-camera world-view path;
//                              false preserves the legacy local echo path
//   distortion           { amplitude(px), speed(rad/s) } a cheap continuous
//                        baseline wobble (water ripple, heat wobble) —
//                        never a general image-warp engine
//   reflectDepthMin/Max  presentation visualDepth range this Surface
//                        reflects FROM (reuses Light's own targeting model
//                        — never a new Depth vocabulary)
//   reflectGroups        which presentation groups this Surface reflects:
//                        'world' (entities) and/or 'particles-world' (World-
//                        space particles) — screen-space content is NEVER
//                        eligible, by construction, regardless of this list
//   reflectRange          px  practical relevance range (spec section 36 —
//                        "a tiny puddle shouldn't reflect the whole map")
//   maxReflectedSources    a deterministic budget cap (spec section 37/38)
//   maxReflectedParticles  a deterministic budget cap for reflected particles
//   bounds                { width, height } the Surface's own presentation
//                        region (spec section 43) — a rectangle centered on
//                        the placed instance's position; also the reflection
//                        clip region for image reflection
//   emissive              bool, pass-through only — Surface never invents a
//                        second emissive model (spec section 79); an
//                        emissive Surface's own base picture is whatever
//                        Art/Light already resolved for it

export const MIN_ROUGHNESS = 0;
export const MAX_ROUGHNESS = 1;

function clamp01(value, fallback) {
    const n = Number.isFinite(value) ? value : fallback;
    return Math.max(0, Math.min(1, n));
}

function safeNonNegative(value, fallback) {
    const n = Number.isFinite(value) ? value : fallback;
    return Math.max(0, n);
}

function safeNumber(value, fallback) {
    return Number.isFinite(value) ? value : fallback;
}

export function isValidSurfaceDefinition(def) {
    return !!def && typeof def === 'object' && typeof def.id === 'string' && def.id.length > 0;
}

/**
 * Fill in every field with a safe, finite, clamped default. Always returns a
 * definition safe to drive reflection math from, never throws on partial or
 * hand-edited input (spec: "malformed Surface data must fail safely").
 * @param {object} def a partial or hand-authored SurfaceDefinition
 */
export function normalizeSurfaceDefinition(def = {}) {
    const distortion = def.distortion ?? {};
    const bounds = def.bounds ?? {};

    return {
        id: def.id,
        label: def.label ?? def.id,
        reflectivity: clamp01(def.reflectivity, 0.4),
        roughness: clamp01(def.roughness, 0.3),
        lightResponse: safeNonNegative(def.lightResponse, 1),
        environmentResponse: safeNonNegative(def.environmentResponse, 1),
        // A real Infinite Colour influence fragment (object) or a named
        // influence string — never a raw RGB multiply (spec section 19).
        // `null` is a valid, meaningful "no authored tint" value.
        reflectionTint: def.reflectionTint ?? null,
        reflectionOpacity: clamp01(def.reflectionOpacity, 0.5),
        // Whether this Surface earns full IMAGE reflection (Level 3) at all
        // — Level 0-2 (light/colour/environment response) is always
        // available regardless of this flag (spec: "a Surface can be cheap
        // and simple; rich reflection is optional").
        imageReflection: !!def.imageReflection,
        planarReflection: !!def.planarReflection,
        distortion: {
            amplitude: safeNonNegative(distortion.amplitude, 0),
            speed: safeNonNegative(distortion.speed, 0),
        },
        // Depth-selective targeting (spec section 32) — reuses Light's own
        // min/max-reach vocabulary rather than inventing a second one.
        // Defaults to "reflects every depth" — a Surface only becomes
        // depth-selective when content actually authors a narrower range.
        reflectDepthMin: safeNumber(def.reflectDepthMin, -Infinity),
        reflectDepthMax: safeNumber(def.reflectDepthMax, Infinity),
        // Layer-selective targeting (spec section 33) — content examples,
        // never hard-coded into the runtime beyond these two group names.
        reflectGroups: Array.isArray(def.reflectGroups) && def.reflectGroups.length > 0
            ? def.reflectGroups.filter((g) => typeof g === 'string')
            : ['world'],
        reflectRange: Math.max(1, safeNumber(def.reflectRange, 260)),
        maxReflectedSources: Math.max(0, Math.trunc(safeNumber(def.maxReflectedSources, 6))),
        maxReflectedParticles: Math.max(0, Math.trunc(safeNumber(def.maxReflectedParticles, 40))),
        bounds: {
            width: Math.max(2, safeNumber(bounds.width, 80)),
            height: Math.max(2, safeNumber(bounds.height, 50)),
        },
        emissive: !!def.emissive,
    };
}
