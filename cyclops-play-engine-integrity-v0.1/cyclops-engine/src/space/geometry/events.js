// EventBus — minimal synchronous pub/sub for engine-internal events.
// Gameplay never depends on presentation subscribing; emitters never know
// who listens.

export class EventBus {
    constructor() {
        /** @type {Map<string, Set<Function>>} */
        this._handlers = new Map();
    }

    on(event, handler) {
        let set = this._handlers.get(event);
        if (!set) {
            set = new Set();
            this._handlers.set(event, set);
        }
        set.add(handler);
        return () => set.delete(handler);
    }

    emit(event, payload) {
        const set = this._handlers.get(event);
        if (!set) return;
        for (const handler of set) handler(payload);
    }
}
