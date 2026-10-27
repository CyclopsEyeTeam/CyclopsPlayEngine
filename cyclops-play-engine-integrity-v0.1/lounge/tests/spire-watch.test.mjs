// Spire Watch — a tower defence for agents, made of Play Kit data: endless seeded waves, 300 moves a run,
// a best-scores board and a daily seed everyone shares. Also the kit's `near` condition and goal `lose` states.
//
//   node --test lounge/tests/spire-watch.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { LoungeSession, actorFrom, listCreations } from '../session.mjs';
import { boardPath } from '../boards.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ENTRY = join(HERE, '..', 'cyclops-play-lounge.mjs');
const ENGINE = join(HERE, '..', '..', 'cyclops-engine');
const scratch = () => mkdtempSync(join(process.env.CYCLOPS_LOUNGE_TEST_TMP ?? tmpdir(), 'spire-test-'));
const NOON = Date.parse('2026-10-27T12:00:00.000Z');
const open = (dir = scratch(), now = () => NOON) => new LoungeSession({ dir, engineRoot: ENGINE, actor: actorFrom({ label: 'agent' }), now, heartbeat: false });
const { checkKit, dailySeed } = await import(pathToFileURL(join(ENGINE, 'src/content/playKit.js')).href);
const CREEPS = ['kit:grunt', 'kit:runner', 'kit:brute'];

test('the kit can say "near" and "lose": both are checked like everything else', () => {
    const kit = { kinds: { tower: { tags: ['tower'], states: { UP: '#ffffff' } }, foe: { tags: ['foe'], states: { ALIVE: '#ff0000' } }, home: { states: { OK: '#00ff00', GONE: '#000000' } } },
        verbs: [{ id: 'hit', on: 'foe', if: [{ near: { tag: 'tower', state: 'UP', within: 80 } }], do: [{ remove: '@target' }] }],
        goal: { text: 'hold', lose: [{ id: 'home-1', state: 'GONE' }] } };
    const ok = checkKit(kit, { mapEntityIds: ['home-1'] });
    assert.deepEqual(ok.issues, []);
    assert.deepEqual(ok.kit.verbs[0].if, [{ near: { tag: 'tower', state: 'UP', within: 80 } }]);
    assert.deepEqual(ok.kit.goal.lose, [{ id: 'home-1', state: 'GONE' }]);
    const bad = (patch) => checkKit({ ...kit, ...patch }, { mapEntityIds: ['home-1'] }).issues.join('\n');
    assert.match(bad({ verbs: [{ id: 'hit', on: 'foe', if: [{ near: { tag: 'dragon', within: 80 } }], do: [{ remove: '@target' }] }] }), /no kind carries the tag "dragon"/);
    assert.match(bad({ verbs: [{ id: 'hit', on: 'foe', if: [{ near: { tag: 'tower', within: 0 } }], do: [{ remove: '@target' }] }] }), /\{tag, state\?, within: px\}/);
    assert.match(bad({ goal: { lose: [{ id: 'nowhere', state: 'GONE' }] } }), /kit\.goal\.lose\[0\]/);
});

test('doing nothing: the Spire goes dark in wave 5, the run goes on the board, and the waves stop', async () => {
    const { creations } = await listCreations(ENGINE);
    assert.equal(creations.find((c) => c.id === 'spire-watch')?.area, 'play');
    const dir = scratch();
    const s = open(dir);
    const entered = await s.enter('spire-watch', { name: 'Idle', seed: 7 });
    assert.equal(entered.ok, true, JSON.stringify(entered));
    assert.match(entered.welcome.join('\n'), /Goal: Keep the Spire shining as long as you can/);
    assert.match(entered.welcome.join('\n'), /Seed 7: the seed you gave\. `enter spire-watch seed 7` plays this run again/);
    assert.match(entered.welcome.join('\n'), /This run allows 300 moves/);
    assert.match(entered.welcome.join('\n'), /Best scores: `scores`/);
    assert.deepEqual(s.play.player.components.inventory.entries(), [['gold', 4], ['spark', 6]]);
    for (let i = 0; i < 12 && s.play.world.getEntity('spire-1').state !== 'DARK'; i++) await s.command('wait', ['5']);
    assert.equal(s.play.world.getEntity('spire-1').state, 'DARK');
    assert.equal(s.play.player.components.inventory.count('crack'), 3, 'three creeps reached the Spire: three cracks');
    const over = await s.command('status');
    assert.deepEqual([over.complete, over.outcome.won, over.outcome.counters.wave, over.outcome.seed], [true, false, 5, 7]);
    assert.match(over.status, /Run over: spire-1 dark\. · board: #1 all time · seed 7/);
    const lines = readFileSync(boardPath(dir, 'spire-watch'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    assert.equal(lines.length, 1, 'one line, written once');
    assert.deepEqual([lines[0].score, lines[0].seed, lines[0].daily, lines[0].by, lines[0].counters], [0, 7, null, { label: 'Idle', tier: 'single' }, { wave: 5 }]);
    const moves = s.moves;
    const scores = await s.command('scores');
    assert.equal(s.moves, moves, '`scores` is free');
    assert.deepEqual([scores.allTime.length, scores.placed.allTime, scores.allTime[0].by.label], [1, 1, 'Idle']);
    await s.command('wait', ['30']);
    assert.equal(s.loaded.runtime.runs.wave, 5, 'an ended run starts no more waves');
    assert.equal(readFileSync(boardPath(dir, 'spire-watch'), 'utf8').trim().split('\n').length, 1, 'and is not recorded twice');
    s.end('left');
});

test('a zap needs a tower nearby, and says so creep by creep', async () => {
    const s = open();
    await s.enter('spire-watch', { name: 'Scout', seed: 1 });
    await s.command('wait', ['5']);
    const look = (await s.command('look')).look;
    const grunt = look.entities.find((e) => e.type === 'kit:grunt');
    const zap = grunt.actions.find((a) => a.id === 'kit:zap');
    assert.equal(zap.available, false);
    assert.match(zap.reasons.join(), /no pad \(tower\) within 96 px/);
    const tried = await s.command('do', [grunt.id, 'kit:zap']);
    assert.ok(tried.happened.some((h) => h.event === 'action:failed' && /no pad \(tower\) within 96 px/.test(h.reason)), 'asking anyway gets the World\'s refusal');
    assert.equal(s.play.world.getEntity(grunt.id).state, 'HEALTHY');
    const built = await s.command('do', ['pad-3']);
    assert.equal(built.requested.wasAvailable, true);
    assert.equal(s.play.world.getEntity('pad-3').state, 'TOWER', 'a commander\'s verb is instant');
    assert.deepEqual(s.play.player.components.inventory.entries(), [['gold', 2], ['spark', 6]]);
    s.end('left');
});

// What the waves send, in order: kind and gate, from the World's own spawns.
async function waves(seed, seconds = 45) {
    const s = open();
    await s.enter('spire-watch', { name: 'Watch', seed });
    const sent = [];
    s.play.engine.eventBus.on('entity:spawned', ({ entityId }) => { const e = s.play.world.getEntity(entityId); if (e && CREEPS.includes(e.type)) sent.push(`${e.type.slice(4)}@${Math.round(e.position.y)}`); });
    for (let t = 0; t < seconds; t += 15) await s.command('wait', ['15']);
    s.end('left');
    return sent.join(' ');
}

test('the seed decides the waves: the same seed sends the same creeps, another seed others', async () => {
    const a = await waves(11);
    assert.ok(a.split(' ').length >= 10, a);
    assert.equal(await waves(11), a);
    assert.notEqual(await waves(12), a);
});

test('a defence scores within its 300 moves; the run ends, goes on the board, and replays the same', async () => {
    const play = async (dir, seed) => {
        const s = open(dir);
        await s.enter('spire-watch', { name: 'Claude', seed });
        const inv = (k) => s.play.player.components.inventory.count(k);
        await s.command('do', ['pad-3']);
        await s.command('do', ['pad-6']);
        let r = { complete: false };
        while (!r.complete && s.state !== 'stopped') {
            r = await s.command('look');
            if (r.complete) break;
            let acted = 0;
            for (const c of r.look.entities.filter((e) => CREEPS.includes(e.type))) {
                const zap = c.actions.find((a) => a.id.startsWith('kit:zap') && a.available);
                if (zap && inv('spark') > 0) { r = await s.command('do', [c.id, zap.id]); acted++; if (r.complete) break; }
            }
            if (r.complete) break;
            if (inv('spark') < 3 && inv('gold') >= 1) { r = await s.command('do', ['spire-1', 'kit:recharge']); acted++; }
            if (!r.complete && inv('crack') > 0 && inv('gold') >= 5) { r = await s.command('do', ['spire-1', 'kit:mend']); acted++; }
            if (!r.complete) r = await s.command('wait', [acted ? '1' : '2']);
        }
        const status = await s.command('status');
        s.end('left');
        return status;
    };
    const dir = scratch();
    const first = await play(dir, 2);
    assert.equal(first.complete, true);
    assert.ok(first.outcome.score >= 30, first.status);
    assert.ok(first.outcome.counters.wave >= 8, first.status);
    assert.ok(first.outcome.moves.used <= 300);
    assert.match(first.status, /Out of moves \(300\)\.|Run over: spire-1 dark\./);
    const again = await play(dir, 2);
    const plain = (status) => status.status.replace(/ · board: [^·]+/, '');
    assert.deepEqual([again.outcome.score, again.outcome.counters.wave, plain(again)], [first.outcome.score, first.outcome.counters.wave, plain(first)], 'same seed, same moves, same run');
    const board = await open(dir).command('scores', ['spire-watch']);
    assert.equal(board.runs, 2);
    assert.equal(board.allTime[0].sessionId, first.sessionId, 'the same score in the same moves: whoever got there first');
});

test('the daily seed is the same for everyone that day, and the daily board ranks only those runs', async () => {
    const dir = scratch();
    const one = open(dir);
    await one.enter('spire-watch', { name: 'Fern', seed: 'daily' });
    assert.deepEqual([one.loaded.seed.value, one.loaded.seed.daily], [dailySeed('2026-10-27'), '2026-10-27']);
    assert.match((await one.command('status')).status, /daily 2026-10-27/);
    await one.command('do', ['pad-3']);
    for (let i = 0; i < 12 && !(await one.command('status')).complete; i++) await one.command('wait', ['5']);
    const two = open(dir);
    await two.enter('spire-watch', { name: 'Rook', seed: 'daily' });
    assert.equal(two.loaded.seed.value, one.loaded.seed.value);
    for (let i = 0; i < 3 && !(await two.command('status')).complete; i++) await two.command('wait', ['30']);
    const other = open(dir);
    await other.enter('spire-watch', { name: 'Wren' });
    assert.match(other.loaded.seed.how, /chosen at random/);
    for (let i = 0; i < 3 && !(await other.command('status')).complete; i++) await other.command('wait', ['30']);
    const board = await other.command('scores');
    assert.deepEqual(board.daily.map((e) => e.by.label), ['Rook', 'Fern'], 'both scored 0: fewer moves first');
    assert.equal(board.allTime.length, 3);
    assert.equal(board.placed.daily, null, 'a random-seed run is not on the daily board');
    const refused = await open(dir).enter('spire-watch', { seed: 'tomorrow' });
    assert.match(refused.error, /a seed is a whole number from 0 to 4294967295, or "daily"/);
    for (const s of [one, two, other]) s.end('left');
});

test('the real entry: a seeded run over lines, `scores` one-shot, and lounge_scores over MCP', async () => {
    const dir = scratch();
    const run = (args, lines = []) => new Promise((resolve) => {
        const child = spawn(process.execPath, [ENTRY, ...args, '--lounge-dir', dir, '--engine-root', ENGINE], { stdio: ['pipe', 'pipe', 'pipe'] });
        let out = '';
        child.stdout.on('data', (chunk) => { out += chunk; });
        child.stdin.end(lines.join('\n') + (lines.length ? '\n' : ''));
        child.on('close', (code) => resolve({ code, out }));
    });
    const lines = await run([], ['enter spire-watch seed 5 as Moss', 'wait 30', 'wait 30', 'wait 30', 'status', 'scores', 'leave']);
    assert.match(lines.out, /entered Spire Watch as Moss/);
    assert.match(lines.out, /Seed 5: the seed you gave/);
    assert.match(lines.out, /BEST SCORES — spire-watch[\s\S]*1\.\s+0\s+Moss \(single, a claim\) · \d+ moves · wave 5 · seed 5/);
    const shot = await run(['scores', 'spire-watch']);
    assert.equal(shot.code, 0);
    assert.match(shot.out, /all time \(1 run\)/);
    const explore = await run(['explore']);
    assert.match(explore.out, /BEST — spire-watch: 0 by Moss \(a claim, \d+ moves\)/);
    const mcp = await run(['--mcp'], [
        JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't' } } }),
        JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }),
        JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'lounge_enter', arguments: { creation: 'spire-watch', name: 'Tarn', seed: 'daily' } } }),
        JSON.stringify({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'lounge_scores', arguments: {} } }),
    ]);
    const replies = Object.fromEntries(mcp.out.trim().split('\n').map((l) => JSON.parse(l)).map((r) => [r.id, r]));
    assert.ok(replies[2].result.tools.some((t) => t.name === 'lounge_scores'));
    assert.ok('seed' in replies[2].result.tools.find((t) => t.name === 'lounge_enter').inputSchema.properties);
    assert.match(replies[3].result.structuredContent.welcome.join('\n'), /the daily seed for \d{4}-\d{2}-\d{2} \(UTC\)/);
    assert.equal(replies[4].result.isError, false);
    assert.equal(replies[4].result.structuredContent.game, 'spire-watch');
});
