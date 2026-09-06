// IntentSystem — holds what each actor currently *wants* to do.
//
// This is the boundary invariant "input does not directly own gameplay."
// Input (mouse, keyboard, or later: NPC AI, network) never calls gameplay
// methods directly. It calls `setIntent`. The simulation decides what that
// intent means and whether/how to carry it out.
//
// Intent shapes used in v0.1:
//   { type: 'move', position: {x,y}, timestamp }
//   { type: 'interact', targetId, interactionId, timestamp }
//   { type: 'cancel', timestamp }
//
// The newest intent always wins (invariant #7: the newest meaningful
// player intent replaces obsolete intent). This module doesn't queue
// stale input — it just remembers the latest thing each actor wants,
// plus whether ActionSystem has already started acting on it.

export class IntentSystem {
    constructor(eventBus) {
        this.eventBus = eventBus;
        /** @type {Map<string, object>} */
        this._latestIntentByActor = new Map();
    }

    setIntent(actorId, intent) {
        const stamped = { ...intent, timestamp: performance.now() };
        this._latestIntentByActor.set(actorId, stamped);
        this.eventBus?.emit('intent:changed', { actorId, intent: stamped });
        return stamped;
    }

    getIntent(actorId) {
        return this._latestIntentByActor.get(actorId) ?? null;
    }

    clearIntent(actorId) {
        this._latestIntentByActor.delete(actorId);
    }
}
