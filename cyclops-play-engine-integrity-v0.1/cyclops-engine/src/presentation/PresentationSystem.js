// PresentationSystem — the reactive presentation layer (v0.1.1).
//
// This is the evolution of v0.1.0's FeedbackSystem, generalized from "a
// few hardcoded ring/flash pulses" into the full architecture the
// v0.1.1 "Reactive Presentation Foundation" milestone asks for. Every
// guarantee FeedbackSystem made still holds here:
//   - instantiated beside rendering/input in main.js, NOT inside Engine —
//     World and ActionSystem still have no idea this exists (Rule: the
//     Renderer/presentation layer must never leak into simulation truth).
//   - driven by the RENDER clock (update(nowMs) called from GameLoop's
//     render callback), not the fixed simulation step — so an
//     acknowledgement can appear on the very next painted frame.
//   - bounded, lightweight response lists — never unbounded growth.
//   - the measured "Intent→acknowledged" latency the debug overlay shows.
//
// What's new for v0.1.1:
//   - A generic PresentationState per entity (scale/rotation/opacity/
//     brightness/shake-offset/tint/outlines) computed by the pure
//     PresentationState.computeState(), not ad-hoc per-kind logic here.
//   - Content-declared `presentation.responses` (see src/content/entities.js)
//     can override any response's visuals AND its semantic meaning.
//   - A raw "press" reaction fires the instant input lands on an entity —
//     BEFORE intent is even formed, let alone validated — satisfying
//     "immediate visual acknowledgement must not wait for gameplay
//     resolution" (spec section 8) as literally as possible.
//   - Every meaningful response also emits its "semantic twin" through
//     ObservationSystem: ONE structured, compact observation per event,
//     never one per animation frame (see ObservationSystem.js).
//
// What every trigger means, generically (content gives them their look,
// this file never branches on entity.type):
//   hover         sustained  — pointer is over this entity
//   press         transient  — this entity was just pressed (any button)
//   acknowledge   transient  — an intent was just formed targeting this
//                              entity (or, for a move, a world position)
//   targeted      sustained  — this entity is the target of the actor's
//                              current action (from the moment it's
//                              selected, even while still approaching)
//   actionActive  sustained  — the actor is actively performing an
//                              interaction on this entity right now
//   actionStarted transient  — the interaction's active phase just began
//   actionCompleted/Cancelled/Failed  transient — how the action ended
//   stateChanged  transient  — this entity's AUTHORITATIVE state changed
//                              (Tree -> DEPLETED, Door -> OPEN, ...) —
//                              the presentation reaction to world truth,
//                              not the truth itself (see README section
//                              "Simulation state vs presentation state").
//   visualJump    transient  — a presentation-only rise-and-fall in
//                              apparent height (Cyclops Depth). Fired
//                              directly via fireResponse(), not from a
//                              gameplay event — see DepthSystem.js.
//   occlusionFade sustained  — this entity is currently obscuring the
//                              focus actor and is dimmed for readability
//                              (Cyclops Depth's reactive occlusion).
//                              Decided every frame by DepthSystem.js via
//                              setReactiveResponse(), not by an event here.

import { computeState, resolveResponseDefinition } from './PresentationState.js?v=direct-interaction-v2-1';
import { sampleMotionClip, sampledToVisual, isClipFinished } from '../motion/MotionClip.js';
import { getMotionClip } from '../motion/MotionClipRegistry.js?v=production-authoring-1';

const MAX_TIMED_PER_KEY = 4; // bounded — presentation must stay lightweight, see spec section 18

// Cyclops Motion gives every entity two established base slots — deliberately
// bounded, not a full blend stack (spec Part Q: "For v0.1 one primary clip
// plus existing Presentation feedback is sufficient", Part R: motion must
// not accumulate unboundedly):
//   ambient   — a continuous/looping clip (idle sway, a torch flicker).
//               Set once, plays until explicitly stopped or replaced.
//   transient — a one-shot reactive clip (an impact), normally started by
//               a response's `visual.motionClip` and cleaned up
//               automatically once it finishes (see `update()` below).
// Starting a new clip in a slot REPLACES whatever was already playing
// there — no accumulation, no abandoned instances (Part R).
// Eye Semantic Performance adds only three namespaced conflict slots after
// production use earned simultaneous LOOK/BLINK/PUPIL expression. Those slots
// obey the same replacement/cleanup rules and do not form a general layer
// stack.
const BASE_MOTION_SLOTS = ['ambient', 'transient'];
const isMotionSlot = (slot) => BASE_MOTION_SLOTS.includes(slot) || /^eye:(look|blink|pupil)$/.test(slot);

export class PresentationSystem {
    constructor(eventBus, observationSystem, world) {
        this.world = world;
        this.observationSystem = observationSystem;

        // Cyclops Particles (this milestone): OPTIONAL runtime-assigned
        // collaborator references, set once by the composition root
        // (main.js/PlayMode.js) AFTER both systems exist — plain properties,
        // not constructor params, specifically to avoid a circular module
        // import (ParticleSystem already needs to read PresentationSystem's
        // getState/getActiveMotion; PresentationSystem must not need to
        // import ParticleSystem/LightSystem back). Left null, every
        // particle/light-flash orchestration call below is a no-op via
        // optional chaining — exactly like `lightSystem` already is for
        // CanvasRenderer (a missing collaborator is never a crash).
        this.particleSystem = null;
        this.lightSystem = null;
        // Cyclops Surface / Reflection (this milestone): same optional,
        // post-construction collaborator pattern as particleSystem/
        // lightSystem above — set once by the composition root after both
        // systems exist. A response's `visual.surfaceDisturbance` (a
        // ripple trigger) is a no-op when this is null, never a crash.
        this.reflectionSystem = null;
        // Cyclops Audio (this milestone): same optional, post-construction
        // collaborator pattern as particleSystem/lightSystem/reflectionSystem
        // above — set once by the composition root after both systems
        // exist. A response's `visual.audio` (an AudioDefinition/AudioEffect
        // id — see src/audio/AudioRegistry.js) is a no-op when this is null,
        // never a crash (spec: "Audio may fail. Play may not.").
        this.audioSystem = null;

        /** @type {Map<string, Map<string, {definition:object, sustained:true}>>} entityId -> name -> entry */
        this._sustained = new Map();
        /** @type {Map<string, {definition:object, sustained:false, startedAt:number, durationMs:number, direction:number}[]>} */
        this._timed = new Map();
        /** @type {{position:{x:number,y:number}, definition:object, startedAt:number, durationMs:number}[]} */
        this._positional = [];

        /** @type {Map<string, Record<string, {clip:object,startedAt:number,hold?:boolean}>>} */
        this._motion = new Map();

        // SpatialCommitSystem's one earned runtime relationship seam:
        // resolved TRANSLATION contributions only. Presentation does not
        // know what a carrier, cargo, pickup or handoff means; it merely
        // composes a named source's already-resolved offset with every
        // other Presentation entry. The relationship itself and all World
        // commits remain owned by SpatialCommitSystem.
        /** @type {Map<string, Map<string, {x:number,y:number}>>} entityId -> sourceId -> translation */
        this._spatialTranslation = new Map();

        // Cyclops Light (src/presentation/LightSystem.js): entityId -> this
        // frame's array of per-light colour-influence fragments currently
        // reaching this entity. Recomputed WHOLESALE every LightSystem tick
        // (see setLightInfluences below) — unlike `_sustained`/`_timed`,
        // there is no on/off event to react to here, just "what's the
        // current set of lights reaching me right now." Each fragment
        // becomes its own synthetic entry (see `_lightEntries`), so the
        // EXISTING `colorInfluenceFragments` composition loop in
        // PresentationState.computeState() is what actually sums them —
        // multiple overlapping lights compose, never last-light-wins.
        this._light = new Map();

        // Measurable, per Rule Zero: real milliseconds from "intent set" to
        // "first rendered frame carrying the acknowledgement."
        this._pendingAcknowledgeSince = null;
        this.lastAcknowledgeLatencyMs = null;

        eventBus.on('input:hover', (p) => this._onHoverChanged(p));
        eventBus.on('input:pressed', (p) => this._onPressed(p));
        eventBus.on('intent:changed', (p) => this._onIntentChanged(p));
        eventBus.on('action:started', (p) => this._onActionStarted(p));
        eventBus.on('action:completed', (p) => this._onActionEnded(p, 'actionCompleted'));
        eventBus.on('action:cancelled', (p) => this._onActionEnded(p, 'actionCancelled'));
        eventBus.on('action:failed', (p) => this._onActionEnded(p, 'actionFailed'));
        eventBus.on('entity:stateChanged', (p) => this._onStateChanged(p));
    }

    // ---- event handlers: EVENT-driven (this is the only place responses
    // are triggered or observations emitted — never from update()) --------

    _onHoverChanged({ entityId, previousEntityId }) {
        if (previousEntityId) this._setSustained(previousEntityId, 'hover', false);
        if (entityId) {
            this._setSustained(entityId, 'hover', true);
            this._observe({ category: 'input', type: 'hover', entityId });
        }
    }

    _onPressed({ entityId, button }) {
        this._triggerTimed(entityId, 'press');
        this._observe({ category: 'input', type: 'press', entityId, button });
        this._emitPresentationTwin(entityId, 'press', { cause: 'input' });
    }

    _onIntentChanged({ intent }) {
        // Immediate acknowledgement of INTENT — fires whether or not the
        // interaction turns out to be valid, in range, or ever completes.
        if (intent.type === 'interact' && intent.targetId) {
            this._triggerTimed(intent.targetId, 'acknowledge');
            this._observe({ category: 'interaction', type: 'acknowledge', entityId: intent.targetId, interactionId: intent.interactionId });
        } else if (intent.type === 'move' && intent.position) {
            this._triggerPositional(intent.position, 'acknowledge');
            this._observe({ category: 'interaction', type: 'move', position: intent.position });
        }
        this._pendingAcknowledgeSince = performance.now();
    }

    _onActionStarted({ targetId, interactionId, actorId, state }) {
        this._setSustained(targetId, 'targeted', true);
        this._observe({ category: 'action', type: 'started', entityId: targetId, interactionId, actorId, state });
        if (state === 'ACTIVE') {
            this._setSustained(targetId, 'actionActive', true);
            this._triggerTimed(targetId, 'actionStarted');
            this._emitPresentationTwin(targetId, 'actionStarted', { cause: interactionId });
        }
    }

    _onActionEnded({ targetId, interactionId, actorId, reason }, pulseName) {
        if (!targetId) return;
        this._setSustained(targetId, 'targeted', false);
        this._setSustained(targetId, 'actionActive', false);
        this._triggerTimed(targetId, pulseName);
        const eventType = pulseName === 'actionCompleted' ? 'completed' : pulseName === 'actionCancelled' ? 'cancelled' : 'failed';
        this._observe({ category: 'action', type: eventType, entityId: targetId, interactionId, actorId, reason });
        this._emitPresentationTwin(targetId, pulseName, { cause: interactionId ?? reason });
    }

    _onStateChanged({ entityId, previous, next }) {
        this._triggerTimed(entityId, 'stateChanged');
        this._observe({ category: 'world', type: 'stateChanged', entityId, previous, next });
        this._emitPresentationTwin(entityId, 'stateChanged', { cause: next });
    }

    // ---- public triggering API ------------------------------------------
    //
    // Everything above this point reacts to Cyclops Engine's OWN gameplay
    // events. These three methods are the same underlying mechanism, opened
    // up for any other caller that has something meaningful happen to an
    // entity and wants it to look and be observed like one — Cyclops Map's
    // editor tools (select/place/delete/invalid-placement — spec sections
    // 20/21) are the first to use them, so that a creation tool built on
    // Cyclops Engine doesn't need a second, parallel presentation system to
    // get the same "every visible property is live, every meaningful
    // response has a semantic twin" guarantee. A future runtime system is
    // equally free to call these instead of going through an event.

    /** Turn a sustained response on/off directly (e.g. an editor selection ring). */
    setResponseActive(entityId, name, active) {
        this._setSustained(entityId, name, !!active);
    }

    /**
     * Like `setResponseActive`, but for a caller that re-decides its on/off
     * state every frame from world geometry (Cyclops Depth's reactive
     * occlusion is the first: see DepthSystem.js) rather than from a
     * discrete event. Emits the semantic twin exactly once, on the
     * transition INTO "on" — never while merely held (that would be
     * per-frame narration, exactly what spec section 15/21 forbids), and
     * never on the transition back off (there's no meaningful "un-event"
     * here; the response simply stops being visually active).
     */
    setReactiveResponse(entityId, name, active, { cause = null } = {}) {
        const wasActive = this._sustained.get(entityId)?.has(name) ?? false;
        this._setSustained(entityId, name, !!active);
        if (active && !wasActive) this._emitPresentationTwin(entityId, name, { cause });
    }

    /** Fire a one-shot transient response (+ its semantic twin) directly. */
    fireResponse(entityId, name, { cause = null } = {}) {
        this._triggerTimed(entityId, name);
        this._emitPresentationTwin(entityId, name, { cause });
    }

    /**
     * Remove one named response without disturbing unrelated Presentation
     * state. Earned by a short decaying product response that must replace,
     * rather than stack under rapid input. This clears only Presentation's
     * sustained/timed entry; it does not attempt to reverse already-dispatched
     * particle, audio, light-flash or Motion side effects.
     */
    clearResponse(entityId, name) {
        if (!entityId || !name) return false;
        const wasSustained = this._sustained.get(entityId)?.has(name) ?? false;
        this._setSustained(entityId, name, false);
        const timed = this._timed.get(entityId);
        if (!timed) return wasSustained;
        const remaining = timed.filter((entry) => entry.name !== name);
        const removed = remaining.length !== timed.length;
        if (remaining.length) this._timed.set(entityId, remaining);
        else this._timed.delete(entityId);
        return wasSustained || removed;
    }

    /** Fire a one-shot transient response at a world position with no entity — e.g. feedback for a just-deleted entity. */
    firePositionalResponse(position, name) {
        this._triggerPositional(position, name);
    }

    /**
     * Start (or replace) a MotionClip in one of an entity's bounded motion
     * conflict slots. The established ambient/transient slots remain; the
     * optional Eye semantic performer adds only its three earned channel
     * slots so LOOK and PUPIL can coexist on the same ordinary entity.
     * `clipOrId` is either an actual clip object (a caller — e.g. a
     * tool preview — that already has one in hand) or a string id resolved
     * through MotionClipRegistry (the normal runtime path: content
     * declares `visual.motionClip: 'willow-sway'`). Replacing whatever was
     * already in the slot is intentional — Part R: no accumulation of
     * abandoned instances under rapid re-triggering.
     */
    playMotion(entityId, clipOrId, { slot = 'transient', startedAt = performance.now(), hold = false, resume = false } = {}) {
        if (!entityId || !isMotionSlot(slot)) return false;
        const clip = typeof clipOrId === 'string' ? getMotionClip(clipOrId) : clipOrId;
        if (!clip) return false;
        let entry = this._motion.get(entityId);
        if (!entry) { entry = {}; this._motion.set(entityId, entry); }
        const current = entry[slot];
        if (resume && current?.clip?.id === clip.id && Number.isFinite(current.pausedAtMs)) {
            current.startedAt = startedAt - current.pausedAtMs;
            current.pausedAtMs = null;
            current.hold = !!hold;
            return true;
        }
        entry[slot] = {
            clip,
            startedAt,
            hold: !!hold,
            pausedAtMs: null,
            committedTranslation: { x: 0, y: 0 },
            committedRotation: 0,
        };
        return true;
    }

    /** Stop whatever is playing in one slot (or every slot if omitted). */
    stopMotion(entityId, slot = null) {
        const entry = this._motion.get(entityId);
        if (!entry) return;
        if (slot) delete entry[slot];
        else this._motion.delete(entityId);
        if (slot && Object.keys(entry).length === 0) this._motion.delete(entityId);
    }

    /** The clip + playhead time currently in a slot, for debug/preview inspection (Part G). */
    getActiveMotion(entityId, slot) {
        const entry = this._motion.get(entityId)?.[slot];
        if (!entry) return null;
        return {
            clip: entry.clip,
            timeMs: this._motionElapsed(entry, performance.now()),
            paused: Number.isFinite(entry.pausedAtMs),
        };
    }

    /** Read one slot's relative translation only; no World mutation. */
    getMotionTranslation(entityId, slot, nowMs = performance.now()) {
        const entry = this._motion.get(entityId)?.[slot];
        if (!entry) return null;
        const timeMs = this._motionElapsed(entry, nowMs);
        const visual = sampledToVisual(sampleMotionClip(entry.clip, timeMs));
        const committed = entry.committedTranslation ?? { x: 0, y: 0 };
        return {
            clipId: entry.clip.id,
            timeMs,
            offsetX: (visual.offsetX ?? 0) - committed.x,
            offsetY: (visual.offsetY ?? 0) - committed.y,
            paused: Number.isFinite(entry.pausedAtMs),
        };
    }

    /**
     * Rebase one slot's currently visible translation to zero and optionally
     * pause its existing playhead. SpatialCommitSystem is the only runtime
     * owner that turns the returned delta into World truth.
     */
    rebaseMotionTranslation(entityId, slot, { nowMs = performance.now(), pause = true } = {}) {
        const entry = this._motion.get(entityId)?.[slot];
        if (!entry) return null;
        const relative = this.getMotionTranslation(entityId, slot, nowMs);
        const raw = sampledToVisual(sampleMotionClip(entry.clip, relative.timeMs));
        entry.committedTranslation = { x: raw.offsetX ?? 0, y: raw.offsetY ?? 0 };
        if (pause) entry.pausedAtMs = relative.timeMs;
        return relative;
    }

    /** Read one slot's relative planar rotation only; no World mutation. */
    getMotionOrientation(entityId, slot, nowMs = performance.now()) {
        const entry = this._motion.get(entityId)?.[slot];
        if (!entry) return null;
        const timeMs = this._motionElapsed(entry, nowMs);
        const visual = sampledToVisual(sampleMotionClip(entry.clip, timeMs));
        return {
            clipId: entry.clip.id,
            timeMs,
            rotation: (visual.rotation ?? 0) - (entry.committedRotation ?? 0),
            paused: Number.isFinite(entry.pausedAtMs),
        };
    }

    /**
     * Rebase one slot's visible planar rotation to zero. SpatialCommitSystem
     * alone may turn the returned delta into authoritative World orientation.
     */
    rebaseMotionOrientation(entityId, slot, { nowMs = performance.now(), pause = true } = {}) {
        const entry = this._motion.get(entityId)?.[slot];
        if (!entry) return null;
        const relative = this.getMotionOrientation(entityId, slot, nowMs);
        const raw = sampledToVisual(sampleMotionClip(entry.clip, relative.timeMs));
        entry.committedRotation = raw.rotation ?? 0;
        if (pause) entry.pausedAtMs = relative.timeMs;
        return relative;
    }

    /** Set/replace one transient, resolved spatial translation contribution. */
    setSpatialTranslation(entityId, sourceId, translation) {
        if (!entityId || !sourceId) return false;
        const x = Number.isFinite(translation?.x) ? translation.x : 0;
        const y = Number.isFinite(translation?.y) ? translation.y : 0;
        let sources = this._spatialTranslation.get(entityId);
        if (!sources) {
            sources = new Map();
            this._spatialTranslation.set(entityId, sources);
        }
        sources.set(sourceId, { x, y });
        return true;
    }

    /** Remove only one relationship contribution, never unrelated expression. */
    clearSpatialTranslation(entityId, sourceId) {
        const sources = this._spatialTranslation.get(entityId);
        if (!sources) return false;
        const removed = sources.delete(sourceId);
        if (sources.size === 0) this._spatialTranslation.delete(entityId);
        return removed;
    }

    /** Inspect the resolved contribution without exposing mutable state. */
    getSpatialTranslation(entityId, sourceId = null) {
        const sources = this._spatialTranslation.get(entityId);
        if (!sources) return sourceId ? null : { x: 0, y: 0 };
        if (sourceId) {
            const value = sources.get(sourceId);
            return value ? { ...value } : null;
        }
        let x = 0;
        let y = 0;
        for (const value of sources.values()) {
            x += value.x;
            y += value.y;
        }
        return { x, y };
    }

    /**
     * Cyclops Light: replace WHOLESALE the set of colour-influence
     * fragments currently reaching `entityId` from any active light this
     * frame (see LightSystem.update()). Called once per entity per
     * LightSystem tick — never accumulates across frames (Part R's "no
     * runaway accumulation" discipline applies here too), and an empty
     * array simply removes the entry rather than leaving stale zero-strength
     * fragments sitting around.
     * @param {string} entityId
     * @param {(object|string)[]} fragments already-scaled Infinite Colour influence fragments, one per contributing light
     */
    setLightInfluences(entityId, fragments) {
        if (!entityId) return;
        if (!fragments || fragments.length === 0) this._light.delete(entityId);
        else this._light.set(entityId, fragments);
    }

    /**
     * Drop every active response. Used by Cyclops Map when swapping in a
     * freshly loaded World (see src/map/main.js) — that World's entity ids
     * share nothing with whatever this instance was tracking a moment ago,
     * so old entries would otherwise sit here inert (bounded, one-time, but
     * pointless) rather than simply being gone.
     */
    reset() {
        this._sustained.clear();
        this._timed.clear();
        this._positional = [];
        this._motion.clear();
        this._spatialTranslation.clear();
        this._light.clear();
        this._pendingAcknowledgeSince = null;
    }

    // ---- triggering ---------------------------------------------------------

    _setSustained(entityId, name, on) {
        if (!entityId) return;
        let map = this._sustained.get(entityId);
        if (on) {
            if (!map) { map = new Map(); this._sustained.set(entityId, map); }
            const definition = resolveResponseDefinition(this.world.getEntity(entityId), name);
            if (definition) map.set(name, { definition, sustained: true });
        } else if (map) {
            map.delete(name);
            if (map.size === 0) this._sustained.delete(entityId);
        }
    }

    _triggerTimed(entityId, name) {
        if (!entityId) return;
        const definition = resolveResponseDefinition(this.world.getEntity(entityId), name);
        if (!definition) return;
        let list = this._timed.get(entityId);
        if (!list) { list = []; this._timed.set(entityId, list); }
        list.push({
            name,
            definition,
            sustained: false,
            startedAt: performance.now(),
            durationMs: definition.durationMs ?? 300,
            direction: Math.random() < 0.5 ? -1 : 1,
        });
        if (list.length > MAX_TIMED_PER_KEY) list.shift(); // bounded — never grows without limit

        // Motion+Presentation (spec Part "Motion+Presentation Responses"):
        // a response may declare `visual.motionClip` to trigger a richer,
        // keyframed expression of itself instead of (or alongside) the
        // plain scale/tint pulse above. This does NOT replace
        // PresentationSystem as the orchestration layer — it just also
        // starts a transient MotionClip, in the same bounded slot every
        // transient response already shares.
        if (definition.visual?.motionClip) this.playMotion(entityId, definition.visual.motionClip, { slot: 'transient' });

        // Cyclops Particles (this milestone): a response may declare
        // `visual.particles` (an EmitterDefinition id — see
        // src/particles/EmitterRegistry.js) to fire a one-shot burst at
        // this entity's current position, and/or `visual.lightFlash` (the
        // same fireLightning() options object the 'L' test keybinding
        // already uses) for a layered Light pulse — one meaningful event
        // producing particle + Light expression together (spec's "Light +
        // Particle Event" test). Neither call passes `observationSystem`
        // here: `_emitPresentationTwin` below is what emits the ONE
        // semantic twin for this whole trigger (see its `particles`/
        // `lightFlash` fields) — calling fireLightning's own
        // observationSystem path here too would double-emit.
        if (definition.visual?.particles) {
            const entity = this.world?.getEntity(entityId);
            if (entity) {
                this.particleSystem?.triggerBurst(definition.visual.particles, {
                    position: { x: entity.position.x, y: entity.position.y },
                    depth: entity.components.presentation?.responses?.depthPlacement?.visual?.depth,
                    cause: name,
                    sourceEntityId: entityId,
                });
            }
        }
        if (definition.visual?.lightFlash) this.lightSystem?.fireLightning({ ...definition.visual.lightFlash, cause: name });

        // Cyclops Surface / Reflection (this milestone): a response may
        // declare `visual.surfaceDisturbance: { surfaceId, radius?,
        // strength?, durationMs? }` to trigger a bounded ripple on a named
        // Surface instance — the generic "meaningful event -> Surface
        // response" seam (spec: this file/content decides WHAT triggers a
        // disturbance; ReflectionSystem only ever expresses it). No
        // `observationSystem` is passed here, for the exact same reason
        // particles/lightFlash don't above: `_emitPresentationTwin` below
        // is the ONE semantic twin for this whole trigger.
        if (definition.visual?.surfaceDisturbance) {
            const { surfaceId, ...rippleOptions } = definition.visual.surfaceDisturbance;
            this.reflectionSystem?.triggerDisturbance(surfaceId, { ...rippleOptions, cause: name });
        }

        // Cyclops Audio (this milestone): a response may declare
        // `visual.audio` (a plain AudioDefinition/AudioEffect id string —
        // the exact same "id-based orchestration instruction" treatment
        // `particles`/`motionClip` already get, never a renderable numeric
        // property PresentationState.computeState() needs to know about) to
        // fire ONE local, non-Scene-owned sound (owner: null — see
        // AudioSystem.js's ownership section) at this entity's current
        // position. This is LOCAL expression (spec section 24: "Not all
        // sound belongs at Scene level... Tree Chop impact is local
        // interaction/presentation expression") — a sibling of the SAME
        // trigger that already fires Motion/Particles/Light above, never
        // routed through Scene. No `observationSystem` is passed here for
        // the same reason particles/lightFlash/surfaceDisturbance don't:
        // `_emitPresentationTwin` below is the ONE semantic twin for this
        // whole trigger (spec section 34: "do not emit a second semantic
        // event merely because Audio played").
        if (definition.visual?.audio) {
            const entity = this.world?.getEntity(entityId);
            if (entity) {
                this.audioSystem?.trigger(definition.visual.audio, {
                    position: { x: entity.position.x, y: entity.position.y },
                    positionEntityId: entityId,
                    cause: name,
                    owner: null,
                });
            }
        }
    }

    _triggerPositional(position, name) {
        // Positional (non-entity) feedback has no content to override — an
        // acknowledgement ripple on open ground is always the plain engine default.
        const definition = resolveResponseDefinition(undefined, name);
        if (!definition) return;
        this._positional.push({ position: { x: position.x, y: position.y }, definition, startedAt: performance.now(), durationMs: definition.durationMs ?? 300 });
        if (this._positional.length > MAX_TIMED_PER_KEY) this._positional.shift();
    }

    /** Emit the semantic twin for a resolved response — compact, structured, ONE event. */
    _emitPresentationTwin(entityId, responseName, { cause }) {
        const definition = resolveResponseDefinition(this.world.getEntity(entityId), responseName);
        if (!definition) return;
        const intensity = definition.visual?.shake
            ? Math.min(1, definition.visual.shake / 10)
            : definition.visual?.tintAlpha ?? null;
        const observation = {
            category: 'presentation',
            type: 'presentation.response',
            entityId,
            response: definition.semantic?.meaning ?? responseName,
            cause: cause ?? null,
            intensity,
            durationMs: definition.durationMs ?? null,
        };
        // Cyclops Depth's semantic twins carry their own peak value (spec
        // section 15's worked example: `peakElevation: 30`) — derived
        // generically from whatever the response definition declares, the
        // same way `intensity` above is derived from shake/tint, never
        // hardcoded to a specific response name.
        if (definition.visual?.elevation != null) observation.peakElevation = definition.visual.elevation;
        if (definition.visual?.depth != null) observation.peakDepth = definition.visual.depth;
        // Motion+Semantic Twin (spec): the observer gets ONE compact field
        // naming which clip is expressing this response, never a
        // per-keyframe stream — the twelve rendered frames of a Tree
        // impact clip must never each emit their own "rotation changed"/
        // "scale changed" observation.
        if (definition.visual?.motionClip) observation.motion = definition.visual.motionClip;
        // Cyclops Particles: name WHICH particle effect fired, and whether
        // a Light flash accompanied it — one compact field each, never a
        // per-particle stream and never a second observation for the
        // lightFlash half of the same trigger (see _triggerTimed above).
        if (definition.visual?.particles) observation.particles = definition.visual.particles;
        if (definition.visual?.lightFlash) observation.lightFlash = true;
        if (definition.visual?.surfaceDisturbance) observation.surfaceDisturbance = definition.visual.surfaceDisturbance.surfaceId;
        // Cyclops Audio: name WHICH sound expressed this response, one
        // compact field, never a second Observation (spec section 34/220 —
        // "the meaningful cause remains authoritative... audio playback is
        // expression").
        if (definition.visual?.audio) observation.audio = definition.visual.audio;
        this._observe(observation);
    }

    _observe(observation) {
        this.observationSystem.emit(observation);
    }

    // ---- per-frame update (RENDER clock, not sim step) ---------------------

    update(nowMs) {
        for (const [entityId, list] of this._timed) {
            const remaining = list.filter((entry) => nowMs - entry.startedAt < entry.durationMs);
            if (remaining.length === 0) this._timed.delete(entityId);
            else this._timed.set(entityId, remaining);
        }
        this._positional = this._positional.filter((entry) => nowMs - entry.startedAt < entry.durationMs);

        // Motion lifecycle (Part R): a non-looping clip that has finished
        // playing is COMPLETED — clean it up here rather than letting
        // finished-but-still-present clips accumulate under rapid
        // re-triggering ("spam-testing should not create unbounded active
        // clips"). A looping clip (ambient sway, typically) never
        // "finishes" on its own — isClipFinished() always says false for
        // those — so it simply keeps playing until stopMotion()/playMotion()
        // explicitly replaces it.
        for (const [entityId, slots] of this._motion) {
            for (const [slot, entry] of Object.entries(slots)) {
                if (entry && !entry.hold && !Number.isFinite(entry.pausedAtMs)
                    && isClipFinished(entry.clip, nowMs - entry.startedAt)) delete slots[slot];
            }
            if (Object.keys(slots).length === 0) this._motion.delete(entityId);
        }

        if (this._pendingAcknowledgeSince !== null) {
            this.lastAcknowledgeLatencyMs = nowMs - this._pendingAcknowledgeSince;
            this._pendingAcknowledgeSince = null;
        }
    }

    // ---- read side, for CanvasRenderer / DebugOverlay ------------------------

    /** Every entity's fully-resolved, renderer-ready PresentationState. */
    getState(entity, nowMs) {
        const base = entity.components.presentation?.base;
        const entries = this._activeEntries(entity.id, nowMs);
        const orientation = Number.isFinite(entity.orientation) ? entity.orientation : 0;
        const worldBase = orientation === 0
            ? base
            : { ...base, rotation: (base?.rotation ?? 0) + orientation };
        return computeState(worldBase, entries, nowMs);
    }

    /** Currently active response names, for debug inspection (e.g. ["hover", "targeted"]). */
    getActiveResponseNames(entityId) {
        const names = [];
        const sustainedMap = this._sustained.get(entityId);
        if (sustainedMap) names.push(...sustainedMap.keys());
        const timed = this._timed.get(entityId);
        if (timed) names.push(...timed.map((entry) => entry.name));
        return names;
    }

    _activeEntries(entityId, nowMs) {
        const entries = [];
        const sustainedMap = this._sustained.get(entityId);
        if (sustainedMap) for (const entry of sustainedMap.values()) entries.push(entry);
        const timed = this._timed.get(entityId);
        if (timed) entries.push(...timed);
        entries.push(...this._motionEntries(entityId, nowMs));
        entries.push(...this._spatialTranslationEntries(entityId));
        entries.push(...this._lightEntries(entityId));
        return entries;
    }

    _spatialTranslationEntries(entityId) {
        const sources = this._spatialTranslation.get(entityId);
        if (!sources) return [];
        return [...sources.entries()]
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([, value]) => ({
                definition: { visual: { offsetX: value.x, offsetY: value.y } },
                sustained: true,
            }));
    }

    /**
     * Turn this frame's per-light fragments (see setLightInfluences) into
     * synthetic, full-strength entries — the exact same trick
     * `_motionEntries` already uses for sampled Motion values. Each
     * fragment was already scaled by LightSystem (distance/depth/intensity
     * strength), so it contributes at `sustained: true` here; the actual
     * summing of possibly-several simultaneous lights happens where every
     * other colorInfluence source already gets summed — PresentationState's
     * `colorInfluenceFragments` composition, unchanged by Light's addition.
     */
    _lightEntries(entityId) {
        const fragments = this._light.get(entityId);
        if (!fragments) return [];
        return fragments.map((fragment) => ({ definition: { visual: { colorInfluence: fragment } }, sustained: true }));
    }

    /**
     * Sample whatever MotionClip(s) are currently playing for this entity
     * and fold each into a synthetic, `sustained: true` (full-strength)
     * entry — PresentationState.computeState() then combines them exactly
     * like any other active response, with no separate Motion code path.
     * `sustained: true` is correct here (not a decaying envelope): a
     * keyframe already encodes its own rise/fall shape moment to moment,
     * so the entry itself should always contribute at "full strength" —
     * the shape comes from re-sampling every frame as the playhead moves,
     * not from an envelope multiplying it.
     */
    _motionEntries(entityId, nowMs) {
        const slots = this._motion.get(entityId);
        if (!slots) return [];
        const entries = [];
        for (const slot of Object.keys(slots).sort()) {
            const entry = slots[slot];
            if (!entry) continue;
            const sampled = sampleMotionClip(entry.clip, this._motionElapsed(entry, nowMs));
            const visual = sampledToVisual(sampled);
            const committed = entry.committedTranslation ?? { x: 0, y: 0 };
            if (visual.offsetX !== undefined || committed.x !== 0) visual.offsetX = (visual.offsetX ?? 0) - committed.x;
            if (visual.offsetY !== undefined || committed.y !== 0) visual.offsetY = (visual.offsetY ?? 0) - committed.y;
            const committedRotation = entry.committedRotation ?? 0;
            if (visual.rotation !== undefined || committedRotation !== 0) visual.rotation = (visual.rotation ?? 0) - committedRotation;
            entries.push({ definition: { visual }, sustained: true });
        }
        return entries;
    }

    _motionElapsed(entry, nowMs) {
        return Number.isFinite(entry.pausedAtMs) ? entry.pausedAtMs : nowMs - entry.startedAt;
    }

    getPositionalRipples(nowMs) {
        return this._positional.map((entry) => ({
            position: entry.position,
            state: computeState(undefined, [entry], nowMs),
        }));
    }

    getBarColor(entity, isActive) {
        const definition = resolveResponseDefinition(entity, isActive ? 'actionBarActive' : 'actionBarMoving');
        return definition?.visual?.barColor ?? '#66bb6a';
    }

    /** Total active response count across every entity — a cheap, measurable size (spec section 20/18). */
    getActiveResponseCount() {
        let count = 0;
        for (const map of this._sustained.values()) count += map.size;
        for (const list of this._timed.values()) count += list.length;
        count += this._positional.length;
        return count;
    }

    /** Cyclops Light: how many entities currently have at least one active light fragment — a cheap, boundable size for the stress test (spec: "no runaway accumulation"). */
    getLitEntityCount() {
        return this._light.size;
    }
}
