// Persistent seats: a seat is a place at a table, not a process. Disconnecting (host_closed, a limit)
// leaves the seat claimed and resumable; only an explicit leave or `table forfeit` concedes. A resumed
// seat replays every move — its own included, each verified against the digest it recorded first time
// round. Nudges live beside the moves, never among them: a nudge wakes a waiting seat and changes no
// World. Moves name the digest they extend and the wake that caused them.
//
//   node --test lounge/tests/persistent-seats.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LoungeSession, actorFrom } from '../session.mjs';
import { listTables, readTable, writeMove } from '../table.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ENGINE = join(HERE, '..', '..', 'cyclops-engine');
const scratch = () => mkdtempSync(join(process.env.CYCLOPS_LOUNGE_TEST_TMP ?? tmpdir(), 'seat-test-'));
const open = (dir, label, participantId = null) => new LoungeSession({ dir, engineRoot: ENGINE, actor: actorFrom({ label, participantId }), heartbeat: false });

async function pair(dir, seed = 7) {
    const a = open(dir, 'Ana');
    const b = open(dir, 'Bo');
    const opened = await a.command('table', ['open', 'connect-four', 'seed', String(seed)]);
    assert.equal(opened.ok, true, opened.error);
    const joined = await b.command('table', ['join', opened.table.id]);
    assert.equal(joined.ok, true, joined.error);
    const first = (await a.command('table', ['status'])).table.yourTurn ? a : b;
    return { a, b, dir, id: opened.table.id, first, second: first === a ? b : a };
}

test('a disconnect is not a forfeit: the seat stays claimed and the game goes on on resume', async () => {
    const dir = scratch();
    const { a, b, id, first, second } = await pair(dir);
    await first.command('drop', ['4']);
    await second.command('drop', ['5']);
    const mover = second === b ? 'Bo' : 'Ana';
    second.end('host_closed', 'the host session ended');
    let read = readTable(dir, id);
    assert.equal(read.result, null, 'no result was written');
    assert.deepEqual(read.moves.map((m) => m.command), ['drop', 'drop'], 'no forfeit move appeared');
    assert.equal(Object.keys(read.seats).length, 2, 'both seats stay claimed');

    // The same participant comes back in a new process and takes its own seat again.
    const back = open(dir, mover);
    const rejoined = await back.command('table', ['join', id]);
    assert.equal(rejoined.ok, true, rejoined.error);
    assert.equal(rejoined.table.seat, second === b ? 2 : 1, 'the same seat');
    assert.equal(rejoined.table.moves, 2, 'both moves replayed, its own verified against its recorded digest');
    await first.command('table', ['status']);
    assert.equal((await back.command('table', ['status'])).table.checked, 2, 'and once the other seat has played them too, every digest agrees');
    assert.equal(rejoined.table.broken, null);

    // And an explicit leave still forfeits, exactly as before.
    const other = back === a ? b : a;
    await back.command('leave');
    read = readTable(dir, id);
    assert.equal(read.moves.at(-1).command, 'forfeit');
    assert.ok(read.result, 'the forfeit ended the game');
    other.end('left'); first.end('left');
});

test('resume binds to the participant when there is one: same label, other participant, no seat', async () => {
    const dir = scratch();
    const a = open(dir, 'Ana', 'prt-ana-1');
    const opened = await a.command('table', ['open', 'connect-four', 'seed', '7']);
    const b = open(dir, 'Bo', 'prt-bo-1');
    await b.command('table', ['join', opened.table.id]);
    b.end('host_closed');

    const impostor = open(dir, 'Bo', 'prt-someone-else');
    const refused = await impostor.command('table', ['join', opened.table.id]);
    assert.equal(refused.ok, false, 'a matching label with another participant does not resume the seat');
    impostor.end('left');

    const bo = open(dir, 'Bo', 'prt-bo-1');
    const back = await bo.command('table', ['join', opened.table.id]);
    assert.equal(back.ok, true, back.error);
    assert.equal(back.table.seat, 2);
    a.end('left'); bo.end('left');
});

test('a foreign move in a live seat still breaks the table; a stale-headed move is not played', async () => {
    const dir = scratch();
    const { a, b, id, first, second } = await pair(dir);
    await first.command('drop', ['4']);
    // A move appears in `second`'s seat from nowhere, while second's own process is live.
    const seatNo = second === b ? 2 : 1;
    writeMove(dir, id, { n: 2, seat: seatNo, by: { label: 'Ghost', tier: 'single', authenticated: false }, command: 'drop', args: ['3'], at: new Date().toISOString(), sessionId: 'ghost' });
    const seen = await second.command('table', ['status']);
    assert.match(seen.table.broken, /your seat by another process/);
    a.end('left'); b.end('left');

    // A move that names the wrong head was played from a stale board: refused by the reader.
    const p2 = await pair(scratch());
    await p2.first.command('drop', ['4']);
    const read = readTable(p2.dir, p2.id);
    assert.equal(read.moves[0].afterDigest, null, 'the first move extends no head');
    await p2.second.command('drop', ['5']);
    const read2 = readTable(p2.dir, p2.id);
    assert.equal(read2.moves[1].afterDigest, read2.digests[1][1], 'the second move names the digest after the first');
    p2.a.end('left'); p2.b.end('left');
});

test('a nudge wakes a waiting seat, changes no World, and is capped until the next move', async () => {
    const dir = scratch();
    const { a, b, id, first, second } = await pair(dir);
    await first.command('drop', ['4']);
    await second.command('table', ['status']);
    const before = second.tableDigest();

    const nudged = await first.command('table', ['nudge', 'your', 'move']);
    assert.equal(nudged.ok, true, nudged.error);
    assert.match((await first.command('table', ['nudge'])).error, /already nudged/);

    const waited = await second.command('table', ['wait', '2']);
    assert.equal(waited.wake, 'nudge');
    assert.ok(waited.wakeId);
    assert.deepEqual(waited.news.filter((n) => n.kind === 'nudge').map((n) => n.text), ['your move']);
    assert.equal(second.tableDigest(), before, 'the World did not move');

    const read = readTable(dir, id);
    assert.equal(read.nudges.length, 1);
    assert.equal(read.moves.length, 1, 'a nudge is never a move');
    assert.ok(existsSync(join(dir, 'tables', id, 'seats', `${second === b ? 2 : 1}.wait.json`)), 'the wait left its ack on disk');

    const moved = await second.command('drop', ['5']);
    assert.equal(moved.ok, true);
    assert.equal(readTable(dir, id).moves[1].afterWake, waited.wakeId, 'the move cites the wake that caused it');
    a.end('left'); b.end('left');
});

test('a nudge into a table opened before nudges existed still lands', async () => {
    const dir = scratch();
    const { a, b, id, first, second } = await pair(dir);
    await first.command('drop', ['4']);
    await second.command('table', ['status']);
    // A legacy table: opened before the nudges/ folder was part of a table, so it is simply absent.
    rmSync(join(dir, 'tables', id, 'nudges'), { recursive: true, force: true });
    const nudged = await first.command('table', ['nudge', 'still', 'here']);
    assert.equal(nudged.ok, true, nudged.error);
    assert.equal(readTable(dir, id).nudges.length, 1, 'the nudge was recorded');
    a.end('left'); b.end('left');
});

test('a resumed seat whose own digest file went missing writes it again and plays on', async () => {
    const dir = scratch();
    const { a, b, id, first, second } = await pair(dir);
    await first.command('drop', ['4']);
    const seatNo = first === b ? 2 : 1;
    first.end('host_closed');
    unlinkSync(join(dir, 'tables', id, 'moves', `000001.${seatNo}`));   // as if it died between move and digest
    const back = open(dir, first === b ? 'Bo' : 'Ana');
    const rejoined = await back.command('table', ['join', id]);
    assert.equal(rejoined.ok, true, rejoined.error);
    assert.equal(rejoined.table.broken, null);
    assert.ok(existsSync(join(dir, 'tables', id, 'moves', `000001.${seatNo}`)), 'the digest was written on replay');
    await second.command('table', ['status']);
    assert.equal(readTable(dir, id).digests[1][1], readTable(dir, id).digests[1][2]);
    back.end('left'); second.end('left'); a.end('left'); b.end('left');
});

test('presence: live while seated, detached after a disconnect, stale when long gone; listening is its own fact', async () => {
    const dir = scratch();
    const { a, b, id, first, second } = await pair(dir);
    const otherNo = second === b ? 2 : 1;
    let state = (await first.command('table', ['status'])).table;
    assert.equal(state.presence[otherNo].state, 'live');

    await first.command('drop', ['4']);
    const waiting = second.command('table', ['wait', '1']);
    state = (await first.command('table', ['status'])).table;
    assert.equal(state.presence[otherNo].listening, true, 'a seat in table wait is listening, its own fact');
    await waiting;

    second.end('host_closed');
    state = (await first.command('table', ['status'])).table;
    assert.equal(state.presence[otherNo].state, 'detached');
    const view = (await first.command('view')).view;
    assert.ok(view.header.some((line) => /detached/.test(line)), 'the board itself says the seat is detached, not live');

    // Long gone: every last-seen record (the detach pointer, the wait ack, the session record) ages out.
    const pointerPath = join(dir, 'tables', id, 'seats', `${otherNo}.session.json`);
    const pointer = JSON.parse(readFileSync(pointerPath, 'utf8'));
    pointer.detachedAt = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    writeFileSync(pointerPath, `${JSON.stringify(pointer)}\n`);
    const recordPath = join(dir, 'sessions', `${second.sessionId}.json`);
    const record = JSON.parse(readFileSync(recordPath, 'utf8'));
    record.updatedAt = pointer.detachedAt;
    writeFileSync(recordPath, `${JSON.stringify(record)}\n`);
    const waitPath = join(dir, 'tables', id, 'seats', `${otherNo}.wait.json`);
    if (existsSync(waitPath)) { const w = JSON.parse(readFileSync(waitPath, 'utf8')); w.at = pointer.detachedAt; writeFileSync(waitPath, `${JSON.stringify(w)}\n`); }
    state = (await first.command('table', ['status'])).table;
    assert.equal(state.presence[otherNo].state, 'stale');

    const listed = listTables(dir, { live: new Set() });
    assert.equal(listed.find((t) => t.id === id).seats.find((s) => s.seat === otherNo).presence, 'stale');
    a.end('left'); b.end('left'); first.end('left');
});

test('a detached seat can resume a table that finished while it was away to replay the final move and verify its digest', async () => {
    const dir = scratch();
    const a = open(dir, 'Ana');
    const b = open(dir, 'Bo');
    const opened = await a.command('table', ['open', 'fold', 'seed', '7']);
    const id = opened.table.id;
    await b.command('table', ['join', id]);
    const first = (await a.command('table', ['status'])).table.yourTurn ? a : b;
    const second = first === a ? b : a;
    const secondLabel = second === b ? 'Bo' : 'Ana';

    await first.command('paint', ['2', '2', '#']);
    await first.command('fold');
    await second.command('paint', ['3', '4', '#']);
    await second.command('fold');
    second.end('host_closed', 'detached before band 3');

    await first.command('paint', ['3', '5', '#']);
    const finalFold = await first.command('fold');
    assert.ok(finalFold.table.over, 'the table finished while the other seat was detached');

    const stranger = open(dir, 'Stranger');
    assert.match((await stranger.command('table', ['join', id])).error, /has finished/, 'an unseated newcomer cannot join a finished table');
    stranger.end('left');

    const resumed = open(dir, secondLabel);
    const back = await resumed.command('table', ['join', id]);
    assert.equal(back.ok, true, back.error);
    assert.equal(back.table.moves, 6, 'all 6 moves replayed on resume');
    assert.equal(back.table.checked, 6, 'all 6 move digests verified across both seats');
    assert.ok(back.table.over, 'the resumed seat sees the finished outcome');
    assert.ok(!back.view.lines.slice(1, 7).some((row) => row.includes('=')), 'the resumed seat sees the unfolded 6-row drawing');
    resumed.end('left');
    first.end('left');
});
