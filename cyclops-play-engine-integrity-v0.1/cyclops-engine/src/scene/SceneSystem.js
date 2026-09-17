// SceneSystem — Cyclops Scene v0.1 ("LIVING COMPOSITION FOUNDATION").
//
// SCENE CONDUCTS. THE SYSTEMS PERFORM.
//
// Cyclops Scene is not another graphical effect, not a renderer, not a Map
// replacement, not a gameplay scripting language, and not a mega-system
// absorbing existing systems. Its ONE job: take the existing Cyclops
// systems (World/Interaction/Intent/Action, Presentation/Motion/Infinite
// Colour/Depth/Light/Particles/Surface/Reflection) and let them be composed
// into one living, playable Scene — by BINDING causes to existing systems'
// own real trigger APIs, never by reimplementing what those systems already
// do. Every call this file makes is a call this codebase already exposes
// (`lightSystem.fireLightning`, `particleSystem.triggerBurst`,
// `presentationSystem.fireResponse`/`playMotion`,
// `reflectionSystem.triggerDisturbance`) — this file never calculates
// light, never updates a particle, never animates, never calculates
// reflection, never recolours art directly, and never duplicates
// Presentation's own immediate-expression role.
//
// BIND THE CAUSE. LET THE SYSTEMS PROPAGATE THE CONSEQUENCES (spec's newly
// named principle): a Scene binding fires ONE meaningful cause (an
// `event` name) into however many DIRECT system responses are authored for
// it. Anything a system produces from there PURELY THROUGH ITS OWN EXISTING
// COMPOSITION — e.g. Water's `reflectionTint` reacting to a Light flash via
// ReflectionSystem's own existing `lightSystem.sampleAt` seam, proven
// already by the Surface/Reflection milestone's own "TEST F: Lightning +
// Water" — is a downstream EXPRESSION, not a second Scene binding. Content
// (see src/content/sceneSeed.js) is written to bind causes as HIGH as
// necessary and no higher.
//
// DEFINITION VS INSTANCE (spec section 8, the same split every prior
// milestone established): a SceneDefinition (see SceneDefinition.js) is
// authored data — never mutated by anything in this file. Entering a Scene
// builds one transient runtime record (an "instance": which bindings are
// indexed by event name, per-binding cooldown timestamps, a bounded debug
// event trace, a per-frame event budget counter) that lives only as long as
// the Scene is ACTIVE and is discarded wholesale on exit()/reset() — never
// written back into the definition, never serialized (Hard Invariant 14/15:
// PLAY/STOP must never pollute authored Scene data).
//
// WHERE SCENE SITS: beside PresentationSystem/DepthSystem/LightSystem/
// ParticleSystem/ReflectionSystem, on the RENDER clock (update(nowMs) from
// the render callback — see src/scene/main.js/PlayMode.js), constructed
// with already-built collaborators exactly the way ReflectionSystem is
// constructed with an optional lightSystem/particleSystem. This file never
// builds a World itself and never owns simulation — Interaction/Intent/
// Action/Effect/MovementSystem are completely untouched by anything here
// (Hard Invariants 1-9).
//
// WHAT "RESET" ACTUALLY MEANS HERE (spec: "aligned with Cyclops Map's
// existing PLAY -> STOP -> PLAY discipline, no second incompatible reset
// architecture"): SceneSystem only ever owns its OWN runtime state —
// active bindings, cooldowns, the event trace, environment activation. Its
// reset() discards exactly that and re-applies the authored definition
// fresh against whatever World it currently has. Undoing WORLD-level
// gameplay mutations (a chopped Tree, an opened Door) is explicitly NOT
// Scene's job (Hard Invariant 2: Scene does not simulate world gameplay) —
// that already has a real mechanism: Cyclops Map's own PlayMode
// stop()+start() rebuilds an entirely fresh World from authored Map data
// (see PlayMode.js) and simply calls SceneSystem.enter() again. A "Reset
// Scene" debug affordance is free to do either, depending on what it means
// to reset — see src/scene/main.js for the full-world variant.
//
// EVENT SAFETY (spec: deterministic, visible, never silently pretend a
// missing binding worked): a per-frame event budget and a re-entrancy guard
// bound how much dispatch work one frame can ever do; every skip (no
// binding, cooldown, budget, re-entrant, unknown response system, missing
// optional collaborator, unresolved target/position) is recorded into a
// small bounded debug trace (getRecentEvents) DISTINCT from semantic
// Observation (spec: "not every expression requires another semantic
// event") — Scene emits exactly ONE compact `scene.event` Observation per
// CAUSE, never one per dispatched response.

const EVENT_BUDGET_PER_FRAME = 16; // bounded — spec: "no unbounded Scene queues," "no semantic frame spam"
const EVENT_TRACE_SIZE = 24; // same bounded-ring-buffer discipline as ObservationSystem.RECENT_BUFFER_SIZE

/**
 * Cyclops Integrity (this milestone): the SAME list `_dispatchResponse`'s
 * own switch statement below implements, exported once so an authoring UI
 * (Cyclops Map's Scene panel — see src/map/ui/ScenePanel.js) can populate a
 * "system" dropdown restricted to systems that can ACTUALLY accept a Scene
 * response, without a second, independently-maintained hardcoded list that
 * could silently drift out of sync with this file's real dispatch
 * capability. Keep this in lockstep with the `switch` in `_dispatchResponse`
 * below — adding a response system means adding a case there AND an entry
 * here, nothing else.
 */
export const RESPONSE_SYSTEMS = [
    { id: 'light', label: 'Light' },
    { id: 'motion', label: 'Motion / Presentation' },
    { id: 'manaic', label: 'Manaic Impulse' },
    { id: 'particles', label: 'Particles' },
    { id: 'surface', label: 'Surface' },
    { id: 'audio', label: 'Audio' },
    { id: 'spatial', label: 'World spatial relationship / commit' },
];

export class SceneSystem {
    /**
     * @param {{ world:object, presentationSystem?:object, observationSystem?:object,
     *           lightSystem?:object, particleSystem?:object, reflectionSystem?:object }} deps
     *   Every collaborator past `world` is OPTIONAL, same discipline as
     *   ReflectionSystem's own optional lightSystem/particleSystem — a
     *   missing one simply means bindings targeting that system's
     *   responses never fire (logged, never a crash).
     */
    constructor({ world, presentationSystem = null, observationSystem = null, lightSystem = null, particleSystem = null, reflectionSystem = null, audioSystem = null, manaicSystem = null, spatialCommitSystem = null }) {
        this.world = world;
        this.presentationSystem = presentationSystem;
        this.observationSystem = observationSystem;
        this.lightSystem = lightSystem;
        this.particleSystem = particleSystem;
        this.reflectionSystem = reflectionSystem;
        // Cyclops Audio (this milestone): same optional collaborator
        // discipline as every system above — a missing audioSystem simply
        // means bindings/environment audio targeting it never fire (logged,
        // never a crash), exactly like a missing lightSystem/particleSystem.
        this.audioSystem = audioSystem;
        // Optional like every other performer. Scene may ask Manaic to route
        // one authored semantic Impulse, but never constructs, attenuates or
        // delivers that Impulse itself.
        this.manaicSystem = manaicSystem;
        // Optional and deliberately tiny: commits an explicitly requested
        // presented translation into this runtime World. Scene conducts;
        // SpatialCommitSystem owns the bridge and provenance.
        this.spatialCommitSystem = spatialCommitSystem;

        /** @type {{definition:object, state:string, bindingsByEvent:Map<string,object[]>, cooldowns:Map<object,number>}|null} */
        this.instance = null;

        this._eventsThisFrame = 0;
        this._dispatchDepth = 0;
        this._lastDispatchTimeMs = 0;
        /** @type {{t:number, event:string, outcome:string, responses:string[]}[]} bounded, debug-only — never semantic Observation (see file header) */
        this._recentEvents = [];
    }

    // ---- lifecycle (spec: ENTER/ACTIVE/EXIT, RESET) -------------------------

    /**
     * Enter a Scene: index its bindings, apply its (small, v0.1) environment,
     * and become the one active SceneInstance. Entering while another Scene
     * is already active exits it first — v0.1 never stacks Scenes.
     * @param {string|object} definitionIdOrDefinition a registered id, or an already-normalized SceneDefinition object (a test's inline fixture, say)
     * @returns {object|null} the new instance record, or null if the definition couldn't be resolved (fails safely, never crashes)
     */
    enter(definitionIdOrDefinition) {
        const definition = this._resolveDefinition(definitionIdOrDefinition);
        if (!definition) {
            console.warn(`[SceneSystem] cannot enter unknown scene "${definitionIdOrDefinition}" — skipping (fail safely)`);
            return null;
        }
        if (this.instance) this.exit();

        const bindingsByEvent = new Map();
        for (const binding of definition.bindings) {
            if (!Array.isArray(binding.responses) || binding.responses.length === 0) {
                console.warn(`[SceneSystem] scene "${definition.id}" binding "${binding.event}" has no responses — skipping (fail safely)`);
                continue;
            }
            const list = bindingsByEvent.get(binding.event) ?? [];
            list.push(binding);
            bindingsByEvent.set(binding.event, list);
        }

        this.instance = {
            definition,
            state: 'ENTERING',
            bindingsByEvent,
            cooldowns: new Map(),
            activatedEntityIds: [],
        };
        this._eventsThisFrame = 0;
        this._recentEvents = [];

        this._applyEnvironment(definition.environment);
        this.instance.state = 'ACTIVE';
        this.observationSystem?.emit({ category: 'scene', type: 'scene.entered', sceneId: definition.id });
        return this.instance;
    }

    /** Discard the active SceneInstance's runtime state (bindings/cooldowns/trace/environment activation). Never touches the SceneDefinition, and never touches World-level gameplay state beyond the entities Scene itself switched ON at enter (Hard Invariant 2). */
    exit() {
        if (!this.instance) return;
        const sceneId = this.instance.definition.id;
        // Cyclops Audio: stop/cancel every voice (including a not-yet-
        // started scheduled Thunder layer) this instance ever started —
        // spec sections 135/195: "ownership beats schedule." Captured
        // BEFORE nulling `this.instance` below, since the instance object
        // itself is the ownership token every audioSystem call above tagged
        // its voices with.
        this.audioSystem?.stopAllForOwner(this.instance);
        this.instance = null;
        this._eventsThisFrame = 0;
        this._recentEvents = [];
        this.observationSystem?.emit({ category: 'scene', type: 'scene.exited', sceneId });
    }

    /**
     * Discard THIS Scene's own runtime mutations and recreate them fresh
     * from the authored definition, against whatever World this instance
     * currently has — see file header for why a full WORLD-level revert is
     * deliberately NOT this method's job.
     */
    reset() {
        if (!this.instance) return null;
        const definition = this.instance.definition;
        this.exit();
        return this.enter(definition);
    }

    /** Per-frame housekeeping — called once from the render loop, same as PresentationSystem/LightSystem/etc. Only resets the per-FRAME event budget; per-binding cooldowns intentionally persist across frames. */
    update(_nowMs) {
        this._eventsThisFrame = 0;
    }

    _resolveDefinition(definitionIdOrDefinition) {
        if (definitionIdOrDefinition && typeof definitionIdOrDefinition === 'object') return definitionIdOrDefinition;
        // Lazy import avoided on purpose (no circular dependency risk) — SceneRegistry is a plain sibling module.
        return sceneRegistryLookup(definitionIdOrDefinition);
    }

    _applyEnvironment(environment = {}) {
        if (!this.instance) return;
        const activated = [];
        const activate = (entityId, label) => {
            const entity = this.world.getEntity(entityId);
            if (!entity) {
                console.warn(`[SceneSystem] environment.${label} "${entityId}" not found in this World — skipping (fail safely)`);
                return;
            }
            entity.state = 'ON'; // the exact same generic on/off convention Door/Light/Emitter/Surface already use — Scene invents no new toggle mechanism
            activated.push(entity.id);
        };
        if (environment.ambientLightEntityId) activate(environment.ambientLightEntityId, 'ambientLightEntityId');
        for (const id of environment.continuousEmitterEntityIds ?? []) activate(id, 'continuousEmitterEntityIds');
        this.instance.activatedEntityIds = activated;

        // Cyclops Audio: start each authored ambient loop exactly ONCE,
        // here at enter time — never from update() — tagged with THIS
        // instance as its owner so exit()/reset() can stop it precisely
        // (see exit() below and AudioSystem.stopAllForOwner). startLoop()
        // itself is idempotent per (owner, definitionId), so even if this
        // were ever called twice for the same instance it would never
        // start a duplicate (spec section 20).
        for (const ambient of environment.ambientAudio ?? []) {
            // Position is resolved LIVE from positionEntityId every frame by
            // AudioSystem itself (see its _resolveVoicePosition) — Scene
            // never reads/copies a position here.
            this.audioSystem?.startLoop(ambient.definitionId, { positionEntityId: ambient.positionEntityId, owner: this.instance });
        }
    }

    // ---- event dispatch (spec: CAUSE -> MANY EXPRESSIONS, bound as DATA) ----

    /**
     * Fire one authored Scene event. Looks up every binding registered for
     * `eventName` in the active Scene and dispatches each response through
     * the relevant existing system's own real API — never scripting, never
     * a `switch (scene.id)`. Emits exactly ONE `scene.event` Observation for
     * the whole call, however many responses fired.
     * @param {string} eventName e.g. 'environment.lightning'
     * @param {{intensity?:number, [key:string]:any}} payload compact, optional — never a full World snapshot
     * @returns {{fired:boolean, reason?:string, dispatched?:object[]}}
     */
    triggerEvent(eventName, payload = {}) {
        if (!this.instance) return this._blocked(eventName, 'no-active-scene');
        if (this._dispatchDepth > 0) return this._blocked(eventName, 'blocked-reentrant');
        if (this._eventsThisFrame >= EVENT_BUDGET_PER_FRAME) return this._blocked(eventName, 'blocked-budget');

        const bindings = this.instance.bindingsByEvent.get(eventName) ?? [];
        if (bindings.length === 0) return this._blocked(eventName, 'no-binding');

        const nowMs = performance.now();
        const dispatched = [];
        this._dispatchDepth++;
        for (const binding of bindings) {
            const lastFiredAt = this.instance.cooldowns.get(binding) ?? -Infinity;
            if (binding.cooldownMs > 0 && nowMs - lastFiredAt < binding.cooldownMs) continue; // deterministic, visible skip — never a silent no-op
            this.instance.cooldowns.set(binding, nowMs);
            for (const response of binding.responses) {
                const ok = this._dispatchResponse(response, { payload, cause: eventName });
                dispatched.push({ system: response.system, effect: response.effect ?? response.responseName ?? response.motionClip ?? null, ok });
            }
        }
        this._dispatchDepth--;
        this._eventsThisFrame++;
        this._lastDispatchTimeMs = performance.now() - nowMs;

        // Every binding may have been suppressed by its own cooldown — that
        // is a real, deterministic outcome (spec: "never silently pretend a
        // missing binding worked"), distinct from a genuine dispatch, so it
        // gets its own trace outcome and skips the Observation (Hard
        // Invariant 18: quiet when nothing scene-level actually happened).
        if (dispatched.length === 0) {
            this._recordTrace(eventName, 'cooldown');
            return { fired: false, reason: 'cooldown' };
        }

        this.observationSystem?.emit({
            category: 'scene',
            type: 'scene.event',
            sceneId: this.instance.definition.id,
            event: eventName,
            intensity: Number.isFinite(payload.intensity) ? payload.intensity : null,
            responsesDispatched: dispatched.length,
        });
        this._recordTrace(eventName, 'dispatched', dispatched);
        return { fired: true, dispatched };
    }

    _blocked(eventName, reason) {
        this._recordTrace(eventName, reason);
        return { fired: false, reason };
    }

    /** The one place a response's `system` field is interpreted — every branch fails safely (returns false, logs once) rather than throwing. Adding a new response system later only ever means adding a case here. */
    _dispatchResponse(response, { payload, cause }) {
        try {
            switch (response.system) {
                case 'light':
                    return this._dispatchLight(response, payload, cause);
                case 'particles':
                    return this._dispatchParticles(response, payload, cause);
                case 'motion':
                    return this._dispatchMotion(response, payload, cause);
                case 'manaic':
                    return this._dispatchManaic(response, payload, cause);
                case 'surface':
                    return this._dispatchSurface(response, payload, cause);
                case 'audio':
                    return this._dispatchAudio(response, payload, cause);
                case 'spatial':
                    return this._dispatchSpatial(response, payload, cause);
                default:
                    console.warn(`[SceneSystem] unknown response system "${response.system}" — skipping (fail safely)`);
                    return false;
            }
        } catch (err) {
            console.warn('[SceneSystem] response dispatch threw — skipping safely, never crashing the Scene', response, err);
            return false;
        }
    }

    _dispatchLight(response, payload, cause) {
        if (!this.lightSystem) return false;
        if (response.effect !== 'lightning-flash') {
            console.warn(`[SceneSystem] unknown light effect "${response.effect}" — skipping (fail safely)`);
            return false;
        }
        const intensityScale = Number.isFinite(payload.intensity) ? payload.intensity : 1;
        const baseIntensity = Number.isFinite(response.params?.intensity) ? response.params.intensity : 1.6;
        this.lightSystem.fireLightning({ ...response.params, intensity: baseIntensity * intensityScale, cause });
        return true;
    }

    _dispatchParticles(response, payload, cause) {
        if (!this.particleSystem) return false;
        const position = this._resolvePosition(response);
        if (!position) {
            console.warn('[SceneSystem] particles response could not resolve a position (missing position/positionEntity) — skipping (fail safely)', response);
            return false;
        }
        const runtimeId = this.particleSystem.triggerBurst(response.effect, {
            position,
            depth: response.params?.depth,
            cause,
            sourceEntityId: response.positionEntity ?? null,
        });
        return runtimeId !== null;
    }

    _dispatchMotion(response, payload, cause) {
        if (!this.presentationSystem) return false;
        const targets = this._resolveTargets(response);
        if (targets.length === 0) {
            console.warn('[SceneSystem] motion response resolved zero targets (missing targetId/targetTag, or tag matched nothing) — skipping (fail safely)', response);
            return false;
        }
        for (const entityId of targets) {
            if (response.responseName) this.presentationSystem.fireResponse(entityId, response.responseName, { cause });
            else if (response.motionClip) this.presentationSystem.playMotion(entityId, response.motionClip, {
                slot: response.slot ?? 'transient',
                // Presentation has always owned the small "hold the final
                // sampled value" option. Scene now preserves that authored
                // instruction when conducting a Motion response instead of
                // silently dropping it. This is still presentation-only:
                // it never commits the sampled offset into World position.
                hold: response.hold === true,
                resume: response.resume === true,
            });
        }
        return true;
    }

    _dispatchSpatial(response, payload, cause) {
        if (!this.spatialCommitSystem) return false;
        const targets = this._resolveTargets(response);
        if (targets.length === 0) return false;
        switch (response.effect) {
            case 'commit-motion-translation':
                return this.spatialCommitSystem.commitPresentedTranslation(targets, {
                    slot: response.slot ?? 'ambient',
                    pause: response.pause !== false,
                    cause,
                }) !== null;
            case 'commit-motion-spatial':
                return this.spatialCommitSystem.commitPresentedSpatial(targets, {
                    slot: response.slot ?? 'ambient',
                    pause: response.pause !== false,
                    cause,
                }) !== null;
            case 'establish-translation-follow':
                return this.spatialCommitSystem.establishTranslationFollow(targets, {
                    carrierId: response.carrierId,
                    slot: response.slot ?? 'ambient',
                    cause,
                }) !== null;
            case 'release-translation-follow':
                return this.spatialCommitSystem.releaseTranslationFollow(targets, {
                    cause,
                    commit: response.commit !== false,
                }) !== null;
            default:
                console.warn(`[SceneSystem] unknown spatial effect "${response.effect}" — skipping safely`, response);
                return false;
        }
    }

    _dispatchManaic(response, payload, cause) {
        if (!this.manaicSystem) return false;
        const position = this._resolvePosition(response);
        if (!position) {
            console.warn('[SceneSystem] Manaic response could not resolve a position — skipping safely', response);
            return false;
        }
        const authoredMagnitude = Number.isFinite(response.params?.magnitude) ? response.params.magnitude : 0.6;
        const intensityScale = Number.isFinite(payload.intensity) ? payload.intensity : 1;
        return !!this.manaicSystem.triggerImpulse({
            position,
            direction: response.params?.direction ?? { x: 0, y: -1 },
            magnitude: authoredMagnitude * intensityScale,
            profileId: response.effect ?? response.params?.profileId ?? null,
            sourceEvent: cause,
            sourceId: response.positionEntity ?? null,
        });
    }

    _dispatchSurface(response, payload, cause) {
        if (!this.reflectionSystem) return false;
        const surfaceId = response.targetId ?? this._resolveTargets(response)[0] ?? null;
        if (!surfaceId) {
            console.warn('[SceneSystem] surface response could not resolve a target Surface (missing targetId/targetTag) — skipping (fail safely)', response);
            return false;
        }
        return this.reflectionSystem.triggerDisturbance(surfaceId, { ...response.params, cause });
    }

    /**
     * Cyclops Audio: `response.effect` names a registered AudioEffect id
     * (a layered occurrence, e.g. `'thunder'`) or a plain AudioDefinition
     * id — AudioSystem.trigger() resolves either uniformly (see that file).
     * Every voice this dispatches is tagged `owner: this.instance`, so
     * exit()/reset() cleans it up precisely (spec section 136) — this is
     * the ONE place Scene ever calls into AudioSystem for a per-event
     * response; Scene never computes gain/pan/scheduling itself (Hard
     * Invariant "SCENE CONDUCTS. AUDIO PERFORMS.").
     */
    _dispatchAudio(response, payload, cause) {
        if (!this.audioSystem) return false;
        const id = response.effect ?? null;
        if (!id) {
            console.warn('[SceneSystem] audio response missing "effect" (an AudioEffect/AudioDefinition id) — skipping (fail safely)', response);
            return false;
        }
        const position = this._resolvePosition(response); // null is fine — a screen-space effect (e.g. Thunder) never needs one; a world-space one without a resolvable position degrades to neutral centre/full gain (see AudioSystem._applySpatialParams)
        const intensityScale = Number.isFinite(payload.intensity) ? payload.intensity : 1;
        const result = this.audioSystem.trigger(id, {
            position,
            positionEntityId: response.positionEntity ?? null,
            cause,
            owner: this.instance,
            gainScale: intensityScale,
        });
        return result !== null;
    }

    _resolvePosition(response) {
        if (response.position) return response.position;
        if (response.positionEntity) {
            const entity = this.world.getEntity(response.positionEntity);
            return entity ? { x: entity.position.x, y: entity.position.y } : null;
        }
        return null;
    }

    _resolveTargets(response) {
        if (response.targetId) return [response.targetId];
        if (response.targetTag) return this.world.entitiesWithTag(response.targetTag).map((e) => e.id);
        return [];
    }

    // ---- debug tooling (spec: F3 Scene panel, bounded event trace, Event
    // Response Inspector — all distinct from semantic Observation) ----------

    /** Compact per-frame summary for an F3-style panel. Never invented precision — every number here is a real, already-maintained counter. */
    getDebugState() {
        if (!this.instance) return { active: false };
        let bindingCount = 0;
        for (const list of this.instance.bindingsByEvent.values()) bindingCount += list.length;
        return {
            active: true,
            sceneId: this.instance.definition.id,
            state: this.instance.state,
            environmentId: this.instance.definition.environment?.id ?? null,
            bindingCount,
            eventsThisFrame: this._eventsThisFrame,
            lastDispatchTimeMs: this._lastDispatchTimeMs,
        };
    }

    /** The bounded debug event trace (spec: distinct from semantic Observation) — most recent first. */
    getRecentEvents(limit = EVENT_TRACE_SIZE) {
        return this._recentEvents.slice(-limit).reverse();
    }

    /** "Event Response Inspector": what is `eventName` bound to right now, without firing it. */
    inspectBinding(eventName) {
        if (!this.instance) return [];
        const bindings = this.instance.bindingsByEvent.get(eventName) ?? [];
        return bindings.map((binding) => ({
            event: binding.event,
            cooldownMs: binding.cooldownMs,
            responses: binding.responses.map((r) => ({
                system: r.system,
                effect: r.effect ?? r.responseName ?? r.motionClip ?? null,
                target: r.targetId ?? r.targetTag ?? r.positionEntity ?? null,
                carrierId: r.carrierId ?? null,
            })),
        }));
    }

    /** Every event name currently bound to something, for debug listing. */
    listBoundEvents() {
        return this.instance ? [...this.instance.bindingsByEvent.keys()] : [];
    }

    _recordTrace(eventName, outcome, dispatched = []) {
        this._recentEvents.push({
            t: performance.now(),
            event: eventName,
            outcome,
            responses: dispatched.map((d) => `${d.system}:${d.effect ?? '?'}${d.ok ? '' : ' (failed)'}`),
        });
        if (this._recentEvents.length > EVENT_TRACE_SIZE) this._recentEvents.shift();
    }
}

// Deferred import (see _resolveDefinition) — a plain function reference kept
// out of the class body so SceneSystem.js and SceneRegistry.js never need to
// know about each other beyond this one lookup, mirroring how ReflectionSystem
// imports getSurfaceDefinition directly; done as a late-bound import here only
// to keep this file readable top-to-bottom as "the runtime," not "the runtime
// plus its own registry."
import { getSceneDefinition } from './SceneRegistry.js';
function sceneRegistryLookup(id) {
    return getSceneDefinition(id);
}
