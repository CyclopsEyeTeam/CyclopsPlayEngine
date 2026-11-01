// Terminal play: the text view, Bell Duel, and tables — two seats, one game, turn by turn, each seat in its
// own process with no server between them. The last test is the real thing: a person's text session and an
// agent's MCP session, two child processes, one table.
//
//   node --test lounge/tests/table.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { LoungeSession, actorFrom } from '../session.mjs';
import { viewAnsi, viewText } from '../view.mjs';
import { listTables, readTable } from '../table.mjs';
import { rulesOf } from '../creations/kit.mjs';
import { firstSeat, flight, groundFor, windFor } from '../creations/bell-duel.mjs';
import { describe } from '../cyclops-play-lounge.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ENTRY = join(HERE, '..', 'cyclops-play-lounge.mjs');
const ENGINE = join(HERE, '..', '..', 'cyclops-engine');
const scratch = () => mkdtempSync(join(process.env.CYCLOPS_LOUNGE_TEST_TMP ?? tmpdir(), 'table-test-'));
const open = (dir, label) => new LoungeSession({ dir, engineRoot: ENGINE, actor: actorFrom({ label }), heartbeat: false });
const { checkKit, makeRng } = await import(pathToFileURL(join(ENGINE, 'src/content/playKit.js')).href);
const SEAT = { 1: { bell: 'bell-1', other: 'bell-2', dir: 1 }, 2: { bell: 'bell-2', other: 'bell-1', dir: -1 } };

// The test knows the rules, so it can find shots by searching them: one that rings the other bell, one that lands well clear of both.
function shotFor(seed, n, bells, seat, want) {
    const ground = groundFor(seed, makeRng);
    const wind = windFor(seed, n, makeRng);
    const me = bells.find((b) => b.id === SEAT[seat].bell);
    const from = { x: me.x + SEAT[seat].dir * 14, y: me.y - 14 };
    for (let angle = 25; angle <= 65; angle++) {
        for (let power = 1; power <= 100; power++) {
            const arc = flight(ground, bells, { from, dir: SEAT[seat].dir, angle, power, wind });
            if (want === 'ring' && arc.kind === 'bell' && arc.bell === SEAT[seat].other) return [String(angle), String(power)];
            if (want === 'miss' && arc.kind === 'ground' && bells.every((b) => Math.abs(b.x - arc.at.x) > 120)) return [String(angle), String(power)];
        }
    }
    return null;
}
const bellsIn = (session) => ['bell-1', 'bell-2'].map((id) => { const e = session.play.world.getEntity(id); return { id, x: e.position.x, y: e.position.y }; });
const shot = (session, seat, want) => shotFor(session.loaded.seed.value, session.loaded.shots.length + 1, bellsIn(session), seat, want);

test('kit glyphs: checked, one terminal cell wide, and no part of a board\'s rules', () => {
    const kinds = { a: { glyph: 'Ω' }, b: { glyph: { UP: 'T', '*': '_' } } };
    const ok = checkKit({ kinds, verbs: [] }, { verbsRequired: false });
    assert.deepEqual(ok.issues, []);
    assert.deepEqual([ok.kit.kinds.a.glyph, ok.kit.kinds.b.glyph], ['Ω', { UP: 'T', '*': '_' }]);
    for (const bad of ['ab', ' ', '😀', '́', { up: 'x' }, { UP: 'xy' }, 7]) assert.match(checkKit({ kinds: { a: { glyph: bad } }, verbs: [] }, { verbsRequired: false }).issues.join(), /glyph/);
    assert.match(checkKit({ kinds }).issues.join(), /at least one verb/, 'a kit still needs verbs unless its game plays by its own commands');
    const plain = checkKit({ kinds: { a: {} }, verbs: [] }, { verbsRequired: false }).kit;
    assert.equal(rulesOf({ ...plain, kinds: { a: { ...plain.kinds.a, glyph: 'Ω' } } }), rulesOf(plain), 'a glyph changes how a thing looks, not the rules');
});

test('the text view: walls, every thing by its glyph in its state\'s colour, a legend; plain for an agent, colour for a terminal; a move like look', async () => {
    const s = open(scratch(), 'Viewer');
    assert.equal((await s.enter('spire-watch', { seed: 5 })).ok, true);
    const before = s.moves;
    const answer = await s.command('view');
    const view = answer.view;
    assert.equal(s.moves, before + 1, 'a view is a move, like look');
    assert.deepEqual([view.cols, view.rows, view.cellW, view.cellH], [64, 22, 12, 24]);
    assert.equal(view.lines.length, view.rows);
    assert.ok(view.lines.every((line) => line.length === view.cols));
    assert.ok(view.lines[0].startsWith('####'), 'the border walls');
    const [col, row] = [Math.floor(704 / 12), Math.floor(256 / 24)];
    assert.equal(view.lines[row][col], 'S', 'the Spire, at its World position');
    assert.equal(view.palette[parseInt(view.colours[row][col], 36)], '#fff2b0', 'in its SHINING colour');
    assert.ok(view.legend.some((l) => l.glyph === '_' && l.what === 'Tower pad' && l.states.includes('empty')));
    await s.command('do', ['pad-3']);
    assert.ok((await s.command('view')).view.legend.some((l) => l.glyph === 'T' && l.states.includes('tower')), 'a glyph per state');
    const text = viewText(view);
    assert.match(text.at(-1), /S The Spire \(shining\)/);
    assert.ok(viewAnsi(view).some((line) => line.includes('\x1b[38;2;255;242;176m')), 'the same view, in colour');
    assert.doesNotMatch(describe('view', answer), /\x1b\[/, 'an agent reads plain characters');
    assert.match(describe('view', answer, { colour: true }), /\x1b\[38;2;/);
    s.end('left');
});

test('Bell Duel practice: the seed makes the ground and the winds, shots are checked, the World rings the bell, and the run goes on the board', async () => {
    const a = groundFor(42, makeRng);
    assert.deepEqual(a, groundFor(42, makeRng), 'the same seed, the same ground');
    assert.notDeepEqual(a.heights, groundFor(43, makeRng).heights);
    const winds = Array.from({ length: 12 }, (_, i) => windFor(42, i + 1, makeRng));
    assert.ok(winds.every((w, i) => Math.abs(w) <= 5 && (i === 0 || Math.abs(w - winds[i - 1]) <= 2)), `winds drift by at most 2: ${winds}`);
    const dir = scratch();
    const s = open(dir, 'Practice');
    const entered = await s.enter('bell-duel', { seed: 42 });
    assert.equal(entered.ok, true, entered.error);
    assert.match(entered.welcome.join(' '), /Practice: ring the far bell/);
    assert.equal(s.play.world.getEntity('bell-1').position.y, a.west - 14, 'the bells hang over the seed\'s own hilltops');
    for (const bad of [['91', '50'], ['45', '0'], ['45.5', '50'], ['x', '1'], []]) assert.match((await s.command('shoot', bad)).error, /shoot <angle> <power>/);
    assert.equal(s.loaded.shots.length, 0);
    const miss = await s.command('shoot', shot(s, 1, 'miss'));
    assert.equal(miss.ok, true);
    assert.match(miss.said, /^Practice: \d+° at power \d+ \(wind[^)]*\) — (came down|struck the ridge) \d+ cells? (short of|past) the far bell\.$/);
    assert.equal(s.play.world.getEntity('stone-1').state, 'LANDED', 'the stone is the World\'s, and stays where it came down');
    assert.equal(miss.happened.length, 0, 'the shot\'s line says what happened');
    const hit = await s.command('shoot', shot(s, 1, 'ring'));
    assert.match(hit.said, /rang the far bell!/);
    assert.equal(s.play.world.getEntity('bell-2').state, 'RUNG', 'the World\'s moment rang it');
    assert.equal(s.play.world.getEntity('stone-1') ?? null, null, 'your last stone is cleared when you throw again');
    assert.deepEqual([hit.complete, hit.outcome.won, hit.outcome.score, hit.outcome.shots], [true, true, 9, 2]);
    assert.match(hit.status, /The far bell rang with 2 shots\. · board: #1 all time/);
    assert.match((await s.command('shoot', ['45', '50'])).error, /the game is over/);
    const board = await s.command('scores');
    assert.deepEqual(board.allTime.map((e) => [e.score, e.counters.shots, e.by.label]), [[9, 2, 'Practice']]);
    s.end('left');
});

test('a table: two seats, turn by turn, the same World in both; refusals say why; the end is written once', async () => {
    const dir = scratch();
    const seed = [...Array(50).keys()].find((n) => firstSeat(n, makeRng) === 2);
    const tom = open(dir, 'Tom');
    const claude = open(dir, 'Claude');
    assert.match((await tom.command('table', ['open', 'moth-lantern'])).error, /not played at a table; table games: bell-duel, tic-tac-toe, connect-four, canvas, fold, mosaic, trail/);
    const opened = await tom.command('table', ['open', 'bell-duel', 'seed', String(seed)]);
    assert.equal(opened.ok, true, opened.error);
    const id = opened.table.id;
    assert.match(id, /^t-[a-z0-9]{6}$/);
    assert.equal(opened.table.waitingFor, 'a second player');
    assert.match(opened.welcome.join(' '), /seat 2 \(whoever joins, chosen by the seed\) shoots first/);
    assert.match(describe('table', opened), new RegExp(`waiting for a second player: they type \`table join ${id}\``));
    assert.match((await tom.command('shoot', ['45', '50'])).error, /waiting for a second player/);
    assert.deepEqual(listTables(dir).map((t) => [t.id, t.state, t.seats.length]), [[id, 'open', 1]]);

    assert.match((await open(dir, 'Tom').command('table', ['join', id])).error, /held by a live session/, 'a second Tom cannot take a seat a live Tom still sits in (it is resumable only once that session ends)');
    const joined = await claude.command('table', ['join', id]);
    assert.equal(joined.ok, true, joined.error);
    assert.deepEqual([joined.table.seat, joined.table.seats, joined.table.yourTurn], [2, { 1: 'Tom', 2: 'Claude' }, true]);
    assert.equal(claude.loaded.seed.value, seed, 'the table\'s seed: the same ground and winds');
    assert.match((await open(dir, 'Third').command('table', ['join', id])).error, /is full/);
    assert.match((await tom.command('shoot', ['45', '50'])).error, /it is Claude's turn: `table wait`/);
    for (const act of [['wait', '2'], ['do', 'bell-2'], ['walk', '10', '10'], ['rest']]) assert.match((await claude.command(act[0], act.slice(1))).error, /at a table the World moves only by table moves/);

    // Tom waits; Claude's shot reaches him while he does.
    const waiting = tom.command('table', ['wait', '20']);
    const first = await claude.command('shoot', shot(claude, 2, 'miss'));
    assert.equal(first.ok, true, first.error);
    assert.match(first.said, /^Claude: .* short of|^Claude: .* past/);
    const heard = await waiting;
    assert.deepEqual(heard.news.filter((n) => n.kind === 'move').map((n) => [n.n, n.by]), [[1, 'Claude']]);
    assert.ok(heard.waitedSeconds < 20 && heard.table.yourTurn);
    assert.equal(tom.play.world.getEntity('stone-1').state, claude.play.world.getEntity('stone-1').state);

    await tom.command('shoot', shot(tom, 1, 'miss'));
    await claude.command('table', ['status']);
    const ring = await claude.command('shoot', shot(claude, 2, 'ring'));
    assert.match(ring.said, /rang Tom's bell!/);
    assert.deepEqual(ring.table.over, { winner: 2, text: 'Claude wins: Tom\'s bell rang on shot 3.' });
    const seen = await tom.command('table', ['status']);
    assert.deepEqual(seen.news.map((n) => n.kind), ['move', 'over']);
    assert.equal(tom.play.world.getEntity('bell-1').state, 'RUNG', 'Tom\'s own World rang his bell, replaying Claude\'s move');
    assert.equal(tom.tableDigest(), claude.tableDigest(), 'the two Worlds agree');
    await claude.command('table', ['status']);
    assert.deepEqual([tom.table.checked, claude.table.checked], [3, 3], 'every move\'s digests compared');
    assert.match((await tom.command('shoot', ['45', '50'])).error, /the game is over/);

    const read = readTable(dir, id);
    assert.deepEqual([read.moves.length, read.result.winner, read.result.winnerName], [3, 2, 'Claude']);
    assert.deepEqual(read.moves.map((m) => [m.seat, m.by.label, m.by.authenticated]), [[2, 'Claude', false], [1, 'Tom', false], [2, 'Claude', false]]);
    assert.deepEqual(listTables(dir).map((t) => [t.state, t.result?.text]), [['finished', 'Claude wins: Tom\'s bell rang on shot 3.']]);
    assert.match((await open(dir, 'Late').command('table', ['join', id])).error, /has finished/);
    tom.end('left');
    claude.end('left');
    assert.equal(readTable(dir, id).moves.length, 3, 'leaving a finished table forfeits nothing');
});

test('leaving a table forfeits to the other seat; a World that disagrees stops the table; a move out of turn is refused by the reader', async () => {
    const dir = scratch();
    const seed = [...Array(50).keys()].find((n) => firstSeat(n, makeRng) === 1);
    const a = open(dir, 'Ann');
    const b = open(dir, 'Bo');
    const { table } = await a.command('table', ['open', 'bell-duel', 'seed', String(seed)]);
    await b.command('table', ['join', table.id]);
    await a.command('shoot', shot(a, 1, 'miss'));
    a.end('left');
    const after = await b.command('table', ['status']);
    assert.deepEqual(after.news.map((n) => n.kind), ['move', 'left', 'over']);
    assert.deepEqual(after.table.over, { winner: 2, text: 'Bo wins: Ann left the table.' });
    assert.equal(readTable(dir, table.id).result.winner, 2);
    b.end('left');

    // A tampered digest: the other seat's World says something else after move 1.
    const c = open(dir, 'Cy');
    const d = open(dir, 'Di');
    const second = (await c.command('table', ['open', 'bell-duel', 'seed', String(seed)])).table;
    await d.command('table', ['join', second.id]);
    await c.command('shoot', shot(c, 1, 'miss'));
    writeFileSync(join(dir, 'tables', second.id, 'moves', '000001.1'), 'not-the-same\n');
    const broken = await d.command('table', ['status']);
    assert.match(broken.table.broken, /the two Worlds disagree after move 1/);
    assert.match((await d.command('shoot', ['45', '50'])).error, /this table cannot go on/);
    c.end('left');
    d.end('left');

    // A move written out of turn (by hand) is not played: the reader stops rather than going on out of step.
    const e = open(dir, 'Ed');
    const f = open(dir, 'Flo');
    const third = (await e.command('table', ['open', 'bell-duel', 'seed', String(seed)])).table;
    writeFileSync(join(dir, 'tables', third.id, 'seats', '2.json'), JSON.stringify({ seat: 2, by: { label: 'Ghost', tier: 'single', authenticated: false }, sessionId: 'none', at: new Date().toISOString() }));
    writeFileSync(join(dir, 'tables', third.id, 'moves', '000001.json'), JSON.stringify({ n: 1, seat: 2, by: { label: 'Ghost' }, command: 'shoot', args: ['45', '50'] }));
    const out = await e.command('table', ['status']);
    assert.match(out.table.broken, /move 1 cannot be played: it was not seat 2's turn/);
    assert.match((await f.command('table', ['join', third.id])).error, /is full/);
    e.end('left');
});

// ---- two processes: a person's terminal and an agent's MCP session ----------------------------------------

function textSeat(dir, label) {
    const child = spawn(process.execPath, [ENTRY, '--lounge-dir', dir, '--engine-root', ENGINE, '--actor', label], { stdio: ['pipe', 'pipe', 'ignore'] });
    let text = '';
    child.stdout.on('data', (chunk) => { text += chunk; });
    const until = (pattern, ms = 30000) => new Promise((resolve, reject) => {
        const started = Date.now();
        const tick = () => { const m = pattern.exec(text); if (m) return resolve(m); if (Date.now() - started > ms) return reject(new Error(`no ${pattern} in:\n${text.slice(-2000)}`)); setTimeout(tick, 50); };
        tick();
    });
    return { child, say: (line) => child.stdin.write(`${line}\n`), until, get text() { return text; }, close: () => new Promise((resolve) => { child.on('close', resolve); child.stdin.end(); }) };
}

function mcpSeat(dir, label) {
    const child = spawn(process.execPath, [ENTRY, '--mcp', '--lounge-dir', dir, '--engine-root', ENGINE, '--actor', label], { stdio: ['pipe', 'pipe', 'ignore'] });
    const waiting = new Map();
    let buffer = '';
    let next = 1;
    child.stdout.on('data', (chunk) => {
        buffer += chunk;
        let at;
        while ((at = buffer.indexOf('\n')) >= 0) { const line = buffer.slice(0, at); buffer = buffer.slice(at + 1); const message = JSON.parse(line); waiting.get(message.id)?.(message); waiting.delete(message.id); }
    });
    const request = (method, params) => new Promise((resolve) => { const id = next++; waiting.set(id, resolve); child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`); });
    return { child, request, call: async (name, args = {}) => (await request('tools/call', { name, arguments: args })).result, close: () => new Promise((resolve) => { child.on('close', resolve); child.stdin.end(); }) };
}

test('a person in a terminal and an agent over MCP: two processes, one table, every move heard on the other side', async () => {
    const dir = scratch();
    const seed = [...Array(50).keys()].find((n) => firstSeat(n, makeRng) === 1);
    const person = textSeat(dir, 'Tom');
    const agent = mcpSeat(dir, 'Claude');
    await agent.request('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test' } });
    const tools = (await agent.request('tools/list', {})).result.tools.map((t) => t.name);
    for (const name of ['lounge_view', 'lounge_shoot', 'lounge_tables', 'lounge_table_open', 'lounge_table_join', 'lounge_table_wait', 'lounge_table']) assert.ok(tools.includes(name), name);

    person.say(`table open bell-duel seed ${seed}`);
    const [, id] = await person.until(/table (t-[a-z0-9]{6}) · you are seat 1 \(Tom\)/);
    const listed = await agent.call('lounge_tables');
    assert.deepEqual(listed.structuredContent.tables.map((t) => [t.id, t.state]), [[id, 'open']]);
    const joined = await agent.call('lounge_table_join', { table: id });
    assert.equal(joined.isError, false, joined.content[0].text);
    assert.equal(joined.structuredContent.table.seat, 2);
    assert.match(joined.content[0].text, /Ω/, 'the agent reads the same field as text');
    await person.until(/» Claude sat down at seat 2/);

    // Tom's turn: the agent waits; the person types a shot; the agent hears it.
    const waited = agent.call('lounge_table_wait', { seconds: 30 });
    const bells = groundFor(seed, makeRng);
    const tomShot = shotFor(seed, 1, [{ id: 'bell-1', x: 108, y: bells.west - 14 }, { id: 'bell-2', x: 1428, y: bells.east - 14 }], 1, 'miss');
    person.say(`shoot ${tomShot.join(' ')}`);
    const heard = await waited;
    assert.deepEqual(heard.structuredContent.news.filter((n) => n.kind === 'move').map((n) => [n.n, n.by, n.args]), [[1, 'Tom', tomShot]]);
    assert.equal(heard.structuredContent.table.yourTurn, true);
    assert.match(heard.content[0].text, /» 1\. Tom: /);

    // The agent's turn: it shoots; the person's terminal shows it without being asked.
    const agentShot = shotFor(seed, 2, [{ id: 'bell-1', x: 108, y: bells.west - 14 }, { id: 'bell-2', x: 1428, y: bells.east - 14 }], 2, 'miss');
    const shotAnswer = await agent.call('lounge_shoot', { angle: Number(agentShot[0]), power: Number(agentShot[1]) });
    assert.equal(shotAnswer.isError, false, shotAnswer.content[0].text);
    await person.until(/» 2\. Claude: \d+° at power \d+/);
    await person.until(/your turn/);

    // The agent leaves: a forfeit, heard in the terminal.
    await agent.call('lounge_leave');
    await person.until(/» Claude left the table/);
    await person.until(/Tom wins: Claude left the table\./);
    const read = readTable(dir, id);
    assert.deepEqual([read.moves.map((m) => m.command), read.result.winner], [['shoot', 'shoot', 'forfeit'], 1]);
    for (const n of [1, 2]) assert.equal(read.digests[n][1], read.digests[n][2], `both processes' Worlds agree after move ${n}`);
    await agent.close();
    await person.close();
    const oneShot = await new Promise((resolve) => { const child = spawn(process.execPath, [ENTRY, 'tables', '--json', '--lounge-dir', dir], { stdio: ['ignore', 'pipe', 'ignore'] }); let text = ''; child.stdout.on('data', (c) => { text += c; }); child.on('close', () => resolve(JSON.parse(text))); });
    assert.deepEqual(oneShot.tables.map((t) => [t.id, t.state, t.result.winner]), [[id, 'finished', 1]]);
    assert.ok(!existsSync(join(dir, 'tables', id, 'moves', 'x')) && readdirSync(join(dir, 'tables', id, 'moves')).every((name) => !name.endsWith('.tmp')), 'no half-written files are left');
    assert.ok(readFileSync(join(dir, 'tables', id, 'table.json'), 'utf8').includes('"contract":"cyclops.lounge.table.v1"'));
});
