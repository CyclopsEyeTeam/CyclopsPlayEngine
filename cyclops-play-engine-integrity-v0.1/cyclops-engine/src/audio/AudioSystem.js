// AudioSystem — Cyclops Audio v0.1 ("RESPONSIVE, LAYERED, SEMANTIC SOUND
// EXPRESSION").
//
// SOUND EXPRESSES AN OCCURRENCE. IT DOES NOT CREATE THE OCCURRENCE.
//
// Cyclops Audio is another EXPRESSION TRACK, sitting beside Motion/Infinite
// Colour/Depth/Light/Particles/Surface/Reflection — never gameplay
// authority, never Presentation's timing authority, never in the rendering
// critical path (spec sections 1-3). Every guarantee those systems already
// make, this file makes too:
//   - reads World/Presentation read-only, never writes World/Entity state.
//   - driven by the RENDER clock (update(nowMs) from the render loop), same
//     as LightSystem/ParticleSystem/ReflectionSystem/SceneSystem.
//   - every optional collaborator (world, presentationSystem) is exactly
//     that — optional; a missing one degrades a specific feature (Depth
//     influence needs presentationSystem; nothing else does) rather than
//     crashing.
//   - AUDIO MAY FAIL. PLAY MAY NOT (spec's own final principle): if the
//     browser has no Web Audio API, or AudioContext construction throws,
//     `this.available` becomes false and every public method below is a
//     safe no-op returning null/false — never a thrown error, never a
//     blocked Scene event, never a missing visual response (see spec
//     sections 66/104/117/201).
//
// DEFINITION vs VOICE (spec section 9/128, the same split every prior
// milestone made): AudioDefinition/AudioEffect (see those files) are
// authored data, resolved through AudioRegistry.js, NEVER mutated by
// anything in this file. A "Voice" (a plain internal record — never
// exported as authored data) is one CURRENT playback: its own GainNode/
// StereoPannerNode/BiquadFilterNode/AudioBufferSourceNode, created fresh
// per trigger and discarded on end/stop. Nothing here ever writes back into
// a Definition.
//
// LISTENER (spec section 50/51 — "document the choice, don't silently mix
// coordinate sources"): the listener position is a plain injected function
// (`getListenerPosition`), not a hardcoded Player reference — every
// composition root in this codebase passes `() => player.position` today
// (the same single-human-actor assumption DepthSystem's own
// `getFocusEntityId` already makes), but nothing here assumes that will
// always be true. BOTH distance attenuation and stereo pan are derived from
// this SAME position — never distance from one coordinate source and pan
// from another (the exact mixing spec section 50 warns against). Camera is
// never consulted: Camera is presentation-only framing (zoom/smoothing),
// and Audio spatialization must not change because the Camera reframed the
// same World (spec section 144).
//
// WORLD vs SCREEN (spec sections 39/41-43): a `space: 'world'` Definition
// gets distance attenuation + stereo pan + optional Depth influence, all
// computed here from the SAME position information Cyclops already owns
// (an entity's `.position`, or a plain `{x,y}`) — never a second,
// Audio-only coordinate system. A `space: 'screen'` Definition bypasses all
// of that: direct gain into its bus, full-centre pan, never affected by
// Player/Camera movement (spec section 142/143).
//
// AUDIO DEPTH vs WORLD DISTANCE (spec sections 45-47/140, a HARD
// boundary): `depthInfluence` is an OPTIONAL, SEPARATE, SECONDARY
// multiplier derived from an entity's existing Cyclops Depth presentation
// value (never gameplay Z, never invented here) — it always COMBINES with
// world distance, never replaces or is derived from it, and even at its
// strongest only ever produces a subtle reduction (see
// DEPTH_GAIN_REDUCTION_MAX/DEPTH_FILTER_MIN_HZ below). `visualDepth = -4`
// never "magically" becomes a specific filter cutoff on its own — see
// `_computeDepthFactor`.
//
// VOICE BUDGET (spec sections 71-76): one small global ceiling
// (GLOBAL_VOICE_LIMIT) plus each Definition's own `maxVoices`. Both use the
// SAME deterministic policy — reject the new sound unless an existing
// active voice has priority <= the new one, in which case steal the
// lowest-priority (ties: oldest) voice with a short fade — documented once
// here, in `_makeRoom`, never reimplemented per call site.
//
// SCHEDULING (spec sections 59-61/107-108): layered AudioEffect delays are
// scheduled via real `AudioContext.currentTime` arithmetic
// (`source.start(ctx.currentTime + delayMs/1000)`), never a forest of
// setTimeout calls. A source's own `.stop()` is spec-legal even before its
// scheduled start time arrives (it simply silences the still-pending
// start) — that's exactly the mechanism `stopAllForOwner` uses to cancel a
// dead Scene instance's not-yet-audible Thunder tail (spec sections
// 135/195: "Ownership beats schedule").
//
// OWNERSHIP (spec section 136/78/134): every voice records an `owner`
// token. Scene-triggered audio is tagged with the active SceneInstance;
// Scene's own exit()/reset() calls `stopAllForOwner(instance)` (see
// SceneSystem.js), stopping/cancelling exactly the voices Scene itself
// started — a local, non-Scene one-shot (Tree impact, Door, Water splash —
// see PresentationSystem.js) is tagged `owner: null` and is NEVER touched
// by a Scene lifecycle transition, because it was never Scene's to own.
//
// RANDOMNESS (spec section 16/172): every variant/pitch/volume roll goes
// through ONE seeded generator (see AudioAsset.js's createSeededRandom) —
// never a scattered Math.random() call — so a caller that constructs this
// with a fixed `randomSeed` gets exactly repeatable playback selection
// (used by the validation suite).

import { getAudioAsset, getAudioDefinition, getAudioEffect } from './AudioRegistry.js';
import { createSeededRandom, randomInRange, randomChoice } from './AudioAsset.js';

const GLOBAL_VOICE_LIMIT = 24; // spec section 73 — a sensible, documented, deterministic global safety ceiling
const EVENT_TRACE_SIZE = 24; // same bounded-ring-buffer discipline as SceneSystem/ObservationSystem
const STEAL_FADE_MS = 25; // spec section 75 — "avoid clicks where practical with tiny fade-outs"
const DEPTH_GAIN_REDUCTION_MAX = 0.35; // spec section 47/48 — "keep it subtle," never silence-by-depth alone
const DEPTH_FILTER_MIN_HZ = 900; // spec section 48 — "slightly lower cutoff," never underwater-everywhere
const DEPTH_CLAMP_UNITS = 200; // presentation-Depth units at which the subtle reduction above reaches its max

export class AudioSystem {
    /**
     * @param {{ world?:object, presentationSystem?:object, getListenerPosition?:()=>{x:number,y:number}, randomSeed?:number }} deps
     *   `world`/`presentationSystem` are OPTIONAL — same discipline as every
     *   other Cyclops presentation-domain system's collaborators. Missing
     *   `presentationSystem` simply means `depthInfluence` Definitions never
     *   apply their (already-optional) secondary reduction; nothing else is
     *   affected. `getListenerPosition` defaults to the World's origin —
     *   every real composition root overrides it with `() => player.position`.
     */
    constructor({ world = null, presentationSystem = null, getListenerPosition = null, randomSeed = Date.now() } = {}) {
        this.world = world;
        this.presentationSystem = presentationSystem;
        this.getListenerPosition = getListenerPosition ?? (() => ({ x: 0, y: 0 }));
        this._random = createSeededRandom(randomSeed);

        this._everResumed = false;
        this._bufferCache = new Map(); // assetId -> AudioBuffer (spec section 114)
        /** @type {Map<string, object>} voiceId -> voice record */
        this._voices = new Map();
        /** @type {Map<string, string>} loopKey -> voiceId, for loop-identity de-duplication (spec section 20) */
        this._activeLoopsByKey = new Map();
        /** @type {Map<string, number>} definitionId -> last-triggered performance.now() ms, for retriggerMs hygiene (spec section 76) */
        this._lastTriggeredAt = new Map();
        this._nextVoiceId = 1;
        this._nextEffectInstanceId = 1;

        this._voicesStartedThisFrame = 0;
        this._voicesRejectedThisFrame = 0;
        this._lastEventToScheduledMs = null;

        /** @type {{t:number, type:string, detail:string}[]} bounded, DEBUG-ONLY technical trace — distinct from semantic Observation (spec section 158/89/196) */
        this._recentEvents = [];

        this._muted = false;
        this._masterVolume = 0.85; // spec section 14: conservative headroom, never authored at max by default

        this._buildGraph();
        this._armUnlockListeners();
    }

    // ---- construction / lifecycle -------------------------------------------

    _buildGraph() {
        const Ctx = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
        if (!Ctx) {
            this.available = false;
            this.context = null;
            console.warn('[AudioSystem] Web Audio API unavailable in this environment — Cyclops Audio disabled, everything else continues (spec: "Audio may fail. Play may not.")');
            return;
        }
        try {
            this.context = new Ctx();
        } catch (err) {
            this.available = false;
            this.context = null;
            console.warn('[AudioSystem] AudioContext construction failed — Cyclops Audio disabled, everything else continues', err);
            return;
        }
        this.available = true;

        // ONE shared AudioContext, ONE small bus graph (spec sections 5/11/69):
        //   source -> (per-voice gain[/pan][/filter]) -> category bus gain -> master gain -> destination
        this.masterGain = this.context.createGain();
        this.masterGain.gain.value = this._masterVolume;
        this.masterGain.connect(this.context.destination);

        this._busGains = {
            sfx: this.context.createGain(),
            ambient: this.context.createGain(),
            music: this.context.createGain(),
        };
        for (const bus of Object.values(this._busGains)) {
            bus.gain.value = 1; // spec section 100 — a runtime-adjustable multiplier, authored volumes stay untouched
            bus.connect(this.masterGain);
        }
    }

    /**
     * Non-blocking browser-audio unlock (spec section 6): the very first
     * pointerdown/keydown/touchstart anywhere resumes the AudioContext, then
     * this listens for nothing further. No modal, no `preventDefault`, no
     * `await` in the handler itself — Rule Zero: this must never delay the
     * SAME gesture's ordinary input handling (spec section 104).
     */
    _armUnlockListeners() {
        if (!this.available) return;
        const tryUnlock = () => {
            if (this.context.state === 'suspended') {
                this.context.resume().catch(() => {}); // best-effort — a rejected resume() leaves state 'suspended', harmlessly retried by the next gesture
            }
            window.removeEventListener('pointerdown', tryUnlock, true);
            window.removeEventListener('keydown', tryUnlock, true);
            window.removeEventListener('touchstart', tryUnlock, true);
        };
        window.addEventListener('pointerdown', tryUnlock, true);
        window.addEventListener('keydown', tryUnlock, true);
        window.addEventListener('touchstart', tryUnlock, true);
        this._unlockListener = tryUnlock;
    }

    /** Explicit unlock hook for callers that already know they're inside a trusted user gesture (e.g. a test harness) — same effect as the automatic listener above, exposed directly rather than requiring a synthetic DOM event. */
    unlock() {
        if (!this.available) return false;
        if (this.context.state === 'suspended') this.context.resume().catch(() => {});
        return true;
    }

    /**
     * Tear down everything this instance owns — window listeners, every
     * active voice, and the AudioContext itself. A composition root that
     * rebuilds a fresh session (Cyclops Map's Play->Stop->Play, or Cyclops
     * Scene's own "R" full-World reset — see src/scene/main.js) constructs
     * a BRAND NEW AudioSystem each time, so the OLD one must fully release
     * its AudioContext here — otherwise repeated resets would accumulate
     * orphaned AudioContexts (most browsers cap how many can exist at once,
     * and every one left open keeps its campfire-style loops audible
     * forever). This is the audio-specific half of the exact same "nothing
     * to restore, everything Play built simply becomes garbage" discipline
     * PlayMode.stop() already applies to World/Engine/Presentation.
     */
    dispose() {
        if (this._unlockListener) {
            window.removeEventListener('pointerdown', this._unlockListener, true);
            window.removeEventListener('keydown', this._unlockListener, true);
            window.removeEventListener('touchstart', this._unlockListener, true);
        }
        this.stopAllForOwner(ALL_OWNERS);
        if (this.available && typeof this.context.close === 'function' && this.context.state !== 'closed') {
            this.context.close().catch(() => {}); // best-effort — a context that's already closing/closed simply rejects harmlessly
        }
        this.available = false;
    }

    // ---- public triggering API ----------------------------------------------

    /**
     * Fire an AudioEffect (a layered, scheduled composition — e.g. Thunder)
     * or a plain AudioDefinition (a single immediate one-shot) by id. This
     * is the ONE entry point Scene's `system: 'audio'` dispatch and
     * PresentationSystem's local `visual.audio` triggering both use.
     * @param {string} id a registered AudioEffect id or AudioDefinition id
     * @param {{position?:{x:number,y:number}, positionEntityId?:string, cause?:string, owner?:object|null, gainScale?:number}} [opts]
     * @returns {{scheduled:number}|null} null ONLY when `id` names nothing
     *   registered (an authoring error) — a recognized id that gets
     *   entirely voice-budget-rejected still returns `{scheduled:0}`,
     *   because the MEANINGFUL CAUSE was still legitimately expressed as
     *   "try to play this," same as spec section 101/102's "Audio quality
     *   may fall. Meaning may not."
     */
    trigger(id, opts = {}) {
        if (!this.available) return typeof id === 'string' && (getAudioEffect(id) || getAudioDefinition(id)) ? { scheduled: 0 } : null;
        const effect = getAudioEffect(id);
        if (effect) return this._triggerEffect(effect, opts);
        const definition = getAudioDefinition(id);
        if (definition) return this._triggerEffect({ id, layers: [{ definitionId: id, delayMs: 0, gain: 1 }] }, opts);
        console.warn(`[AudioSystem] unknown audio id "${id}" — skipping (fail safely)`);
        return null;
    }

    _triggerEffect(effect, { position = null, positionEntityId = null, cause = null, owner = null, gainScale = 1 } = {}) {
        const effectInstanceId = this._nextEffectInstanceId++;
        const scheduledStart = performance.now();
        let scheduled = 0;
        for (const layer of effect.layers) {
            const definition = getAudioDefinition(layer.definitionId);
            if (!definition) {
                console.warn(`[AudioSystem] effect "${effect.id}" references unknown definition "${layer.definitionId}" — skipping that layer (fail safely)`);
                continue;
            }
            const ok = this._playDefinitionVoice(definition, {
                position, positionEntityId, cause, owner, gainScale: gainScale * layer.gain,
                delayMs: layer.delayMs, effectId: effect.id, effectInstanceId,
            });
            if (ok) scheduled++;
        }
        this._lastEventToScheduledMs = performance.now() - scheduledStart;
        return { scheduled };
    }

    /**
     * Start (or return the already-active) authored LOOP for `definitionId`
     * — the Scene-ambience API (spec sections 19-21/77-81). `loopKey`
     * defaults to `definitionId` scoped by `owner`, so calling this twice
     * for the SAME owner+definition (e.g. Scene re-applying its environment)
     * never starts a second, duplicate loop (spec section 20's hard
     * requirement) — it simply returns the existing voice id.
     * `gainScale` is an optional placed-instance multiplier; it composes
     * with the immutable Definition volume and never mutates that Definition.
     * @param {{position?:{x:number,y:number}, positionEntityId?:string, owner?:object|null, loopKey?:string|null, gainScale?:number}} [opts]
     * @returns {string|null} the loop's voice id, or null if the definition
     *   isn't a registered `loop: true` AudioDefinition, or Audio is unavailable.
     */
    startLoop(definitionId, { position = null, positionEntityId = null, owner = null, loopKey = null, gainScale = 1 } = {}) {
        if (!this.available) return null;
        const definition = getAudioDefinition(definitionId);
        if (!definition) {
            console.warn(`[AudioSystem] startLoop: unknown definition "${definitionId}" — skipping (fail safely)`);
            return null;
        }
        if (!definition.loop) {
            console.warn(`[AudioSystem] startLoop: definition "${definitionId}" is not authored as loop:true — refusing (use trigger() for one-shots)`);
            return null;
        }
        const key = loopKey ?? `${owner ? this._ownerKey(owner) : 'global'}::${definitionId}`;
        const existingVoiceId = this._activeLoopsByKey.get(key);
        if (existingVoiceId && this._voices.has(existingVoiceId)) {
            this._recordTrace('loop-already-active', key);
            return existingVoiceId; // spec section 20 — never a duplicate
        }
        const safeGainScale = Number.isFinite(gainScale) ? Math.max(0, gainScale) : 1;
        const voiceId = this._playDefinitionVoice(definition, { position, positionEntityId, owner, delayMs: 0, gainScale: safeGainScale, forceLoop: true });
        if (voiceId) this._activeLoopsByKey.set(key, voiceId);
        return voiceId;
    }

    /** Stop one specific loop by the key `startLoop` was given (or its default `owner::definitionId` form). A small fade, never a hard pop (spec section 21). */
    stopLoop(loopKey) {
        const voiceId = this._activeLoopsByKey.get(loopKey);
        if (!voiceId) return false;
        this._activeLoopsByKey.delete(loopKey);
        return this._stopVoice(voiceId, { fade: true });
    }

    /**
     * Stop/cancel every voice tagged with `owner` — including scheduled
     * layers that haven't started yet (spec sections 135/195: "cancel
     * Scene-owned scheduled Audio where practical... ownership beats
     * schedule"). Called by SceneSystem on exit()/reset(), and by
     * dispose()/entity-removal cleanup. Passing the module-level `ALL_OWNERS`
     * sentinel stops literally everything (used by dispose()).
     */
    stopAllForOwner(owner) {
        if (!this.available) return;
        for (const [voiceId, voice] of [...this._voices.entries()]) {
            if (owner !== ALL_OWNERS && voice.owner !== owner) continue;
            this._stopVoice(voiceId, { fade: true });
        }
        for (const [key, voiceId] of [...this._activeLoopsByKey.entries()]) {
            if (!this._voices.has(voiceId)) this._activeLoopsByKey.delete(key);
        }
    }

    /** Stop every loop/voice owned by one Entity — spec section 137 ("remove Entity -> owned loop stops/fades"). Entities aren't voice owners by default in v0.1 content (Scene owns the campfire loop), but this is exposed generically for any caller that ties a persistent Audio source to an entity's lifetime. */
    stopAllForEntity(entityId) {
        this.stopAllForOwner(`entity:${entityId}`);
    }

    setMasterMuted(muted) {
        this._muted = !!muted;
        this._applyMasterGain();
    }

    getMasterMuted() {
        return this._muted;
    }

    setMasterVolume(volume) {
        this._masterVolume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : this._masterVolume));
        this._applyMasterGain();
    }

    setBusVolume(bus, volume) {
        if (!this.available || !this._busGains[bus]) return;
        this._busGains[bus].gain.value = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 1));
    }

    _applyMasterGain() {
        if (!this.available) return;
        this.masterGain.gain.value = this._muted ? 0 : this._masterVolume; // spec section 99 — mute never touches authored/definition volumes, only this one multiplier
    }

    // ---- per-frame update (RENDER clock) -------------------------------------

    /** Called once per rendered frame, same discipline as LightSystem/ParticleSystem/ReflectionSystem/SceneSystem's own update(nowMs). Re-panning/re-attenuating already-playing WORLD voices here (rather than only at trigger time) is what makes walking past a source pan/attenuate smoothly (spec section 176) instead of only at the moment it started. */
    update(_nowMs) {
        this._voicesStartedThisFrame = 0;
        this._voicesRejectedThisFrame = 0;
        if (!this.available) return;
        for (const voice of this._voices.values()) {
            if (voice.space !== 'world' || !voice.pannerNode) continue;
            this._applySpatialParams(voice);
        }
    }

    // ---- internal: voice creation / voice budget -----------------------------

    _playDefinitionVoice(definition, { position, positionEntityId, cause = null, owner = null, gainScale = 1, delayMs = 0, forceLoop = false, effectId = null, effectInstanceId = null } = {}) {
        const nowMs = performance.now();

        if (definition.retriggerMs > 0) {
            const last = this._lastTriggeredAt.get(definition.id) ?? -Infinity;
            if (nowMs - last < definition.retriggerMs) {
                this._recordTrace('retrigger-throttled', definition.id);
                return null;
            }
        }

        if (!this._makeRoom(definition)) {
            this._voicesRejectedThisFrame++;
            this._recordTrace('rejected-capacity', definition.id);
            return null;
        }

        const buffer = this._resolveBuffer(definition);
        if (!buffer) {
            this._recordTrace('asset-missing', definition.id);
            return null; // spec section 66/117 — missing asset fails gracefully, never crashes, never blocks the caller
        }

        this._lastTriggeredAt.set(definition.id, nowMs);

        const ctx = this.context;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = forceLoop || definition.loop;
        source.playbackRate.value = Math.max(0.01, definition.pitch * randomInRange(this._random, definition.pitchVariation));

        const voiceGain = ctx.createGain();
        source.connect(voiceGain);

        let pannerNode = null;
        let filterNode = null;
        if (definition.space === 'world') {
            pannerNode = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
            if (definition.depthInfluence) {
                filterNode = ctx.createBiquadFilter();
                filterNode.type = 'lowpass';
                filterNode.frequency.value = 20000; // neutral until the first spatial update narrows it
            }
            let node = voiceGain;
            if (filterNode) { node.connect(filterNode); node = filterNode; }
            if (pannerNode) { node.connect(pannerNode); node = pannerNode; }
            node.connect(this._busGains[definition.bus]);
        } else {
            voiceGain.connect(this._busGains[definition.bus]);
        }

        const voiceId = `voice-${this._nextVoiceId++}`;
        const voice = {
            id: voiceId,
            definitionId: definition.id,
            bus: definition.bus,
            space: definition.space,
            priority: definition.priority,
            owner,
            loop: source.loop,
            startedAtMs: nowMs,
            source, voiceGain, pannerNode, filterNode,
            position: position ?? null,
            positionEntityId: positionEntityId ?? null,
            gainScale,
            effectId, effectInstanceId, cause,
        };
        this._voices.set(voiceId, voice);
        this._voicesStartedThisFrame++;

        source.onended = () => this._releaseVoice(voiceId);

        voiceGain.gain.value = Math.max(0, definition.volume * gainScale);
        if (voice.space === 'world') this._applySpatialParams(voice);

        const startAt = ctx.currentTime + Math.max(0, delayMs) / 1000;
        try {
            source.start(startAt);
        } catch (err) {
            // A malformed/zero-length buffer or an already-stopped context —
            // fail safely (spec section 66), never let a bad asset crash the
            // caller's meaningful cause.
            console.warn('[AudioSystem] source.start() threw — skipping voice safely', err);
            this._voices.delete(voiceId);
            return null;
        }

        this._recordTrace(forceLoop || definition.loop ? 'loop-started' : 'triggered', `${definition.id}${effectId ? ` (effect ${effectId})` : ''}${cause ? ` cause=${cause}` : ''}`);
        return voiceId;
    }

    /** Ensure there is room for one more voice of `definition`, per spec sections 71-75's deterministic priority/stealing policy — first against this definition's OWN ceiling, then against the GLOBAL ceiling. Returns false only when neither ceiling can be made room for (a genuine, deterministic rejection). */
    _makeRoom(definition) {
        const sameDefinitionVoices = [...this._voices.values()].filter((v) => v.definitionId === definition.id);
        if (sameDefinitionVoices.length >= definition.maxVoices) {
            if (!this._stealLowestPriority(sameDefinitionVoices, definition.priority)) return false;
        }
        const allVoices = [...this._voices.values()];
        if (allVoices.length >= GLOBAL_VOICE_LIMIT) {
            if (!this._stealLowestPriority(allVoices, definition.priority)) return false;
        }
        return true;
    }

    /**
     * Steal the lowest-priority (ties: oldest) voice from `candidates` IF
     * its priority is <= `incomingPriority` — otherwise the incoming sound
     * is the one that loses (deterministic rejection, never random). NOTE:
     * the stolen voice is faded (STEAL_FADE_MS) rather than cut instantly,
     * so `this._voices` legitimately holds BOTH the fading-out stolen voice
     * and the new incoming one for that ~25ms window — an intentional,
     * bounded, self-correcting overlap (it is still actually producing
     * sound during its fade), never the "unbounded Voice growth" spec
     * section 173 forbids.
     */
    _stealLowestPriority(candidates, incomingPriority) {
        let worst = null;
        for (const voice of candidates) {
            if (!worst || voice.priority < worst.priority || (voice.priority === worst.priority && voice.startedAtMs < worst.startedAtMs)) worst = voice;
        }
        if (!worst || worst.priority > incomingPriority) return false;
        this._stopVoice(worst.id, { fade: true, reason: 'stolen' });
        return true;
    }

    _stopVoice(voiceId, { fade = false, reason = 'stopped' } = {}) {
        const voice = this._voices.get(voiceId);
        if (!voice) return false;
        const ctx = this.context;
        try {
            if (fade && ctx) {
                const now = ctx.currentTime;
                voice.voiceGain.gain.cancelScheduledValues(now);
                voice.voiceGain.gain.setValueAtTime(voice.voiceGain.gain.value, now);
                voice.voiceGain.gain.linearRampToValueAtTime(0, now + STEAL_FADE_MS / 1000);
                voice.source.stop(now + STEAL_FADE_MS / 1000);
            } else {
                voice.source.stop();
            }
        } catch (err) {
            // Calling stop() on a source that hasn't started yet, or has
            // already ended, is spec-legal in every browser this targets —
            // this catch exists only for defensive safety, never expected
            // to fire in practice.
        }
        if (reason === 'stolen') this._recordTrace('voice-stolen', voice.definitionId);
        // Actual removal from `this._voices` happens in `_releaseVoice`,
        // driven by the source's own `onended` — never duplicated here, so
        // there is exactly one place a voice is ever removed from tracking.
        return true;
    }

    _releaseVoice(voiceId) {
        const voice = this._voices.get(voiceId);
        if (!voice) return;
        this._voices.delete(voiceId);
        for (const [key, id] of this._activeLoopsByKey.entries()) {
            if (id === voiceId) this._activeLoopsByKey.delete(key);
        }
        try {
            voice.source.disconnect();
            voice.voiceGain.disconnect();
            voice.pannerNode?.disconnect();
            voice.filterNode?.disconnect();
        } catch (err) {
            // Already disconnected — harmless.
        }
    }

    // ---- internal: spatialization (spec sections 39-53/140) -----------------

    _resolveVoicePosition(voice) {
        if (voice.positionEntityId && this.world) {
            const entity = this.world.getEntity(voice.positionEntityId);
            if (entity) return { x: entity.position.x, y: entity.position.y };
        }
        return voice.position;
    }

    _applySpatialParams(voice) {
        const definition = getAudioDefinition(voice.definitionId);
        if (!definition) return;
        const position = this._resolveVoicePosition(voice);
        const listener = this.getListenerPosition() ?? { x: 0, y: 0 };
        if (!position) {
            // A world-space voice with no resolvable position (authoring
            // gap) plays at neutral centre/full gain rather than silently
            // vanishing — fail safely, never fail silent-and-confusing.
            voice.voiceGain.gain.setTargetAtTime(definition.volume, this.context.currentTime, 0.01);
            if (voice.pannerNode) voice.pannerNode.pan.setTargetAtTime(0, this.context.currentTime, 0.01);
            return;
        }

        const dx = position.x - listener.x;
        const dy = position.y - listener.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const { inner, outer } = definition.distance;
        const distanceGain = distance <= inner ? 1 : distance >= outer ? 0 : 1 - (distance - inner) / (outer - inner);

        const depthFactor = definition.depthInfluence ? this._computeDepthFactor(voice) : 1;

        const targetGain = definition.volume * distanceGain * depthFactor;
        const now = this.context.currentTime;
        voice.voiceGain.gain.setTargetAtTime(Math.max(0, targetGain), now, 0.01);

        if (voice.pannerNode) {
            const pan = outer > 0 ? Math.max(-1, Math.min(1, dx / outer)) : 0;
            voice.pannerNode.pan.setTargetAtTime(pan, now, 0.01);
        }
        if (voice.filterNode) {
            // depthFactor is 1 (no reduction) .. (1 - DEPTH_GAIN_REDUCTION_MAX) (max reduction) —
            // normalize that same [0,1] "how deep" amount into a subtle cutoff sweep, never fully underwater.
            const depthAmount = Math.min(1, Math.max(0, (1 - depthFactor) / DEPTH_GAIN_REDUCTION_MAX));
            const cutoff = 20000 - (20000 - DEPTH_FILTER_MIN_HZ) * depthAmount;
            voice.filterNode.frequency.setTargetAtTime(Math.max(DEPTH_FILTER_MIN_HZ, cutoff), now, 0.02);
        }
    }

    /**
     * An OPTIONAL, SEPARATE, SECONDARY multiplier from an entity's existing
     * Cyclops Depth presentation value — combined with (never substituting
     * for) world distance above (spec section 140/47). Only entities with a
     * resolvable PresentationSystem state and a `positionEntityId` opt into
     * this at all; every other voice simply gets `depthFactor = 1`.
     */
    _computeDepthFactor(voice) {
        if (!voice.positionEntityId || !this.presentationSystem || !this.world) return 1;
        const entity = this.world.getEntity(voice.positionEntityId);
        if (!entity) return 1;
        const state = this.presentationSystem.getState(entity, performance.now());
        const depthValue = Number.isFinite(state?.depth) ? state.depth : 0;
        const behindAmount = Math.max(0, Math.min(DEPTH_CLAMP_UNITS, -depthValue));
        return 1 - (behindAmount / DEPTH_CLAMP_UNITS) * DEPTH_GAIN_REDUCTION_MAX;
    }

    // ---- internal: buffers ---------------------------------------------------

    _resolveBuffer(definition) {
        const assetId = randomChoice(this._random, definition.asset);
        if (!assetId) return null;
        if (this._bufferCache.has(assetId)) return this._bufferCache.get(assetId);
        const asset = getAudioAsset(assetId);
        if (!asset) {
            console.warn(`[AudioSystem] definition "${definition.id}" references unknown asset "${assetId}" — skipping (fail safely)`);
            return null;
        }
        // v0.1 ships only SYNTHETIC, synchronously-generated buffers (spec
        // section 68/118) — `generate()` is a plain function returning a
        // real AudioBuffer immediately. A future real-file asset (fetch +
        // decodeAudioData) is inherently ASYNC; this cache/lookup is the one
        // seam that would need a pending-Promise variant to support that
        // (spec section 105's "do not turn async loading into a dependency"
        // would apply there) — deliberately not built here since nothing in
        // this milestone ships one (spec section 118: keep it honestly
        // documented, never pretend this already handles it).
        let buffer;
        try {
            buffer = asset.generate(this.context);
        } catch (err) {
            console.warn(`[AudioSystem] asset "${assetId}" generator threw — skipping (fail safely)`, err);
            return null;
        }
        this._bufferCache.set(assetId, buffer);
        return buffer;
    }

    _ownerKey(owner) {
        // Owners are opaque objects (a SceneInstance) — WeakMap-unfriendly
        // Map keys are fine here since ownership tokens live exactly as long
        // as the Scene instance itself, and there are never more than a
        // handful alive at once.
        if (!this._ownerIds) this._ownerIds = new WeakMap();
        if (!this._ownerIds.has(owner)) this._ownerIds.set(owner, `owner-${this._ownerIds.size + 1}`);
        return this._ownerIds.get(owner);
    }

    // ---- debug tooling (spec sections 155-160/196) ---------------------------

    /**
     * Structured provenance for active audible expressions. This exposes
     * authored identity and real World references only—never Web Audio
     * nodes, mutable gain state, or a second audio representation.
     * Cheap when unused: records are created only when a receptor asks.
     */
    getVoiceProvenance() {
        const records = [];
        for (const voice of this._voices.values()) {
            const positionEntity = voice.positionEntityId && this.world
                ? this.world.getEntity(voice.positionEntityId)
                : null;
            const position = this._resolveVoicePosition(voice);
            records.push({
                voiceId: voice.id,
                definitionId: voice.definitionId,
                definition: getAudioDefinition(voice.definitionId),
                effectId: voice.effectId ?? null,
                effectInstanceId: voice.effectInstanceId ?? null,
                cause: voice.cause ?? null,
                positionEntityId: voice.positionEntityId,
                positionEntity,
                position: position ? { x: position.x, y: position.y } : null,
                gainScale: voice.gainScale,
                bus: voice.bus,
                space: voice.space,
                loop: voice.loop,
            });
        }
        return records;
    }

    getDebugState() {
        if (!this.available) return { available: false, state: 'unavailable' };
        const state = this.context.state;
        if (state === 'running') this._everResumed = true;
        const resolvedState = state === 'running' ? 'ready' : state === 'suspended' ? (this._everResumed ? 'suspended' : 'locked') : 'unavailable';
        const busVoiceCounts = { sfx: 0, ambient: 0, music: 0 };
        for (const voice of this._voices.values()) busVoiceCounts[voice.bus] = (busVoiceCounts[voice.bus] ?? 0) + 1;
        return {
            available: true,
            state: resolvedState,
            contextState: state,
            muted: this._muted,
            activeVoices: this._voices.size,
            globalVoiceLimit: GLOBAL_VOICE_LIMIT,
            busVoiceCounts,
            voicesStartedThisFrame: this._voicesStartedThisFrame,
            voicesRejectedThisFrame: this._voicesRejectedThisFrame,
            decodedBufferCount: this._bufferCache.size,
            activeLoopCount: this._activeLoopsByKey.size,
            lastEventToScheduledMs: this._lastEventToScheduledMs,
        };
    }

    /** The bounded DEBUG-ONLY technical trace (spec section 158/196) — distinct from semantic Observation, most recent first. */
    getRecentEvents(limit = EVENT_TRACE_SIZE) {
        return this._recentEvents.slice(-limit).reverse();
    }

    _recordTrace(type, detail) {
        this._recentEvents.push({ t: performance.now(), type, detail });
        if (this._recentEvents.length > EVENT_TRACE_SIZE) this._recentEvents.shift();
    }
}

/** A sentinel passed to stopAllForOwner() to mean "every voice, regardless of owner" — used only by dispose(). Never a value any real voice is ever tagged with. */
const ALL_OWNERS = Symbol('all-owners');
