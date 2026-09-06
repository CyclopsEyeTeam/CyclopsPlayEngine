// ObservationSystem — the "semantic twin" side of Cyclops's presentation
// architecture (v0.1.1, Reactive Presentation Foundation).
//
// This is NOT Zilo. There is no AI here, no networking, and nothing in
// this file ever checks `if (observerName === 'zilo')`. What it provides
// is the generic, structured channel a future non-human observer (an AI
// actor, an accessibility layer, automated tests, a debugger) could use
// to understand MEANINGFUL things that happened, without reconstructing
// meaning by diffing rendered pixels.
//
// Two hard rules this file exists to satisfy:
//   - Visuals are frame-driven; semantics are EVENT-driven. Nothing in
//     this system is ever called from a per-frame render/update loop —
//     only from discrete event handlers (see PresentationSystem.js and
//     the eventBus adapter wired up in main.js). One chop impact produces
//     ONE observation, not one per animation frame of the shake.
//   - Cheap when nobody's listening. `emit()` never serializes to JSON or
//     builds an English sentence — it stores the structured object as-is
//     in a small bounded ring buffer (for the debug overlay) and, only if
//     a category has actual subscribers, forwards the same object
//     reference to them. No stringification happens until something
//     (typically DebugOverlay) actually chooses to display an entry.
//
// Categories (see README "Observation system" for the full rationale):
//   world        — authoritative state truth changed (entity:stateChanged/spawned/removed)
//   action       — an Action's lifecycle (started/completed/cancelled/failed)
//   interaction  — an actor's intent selected a specific interaction/target
//   input        — raw input was acknowledged against something (hover, press)
//   presentation — a resolved VISUAL response occurred, with its semantic twin
//                  (this is the one closest to spec section 10/11's example
//                  shape: { response, cause, intensity, direction, durationMs })

const RECENT_BUFFER_SIZE = 24;

export class ObservationSystem {
    constructor() {
        /** @type {Map<string, Set<Function>>} */
        this._subscribers = new Map();
        /** @type {Set<Function>} subscribers to every category */
        this._wildcardSubscribers = new Set();

        /** @type {object[]} bounded ring buffer, oldest first */
        this._recent = [];

        this._emittedThisFrame = 0;
    }

    /**
     * @param {string} category one of 'world' | 'action' | 'interaction' | 'input' | 'presentation', or '*' for all
     * @param {(observation: object) => void} handler
     * @returns {() => void} unsubscribe
     */
    subscribe(category, handler) {
        if (category === '*') {
            this._wildcardSubscribers.add(handler);
            return () => this._wildcardSubscribers.delete(handler);
        }
        let set = this._subscribers.get(category);
        if (!set) { set = new Set(); this._subscribers.set(category, set); }
        set.add(handler);
        return () => set.delete(handler);
    }

    /**
     * Publish one structured observation. Cheap: no serialization, and if
     * nothing subscribes to this category, the only cost is one ring-buffer
     * push (kept for the debug overlay).
     * @param {{category:string, type:string, [key:string]: any}} observation
     */
    emit(observation) {
        const stamped = observation.timestamp ? observation : { ...observation, timestamp: performance.now() };

        this._emittedThisFrame++;
        this._recent.push(stamped);
        if (this._recent.length > RECENT_BUFFER_SIZE) this._recent.shift();

        const set = this._subscribers.get(stamped.category);
        if (set) for (const handler of set) handler(stamped);
        if (this._wildcardSubscribers.size) for (const handler of this._wildcardSubscribers) handler(stamped);
    }

    /** Last `limit` observations across all categories, oldest first. For debug/inspection only. */
    getRecent(limit = RECENT_BUFFER_SIZE) {
        return limit >= this._recent.length ? this._recent : this._recent.slice(-limit);
    }

    /** Total subscriber count across every category, for instrumentation (section 20). */
    get subscriberCount() {
        let count = this._wildcardSubscribers.size;
        for (const set of this._subscribers.values()) count += set.size;
        return count;
    }

    /** Observations emitted since the last reset — call once per rendered frame. */
    get emittedThisFrame() {
        return this._emittedThisFrame;
    }

    resetFrameCounter() {
        this._emittedThisFrame = 0;
    }
}
