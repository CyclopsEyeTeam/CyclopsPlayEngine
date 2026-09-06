// EventBus — a lightweight publish/subscribe mechanism.
//
// Cyclops uses this ONLY for meaningful, decoupled observations
// (see README "Events"). It is not a general message bus and hot-path
// systems do not route routine per-tick work through it.

export class EventBus {
    constructor() {
        /** @type {Map<string, Set<Function>>} */
        this._listeners = new Map();
    }

    /**
     * Subscribe to an event. Returns an unsubscribe function.
     * @param {string} eventName
     * @param {(payload: any) => void} handler
     */
    on(eventName, handler) {
        let set = this._listeners.get(eventName);
        if (!set) {
            set = new Set();
            this._listeners.set(eventName, set);
        }
        set.add(handler);
        return () => this.off(eventName, handler);
    }

    off(eventName, handler) {
        const set = this._listeners.get(eventName);
        if (set) set.delete(handler);
    }

    /**
     * Emit an event synchronously to all current subscribers.
     * @param {string} eventName
     * @param {any} payload
     */
    emit(eventName, payload) {
        const set = this._listeners.get(eventName);
        if (!set || set.size === 0) return;
        // Copy to array so a handler unsubscribing mid-emit is safe.
        for (const handler of [...set]) {
            handler(payload);
        }
    }
}
