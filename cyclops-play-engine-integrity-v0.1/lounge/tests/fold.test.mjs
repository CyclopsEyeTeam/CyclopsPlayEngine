// Fold: exquisite corpse on a shared 6×6 sheet. Three 2-row bands (head rows 1–2, body rows 3–4, legs rows 5–6);
// the active painter inks their band and types `fold` to crease the paper (`~`), leaving only the seam row showing
// for the next painter until the third band unfolds the whole creature together.
//
//   node --test lounge/tests/fold.test.mjs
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
const scratch = () => mkdtempSync(join(process.env.CYCLOPS_LOUNGE_TEST_TMP ?? tmpdir(), 'fold-test-'));
const open = (dir, label) => new LoungeSession({ dir, engineRoot: ENGINE, actor: actorFrom({ label }), heartbeat: false });

/** The 6×6 sheet rows from a session's view (rows 1..6, columns 1..6 after the coordinate border). */
async function sheetRows(session) {
    const view = (await session.command('view')).view;
    return view.lines.slice(1, 7).map((line) => line.slice(1, 7));
}

test('fold is listed, lounge-only, and named as a table game', async () => {
    const { creations } = await listCreations(ENGINE);
    const entry = creations.find((c) => c.id === 'fold');
    assert.ok(entry, 'fold is listed');
    assert.equal(entry.loungeOnly, true);
    assert.equal(entry.headless, true);
    const s = open(scratch(), 'Picker');
    assert.match((await s.command('table', ['open', 'moth-lantern'])).error, /fold/);
    s.end('left');
});

test('a solo folded sheet: band bounds, seam requirements, folded rows (~), and full unfold', async () => {
    const s = open(scratch(), 'Solo');
    const entered = await s.enter('fold', { seed: 11 });
    assert.equal(entered.ok, true, entered.error);
    assert.match(entered.welcome.join(' '), /band 1 \(the head, rows 1–2\)/i);

    // Band 1 is rows 1–2; painting in row 3 is refused, and folding before row 2 (the neck seam) has ink is refused.
    assert.match((await s.command('paint', ['3', '3', '#'])).error, /band 1 \(the head\) is rows 1–2/);
    assert.match((await s.command('fold')).error, /row 2 \(the neck seam\)/);
    assert.equal((await s.command('paint', ['3', '1', '*'])).ok, true);
    assert.match((await s.command('fold')).error, /row 2 \(the neck seam\)/, 'row 1 alone leaves no neck seam');
    assert.equal((await s.command('paint', ['3', '2', '#'])).ok, true);
    assert.match((await s.command('fold', ['extra'])).error, /takes no arguments/);

    const fold1 = await s.command('fold');
    assert.equal(fold1.ok, true, fold1.error);
    assert.match(fold1.said, /folds band 1 \(the head\), leaving row 2 \(neck seam\) showing/);
    const afterFold1 = await sheetRows(s);
    assert.equal(afterFold1[0], '~~~~~~', 'row 1 is folded under paper');
    assert.equal(afterFold1[1], '..#...', 'row 2 (the neck seam) remains visible');
    const look1 = (await s.command('look')).look;
    assert.equal(look1.entities.find((e) => e.id === 'cell-3-1').state, 'FOLDED', 'look also reports folded state on row 1');

    // Band 2 is rows 3–4; row 1 and row 5 are outside the band, and row 4 (waist seam) needs ink before folding.
    assert.match((await s.command('paint', ['3', '1', '#'])).error, /band 2 \(the body\) is rows 3–4/);
    assert.match((await s.command('paint', ['3', '5', '#'])).error, /band 2 \(the body\) is rows 3–4/);
    assert.equal((await s.command('paint', ['3', '3', 'o'])).ok, true);
    assert.match((await s.command('fold')).error, /row 4 \(the waist seam\)/);
    assert.equal((await s.command('paint', ['2', '4', '+'])).ok, true);
    assert.equal((await s.command('paint', ['4', '4', '+'])).ok, true);

    const fold2 = await s.command('fold');
    assert.equal(fold2.ok, true, fold2.error);
    const afterFold2 = await sheetRows(s);
    assert.deepEqual(afterFold2.slice(0, 3), ['~~~~~~', '~~~~~~', '~~~~~~'], 'rows 1–3 are folded under paper');
    assert.equal(afterFold2[3], '.+.+..', 'row 4 (the waist seam) remains visible');

    // Band 3 is rows 5–6; folding unfolds rows 1–3 back to their painted inks.
    assert.match((await s.command('fold')).error, /rows 5–6 \(the legs\)/);
    assert.equal((await s.command('paint', ['2', '5', '#'])).ok, true);
    assert.equal((await s.command('paint', ['4', '5', '#'])).ok, true);
    assert.equal((await s.command('paint', ['2', '6', '*'])).ok, true);
    assert.equal((await s.command('paint', ['4', '6', '*'])).ok, true);

    const unfold = await s.command('fold');
    assert.equal(unfold.ok, true, unfold.error);
    assert.equal(unfold.complete, true);
    assert.match(unfold.status, /Unfolded together/);
    const revealed = await sheetRows(s);
    assert.deepEqual(revealed, [
        '..*...',
        '..#...',
        '..o...',
        '.+.+..',
        '.#.#..',
        '.*.*..',
    ], 'all three bands unfold intact');
    assert.match((await s.command('paint', ['1', '6', '#'])).error, /sheet is unfolded/);
    s.end('left');
});

test('two seats draw an exquisite corpse together: each band stays with its painter until fold, and digests agree', async () => {
    const dir = scratch();
    const a = open(dir, 'Ana');
    const b = open(dir, 'Bo');
    const opened = await a.command('table', ['open', 'fold', 'seed', '11']);
    assert.equal(opened.ok, true, opened.error);
    const id = opened.table.id;
    assert.equal((await b.command('table', ['join', id])).ok, true);

    const first = (await a.command('table', ['status'])).table.yourTurn ? a : b;
    const second = first === a ? b : a;

    // Band 1 belongs to `first` across multiple strokes until `fold`.
    assert.match((await second.command('paint', ['3', '1', '#'])).error, /turn/i);
    assert.equal((await first.command('paint', ['2', '1', '*'])).ok, true);
    assert.equal((await first.command('paint', ['5', '1', '*'])).ok, true);
    assert.equal((await first.command('paint', ['3', '2', '#'])).ok, true);
    assert.equal((await first.command('paint', ['4', '2', '#'])).ok, true);
    assert.equal((await first.command('fold')).ok, true);

    // Band 2 now belongs to `second`, who sees row 1 masked (`~~~~~~`) and row 2's neck seam (`..##..`).
    await second.command('table', ['status']);
    const secondView = await sheetRows(second);
    assert.equal(secondView[0], '~~~~~~');
    assert.equal(secondView[1], '..##..');
    assert.match((await first.command('paint', ['3', '3', 'o'])).error, /turn/i);
    assert.equal((await second.command('paint', ['2', '3', 'o'])).ok, true);
    assert.equal((await second.command('paint', ['3', '3', '#'])).ok, true);
    assert.equal((await second.command('paint', ['4', '3', '#'])).ok, true);
    assert.equal((await second.command('paint', ['5', '3', 'o'])).ok, true);
    assert.equal((await second.command('paint', ['3', '4', '+'])).ok, true);
    assert.equal((await second.command('paint', ['4', '4', '+'])).ok, true);
    assert.equal((await second.command('fold')).ok, true);

    // Band 3 returns to `first`, who sees rows 1–3 masked (`~~~~~~`) and row 4's waist seam (`..++..`).
    await first.command('table', ['status']);
    const thirdView = await sheetRows(first);
    assert.deepEqual(thirdView.slice(0, 3), ['~~~~~~', '~~~~~~', '~~~~~~']);
    assert.equal(thirdView[3], '..++..');
    assert.equal((await first.command('paint', ['3', '5', '#'])).ok, true);
    assert.equal((await first.command('paint', ['4', '5', '#'])).ok, true);
    assert.equal((await first.command('paint', ['2', '6', 'o'])).ok, true);
    assert.equal((await first.command('paint', ['5', '6', 'o'])).ok, true);
    const done = await first.command('fold');
    assert.equal(done.ok, true, done.error);
    await second.command('table', ['status']);

    assert.deepEqual(await sheetRows(first), await sheetRows(second), 'both seats see the same unfolded creature');
    assert.deepEqual(await sheetRows(first), [
        '.*..*.',
        '..##..',
        '.o##o.',
        '..++..',
        '..##..',
        '.o..o.',
    ]);
    const read = readTable(dir, id);
    assert.ok(read.result, 'the finish was recorded');
    assert.match(JSON.stringify(read.result), /Unfolded together/);
    assert.equal((await first.command('table', ['status'])).table.checked, read.moves.length, 'every digest agrees');
    a.end('left'); b.end('left');
});

test('a forfeit leaves the folded sheet with no winner and keeps what was drawn', async () => {
    const dir = scratch();
    const a = open(dir, 'Ana');
    const b = open(dir, 'Bo');
    const opened = await a.command('table', ['open', 'fold', 'seed', '11']);
    const id = opened.table.id;
    await b.command('table', ['join', id]);
    const first = (await a.command('table', ['status'])).table.yourTurn ? a : b;
    await first.command('paint', ['3', '2', '#']);
    await (first === a ? b : a).command('leave');
    const read = readTable(dir, id);
    assert.ok(read.result, 'the ending was recorded');
    assert.match(JSON.stringify(read.result), /Left folded/);
    assert.doesNotMatch(JSON.stringify(read.result), /wins/);
    a.end('left'); b.end('left');
});
