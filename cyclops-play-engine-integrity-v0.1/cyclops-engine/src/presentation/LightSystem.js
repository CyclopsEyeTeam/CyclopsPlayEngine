// LightSystem — Cyclops Light v0.1 ("LAYERED, DEPTH-AWARE, REACTIVE 2D
// ILLUMINATION").
//
// LIGHT PRINCIPLE: LIGHT CHANGES PERCEPTION. IT DOES NOT CHANGE WHAT
// EXISTS. This file reads World read-only (light-emitting entities' own
// position/state/PresentationState) every frame and writes ONLY into
// PresentationSystem's light-influence store (setLightInfluences) — never
// into World, never into an entity's authoritative position or state.
// Turning a light off never means "night," "stealth," or "the player
// can't interact" — those are gameplay systems a future game may choose to
// wire up on top of this; LightSystem has no idea any of them exist.
//
// WHERE LIGHT SITS: beside PresentationSystem/DepthSystem, exactly the way
// DepthSystem already sits beside PresentationSystem (see main.js/
// PlayMode.js) — not inside Engine, not inside World, not a rewrite of
// either. Depth still owns shadows and draw order: this file NEVER
// computes a shadow (see DepthSystem.computeShadow, which this file never
// touches) and never reorders anything.
//
// NOT BUILT (explicitly out of scope, per spec): 3D lighting, physically-
// based rendering, ray tracing, a GPU shader framework, normal maps, a
// weather/day-night system, AI vision/stealth, line-of-sight shadow
// casting/occlusion masking for light itself. Visual darkness here is
// never machine blindness — nothing here is or resembles "Zilo" (no
// `if (observer === 'zilo')` anywhere, no AI, no networking).
//
// HOW A LIGHT REACHES AN ENTITY (the actual mechanism, spec section on
// "reuse Infinite Colour, do not let last light win"): for every OTHER
// (receiver) entity, each currently-enabled light contributes its OWN
// colour-influence fragment, scaled down by however weak that light's
// reach is at that receiver (spatial 2D falloff x depth falloff x the
// light's own live intensity). Those per-light fragments are pushed into
// PresentationSystem.setLightInfluences() as a plain array — Presentation
// itself turns each into a synthetic full-strength entry (`_lightEntries`)
// and PresentationState.computeState()'s EXISTING colorInfluenceFragments
// loop sums them via InfiniteColor.composeInfluences(), the exact same
// mechanism hover tints / Motion / everything else already goes through.
// This file never sums colours itself and never invents a second colour
// model — it only ever decides HOW STRONG each light's own fragment should
// be at each receiver, which is a Light concept, not a Colour concept.
//
// PERFORMANCE (Canvas 2D, no GPU): O(lights x receivers) plain scalar math
// per frame, no per-pixel work, no allocation beyond one short-lived array
// per receiver (the fragments actually reaching it — usually zero or one).
// A receiver's own resolved presentation `depth` is only ever fetched when
// at least one active light actually has a finite `depthReach` — most
// lights don't, so most frames pay zero extra PresentationState.getState()
// calls beyond what light SOURCES themselves already need (a small,
// bounded set, per the spec's own "keep the active-light set small"
// guidance).

import { composeInfluences } from '../color/InfiniteColor.js';
import { ScalarInfluenceTarget } from '../influence/ScalarInfluenceTarget.js?v=influence-v0-1';
import { scaleColorInfluence } from './PresentationState.js';

const DEFAULT_RANGE = 220; // world units — a point light's 2D spatial reach
const DEFAULT_DEPTH_REACH = Infinity; // by default a light affects every presentation depth equally

export class LightSystem {
    /** @param {{world: object, presentationSystem: object}} deps */
    constructor({ world, presentationSystem }) {
        this.world = world;
        this.presentationSystem = presentationSystem;
        /** A single active screen-space/world flash triggered by fireLightning(), or null. See _flashStrength. */
        this._flash = null;
        /** This frame's computed light sources — cached by update(), reused by sampleAt() (see Cyclops Particles). */
        this._sources = [];
        this._sourcesComputedAtMs = null;
        /** entityId -> responseKey -> Light-owned temporary response. */
        this._manaicPulses = new Map();
        /** entityId -> generic scalar contribution container; Light retains all meaning/lifetime. */
        this._intensityInfluences = new Map();
    }

    /**
     * Recompute every receiver entity's current light influence. Called
     * once per rendered frame (render clock, same as PresentationSystem/
     * DepthSystem's own update()) — never from a fixed sim step, and never
     * mutates World or entity.state.
     */
    update(nowMs) {
        const liveLightIds = new Set([...this.world.allEntities()]
            .filter((entity) => !!entity.components.light)
            .map((entity) => entity.id));
        for (const id of [...this._manaicPulses.keys()]) if (!liveLightIds.has(id)) this._manaicPulses.delete(id);
        for (const id of [...this._intensityInfluences.keys()]) if (!liveLightIds.has(id)) this._intensityInfluences.delete(id);
        const sources = this._computeSources(nowMs);
        this._sources = sources;
        this._sourcesComputedAtMs = nowMs;

        if (sources.length === 0) {
            // No active light this frame: clear any stale influence left
            // over from the previous one rather than leaving it to fade on
            // its own (there's no envelope here to fade — LightSystem is a
            // per-frame recompute, not a triggered pulse).
            for (const entity of this.world.allEntities()) {
                if (entity.components.light) continue;
                this.presentationSystem.setLightInfluences(entity.id, []);
            }
            return;
        }

        const needsDepth = sources.some((s) => Number.isFinite(s.depthReach));
        for (const entity of this.world.allEntities()) {
            // Light sources don't illuminate themselves or each other in
            // v0.1 — a deliberate, documented simplification (README) that
            // keeps this an O(lights x receivers) pass instead of needing
            // feedback-cycle handling for light-on-light interaction.
            if (entity.components.light) continue;

            const receiverDepth = needsDepth ? this.presentationSystem.getState(entity, nowMs).depth : 0;
            const fragments = [];
            for (const light of sources) {
                const strength = this._strengthAt(light, entity.position, receiverDepth);
                if (strength <= 0.001) continue;
                const numericFragment = composeInfluences(light.colorInfluence);
                const scaled = scaleColorInfluence(numericFragment, Math.min(1, strength));
                if (scaled) fragments.push(scaled);
            }
            this.presentationSystem.setLightInfluences(entity.id, fragments);
        }
    }

    /** The actual per-light source list this frame — factored out of update() so sampleAt() (Cyclops Particles) can share it. */
    _computeSources(nowMs) {
        const sources = [];
        for (const entity of this.world.allEntities()) {
            const light = entity.components.light;
            if (!light || light.enabled === false) continue;
            if (entity.state === 'OFF') continue; // the same generic on/off convention Door already uses
            const state = this.presentationSystem.getState(entity, nowMs);
            if (!state.visible) continue;
            // Reactive Light (spec): a light's OWN live intensity is just
            // its resolved `brightness` — the SAME generic property every
            // other entity already has. This is the entire mechanism by
            // which Motion drives a torch flicker or a spell pulse: animate
            // the light entity's `brightness` via its ambient MotionClip
            // (see src/content/entities.js's createLight/`ambientMotion`
            // field) and LightSystem picks it up with zero new plumbing.
            const resolvedIntensity = this._resolveIntensity(entity, nowMs);
            const pulse = resolvedIntensity.pulse;
            const liveIntensity = resolvedIntensity.domainValue * state.brightness;
            if (liveIntensity <= 0) continue;
            sources.push({
                type: light.type ?? 'point',
                colorInfluence: resolvedIntensity.colorInfluences.length
                    ? composeInfluences(light.colorInfluence, ...resolvedIntensity.colorInfluences)
                    : light.colorInfluence,
                intensity: liveIntensity,
                range: light.range ?? DEFAULT_RANGE,
                depthReach: light.depthReach ?? DEFAULT_DEPTH_REACH,
                // Presentation-only wobble (state.offsetX/Y, e.g. from a
                // Motion clip) shifts where a light appears to shine FROM
                // without ever touching entity.position — 2D truth,
                // dimensional expression, same as everywhere else in Cyclops.
                x: entity.position.x + state.offsetX,
                y: entity.position.y + state.offsetY,
                depth: state.depth,
                sourceEntityId: entity.id,
            });
        }

        const flashStrength = this._flashStrength(nowMs);
        if (flashStrength > 0 && this._flash.worldInfluence !== false) {
            sources.push({
                type: 'ambient',
                colorInfluence: this._flash.colorInfluence,
                intensity: this._flash.intensity * flashStrength,
                range: Infinity,
                depthReach: Infinity,
                x: 0,
                y: 0,
                depth: 0,
                sourceEntityId: null,
            });
        }

        return sources;
    }

    /**
     * Light-owned response to a routed environmental impulse. Re-triggering
     * replaces the active pulse for this light, preventing unbounded energy
     * accumulation. The Entity's authored light values are never changed.
     */
    respondToManaicImpulse(entityId, impulse, responseProfile, localStrength, nowMs = performance.now()) {
        const entity = this.world.getEntity(entityId);
        if (!entity?.components.light || !responseProfile?.enabled) return false;
        const strength = Math.max(0, Math.min(1, Number.isFinite(localStrength) ? localStrength : 0));
        if (strength <= 0) return false;
        let pulses = this._manaicPulses.get(entityId);
        if (!pulses) {
            pulses = new Map();
            this._manaicPulses.set(entityId, pulses);
        }
        // Legacy/instant delivery keeps its promoted retrigger behaviour.
        // A propagating Impulse has its own identity so independent waves can
        // overlap; Influence resolves their scalar contributions.
        const responseKey = impulse.deliveryMode === 'propagating'
            ? `manaic-response:${impulse.id}`
            : 'manaic-response';
        pulses.set(responseKey, {
            responseKey,
            startedAt: nowMs,
            durationMs: Math.max(16, Number.isFinite(responseProfile.durationMs) ? responseProfile.durationMs : 180),
            intensityScale: Math.max(0, Number.isFinite(responseProfile.intensityScale) ? responseProfile.intensityScale : 0.6),
            colorInfluence: responseProfile.colorInfluence ?? null,
            localStrength: strength,
            impulseId: impulse.id,
            responseProfileId: responseProfile.id ?? `${entityId}:light-response`,
            impulse,
        });
        return true;
    }

    _manaicPulsesAt(entityId, nowMs) {
        const pulses = this._manaicPulses.get(entityId);
        if (!pulses) return [];
        const active = [];
        for (const [responseKey, pulse] of pulses) {
            const progress = Math.max(0, (nowMs - pulse.startedAt) / pulse.durationMs);
            if (progress >= 1) {
                pulses.delete(responseKey);
                this._intensityInfluences.get(entityId)?.removeContribution(responseKey);
                continue;
            }
            const envelope = 1 - progress;
            active.push({ ...pulse, envelope, intensity: pulse.localStrength * pulse.intensityScale * envelope });
        }
        if (pulses.size === 0) this._manaicPulses.delete(entityId);
        return active.sort((a, b) => a.startedAt - b.startedAt || a.responseKey.localeCompare(b.responseKey));
    }

    _influenceTarget(entityId) {
        let target = this._intensityInfluences.get(entityId);
        if (!target) {
            target = new ScalarInfluenceTarget({ id: `${entityId}:light-intensity` });
            this._intensityInfluences.set(entityId, target);
        }
        return target;
    }

    /** Light maps its response meaning to a scalar contribution; Influence only sums it. */
    _resolveIntensity(entity, nowMs) {
        const authoredBase = entity.components.light.intensity ?? 1;
        const target = this._influenceTarget(entity.id);
        const pulses = this._manaicPulsesAt(entity.id, nowMs);
        for (const pulse of pulses) {
            // Preserve the promoted Light Response semantics exactly:
            // base * (1 + response) == base + (base * response).
            target.setContribution(pulse.responseKey, authoredBase * pulse.intensity, {
                impulseId: pulse.impulseId,
                responseProfileId: pulse.responseProfileId,
            });
        }
        const generic = target.resolve(authoredBase);
        const pulse = pulses.at(-1) ?? null;
        const colorInfluences = pulses
            .filter((entry) => entry.colorInfluence)
            .map((entry) => scaleColorInfluence(entry.colorInfluence, entry.envelope))
            .filter(Boolean);
        return { ...generic, pulse, pulses, colorInfluences, domainValue: Math.max(0, generic.genericResolvedValue) };
    }

    getManaicResponseProvenance(entityId, nowMs = performance.now()) {
        const entity = this.world.getEntity(entityId);
        if (!entity?.components.light) return null;
        const resolved = this._resolveIntensity(entity, nowMs);
        const pulse = resolved.pulse;
        return pulse ? {
            entityId,
            responseProfileId: pulse.responseProfileId,
            impulseId: pulse.impulseId,
            localStrength: pulse.localStrength,
            envelope: pulse.envelope,
            authoredBaseIntensity: resolved.authoredBase,
            contribution: resolved.contributionTotal,
            contributions: resolved.contributions,
            responses: resolved.pulses,
            genericResolvedIntensity: resolved.genericResolvedValue,
            effectiveIntensity: resolved.domainValue,
            impulse: pulse.impulse,
            sourceEvent: pulse.impulse?.sourceEvent ?? null,
        } : null;
    }

    /** Read-only generic/domain trace for Map and debug inspection. */
    getInfluenceInspection(entityId, nowMs = performance.now()) {
        const entity = this.world.getEntity(entityId);
        if (!entity?.components.light) return null;
        const resolved = this._resolveIntensity(entity, nowMs);
        return {
            property: 'intensity',
            ...resolved,
            remainingMs: resolved.pulses.reduce((maximum, pulse) => Math.max(maximum, pulse.durationMs - (nowMs - pulse.startedAt)), 0),
        };
    }

    getInfluenceMetrics() {
        const targets = [...this._intensityInfluences.values()];
        return {
            targetCount: targets.length,
            activeContributionCount: targets.reduce((sum, target) => sum + target.getMetrics().activeContributionCount, 0),
            rejectedContributionCount: targets.reduce((sum, target) => sum + target.getMetrics().rejectedContributionCount, 0),
        };
    }

    reset() {
        this._flash = null;
        this._manaicPulses.clear();
        this._intensityInfluences.clear();
        this._sources = [];
        this._sourcesComputedAtMs = null;
    }

    /** Combined [0..1+] strength of one light at one point (a receiver entity's position, or an arbitrary query point — see sampleAt): intensity x 2D spatial falloff x Depth falloff. */
    _strengthAt(light, point, receiverDepth) {
        let spatial = 1;
        if (light.type === 'point') {
            const dx = point.x - light.x;
            const dy = point.y - light.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const linear = Math.max(0, 1 - dist / light.range);
            spatial = linear * linear; // cheap smoother falloff than linear, still not physically-accurate inverse-square (spec: don't pretend GPU-grade accuracy)
        }
        if (spatial <= 0) return 0;

        let depthFalloff = 1;
        if (Number.isFinite(light.depthReach)) {
            const depthDistance = Math.abs(receiverDepth - light.depth);
            depthFalloff = Math.max(0, 1 - depthDistance / light.depthReach);
        }
        if (depthFalloff <= 0) return 0;

        return light.intensity * spatial * depthFalloff;
    }

    /**
     * Cyclops Particles' seam into Light, per its own explicit "prefer
     * emitter-level or aggregate lighting" mandate: NOT a per-particle
     * query. A caller (ParticleSystem) samples ONCE per emitter per tick —
     * never once per particle, and never by creating a Point Light. Reuses
     * this frame's ALREADY-COMPUTED `_sources` (see update()/_computeSources)
     * with zero extra per-light work; the only new cost is looping that
     * small, bounded source list one more time for the query point.
     * @param {{x:number, y:number, depth?:number}} point a world position + presentation Depth to sample light at (never an Entity — Particles are not Entities)
     * @returns {object} a composed Infinite Colour influence fragment (via scaleColorInfluence/composeInfluences, the exact same machinery every other light receiver goes through) — an all-zero fragment when nothing reaches this point, never undefined
     */
    sampleAt(point, nowMs) {
        const sources = this._sourcesComputedAtMs === nowMs ? this._sources : this._computeSources(nowMs);
        const receiverDepth = point.depth ?? 0;
        const fragments = [];
        for (const light of sources) {
            const strength = this._strengthAt(light, point, receiverDepth);
            if (strength <= 0.001) continue;
            const numericFragment = composeInfluences(light.colorInfluence);
            const scaled = scaleColorInfluence(numericFragment, Math.min(1, strength));
            if (scaled) fragments.push(scaled);
        }
        return composeInfluences(...fragments);
    }

    // ---- lightning / flash: "one light event, multiple layers" ------------
    //
    // ONE call produces layered, depth-differentiated expression: a world
    // colour-influence pulse (felt by every receiver through the exact same
    // per-light strength/falloff machinery above, as a temporary extra
    // ambient-type source) AND a front/overlay screen-space flash (drawn by
    // CanvasRenderer as a full-viewport overlay — see getScreenFlashState),
    // from one authored definition — never four systems the caller has to
    // wire up separately, and never a global "everything is now white"
    // override that ignores Depth/Colour entirely.

    /**
     * Trigger a transient lightning/flash event. Emits EXACTLY ONE semantic
     * observation (Rule Two) — never per-frame narration of the flash's own
     * fade, no matter how many rendered frames the fade spans.
     * @param {{colorInfluence?: object|string, base?: string, intensity?: number, durationMs?: number, envelopeShape?: 'decay'|'arc', worldInfluence?: boolean, cause?: string, observationSystem?: object}} options
     */
    fireLightning({
        colorInfluence = 'ember',
        base = 'white',
        intensity = 1.6,
        durationMs = 260,
        envelopeShape = 'decay',
        worldInfluence = true,
        cause = 'trigger',
        observationSystem = null,
    } = {}) {
        const startedAt = performance.now();
        this._flash = { colorInfluence, base, intensity, startedAt, durationMs, envelopeShape, worldInfluence };
        if (observationSystem) {
            observationSystem.emit({
                category: 'presentation',
                type: 'presentation.response',
                entityId: null,
                response: 'light-flash',
                cause,
                intensity,
                durationMs,
                colorInfluence: typeof colorInfluence === 'string' ? colorInfluence : 'custom',
            });
        }
    }

    /** 0..1 envelope strength of the current flash at `nowMs` (0/absent once it's finished). Mirrors PresentationState's decay/arc shapes for consistency — not a second animation system, just timing math with nothing to attach an entity-scoped response entry to (a flash has no single entity). */
    _flashStrength(nowMs) {
        if (!this._flash) return 0;
        const elapsed = nowMs - this._flash.startedAt;
        const progress = elapsed / this._flash.durationMs;
        if (progress >= 1) {
            this._flash = null;
            return 0;
        }
        const clamped = Math.max(0, progress);
        return this._flash.envelopeShape === 'arc' ? Math.sin(Math.PI * clamped) : 1 - clamped;
    }

    /**
     * For CanvasRenderer: the current screen-space overlay flash as a full
     * Infinite Colour definition + strength, or null when no flash is
     * active. Deliberately reuses `resolveInfiniteColor` at the call site
     * (CanvasRenderer) rather than resolving to a hex here — this file
     * never becomes a second place display colour gets computed.
     */
    getScreenFlashState(nowMs) {
        const strength = this._flashStrength(nowMs);
        if (strength <= 0 || !this._flash) return null;
        return {
            colorDef: { base: this._flash.base, influence: this._flash.colorInfluence, expression: {} },
            strength,
        };
    }
}
