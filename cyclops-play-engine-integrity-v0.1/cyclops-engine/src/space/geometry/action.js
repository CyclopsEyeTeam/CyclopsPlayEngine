// ActionSystem — carries one actor's intent through to consequence.
//
// Per actor, at most one action at a time:
//   intent 'interact' → validate fully → if in range, apply effects at
//   once (V0 interactions are instantaneous); else steer into range with
//   MovementSystem, then apply on arrival.
//   intent 'moveTo'   → steer via MovementSystem.
//   intent 'move'     → held steering: re-seek a point far along the
//                       held direction every step (caller refreshes it).
//   intent 'cancel'   → drop action + movement target.
//
// Completion applies effects (World truth changes here) and emits exactly
// one semantic observation per completed interaction. Failures emit one
// observation with the reason. Observation is injected — Engine wires the
// real bus; tests may pass a recorder.

import { applyAllEffects } from './effects.js';

export class ActionSystem {
    constructor({ world, intentSystem, interactionSystem, movementSystem, eventBus, observation, actorRadius = 0.35 }) {
        this.world = world;
        this.intentSystem = intentSystem;
        this.interactionSystem = interactionSystem;
        this.movementSystem = movementSystem;
        this.eventBus = eventBus;
        this.observe = observation ?? ((record) => this.eventBus?.emit('observation', record));
        this.actorRadius = actorRadius;
        /** @type {Map<string, object>} current action per actor id */
        this._current = new Map();
        // Reachability memory per actor id: Map key →
        // { interactionId, targetId, label }. Transient, never serialized.
        // Emits only on transitions (entered/left reach), never per step.
        // Cost is actors × entities × definitions per step — trivial at
        // room scale; revisit if crowds ever arrive.
        /** @type {Map<string, Map<string, object>>} */
        this._reach = new Map();
    }

    getCurrentAction(actorId) {
        return this._current.get(actorId) ?? null;
    }

    update(dt) {
        // Reachability first: transitions are reported against the world as
        // it stands this step, before fresh intents take effect.
        this._trackReachability();
        for (const actor of this.world.entitiesWithComponent('actor')) {
            const intent = this.intentSystem.getIntent(actor.id);
            if (!intent) continue;
            if (intent.type === 'cancel') {
                this.movementSystem.stop(actor);
                this.movementSystem.observer.discardStaged();
                this._current.delete(actor.id);
                this.intentSystem.clearIntent(actor.id);
                continue;
            }
            if (intent.type === 'moveTo') {
                this._current.delete(actor.id);
                this.movementSystem.moveTo(actor, intent.position, { arrivalRadius: intent.arrivalRadius ?? 0.1 });
                this.intentSystem.clearIntent(actor.id);
                continue;
            }
            if (intent.type === 'move') {
                // Held steering: re-derive a far target from the held
                // direction each step so arrival never "completes" mid-hold.
                // steer(), not moveTo(): continuous locomotion is not a new
                // destination, so movement transition tracking carries
                // across steps instead of re-arming (and re-reporting) one.
                this._current.delete(actor.id);
                const d = intent.direction;
                const len = Math.sqrt(d.x * d.x + d.z * d.z) || 1;
                const p = actor.transform.position;
                this.movementSystem.observer.discardStaged();
                this.movementSystem.steer(actor, {
                    x: p.x + (d.x / len) * 50,
                    y: p.y,
                    z: p.z + (d.z / len) * 50,
                }, { arrivalRadius: 0.1 });
                actor.transform.yaw = Math.atan2(d.x, d.z);
                this.intentSystem.clearIntent(actor.id);
                continue;
            }
            if (intent.type === 'interact') {
                this.movementSystem.observer.discardStaged();
                this._startInteract(actor, intent);
                this.intentSystem.clearIntent(actor.id);
            }
        }

        // Advance in-flight move-to-interact actions.
        for (const [actorId, action] of this._current) {
            const actor = this.world.getEntity(actorId);
            const target = this.world.getEntity(action.targetId);
            if (!actor || !target) {
                this._current.delete(actorId);
                continue;
            }
            if (this.interactionSystem.isWithinRange(action.definition, actor, target)) {
                this.movementSystem.stop(actor);
                this._complete(actor, target, action);
                this._current.delete(actorId);
            } else if (!this.movementSystem.isMoving(actor)) {
                // Could not get closer (blocked with nowhere to slide).
                this._fail(action, actor, target, 'cannot reach target');
                this._current.delete(actorId);
            }
        }
    }

    // Report available-and-in-reach interactions ONLY as they enter or
    // leave reach — the semantic behind the "E — ..." prompt, for
    // observers that cannot see the HUD. Standing inside reach reports
    // nothing further, no matter how many steps pass.
    _trackReachability() {
        for (const actor of this.world.entitiesWithComponent('actor')) {
            const was = this._reach.get(actor.id) ?? new Map();
            const now = new Map();
            for (const target of this.world.allEntities()) {
                if (target.id === actor.id) continue;
                for (const found of this.interactionSystem.discover(actor, target, this.world)) {
                    if (!found.available) continue;
                    if (!this.interactionSystem.isWithinRange(found.definition, actor, target)) continue;
                    const key = `${found.id}\n${target.id}`;
                    now.set(key, { interactionId: found.id, targetId: target.id, label: found.label });
                    if (!was.has(key)) {
                        this.observe({
                            category: 'interaction', type: 'reachable',
                            actorId: actor.id, targetId: target.id,
                            interactionId: found.id, label: found.label,
                        });
                    }
                }
            }
            for (const [key, info] of was) {
                if (!now.has(key)) {
                    this.observe({
                        category: 'interaction', type: 'unreachable',
                        actorId: actor.id, targetId: info.targetId,
                        interactionId: info.interactionId, label: info.label,
                    });
                }
            }
            this._reach.set(actor.id, now);
        }
    }

    _startInteract(actor, intent) {
        const target = this.world.getEntity(intent.targetId);
        const definition = this.interactionSystem.getDefinition(intent.interactionId);
        if (!target || !definition) {
            this._fail({ interactionId: intent.interactionId, targetId: intent.targetId }, actor, target, 'unknown target or interaction');
            return;
        }
        const ctx = { actor, target, world: this.world, interaction: definition };
        const { ok, failures } = this.interactionSystem.checkFullyValid(definition, actor, target, this.world);
        if (ok) {
            this._complete(actor, target, { definition, targetId: target.id, interactionId: definition.id });
            return;
        }
        const rangeOnly = failures.every((f) => f.startsWith('out of range'));
        if (rangeOnly) {
            // Move-to-interact: steer into range, complete on arrival.
            this.movementSystem.moveTo(actor, target.transform.position, { arrivalRadius: definition.range * 0.9 });
            this._current.set(actor.id, { definition, targetId: target.id, interactionId: definition.id });
        } else {
            this._fail({ definition, targetId: target.id, interactionId: definition.id }, actor, target, failures.join('; '));
        }
    }

    _complete(actor, target, action) {
        const ctx = { actor, target, world: this.world, interaction: action.definition };
        const applied = applyAllEffects(this.world, action.definition.effects, ctx);
        if (!applied.ok) {
            this._fail(action, actor, target, applied.failures.join('; '));
            return;
        }
        const record = {
            category: 'action', type: 'completed',
            actorId: actor.id, targetId: target.id, interactionId: action.interactionId,
            resultingState: target.state,
        };
        this.observe(record);
        this.eventBus?.emit('action:completed', record);
    }

    _fail(action, actor, target, reason) {
        const record = {
            category: 'action', type: 'failed',
            actorId: actor?.id ?? null, targetId: target?.id ?? action.targetId ?? null,
            interactionId: action.interactionId ?? null, reason,
        };
        this.observe(record);
        this.eventBus?.emit('action:failed', record);
    }
}
