// ReflectionSystem — Cyclops Surface / Reflection v0.1 ("2D TRUTH.
// DIMENSIONAL EXPRESSION." — reflection RE-EXPRESSES presentation, it does
// not duplicate World truth).
//
// REFLECTION PRINCIPLE: REFLECTION RE-EXPRESSES PRESENTATION. IT DOES NOT
// DUPLICATE WORLD TRUTH. A reflection is not an Entity, is not World truth,
// and — the load-bearing invariant this whole file is built to satisfy
// structurally rather than by convention — DOES NOT BECOME A NEW REFLECTION
// SOURCE. This file never tracks "the drawn reflected image" anywhere; the
// only things it ever reads as a reflection SOURCE are (a) ordinary World
// entities via `presentationSystem.getState()` (their real, already-
// resolved, already-lit presentation — Art + Motion + Infinite Colour +
// Depth + Light, exactly what's on screen) and (b) ParticleSystem's own
// already-resolved WORLD-space particle list. Neither of those is, or could
// become, "a reflection" — so recursive mirror feedback (spec's mandatory
// Test P) is impossible by construction, not by a recursion-depth guard.
//
// WHERE REFLECTION SITS: beside PresentationSystem/DepthSystem/LightSystem/
// ParticleSystem, on the RENDER clock (update(nowMs) from the render
// callback — see main.js/PlayMode.js), never the fixed sim step. This file
// never mutates World or Entity — it only ever reads entity position/state/
// PresentationState (for placed SurfaceInstances AND for candidate
// reflection sources), reads LightSystem's existing aggregate `sampleAt`
// query (Cyclops Particles' own seam — reused here unchanged, ONCE per
// Surface per tick, never once per reflected source), and reads
// ParticleSystem's existing `getRenderParticles` output. The only thing it
// writes is its own internal runtime state (surface runtimes, ripples).
//
// REUSE, NOT REPLACEMENT (spec's central, repeated mandate):
//   - DEPTH: a Surface's `reflectDepthMin/Max` selects a range of the REAL
//     `visualDepth` DepthSystem/PresentationState already define — never a
//     new "SurfaceDepth". Occlusion is "for free": a Surface is merged into
//     CanvasRenderer's existing Y-sorted painter's-algorithm draw order
//     exactly like an Entity or a world particle (see CanvasRenderer.js) —
//     no second occlusion test anywhere in this file.
//   - LIGHT: `LightSystem.sampleAt(point, nowMs)` is queried EXACTLY ONCE
//     PER SURFACE PER TICK (the same discipline ParticleSystem's emitter
//     lighting already established) to drive a Surface's own light/
//     environment RESPONSE (Level 1/2 — a highlight, an ambient tint).
//     Image reflection (Level 3) never re-applies Light a second time: the
//     reflected picture is drawn from each source's ALREADY-LIT resolved
//     PresentationState, so a lit Player's reflection is coherently lit
//     without this file touching LightSystem for every reflected source
//     (spec section 24's "avoid applying Light twice" — this is the
//     documented resolution: reflection consumes POST-light presentation
//     for the image itself, and light only reaches the Surface's OWN
//     highlight/tint layer, never the reflected image a second time).
//   - COLOUR: a Surface's authored `reflectionTint` and the light/
//     environment sample above are composed through the REAL
//     `composeInfluences`/`resolveInfiniteColor`/`scaleColorInfluence`
//     machinery (src/color/InfiniteColor.js, src/presentation/
//     PresentationState.js) — never a second colour model, never a raw RGB
//     multiply.
//   - PARTICLES: only WORLD-space particles (`getRenderParticles(nowMs).world`)
//     are ever eligible; SCREEN-space particles are never read by this file
//     at all (spec's hard invariant — screen particles/UI are never World
//     reflection sources by default). No duplicated particle simulation:
//     this file only ever reads ParticleSystem's own already-simulated,
//     already-culled output.
//
// RECURSION / FEEDBACK (spec's mandatory Test P + Hard Invariant #3): see
// above — structurally impossible, not merely guarded. Two Surfaces facing
// each other each independently reflect the same real World entities; a
// Surface's OWN placeholder picture may itself be reflected BY another
// Surface (it's just an ordinary Entity to this file), but a Surface's
// REFLECTION is never itself treated as a source by anything in this file.
//
// PERFORMANCE / BUDGET (spec sections 36-42): per Surface, eligible sources
// are cheaply culled by presentation Depth range, 2D proximity, and
// presentation-group membership BEFORE any drawing-relevant work happens,
// then capped at a small, deterministic (`maxReflectedSources`) count —
// nearest-first, entity-id tie-broken, NEVER random/iteration-order
// flicker. Reflected particles are culled/capped the same way, in screen
// space (reusing each particle's own already-projected screenX/screenY —
// no new World-space particle field, no change to ParticleSystem.js).
//
// CANVAS 2D REALITY (spec section 40/41): this file produces plain DATA —
// CanvasRenderer.js is the only place that ever issues a Canvas2D call
// (save/restore/clip/transform/globalAlpha/globalCompositeOperation), the
// same "WHAT vs HOW" split ParticleSystem/getRenderParticles already
// established. No offscreen canvas is introduced (measured unnecessary at
// v0.1's scale — a handful of Surfaces, a handful of sources each).
//
// RIPPLES (spec sections 50/51): a lightweight, bounded, self-cleaning
// disturbance list per Surface — origin/radius/strength/duration, evolved
// on THIS render clock, contributing a temporary distortion/opacity boost
// while active and removed automatically once finished. Triggering one
// emits AT MOST one semantic observation for the whole disturbance (never
// one per evolving frame) — see `triggerDisturbance`.
//
// NOT BUILT (explicitly out of scope, per spec): ray tracing, PBR, 3D
// materials/normal maps, general refraction, fluid simulation, per-pixel
// image processing (no getImageData/putImageData), a mirror-gameplay/
// stealth/AI-perception system, Atmosphere, Audio, Zilo.

import { getSurfaceDefinition } from '../surface/SurfaceRegistry.js';
import { normalizeSurfaceDefinition } from '../surface/SurfaceDefinition.js';
import { composeInfluences, resolveInfiniteColor } from '../color/InfiniteColor.js';
import { scaleColorInfluence } from './PresentationState.js';

const MAX_RIPPLES_PER_SURFACE = 8; // bounded — same "never grows without limit" discipline as MAX_TIMED_PER_KEY (PresentationSystem.js)

function distance2D(ax, ay, bx, by) {
    const dx = ax - bx;
    const dy = ay - by;
    return Math.sqrt(dx * dx + dy * dy);
}

export class ReflectionSystem {
    /**
     * @param {{world:object, presentationSystem:object, lightSystem?:object, particleSystem?:object, camera:object}} deps
     *   `lightSystem`/`particleSystem` are OPTIONAL, same discipline as
     *   ParticleSystem's own optional `lightSystem` — omitting either simply
     *   means Surfaces never receive that kind of response (never a crash).
     */
    constructor({ world, presentationSystem, lightSystem = null, particleSystem = null, camera }) {
        this.world = world;
        this.presentationSystem = presentationSystem;
        this.lightSystem = lightSystem;
        this.particleSystem = particleSystem;
        this.camera = camera;

        /** @type {Map<string, object>} entityId -> runtime, for placed SurfaceInstance entities */
        this._surfaces = new Map();
        this._nextRippleId = 1;

        this._lastFrame = []; // this tick's resolved reflection descriptors, for getRenderReflections()
        this._updateTimeMs = 0;
        this._activeReflectionSources = 0;
        this._reflectedParticleCount = 0;
    }

    // ---- definition resolution (definition vs instance — spec section 8) --

    /** An instance's effective SurfaceDefinition: the shared registered definition, with only THIS instance's own authored overrides applied — the shared definition object itself is never mutated. */
    _resolveDefinition(surfaceComponent) {
        const base = getSurfaceDefinition(surfaceComponent.definitionId);
        if (!base) return null;
        const overrides = {};
        if (surfaceComponent.width != null || surfaceComponent.height != null) {
            overrides.bounds = {
                width: surfaceComponent.width ?? base.bounds.width,
                height: surfaceComponent.height ?? base.bounds.height,
            };
        }
        if (surfaceComponent.reflectivity != null) overrides.reflectivity = surfaceComponent.reflectivity;
        if (surfaceComponent.roughness != null) overrides.roughness = surfaceComponent.roughness;
        if (surfaceComponent.reflectionOpacity != null) overrides.reflectionOpacity = surfaceComponent.reflectionOpacity;
        if (surfaceComponent.imageReflection != null) overrides.imageReflection = surfaceComponent.imageReflection;
        if (surfaceComponent.distortionAmplitude != null) overrides.distortion = { ...base.distortion, amplitude: surfaceComponent.distortionAmplitude };
        return Object.keys(overrides).length === 0 ? base : normalizeSurfaceDefinition({ ...base, ...overrides, id: base.id });
    }

    // ---- runtime construction ----------------------------------------------

    _createRuntime(entityId) {
        return {
            entityId,
            ripples: [],
        };
    }

    _syncSurfaces() {
        const seen = new Set();
        for (const entity of this.world.allEntities()) {
            const comp = entity.components.surface;
            if (!comp) continue;
            seen.add(entity.id);
            if (!this._surfaces.has(entity.id)) this._surfaces.set(entity.id, this._createRuntime(entity.id));
        }
        for (const id of [...this._surfaces.keys()]) {
            if (!seen.has(id)) this._surfaces.delete(id);
        }
    }

    // ---- ripples / disturbance (spec sections 49-51) -----------------------

    /**
     * Start a bounded, self-cleaning disturbance on one Surface — the
     * generic "meaningful event -> Surface response" seam (spec: ownership
     * of WHAT triggers a ripple belongs to Presentation/content, never to
     * this file inventing gameplay meaning). Emits exactly ONE observation
     * for the whole disturbance IF `observationSystem` is passed — mirrors
     * LightSystem.fireLightning's own opt-in pattern exactly, so a caller
     * orchestrated through PresentationSystem's `_triggerTimed` (which emits
     * its own single combined semantic twin — see that file's `particles`/
     * `lightFlash` handling) can omit it and avoid double-emission, while a
     * direct call (a debug keybinding, a test) can pass it for its own
     * single event.
     * @param {string} surfaceEntityId
     * @param {{radius?:number, strength?:number, durationMs?:number, cause?:string, observationSystem?:object}} options
     */
    triggerDisturbance(surfaceEntityId, { radius = 30, strength = 1, durationMs = 900, cause = null, observationSystem = null } = {}) {
        const runtime = this._surfaces.get(surfaceEntityId);
        if (!runtime) return false;
        const safeRadius = Number.isFinite(radius) ? Math.max(0, radius) : 30;
        const safeStrength = Number.isFinite(strength) ? Math.max(0, Math.min(1, strength)) : 1;
        const safeDuration = Number.isFinite(durationMs) && durationMs > 0 ? durationMs : 900;

        runtime.ripples.push({ id: this._nextRippleId++, radius: safeRadius, strength: safeStrength, durationMs: safeDuration, startedAt: performance.now() });
        if (runtime.ripples.length > MAX_RIPPLES_PER_SURFACE) runtime.ripples.shift(); // bounded — deterministic overflow (oldest dropped), never unbounded growth

        if (observationSystem) {
            observationSystem.emit({
                category: 'presentation',
                type: 'presentation.response',
                entityId: surfaceEntityId,
                response: 'surface-disturbance',
                cause,
                intensity: safeStrength,
                durationMs: safeDuration,
                surface: surfaceEntityId,
            });
        }
        return true;
    }

    /** Drop every runtime, ripple and cached frame — used on a World swap (Cyclops Map's Stop/Play), mirroring ParticleSystem.reset()/PresentationSystem.reset(). */
    reset() {
        this._surfaces.clear();
        this._lastFrame = [];
    }

    // ---- per-frame update (RENDER clock, not sim step) ---------------------

    update(nowMs) {
        const t0 = performance.now();
        this._syncSurfaces();

        const frame = [];
        let activeSources = 0;
        let reflectedParticles = 0;

        for (const runtime of this._surfaces.values()) {
            const entity = this.world.getEntity(runtime.entityId);
            if (!entity) continue;
            const def = this._resolveDefinition(entity.components.surface);
            if (!def) continue; // unknown/unregistered definition id — a content problem to fix, not a crash

            const state = this.presentationSystem.getState(entity, nowMs);
            const enabled = entity.state !== 'OFF' && state.visible;

            // Ripples always age/expire even while the Surface itself is
            // disabled — a toggled-off Surface still cleans up after itself
            // (no abandoned transient state — spec Part R's discipline,
            // applied here too).
            runtime.ripples = runtime.ripples.filter((r) => nowMs - r.startedAt < r.durationMs);

            if (!enabled) continue;

            const anchor = { x: entity.position.x + state.offsetX, y: entity.position.y + state.offsetY };
            const descriptor = this._buildDescriptor(runtime, entity, def, state, anchor, nowMs);
            frame.push(descriptor);
            activeSources += descriptor.sources.length;
            reflectedParticles += descriptor.particles.length;
        }

        this._lastFrame = frame;
        this._activeReflectionSources = activeSources;
        this._reflectedParticleCount = reflectedParticles;
        this._updateTimeMs = performance.now() - t0;
    }

    _buildDescriptor(runtime, surfaceEntity, def, state, anchor, nowMs) {
        // ---- ripple contribution (spec section 50): a bounded set of
        // decaying boosts to this frame's distortion/opacity — never a
        // fluid simulation, never a per-frame semantic event.
        let rippleBoost = 0;
        for (const r of runtime.ripples) {
            const progress = Math.max(0, Math.min(1, (nowMs - r.startedAt) / r.durationMs));
            rippleBoost += r.strength * (1 - progress);
        }
        rippleBoost = Math.min(1.5, rippleBoost);

        // ---- Level 1/2: Light + environment response (ONE sampleAt query
        // per Surface per tick — never per reflected source; spec's
        // established Particles seam, reused unchanged). `environmentResponse`
        // scales how much of that sample tints this Surface's OWN expression
        // (Level 2 — a water/mirror's ambient colour response);
        // `lightResponse` (used below, for the non-image highlight path)
        // is a separate knob so a crisp Level-1-only Surface (Polished
        // Metal) can react strongly to Light without also implying a full
        // environment-colour Surface tint.
        const lightFragment = this.lightSystem ? this.lightSystem.sampleAt({ x: anchor.x, y: anchor.y, depth: state.depth }, nowMs) : null;
        const scaledEnvironment = lightFragment && def.environmentResponse > 0 ? scaleColorInfluence(lightFragment, def.environmentResponse) : null;
        const composedTint = composeInfluences(def.reflectionTint, scaledEnvironment);
        const hasTint = composedTint.warmth || composedTint.coolness || composedTint.lightness || composedTint.saturation || composedTint.hueShift;
        const tintResolved = hasTint
            ? resolveInfiniteColor({ base: 'white', influence: composedTint, expression: { opacity: 0.35 * def.reflectivity } })
            : null;

        const roughnessSoften = 1 - def.roughness * 0.5;
        const effectiveOpacity = Math.max(0, Math.min(1, def.reflectionOpacity * def.reflectivity * roughnessSoften));
        const effectiveAmplitude = (def.distortion.amplitude * (1 + def.roughness * 1.5)) + rippleBoost * 3;
        const t = nowMs / 1000;
        const distortionOffsetX = effectiveAmplitude > 0 ? effectiveAmplitude * Math.sin(t * (def.distortion.speed || 1.2) + surfaceEntity.position.x * 0.01) : 0;

        let sources = [];
        let particles = [];
        let highlight = null;

        if (def.imageReflection && def.reflectivity > 0.01) {
            sources = this._collectSources(surfaceEntity, def, anchor, state, nowMs);
            if (def.reflectGroups.includes('particles-world') && this.particleSystem) {
                particles = this._collectParticles(def, anchor, nowMs);
            }
        } else if (def.reflectivity > 0.01) {
            // Level 1 "local highlight" path (spec section 46): no
            // duplicated image, just a cheap rim/highlight amount driven by
            // Light response — proves a reflective Surface doesn't always
            // mean a duplicated image (spec Test E, Polished Metal).
            const lightStrength = lightFragment ? Math.min(1, Math.abs(lightFragment.warmth || 0) + Math.abs(lightFragment.coolness || 0) + Math.abs(lightFragment.lightness || 0) + (lightFragment.hueShift?.amount ?? 0)) : 0;
            const amount = Math.min(1, def.reflectivity * def.lightResponse * Math.max(0.08, lightStrength));
            if (amount > 0.02) {
                const highlightInfluence = composeInfluences(lightFragment ? scaleColorInfluence(lightFragment, def.lightResponse) : null, def.reflectionTint);
                const resolved = resolveInfiniteColor({ base: 'white', influence: highlightInfluence });
                highlight = { hex: resolved.hex, alpha: Math.min(0.9, amount), amount };
            }
        }

        return {
            surfaceEntityId: surfaceEntity.id,
            entity: surfaceEntity,
            state,
            anchor,
            sortY: surfaceEntity.position.y,
            depth: state.depth,
            bounds: def.bounds,
            imageReflection: def.imageReflection,
            baseFillColor: surfaceEntity.components.renderable?.color ?? '#3b6b78',
            baseFillAlpha: 0.35,
            reflectionOpacity: effectiveOpacity,
            distortionOffsetX,
            tintOverlay: tintResolved ? { hex: tintResolved.hex, alpha: tintResolved.alpha } : null,
            highlight,
            sources,
            particles,
            zoom: 1,
        };
    }

    /** Eligible reflection sources for one Surface: real World entities, cheaply culled by Depth range / 2D proximity / group membership, capped at a small deterministic count (nearest-first, id tie-broken — never iteration-order flicker). */
    _collectSources(surfaceEntity, def, anchor, surfaceState, nowMs) {
        if (!def.reflectGroups.includes('world') || def.maxReflectedSources <= 0) return [];
        const candidates = [];
        for (const entity of this.world.allEntities()) {
            if (entity.id === surfaceEntity.id) continue;
            const renderable = entity.components.renderable;
            if (!renderable) continue;
            const dist = distance2D(entity.position.x, entity.position.y, anchor.x, anchor.y);
            if (dist > def.reflectRange) continue;
            const state = this.presentationSystem.getState(entity, nowMs);
            if (!state.visible) continue;
            if (state.depth < def.reflectDepthMin || state.depth > def.reflectDepthMax) continue;
            candidates.push({ entity, state, dist });
        }
        candidates.sort((a, b) => (a.dist - b.dist) || (a.entity.id < b.entity.id ? -1 : 1));
        return candidates.slice(0, def.maxReflectedSources);
    }

    /** Eligible reflected WORLD particles (never screen-space — see file header) for one Surface, culled/capped in screen space using the particle's own already-projected position (no ParticleSystem changes needed). */
    _collectParticles(def, anchor, nowMs) {
        if (def.maxReflectedParticles <= 0) return [];
        const anchorScreen = this.camera.worldToScreen(anchor.x, anchor.y);
        const { world } = this.particleSystem.getRenderParticles(nowMs);
        const candidates = [];
        for (const p of world) {
            const dist = distance2D(p.screenX, p.screenY, anchorScreen.x, anchorScreen.y);
            if (dist > def.reflectRange) continue;
            candidates.push({ particle: p, dist });
        }
        candidates.sort((a, b) => a.dist - b.dist);
        return candidates.slice(0, def.maxReflectedParticles).map((c) => c.particle);
    }

    // ---- read side, for CanvasRenderer --------------------------------------

    /** This frame's already-resolved reflection descriptors — plain data, no Canvas calls (see CanvasRenderer._drawSurfaceItem for how these become pixels). */
    getRenderReflections() {
        return this._lastFrame;
    }

    /** Cost/size instrumentation (spec section 85/124) — cheap, already-maintained counters, no extra pass. */
    getBudget() {
        return {
            visibleSurfaces: this._lastFrame.length,
            activeReflectionSources: this._activeReflectionSources,
            reflectedParticles: this._reflectedParticleCount,
            updateTimeMs: this._updateTimeMs,
        };
    }
}
