// Mosaic: call-and-response mirror drawing on a shared 6×5 window. One painter calls a tile (`paint 2 1 *`),
// the other mirrors it at column `7 - col` (`paint 5 1 *`) and calls the next pair, completing 6 mirrored pairs
// (12 tiles, 6 moves by each seat) together.
//
//   node --test lounge/tests/mosaic.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LoungeSession, actorFrom, listCreations } from '../session.mjs';
import { readTable } from '../table.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ENGINE = join(HERE, '..', '..', 'cyclops-engine');
const scratch = () => mkdtempSync(join(process.env.CYCLOPS_LOUNGE_TEST_TMP ?? tmpdir(), 'mosaic-test-'));
const open = (dir, label) => new LoungeSession({ dir, engineRoot: ENGINE, actor: actorFrom({ label }), heartbeat: false });

const PAIRS = [
    [['2', '1', '*'], ['5', '1', '*']],
    [['1', '2', '#'], ['6', '2', '#']],
    [['3', '2', 'o'], ['4', '2', 'o']],
    [['2', '3', '+'], ['5', '3', '+']],
    [['3', '4', '#'], ['4', '4', '#']],
    [['1', '5', '*'], ['6', '5', '*']],
];

async function windowRows(session) {
    const view = (await session.command('view')).view;
    return view.lines.slice(1, 6).map((line) => line.slice(1, 7));
}

test('mosaic is listed, lounge-only, and named as a table game', async () => {
    const { creations } = await listCreations(ENGINE);
    const entry = creations.find((c) => c.id === 'mosaic');
    assert.ok(entry, 'mosaic is listed');
    assert.equal(entry.loungeOnly, true);
    assert.equal(entry.headless, true);
    const s = open(scratch(), 'Picker');
    assert.match((await s.command('table', ['open', 'moth-lantern'])).error, /mosaic/);
    s.end('left');
});

test('a solo mosaic: call-and-mirror rules, occupied pair refusals, and 6-pair symmetric completion', async () => {
    const s = open(scratch(), 'Solo');
    const entered = await s.enter('mosaic', { seed: 5 });
    assert.equal(entered.ok, true, entered.error);
    assert.match(entered.welcome.join(' '), /mirror it across the centre axis/i);

    for (const bad of [[], ['0', '1', '#'], ['7', '1', '#'], ['1', '6', '#'], ['1', '1', '.'], ['1', '1', 'x']]) {
        assert.match((await s.command('paint', bad)).error, /paint <col> <row> <ink>/, JSON.stringify(bad));
    }

    // Call pair 1 at 2-1 (*); must mirror at 5-1 (*) before calling anything else.
    const call1 = await s.command('paint', ['2', '1', '*']);
    assert.equal(call1.ok, true);
    assert.match(call1.said, /calls \* at 2-1 \(mirror at 5-1\)/);
    assert.match((await s.command('paint', ['3', '1', '*'])).error, /mirror the open call at 2-1 first: `paint 5 1 \*`/);
    assert.match((await s.command('paint', ['5', '1', '#'])).error, /mirror the open call at 2-1 first: `paint 5 1 \*`/);
    const mirror1 = await s.command('paint', ['5', '1', '*']);
    assert.equal(mirror1.ok, true);
    assert.match(mirror1.said, /mirrors \* at 5-1 \(1\/6 pairs\)/);

    // Calling an already-used pair is refused on both sides of the axis.
    assert.match((await s.command('paint', ['2', '1', '#'])).error, /already holds a tile/);
    assert.match((await s.command('paint', ['5', '1', '#'])).error, /already holds a tile/);

    for (const [call, mirror] of PAIRS.slice(1)) {
        assert.equal((await s.command('paint', call)).ok, true);
        assert.equal((await s.command('paint', mirror)).ok, true);
    }

    const done = await s.command('status');
    assert.equal(done.complete, true);
    assert.match(done.status, /Finished together/);
    const rows = await windowRows(s);
    for (const row of rows) assert.equal(row, [...row].reverse().join(''), `row ${row} is left-right symmetric`);
    assert.match((await s.command('paint', ['1', '1', '#'])).error, /mosaic is finished/);
    s.end('left');
});

test('two seats weave a mosaic together: each seat mirrors then calls (6 moves each), and digests agree', async () => {
    const dir = scratch();
    const a = open(dir, 'Ana');
    const b = open(dir, 'Bo');
    const opened = await a.command('table', ['open', 'mosaic', 'seed', '5']);
    assert.equal(opened.ok, true, opened.error);
    const id = opened.table.id;
    assert.equal((await b.command('table', ['join', id])).ok, true);

    const turnSeat = async () => ((await a.command('table', ['status'])).table.yourTurn ? a : b);
    const first = await turnSeat();
    const second = first === a ? b : a;

    // Pair 1 call belongs to `first`; `second` mirrors pair 1 and immediately calls pair 2.
    assert.match((await second.command('paint', PAIRS[0][0])).error, /turn/i);
    assert.equal((await first.command('paint', PAIRS[0][0])).ok, true);
    await second.command('table', ['status']);
    assert.equal(await turnSeat(), second, 'turn passed to second to mirror pair 1');
    assert.equal((await second.command('paint', PAIRS[0][1])).ok, true);
    assert.equal(await turnSeat(), second, 'second keeps the turn to call pair 2');
    assert.equal((await second.command('paint', PAIRS[1][0])).ok, true);
    await first.command('table', ['status']);
    assert.equal(await turnSeat(), first, 'turn passed back to first to mirror pair 2');
    assert.equal((await first.command('paint', PAIRS[1][1])).ok, true);

    for (const [call, mirror] of PAIRS.slice(2)) {
        const caller = await turnSeat();
        assert.equal((await caller.command('paint', call)).ok, true);
        const responder = caller === a ? b : a;
        await responder.command('table', ['status']);
        assert.equal((await responder.command('paint', mirror)).ok, true);
    }
    await a.command('table', ['status']);
    await b.command('table', ['status']);

    const read = readTable(dir, id);
    assert.ok(read.result, 'the finish was recorded');
    assert.match(JSON.stringify(read.result), /Finished together/);
    const bySeat = read.moves.reduce((acc, m) => ((acc[m.seat] = (acc[m.seat] ?? 0) + 1), acc), {});
    assert.deepEqual(bySeat, { 1: 6, 2: 6 }, 'both seats made exactly 6 moves (3 calls and 3 mirrors each)');
    assert.equal((await a.command('table', ['status'])).table.checked, 12, 'every digest agrees');
    a.end('left'); b.end('left');
});

test('a forfeit leaves the mosaic unfinished, with no winner and the work kept', async () => {
    const dir = scratch();
    const a = open(dir, 'Ana');
    const b = open(dir, 'Bo');
    const opened = await a.command('table', ['open', 'mosaic', 'seed', '5']);
    const id = opened.table.id;
    await b.command('table', ['join', id]);
    const first = (await a.command('table', ['status'])).table.yourTurn ? a : b;
    await first.command('paint', ['2', '1', '*']);
    await (first === a ? b : a).command('leave');
    const read = readTable(dir, id);
    assert.ok(read.result, 'the ending was recorded');
    assert.match(JSON.stringify(read.result), /Left unfinished/);
    assert.doesNotMatch(JSON.stringify(read.result), /wins/);
    a.end('left'); b.end('left');
});
