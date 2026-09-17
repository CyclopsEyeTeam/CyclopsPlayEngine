// DancePerformance — the runtime that performs a compiled cue list.
//
// This object is deliberately DUMB. It owns a playhead and a transport, and
// it dispatches cues. It contains no choreography, no move vocabulary, no
// per-dance branch and no knowledge of what any particular dance means. Two
// completely different dances differ only in the cue list handed to load();
// if performing a new dance ever needed code here, the compiler's
// abstraction would have failed.
//
// WHAT IT DOES NOT OWN
//
//   authored data  — it never writes to a Move or a Dance. The compiled cue
//                    list it holds is derived, disposable and rebuilt freely.
//   expression     — PresentationSystem owns live clips, slots and playheads.
//                    This calls playMotion/stopMotion and nothing deeper.
//   World truth    — SpatialCommitSystem is the only thing that moves an
//                    entity. This issues an authored commit REQUEST at an
//                    authored time; it never writes entity.position itself.
//
// BASELINE AND DETERMINISM
//
// Because a dance may legitimately change authoritative World position and
// orientation, "where the performer was before this performance" has to be a
// real, recoverable fact. play() captures that baseline once; STOP restores
// it exactly. That is what makes STOP a well-defined return rather than a
// freeze, and it is what makes SCRUB deterministic: seeking to t restores
// the baseline and replays every cue up to t, back-dating each clip so the
// presented frame and the committed World truth both match what live
// playback shows at the same t. Seeking to the same t twice therefore
// produces identical World truth and identical presentation.

import { msToPulses } from './DanceTime.js';
import { resolvePerformer, resolveTarget } from './DancePerformer.js';

const HISTORY_LIMIT = 32;

export class DancePerformance {
    constructor({ world, presentationSystem, spatialCommitSystem, observationSystem = null, now = () => performance.now() }) {
        this.world = world;
        this.presentationSystem = presentationSystem;
        this.spatialCommitSystem = spatialCommitSystem;
        this.observationSystem = observationSystem;
        this._now = now;

        /** @type {object|null} the compiled cue list — derived data, never authored truth */
        this.compiled = null;
        this.state = 'empty'; // empty | stopped | playing | paused
        this.playheadMs = 0;
        this.loop = false;

        this._lastWallMs = null;
        this._baseline = null;
        this._ownedSlots = new Map(); // entityId -> Set(slot)
        this._history = [];
        this._dispatchedCount = 0;
    }

    // ---- transport ---------------------------------------------------------

    /** Adopt a compiled cue list. Always returns the performance to a stopped, baseline state first. */
    load(compiled) {
        this.stop();
        this.compiled = compiled ?? null;
        this.loop = compiled?.loop === true;
        this.state = compiled ? 'stopped' : 'empty';
        this.playheadMs = 0;
        this._history = [];
        this._dispatchedCount = 0;
        return this;
    }

    play() {
        if (!this.compiled) return false;
        if (this.state === 'playing') return true;
        if (this.state !== 'paused') {
            this._captureBaseline();
            this._seekInternal(this.playheadMs);
        }
        this.state = 'playing';
        this._lastWallMs = this._now();
        this._observe('dance.played', { playheadMs: this.playheadMs });
        return true;
    }

    /** Freeze the playhead. Presentation keeps whatever frame it is on; nothing is restored or discarded. */
    pause() {
        if (this.state !== 'playing') return false;
        this.state = 'paused';
        this._lastWallMs = null;
        this._observe('dance.paused', { playheadMs: this.playheadMs });
        return true;
    }

    /**
     * Return to a well-defined state: every slot this performance started is
     * cleared, the captured World baseline is restored, and the playhead
     * returns to zero. Authored Moves and Dances are untouched — STOP has
     * never written to them and has nothing to undo there.
     */
    stop() {
        const had = this.state === 'playing' || this.state === 'paused' || this.playheadMs !== 0;
        this._clearOwnedSlots();
        this._restoreBaseline();
        this.playheadMs = 0;
        this._lastWallMs = null;
        this._dispatchedCount = 0;
        if (this.compiled) this.state = 'stopped';
        else if (this.state !== 'empty') this.state = 'stopped';
        if (had) this._observe('dance.stopped', { playheadMs: 0 });
        return true;
    }

    setLoop(on) {
        this.loop = !!on;
        return this.loop;
    }

    /** Scrub. Deterministic by construction — see the file header. */
    seek(ms) {
        if (!this.compiled) return false;
        const target = Math.max(0, Math.min(Number(ms) || 0, this.compiled.durationMs));
        if (!this._baseline) this._captureBaseline();
        this._seekInternal(target);
        this.playheadMs = target;
        this._lastWallMs = this.state === 'playing' ? this._now() : null;
        this._observe('dance.scrubbed', { playheadMs: target });
        return true;
    }

    // ---- per-frame ---------------------------------------------------------

    /**
     * Advance the playhead from the render clock and dispatch whatever the
     * playhead has just crossed. Called once from the render loop, the same
     * way PresentationSystem.update() is — never from a fixed simulation step,
     * because choreography is expression, not simulation.
     */
    update(wallMs = this._now()) {
        if (this.state !== 'playing' || !this.compiled) return;
        if (this._lastWallMs === null) { this._lastWallMs = wallMs; return; }
        const delta = Math.max(0, wallMs - this._lastWallMs);
        this._lastWallMs = wallMs;

        const from = this.playheadMs;
        let to = from + delta;
        const duration = this.compiled.durationMs;

        if (to >= duration) {
            this._dispatchRange(from, duration, wallMs, to);
            if (this.loop) {
                // A loop repeats the authored dance from its authored
                // starting truth, so every cycle shows the same thing. Any
                // World travel committed during a cycle is therefore visible
                // for the whole cycle and released at the wrap.
                this._seekInternal(0);
                this.playheadMs = 0;
                this._lastWallMs = wallMs;
                this._observe('dance.looped', { playheadMs: 0 });
                return;
            }
            this.playheadMs = duration;
            this.state = 'paused';
            this._lastWallMs = null;
            this._observe('dance.completed', { playheadMs: duration });
            return;
        }
        this._dispatchRange(from, to, wallMs, to);
        this.playheadMs = to;
    }

    // ---- dispatch ----------------------------------------------------------

    /** Cues in (fromMs, toMs] — half-open at the start so nothing fires twice. */
    _dispatchRange(fromMs, toMs, wallMs, playheadAtWall) {
        for (const cue of this.compiled.cues) {
            if (cue.atMs <= fromMs || cue.atMs > toMs) continue;
            this._dispatch(cue, wallMs - (playheadAtWall - cue.atMs));
        }
    }

    /**
     * Rebuild the performance exactly as it stands at `targetMs`: restore the
     * baseline, clear our slots, then replay every cue at or before the target
     * with its wall time back-dated so each clip is shown at, and each commit
     * is sampled at, the frame it would occupy in live playback.
     */
    _seekInternal(targetMs) {
        const wall = this._now();
        this._clearOwnedSlots();
        this._restoreBaseline();
        this._dispatchedCount = 0;
        for (const cue of this.compiled.cues) {
            if (cue.atMs > targetMs) break;
            this._dispatch(cue, wall - (targetMs - cue.atMs));
        }
    }

    _dispatch(cue, wallAtCue) {
        const resolved = this._resolvePerformer();
        const entityIds = resolveTarget(resolved, cue.target);
        if (entityIds.length === 0) {
            this._record({ ...this._cueSummary(cue), dispatched: false, reason: 'target resolved to no part' });
            return;
        }
        if (cue.kind === 'motion') {
            for (const entityId of entityIds) {
                // The compiled clip object is handed straight to the existing
                // Presentation slot machinery. No registry round-trip, no
                // second sampler, no ZiloDance playback path.
                this.presentationSystem.playMotion(entityId, cue.clip, { slot: cue.slot, startedAt: wallAtCue });
                this._own(entityId, cue.slot);
            }
            this._dispatchedCount++;
            this._record({ ...this._cueSummary(cue), dispatched: true, entityIds });
            return;
        }
        // An authored commit point. SpatialCommitSystem decides what actually
        // becomes World truth; this only says which parts, which slot, and
        // whether authoritative orientation is included.
        const record = cue.includeOrientation
            ? this.spatialCommitSystem.commitPresentedSpatial(entityIds, { slot: cue.slot, nowMs: wallAtCue, pause: true, cause: `zilodance:${cue.moveId}:${cue.label}` })
            : this.spatialCommitSystem.commitPresentedTranslation(entityIds, { slot: cue.slot, nowMs: wallAtCue, pause: true, cause: `zilodance:${cue.moveId}:${cue.label}` });
        this._dispatchedCount++;
        this._record({ ...this._cueSummary(cue), dispatched: true, entityIds, committed: record?.entities?.length ?? 0 });
    }

    // ---- baseline ----------------------------------------------------------

    _resolvePerformer() {
        // Re-read every dispatch: the World is disposable and may have been
        // rebuilt underneath us. Nothing authored is captured from it.
        if (!this._performerCache || this._performerCacheWorld !== this.world) {
            this._performerCache = resolvePerformer(this.world, this.compiled?.performer ?? 'drawplayer-mark-i');
            this._performerCacheWorld = this.world;
        }
        return this._performerCache;
    }

    /** Invalidate the cached performer reading — call after the World is rebuilt. */
    refreshPerformer() {
        this._performerCache = null;
        this._performerCacheWorld = null;
        this._baseline = null;
        return this._resolvePerformer();
    }

    _captureBaseline() {
        const entities = [];
        for (const entity of this.world.allEntities()) {
            entities.push({
                id: entity.id,
                x: entity.position.x,
                y: entity.position.y,
                orientation: Number.isFinite(entity.orientation) ? entity.orientation : 0,
            });
        }
        const compounds = (this.world.compounds ?? []).map((compound) => ({
            id: compound.id, x: compound.anchor.x, y: compound.anchor.y,
        }));
        this._baseline = { entities, compounds };
    }

    _restoreBaseline() {
        if (!this._baseline) return;
        for (const record of this._baseline.entities) {
            const entity = this.world.getEntity(record.id);
            if (!entity) continue;
            entity.position.x = record.x;
            entity.position.y = record.y;
            entity.orientation = record.orientation;
        }
        for (const record of this._baseline.compounds) {
            const compound = (this.world.compounds ?? []).find((c) => c.id === record.id);
            if (!compound) continue;
            compound.anchor.x = record.x;
            compound.anchor.y = record.y;
        }
    }

    _own(entityId, slot) {
        let slots = this._ownedSlots.get(entityId);
        if (!slots) { slots = new Set(); this._ownedSlots.set(entityId, slots); }
        slots.add(slot);
    }

    /** Clear exactly the slots this performance started — never unrelated expression. */
    _clearOwnedSlots() {
        for (const [entityId, slots] of this._ownedSlots) {
            for (const slot of slots) this.presentationSystem.stopMotion(entityId, slot);
        }
        this._ownedSlots.clear();
    }

    // ---- inspection --------------------------------------------------------

    _cueSummary(cue) {
        return {
            index: cue.index, kind: cue.kind, atMs: cue.atMs, moveId: cue.moveId,
            target: cue.targetLabel, slot: cue.slot,
            detail: cue.kind === 'commit' ? cue.label : cue.clip.id,
        };
    }

    _record(entry) {
        this._history.push(entry);
        if (this._history.length > HISTORY_LIMIT) this._history.shift();
    }

    _observe(type, payload) {
        this.observationSystem?.emit({ category: 'dance', type, danceId: this.compiled?.danceId ?? null, ...payload });
    }

    /** Everything the editor's inspector shows. Pure read — calling this changes nothing. */
    getState() {
        const tempo = this.compiled?.tempo ?? { pulseMs: 500, pulsesPerBar: 4 };
        const steps = (this.compiled?.steps ?? []).filter((s) => this.playheadMs >= s.startMs && this.playheadMs < s.endMs);
        return {
            state: this.state,
            loop: this.loop,
            danceId: this.compiled?.danceId ?? null,
            danceLabel: this.compiled?.label ?? null,
            playheadMs: this.playheadMs,
            playheadPulses: msToPulses(this.playheadMs, tempo),
            durationMs: this.compiled?.durationMs ?? 0,
            durationPulses: msToPulses(this.compiled?.durationMs ?? 0, tempo),
            tempo,
            activeSteps: steps,
            dispatchedCount: this._dispatchedCount,
            history: [...this._history],
            ownedEntityCount: this._ownedSlots.size,
        };
    }

    /**
     * The expressive-versus-World truth for one part, read straight from
     * SpatialCommitSystem so the editor cannot drift from what the engine
     * actually believes.
     */
    inspectPart(entityId, { slot = 'transient' } = {}) {
        return this.spatialCommitSystem?.inspect?.(entityId, { slot }) ?? null;
    }
}
