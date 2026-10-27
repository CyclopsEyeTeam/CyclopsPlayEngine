// interactions.js — content-level InteractionDefinitions.
//
// This is the file that gives meaning to Chop/Mine/Open/Close/Take/Inspect.
// The engine's InteractionSystem never hard-codes any of this — it just
// matches targetTags and evaluates generic requirements (see
// src/interaction/RequirementEvaluator.js). Adding a new interaction means
// adding a new definition here, not touching engine code.
//
// Registration order matters a little: InteractionSystem.getDefaultInteraction
// picks the first *currently available* definition whose targetTags match,
// in registration order. Registering the "active" verb (chop/mine/take/open/
// close) before "inspect" means the verb wins as the left-click default
// whenever it's possible, and inspect is the sensible fallback otherwise.

import { registerGoblinBellInteractions } from './goblinBellContent.js';
import { registerCommonsInteractions } from './commonsContent.js';

export function registerContentInteractions(interactionSystem) {
    interactionSystem.register({
        id: 'chop',
        label: 'Chop',
        targetTags: ['choppable'],
        requirements: [
            { type: 'actorHasCapability', capability: 'chop' },
            { type: 'targetStateIn', states: ['AVAILABLE'] },
            { type: 'inRange' },
        ],
        range: 42,
        duration: 2.0,
        getEffects: (ctx) => [
            { type: 'giveItem', actorId: ctx.actor.id, itemId: 'log', amount: 1 },
            { type: 'changeEntityState', targetId: ctx.target.id, state: 'DEPLETED' },
            {
                type: 'scheduleAfter',
                delaySeconds: 6,
                effects: [{ type: 'changeEntityState', targetId: ctx.target.id, state: 'AVAILABLE' }],
            },
        ],
    });

    interactionSystem.register({
        id: 'mine',
        label: 'Mine',
        // This semantic impact is valid with zero Manaic listeners. Rock's
        // existing response is local shake/tint only, so a map can opt the
        // event into Manaic without duplicating a Particle or Light path.
        worldEvent: { type: 'impact', magnitude: 0.7 },
        targetTags: ['mineable'],
        requirements: [
            { type: 'actorHasCapability', capability: 'mine' },
            { type: 'targetStateIn', states: ['AVAILABLE'] },
            { type: 'inRange' },
        ],
        range: 42,
        duration: 2.6,
        getEffects: (ctx) => [
            { type: 'giveItem', actorId: ctx.actor.id, itemId: 'ore', amount: 1 },
            { type: 'changeEntityState', targetId: ctx.target.id, state: 'DEPLETED' },
            {
                type: 'scheduleAfter',
                delaySeconds: 8,
                effects: [{ type: 'changeEntityState', targetId: ctx.target.id, state: 'AVAILABLE' }],
            },
        ],
    });

    interactionSystem.register({
        id: 'take',
        label: 'Take',
        targetTags: ['takeable'],
        requirements: [
            { type: 'actorHasCapability', capability: 'take' },
            { type: 'targetStateIn', states: ['AVAILABLE'] },
            { type: 'inRange' },
        ],
        range: 36,
        duration: 0,
        getEffects: (ctx) => {
            const item = ctx.target.components.item;
            return [
                { type: 'giveItem', actorId: ctx.actor.id, itemId: item.itemId, amount: item.amount },
                { type: 'removeEntity', targetId: ctx.target.id },
            ];
        },
    });

    interactionSystem.register({
        id: 'open',
        label: 'Open',
        targetTags: ['openable'],
        requirements: [
            { type: 'actorHasCapability', capability: 'open' },
            { type: 'targetStateIn', states: ['CLOSED'] },
            { type: 'inRange' },
        ],
        range: 44,
        duration: 0.3,
        getEffects: (ctx) => {
            const effects = [{ type: 'changeEntityState', targetId: ctx.target.id, state: 'OPEN' }];
            if (ctx.target.tags.has('passableWhenOpen')) {
                effects.push({ type: 'changeCollision', targetId: ctx.target.id, blocksMovement: false });
            }
            return effects;
        },
    });

    interactionSystem.register({
        id: 'close',
        label: 'Close',
        targetTags: ['openable'],
        requirements: [
            { type: 'actorHasCapability', capability: 'open' },
            { type: 'targetStateIn', states: ['OPEN'] },
            { type: 'inRange' },
        ],
        range: 44,
        duration: 0.3,
        getEffects: (ctx) => {
            const effects = [{ type: 'changeEntityState', targetId: ctx.target.id, state: 'CLOSED' }];
            if (ctx.target.tags.has('passableWhenOpen')) {
                effects.push({ type: 'changeCollision', targetId: ctx.target.id, blocksMovement: true });
            }
            return effects;
        },
    });

    interactionSystem.register({
        id: 'inspect',
        label: 'Inspect',
        targetTags: ['inspectable'],
        requirements: [{ type: 'actorHasCapability', capability: 'inspect' }],
        range: 100000, // inspecting doesn't require walking over — it's a look, not a touch
        duration: 0,
        getEffects: (ctx) => [
            {
                type: 'emitEvent',
                eventName: 'interaction:inspected',
                payload: { targetId: ctx.target.id, targetType: ctx.target.type, state: ctx.target.state },
            },
        ],
    });

    // Goblin Bell Slingshot's release: inert for every entity without the
    // `goblin-sling` tag. Its definition lives with the creation's content.
    registerGoblinBellInteractions(interactionSystem);

    // The Commons' verbs (sit, rise, ring, light, snuff, leave-mark): inert for
    // every entity without the Commons' own tags.
    registerCommonsInteractions(interactionSystem);
}
