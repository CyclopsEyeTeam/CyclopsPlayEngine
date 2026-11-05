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
import { MovementSystem } from '../movement/MovementSystem.js?v=space-seam-1';
import { EffectSystem } from '../effects/EffectSystem.js';
import { ActionSystem } from '../action/ActionSystem.js?v=direct-interaction-v2-1';
import { registerContentInteractions } from '../content/interactions.js?v=manaic-v0-1';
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
    }

    /** Advance the simulation by one fixed step (seconds). */
    update(dt) {
        this.actionSystem.update(dt);
        this.movementSystem.update(dt, this.world);
        this.world.update(dt);
        // Final phase: moments announced this step — by World timers or by
        // opted-in movement outcomes — read the World exactly as Action,
        // Movement and World timers left it.
        this.worldMoments.resolveStep(dt, this.movementSystem.takeOutcomes());
        this.lastSimTimestamp = performance.now();
    }
}
