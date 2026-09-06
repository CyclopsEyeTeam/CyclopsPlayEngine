// entities.js — content-level entity factories.
//
// Every factory here just calls the engine's generic createEntity() with a
// particular combination of tags and components. There is no inheritance
// hierarchy (no `Tree extends ResourceNode`) — a Tree and a Rock share
// nothing except that they both happen to have a `renderable` and a
// `collision` component and a tag the interaction registry cares about.
//
// The engine never imports this file. Only src/content/testWorld.js and
// src/content/interactions.js (for effect factories) reference it.

import { createEntity } from '../world/Entity.js';
import { Inventory } from '../inventory/Inventory.js';
import { registerEntityDefinition } from './ContentRegistry.js';

export function createPlayer(position) {
    return createEntity({
        id: 'player',
        type: 'player',
        position,
        state: 'IDLE',
        tags: ['inspectable'],
        components: {
            renderable: { shape: 'circle', radius: 10, color: '#3aa3ff' },
            collision: { blocksMovement: true },
            movement: { speed: 130, target: null, arrivalRadius: 2 },
            actor: {},
            capabilities: new Set(['move', 'inspect', 'take', 'chop', 'mine', 'open']),
            inventory: new Inventory(),
        },
    });
}

export function createTree(position, id) {
    return createEntity({
        id,
        type: 'tree',
        position,
        state: 'AVAILABLE',
        tags: ['inspectable', 'choppable'],
        components: {
            renderable: {
                shape: 'circle',
                radius: 15,
                colorByState: { AVAILABLE: '#2e7d32', DEPLETED: '#8d6e63' },
                // Cyclops Depth (spec sections 8/9): Tree is the one piece
                // of test content tall enough to plausibly hide something
                // standing behind it, so it opts into reactive occlusion —
                // a generic component flag DepthSystem reads, not a
                // `type === 'tree'` check anywhere in engine code.
                occludes: true,
            },
            collision: { blocksMovement: true },
            // Content-authored presentation responses (see
            // src/presentation/PresentationState.js for the engine defaults
            // every response here is overriding). A Tree reacting to Chop
            // completion isn't hardcoded anywhere in engine code — this is
            // the ONLY place "a chopped tree shakes and calls it an impact"
            // is decided. Anything not listed here (hover, press, targeted)
            // just uses the generic engine default.
            presentation: {
                responses: {
                    // The moment of the hit: a short shake, self-described
                    // as "impact" so a future observer doesn't have to
                    // guess that from the visual alone.
                    actionCompleted: {
                        visual: { shake: 5, tintColor: '#a5d6a7', tintAlpha: 0.35, durationMs: 260 },
                        semantic: { meaning: 'impact' },
                    },
                },
            },
        },
    });
}

export function createRock(position, id) {
    return createEntity({
        id,
        type: 'rock',
        position,
        state: 'AVAILABLE',
        tags: ['inspectable', 'mineable'],
        components: {
            renderable: {
                shape: 'circle',
                radius: 13,
                colorByState: { AVAILABLE: '#78716c', DEPLETED: '#d6d3d1' },
            },
            collision: { blocksMovement: true },
            // Visually distinct from Tree's reaction on purpose (spec asks
            // for "similar but visually distinct"): a paler, sparser spark
            // instead of a leafy shake, still self-labeled "impact".
            presentation: {
                responses: {
                    actionCompleted: {
                        visual: { shake: 2, tintColor: '#fff59d', tintAlpha: 0.5, durationMs: 220 },
                        semantic: { meaning: 'impact' },
                    },
                },
            },
        },
    });
}

export function createDoor(position, id) {
    return createEntity({
        id,
        type: 'door',
        position,
        state: 'CLOSED',
        tags: ['inspectable', 'openable', 'passableWhenOpen'],
        components: {
            renderable: {
                shape: 'rect',
                width: 30,
                height: 10,
                colorByState: { CLOSED: '#6d4c41', OPEN: '#c9b8a8' },
            },
            collision: { blocksMovement: true },
            // A door reacting to its own state changing should look like a
            // door reacting — a swing, not a generic color flash. This
            // overrides `stateChanged`'s default tint down to nothing
            // (tintAlpha: 0) and drives rotation instead, proving the same
            // trigger can express itself through a completely different
            // visible property depending purely on what content asks for.
            presentation: {
                responses: {
                    stateChanged: {
                        visual: { rotation: 0.4, tintAlpha: 0, durationMs: 260 },
                        semantic: { meaning: 'swing' },
                    },
                },
            },
        },
    });
}

export function createChest(position, id) {
    return createEntity({
        id,
        type: 'chest',
        position,
        state: 'CLOSED',
        tags: ['inspectable', 'openable'],
        components: {
            renderable: {
                shape: 'rect',
                width: 26,
                height: 20,
                colorByState: { CLOSED: '#8d6e63', OPEN: '#d7ccc8' },
            },
            collision: { blocksMovement: true },
            // A different property again — a lid "pop" (scale bounce)
            // instead of Door's swing or Tree/Rock's shake+tint. Same
            // engine trigger (stateChanged), three different visible
            // expressions, all content-decided.
            presentation: {
                responses: {
                    stateChanged: {
                        visual: { scale: 1.18, tintAlpha: 0, durationMs: 220 },
                        semantic: { meaning: 'pop' },
                    },
                },
            },
        },
    });
}

export function createGroundItem(position, itemId, amount, id) {
    return createEntity({
        id,
        type: 'groundItem',
        position,
        state: 'AVAILABLE',
        tags: ['inspectable', 'takeable'],
        components: {
            renderable: { shape: 'rect', width: 10, height: 10, color: '#a1662f' },
            collision: { blocksMovement: false },
            item: { itemId, amount },
        },
    });
}

// ---- content registry -------------------------------------------------
//
// Registering here (a module-level side effect, same spirit as
// registerContentInteractions) is what lets Cyclops Map's entity palette
// discover Tree/Rock/Door/Chest/Ground Item without the editor's own code
// ever naming them. `id` matches each factory's `type` string exactly —
// that's also the "definition" field a saved map stores per instance (see
// MapSerializer.js), so a placed instance and its factory always agree on
// which definition produced it.
//
// Player is registered too, but tagged 'special': it exists exactly once
// per world (as a spawn point Cyclops Map lets you drag like anything
// else), so it's excluded from a normal entity-placement palette rather
// than offered as something you can place additional copies of.

registerEntityDefinition({
    id: 'tree',
    label: 'Tree',
    category: 'entity',
    create: (position, id) => createTree(position, id),
});

registerEntityDefinition({
    id: 'rock',
    label: 'Rock',
    category: 'entity',
    create: (position, id) => createRock(position, id),
});

registerEntityDefinition({
    id: 'door',
    label: 'Door',
    category: 'entity',
    create: (position, id) => createDoor(position, id),
});

registerEntityDefinition({
    id: 'chest',
    label: 'Chest',
    category: 'entity',
    create: (position, id) => createChest(position, id),
});

registerEntityDefinition({
    id: 'groundItem',
    label: 'Ground Log',
    category: 'entity',
    create: (position, id, params = {}) => createGroundItem(position, params.itemId ?? 'log', params.amount ?? 1, id),
    // The reverse of `create`'s `params` — what a saved instance needs to
    // remember beyond position/state to be rebuilt identically later.
    extractParams: (entity) => ({ itemId: entity.components.item.itemId, amount: entity.components.item.amount }),
});

registerEntityDefinition({
    id: 'player',
    label: 'Player',
    category: 'special',
    create: (position) => createPlayer(position),
});
