// observer.js — CONTINUOUS MOVEMENT OBSERVER (R&D/debug only).
//
// Records WHY each movement ended. Zero movement authority by
// construction: every method only appends to a bounded ring buffer and
// returns nothing the movement law reads. Muting skips even the writes;
// trajectories with the observer muted vs recording are identical
// (pinned in validation §44).
//
// Flow: input (or any caller) stages request facts via stageRequest();
// MovementSystem.moveTo/steer consume the staged facts when opening a
// record; update() accumulates per-tick path/clearance/Flow and closes
// the record at the existing clearing points with a factual reason.

export const TERMINATION_REASONS = [
    'ARRIVED',
    'BLOCKED_DESTINATION',
    'BLOCKED_STALLED',
    'TARGET_REPLACED',
    'STEER',
    'ROUTE_CANCELLED',
];

export class MovementObserver {
    constructor(cap = 32) {
        this.cap = cap;
        this.records = [];
        this._open = new Map();
        this._staged = null;
        this._seq = 0;
        this.muted = false;
    }

    /** Stash click-layer facts for the next moveTo to consume. Pure data. */
    stageRequest(info) {
        if (this.muted) return;
        this._staged = { ...info };
    }

    /** Drop staged facts (interact/steer/cancel consume no click). */
    discardStaged() {
        this._staged = null;
    }

    /** Open a record for a new moveTo/steer command. Closes any open one. */
    open(entityId, source, target, threshold, { at = null, ...extra } = {}) {
        if (this.muted) return null;
        const prev = this._open.get(entityId);
        if (prev) {
            const detail = { by: source };
            if (at) {
                const d = Math.hypot(at.x - prev.target.x, at.z - prev.target.z);
                detail.distAtReplace = d;
                prev.dropped = d > prev.threshold * 3;
            }
            this._close(entityId, source === 'steer' ? 'STEER' : 'TARGET_REPLACED', detail);
        }
        const rec = {
            id: ++this._seq, entityId, source,
            requested: this._staged?.requested ?? null,
            rawLegal: this._staged?.rawLegal ?? null,
            resolved: this._staged?.resolved ?? null,
            resolutionMag: this._staged?.resolutionMag ?? null,
            route: this._staged?.route ?? null,
            intent: this._staged?.intent ?? null,
            target: { x: target.x, z: target.z },
            threshold,
            start: null, path: 0, minClearance: Infinity,
            flowTicks: 0, ticks: 0,
            final: null, finalDist: null,
            termination: null, terminationDetail: null,
            elapsedTicks: 0, dropped: false,
            ...extra,
        };
        this._staged = null;
        this._open.set(entityId, rec);
        return rec;
    }

    /**
     * Position tracking, called at the top of each update tick BEFORE any
     * branch can clear the target — so a closing record's final position
     * is this tick's, never one tick stale. Never steers.
     */
    trackPos(entityId, pos) {
        if (this.muted) return;
        const rec = this._open.get(entityId);
        if (!rec) return;
        if (!rec.start) rec.start = { x: pos.x, z: pos.z };
        else rec.path += Math.hypot(pos.x - rec._px, pos.z - rec._pz);
        rec._px = pos.x; rec._pz = pos.z;
    }

    /** Per-tick shaping accumulation (ticks, Flow, clearance, vectors). */
    noteTick(entityId, { flow = false, clearance = Infinity, vec = null } = {}) {
        if (this.muted) return;
        const rec = this._open.get(entityId);
        if (!rec) return;
        rec.ticks++;
        if (flow) rec.flowTicks++;
        if (clearance < rec.minClearance) rec.minClearance = clearance;
        // Cheat vectors (debug only): desired / Flow / Awareness-shaped /
        // accepted step of the latest tick — "see the maths live".
        if (vec) rec.lastVec = { ...vec };
    }

    /** Step outcome for the latest tick (provenance + displacement). */
    noteAccepted(entityId, accepted, dispMm) {
        if (this.muted) return;
        const rec = this._open.get(entityId);
        if (!rec || !rec.lastVec) return;
        rec.lastVec.accepted = accepted;
        rec.lastVec.dispMm = dispMm;
    }

    /** Close the open record with a factual termination reason. */
    close(entityId, reason, detail = null) {
        if (this.muted) return null;
        return this._close(entityId, reason, detail);
    }

    _close(entityId, reason, detail) {
        const rec = this._open.get(entityId);
        if (!rec) return null;
        this._open.delete(entityId);
        rec.termination = reason;
        rec.terminationDetail = detail;
        rec.elapsedTicks = rec.ticks;
        if (rec._px !== undefined) {
            rec.final = { x: rec._px, z: rec._pz };
            rec.finalDist = Math.hypot(rec._px - rec.target.x, rec._pz - rec.target.z);
        }
        if (rec.minClearance === Infinity) rec.minClearance = null;
        delete rec._px; delete rec._pz;
        this.records.push(rec);
        while (this.records.length > this.cap) this.records.shift();
        return rec;
    }

    /** Most recent closed record (the "that felt wrong" lookup). */
    last() {
        return this.records.length ? this.records[this.records.length - 1] : null;
    }

    history() {
        return this.records.slice();
    }
}
