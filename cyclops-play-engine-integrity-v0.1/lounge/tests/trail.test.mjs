// Trail: connected stepping-stone path across a 6×5 river crossing. Two seats alternate laying one stone
// (`paint <col> <row> [ink]`) orthogonally adjacent to the current trail tip, steering around deep water (`~`)
// from west bank `S` until a stone lands orthogonally adjacent to east bank `G`.
//
//   node --test lounge/tests/trail.test.mjs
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
const scratch = () => mkdtempSync(join(process.env.CYCLOPS_LOUNGE_TEST_TMP ?? tmpdir(), 'trail-test-'));
const open = (dir, label) => new LoungeSession({ dir, engineRoot: ENGINE, actor: actorFrom({ label }), heartbeat: false });

/** Shortest list of [col, row] stone steps from S to orthogonally adjacent to G around water (~). */
function solveCrossing(crossing) {
    const blocked = new Set(crossing.water.map(([c, r]) => `${c}-${r}`));
    const [sc, sr] = crossing.start;
    const [gc, gr] = crossing.goal;
    blocked.add(`${sc}-${sr}`);
    blocked.add(`${gc}-${gr}`);
    const queue = [[[sc, sr]]];
    const seen = new Set([`${sc}-${sr}`]);
    while (queue.length) {
        const path = queue.shift();
        const [c, r] = path.at(-1);
        if (path.length > 1 && Math.abs(c - gc) + Math.abs(r - gr) === 1) {
            return path.slice(1);
        }
        for (const [dc, dr] of [[1, 0], [0, 1], [0, -1], [-1, 0]]) {
            const nc = c + dc;
            const nr = r + dr;
            const key = `${nc}-${nr}`;
            if (nc < 1 || nc > 6 || nr < 1 || nr > 5 || blocked.has(key) || seen.has(key)) continue;
            seen.add(key);
            queue.push([...path, [nc, nr]]);
        }
    }
    throw new Error(`no path for ${crossing.name}`);
}

test('trail is listed, lounge-only, and named as a table game', async () => {
    const { creations } = await listCreations(ENGINE);
    const entry = creations.find((c) => c.id === 'trail');
    assert.ok(entry, 'trail is listed');
    assert.equal(entry.loungeOnly, true);
    assert.equal(entry.headless, true);
    const s = open(scratch(), 'Picker');
    assert.match((await s.command('table', ['open', 'moth-lantern'])).error, /table games: bell-duel, tic-tac-toe, connect-four, canvas, fold, mosaic, trail/);
    s.end('left');
});

test('a solo trail: adjacency, deep-water refusals, lifting the tip, and reaching the east bank', async () => {
    const s = open(scratch(), 'Solo');
    const entered = await s.enter('trail', { seed: 1 });
    assert.equal(entered.ok, true, entered.error);
    assert.match(entered.welcome.join(' '), /solo trail/i);

    const crossing = s.loaded.crossing;
    const [wc, wr] = crossing.water[0];
    assert.match((await s.command('paint', [String(wc), String(wr), '#'])).error, /deep water \(~\)/);

    const [sc, sr] = crossing.start;
    assert.match((await s.command('paint', [String(sc), String(sr), '#'])).error, /west bank \(S\)/);
    assert.match((await s.command('paint', ['5', '3', '#'])).error, /not next to the trail tip/);
    assert.match((await s.command('paint', [String(sc), String(sr), '.'])).error, /no stones laid yet/);

    const steps = solveCrossing(crossing);
    const [firstC, firstR] = steps[0];
    const p1 = await s.command('paint', [String(firstC), String(firstR)]);
    assert.equal(p1.ok, true, p1.error);
    assert.match(p1.said, /steps # to/);

    // Lifting the current tip steps back cleanly.
    const lifted = await s.command('paint', [String(firstC), String(firstR), '.']);
    assert.equal(lifted.ok, true, lifted.error);
    assert.match(lifted.said, /lifts/);

    const inks = ['#', '*', 'o', '+'];
    for (let i = 0; i < steps.length; i++) {
        const [c, r] = steps[i];
        const res = await s.command('paint', [String(c), String(r), inks[i % inks.length]]);
        assert.equal(res.ok, true, res.error);
    }
    const done = await s.command('status');
    assert.equal(done.complete, true);
    assert.match(done.status, /Finished together/);
    assert.match((await s.command('paint', ['3', '3', '#'])).error, /trail is finished/);
    s.end('left');
});

test('two seats build a trail together: turns alternate stone by stone, digests agree, and both reach G', async () => {
    const dir = scratch();
    const a = open(dir, 'Ana');
    const b = open(dir, 'Bo');
    const opened = await a.command('table', ['open', 'trail', 'seed', '7']);
    assert.equal(opened.ok, true, opened.error);
    const id = opened.table.id;
    assert.equal((await b.command('table', ['join', id])).ok, true);

    const steps = solveCrossing(a.loaded.crossing);
    assert.ok(steps.length >= 6, `crossing takes at least 6 stones (${steps.length})`);

    const turnSeat = async () => ((await a.command('table', ['status'])).table.yourTurn ? a : b);
    const inks = ['#', '*', 'o', '+'];
    for (let i = 0; i < steps.length; i++) {
        const [c, r] = steps[i];
        const builder = await turnSeat();
        const other = builder === a ? b : a;
        const res = await builder.command('paint', [String(c), String(r), inks[i % inks.length]]);
        assert.equal(res.ok, true, res.error);
        await other.command('table', ['status']);
    }
    await a.command('table', ['status']);
    await b.command('table', ['status']);

    const read = readTable(dir, id);
    assert.ok(read.result, 'the finish was recorded');
    assert.equal(read.result.winner, null, 'cooperative win has no single winner');
    assert.match(read.result.text, /Finished together.*reached the east bank/);
    const bySeat = read.moves.reduce((acc, m) => ((acc[m.seat] = (acc[m.seat] ?? 0) + 1), acc), {});
    assert.ok(bySeat[1] >= 3 && bySeat[2] >= 3, `both seats laid stones: ${JSON.stringify(bySeat)}`);
    assert.equal((await a.command('table', ['status'])).table.checked, read.moves.length, 'every digest agrees');
    a.end('left');
    b.end('left');
});

test('a forfeit leaves the trail with no winner and keeps the stones laid so far', async () => {
    const dir = scratch();
    const a = open(dir, 'Ana');
    const b = open(dir, 'Bo');
    const opened = await a.command('table', ['open', 'trail', 'seed', '7']);
    const id = opened.table.id;
    await b.command('table', ['join', id]);
    const steps = solveCrossing(a.loaded.crossing);
    const first = (await a.command('table', ['status'])).table.yourTurn ? a : b;
    await first.command('paint', [String(steps[0][0]), String(steps[0][1]), '#']);
    await (first === a ? b : a).command('leave');
    const read = readTable(dir, id);
    assert.ok(read.result, 'the ending was recorded');
    assert.equal(read.result.winner, null);
    assert.match(read.result.text, /Left unfinished.*1 stone/);
    a.end('left');
    b.end('left');
});
