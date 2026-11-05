// Engine — composition root for the Ethereal simulation side.
//
// Wires World + generic gameplay systems together behind one update(dt).
// Knows nothing about DOM, Canvas, WebGL, or content: definitions and
// the observation sink arrive from the composition root (game/main.js).

import { EventBus } from './events.js';
import { IntentSystem } from './intent.js';
import { InteractionSystem } from './interaction.js';
import { MovementSystem } from './movement.js';
import { ActionSystem } from './action.js';
import { ObservationSystem } from './observation.js';

export class Engine {
    constructor(world, { observation = null, now = null } = {}) {
        this.world = world;
        this.eventBus = new EventBus();
        this.observationSystem = observation ?? new ObservationSystem();
        this.intentSystem = new IntentSystem(this.eventBus, now ?? (() => performance.now()));
        this.interactionSystem = new InteractionSystem();
        this.movementSystem = new MovementSystem({
            observation: (record) => this.observationSystem.emit(record),
        });
        this.actionSystem = new ActionSystem({
            world,
            intentSystem: this.intentSystem,
            interactionSystem: this.interactionSystem,
            movementSystem: this.movementSystem,
            eventBus: this.eventBus,
            observation: (record) => this.observationSystem.emit(record),
        });
    }

    /** Advance the simulation by one fixed step (seconds). */
    update(dt) {
        this.actionSystem.update(dt);
        this.movementSystem.update(dt, this.world);
        this.world.update(dt);
    }
}
