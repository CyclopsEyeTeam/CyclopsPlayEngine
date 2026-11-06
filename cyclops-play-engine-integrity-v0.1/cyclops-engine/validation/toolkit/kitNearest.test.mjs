// Fix round T10: the `{ nearest: tag, within? }` selector (a towards target and a damage/heal target),
// and ruling T10b: geometry kits refuse unknown fields on kinds, verbs and roster entries.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installHeadless, engineImport } from '../../../lounge/headless.mjs';

const ENGINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
installHeadless();
const E = (p) => engineImport(ENGINE, p);
const { checkKit, compileEffects, makeKitRuntime, KIT_HEALTH, KIT_EVENTS } = await E('src/content/playKit.js');
const { PX_PER_METRE: M } = await E('src/space/spaceScale.js');

const KINDS = {
    unit: { size: { w: 0.6, d: 0.6, h: 1.7 }, speed: 3, health: { max: 10 } },
    seeker: { size: { w: 0.6, d: 0.6, h: 1.6 }, speed: 2, tags: ['foe'] },
};
const kitWith = (extra) => ({ kinds: KINDS, verbs: [{ id: 'hit', on: 'foe', do: [{ damage: '@target', amount: 1 }] }], ...extra });

/** A world stand-in: entities with id, position (px), state and tags. */
function fakeWorld(list) {
    const map = new Map(list.map((e) => [e.id, { state: 'READY', ...e, tags: new Set(e.tags) }]));
    return { getEntity: (id) => map.get(id) ?? null, allEntities: () => [...map.values()] };
}
const at = (x, y) => ({ x: x * M, y: y * M });

test('nearest is checked: a known tag, within in metres on geometry (px on tiles), no other keys', () => {
    const ok = checkKit(kitWith({ routines: { bite: [{ damage: { nearest: 'unit', within: 1.5 }, amount: 3 }, { spawn: 'seeker', at: { x: 1, y: 1 }, towards: { nearest: 'unit' } }] } }), { space: 'geometry' });
    assert.deepEqual(ok.issues, []);
    assert.deepEqual(ok.kit.routines.bite[0].damage, { nearest: 'unit', within: 1.5 * M });
    assert.deepEqual(ok.kit.routines.bite[1].towards, { nearest: 'unit' });
    const tile = checkKit({ kinds: { unit: { size: 10, speed: 30 }, seeker: { size: 10, tags: ['foe'] } }, verbs: [{ id: 'hit', on: 'foe', do: [{ damage: '@target', amount: 1 }] }], routines: { bite: [{ heal: { nearest: 'unit', within: 40 }, amount: 1 }] } });
    assert.deepEqual(tile.issues, []);
    assert.deepEqual(tile.kit.routines.bite[0].heal, { nearest: 'unit', within: 40 });
    const bad = (sel) => checkKit(kitWith({ routines: { bite: [{ damage: sel, amount: 1 }] } }), { space: 'geometry' }).issues.join('|');
    assert.match(bad({ nearest: 'ghost' }), /kit\.routines\.bite\[0\]\.damage: no kind carries the tag "ghost"/);
    assert.match(bad({ nearest: 'unit', within: 0 }), /kit\.routines\.bite\[0\]\.damage\.within: 0\.1 to 60 metres/);
    assert.match(bad({ nearest: 'unit', far: 1 }), /kit\.routines\.bite\[0\]\.damage: unknown field "far"/);
    const towards = checkKit(kitWith({ start: [{ spawn: 'seeker', at: { x: 1, y: 1 }, towards: { nearest: 'Bad Tag' } }] }), { space: 'geometry' });
    assert.match(towards.issues.join('|'), /kit\.start\[0\]\.towards: \{nearest: tag, within\?\}/);
});

test('damage nearest resolves from the routine subject; skips itself and DESTROYED; ties by id; none within does nothing', () => {
    const { kit } = checkKit(kitWith({ routines: { bite: [{ damage: { nearest: 'unit', within: 2 }, amount: 3 }] } }), { space: 'geometry' });
    const world = fakeWorld([
        { id: 'seeker-1', position: at(5, 5), tags: ['seeker', 'foe'] },
        { id: 'unit-b', position: at(6, 5), tags: ['unit'] },        // 1 m east
        { id: 'unit-a', position: at(5, 6), tags: ['unit'] },        // 1 m south: a tie, unit-a wins by id
        { id: 'unit-c', position: at(5.5, 5), tags: ['unit'], state: 'DESTROYED' },   // nearer but destroyed
        { id: 'unit-d', position: at(15, 5), tags: ['unit'] },
    ]);
    const runtime = makeKitRuntime(kit, { world, actor: { id: null, position: at(0, 0), components: {} } });
    const effects = runtime.run('bite', world.getEntity('seeker-1'));
    // `from`: the routine's subject, which a match's seat events name as the hitter (addendum A).
    assert.deepEqual(effects, [{ type: KIT_HEALTH, targetId: 'unit-a', delta: -3, from: 'seeker-1' }]);
    // Nothing within 2 m of a lone seeker: no effect at all.
    const far = fakeWorld([{ id: 'seeker-1', position: at(5, 5), tags: ['seeker', 'foe'] }, { id: 'unit-d', position: at(15, 5), tags: ['unit'] }]);
    assert.deepEqual(makeKitRuntime(kit, { world: far, actor: { id: null, position: at(0, 0), components: {} } }).run('bite', far.getEntity('seeker-1')), []);
    // A routine with no target resolves from the actor (the match's stand-in at the centre).
    const noTarget = makeKitRuntime(kit, { world, actor: { id: null, position: at(15, 6), components: {} } }).run('bite', null);
    assert.deepEqual(noTarget, [{ type: KIT_HEALTH, targetId: 'unit-d', delta: -3 }]);
});

test('in a verb, nearest resolves from @actor (never the actor itself)', () => {
    const { kit } = checkKit(kitWith({ verbs: [{ id: 'mend', on: 'foe', do: [{ heal: { nearest: 'unit' }, amount: 2 }] }] }), { space: 'geometry' });
    const world = fakeWorld([
        { id: 'unit-a', position: at(1, 1), tags: ['unit'] },
        { id: 'unit-b', position: at(2, 1), tags: ['unit'] },
        { id: 'unit-c', position: at(9, 9), tags: ['unit'] },
        { id: 'seeker-1', position: at(9, 8), tags: ['seeker', 'foe'] },
    ]);
    const effects = compileEffects(kit.verbs[0].do, { actor: world.getEntity('unit-a'), target: world.getEntity('seeker-1'), world, kit });
    assert.deepEqual(effects, [{ type: KIT_HEALTH, targetId: 'unit-b', delta: 2 }]);
});

test('spawn towards nearest aims at the nearest thing from the spawn point, or says why it cannot', () => {
    const { kit } = checkKit(kitWith({ routines: { come: [{ spawn: 'seeker', at: { x: 10, y: 10 }, towards: { nearest: 'unit', within: 5 } }] } }), { space: 'geometry' });
    const world = fakeWorld([{ id: 'unit-a', position: at(12, 10), tags: ['unit'] }, { id: 'unit-b', position: at(1, 1), tags: ['unit'] }]);
    const runtime = makeKitRuntime(kit, { world, actor: { id: null, position: at(1, 1), components: {} } });
    const [spawn] = runtime.run('come');
    assert.equal(spawn.type, 'spawnEntity');
    assert.deepEqual(spawn.factory().components.movement.target, at(12, 10));
    const none = fakeWorld([{ id: 'unit-b', position: at(1, 1), tags: ['unit'] }]);
    const out = makeKitRuntime(kit, { world: none, actor: { id: null, position: at(1, 1), components: {} } }).run('come');
    assert.deepEqual(out, [{ type: 'emitEvent', eventName: KIT_EVENTS.say, payload: { text: 'no unit within reach for seeker to go towards' } }]);
});

test('T10b: geometry kits refuse unknown fields on kinds, verbs and roster entries; tile kits do not', () => {
    const raw = {
        kinds: { ...KINDS, walker: { size: { w: 0.6, d: 0.6, h: 1.6 }, speed: 1, hp: 3 } },
        roster: [{ kind: 'unit', benefit: 'b', respwan: { after: 3 } }],
        verbs: [{ id: 'hit', on: 'foe', cooldwon: 1, do: [{ damage: '@target', amount: 1 }] }],
    };
    const issues = checkKit(raw, { space: 'geometry' }).issues;
    assert.ok(issues.includes('kit.kinds.walker: unknown field "hp"'), issues.join('|'));
    assert.ok(issues.includes('kit.verbs[0]: unknown field "cooldwon"'), issues.join('|'));
    assert.ok(issues.includes('kit.roster[0]: unknown field "respwan"'), issues.join('|'));
    const tile = checkKit({ kinds: { a: { size: 10, hp: 3 } }, verbs: [{ id: 'x', on: 'a', cooldwon: 1, do: [{ say: 'hi' }] }] });
    assert.deepEqual(tile.issues, [], 'tile kits keep today\'s behaviour');
});
