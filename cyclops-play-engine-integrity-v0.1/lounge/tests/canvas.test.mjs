// Canvas: the first collab table game. Two seats take turns painting one cell of a shared 6×5 canvas
// toward the goal picture the seed dealt, and win together — nobody loses. The goal rides over the
// canvas in the view header, so these tests play the public way: read the goal from the header, paint
// it in, and watch both seats' digests agree.
//
//   node --test lounge/tests/canvas.test.mjs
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
const scratch = () => mkdtempSync(join(process.env.CYCLOPS_LOUNGE_TEST_TMP ?? tmpdir(), 'canvas-test-'));
const open = (dir, label) => new LoungeSession({ dir, engineRoot: ENGINE, actor: actorFrom({ label }), heartbeat: false });

/** The goal rows as shown over the canvas: the five lines after the `goal —` header line. */
async function goalRows(session) {
    const view = (await session.command('view')).view;
    const at = view.header.findIndex((line) => line.startsWith('goal —'));
    assert.ok(at >= 0, `the goal is shown: ${view.header.join(' | ')}`);
    return view.header.slice(at + 1, at + 6).map((line) => line.trim());
}

/** Every paint the goal asks for, in reading order: [col, row, ink] for each non-blank cell. */
const paintsFor = (rows) => rows.flatMap((row, r) => [...row].map((ink, c) => [c + 1, r + 1, ink]).filter(([, , ink]) => ink !== '.'));

test('canvas is listed, lounge-only, and named as a table game', async () => {
    const { creations } = await listCreations(ENGINE);
    const entry = creations.find((c) => c.id === 'canvas');
    assert.ok(entry, 'canvas is listed');
    assert.equal(entry.loungeOnly, true);
    assert.equal(entry.headless, true);
    const s = open(scratch(), 'Picker');
    assert.match((await s.command('table', ['open', 'moth-lantern'])).error, /table games: bell-duel, tic-tac-toe, connect-four, canvas, fold, mosaic, trail/);
    s.end('left');
});

test('an open canvas: refusals say why, repaint and erase work, and the goal completes', async () => {
    const s = open(scratch(), 'Solo');
    const entered = await s.enter('canvas', { seed: 7 });
    assert.equal(entered.ok, true, entered.error);
    assert.match(entered.welcome.join(' '), /open canvas/i);
    for (const bad of [[], ['0', '1', '#'], ['7', '1', '#'], ['1', '6', '#'], ['1', '1'], ['1', '1', 'x']]) {
        assert.match((await s.command('paint', bad)).error, /paint <col> <row> <ink>/, JSON.stringify(bad));
    }
    assert.match((await s.command('paint', ['1', '1', '#'])).said, /Solo paints # at 1-1/);
    assert.match((await s.command('paint', ['1', '1', '#'])).error, /1-1 is already #/);
    assert.match((await s.command('paint', ['1', '1', '*'])).said, /paints \* at 1-1/, 'repainting another ink is allowed');
    assert.match((await s.command('paint', ['1', '1', '.'])).said, /erases 1-1/);

    const rows = await goalRows(s);
    for (const [col, row, ink] of paintsFor(rows)) {
        const painted = await s.command('paint', [String(col), String(row), ink]);
        assert.equal(painted.ok, true, painted.error);
    }
    const done = await s.command('status');
    assert.equal(done.complete, true);
    assert.match(done.status, /Finished together/);
    assert.match((await s.command('paint', ['1', '1', '#'])).error, /canvas is finished/);
    s.end('left');
});

test('two seats paint a picture together: turns alternate, digests agree, nobody loses', async () => {
    const dir = scratch();
    const a = open(dir, 'Ana');
    const b = open(dir, 'Bo');
    const opened = await a.command('table', ['open', 'canvas', 'seed', '7']);
    assert.equal(opened.ok, true, opened.error);
    const id = opened.table.id;
    assert.equal((await b.command('table', ['join', id])).ok, true);

    const rowsA = await goalRows(a);
    const rowsB = await goalRows(b);
    assert.deepEqual(rowsA, rowsB, 'both seats paint toward the same seeded picture');

    const seats = { a, b };
    const turnSeat = async () => ((await a.command('table', ['status'])).table.yourTurn ? a : b);
    assert.match((await (await turnSeat() === a ? b : a).command('paint', ['1', '1', '#'])).error, /turn/i, 'only the seat to move may paint');
    for (const [col, row, ink] of paintsFor(rowsA)) {
        const painter = await turnSeat();
        const painted = await painter.command('paint', [String(col), String(row), ink]);
        assert.equal(painted.ok, true, painted.error);
        await (painter === a ? b : a).command('table', ['status']);
    }
    const read = readTable(dir, id);
    assert.ok(read.result, 'the finish was recorded');
    assert.match(JSON.stringify(read.result), /Finished together/);
    const bySeat = read.moves.reduce((acc, m) => ((acc[m.seat] = (acc[m.seat] ?? 0) + 1), acc), {});
    assert.ok(bySeat[1] > 0 && bySeat[2] > 0, `both seats painted: ${JSON.stringify(bySeat)}`);
    assert.equal((await a.command('table', ['status'])).table.checked, read.moves.length, 'every digest agrees');
    a.end('left'); b.end('left');
    void seats;
});

test('a forfeit leaves the canvas unfinished, with no winner and the work kept', async () => {
    const dir = scratch();
    const a = open(dir, 'Ana');
    const b = open(dir, 'Bo');
    const opened = await a.command('table', ['open', 'canvas', 'seed', '7']);
    const id = opened.table.id;
    await b.command('table', ['join', id]);
    const first = (await a.command('table', ['status'])).table.yourTurn ? a : b;
    await first.command('paint', ['2', '2', '#']);
    await (first === a ? b : a).command('leave');
    const read = readTable(dir, id);
    assert.ok(read.result, 'the ending was recorded');
    assert.match(JSON.stringify(read.result), /Left unfinished/);
    assert.doesNotMatch(JSON.stringify(read.result), /wins/, 'nobody wins a collab canvas by default of the other');
    a.end('left'); b.end('left');
});
