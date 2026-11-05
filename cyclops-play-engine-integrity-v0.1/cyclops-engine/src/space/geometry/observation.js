// ObservationSystem — the structured record of what meaningfully happened.
//
// Visuals are frame-driven; semantics are event-driven. One completed
// interaction produces ONE observation, never one per animation frame.
// Cheap when nobody listens: no serialization at emit time, one bounded
// ring buffer for inspection, direct subscriber dispatch otherwise.
//
// Categories: 'action' | 'input' | 'world' | 'movement' | 'interaction'
// | 'session'. Only genuine World/game-state transitions are recorded:
// destination accepted/arrived/blocked, wall-slide entry, reachability
// changes, interaction consequences, session restarts/loads/saves.
// Debug/cost information (counts, timings) never belongs in an
// observation record. Neither do diagnostics (invalid clicks,
// projection misses, raw collision probes) nor presentation (camera
// orbit/view changes) — those stay inspectable elsewhere, never here.

const RECENT_BUFFER_SIZE = 32;

export class ObservationSystem {
    constructor() {
        /** @type {Map<string, Set<Function>>} */
        this._subscribers = new Map();
        this._wildcard = new Set();
        /** @type {object[]} bounded, oldest first */
        this._recent = [];
        this._emittedThisFrame = 0;
    }

    subscribe(category, handler) {
        if (category === '*') {
            this._wildcard.add(handler);
            return () => this._wildcard.delete(handler);
        }
        let set = this._subscribers.get(category);
        if (!set) {
            set = new Set();
            this._subscribers.set(category, set);
        }
        set.add(handler);
        return () => set.delete(handler);
    }

    emit(observation) {
        const stamped = observation.timestamp ? observation : { ...observation };
        this._emittedThisFrame++;
        this._recent.push(stamped);
        if (this._recent.length > RECENT_BUFFER_SIZE) this._recent.shift();
        const set = this._subscribers.get(stamped.category);
        if (set) for (const handler of set) handler(stamped);
        if (this._wildcard.size) for (const handler of this._wildcard) handler(stamped);
    }

    getRecent(limit = RECENT_BUFFER_SIZE) {
        return limit >= this._recent.length ? this._recent : this._recent.slice(-limit);
    }

    get emittedThisFrame() {
        return this._emittedThisFrame;
    }

    resetFrameCounter() {
        this._emittedThisFrame = 0;
    }
}
