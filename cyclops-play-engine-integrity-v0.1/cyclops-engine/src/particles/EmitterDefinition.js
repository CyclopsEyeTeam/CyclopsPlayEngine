// EmitterDefinition — Cyclops Particles' shared data shape (MILESTONE:
// CYCLOPS PARTICLES v0.1), following the EXACT DEFINITION/INSTANCE split
// Cyclops Art (AssetModel.js) and Cyclops Motion (MotionClip.js) already
// established: this file is plain data plus pure functions over that data
// — no World, no Entity, no canvas, no pooling logic. An EmitterDefinition
// describes WHAT an emitter is (shape, emission mode, per-particle ranges,
// colour, forces); an EmitterInstance (a placed Entity with an `emitter`
// component — see src/content/entities.js's createEmitter) or an anonymous
// runtime (ParticleSystem.triggerBurst) is WHERE/WHEN one actually runs.
//
// PARTICLES ARE NOT ENTITIES (spec's own protected principle): nothing here
// or in ParticleSystem.js gives an individual particle an id, tags,
// capabilities, or an Interaction/Observation of its own. A definition
// describes a whole POPULATION of short-lived records; the only Entity in
// this picture is the (optional) placed EmitterInstance itself.
//
// VALIDATION (spec's mandatory randomness/validation test: "no NaN,
// negative, or infinite values ever reach the render loop from a malformed
// or missing definition field"): every numeric field below is normalized
// through Number.isFinite guards and sensible fallbacks, and every [min,max]
// range is reordered if authored backwards. A caller can hand this
// malformed, partial, or hand-edited data and always get back something
// safe to spawn particles from.
//
// COLOUR (spec: "particles MUST use the ACTUAL Infinite Colour
// architecture"): `color` is a real {base, influence?, expression?}
// structured definition — see src/color/InfiniteColor.js — resolved fresh
// every frame by ParticleSystem, exactly the way an entity's own
// `renderable.color` already is (never a flat hex baked in here).
//
// APPEARANCE (spec: "must come generically from its definition, never
// hardcoded per type"): `renderShape` is one of the same small primitive
// vocabulary CanvasRenderer already draws entities with (circle/rect/line),
// OR `assetId` names a real Cyclops Art asset (never duplicated pixel
// data — see src/art/AssetRegistry.js) — CanvasRenderer decides how to draw
// a particle the same generic way it already decides how to draw an entity.

export const MIN_LIFETIME_MS = 16; // one frame at 60fps — never zero/negative, never a NaN duration
export const DEFAULT_MAX_PARTICLES = 150;

/** Reorder a possibly-backwards, possibly-missing/NaN [min,max] pair into a safe, ordered pair. */
function safeRange([min, max] = [], fallback = [0, 0]) {
    const a = Number.isFinite(min) ? min : fallback[0];
    const b = Number.isFinite(max) ? max : fallback[1];
    return a <= b ? [a, b] : [b, a];
}

function safeNumber(value, fallback) {
    return Number.isFinite(value) ? value : fallback;
}

function safePreviewSeed(value) {
    if (value == null || value === '') return null;
    if (Number.isFinite(value)) return Math.trunc(value) >>> 0;
    return typeof value === 'string' ? value : null;
}

/** A small, monotonic set of {t, value} keyframes (t in [0,1]) for a cheap over-lifetime curve — spec: "small stops, not a gradient editor." Malformed/missing input falls back to a safe default curve. */
function normalizeStops(stops, fallback) {
    if (!Array.isArray(stops) || stops.length === 0) return fallback;
    const cleaned = stops
        .filter((s) => s && Number.isFinite(s.t) && Number.isFinite(s.value))
        .map((s) => ({ t: Math.max(0, Math.min(1, s.t)), value: s.value }))
        .sort((a, b) => a.t - b.t);
    return cleaned.length > 0 ? cleaned : fallback;
}

/** Sample a stops curve at t in [0,1] — linear interpolation between the two bracketing stops, cheap scalar math (no allocations beyond the returned number). */
export function lerpStops(stops, t) {
    const clampedT = Number.isFinite(t) ? Math.max(0, Math.min(1, t)) : 0;
    if (!stops || stops.length === 0) return 1;
    if (stops.length === 1) return stops[0].value;
    for (let i = 0; i < stops.length - 1; i++) {
        const a = stops[i];
        const b = stops[i + 1];
        if (clampedT >= a.t && clampedT <= b.t) {
            const span = b.t - a.t;
            const localT = span > 0 ? (clampedT - a.t) / span : 0;
            return a.value + (b.value - a.value) * localT;
        }
    }
    return stops[stops.length - 1].value;
}

export function isValidEmitterDefinition(def) {
    return !!def && typeof def === 'object' && typeof def.id === 'string' && def.id.length > 0;
}

/**
 * Fill in every field with a safe, finite default and reorder/clamp
 * anything authored backwards or missing. Always returns a definition safe
 * to spawn particles from, never throws on partial/malformed input.
 * @param {object} def a partial or hand-authored EmitterDefinition
 */
export function normalizeEmitterDefinition(def = {}) {
    const emission = def.emission ?? {};
    const lifetime = safeRange(def.lifetimeMs, [600, 1200]).map((v) => Math.max(MIN_LIFETIME_MS, v));
    const size = safeRange(def.size, [2, 4]).map((v) => Math.max(0.25, v));

    return {
        id: def.id,
        label: def.label ?? def.id,
        // WORLD vs SCREEN — one system, an explicit per-definition choice
        // (spec: "capable of supporting BOTH... in ONE system").
        space: def.space === 'screen' ? 'screen' : 'world',
        // Spawn-area shape (spec: "at minimum POINT... LINE/RECT optional").
        shape: ['point', 'line', 'rect'].includes(def.shape) ? def.shape : 'point',
        shapeSize: {
            width: safeNumber(def.shapeSize?.width, 0),
            height: safeNumber(def.shapeSize?.height, 0),
        },
        // Only consulted when space === 'screen': a spawn rectangle as
        // FRACTIONS of the current viewport (0..1), so it stays correct at
        // any canvas size without ever reading world/camera position (spec:
        // "screen particles must not follow the world camera/projection
        // path").
        screenArea: {
            x: safeNumber(def.screenArea?.x, 0),
            y: safeNumber(def.screenArea?.y, 0),
            width: safeNumber(def.screenArea?.width, 1),
            height: safeNumber(def.screenArea?.height, 0.05),
        },
        emission: {
            // Spec minimum: CONTINUOUS and BURST.
            mode: emission.mode === 'burst' ? 'burst' : 'continuous',
            rate: emission.rate > 0 && Number.isFinite(emission.rate) ? emission.rate : 10, // particles/sec
            burstCount: Number.isInteger(emission.burstCount) && emission.burstCount > 0 ? emission.burstCount : 12,
        },
        // Authoring comparison metadata only. ParticleSystem never uses
        // this implicitly during ordinary playback; Map/Zilo preview pass
        // it explicitly so production runtime variation remains natural.
        previewSeed: safePreviewSeed(def.previewSeed),
        // Per-emitter overflow ceiling (spec: "every emitter needs a
        // documented, deterministic overflow policy" — see ParticleSystem.js
        // header: once at capacity, new spawns are simply skipped, never a
        // crash, never unbounded growth, never silently evicting the oldest).
        maxParticles: Number.isInteger(def.maxParticles) && def.maxParticles > 0 ? def.maxParticles : DEFAULT_MAX_PARTICLES,
        lifetimeMs: lifetime,
        speed: safeRange(def.speed, [20, 60]),
        // Degrees, 0 = +x (screen/world right), 90 = +y (down) — the same
        // convention screen/world coordinates already use everywhere else
        // in Cyclops (y grows downward).
        angleDeg: safeRange(def.angleDeg, [0, 360]),
        size,
        // Cheap presentation "forces" only (spec: "no particle physics
        // engine... only simple, cheap, presentation-level forces... never
        // auto-connected to World physics") — a constant per-second
        // acceleration, nothing more.
        gravity: { x: safeNumber(def.gravity?.x, 0), y: safeNumber(def.gravity?.y, 0) },
        // Cyclops Depth's REAL visualDepth number (spec: "reuse Cyclops
        // Depth's actual representation... no ParticleDepth") — a constant
        // per EMITTER, not randomized per particle; layering across Depth
        // bands is achieved by placing several emitters at different
        // depths (spec's own explicit permission to reuse existing
        // placement machinery rather than invent a grouping abstraction).
        visualDepth: safeNumber(def.visualDepth, 0),
        depthJitter: Math.max(0, safeNumber(def.depthJitter, 0)),
        // A REAL Infinite Colour definition (BASE/INFLUENCE/EXPRESSION) —
        // see src/color/InfiniteColor.js. Never a flat hex.
        color: def.color && typeof def.color === 'object' ? def.color : { base: 'white' },
        opacityStops: normalizeStops(def.opacityStops, [{ t: 0, value: 1 }, { t: 1, value: 0 }]),
        scaleStops: normalizeStops(def.scaleStops, [{ t: 0, value: 1 }, { t: 1, value: 1 }]),
        // Rendering-only flag (spec: "emissive... must NOT automatically
        // become individual Point Lights" — this never creates a Light;
        // see ParticleSystem.js/CanvasRenderer.js). Aggregate lighting for
        // an emissive effect like a campfire comes from placing one real
        // Light entity nearby (see src/content/entities.js createLight),
        // never from this flag.
        emissive: !!def.emissive,
        blend: def.blend === 'additive' ? 'additive' : 'normal',
        renderShape: ['circle', 'rect', 'line'].includes(def.renderShape) ? def.renderShape : 'circle',
        // A Cyclops Art asset REFERENCE (an id string) — never duplicated
        // pixel data. Optional; falls back to the primitive shape above.
        assetId: typeof def.assetId === 'string' && def.assetId ? def.assetId : null,
    };
}
