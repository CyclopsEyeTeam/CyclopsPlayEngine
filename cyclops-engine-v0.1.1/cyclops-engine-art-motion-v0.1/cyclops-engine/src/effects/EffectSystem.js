// EffectSystem — the reusable boundary between "an interaction completed"
// and "the world/actor actually changed."
//
// Content never manipulates inventories or entity state directly inline
// inside an interaction's completion logic — it returns a list of Effect
// descriptors, and this system knows how to apply each one. That keeps
// content declarative and gives future systems (skill progression, quest
// tracking, NPC reactions) one place to observe world changes, via events,
// without touching the content that produced them.
//
// Effect shapes:
//   { type: 'giveItem', actorId, itemId, amount }
//   { type: 'removeItem', actorId, itemId, amount }
//   { type: 'changeEntityState', targetId, state }
//   { type: 'changeCollision', targetId, blocksMovement }
//   { type: 'spawnEntity', factory }        // factory() => entity, already positioned
//   { type: 'removeEntity', targetId }
//   { type: 'scheduleAfter', delaySeconds, effects }  // apply a nested effect list later
//   { type: 'emitEvent', eventName, payload }

export class EffectSystem {
    constructor(world, eventBus) {
        this.world = world;
        this.eventBus = eventBus;
        this.handlers = new Map();

        this.register('giveItem', (effect) => {
            const actor = this.world.getEntity(effect.actorId);
            if (!actor?.components.inventory) return;
            actor.components.inventory.add(effect.itemId, effect.amount ?? 1);
            this.eventBus?.emit('inventory:changed', {
                actorId: actor.id,
                itemId: effect.itemId,
                inventory: actor.components.inventory,
            });
        });

        this.register('removeItem', (effect) => {
            const actor = this.world.getEntity(effect.actorId);
            if (!actor?.components.inventory) return;
            actor.components.inventory.remove(effect.itemId, effect.amount ?? 1);
            this.eventBus?.emit('inventory:changed', {
                actorId: actor.id,
                itemId: effect.itemId,
                inventory: actor.components.inventory,
            });
        });

        this.register('changeEntityState', (effect) => {
            const target = this.world.getEntity(effect.targetId);
            if (!target) return;
            const previous = target.state;
            target.state = effect.state;
            this.eventBus?.emit('entity:stateChanged', { entityId: target.id, previous, next: effect.state });
        });

        this.register('changeCollision', (effect) => {
            const target = this.world.getEntity(effect.targetId);
            if (!target) return;
            target.components.collision = { ...(target.components.collision ?? {}), blocksMovement: effect.blocksMovement };
        });

        this.register('spawnEntity', (effect) => {
            const entity = effect.factory();
            this.world.spawnEntity(entity);
            this.eventBus?.emit('entity:spawned', { entityId: entity.id });
        });

        this.register('removeEntity', (effect) => {
            this.world.removeEntity(effect.targetId);
            this.eventBus?.emit('entity:removed', { entityId: effect.targetId });
        });

        this.register('scheduleAfter', (effect) => {
            this.world.scheduleAfter(effect.delaySeconds, () => this.apply(effect.effects));
        });

        this.register('emitEvent', (effect) => {
            this.eventBus?.emit(effect.eventName, effect.payload);
        });
    }

    register(type, handlerFn) {
        this.handlers.set(type, handlerFn);
    }

    /** Apply one or more effects in order. */
    apply(effects) {
        for (const effect of effects) {
            const handler = this.handlers.get(effect.type);
            if (!handler) {
                console.warn(`[EffectSystem] no handler for effect type "${effect.type}"`);
                continue;
            }
            handler(effect);
        }
    }
}
