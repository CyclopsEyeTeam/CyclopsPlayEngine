// Board games at tables: Tic-Tac-Toe and Connect Four — the second and third table games, proving the table
// layer is not Bell-Duel-shaped. Both are "marks in a grid, a run wins": played alone on an open board (you
// play both sides), and at a table turn by turn with the same digest-checked replay as Bell Duel.
//
//   node --test lounge/tests/board-games.test.mjs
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
const scratch = () => mkdtempSync(join(process.env.CYCLOPS_LOUNGE_TEST_TMP ?? tmpdir(), 'board-test-'));
const open = (dir, label) => new LoungeSession({ dir, engineRoot: ENGINE, actor: actorFrom({ label }), heartbeat: false });

test('both board games are listed, lounge-only, and named as table games', async () => {
    const { creations } = await listCreations(ENGINE);
    for (const id of ['tic-tac-toe', 'connect-four']) {
        const entry = creations.find((c) => c.id === id);
        assert.ok(entry, `${id} is listed`);
        assert.equal(entry.loungeOnly, true);
        assert.equal(entry.headless, true);
    }
    const s = open(scratch(), 'Picker');
    assert.match((await s.command('table', ['open', 'moth-lantern'])).error, /table games: bell-duel, tic-tac-toe, connect-four, canvas, fold, mosaic, trail/);
    s.end('left');
});

test('Tic-Tac-Toe on an open board: both sides, refusals say why, a line wins, a full board draws', async () => {
    const s = open(scratch(), 'Solo');
    const entered = await s.enter('tic-tac-toe');
    assert.equal(entered.ok, true, entered.error);
    assert.match(entered.welcome.join(' '), /open board.*both sides/i);
    for (const bad of [[], ['z9'], ['a4'], ['12'], ['a']]) assert.match((await s.command('play', bad)).error, /play <square>/);
    assert.match((await s.command('play', ['b2'])).said, /Solo \(X\) plays b2/);
    assert.match((await s.command('play', ['b2'])).error, /b2 is already X/);
    // X takes row 1: a1, c1 around O's a3, c3 (b2 was X's first, so: O a3, X a1, O c3, X c1, O a2, X b1)
    await s.command('play', ['a3']);
    await s.command('play', ['a1']);
    await s.command('play', ['c3']);
    await s.command('play', ['c1']);
    await s.command('play', ['a2']);
    const win = await s.command('play', ['b1']);
    assert.equal(win.ok, true);
    assert.equal(win.complete, true);
    assert.match(win.status, /X wins/);
    assert.match((await s.command('play', ['c2'])).error, /the game is over/);
    const view = (await s.command('view')).view;
    assert.ok(view.lines.some((line) => line.includes('XXX')), `the winning row is drawn: ${view.lines}`);
    s.end('left');

    const d = open(scratch(), 'Drawer');
    await d.enter('tic-tac-toe');
    for (const sq of ['a1', 'b1', 'c1', 'b2', 'a2', 'c2', 'b3', 'a3', 'c3']) await d.command('play', [sq]);
    assert.match((await d.command('status')).status, /draw/i);
    d.end('left');
});

test('Connect Four on an open board: discs fall, a full column refuses, four in a column wins', async () => {
    const s = open(scratch(), 'Solo');
    assert.equal((await s.enter('connect-four')).ok, true);
    for (const bad of [[], ['0'], ['8'], ['x'], ['2.5']]) assert.match((await s.command('drop', bad)).error, /drop <column>/);
    await s.command('drop', ['1']);           // X
    await s.command('drop', ['2']);           // O
    await s.command('drop', ['1']);           // X
    await s.command('drop', ['2']);           // O
    await s.command('drop', ['1']);           // X
    await s.command('drop', ['2']);           // O
    const win = await s.command('drop', ['1']);// X: four tall in column 1
    assert.equal(win.complete, true);
    assert.match(win.status, /X wins/);
    s.end('left');

    const f = open(scratch(), 'Filler');
    await f.enter('connect-four');
    for (const col of ['3', '4', '4', '3', '3', '4', '4', '3', '3', '4', '4', '3']) {
        const r = await f.command('drop', [col]);
        assert.equal(r.ok, true, r.error);
        assert.notEqual(r.complete, true, 'alternating columns never make four');
    }
    assert.match((await f.command('drop', ['3'])).error, /column 3 is full/);
    f.end('left');
});

async function seatPair(dir, game, seed = 7) {
    const a = open(dir, 'Ana');
    const b = open(dir, 'Bo');
    const opened = await a.command('table', ['open', game, 'seed', String(seed)]);
    assert.equal(opened.ok, true, opened.error);
    const joined = await b.command('table', ['join', opened.table.id]);
    assert.equal(joined.ok, true, joined.error);
    return { a, b, id: opened.table.id };
}

test('Tic-Tac-Toe at a table: turn by turn, one World in both seats, the result written once', async () => {
    const dir = scratch();
    const { a, b, id } = await seatPair(dir, 'tic-tac-toe');
    const first = (await a.command('table', ['status'])).table.yourTurn ? a : b;
    const second = first === a ? b : a;
    // Out of turn is a refusal, never a broken table.
    assert.match((await second.command('play', ['b2'])).error, /turn/);
    const script = [[first, 'a1'], [second, 'a2'], [first, 'b1'], [second, 'b2'], [first, 'c1']];
    for (const [session, square] of script) {
        const r = await session.command('play', [square]);
        assert.equal(r.ok, true, r.error);
    }
    const settled = await second.command('table', ['status']);
    assert.equal(settled.table.over?.winner, first === a ? 1 : 2);
    assert.match(settled.table.over.text, /X wins/);
    assert.equal(settled.table.checked, 5, 'every digest agreed');
    const marks = (s) => ['a1', 'b1', 'c1', 'a2', 'b2', 'c2', 'a3', 'b3', 'c3'].map((sq) => s.play.world.getEntity(`cell-${sq}`).state).join('');
    assert.equal(marks(a), marks(b), 'the same board in both Worlds');
    assert.equal(marks(a), 'XXXOOEMPTYEMPTYEMPTYEMPTY');
    assert.equal(readTable(dir, id).result.winner, first === a ? 1 : 2);
    a.end('left'); b.end('left');
});

test('Connect Four at a table: views agree, and leaving mid-game forfeits', async () => {
    const dir = scratch();
    const { a, b, id } = await seatPair(dir, 'connect-four');
    const first = (await a.command('table', ['status'])).table.yourTurn ? a : b;
    const second = first === a ? b : a;
    await first.command('drop', ['4']);
    await second.command('drop', ['4']);
    await first.command('drop', ['5']);
    await second.command('table', ['status']);   // a seat plays the other's moves when it looks at the table
    const seenA = (await a.command('view')).view.lines.join('\n');
    const seenB = (await b.command('view')).view.lines.join('\n');
    assert.equal(seenA, seenB, 'both seats draw the same board');
    second.end('left', 'the agent left');
    const after = await first.command('table', ['status']);
    assert.match(after.table.over?.text ?? '', /wins/);
    assert.equal(readTable(dir, id).result.winner, first === a ? 1 : 2);
    a.end('left');
});
