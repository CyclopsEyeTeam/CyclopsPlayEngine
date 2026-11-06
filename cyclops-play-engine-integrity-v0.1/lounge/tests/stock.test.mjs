// Team stock in a lounge 2D kit game: the status line shows it, a stock goal ends the run, and kits without stock are unchanged.
//
//   node --test lounge/tests/stock.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LoungeSession, actorFrom } from '../session.mjs';
import { baseTemplate, saveCreation } from '../saved.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ENGINE = join(HERE, '..', '..', 'cyclops-engine');
const scratch = (name) => mkdtempSync(join(process.env.CYCLOPS_LOUNGE_TEST_TMP ?? tmpdir(), name));
process.env.CYCLOPS_PLAY_SAVED_DIR = scratch('stock-store-');

const stockMap = (stock, goal) => {
    const map = structuredClone(baseTemplate(ENGINE, 'kit').map);
    map.entities = [{ definition: 'kit:mine', id: 'mine-1', position: { x: 480, y: 240 } }];
    map.playerSpawn = { x: 480, y: 250 };
    map.kit = { title: 'Gold Rush', kinds: { mine: { states: { OPEN: '#ccaa00' } } },
        ...(stock ? { stock: { gold: { start: 1, max: 9 } } } : {}),
        verbs: [{ id: 'dig', on: 'mine', seconds: 0.3, do: stock ? [{ gain: 'gold', amount: 3 }] : [{ say: 'dug' }] }],
        ...(goal ? { goal } : {}) };
    return map;
};

test('the status line shows stock ("gold 7"), a stock goal is a goal part, and meeting it completes the run', async () => {
    const saved = await saveCreation(ENGINE, { id: 'gold-rush', title: 'Gold Rush', summary: 'Dig gold.', base: 'kit', map: stockMap(true, { text: 'Seven gold.', stock: { gold: 7 } }), creator: actorFrom({ label: 'agent' }) });
    assert.equal(saved.ok, true, JSON.stringify(saved));
    const s = new LoungeSession({ dir: scratch('stock-run-'), engineRoot: ENGINE, actor: actorFrom({ label: 'agent' }), heartbeat: false });
    assert.equal((await s.enter('gold-rush', { name: 'Miner' })).ok, true);
    let status = await s.command('status');
    assert.match(status.status, /gold 1/);
    assert.match(status.status, /goal: gold 1 \/ 7/);
    for (let i = 0; i < 2; i++) await s.command('do', ['mine-1']), await s.command('wait', ['1']);
    status = await s.command('status');
    assert.match(status.status, /gold 7/);
    assert.match(status.status, /goal: gold 7 \/ 7 ✓/);
    assert.match(status.status, /goal reached/);
    assert.equal(status.outcome.won, true);
    s.end('left');
});

test('a kit without stock has no stock in its status line', async () => {
    const saved = await saveCreation(ENGINE, { id: 'plain-dig', title: 'Plain Dig', summary: 'No stock.', base: 'kit', map: stockMap(false, null), creator: actorFrom({ label: 'agent' }) });
    assert.equal(saved.ok, true, JSON.stringify(saved));
    const s = new LoungeSession({ dir: scratch('stock-plain-'), engineRoot: ENGINE, actor: actorFrom({ label: 'agent' }), heartbeat: false });
    assert.equal((await s.enter('plain-dig', { name: 'Miner' })).ok, true);
    const status = await s.command('status');
    assert.doesNotMatch(status.status, /gold/);
    s.end('left');
});

test('a stock goal with lose states is not a survival run ("Lost:"), and the outcome stock is keyed by stock name, not label', async () => {
    const map = stockMap(true, { text: 'Seven gold.', stock: { gold: 7 }, lose: [{ id: 'trap-1', state: 'SPRUNG' }] });
    map.kit.stock.gold.label = 'coins';
    map.kit.kinds.trap = { states: { SET: '#888888', SPRUNG: '#ff0000' }, initial: 'SET' };
    map.kit.verbs.push({ id: 'poke', on: 'trap', seconds: 0.3, do: [{ set: '@target', state: 'SPRUNG' }] });
    map.entities.push({ definition: 'kit:trap', id: 'trap-1', position: { x: 520, y: 250 } });
    const saved = await saveCreation(ENGINE, { id: 'gold-trap', title: 'Gold Trap', summary: 'Dig gold, mind the trap.', base: 'kit', map, creator: actorFrom({ label: 'agent' }) });
    assert.equal(saved.ok, true, JSON.stringify(saved));
    const s = new LoungeSession({ dir: scratch('stock-trap-'), engineRoot: ENGINE, actor: actorFrom({ label: 'agent' }), heartbeat: false });
    assert.equal((await s.enter('gold-trap', { name: 'Miner' })).ok, true);
    let status = await s.command('status');
    assert.match(status.status, /coins 1/);
    assert.deepEqual(status.outcome.stock, { gold: 1 }, 'keyed by the stock name');
    await s.command('do', ['trap-1']), await s.command('wait', ['1']);
    status = await s.command('status');
    assert.equal(status.outcome.won, false);
    assert.match(status.status, /Lost: /);
    assert.doesNotMatch(status.status, /Run over/);
    s.end('left');
});
