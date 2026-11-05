// G3: health, damage, heal, destroyed reactions, range and cooldown in the Play Kit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installHeadless, engineImport } from '../../../lounge/headless.mjs';

const ENGINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
installHeadless();
const E = (p) => engineImport(ENGINE, p);
const { checkKit, registerKitKinds, registerKitEffects, registerKitVerbs, makeKitRuntime, compileEffects, KIT_EVENTS, DESTROYED } = await E('src/content/playKit.js');
const { getEntityDefinition } = await E('src/content/ContentRegistry.js');
await E('src/content/entities.js');
const { World } = await E('src/world/World.js');
const { Engine } = await E('src/engine/Engine.js');

const RAW = {
    title: 'Beacon',
    kinds: {
        beacon: { color: '#ffcc00', states: { LIT: '#ffcc00', DESTROYED: '#333333' }, initial: 'LIT', health: { max: 5 } },
        walker: { color: '#33aa33', health: { max: 10 } },
        rock: { color: '#888888' },
    },
    verbs: [{ id: 'attack', on: 'beacon', cooldown: 2, do: [{ damage: '@target', amount: 1 }] }],
    routines: { fall: [{ lose: 'The beacon fell' }] },
    when: [{ tag: 'beacon', state: 'DESTROYED', run: 'fall' }],
};

function build(raw = RAW, { now = () => 0 } = {}) {
    const { kit, issues } = checkKit(raw);
    assert.deepEqual(issues, []);
    registerKitKinds(kit);
    const world = new World();
    const engine = new Engine(world);
    const spawn = (kind, id, x = 0, y = 0) => world.spawnEntity(getEntityDefinition(`kit:${kind}`).create({ x, y }, id));
    spawn('beacon', 'beacon-1', 10, 0);
    spawn('walker', 'walker-1', 0, 0);
    spawn('rock', 'rock-1', 50, 0);
    const actor = world.getEntity('walker-1');
    const runtime = makeKitRuntime(kit, { world, actor, now });
    registerKitEffects(engine.effectSystem);
    registerKitVerbs(engine.interactionSystem, kit, { runtime });
    const seen = { destroyed: [], end: [] };
    engine.eventBus.on(KIT_EVENTS.destroyed, (p) => seen.destroyed.push(p));
    engine.eventBus.on(KIT_EVENTS.end, (p) => seen.end.push(p));
    engine.eventBus.on('entity:stateChanged', ({ entityId, next }) => {
        const effects = runtime.react(world.getEntity(entityId), next);
        if (effects.length) engine.effectSystem.apply(effects);
    });
    return { kit, world, engine, actor, runtime, seen };
}
const hit = (t, id, amount, key = 'damage') => compileEffects([{ [key]: id, amount }], { actor: t.actor, target: t.world.getEntity(id), world: t.world, kit: t.kit, runtime: t.runtime });

test('makeThing gives a kind with health a health component', () => {
    const t = build();
    assert.deepEqual(t.world.getEntity('beacon-1').components.health, { current: 5, max: 5 });
    assert.equal(t.world.getEntity('rock-1').components.health, undefined);
});

test('damage clamps at 0 and destroys once', () => {
    const t = build();
    t.engine.effectSystem.apply([...hit(t, 'beacon-1', 4), ...hit(t, 'beacon-1', 4)]);
    const beacon = t.world.getEntity('beacon-1');
    assert.equal(beacon.components.health.current, 0);
    assert.equal(beacon.state, DESTROYED);
    assert.deepEqual(t.seen.destroyed, [{ id: 'beacon-1', kind: 'beacon' }]);
    t.engine.effectSystem.apply(hit(t, 'beacon-1', 4));
    assert.equal(t.seen.destroyed.length, 1);
    assert.equal(beacon.components.health.current, 0);
});

test('heal never exceeds max, and never revives a destroyed thing', () => {
    const t = build();
    t.engine.effectSystem.apply(hit(t, 'beacon-1', 2));
    t.engine.effectSystem.apply(hit(t, 'beacon-1', 9, 'heal'));
    assert.equal(t.world.getEntity('beacon-1').components.health.current, 5);
    t.engine.effectSystem.apply(hit(t, 'beacon-1', 5));
    t.engine.effectSystem.apply(hit(t, 'beacon-1', 3, 'heal'));
    assert.equal(t.world.getEntity('beacon-1').components.health.current, 0);
});

test('damage to a thing with no health does nothing', () => {
    const t = build();
    t.engine.effectSystem.apply([{ type: 'kitHealth', targetId: 'rock-1', delta: -3 }, { type: 'kitHealth', targetId: 'nobody', delta: -3 }]);
    assert.equal(t.world.getEntity('rock-1').state, 'HERE');
    assert.equal(t.seen.destroyed.length, 0);
});

test('when DESTROYED reaction runs a lose', () => {
    const t = build();
    t.engine.effectSystem.apply([...hit(t, 'beacon-1', 4), ...hit(t, 'beacon-1', 4)]);
    assert.deepEqual(t.seen.end, [{ won: false, text: 'The beacon fell' }]);
});

test('cooldown makes a verb unavailable with a reason, then available after the cooldown', () => {
    let clock = 0;
    const t = build(RAW, { now: () => clock });
    const find = () => t.engine.interactionSystem.discover(t.actor, t.world.getEntity('beacon-1'), t.world).find((a) => a.id === 'kit:attack');
    assert.equal(find().available, true);
    t.engine.effectSystem.apply(find().definition.getEffects({ actor: t.actor, target: t.world.getEntity('beacon-1'), world: t.world }));
    assert.equal(t.world.getEntity('beacon-1').components.health.current, 4);
    clock = 1.5;
    assert.deepEqual([find().available, find().reasons], [false, ['cooling down']]);
    clock = 2;
    assert.equal(find().available, true);
});

test('a destroyed target offers no kit verbs', () => {
    const t = build();
    t.engine.effectSystem.apply(hit(t, 'beacon-1', 5));
    const offered = t.engine.interactionSystem.discover(t.actor, t.world.getEntity('beacon-1'), t.world).filter((a) => a.id.startsWith('kit:') && a.available);
    assert.deepEqual(offered, []);
});

test('health condition: below and atLeast', () => {
    const raw = { ...RAW, verbs: [
        { id: 'finish', on: 'beacon', if: [{ health: '@target', below: 3 }], do: [{ damage: '@target', amount: 9 }] },
        { id: 'mend', on: 'beacon', if: [{ health: '@target', atLeast: 5 }], do: [{ heal: '@target', amount: 1 }] },
    ] };
    const t = build(raw);
    const avail = () => Object.fromEntries(t.engine.interactionSystem.discover(t.actor, t.world.getEntity('beacon-1'), t.world).filter((a) => a.id.startsWith('kit:')).map((a) => [a.id, a.available]));
    assert.deepEqual(avail(), { 'kit:finish': false, 'kit:mend': true });
    t.engine.effectSystem.apply(hit(t, 'beacon-1', 3));
    assert.deepEqual(avail(), { 'kit:finish': true, 'kit:mend': false });
});

test('checkKit refuses health.max 0, a negative damage amount, and cooldown 0', () => {
    const bad = (patch) => checkKit({ ...RAW, ...patch }).issues.join(' | ');
    assert.match(bad({ kinds: { ...RAW.kinds, beacon: { ...RAW.kinds.beacon, health: { max: 0 } } } }), /kit\.kinds\.beacon\.health\.max/);
    assert.match(bad({ verbs: [{ id: 'a', on: 'beacon', do: [{ damage: '@target', amount: -2 }] }] }), /amount/);
    assert.match(bad({ verbs: [{ id: 'a', on: 'beacon', cooldown: 0, do: [{ damage: '@target', amount: 1 }] }] }), /cooldown/);
    assert.match(bad({ verbs: [{ id: 'a', on: 'beacon', do: [{ damage: 'ghost', amount: 1 }] }] }), /damage/);
    assert.match(bad({ verbs: [{ id: 'a', on: 'beacon', if: [{ health: '@target' }], do: [{ say: 'x' }] }] }), /health/);
});
