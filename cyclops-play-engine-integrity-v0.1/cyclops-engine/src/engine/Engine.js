// Engine — composition root for the simulation side of Cyclops.
//
// Wires World + the generic gameplay systems (Interaction, Intent, Action,
// Effect, Movement) together and exposes one update(dt) entry point. This
// file knows nothing about Canvas, DOM, or mouse/keyboard — see main.js for
// where rendering and input attach to what's built here.
//
// It also owns a tiny bit of instrumentation (a timestamp for "last time
// the simulation consumed state") used purely for the debug overlay.

import { EventBus } from '../events/EventBus.js';
import { InteractionSystem } from '../interaction/InteractionSystem.js?v=direct-interaction-v2-2';
import { IntentSystem } from '../intent/IntentSystem.js';
import { MovementSystem } from '../movement/MovementSystem.js?v=space-seam-2';
import { EffectSystem } from '../effects/EffectSystem.js';
import { ActionSystem } from '../action/ActionSystem.js?v=direct-interaction-v2-1';
import { registerContentInteractions } from '../content/interactions.js?v=manaic-v0-1';
import { makeRng } from '../content/playKit.js';
import { WorldMomentResolver } from '../world-moment/WorldMomentResolver.js';

export class Engine {
    constructor(world) {
        this.world = world;
        this.eventBus = new EventBus();
        this.intentSystem = new IntentSystem(this.eventBus);
        this.interactionSystem = new InteractionSystem();
        this.movementSystem = new MovementSystem(this.eventBus);
        if (world.space?.ownsMovement) this.movementSystem.space = world.space;
        this.effectSystem = new EffectSystem(world, this.eventBus);
        this.actionSystem = new ActionSystem({
            world,
            eventBus: this.eventBus,
            intentSystem: this.intentSystem,
            interactionSystem: this.interactionSystem,
            movementSystem: this.movementSystem,
            effectSystem: this.effectSystem,
        });

        registerContentInteractions(this.interactionSystem);

        // R3 World-Timed Resolution: world-owned moments armed through the
        // existing effect path resolve in the final phase of a step. Inert
        // when the World authors no world-moment definitions.
        this.worldMoments = new WorldMomentResolver({ world, effectSystem: this.effectSystem });

        this.lastSimTimestamp = 0;

        // G1 game systems: toolkit games add systems that run each step after
        // world.update and before world moments. Empty by default (no change).
        this._systems = [];
        this._started = false;
        this._time = 0;
        this._gameExtra = {};
        // Default ctx.rng: one stream per name for this engine's life (a match injects its own seeded ones).
        this._streams = new Map();
        this._rng = (stream = '') => {
            const key = String(stream);
            if (!this._streams.has(key)) this._streams.set(key, makeRng(0, key));
            return this._streams.get(key);
        };
    }

    /** Game time in seconds: the sum of every step's dt so far (G1 ctx.time). */
    get time() {
        return this._time;
    }

    /** Add a game system `{ id, update(dt, ctx) }`; only before the first update. */
    addSystem(system) {
        if (this._started) throw new Error('addSystem after the first update');
        if (!system || typeof system.update !== 'function') throw new Error('addSystem needs an update(dt, ctx) function');
        if (this._systems.some((s) => s.id === system.id)) throw new Error(`duplicate system id: ${system.id}`);
        this._systems.push(system);
    }

    /** Merge fields (e.g. rng, time) into the ctx handed to systems. */
    setGameContext(extra) {
        Object.assign(this._gameExtra, extra);
    }

    /** Advance the simulation by one fixed step (seconds). */
    update(dt) {
        this.actionSystem.update(dt);
        this.movementSystem.update(dt, this.world);
        this.world.update(dt);
        this._started = true;
        this._time += dt;
        if (this._systems.length) {
            const ctx = {
                world: this.world,
                eventBus: this.eventBus,
                effectSystem: this.effectSystem,
                rng: this._rng,
                time: this._time,
                ...this._gameExtra,
            };
            for (const system of this._systems) system.update(dt, ctx);
        }
        // Final phase: moments announced this step — by World timers or by
        // opted-in movement outcomes — read the World exactly as Action,
        // Movement and World timers left it.
        this.worldMoments.resolveStep(dt, this.movementSystem.takeOutcomes());
        this.lastSimTimestamp = performance.now();
    }
}
