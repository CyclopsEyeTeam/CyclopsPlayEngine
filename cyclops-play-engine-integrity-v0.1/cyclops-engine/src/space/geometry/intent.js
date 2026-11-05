// IntentSystem — holds what each actor currently *wants* to do.
//
// The boundary "input does not directly own gameplay": input (keyboard
// today; AI or network later) calls only `setIntent`. The simulation
// decides what the intent means.
//
// Intent shapes in V0:
//   { type: 'move', direction: {x, z} }          — held steering (unit-ish)
//   { type: 'moveTo', position: {x, y, z} }      — seek a point
//   { type: 'interact', targetId, interactionId }
//   { type: 'cancel' }
//
// The newest intent always wins; nothing queues stale input.

export class IntentSystem {
    constructor(eventBus, now = () => performance.now()) {
        this.eventBus = eventBus;
        this._now = now;
        /** @type {Map<string, object>} */
        this._latestByActor = new Map();
    }

    setIntent(actorId, intent) {
        const stamped = { ...intent, timestamp: this._now() };
        this._latestByActor.set(actorId, stamped);
        this.eventBus?.emit('intent:changed', { actorId, intent: stamped });
        return stamped;
    }

    getIntent(actorId) {
        return this._latestByActor.get(actorId) ?? null;
    }

    clearIntent(actorId) {
        this._latestByActor.delete(actorId);
    }
}
