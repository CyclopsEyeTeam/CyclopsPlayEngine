// ParticleSystem — Cyclops Particles v0.1 ("LAYERED, DEPTH-AWARE,
// LIGHT-AWARE TRANSIENT EXPRESSION").
//
// PARTICLE PRINCIPLE: PARTICLES ARE TRANSIENT EXPRESSION, NOT ENTITIES.
// A particle here is a plain record inside a pre-allocated pool slot — no
// id, no tags, no components, no Interaction/Intent/Inventory/Capabilities,
// no per-particle EventBus subscription, timer, closure, or DOM element,
// and (per Rule Two, applied at the MEANINGFUL EVENT level only) no
// per-particle Observation. The only Entity in this picture is the
// OPTIONAL placed EmitterInstance (see src/content/entities.js's
// createEmitter) — an ordinary entity with an `emitter` component, exactly
// the same shape of thing a placed Light already is.
//
// WHERE PARTICLES SIT: beside PresentationSystem/DepthSystem/LightSystem,
// on the RENDER clock (update(nowMs) called from the render callback in
// main.js/PlayMode.js — see GameLoop.js), never the fixed sim step. This
// file never mutates World or Entity — it only ever reads entity
// position/state/PresentationState (for placed EmitterInstances) and
// reads LightSystem's aggregate query (see below); the only thing it
// writes is its own internal particle pools.
//
// REUSE, NOT REPLACEMENT (spec's central mandate — "do not build a second
// Colour/Light/Depth/Motion system"):
//   - DEPTH: a particle's `depth` is the REAL `visualDepth` number Cyclops
//     Depth already defines (see DepthSystem.js) — never a new
//     "ParticleDepth". Layering across depth bands is achieved by placing
//     several emitters at different depths (Depth Storm test), not by a
//     new grouping abstraction. Screen-position parallax for world
//     particles goes through DepthSystem's own `depthParallaxScreenPosition`
//     (a new, but SINGULAR, parallax calculation — see that file's header
//     for why it's the first and only one). Occlusion is "for free": world
//     particles are merged into CanvasRenderer's existing Y-sorted
//     painter's-algorithm draw order alongside entities (see
//     CanvasRenderer.renderFrame) — no separate geometry test.
//   - COLOUR: every particle's colour is a REAL Infinite Colour
//     {base,influence,expression} definition (src/color/InfiniteColor.js),
//     resolved fresh each frame against whatever emitter-level Motion
//     colorInfluence and Light fragment currently apply — never a flat hex
//     baked in at spawn, and never a second colour-composition model.
//   - LIGHT: `LightSystem.sampleAt(point, nowMs)` is queried EXACTLY ONCE
//     PER EMITTER PER TICK (never once per particle, and this file never
//     creates a Light) — every particle from that emitter shares the same
//     sampled fragment this frame, satisfying the spec's explicit
//     "aggregate/emitter-level lighting, never a Light per particle"
//     mandate at effectively zero extra cost.
//   - MOTION: an EmitterInstance is an ordinary entity, so a MotionClip
//     already playing in its AMBIENT slot (via the existing, generic
//     ambientMotion.js bridge — `renderable.ambientMotion: '<clipId>'`,
//     the exact mechanism willow/torch-flicker already use) resolves into
//     the SAME PresentationState `getState()` every other entity already
//     produces. Rather than inventing a second, particle-only bypass of
//     PresentationState.computeState(), this file simply reads that
//     already-computed state and reuses its EXISTING generic channels for
//     emitter-level meaning: `brightness` (the same channel Light already
//     reuses for a torch's flicker/intensity) scales spawn rate,
//     `scale` (the existing "how big" channel) scales spread, `offsetX/Y`
//     nudge the spawn position, and `colorInfluence` composes into every
//     particle's colour — zero new PresentationState plumbing, zero
//     duplicated Motion state.
//
// PERFORMANCE / CHEAPNESS (spec: "particles must be vastly cheaper than
// Entities"): each emitter runtime owns one pre-allocated, fixed-length
// array of particle records (its own `maxParticles`) with O(1) free-slot
// reuse via a small stack of free indices — no per-spawn allocation, no
// generic ECS/typed-array framework. A GLOBAL safety ceiling
// (DEFAULT_GLOBAL_MAX_PARTICLES) additionally bounds the sum across every
// emitter, so a content mistake (too many emitters, too high a rate) can
// never grow this system without bound — new spawns are simply skipped
// once at capacity (the documented, deterministic overflow policy: never
// evict the oldest, never crash, never corrupt state).
//
// LIFECYCLE (spec's explicit state machine): a pool slot is either
// INACTIVE/FREE (on the free stack, `active:false`) or ACTIVE/SPAWNED
// (`active:true`, aging). There is no separate EXPIRED state held across a
// frame — a particle that reaches its lifetime is deactivated and its slot
// RETURNED to the free stack in the same update() pass it expires in.
//
// NOT BUILT (explicitly out of scope, per spec): fluid simulation, a
// physics/collision engine, GPU compute, 3D volumes, a trail renderer,
// recursive sub-emitters, a node-based VFX editor, weather gameplay, an
// Atmosphere or Reflection system, Zilo, AI perception. `gravity` below is
// a cheap constant per-second acceleration only — never auto-connected to
// World physics, and there is no line-of-sight/collision test anywhere in
// this file.

import { getEmitterDefinitionForWorld } from '../particles/EmitterRegistry.js?v=particle-authoring-3';
import { normalizeEmitterDefinition, lerpStops } from '../particles/EmitterDefinition.js?v=particle-authoring-3';
import { resolveInfiniteColor } from '../color/InfiniteColor.js';
import { depthParallaxScreenPosition } from './DepthSystem.js?v=reflection-v0-6';
import { createSeededRandom, deriveSeed, normalizeSeed } from '../particles/SeededRandom.js?v=particle-authoring-3';

const DEFAULT_GLOBAL_MAX_PARTICLES = 1000; // spec: "a simple global safety ceiling... in addition to per-emitter caps" — measured generous enough for all five mandatory test effects at once (see validation/particle-integration.html), not invented arbitrarily
const MAX_DT_MS = 250; // same defensive clamp GameLoop.js's own fixed-step accumulator uses, so a stalled tab doesn't cause one huge, unstable integration step
const CULL_MARGIN_PX = 64; // offscreen culling margin (spec: "offscreen world particles need inexpensive culling") — generous enough that a particle doesn't visibly pop in/out at the exact viewport edge

const DEG2RAD = Math.PI / 180;

function randomBetween(random, min, max) {
    return min + random() * (max - min);
}

function createPoolSlot() {
    return {
        active: false,
        x: 0, y: 0, vx: 0, vy: 0,
        ageMs: 0, lifetimeMs: 0,
        size: 1, scale: 1, opacity: 1,
        depth: 0,
        colorDef: null, blend: 'normal', renderShape: 'circle', assetId: null,
    };
}

export class ParticleSystem {
    /**
     * @param {{world:object, presentationSystem:object, lightSystem?:object, camera:object, globalMaxParticles?:number}} deps
     *   `lightSystem` is OPTIONAL — omitting it simply means particles never
     *   receive light (never a crash), exactly like CanvasRenderer already
     *   treats a missing `lightSystem` as "no screen flash."
     */
    constructor({ world, presentationSystem, lightSystem = null, camera, globalMaxParticles = DEFAULT_GLOBAL_MAX_PARTICLES, seed = null, placedEmittersEnabled = true }) {
        this.world = world;
        this.presentationSystem = presentationSystem;
        this.lightSystem = lightSystem;
        this.camera = camera;
        this.globalMaxParticles = globalMaxParticles;
        this.seed = normalizeSeed(seed);
        this.placedEmittersEnabled = placedEmittersEnabled;

        /** @type {Map<string, object>} entityId -> runtime, for placed EmitterInstance entities */
        this._placedRuntimes = new Map();
        /** @type {Map<string, object>} anonymous id -> runtime, for triggerBurst() one-shots */
        this._burstRuntimes = new Map();
        this._nextBurstId = 1;

        this._totalActive = 0;
        this._lastTickMs = null;
        this._spawnedThisFrame = 0;
        this._expiredThisFrame = 0;
        this._droppedThisFrame = 0;
        this._droppedTotal = 0;
        this._updateTimeMs = 0;
    }

    // ---- runtime construction ---------------------------------------------

    _createRuntime(definition, { temporary, sourceEntityId = null, seed = null, runtimeKey = null, manaicProvenance = null }) {
        const pool = new Array(definition.maxParticles);
        const freeStack = new Array(definition.maxParticles);
        for (let i = 0; i < definition.maxParticles; i++) {
            pool[i] = createPoolSlot();
            freeStack[i] = definition.maxParticles - 1 - i; // pop from the end — order doesn't matter, just O(1) reuse
        }
        const controlledSeed = normalizeSeed(seed) ?? deriveSeed(this.seed, runtimeKey ?? sourceEntityId ?? definition.id);
        return {
            definition,
            space: definition.space,
            temporary,
            sourceEntityId,
            enabled: true,
            pool,
            freeStack,
            activeCount: 0,
            spawnAccumulator: 0,
            samplePosition: { x: 0, y: 0 },
            depth: definition.visualDepth,
            motionSpawnMultiplier: 1,
            motionSpreadMultiplier: 1,
            motionColorInfluence: null,
            lightFragment: null,
            burstFired: false,
            seed: controlledSeed,
            random: createSeededRandom(controlledSeed),
            droppedSpawns: 0,
            manaicProvenance,
        };
    }

    // ---- public triggering API ---------------------------------------------

    /**
     * Fire an anonymous, temporary, one-shot burst emitter (spec's Tree
     * Impact / Light+Particle test effects) — NOT tied to any placed
     * EmitterInstance entity, auto-pruned once every particle it spawned
     * has expired. This is the "one meaningful event -> particle burst"
     * seam PresentationSystem._triggerTimed calls (see that file).
     * @param {string|object} definitionIdOrSpec a registered EmitterDefinition id, or an ad-hoc definition object (normalized on the spot)
     * @param {{position:{x:number,y:number}, depth?:number, cause?:string, sourceEntityId?:string|null}} options
     * @returns {string|null} the anonymous runtime id, or null if the definition couldn't be resolved
     */
    triggerBurst(definitionIdOrSpec, { position, depth, cause = null, sourceEntityId = null, seed = null, manaicProvenance = null } = {}) {
        if (!position) return null;
        const definition = typeof definitionIdOrSpec === 'string'
            ? getEmitterDefinitionForWorld(this.world, definitionIdOrSpec)
            : normalizeEmitterDefinition(definitionIdOrSpec);
        if (!definition) return null;

        const runtime = this._createRuntime(definition, { temporary: true, sourceEntityId, seed, runtimeKey: `burst:${definition.id}:${sourceEntityId ?? ''}`, manaicProvenance });
        runtime.samplePosition = { x: position.x, y: position.y };
        runtime.depth = Number.isFinite(depth) ? depth : definition.visualDepth;
        runtime.cause = cause;

        const id = `burst-${this._nextBurstId++}`;
        this._burstRuntimes.set(id, runtime);

        // A burst spawns its whole population immediately, once — never on
        // a per-frame accumulator like a continuous emitter (spec: "at
        // minimum CONTINUOUS and BURST").
        for (let i = 0; i < definition.emission.burstCount; i++) {
            if (!this._canSpawn(runtime)) {
                this._recordDropped(runtime, definition.emission.burstCount - i);
                break;
            }
            this._spawnOne(runtime);
        }
        runtime.burstFired = true;
        return id;
    }

    /**
     * Particle-owned expression of one Manaic impulse. The authored asset is
     * read then cloned into a temporary effective runtime definition; only
     * its supported speed range is modulated, so authored count/lifetime/
     * colour and the registry entry remain unchanged.
     */
    respondToManaicImpulse(impulse, responseProfile) {
        if (!impulse?.origin || !responseProfile?.definitionId) return null;
        const authored = getEmitterDefinitionForWorld(this.world, responseProfile.definitionId);
        if (!authored) return null;
        const localStrength = Math.max(0, Math.min(1, impulse.magnitude ?? 0));
        const multiplier = Math.max(0, 1 + localStrength * (responseProfile.speedScale ?? 0));
        const directionAngleDeg = Math.atan2(impulse.direction?.y ?? 0, impulse.direction?.x ?? 1) / DEG2RAD;
        const authoredHalfSpread = (authored.angleDeg[1] - authored.angleDeg[0]) / 2;
        const effective = normalizeEmitterDefinition({
            ...structuredClone(authored),
            speed: authored.speed.map((value) => value * multiplier),
            // Preserve the authored spread while pointing its centre along
            // the Impulse. A 360-degree asset remains omnidirectional;
            // directional assets gain the shared event direction without
            // Manaic or the response profile rewriting the source asset.
            angleDeg: [directionAngleDeg - authoredHalfSpread, directionAngleDeg + authoredHalfSpread],
        });
        const provenance = {
            responseProfile: structuredClone(responseProfile),
            impulse,
            sourceEvent: impulse.sourceEvent,
            authoredDefinitionId: authored.id,
            runtimeSpeedMultiplier: multiplier,
            runtimeDirectionDeg: directionAngleDeg,
        };
        const runtimeId = this.triggerBurst(effective, {
            position: impulse.origin,
            cause: `manaic:${impulse.kind}`,
            sourceEntityId: impulse.sourceEvent?.targetId ?? null,
            manaicProvenance: provenance,
        });
        return runtimeId ? { expressionId: `particle-burst:${runtimeId}`, runtimeId, speedMultiplier: multiplier } : null;
    }

    /** Drop every runtime and pooled particle — used on a World swap (Cyclops Map loading a new map), mirroring PresentationSystem.reset(). */
    reset() {
        this._placedRuntimes.clear();
        this._burstRuntimes.clear();
        this._totalActive = 0;
        this._lastTickMs = null;
        this._droppedThisFrame = 0;
        this._droppedTotal = 0;
    }

    // ---- per-frame update (RENDER clock, not sim step) ---------------------

    update(nowMs) {
        const t0 = performance.now();
        const dtMs = this._lastTickMs == null ? 16 : Math.min(MAX_DT_MS, Math.max(0, nowMs - this._lastTickMs));
        this._lastTickMs = nowMs;
        this._spawnedThisFrame = 0;
        this._expiredThisFrame = 0;
        this._droppedThisFrame = 0;

        this._syncPlacedEmitters(nowMs);

        for (const runtime of this._placedRuntimes.values()) this._tickRuntime(runtime, dtMs, nowMs);
        for (const runtime of this._burstRuntimes.values()) this._tickRuntime(runtime, dtMs, nowMs);

        // Temporary (burst) runtimes are pruned once they've fired their one
        // population AND every particle from it has expired — never left to
        // sit around inert (spec: "temporary emitter instances are
        // released").
        for (const [id, runtime] of this._burstRuntimes) {
            if (runtime.burstFired && runtime.activeCount === 0) this._burstRuntimes.delete(id);
        }

        this._updateTimeMs = performance.now() - t0;
    }

    _tickRuntime(runtime, dtMs, nowMs) {
        if (runtime.enabled && !runtime.temporary) this._spawnContinuous(runtime, dtMs);
        this._stepParticles(runtime, dtMs);

        // Light: ONE query per emitter per tick (never per particle, never
        // creates a Light) — screen-space emitters never receive world
        // Light (they're not part of the world at all).
        runtime.lightFragment = (this.lightSystem && runtime.space === 'world' && runtime.activeCount > 0)
            ? this.lightSystem.sampleAt({ x: runtime.samplePosition.x, y: runtime.samplePosition.y, depth: runtime.depth }, nowMs)
            : null;
    }

    _syncPlacedEmitters(nowMs) {
        const seen = new Set();
        if (!this.placedEmittersEnabled) {
            for (const runtime of this._placedRuntimes.values()) this._totalActive -= runtime.activeCount;
            this._placedRuntimes.clear();
            return;
        }
        for (const entity of this.world.allEntities()) {
            const comp = entity.components.emitter;
            if (!comp) continue;
            seen.add(entity.id);

            let runtime = this._placedRuntimes.get(entity.id);
            if (!runtime) {
                const definition = getEmitterDefinitionForWorld(this.world, comp.definitionId);
                if (!definition) continue; // unknown definition id — a content problem to fix, not a crash (same discipline as CanvasRenderer's missing-asset handling)
                runtime = this._createRuntime(definition, { temporary: false, sourceEntityId: entity.id, runtimeKey: `placed:${definition.id}:${entity.id}` });
                this._placedRuntimes.set(entity.id, runtime);
            }

            const state = this.presentationSystem.getState(entity, nowMs);
            // The same generic on/off convention Door/Light already use —
            // and Cyclops Map's existing Inspector State field is therefore
            // ALREADY a working emitter on/off control with zero new UI.
            runtime.enabled = entity.state !== 'OFF' && state.visible;
            runtime.samplePosition = { x: entity.position.x + state.offsetX, y: entity.position.y + state.offsetY };
            runtime.depth = state.depth;
            // See this file's header "MOTION" section: reusing
            // PresentationState's existing generic channels rather than a
            // particle-specific bypass.
            runtime.motionSpawnMultiplier = Number.isFinite(state.brightness) ? Math.max(0, state.brightness) : 1;
            runtime.motionSpreadMultiplier = Number.isFinite(state.scale) ? Math.max(0, state.scale) : 1;
            runtime.motionColorInfluence = state.colorInfluence ?? null;
        }

        for (const [id, runtime] of this._placedRuntimes) {
            if (!seen.has(id)) {
                this._totalActive -= runtime.activeCount;
                this._placedRuntimes.delete(id);
            }
        }
    }

    // ---- spawning -----------------------------------------------------------

    _canSpawn(runtime) {
        return runtime.activeCount < runtime.definition.maxParticles && this._totalActive < this.globalMaxParticles;
    }

    _spawnContinuous(runtime, dtMs) {
        const def = runtime.definition;
        if (def.emission.mode !== 'continuous') return; // burst-mode definitions only ever spawn via triggerBurst's immediate population
        runtime.spawnAccumulator += (def.emission.rate * runtime.motionSpawnMultiplier * dtMs) / 1000;
        // Bounded loop: even if spawnAccumulator somehow built up huge (a
        // long stall), _canSpawn's per-emitter/global caps stop this from
        // ever becoming an unbounded burst of catch-up spawns.
        while (runtime.spawnAccumulator >= 1) {
            if (!this._canSpawn(runtime)) {
                this._recordDropped(runtime, Math.floor(runtime.spawnAccumulator));
                runtime.spawnAccumulator = 0;
                break;
            }
            this._spawnOne(runtime);
            runtime.spawnAccumulator -= 1;
        }
    }

    _recordDropped(runtime, count = 1) {
        const safeCount = Math.max(0, Math.trunc(count));
        runtime.droppedSpawns += safeCount;
        this._droppedThisFrame += safeCount;
        this._droppedTotal += safeCount;
    }

    _spawnOne(runtime) {
        const def = runtime.definition;
        const index = runtime.freeStack.pop();
        if (index == null) return; // pool genuinely full (shouldn't happen given _canSpawn's own check, but never trust a pop blindly)
        const p = runtime.pool[index];

        const spawnPos = this._spawnPosition(runtime);
        const spreadMultiplier = Math.max(0, runtime.motionSpreadMultiplier);
        const [angleMin, angleMax] = def.angleDeg;
        const center = (angleMin + angleMax) / 2;
        const half = ((angleMax - angleMin) / 2) * spreadMultiplier;
        const angle = (center + randomBetween(runtime.random, -half, half)) * DEG2RAD;
        const speed = randomBetween(runtime.random, def.speed[0], def.speed[1]);

        p.active = true;
        p.x = spawnPos.x;
        p.y = spawnPos.y;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed;
        p.ageMs = 0;
        p.lifetimeMs = randomBetween(runtime.random, def.lifetimeMs[0], def.lifetimeMs[1]);
        p.size = randomBetween(runtime.random, def.size[0], def.size[1]);
        p.scale = 1;
        p.opacity = 1;
        p.depth = runtime.depth + (def.depthJitter > 0 ? randomBetween(runtime.random, -def.depthJitter, def.depthJitter) : 0);
        p.colorDef = def.color;
        p.blend = def.blend;
        p.renderShape = def.renderShape;
        p.assetId = def.assetId;

        runtime.activeCount++;
        this._totalActive++;
        this._spawnedThisFrame++;
    }

    _spawnPosition(runtime) {
        const def = runtime.definition;
        const random = runtime.random;
        if (def.space === 'screen') {
            const vw = this.camera?.viewportWidth ?? 0;
            const vh = this.camera?.viewportHeight ?? 0;
            return {
                x: (def.screenArea.x + random() * def.screenArea.width) * vw,
                y: (def.screenArea.y + random() * def.screenArea.height) * vh,
            };
        }
        const base = runtime.samplePosition;
        if (def.shape === 'line') {
            const along = (random() - 0.5) * def.shapeSize.width;
            return { x: base.x + along, y: base.y };
        }
        if (def.shape === 'rect') {
            return {
                x: base.x + (random() - 0.5) * def.shapeSize.width,
                y: base.y + (random() - 0.5) * def.shapeSize.height,
            };
        }
        return { x: base.x, y: base.y }; // point
    }

    // ---- simulation (EVOLVE) -------------------------------------------------

    _stepParticles(runtime, dtMs) {
        const def = runtime.definition;
        const dtSec = dtMs / 1000;
        const pool = runtime.pool;
        for (let i = 0; i < pool.length; i++) {
            const p = pool[i];
            if (!p.active) continue;

            p.ageMs += dtMs;
            if (p.ageMs >= p.lifetimeMs) {
                // EXPIRED -> RETURNED/REUSED in the same pass, never left
                // sitting in an "expired" limbo state across frames.
                p.active = false;
                runtime.activeCount--;
                this._totalActive--;
                this._expiredThisFrame++;
                runtime.freeStack.push(i);
                continue;
            }

            p.vx += def.gravity.x * dtSec;
            p.vy += def.gravity.y * dtSec;
            p.x += p.vx * dtSec;
            p.y += p.vy * dtSec;

            const t = p.ageMs / p.lifetimeMs;
            p.opacity = lerpStops(def.opacityStops, t);
            p.scale = lerpStops(def.scaleStops, t);
        }
    }

    // ---- read side, for CanvasRenderer --------------------------------------

    /**
     * Every currently-active particle, ready to draw — world particles
     * carry a pre-projected screen position (via DepthSystem's
     * `depthParallaxScreenPosition`, so CanvasRenderer never re-derives
     * camera math) PLUS their raw world Y (`sortY`) so the renderer can
     * merge them into the SAME Y-sorted draw order entities use (cheap
     * occlusion — spec: "prefer a cheap layer/depth solution over an
     * expensive general sort"). Screen particles carry plain viewport
     * pixel coordinates, untouched by the camera (spec: "screen particles
     * must stay screen-relative under camera pan").
     * Offscreen world particles are culled here (spec: "offscreen world
     * particles need inexpensive culling") — a cheap bounds check, not a
     * skipped simulation step (they still age/move even off-screen).
     */
    getRenderParticles(nowMs, viewCamera = this.camera) {
        const world = [];
        const screen = [];
        const vw = viewCamera?.viewportWidth ?? 0;
        const vh = viewCamera?.viewportHeight ?? 0;

        const emit = (runtime) => {
            const pool = runtime.pool;
            for (let i = 0; i < pool.length; i++) {
                const p = pool[i];
                if (!p.active) continue;
                const resolved = resolveInfiniteColor(p.colorDef, runtime.motionColorInfluence, runtime.lightFragment);
                const opacity = Math.max(0, Math.min(1, p.opacity * resolved.alpha));
                if (opacity <= 0.003) continue;

                if (runtime.space === 'screen') {
                    if (p.x < -CULL_MARGIN_PX || p.x > vw + CULL_MARGIN_PX || p.y < -CULL_MARGIN_PX || p.y > vh + CULL_MARGIN_PX) continue;
                    screen.push({ x: p.x, y: p.y, size: p.size, scale: p.scale, opacity, colorHex: resolved.hex, blend: p.blend, renderShape: p.renderShape, assetId: p.assetId, emitterDefinitionId: runtime.definition.id, sourceEntityId: runtime.sourceEntityId, cause: runtime.cause ?? null });
                } else {
                    const projected = depthParallaxScreenPosition(viewCamera, p.x, p.y, p.depth);
                    if (projected.x < -CULL_MARGIN_PX || projected.x > vw + CULL_MARGIN_PX || projected.y < -CULL_MARGIN_PX || projected.y > vh + CULL_MARGIN_PX) continue;
                    world.push({ screenX: projected.x, screenY: projected.y, sortY: p.y, size: p.size, scale: p.scale, opacity, colorHex: resolved.hex, blend: p.blend, renderShape: p.renderShape, assetId: p.assetId, emitterDefinitionId: runtime.definition.id, sourceEntityId: runtime.sourceEntityId, cause: runtime.cause ?? null });
                }
            }
        };

        for (const runtime of this._placedRuntimes.values()) emit(runtime);
        for (const runtime of this._burstRuntimes.values()) emit(runtime);
        return { world, screen };
    }

    /**
     * Source-level provenance for active particle expressions. One record
     * per emitter runtime, never one identity-bearing Entity per particle.
     * Nothing is built or resolved until a receptor explicitly asks.
     */
    getEmitterProvenance() {
        const records = [];
        const append = (expressionId, runtime) => {
            const sourceEntity = runtime.sourceEntityId && this.world
                ? this.world.getEntity(runtime.sourceEntityId)
                : null;
            records.push({
                expressionId,
                definitionId: runtime.definition.id,
                definition: runtime.definition,
                sourceEntityId: runtime.sourceEntityId,
                sourceEntity,
                cause: runtime.cause ?? null,
                space: runtime.space,
                temporary: runtime.temporary,
                activeParticleCount: runtime.activeCount,
                capacity: runtime.definition.maxParticles,
                droppedSpawns: runtime.droppedSpawns,
                seed: runtime.seed,
                position: { x: runtime.samplePosition.x, y: runtime.samplePosition.y },
                manaicProvenance: runtime.manaicProvenance ?? null,
            });
        };
        for (const [entityId, runtime] of this._placedRuntimes) append(`emitter:${entityId}`, runtime);
        for (const [runtimeId, runtime] of this._burstRuntimes) append(`particle-burst:${runtimeId}`, runtime);
        return records;
    }

    /**
     * Bounded author/debug sample from one runtime. Particles remain plain
     * pool records with no gameplay identity; this exposes only enough
     * state to compare seeded preview/runtime behavior.
     */
    getParticleSample(expressionId, limit = 8) {
        const key = String(expressionId ?? '');
        const runtime = key.startsWith('emitter:')
            ? this._placedRuntimes.get(key.slice('emitter:'.length))
            : this._burstRuntimes.get(key.slice('particle-burst:'.length));
        if (!runtime) return [];
        const sample = [];
        for (const particle of runtime.pool) {
            if (!particle.active) continue;
            sample.push({
                x: particle.x,
                y: particle.y,
                vx: particle.vx,
                vy: particle.vy,
                ageMs: particle.ageMs,
                lifetimeMs: particle.lifetimeMs,
                size: particle.size,
                depth: particle.depth,
            });
            if (sample.length >= Math.max(0, Math.min(32, Math.trunc(limit)))) break;
        }
        return sample;
    }

    /** Cost/size instrumentation (spec: "particle cost must be OBSERVABLE") — cheap, already-maintained counters, no extra pass over particles. */
    getBudget() {
        return {
            activeParticles: this._totalActive,
            capacity: this.globalMaxParticles,
            activeEmitters: this._placedRuntimes.size + this._burstRuntimes.size,
            spawnedThisFrame: this._spawnedThisFrame,
            expiredThisFrame: this._expiredThisFrame,
            droppedThisFrame: this._droppedThisFrame,
            droppedSpawns: this._droppedTotal,
            updateTimeMs: this._updateTimeMs,
        };
    }
}
