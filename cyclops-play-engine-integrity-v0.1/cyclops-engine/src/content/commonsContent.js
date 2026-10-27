// The Commons — content for Cyclops Social Worlds experiment 1.
//
// A small green with a notice board, two benches, a hand bell, a lantern, a
// standing stone and a few trees. Nothing here keeps score, times anything or
// completes. Every act is an ordinary Interaction the World resolves: sitting
// takes a bench, ringing the bell is a passing state, lighting the lantern is
// a state the next visit can be authored from, and leaving a mark spawns an
// ordinary mark entity beside a place. What a mark SAYS never enters the
// World: an Interaction cannot read its Intent's parameters, so the words are
// held by whoever asked (the lounge) and bound to the mark only once the World
// reports the act complete. The lounge, not the World, remembers across visits:
// each visit's map is authored from that record at entry.
//
// Boundaries kept: no engine change; requirement types are the existing four;
// effects are existing effects; the one world moment chain (a bench noticing
// its sitter has walked off) uses R3 V1 as it stands: withinDistance / stateIn
// checks, changeEntityState / armWorldMoment outcomes.

import { createEntity } from '../world/Entity.js';
import { registerEntityDefinition } from './ContentRegistry.js';

export const COMMONS = Object.freeze({
    placeTag: 'commons-place',
    traceTag: 'commons-trace',
    markPrefix: 'mark-',
    markedEvent: 'commons:marked',
    seatWatchMoment: 'commons-seat-watch',
    seatNearMoment: 'commons-seat-near',
    seatReach: 44,          // px: a sitter further than this from the bench has left it
    seatWatchSeconds: 1,    // how often a taken bench looks for its sitter
    bellRingSeconds: 2.5,   // how long the bell is RINGING before it is STILL again
});

const define = (id, label, tags, components, state) => registerEntityDefinition({
    id, label, category: 'entity',
    create: (position, entityId) => createEntity({ id: entityId, type: id, position, state, tags: ['inspectable', ...tags], components: structuredClone(components) }),
});

define('commons-board', 'Commons notice board', [COMMONS.placeTag, 'commons-board'], {
    renderable: { shape: 'rect', width: 28, height: 16, color: '#a67c52', colorByState: { EMPTY: '#a67c52', MARKED: '#c9a46a' }, castsShadow: true },
    collision: { blocksMovement: true },
    presentation: { responses: { stateChanged: { durationMs: 300, visual: { scale: 1.1 } } } },
}, 'EMPTY');

define('commons-bench', 'Commons bench', [COMMONS.placeTag, 'commons-seat'], {
    renderable: { shape: 'rect', width: 34, height: 12, color: '#8d6e63', colorByState: { FREE: '#8d6e63', TAKEN: '#d7a86e' }, castsShadow: true },
    presentation: { responses: { stateChanged: { durationMs: 300, visual: { scale: 1.08 } } } },
}, 'FREE');

define('commons-bell', 'Commons hand bell', ['commons-bell'], {
    renderable: { shape: 'circle', radius: 8, color: '#c7b06a', colorByState: { STILL: '#c7b06a', RINGING: '#fff1a8' }, castsShadow: true },
    presentation: { responses: { stateChanged: { durationMs: 600, visual: { shake: 5, scale: 1.3, audio: 'goblin-bell-clang' } } } },
}, 'STILL');

define('commons-lantern', 'Commons lantern', ['commons-lantern'], {
    renderable: { shape: 'rect', width: 10, height: 22, color: '#5a5a5a', colorByState: { UNLIT: '#5a5a5a', LIT: '#ffd27a' }, castsShadow: true },
    presentation: { responses: { stateChanged: { durationMs: 400, visual: { scale: 1.2 } } } },
}, 'UNLIT');

define('commons-stone', 'Commons standing stone', [COMMONS.placeTag, 'commons-stone'], {
    renderable: { shape: 'rect', width: 18, height: 28, color: '#7d8591', castsShadow: true },
    collision: { blocksMovement: true },
}, 'STANDING');

define('commons-tree', 'Commons tree', ['commons-tree'], {
    renderable: { shape: 'circle', radius: 16, color: '#2f6b3a', occludes: true },
    collision: { blocksMovement: true },
}, 'GROWING');

/** Where the n-th mark at a place stands: a loose ring round it, so marks never stack. */
export function markSlot(place, index) {
    const angle = (index * 137.5 * Math.PI) / 180 + Math.PI / 6;
    const radius = 24 + 5 * Math.floor(index / 6);
    return { x: Math.round(place.x + Math.cos(angle) * radius), y: Math.round(place.y + Math.sin(angle) * radius) };
}

export const marksIn = (world) => [...world.allEntities()].filter((entity) => entity.type === 'commons-mark');
export const marksAt = (world, placeId) => marksIn(world).filter((entity) => entity.components.mark?.placeId === placeId);

/** A mark entity for a place, with the slot index remembered so a saved instance rebuilds in the same ring. */
export function createMark(position, id, params = {}) {
    const entity = createEntity({ id, type: 'commons-mark', position, state: 'LEFT', tags: ['inspectable', COMMONS.traceTag], components: {
        renderable: { shape: 'circle', radius: 5, color: '#e8dcc0', castsShadow: true },
        presentation: { responses: { depthPlacement: { visual: { depth: 1 } } } },
        mark: { placeId: params.placeId ?? null, slot: Number.isFinite(params.slot) ? params.slot : 0 },
    } });
    return entity;
}
registerEntityDefinition({
    id: 'commons-mark', label: 'Commons mark', category: 'entity',
    create: (position, id, params) => createMark(position, id, params),
    extractParams: (entity) => ({ placeId: entity.components.mark?.placeId ?? null, slot: entity.components.mark?.slot ?? 0 }),
});

/** The Commons' verbs. Registered after the generic verbs; priority 1 makes each the left-click default on its target. */
export function registerCommonsInteractions(interactionSystem) {
    interactionSystem.register({
        id: 'sit', label: 'Sit', priority: 1,
        targetTags: ['commons-seat'],
        requirements: [{ type: 'targetStateIn', states: ['FREE'] }, { type: 'inRange' }],
        range: 30, duration: 0.6,
        getEffects: (ctx) => [
            { type: 'changeEntityState', targetId: ctx.target.id, state: 'TAKEN' },
            // The bench watches for its sitter: a world moment chain that frees it once they have walked off.
            { type: 'armWorldMoment', momentId: COMMONS.seatWatchMoment, subjectId: ctx.target.id, after: COMMONS.seatWatchSeconds, cause: 'sit' },
        ],
    });

    interactionSystem.register({
        id: 'rise', label: 'Rise', priority: 1,
        targetTags: ['commons-seat'],
        requirements: [{ type: 'targetStateIn', states: ['TAKEN'] }, { type: 'inRange' }],
        range: 30, duration: 0.3,
        getEffects: (ctx) => [{ type: 'changeEntityState', targetId: ctx.target.id, state: 'FREE' }],
    });

    interactionSystem.register({
        id: 'ring', label: 'Ring', priority: 1,
        targetTags: ['commons-bell'],
        requirements: [{ type: 'targetStateIn', states: ['STILL'] }, { type: 'inRange' }],
        range: 30, duration: 0.2,
        getEffects: (ctx) => [
            { type: 'changeEntityState', targetId: ctx.target.id, state: 'RINGING' },
            { type: 'scheduleAfter', delaySeconds: COMMONS.bellRingSeconds, effects: [{ type: 'changeEntityState', targetId: ctx.target.id, state: 'STILL' }] },
        ],
    });

    interactionSystem.register({
        id: 'light', label: 'Light', priority: 1,
        targetTags: ['commons-lantern'],
        requirements: [{ type: 'targetStateIn', states: ['UNLIT'] }, { type: 'inRange' }],
        range: 30, duration: 0.4,
        getEffects: (ctx) => [{ type: 'changeEntityState', targetId: ctx.target.id, state: 'LIT' }],
    });

    interactionSystem.register({
        id: 'snuff', label: 'Snuff', priority: 1,
        targetTags: ['commons-lantern'],
        requirements: [{ type: 'targetStateIn', states: ['LIT'] }, { type: 'inRange' }],
        range: 30, duration: 0.4,
        getEffects: (ctx) => [{ type: 'changeEntityState', targetId: ctx.target.id, state: 'UNLIT' }],
    });

    // Leaving a mark: the act is the World's; the words are whoever asked's. The
    // mark appears beside the place, and the event names it so the asker can
    // bind the words to exactly that entity, and only once the World has done it.
    interactionSystem.register({
        id: 'leave-mark', label: 'Leave a mark',
        targetTags: [COMMONS.placeTag],
        requirements: [{ type: 'inRange' }],
        range: 36, duration: 0.8,
        getEffects: (ctx) => {
            const existing = marksAt(ctx.world, ctx.target.id);
            const slot = existing.reduce((max, mark) => Math.max(max, mark.components.mark?.slot ?? -1), -1) + 1;
            let n = marksIn(ctx.world).length + 1;
            while (ctx.world.getEntity(`${COMMONS.markPrefix}${n}`)) n++;
            const id = `${COMMONS.markPrefix}${n}`;
            const position = markSlot(ctx.target.position, slot);
            return [
                { type: 'spawnEntity', factory: () => createMark(position, id, { placeId: ctx.target.id, slot }) },
                ...(ctx.target.tags.has('commons-board') ? [{ type: 'changeEntityState', targetId: ctx.target.id, state: 'MARKED' }] : []),
                { type: 'emitEvent', eventName: COMMONS.markedEvent, payload: { actorId: ctx.actor.id, placeId: ctx.target.id, markId: id, slot, position } },
            ];
        },
    });
}
