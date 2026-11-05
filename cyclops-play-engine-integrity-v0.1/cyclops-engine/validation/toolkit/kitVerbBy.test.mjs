// Per-unit verbs: a kit verb's optional `by: [kind…]` limits it to those unit kinds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installHeadless, engineImport } from '../../../lounge/headless.mjs';

const ENGINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FIXTURE = join(ENGINE, 'validation', 'toolkit', 'fixtures', 'arena-mini');
installHeadless();
const E = (p) => engineImport(ENGINE, p);
const { checkKit, registerKitKinds, registerKitVerbs, LIMITS } = await E('src/content/playKit.js');
const { getEntityDefinition } = await E('src/content/ContentRegistry.js');
await E('src/content/entities.js');
const { World } = await E('src/world/World.js');
const { Engine } = await E('src/engine/Engine.js');
const { createMatch } = await E('src/match/Match.js');
const { PX_PER_METRE: M } = await E('src/space/spaceScale.js');

// ---- checkKit ----
const RAW = () => ({
    title: 'By',
    kinds: {
        guard: { color: '#ffaa33', speed: 1, health: { max: 5 }, label: 'Guard' },
        ranger: { color: '#33aaff', speed: 1, health: { max: 5 }, label: 'Ranger' },
        walker: { color: '#33aa33', health: { max: 10 } },
    },
    verbs: [
        { id: 'strike', on: 'walker', by: ['guard'], do: [{ damage: '@target', amount: 1 }] },
        { id: 'shoot', on: 'walker', by: ['ranger'], range: 6, do: [{ damage: '@target', amount: 2 }] },
    ],
});
const withBy = (by, space) => { const raw = RAW(); raw.verbs[0].by = by; return checkKit(raw, space ? { space } : {}); };

test('checkKit accepts by on tile kits and keeps it', () => {
    const { kit, issues } = checkKit(RAW());
    assert.deepEqual(issues, []);
    assert.deepEqual(kit.verbs[0].by, ['guard']);
    assert.deepEqual(withBy(['guard', 'ranger']).kit.verbs[0].by, ['guard', 'ranger']);
});

test('checkKit refuses a bad by with reasons', () => {
    for (const bad of [[], 'guard', ['nobody'], [7], ['guard', 'nobody'], Array(LIMITS.roster + 1).fill('guard')]) {
        const { issues } = withBy(bad);
        assert.ok(issues.some((i) => i.startsWith('kit.verbs[0].by:')), `refused ${JSON.stringify(bad)}: ${issues}`);
    }
    assert.match(withBy(['nobody']).issues.join(), /"nobody" is not one of kit.kinds/);
});

test('checkKit allows by on a geometry kit (a known field)', () => {
    const raw = RAW();
    for (const k of Object.values(raw.kinds)) k.size = { w: 0.5, d: 0.5, h: 1.5 };
    const { issues } = checkKit(raw, { space: 'geometry' });
    assert.deepEqual(issues, []);
});

// ---- discover per actor kind ----
test('discover lists a by-verb unavailable for other kinds, with the reason', () => {
    const { kit, issues } = checkKit(RAW());
    assert.deepEqual(issues, []);
    registerKitKinds(kit);
    const world = new World();
    const engine = new Engine(world);
    registerKitVerbs(engine.interactionSystem, kit);
    const spawn = (kind, id, x) => world.spawnEntity(getEntityDefinition(`kit:${kind}`).create({ x, y: 0 }, id));
    spawn('guard', 'g', 0); spawn('ranger', 'r', 10); spawn('walker', 'w', 5);
    const seen = (actor) => Object.fromEntries(engine.interactionSystem.discover(world.getEntity(actor), world.getEntity('w'), world).map((d) => [d.id, d]));
    const g = seen('g'), r = seen('r');
    assert.equal(g['kit:strike'].available, true);
    assert.equal(g['kit:shoot'].available, false);
    assert.deepEqual(g['kit:shoot'].reasons, ['only Ranger can']);
    assert.equal(r['kit:shoot'].available, true);
    assert.deepEqual(r['kit:strike'].reasons, ['only Guard can']);
    assert.equal(engine.interactionSystem.getDefaultInteraction(world.getEntity('g'), world.getEntity('w'), world).id, 'kit:strike');
    assert.equal(engine.interactionSystem.getDefaultInteraction(world.getEntity('r'), world.getEntity('w'), world).id, 'kit:shoot');
});

// ---- in a Match ----
const arena = () => {
    const map = JSON.parse(readFileSync(join(FIXTURE, 'game.json'), 'utf8'));
    map.kit.start = [];
    map.kit.kinds.ranger = { label: 'Ranger', size: { w: 0.5, d: 0.5, h: 1.6 }, speed: 3, health: { max: 4 }, states: { READY: '#33ccaa', DESTROYED: '#222222' }, initial: 'READY' };
    map.kit.kinds.walker.health = { max: 10 };
    map.kit.roster.push({ kind: 'ranger', label: 'Ranger', benefit: 'Shoots from 6 m.' });
    map.kit.verbs = [
        { id: 'strike', label: 'strike', on: 'foe', by: ['guard'], range: 2, seconds: 0.3, cooldown: 0.5, do: [{ damage: '@target', amount: 1 }] },
        { id: 'shoot', label: 'shoot', on: 'foe', by: ['ranger'], range: 6, seconds: 0.3, cooldown: 0.5, do: [{ damage: '@target', amount: 3 }] },
    ];
    return map;
};
let tokenN = 0;
const makeToken = () => (++tokenN).toString(16).padStart(16, '0');
const steps = (match, n) => { for (let i = 0; i < n; i++) match.stepOnce(); };
const thing = (view, name) => [...view.units, ...view.scenery].find((t) => t.name === name);

test('in a match each seat looks at the same walker with its own default verb; a ranger shoots from ~5 m', () => {
    const match = createMatch({ map: arena(), makeToken });
    const guard = match.join({ name: 'Gus', unit: 'guard' });
    const ranger = match.join({ name: 'Ray', unit: 'ranger' });
    const at = (u) => match.world.getEntity(u.unit.id).position;
    // One walker ~4.7 m from the ranger and ~2.9 m from the guard, in view of both.
    const rp = at(ranger);
    match.engine.effectSystem.apply([{ type: 'spawnEntity', factory: () => match.makeThing('walker', { x: 5.5 * M, y: 6.5 * M }, 'w-1') }]);
    const rv = thing(match.look(ranger.token), 'w-1');
    assert.ok(rv, 'the ranger sees the walker');
    assert.equal(rv.verb, 'shoot');
    const gv = thing(match.look(guard.token), 'w-1');
    assert.ok(gv, 'the guard sees the same walker');
    assert.equal(gv.verb, 'strike');
    const w1 = match.world.getEntity('w-1');
    assert.equal(match.engine.interactionSystem.getDefaultInteraction(match.world.getEntity(guard.unit.id), w1, match.world).label, 'strike');
    assert.equal(match.engine.interactionSystem.getDefaultInteraction(match.world.getEntity(ranger.unit.id), w1, match.world).label, 'shoot');

    assert.equal(match.act(ranger.token, { do: 'click', x: rv.x, y: rv.y }).lastClick, 'acted');
    const before = { ...match.world.getEntity(ranger.unit.id).position };
    steps(match, 30);
    assert.equal(w1.components.health.current, 7, 'shoot dealt its 3');
    assert.ok(Math.hypot(before.x - rp.x, before.y - rp.y) < 1, 'it shot from where it stood, beyond strike range');
});
