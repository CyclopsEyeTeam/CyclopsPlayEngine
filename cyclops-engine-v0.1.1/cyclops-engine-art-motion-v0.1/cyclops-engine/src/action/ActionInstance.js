// ActionInstance — "Player chopping Tree #42 right now."
//
// InteractionDefinition (see interaction/InteractionSystem.js) describes a
// *possibility*. ActionInstance describes *current execution* of one such
// possibility. Keeping these separate is invariant #3.

let nextActionId = 1;

export const ActionState = Object.freeze({
    PENDING: 'PENDING',
    MOVING: 'MOVING',
    ACTIVE: 'ACTIVE',
    COMPLETED: 'COMPLETED',
    CANCELLED: 'CANCELLED',
    FAILED: 'FAILED',
});

export function createActionInstance({ actorId, targetId, interactionId, duration }) {
    return {
        id: `a${nextActionId++}`,
        actorId,
        targetId,
        interactionId,
        duration,
        progress: 0, // seconds elapsed while ACTIVE
        movingElapsed: 0, // seconds elapsed while MOVING (see ActionSystem's stall guard)
        state: ActionState.PENDING,
    };
}
