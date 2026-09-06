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

import { getSurfaceDefinition } from '../surface/SurfaceRegistry.js?v=reflection-v0-6';
import { normalizeSurfaceDefinition } from '../surface/SurfaceDefinition.js?v=reflection-v0-6';
import { composeInfluences, resolveInfiniteColor } from '../color/InfiniteColor.js';
import { ScalarInfluenceTarget } from '../influence/ScalarInfluenceTarget.js?v=influence-v0-1';
import { scaleColorInfluence } from './PresentationState.js';

const MAX_RIPPLES_PER_SURFACE = 8; // bounded — same "never grows without limit" discipline as MAX_TIMED_PER_KEY (PresentationSystem.js)
const MAX_PLANAR_VIEWS = 1; // V0 proves one view; multiple authored candidates resolve deterministically.
const ROTATION_EPSILON = 0.0001;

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
        this._planarTargetStates = new Map();
        this._planarCandidateCount = 0;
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
        if (surfaceComponent.planarReflection != null) overrides.planarReflection = surfaceComponent.planarReflection;
        if (surfaceComponent.distortionAmplitude != null) overrides.distortion = { ...base.distortion, amplitude: surfaceComponent.distortionAmplitude };
        return Object.keys(overrides).length === 0 ? base : normalizeSurfaceDefinition({ ...base, ...overrides, id: base.id });
    }

    // ---- runtime construction ----------------------------------------------

    _createRuntime(entityId) {
        return {
            entityId,
            ripples: [],
            manaicResponses: new Map(),
            reflectivityInfluence: new ScalarInfluenceTarget({ id: `${entityId}:surface-reflectivity` }),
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

    /**
     * Surface-domain expression of one routed Impulse. V0 deliberately
     * supports one already-real material scalar: reflectivity. A new request
     * replaces the prior response for this entity/property; it never writes
     * into the shared SurfaceDefinition or placed Surface component.
     */
    respondToManaicImpulse(surfaceEntityId, impulse, responseProfile, localStrength, nowMs = performance.now()) {
        this._syncSurfaces();
        const entity = this.world.getEntity(surfaceEntityId);
        const runtime = this._surfaces.get(surfaceEntityId);
        if (!entity?.components.surface || !runtime || !responseProfile?.enabled) return false;
        const authoredDefinition = this._resolveDefinition(entity.components.surface);
        if (!authoredDefinition) return false;
        if (responseProfile.property !== 'reflectivity') return false;
        const strength = Math.max(0, Math.min(1, Number.isFinite(localStrength) ? localStrength : 0));
        const peakContribution = Number.isFinite(responseProfile.peakContribution)
            ? Math.max(0, responseProfile.peakContribution)
            : 0;
        const durationMs = Number.isFinite(responseProfile.durationMs)
            ? Math.max(16, responseProfile.durationMs)
            : 450;
        if (strength <= 0 || peakContribution <= 0) return false;
        // Preserve the existing instant retrigger contract while allowing
        // independent propagating Impulses to overlap through Influence.
        const responseKey = impulse.deliveryMode === 'propagating'
            ? `manaic-response:${impulse.id}`
            : 'manaic-response';
        runtime.manaicResponses.set(responseKey, {
            responseKey,
            property: 'reflectivity',
            startedAt: nowMs,
            durationMs,
            peakContribution,
            localStrength: strength,
            impulseId: impulse.id,
            responseProfileId: responseProfile.id ?? `${surfaceEntityId}:surface-response`,
            impulse,
        });
        this._surfaceResponseAt(runtime, authoredDefinition, nowMs);
        return true;
    }

    _surfaceResponseAt(runtime, authoredDefinition, nowMs) {
        const responses = [];
        for (const [responseKey, response] of runtime.manaicResponses) {
            const progress = Math.max(0, (nowMs - response.startedAt) / response.durationMs);
            if (progress >= 1) {
                runtime.manaicResponses.delete(responseKey);
                runtime.reflectivityInfluence.removeContribution(responseKey);
                continue;
            }
            const envelope = 1 - progress;
            const contribution = response.peakContribution * response.localStrength * envelope;
            runtime.reflectivityInfluence.setContribution(responseKey, contribution, {
                impulseId: response.impulseId,
                responseProfileId: response.responseProfileId,
            });
            responses.push({
                ...response,
                envelope,
                ownContribution: contribution,
                remainingMs: Math.max(0, response.durationMs - (nowMs - response.startedAt)),
            });
        }
        if (responses.length === 0) return null;
        responses.sort((a, b) => a.startedAt - b.startedAt || a.responseKey.localeCompare(b.responseKey));
        const response = responses.at(-1);
        const authoredBase = authoredDefinition.reflectivity;
        const generic = runtime.reflectivityInfluence.resolve(authoredBase);
        return {
            ...response,
            responses,
            targetId: generic.targetId,
            baseValid: generic.baseValid,
            contribution: generic.contributionTotal,
            contributionTotal: generic.contributionTotal,
            contributions: generic.contributions,
            authoredBase: generic.authoredBase,
            genericResolvedValue: generic.genericResolvedValue,
            expressedValue: Math.max(0, Math.min(1, generic.genericResolvedValue)),
            remainingMs: responses.reduce((maximum, entry) => Math.max(maximum, entry.remainingMs), 0),
        };
    }

    getSurfaceResponseProvenance(surfaceEntityId, nowMs = performance.now()) {
        const entity = this.world.getEntity(surfaceEntityId);
        const runtime = this._surfaces.get(surfaceEntityId);
        const authoredDefinition = entity?.components.surface ? this._resolveDefinition(entity.components.surface) : null;
        if (!runtime || !authoredDefinition) return null;
        const response = this._surfaceResponseAt(runtime, authoredDefinition, nowMs);
        return response ? {
            surfaceEntityId,
            responseProfileId: response.responseProfileId,
            impulseId: response.impulseId,
            property: response.property,
            localStrength: response.localStrength,
            authoredBase: response.authoredBase,
            contribution: response.contribution,
            contributions: response.contributions,
            responses: response.responses,
            genericResolvedValue: response.genericResolvedValue,
            expressedValue: response.expressedValue,
            remainingMs: response.remainingMs,
            impulse: response.impulse,
            sourceEvent: response.impulse?.sourceEvent ?? null,
        } : null;
    }

    /** Read-only generic/domain trace for Map and debug inspection. */
    getSurfaceInfluenceInspection(surfaceEntityId, nowMs = performance.now()) {
        this._syncSurfaces();
        const entity = this.world.getEntity(surfaceEntityId);
        const runtime = this._surfaces.get(surfaceEntityId);
        const authoredDefinition = entity?.components.surface ? this._resolveDefinition(entity.components.surface) : null;
        if (!runtime || !authoredDefinition) return null;
        const response = this._surfaceResponseAt(runtime, authoredDefinition, nowMs);
        if (response) return {
            property: 'reflectivity',
            ...response,
            domainValue: response.expressedValue,
        };
        const generic = runtime.reflectivityInfluence.inspect(authoredDefinition.reflectivity);
        return {
            property: 'reflectivity',
            ...generic,
            contribution: generic.contributionTotal,
            expressedValue: Math.max(0, Math.min(1, generic.genericResolvedValue)),
            remainingMs: 0,
        };
    }

    getInfluenceMetrics() {
        const targets = [...this._surfaces.values()].map((runtime) => runtime.reflectivityInfluence);
        return {
            targetCount: targets.length,
            activeContributionCount: targets.reduce((sum, target) => sum + target.getMetrics().activeContributionCount, 0),
            rejectedContributionCount: targets.reduce((sum, target) => sum + target.getMetrics().rejectedContributionCount, 0),
        };
    }

    /** Drop every runtime, ripple and cached frame — used on a World swap (Cyclops Map's Stop/Play), mirroring ParticleSystem.reset()/PresentationSystem.reset(). */
    reset() {
        this._surfaces.clear();
        this._lastFrame = [];
        this._planarTargetStates.clear();
        this._planarCandidateCount = 0;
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
            // Response lifetime and contribution removal remain Surface-owned.
            this._surfaceResponseAt(runtime, def, nowMs);

            if (!enabled) continue;

            const anchor = { x: entity.position.x + state.offsetX, y: entity.position.y + state.offsetY };
            const descriptor = this._buildDescriptor(runtime, entity, def, state, anchor, nowMs);
            frame.push(descriptor);
            activeSources += descriptor.sources.length;
            reflectedParticles += descriptor.particles.length;
        }

        // Reflection V0 has a known one-view upper bound without encoding a
        // singleton "mirror" object. Any number of ordinary Surfaces may
        // carry the capability; current candidates are sorted by stable
        // entity identity and exactly one is activated. The limitation is
        // present in every descriptor and therefore inspectable.
        const planarCandidates = frame
            .filter((descriptor) => descriptor.planarView?.supported && descriptor.planarView.reflectiveSide)
            .sort((a, b) => a.surfaceEntityId.localeCompare(b.surfaceEntityId));
        this._planarCandidateCount = planarCandidates.length;
        for (let i = 0; i < planarCandidates.length; i++) {
            const view = planarCandidates[i].planarView;
            view.active = i < MAX_PLANAR_VIEWS;
            view.skipReason = view.active ? null : 'v0-single-planar-view-limit';
        }
        this._planarTargetStates.clear();

        this._lastFrame = frame;
        this._activeReflectionSources = activeSources;
        this._reflectedParticleCount = reflectedParticles;
        this._updateTimeMs = performance.now() - t0;
    }

    _buildDescriptor(runtime, surfaceEntity, def, state, anchor, nowMs) {
        const surfaceResponse = this._surfaceResponseAt(runtime, def, nowMs);
        if (surfaceResponse) def = { ...def, reflectivity: surfaceResponse.expressedValue };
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

        if (def.imageReflection && !def.planarReflection && def.reflectivity > 0.01) {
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

        const baseColorSource = surfaceEntity.components.renderable?.color ?? '#3b6b78';
        const resolvedBase = typeof baseColorSource === 'string'
            ? { hex: baseColorSource, alpha: 1 }
            : resolveInfiniteColor(baseColorSource, state.colorInfluence);

        // Canvas2D's current Camera supports a horizontal orthographic plane.
        // The plane follows the Surface's CURRENT presented anchor (including
        // Motion/Presentation offset) and top edge. Rotation is deliberately
        // rejected rather than silently approximated; Map does not author a
        // Surface rotation in V0.
        const planeY = anchor.y - def.bounds.height / 2;
        const rotation = Number.isFinite(state.rotation) ? state.rotation : 0;
        const horizontal = Math.abs(rotation) <= ROTATION_EPSILON;
        const primaryCenter = this.camera?.screenToWorld
            ? this.camera.screenToWorld(this.camera.viewportWidth / 2, this.camera.viewportHeight / 2)
            : null;
        const reflectiveSide = !!primaryCenter && primaryCenter.y <= planeY;
        const derivedCamera = def.planarReflection && horizontal && reflectiveSide
            ? this.camera?.reflectedAcrossHorizontalPlane?.(planeY) ?? null
            : null;
        const planarView = def.planarReflection ? {
            active: false,
            supported: horizontal && !!derivedCamera,
            reflectiveSide,
            skipReason: horizontal
                ? (reflectiveSide ? (derivedCamera ? null : 'camera-cannot-derive-planar-view') : 'primary-camera-on-non-reflective-side')
                : 'rotated-planar-surfaces-not-supported-in-v0',
            plane: { axis: 'horizontal', worldY: planeY, rotation, source: 'surface-current-transform-top-edge' },
            primaryCamera: this._cameraSnapshot(this.camera),
            derivedCamera,
            derivedCameraState: this._cameraSnapshot(derivedCamera),
        } : null;

        return {
            surfaceEntityId: surfaceEntity.id,
            entity: surfaceEntity,
            state,
            anchor,
            sortY: surfaceEntity.position.y,
            depth: state.depth,
            bounds: def.bounds,
            imageReflection: def.imageReflection,
            planarReflection: def.planarReflection,
            planarView,
            surfaceResponse: surfaceResponse ? {
                property: surfaceResponse.property,
                authoredBase: surfaceResponse.authoredBase,
                contribution: surfaceResponse.contribution,
                expressedValue: surfaceResponse.expressedValue,
                remainingMs: surfaceResponse.remainingMs,
                impulseId: surfaceResponse.impulseId,
            } : null,
            // Pixel-ready expression for CanvasRenderer. The authored
            // renderable colour stays structured on the Entity; resolving
            // it here preserves the same Infinite Colour + live influence
            // semantics used by ordinary presentation without asking
            // CanvasRenderer to reinterpret Surface identity.
            baseFillColor: resolvedBase.hex,
            baseFillAlpha: 0.35 * resolvedBase.alpha,
            reflectionOpacity: effectiveOpacity,
            distortionOffsetX,
            tintOverlay: tintResolved ? { hex: tintResolved.hex, alpha: tintResolved.alpha } : null,
            highlight,
            sources,
            particles,
            zoom: 1,
        };
    }

    _cameraSnapshot(camera) {
        if (!camera) return null;
        return {
            x: camera.x,
            y: camera.y,
            zoom: camera.zoom ?? 1,
            axisY: camera.axisY ?? 1,
            viewportWidth: camera.viewportWidth,
            viewportHeight: camera.viewportHeight,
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

    /** Active derived views for CanvasRenderer. Reading this never updates simulation. */
    getPlanarReflectionViews() {
        return this._lastFrame.filter((descriptor) => descriptor.planarView?.active);
    }

    /** CanvasRenderer reports only transient target/cost facts back here. */
    recordPlanarRender(surfaceEntityId, targetState) {
        if (!this._lastFrame.some((descriptor) => descriptor.surfaceEntityId === surfaceEntityId && descriptor.planarView?.active)) return;
        this._planarTargetStates.set(surfaceEntityId, { ...targetState });
    }

    /** Structured, read-only provenance: Surface → plane → view → target → presentation. */
    getReflectionProvenance(surfaceEntityId = null) {
        return this._lastFrame
            .filter((descriptor) => !surfaceEntityId || descriptor.surfaceEntityId === surfaceEntityId)
            .map((descriptor) => ({
                surfaceEntityId: descriptor.surfaceEntityId,
                capability: descriptor.planarReflection ? 'planar-reflection' : (descriptor.imageReflection ? 'local-image-reflection' : 'surface-response'),
                plane: descriptor.planarView?.plane ?? null,
                primaryCamera: descriptor.planarView?.primaryCamera ?? null,
                derivedCamera: descriptor.planarView?.derivedCameraState ?? null,
                active: descriptor.planarView?.active ?? false,
                skipReason: descriptor.planarView?.skipReason ?? null,
                target: this._planarTargetStates.get(descriptor.surfaceEntityId) ?? null,
                presentation: 'surface-material-contribution',
                worldIdentity: 'current-world-reference',
                recursionDepth: descriptor.planarReflection ? 1 : 0,
            }));
    }

    /** Cost/size instrumentation (spec section 85/124) — cheap, already-maintained counters, no extra pass. */
    getBudget() {
        const targets = [...this._planarTargetStates.values()];
        const renderedTargets = targets.filter((target) => target.rendered);
        return {
            visibleSurfaces: this._lastFrame.length,
            activeReflectionSources: this._activeReflectionSources,
            reflectedParticles: this._reflectedParticleCount,
            updateTimeMs: this._updateTimeMs,
            planarCandidates: this._planarCandidateCount,
            planarViews: renderedTargets.length,
            planarTargetWidth: renderedTargets[0]?.width ?? 0,
            planarTargetHeight: renderedTargets[0]?.height ?? 0,
            planarRenderTimeMs: renderedTargets.reduce((sum, target) => sum + (target.renderTimeMs ?? 0), 0),
            planarFailure: targets.find((target) => !target.rendered)?.error ?? null,
        };
    }
}
