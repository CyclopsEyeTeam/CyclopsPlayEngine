// ActionSystem — turns Intent into movement and/or an active Action, and
// progresses active Actions each simulation tick.
//
// This is where several invariants meet:
//   - the newest meaningful intent replaces whatever the actor was doing
//     (interruption is "just" processing a new intent — there's no special
//     interrupt path to get wrong)
//   - move-to-interact is generic: ANY interaction with a range requirement
//     works this way, nothing here mentions Tree or Chop
//   - action timing is owned by this system's update(dt), not setTimeout
//
// Per-actor bookkeeping is intentionally tiny: the last intent timestamp we
// reacted to, and at most one ActionInstance (which itself carries whether
// we're still MOVING toward the target or already ACTIVE).

import { createActionInstance, ActionState } from './ActionInstance.js';

export class ActionSystem {
    // Backstop for v0.1's non-pathfinding movement (see MovementSystem.js):
    // if an actor hasn't reached interaction range within this long, give up
    // rather than leaving the action stuck in MOVING indefinitely.
    static MAX_APPROACH_SECONDS = 8;
    // Ruling T6b: chasing a moving target. In a space that owns movement (the
    // 3D GeometrySpace), an approach is re-aimed at the target's current
    // position once it has moved more than CHASE_REAIM_PX (0.5 m at 32 px/m)
    // from the last aim point, at most every CHASE_REAIM_SECONDS of game time;
    // a unit that has stopped at the old aim point while the target went on
    // re-aims at once (it is not stalled, it arrived where the target was).
    // The tile path (TileSpace, ownsMovement false) never re-aims, so 2D
    // behaviour and the R3 golden are unchanged. MAX_APPROACH_SECONDS still
    // bounds the whole approach.
    static CHASE_REAIM_PX = 16;
    static CHASE_REAIM_SECONDS = 0.25;

    constructor({ world, eventBus, intentSystem, interactionSystem, movementSystem, effectSystem }) {
        this.world = world;
        this.eventBus = eventBus;
        this.intentSystem = intentSystem;
        this.interactionSystem = interactionSystem;
        this.movementSystem = movementSystem;
        this.effectSystem = effectSystem;

        /** @type {Map<string, number>} actorId -> timestamp of last intent handled */
        this._lastHandledIntent = new Map();
        /** @type {Map<string, object>} actorId -> current ActionInstance */
        this.currentActions = new Map();
        this._nextWorldEventId = 1;
    }

    getCurrentAction(actorId) {
        return this.currentActions.get(actorId) ?? null;
    }

    update(dt) {
        for (const actor of this.world.entitiesWithComponent('actor')) {
            this._reactToNewIntent(actor);
            this._progressAction(actor, dt);
        }
    }

    _reactToNewIntent(actor) {
        const intent = this.intentSystem.getIntent(actor.id);
        if (!intent) return;
        if (this._lastHandledIntent.get(actor.id) === intent.timestamp) return; // already handled

        this._lastHandledIntent.set(actor.id, intent.timestamp);
        this._cancelCurrentAction(actor, 'superseded by new intent');
        this.movementSystem.stop(actor);

        if (intent.type === 'cancel') {
            this.eventBus?.emit('action:cancelled', { actorId: actor.id, reason: 'player cancelled' });
            return;
        }

        if (intent.type === 'move') {
            this.movementSystem.moveTo(actor, intent.position, {
                arrivalRadius: 2,
                semanticCommit: { event: 'movement:committed', movementId: 'direct-move' },
            });
            return;
        }

        if (intent.type === 'interact') {
            this._beginInteractIntent(actor, intent);
            return;
        }
    }

    _beginInteractIntent(actor, intent) {
        const target = this.world.getEntity(intent.targetId);
        const definition = this.interactionSystem.getDefinition(intent.interactionId);

        if (!target || !definition) {
            this.eventBus?.emit('action:failed', { actorId: actor.id, reason: 'invalid target or interaction' });
            return;
        }

        // Validate everything except range up front — no point walking over
        // to something you're not capable of / that's in the wrong state.
        const { ok, failures } = this.interactionSystem.checkFullyValid(definition, actor, target, this.world);
        const rangeOnly = ok || failures.every((f) => f === 'target out of range');
        if (!rangeOnly) {
            this.eventBus?.emit('action:failed', {
                actorId: actor.id,
                targetId: target.id,
                interactionId: definition.id,
                reason: failures.join(', '),
            });
            return;
        }

        const action = createActionInstance({ actorId: actor.id, targetId: target.id, interactionId: definition.id, duration: definition.duration });
        this.currentActions.set(actor.id, action);

        if (this.interactionSystem.isWithinRange(definition, actor, target)) {
            this._activateAction(actor, action);
        } else {
            action.state = ActionState.MOVING;
            action.aim = { x: target.position.x, y: target.position.y };
            action.sinceAim = 0;
            this.movementSystem.moveTo(actor, target.position, { arrivalRadius: definition.range });
            this.eventBus?.emit('action:started', { actorId: actor.id, targetId: target.id, interactionId: definition.id, state: action.state });
        }
    }

    _progressAction(actor, dt) {
        const action = this.currentActions.get(actor.id);
        if (!action) return;

        if (action.state === ActionState.MOVING) {
            const target = this.world.getEntity(action.targetId);
            const definition = this.interactionSystem.getDefinition(action.interactionId);
            if (!target || !definition) {
                this._cancelCurrentAction(actor, 'target vanished while approaching');
                return;
            }
            if (this.interactionSystem.isWithinRange(definition, actor, target)) {
                // Arrived (or already close). Re-validate — state may have
                // changed while we were walking over.
                const { ok, failures } = this.interactionSystem.checkFullyValid(definition, actor, target, this.world);
                if (!ok) {
                    action.state = ActionState.FAILED;
                    this.currentActions.delete(actor.id);
                    this.eventBus?.emit('action:failed', { actorId: actor.id, targetId: target.id, reason: failures.join(', ') });
                    return;
                }
                this._activateAction(actor, action);
                return;
            }

            action.movingElapsed += dt;
            if (this._chase(actor, action, target, definition, dt)) return;
            const stalled = !this.movementSystem.isMoving(actor); // stopped, e.g. blocked with nowhere to slide
            if (stalled || action.movingElapsed > ActionSystem.MAX_APPROACH_SECONDS) {
                // v0.1 movement is direct-line-with-sliding, not real pathfinding
                // (see MovementSystem.js) — it can occasionally be unable to
                // route around obstacles. This timeout is the honest backstop:
                // the action fails cleanly rather than leaving the actor
                // "MOVING" forever with no feedback.
                action.state = ActionState.FAILED;
                this.currentActions.delete(actor.id);
                this.movementSystem.stop(actor);
                this.eventBus?.emit('action:failed', { actorId: actor.id, targetId: target.id, reason: 'could not reach target' });
            }
            return;
        }

        if (action.state === ActionState.ACTIVE) {
            action.progress += dt;
            if (action.progress >= action.duration) {
                this._completeAction(actor, action);
            }
        }
    }

    // Re-aim an approach at a target that has moved (ruling T6b); true when it re-aimed this tick.
    _chase(actor, action, target, definition, dt) {
        if (!this.world.space?.ownsMovement || !action.aim) return false;
        action.sinceAim += dt;
        const moved = Math.hypot(target.position.x - action.aim.x, target.position.y - action.aim.y);
        // A unit that stopped at the old aim point (arrived there, the target gone on) re-aims at once
        // when the target has moved at all; one still walking re-aims on the distance and time limits.
        const stopped = !this.movementSystem.isMoving(actor);
        const due = stopped ? moved > 1 : (action.sinceAim >= ActionSystem.CHASE_REAIM_SECONDS - 1e-9 && moved > ActionSystem.CHASE_REAIM_PX);
        if (!due) return false;
        action.aim = { x: target.position.x, y: target.position.y };
        action.sinceAim = 0;
        this.movementSystem.moveTo(actor, target.position, { arrivalRadius: definition.range });
        return true;
    }

    _activateAction(actor, action) {
        action.state = ActionState.ACTIVE;
        action.progress = 0;
        this.eventBus?.emit('action:started', { actorId: actor.id, targetId: action.targetId, interactionId: action.interactionId, state: action.state });
    }

    _completeAction(actor, action) {
        const target = this.world.getEntity(action.targetId);
        const definition = this.interactionSystem.getDefinition(action.interactionId);
        action.state = ActionState.COMPLETED;
        this.currentActions.delete(actor.id);

        if (target && definition) {
            const ctx = { actor, target, world: this.world };
            const effects = definition.getEffects ? definition.getEffects(ctx) : [];
            this.effectSystem.apply(effects);

            // Optional content-authored semantic world event. Action emits
            // it whether or not Manaic exists or has a matching binding;
            // environmental orchestration is merely one optional listener.
            const authoredEvent = typeof definition.worldEvent === 'function'
                ? definition.worldEvent(ctx)
                : definition.worldEvent;
            if (authoredEvent?.type) {
                const dx = target.position.x - actor.position.x;
                const dy = target.position.y - actor.position.y;
                const length = Math.hypot(dx, dy);
                this.eventBus?.emit(`world:${authoredEvent.type}`, {
                    id: `world-event-${this._nextWorldEventId++}`,
                    type: authoredEvent.type,
                    position: { x: target.position.x, y: target.position.y },
                    direction: length > 0.0001 ? { x: dx / length, y: dy / length } : { x: 0, y: -1 },
                    magnitude: Number.isFinite(authoredEvent.magnitude) ? authoredEvent.magnitude : 1,
                    sourceId: actor.id,
                    targetId: target.id,
                    interactionId: definition.id,
                });
            }
        }

        this.eventBus?.emit('action:completed', { actorId: actor.id, targetId: action.targetId, interactionId: action.interactionId });
    }

    _cancelCurrentAction(actor, reason) {
        const action = this.currentActions.get(actor.id);
        if (!action) return;
        action.state = ActionState.CANCELLED;
        this.currentActions.delete(actor.id);
        this.eventBus?.emit('action:cancelled', { actorId: actor.id, targetId: action.targetId, reason });
    }
}
