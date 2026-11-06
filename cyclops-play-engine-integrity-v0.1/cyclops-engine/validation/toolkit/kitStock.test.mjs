// Addendum B: team stock — shared counters (gain, spend, stock condition, goal, HUD) in the Play Kit.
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
const { checkKit, registerKitKinds, registerKitEffects, registerKitVerbs, makeKitRuntime, compileEffects, goalProgress, KIT_EVENTS, LIMITS } = await E('src/content/playKit.js');
const { getEntityDefinition } = await E('src/content/ContentRegistry.js');
await E('src/content/entities.js');
const { World } = await E('src/world/World.js');
const { Engine } = await E('src/engine/Engine.js');
const { createMatch, replayMatch } = await E('src/match/Match.js');

const RAW = () => ({
    title: 'Stock',
    kinds: { mine: { color: '#ccaa00' }, forge: { color: '#aa4400' }, hero: { color: '#33aa33' } },
    stock: { gold: { start: 2, max: 10, label: 'Gold' }, wood: {} },
    verbs: [
        { id: 'dig', on: 'mine', do: [{ gain: 'gold', amount: 3 }] },
        { id: 'forge', on: 'forge', if: [{ stock: 'gold', atLeast: 5 }], do: [{ spend: 'gold', amount: 5 }, { say: 'forged' }] },
        { id: 'chop', on: 'mine', if: [{ stock: 'wood', atLeast: 1 }], do: [{ say: 'x' }] },
    ],
});
const issuesOf = (mutate, opts) => { const raw = RAW(); mutate(raw); return checkKit(raw, opts).issues; };

test('checkKit accepts a stock section and normalizes it (defaults, label, max only when given)', () => {
    const { kit, issues } = checkKit(RAW());
    assert.deepEqual(issues, []);
    assert.deepEqual(kit.stock, { gold: { start: 2, max: 10, label: 'Gold' }, wood: { start: 0 } });
    const plain = RAW(); delete plain.stock; plain.verbs = [plain.verbs[0]]; plain.verbs[0].do = [{ say: 'hi' }];
    assert.equal('stock' in checkKit(plain).kit, false, 'a kit without stock is unchanged');
});

test('checkKit refuses a bad stock section with reasons', () => {
    const bad = (mutate, re) => { const i = issuesOf(mutate); assert.ok(i.some((m) => re.test(m)), `${re}: ${i}`); };
    bad((r) => { r.stock = []; }, /kit\.stock: an object/);
    bad((r) => { r.stock = 'x'; }, /kit\.stock: an object/);
    bad((r) => { r.stock = Object.fromEntries(Array.from({ length: LIMITS.stock + 1 }, (_, i) => [`s${i}`, {}])); }, /kit\.stock: at most 8/);
    bad((r) => { r.stock = { Gold: {} }; }, /kit\.stock\.Gold: a stock's name/);
    bad((r) => { r.stock.gold = 5; }, /kit\.stock\.gold: an object/);
    bad((r) => { r.stock.gold = { start: -1 }; }, /kit\.stock\.gold\.start: a whole number, 0 to 100000/);
    bad((r) => { r.stock.gold = { start: 1.5 }; }, /kit\.stock\.gold\.start/);
    bad((r) => { r.stock.gold = { start: 100001 }; }, /kit\.stock\.gold\.start/);
    bad((r) => { r.stock.gold = { max: 0 }; }, /kit\.stock\.gold\.max: a whole number, 1 to 100000/);
    bad((r) => { r.stock.gold = { max: 100001 }; }, /kit\.stock\.gold\.max/);
    bad((r) => { r.stock.gold = { start: 6, max: 5 }; }, /kit\.stock\.gold\.start: more than max/);
    bad((r) => { r.stock.gold = { label: 7 }; }, /kit\.stock\.gold\.label: text up to 24/);
    bad((r) => { r.stock.gold = { label: 'x'.repeat(25) }; }, /kit\.stock\.gold\.label/);
});

test('geometry kits refuse unknown stock fields (strict); tile kits ignore them', () => {
    const geo = () => { const r = RAW(); for (const k of Object.values(r.kinds)) k.size = { w: 1, d: 1, h: 1 }; r.stock.gold.colour = 'red'; return r; };
    assert.match(checkKit(geo(), { space: 'geometry' }).issues.join(), /kit\.stock\.gold: unknown field "colour"/);
    const tile = RAW(); tile.stock.gold.colour = 'red';
    assert.deepEqual(checkKit(tile).issues, []);
});

test('gain, spend and the stock condition are checked', () => {
    const bad = (effect, re) => { const i = issuesOf((r) => { r.verbs[0].do = [effect]; }); assert.ok(i.some((m) => re.test(m)), `${JSON.stringify(effect)}: ${i}`); };
    bad({ gain: 'nope', amount: 1 }, /"nope" is not one of kit\.stock/);
    bad({ spend: 'nope', amount: 1 }, /"nope" is not one of kit\.stock/);
    bad({ gain: 'gold', amount: 0 }, /amount: a whole number 1 to 100000/);
    bad({ gain: 'gold', amount: 1.5 }, /amount/);
    bad({ spend: 'gold', amount: 100001 }, /amount/);
    bad({ gain: 'gold' }, /amount/);
    const cond = (c) => issuesOf((r) => { r.verbs[1].if = [c]; });
    assert.match(cond({ stock: 'nope', atLeast: 1 }).join(), /"nope" is not one of kit\.stock/);
    assert.match(cond({ stock: 'gold' }).join(), /exactly one of atLeast or below/);
    assert.match(cond({ stock: 'gold', atLeast: 1, below: 3 }).join(), /exactly one of atLeast or below/);
    assert.match(cond({ stock: 'gold', atLeast: -1 }).join(), /0 to 100000/);
    assert.match(cond({ stock: 'gold', below: 2.5 }).join(), /0 to 100000/);
    assert.deepEqual(cond({ stock: 'gold', below: 4 }), []);
});

test('gain and spend work in start, routines, when, after/repeat/pick/if and on geometry kits', () => {
    const raw = RAW();
    raw.start = [{ gain: 'wood', amount: 1 }];
    raw.routines = {
        r: [{ after: 1, do: [{ spend: 'wood', amount: 1 }] }, { repeat: 2, do: [{ gain: 'wood', amount: 1 }] }, { pick: [{ do: [{ gain: 'wood', amount: 1 }] }, { do: [{ spend: 'wood', amount: 1 }] }] }, { if: [{ stock: 'wood', atLeast: 1 }], do: [{ gain: 'gold', amount: 1 }], else: [{ spend: 'gold', amount: 1 }] }],
    };
    raw.when = [{ tag: 'forge', state: 'HERE', run: 'r' }];
    assert.deepEqual(checkKit(raw).issues, []);
    for (const k of Object.values(raw.kinds)) k.size = { w: 1, d: 1, h: 1 };
    assert.deepEqual(checkKit(raw, { space: 'geometry' }).issues, []);
    assert.deepEqual(checkKit(raw, { space: 'geometry', match: true }).issues, [], 'allowed in a match too');
});

test('goal.stock is checked, allowed in a match, and counts as a goal on its own', () => {
    const goal = (g, opts) => issuesOf((r) => { r.goal = g; }, opts);
    assert.deepEqual(goal({ text: 'Rich', stock: { gold: 5 } }), []);
    assert.deepEqual(goal({ text: 'Rich', stock: { gold: 5 } }, { match: true }), [], 'unlike goal.items, a match may use it');
    assert.match(goal({ stock: { nope: 5 } }).join(), /kit\.goal\.stock\.nope: a known stock/);
    assert.match(goal({ stock: { gold: 0 } }).join(), /kit\.goal\.stock\.gold/);
    assert.match(goal({ stock: { gold: 11 } }).join(), /more than its max/);
    assert.match(goal({ stock: [] }).join(), /kit\.goal\.stock: an object/);
    assert.match(goal({ stock: {} }).join(), /needs score, states, items or lose \(or stock/);
});

// ---- runtime ----
function build(raw = RAW()) {
    const { kit, issues } = checkKit(raw);
    assert.deepEqual(issues, []);
    registerKitKinds(kit);
    const world = new World();
    const engine = new Engine(world);
    const spawn = (kind, id, x) => world.spawnEntity(getEntityDefinition(`kit:${kind}`).create({ x, y: 0 }, id));
    spawn('mine', 'mine-1', 10); spawn('forge', 'forge-1', 12); spawn('hero', 'hero-1', 0);
    const actor = world.getEntity('hero-1');
    const runtime = makeKitRuntime(kit, { world, actor });
    registerKitEffects(engine.effectSystem);
    registerKitVerbs(engine.interactionSystem, kit, { runtime });
    const seen = [];
    engine.eventBus.on(KIT_EVENTS.stock, (p) => seen.push(p));
    const run = (effects) => engine.effectSystem.apply(compileEffects(effects, { actor, target: null, world, kit, runtime, run: 1 }));
    const offer = (target, verb) => engine.interactionSystem.discover(actor, world.getEntity(target), world).find((d) => d.id === `kit:${verb}`);
    return { kit, world, engine, actor, runtime, run, seen, offer };
}

test('stock starts from start; gain and spend clamp to 0..max and emit kit:stock', () => {
    assert.equal(KIT_EVENTS.stock, 'kit:stock');
    const t = build();
    assert.deepEqual(t.runtime.stock, { gold: 2, wood: 0 });
    t.run([{ gain: 'gold', amount: 3 }]);
    assert.equal(t.runtime.stock.gold, 5);
    assert.deepEqual(t.seen.at(-1), { name: 'gold', value: 5, delta: 3 });
    t.run([{ gain: 'gold', amount: 50 }]);
    assert.equal(t.runtime.stock.gold, 10, 'clamped to max');
    assert.deepEqual(t.seen.at(-1), { name: 'gold', value: 10, delta: 5 }, 'delta is the change actually made');
    t.run([{ spend: 'gold', amount: 99 }]);
    assert.equal(t.runtime.stock.gold, 0, 'clamped to 0');
    assert.deepEqual(t.seen.at(-1), { name: 'gold', value: 0, delta: -10 });
    const n = t.seen.length;
    t.run([{ spend: 'gold', amount: 1 }]);
    assert.equal(t.seen.length, n, 'no change, no event');
    t.run([{ gain: 'wood', amount: 100000 }]);
    assert.equal(t.runtime.stock.wood, 100000, 'default max is 100000');
});

test('a verb is unavailable with the needs-reason until the team has enough', () => {
    const t = build();
    let forge = t.offer('forge-1', 'forge');
    assert.equal(forge.available, false);
    assert.deepEqual(forge.reasons, ['needs 5 Gold (team has 2)']);
    t.run([{ gain: 'gold', amount: 3 }]);
    forge = t.offer('forge-1', 'forge');
    assert.equal(forge.available, true);
    assert.deepEqual(t.offer('mine-1', 'chop').reasons, ['needs 1 wood (team has 0)'], 'the name when there is no label');
    // The verb's own spend happens when it completes.
    t.engine.effectSystem.apply(t.engine.interactionSystem.getDefinition('kit:forge').getEffects({ actor: t.actor, target: t.world.getEntity('forge-1'), world: t.world }));
    assert.equal(t.runtime.stock.gold, 0);
});

test('stock below, and the effect-level if', () => {
    const t = build();
    const raw = [{ if: [{ stock: 'gold', below: 5 }], do: [{ gain: 'wood', amount: 1 }], else: [{ gain: 'wood', amount: 9 }] }];
    t.run(raw);
    assert.equal(t.runtime.stock.wood, 1);
    t.run([{ gain: 'gold', amount: 5 }]);
    t.run(raw);
    assert.equal(t.runtime.stock.wood, 10);
});

test('goalProgress shows a stock part and is met at >= n', () => {
    const raw = RAW(); raw.goal = { text: 'Rich', stock: { gold: 5, wood: 1 } };
    const t = build(raw);
    const at = () => goalProgress(t.kit, { world: t.world, actor: t.actor, score: 0, stock: t.runtime.stock });
    assert.deepEqual(at().parts, [{ what: 'Gold 2 / 5', met: false }, { what: 'wood 0 / 1', met: false }]);
    t.run([{ gain: 'gold', amount: 3 }, { gain: 'wood', amount: 1 }]);
    assert.equal(at().met, true);
    assert.equal(goalProgress(t.kit, { world: t.world, actor: t.actor, score: 0 }).met, false, 'no stock given reads as 0');
});

// ---- the match ----
const arena = () => JSON.parse(readFileSync(join(FIXTURE, 'game.json'), 'utf8'));
const stockMap = (goal = { text: 'Stock up.', stock: { gold: 4 } }) => {
    const map = arena();
    map.kit.stock = { gold: { start: 1, max: 8 }, wood: { label: 'Wood' } };
    map.kit.start = [...map.kit.start, { after: 1, do: [{ gain: 'gold', amount: 2 }] }, { after: 2, do: [{ gain: 'gold', amount: 2 }] }];
    map.kit.goal = goal;
    return map;
};
let tokenN = 0;
const makeToken = () => (++tokenN).toString(16).padStart(16, '0');

test('Match.hudValues lists stock after hud items and before counters, max only when given', () => {
    const { default: hud } = { default: [{ id: 'h', label: 'Beacon', value: () => 20, max: 20 }] };
    const match = createMatch({ map: stockMap(), hud });
    assert.deepEqual(match.hudValues(), [
        { label: 'Beacon', value: 20, max: 20 },
        { label: 'gold', value: 1, max: 8 },
        { label: 'Wood', value: 0 },
        { label: 'wave', value: 1 },
        { label: 'score', value: 0 },
    ]);
});

test('a team-stock goal ends the match won; the same run replays identically', () => {
    const play = () => {
        const match = createMatch({ map: stockMap(), seed: 5, makeToken });
        const { token } = match.join({ name: 'Ada' });
        const seen = [];
        match.engine.eventBus.on(KIT_EVENTS.stock, (p) => seen.push(p));
        for (let i = 0; i < 100 && !match.result(); i++) match.act(token, { do: 'wait', ms: 150 });
        return { match, seen };
    };
    const { match, seen } = play();
    const result = match.result();
    assert.equal(result.won, true);
    assert.equal(result.text, 'Stock up.');
    assert.deepEqual(seen.map((s) => s.value), [3, 5]);
    assert.deepEqual(match.hudValues().find((h) => h.label === 'gold'), { label: 'gold', value: 5, max: 8 });
    const again = play();
    assert.equal(JSON.stringify(again.match.result()), JSON.stringify(result));
    const log = JSON.parse(JSON.stringify(match.log()));
    const replay = replayMatch(log, { map: stockMap() });
    assert.equal(replay.same, true, replay.why);
});

test('in a match, a stock-gated verb shows available:false with the needs-reason in look() until the team has enough, then works', () => {
    const map = stockMap({ text: 'Rich.', stock: { gold: 8 } });
    map.kit.kinds.spot = { label: 'Build spot', size: { w: 1, d: 1, h: 0.2 }, color: '#555555' };
    map.kit.kinds.tower = { label: 'Tower', size: { w: 1, d: 1, h: 3 }, solid: true, color: '#999999' };
    map.kit.verbs.push({ id: 'build', label: 'build tower', on: 'spot', range: 3, if: [{ stock: 'gold', atLeast: 5 }],
        do: [{ spend: 'gold', amount: 5 }, { spawn: 'tower', at: '@target', id: 'built-1' }, { remove: '@target' }] });
    map.entities.push({ definition: 'kit:spot', id: 'spot-1', position: { x: 5 * 32, y: 4 * 32 } });
    const match = createMatch({ map, seed: 2, makeToken });
    const { token } = match.join({ name: 'Ada' });
    const spotIn = (view) => [...view.units, ...view.scenery].find((t) => t.name === 'spot-1');
    let spot = spotIn(match.look(token));
    assert.ok(spot, 'the build spot is in view');
    assert.equal(spot.verb, 'build tower');
    assert.equal(spot.available, false);
    assert.equal(spot.reason, 'needs 5 gold (team has 1)');
    const early = match.act(token, { do: 'click', x: spot.x, y: spot.y });
    assert.notEqual(early.lastClick, 'acted', 'an unavailable build does not act');
    assert.ok(!match.world.getEntity('built-1'));
    for (let i = 0; i < 40 && !spotIn(match.look(token))?.available; i++) match.act(token, { do: 'wait', ms: 150 });
    spot = spotIn(match.look(token));
    assert.equal(spot.available, true, 'the team has 5 gold now');
    assert.equal(spot.reason, null);
    assert.equal(match.act(token, { do: 'click', x: spot.x, y: spot.y }).lastClick, 'acted');
    for (let i = 0; i < 40 && !match.world.getEntity('built-1'); i++) match.act(token, { do: 'wait', ms: 150 });
    assert.ok(match.world.getEntity('built-1'), 'the tower was built');
    assert.ok(!match.world.getEntity('spot-1'), 'the spot is used up');
    assert.deepEqual(match.hudValues().find((h) => h.label === 'gold'), { label: 'gold', value: 0, max: 8 }, 'the build spent 5');
    assert.ok(match.look(token).events.some((e) => e.what === 'stock' && e.whom === 'gold' && e.amount === -5), 'the spend shows as a stock event');
});
