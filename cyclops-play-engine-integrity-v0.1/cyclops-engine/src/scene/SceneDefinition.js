// SceneDefinition — plain, normalized, JSON-safe authored data (spec's own
// non-mandatory shape: `{id, map, environment, bindings, entry}`).
//
// Same discipline as every other Cyclops DEFINITION (SurfaceDefinition,
// EmitterDefinition, MotionClip): a SceneDefinition is content, never
// engine code, and this file's only job is turning loosely-shaped authored
// data into an always-safe, always-complete object every reader (SceneSystem)
// can trust without re-checking. Nothing here ever touches a live World,
// Entity, or any other system — it is pure data shaping.
//
// WHAT A SCENE DEFINITION IS NOT (Hard Invariant 14 — "Scene definitions
// are authored data. Runtime scene state is transient"): it never embeds a
// live World, never duplicates a Map's tile/entity data, and never stores
// anything SceneSystem computed at runtime (active bindings, cooldown
// timestamps, an event trace). `map` is a plain, optional STRING label —
// documentation of which Map this Scene is meant to run alongside — never
// a copy of that Map's data. The World a Scene enters is always handed to
// it already-built by the real composition root (src/main.js's runtime
// demo, or src/map/PlayMode.js), the exact same way DepthSystem/LightSystem/
// ParticleSystem/ReflectionSystem never build their own World either.
//
// BINDINGS ARE DATA, NOT SCRIPTING (spec's central, repeated mandate): a
// binding is `{ event, cooldownMs?, responses: [...] }`. `event` is a
// plain, stable string (e.g. `'environment.lightning'`) — a CAUSE. Each
// entry in `responses` names one EXPRESSION: `{ system, ...opaque
// system-specific fields }`. This file never validates a response's
// system-specific fields (`effect`/`targetId`/`targetTag`/`position`/
// `positionEntity`/`params`/...) beyond shape — SceneSystem's dispatch
// table (see SceneSystem.js `_dispatchResponse`) is the only place that
// ever interprets what a given `system` needs, and it always fails safely
// (skips + logs) rather than crashing on a malformed one. This keeps
// SceneDefinition genuinely generic: adding a new response system later
// never means touching this file.
//
// ENVIRONMENT (v0.1's deliberately small concept — never Atmosphere, never
// Weather): a Scene may name an already-placed, already-authored Light
// entity and/or continuous Emitter entities that should be switched ON the
// moment the Scene becomes ACTIVE — reusing the exact same generic
// `entity.state` ('ON'/'OFF') toggle Door/Light/Emitter/Surface already
// have (see src/content/entities.js), never a new environment-simulation
// mechanism. Scene never invents a Light or Emitter here — it only turns
// existing, already-placed ones on.
//
// Cyclops Audio (this milestone) extends environment with the SAME small
// spirit, never a bigger one: `ambientAudio` names authored `loop: true`
// AudioDefinitions (see src/audio/AudioDefinition.js) that should START the
// moment the Scene becomes ACTIVE and STOP the moment it EXITs — spec
// section 78's "Scene may activate ambient Audio. AudioSystem owns
// playback. Scene exit stops/fades Scene-owned ambience. Scene does not
// update the loop every frame" made concrete: SceneSystem calls
// `audioSystem.startLoop()` exactly once, at `_applyEnvironment` (enter
// time only — see SceneSystem.js), never from its own per-frame update().
//
// `entry` is reserved, unused in v0.1 (kept only so a future Scene can name
// an entry point other than the Map's own playerSpawn without a breaking
// schema change) — positioning the player is the Map's job
// (MapSerializer.buildWorldFromMapData), never Scene's.

/** @param {object} def */
export function isValidSceneDefinition(def) {
    return !!def && typeof def.id === 'string' && def.id.length > 0;
}

function normalizeResponse(response) {
    if (!response || typeof response.system !== 'string' || !response.system) return null;
    // Intentionally shallow-cloned, not deeply validated — see file header:
    // system-specific fields are interpreted (and fail safely) only at
    // dispatch time, in SceneSystem._dispatchResponse.
    return { ...response };
}

function normalizeBinding(binding) {
    if (!binding || typeof binding.event !== 'string' || !binding.event) return null;
    const responses = Array.isArray(binding.responses) ? binding.responses.map(normalizeResponse).filter(Boolean) : [];
    return {
        event: binding.event,
        cooldownMs: Number.isFinite(binding.cooldownMs) ? Math.max(0, binding.cooldownMs) : 0,
        responses,
    };
}

/**
 * Turn loosely-shaped authored data into an always-safe SceneDefinition.
 * Never throws — a malformed field is simply dropped/defaulted (spec:
 * "malformed-data safety," the same discipline SurfaceDefinition/
 * EmitterDefinition's own normalize functions already apply).
 * @param {object} def
 */
export function normalizeSceneDefinition(def) {
    const environment = def?.environment ?? {};
    return {
        id: def.id,
        label: typeof def.label === 'string' && def.label ? def.label : def.id,
        map: typeof def.map === 'string' ? def.map : null,
        environment: {
            id: typeof environment.id === 'string' ? environment.id : null,
            ambientLightEntityId: typeof environment.ambientLightEntityId === 'string' ? environment.ambientLightEntityId : null,
            continuousEmitterEntityIds: Array.isArray(environment.continuousEmitterEntityIds)
                ? environment.continuousEmitterEntityIds.filter((id) => typeof id === 'string')
                : [],
            // Cyclops Audio: a small list of { definitionId, positionEntityId? }
            // — malformed entries (missing definitionId) are dropped, never thrown.
            ambientAudio: Array.isArray(environment.ambientAudio)
                ? environment.ambientAudio
                    .filter((a) => a && typeof a.definitionId === 'string' && a.definitionId)
                    .map((a) => ({ definitionId: a.definitionId, positionEntityId: typeof a.positionEntityId === 'string' ? a.positionEntityId : null }))
                : [],
        },
        bindings: Array.isArray(def.bindings) ? def.bindings.map(normalizeBinding).filter(Boolean) : [],
        entry: { ...(def.entry ?? {}) }, // reserved, unused in v0.1 — see file header
    };
}
