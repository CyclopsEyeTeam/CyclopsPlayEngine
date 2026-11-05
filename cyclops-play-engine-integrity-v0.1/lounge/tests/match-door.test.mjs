// Task 9 (G8, rulings 2 and 5): the door for 3D folder games. `base arena-3d --to` copies the
// starter and links the engine; `match start|join|look|act|leave` are one-shots over the loopback
// match host; the same as MCP tools; `enter <folder>` plays a 1-seat stepped match in-process.
// Every host a test starts is stopped in t.after.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ENTRY = join(HERE, '..', 'cyclops-play-lounge.mjs');
const ENGINE = resolve(HERE, '..', '..', 'cyclops-engine');
const BASE_HINT = '3D games open from the arena-3d base: base arena-3d --to <folder>';

function scratch(t) {
    const dir = mkdtempSync(join(tmpdir(), 'match-door-'));
    t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
    return dir;
}

/** Run the door once: { code, out, err, lines, json (the last stdout line parsed), ms }. */
function door(args, { env = {}, timeout = 60000 } = {}) {
    const started = Date.now();
    return new Promise((done) => {
        const child = spawn(process.execPath, [ENTRY, ...args], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...env } });
        let out = '', err = '';
        child.stdout.on('data', (d) => { out += d; });
        child.stderr.on('data', (d) => { err += d; });
        const timer = setTimeout(() => child.kill('SIGKILL'), timeout);
        child.on('close', (code) => {
            clearTimeout(timer);
            const lines = out.split('\n').filter(Boolean);
            let json = null;
            try { json = JSON.parse(lines.at(-1)); } catch { /* not JSON */ }
            done({ code, out, err, lines, json, ms: Date.now() - started });
        });
    });
}

/** Stop a host the test started (by the pid the start line reports) and wait until it is gone. */
async function stopHost(pid) {
    if (!pid) return;
    try { process.kill(pid, 'SIGKILL'); } catch { return; }
    for (let i = 0; i < 100; i++) {
        try { process.kill(pid, 0); } catch { return; }
        await new Promise((r) => setTimeout(r, 30));
    }
}

async function arenaFolder(t) {
    const folder = join(scratch(t), 'my-game');
    const made = await door(['base', 'arena-3d', '--to', folder, '--json']);
    assert.equal(made.code, 0, made.out + made.err);
    return folder;
}

async function startMatch(t, folder, extra = []) {
    const started = await door(['match', 'start', folder, ...extra]);
    if (started.json?.pid) t.after(() => stopHost(started.json.pid));
    return started;
}

async function deadAddress() {
    const server = createServer();
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const { port } = server.address();
    await new Promise((r) => server.close(r));
    return `http://127.0.0.1:${port}`;
}

test('base arena-3d --to copies the starter and links the engine', async (t) => {
    const folder = join(scratch(t), 'new', 'game');
    const made = await door(['base', 'arena-3d', '--to', folder, '--json']);
    assert.equal(made.code, 0, made.out + made.err);
    for (const f of ['README.md', 'game.json', 'hud.js', 'systems/waves-log.js', 'test/match.test.mjs', 'ENGINE-REQUESTS.md']) assert.ok(existsSync(join(folder, f)), f);
    const link = join(folder, 'engine');
    assert.ok(lstatSync(link).isSymbolicLink(), 'engine is a symlink');
    assert.ok(isAbsolute(readlinkSync(link)), 'the link is absolute');
    assert.equal(realpathSync(link), realpathSync(ENGINE));
    assert.ok(existsSync(join(link, 'src', 'match', 'Match.js')));
    const { json } = made;
    assert.equal(json.ok, true);
    assert.equal(json.base, 'arena-3d');
    assert.equal(json.folder, folder);
    assert.ok(json.next.some((l) => l.includes('README.md')), 'next: read the README');
    assert.ok(json.next.some((l) => l.includes('node --test test/*.test.mjs')), 'next: run the test (a glob; Node 22 fails on a bare directory)');
    assert.ok(!json.next.some((l) => /node --test test\/(\s|$)/.test(l)));
    assert.ok(json.next.some((l) => l.includes('match start')), 'next: start a match');

    // The engine path can come from CYCLOPS_PLAY_ENGINE (the project root, or cyclops-engine itself).
    const viaEnv = join(scratch(t), 'env-game');
    const envMade = await door(['base', 'arena-3d', '--to', viaEnv, '--json'], { env: { CYCLOPS_PLAY_ENGINE: resolve(ENGINE, '..') } });
    assert.equal(envMade.code, 0, envMade.out + envMade.err);
    assert.equal(realpathSync(join(viaEnv, 'engine')), realpathSync(ENGINE));

    // Without --to it prints the base's game.json, as the other bases print their map.
    const plain = await door(['base', 'arena-3d', '--json']);
    assert.equal(plain.code, 0, plain.out + plain.err);
    assert.deepEqual(plain.json.map, JSON.parse(readFileSync(join(HERE, '..', 'bases', 'arena-3d', 'game.json'), 'utf8')));
    assert.ok(plain.json.next.some((l) => l.includes('base arena-3d --to')));
});

test('base arena-3d --to a non-empty folder refuses', async (t) => {
    const folder = scratch(t);
    writeFileSync(join(folder, 'mine.txt'), 'keep me');
    const refused = await door(['base', 'arena-3d', '--to', folder, '--json']);
    assert.equal(refused.code, 2);
    assert.equal(refused.json.ok, false);
    assert.match(refused.json.error, /not empty/);
    assert.deepEqual(readdirSync(folder), ['mine.txt'], 'nothing was copied');
    // An empty existing folder is fine.
    const empty = join(scratch(t), 'empty');
    mkdirSync(empty);
    assert.equal((await door(['base', 'arena-3d', '--to', empty, '--json'])).code, 0);
});

test('match start/join/look/act/leave through one-shots', async (t) => {
    const folder = await arenaFolder(t);
    const started = await startMatch(t, folder, ['--seats', '1', '--seed', '7']);
    assert.equal(started.code, 0, started.out + started.err);
    assert.equal(started.lines.length, 1, 'one JSON line');
    const { address, seats, watch, log, pid } = started.json;
    assert.match(address, /^http:\/\/127\.0\.0\.1:\d+$/);
    assert.equal(seats.length, 1);
    assert.match(watch, /^[0-9a-f]{16}$/);
    assert.ok(log.startsWith(join(folder, 'matches')) && log.endsWith('-7.json'));
    assert.ok(Number.isInteger(pid));
    process.kill(pid, 0); // the host outlives the one-shot that started it
    const [token] = seats;

    const joined = await door(['match', 'join', address, token, '--name', 'Tester', '--unit', 'guard']);
    assert.equal(joined.code, 0, joined.out);
    assert.equal(joined.lines.length, 1);
    assert.deepEqual([joined.json.ok, joined.json.seat, joined.json.unit.kind], [true, 1, 'guard']);

    const look = await door(['match', 'look', address, token]);
    assert.equal(look.code, 0, look.out);
    assert.equal(look.json.ok, true);
    assert.deepEqual(look.json.view, { width: 960, height: 600 });
    assert.ok(Array.isArray(look.json.units) && Array.isArray(look.json.hud));
    assert.equal(look.json.you, joined.json.unit.id);

    for (const action of [['click', '480', '300'], ['orbit', '-300', '0'], ['zoom', '1'], ['press', 'Escape'], ['wait', '200']]) {
        const acted = await door(['match', 'act', address, token, ...action]);
        assert.equal(acted.code, 0, `${action.join(' ')}: ${acted.out}`);
        assert.equal(acted.json.ok, true, action.join(' '));
    }
    const clicked = await door(['match', 'look', address, token]);
    assert.ok(clicked.json.lastClick, 'the click left a lastClick');

    const left = await door(['match', 'leave', address, token]);
    assert.equal(left.code, 0, left.out);
    assert.deepEqual([left.json.ok, left.json.ended], [true, true], 'the only seat left: the match ends');
    // The departed token is now stale.
    const stale = await door(['match', 'look', address, token]);
    assert.equal(stale.code, 2);
    assert.equal(stale.json.ok, false);
});

test('match look with a stale token and with a dead address exits 2 with one JSON line, under 5 s', async (t) => {
    const folder = await arenaFolder(t);
    const started = await startMatch(t, folder, ['--seats', '2']);
    assert.equal(started.code, 0, started.out + started.err);
    const { address, seats } = started.json;

    const cases = [
        ['a token of no seat', ['match', 'look', address, '0123456789abcdef'], /token/],
        ['the watch token', ['match', 'look', address, started.json.watch], /token/],
        ['a dead address', ['match', 'look', await deadAddress(), seats[0]], /no match host|refused/],
        ['a non-loopback address', ['match', 'look', 'http://192.0.2.1:9', seats[0]], /127\.0\.0\.1|loopback/],
        ['no token', ['match', 'look', address], /token/],
        ['an unknown action', ['match', 'act', address, seats[0], 'jump'], /click|orbit/],
        ['a click without numbers', ['match', 'act', address, seats[0], 'click', 'here', 'there'], /click/],
        ['an act before join', ['match', 'act', address, seats[0], 'wait', '100'], /join/],
        ['an unknown match command', ['match', 'dance', address, seats[0]], /start|join/],
    ];
    for (const [what, args, error] of cases) {
        const run = await door(args, { timeout: 10000 });
        assert.equal(run.code, 2, `${what}: exit ${run.code} ${run.out} ${run.err}`);
        assert.equal(run.lines.length, 1, `${what}: one line`);
        assert.equal(run.json.ok, false, what);
        assert.match(run.json.error, error, `${what}: ${run.json.error}`);
        assert.ok(run.ms < 5000, `${what}: ${run.ms} ms`);
    }

    // A game folder that cannot be played: match start says why, exit 2, and leaves no host.
    const broken = join(scratch(t), 'broken');
    mkdirSync(broken);
    writeFileSync(join(broken, 'game.json'), '{}');
    const refused = await startMatch(t, broken);
    assert.equal(refused.code, 2);
    assert.equal(refused.json.ok, false);
    assert.match(refused.json.error, /match-host: .*entities/);
});

/** An MCP stdio session: { call(method, params) -> result, close() }. */
function mcp(t) {
    const child = spawn(process.execPath, [ENTRY, '--mcp', '--lounge-dir', scratch(t), '--engine-root', ENGINE, '--actor', 'McpMatch'], { stdio: ['pipe', 'pipe', 'pipe'] });
    const closed = new Promise((r) => child.on('close', r));
    t.after(async () => { if (child.exitCode === null) child.kill('SIGKILL'); await closed; });
    let buffer = '';
    const waiting = new Map();
    child.stdout.on('data', (d) => {
        buffer += d;
        let i;
        while ((i = buffer.indexOf('\n')) >= 0) {
            const message = JSON.parse(buffer.slice(0, i));
            buffer = buffer.slice(i + 1);
            waiting.get(message.id)?.(message);
        }
    });
    let id = 0;
    return {
        call(method, params = {}) {
            const n = ++id;
            child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: n, method, params })}\n`);
            return new Promise((r) => waiting.set(n, r));
        },
        async close() { child.stdin.end(); await closed; },
    };
}

test('MCP lists lounge_match_* and they round-trip', async (t) => {
    const folder = await arenaFolder(t);
    const server = mcp(t);
    await server.call('initialize', { protocolVersion: '2025-06-18' });
    const { result: { tools } } = await server.call('tools/list');
    const names = tools.map((tool) => tool.name);
    for (const name of ['lounge_match_start', 'lounge_match_join', 'lounge_match_look', 'lounge_match_act', 'lounge_match_leave']) assert.ok(names.includes(name), name);
    const tool = (name, args) => server.call('tools/call', { name, arguments: args }).then((m) => m.result);

    const started = await tool('lounge_match_start', { folder, seats: 1, seed: 4 });
    assert.equal(started.isError, false, started.content[0].text);
    t.after(() => stopHost(started.structuredContent.pid));
    const { address, seats: [token] } = started.structuredContent;
    assert.match(address, /^http:\/\/127\.0\.0\.1:\d+$/);
    assert.deepEqual(JSON.parse(started.content[0].text).address, address, 'the text is the same JSON');

    const joined = await tool('lounge_match_join', { address, token, name: 'Mcp', unit: 'ranger' });
    assert.equal(joined.structuredContent.unit.kind, 'ranger');
    const look = await tool('lounge_match_look', { address, token });
    assert.equal(look.isError, false);
    assert.deepEqual(look.structuredContent.view, { width: 960, height: 600 });
    const acted = await tool('lounge_match_act', { address, token, do: 'click', x: 480, y: 300 });
    assert.equal(acted.isError, false, acted.content[0].text);
    const waited = await tool('lounge_match_act', { address, token, do: 'wait', ms: 300 });
    assert.equal(waited.isError, false, waited.content[0].text);
    const bad = await tool('lounge_match_act', { address, token, do: 'jump' });
    assert.equal(bad.isError, true);
    assert.equal(bad.structuredContent.ok, false);
    const left = await tool('lounge_match_leave', { address, token });
    assert.deepEqual([left.structuredContent.ok, left.structuredContent.ended], [true, true]);
    const dead = await tool('lounge_match_look', { address: await deadAddress(), token });
    assert.equal(dead.isError, true);
    await server.close();
});

test('match stop <address> <watch token> writes the log and ends the host; a seat token cannot', async (t) => {
    const folder = await arenaFolder(t);
    const started = await startMatch(t, folder, ['--seats', '1', '--seed', '6']);
    assert.equal(started.code, 0, started.out + started.err);
    const { address, seats: [seat], watch, log, pid } = started.json;
    const refused = await door(['match', 'stop', address, seat]);
    assert.equal(refused.code, 2);
    assert.equal(refused.json.ok, false);
    assert.match(refused.json.error, /watch token/);
    process.kill(pid, 0); // still running
    const stopped = await door(['match', 'stop', address, watch]);
    assert.equal(stopped.code, 0, stopped.out + stopped.err);
    assert.equal(stopped.json.ok, true);
    assert.equal(stopped.json.log, log);
    assert.ok(existsSync(log), 'the log was written');
    for (let i = 0; i < 100; i++) { try { process.kill(pid, 0); } catch { break; } await new Promise((r) => setTimeout(r, 30)); }
    assert.throws(() => process.kill(pid, 0), 'the host has exited');
    const again = await door(['match', 'stop', address, watch]);
    assert.equal(again.code, 2);
    assert.match(again.json.error, /no match host/);
});

test('enter <folder> plays a 1-seat stepped match in-process', async (t) => {
    const folder = await arenaFolder(t);
    const { LoungeSession, actorFrom } = await import('../session.mjs');
    const session = new LoungeSession({ dir: scratch(t), engineRoot: ENGINE, actor: actorFrom({ label: 'Folder' }), heartbeat: false });
    const entered = await session.enter(folder, { seed: 3 });
    assert.equal(entered.ok, true, entered.error);
    assert.equal(entered.match.view.width, 960);
    assert.equal(entered.creation.title, 'my-game');
    const look = await session.command('look');
    assert.equal(look.ok, true);
    assert.deepEqual(look.match.view, { width: 960, height: 600 });
    assert.ok(look.match.units.some((u) => u.name === look.match.you || u.selected));
    const clicked = await session.command('do', ['480', '300']);
    assert.equal(clicked.ok, true, clicked.error);
    assert.ok(clicked.lastClick);
    const clicked2 = await session.command('click', ['480', '300']);
    assert.equal(clicked2.ok, true, clicked2.error);
    const waited = await session.command('wait', ['500']);
    assert.equal(waited.ok, true, waited.error);
    assert.ok((await session.command('look')).match.hud.length > 0);
    const wrong = await session.command('do', ['beacon']);
    assert.equal(wrong.ok, false);
    assert.match(wrong.error, /x y|screen/);
    const left = await session.command('leave');
    assert.equal(left.ok, true);
    // A path that is not a folder game is still an unknown creation.
    const other = new LoungeSession({ dir: scratch(t), engineRoot: ENGINE, actor: actorFrom({ label: 'Other' }), heartbeat: false });
    assert.equal((await other.enter(join(folder, 'nowhere'))).ok, false);
});

test('a non-base 3D map is still refused with the base hint', async (t) => {
    const { validateMapFor } = await import('../saved.mjs');
    const room = JSON.parse(readFileSync(join(ENGINE, 'src/content/seed/proof-room-3d.map.json'), 'utf8'));
    for (const base of ['place', 'kit', 'goblin-bell-slingshot']) {
        const issues = await validateMapFor(ENGINE, room, base);
        assert.ok(issues.includes(BASE_HINT), `${base}: ${JSON.stringify(issues)}`);
    }
    // Saving one, or saving under the folder base, is refused with the same hint and writes nothing.
    const store = scratch(t);
    const mapFile = join(store, 'room.json');
    writeFileSync(mapFile, JSON.stringify(room));
    const env = { CYCLOPS_PLAY_SAVED_DIR: join(store, 'saved') };
    for (const base of ['place', 'arena-3d']) {
        const saved = await door(['save', 'my-room', mapFile, '--base', base, '--title', 'Room', '--summary', 'A room', '--json', '--engine-root', ENGINE], { env });
        assert.equal(saved.code, 2, saved.out);
        assert.ok(JSON.stringify(saved.json).includes(BASE_HINT), `${base}: ${saved.out}`);
    }
    assert.ok(!existsSync(join(store, 'saved', 'my-room')));
});

test('item 7: a match one-shot with a bad option prints one JSON line {ok:false, error} and exits 2', async () => {
    const cases = [
        [['match', 'look', 'http://127.0.0.1:9', '0123456789abcdef', '--bogus'], /unknown option --bogus/],
        [['match', 'join', 'http://127.0.0.1:9', '0123456789abcdef', '--name'], /--name needs a value/],
        [['--json', 'match', 'start', 'somewhere', '--seats'], /--seats needs a value/],
        [['match', 'start', 'somewhere', '--tier', 'nope'], /--tier is single or individual/],
    ];
    for (const [args, error] of cases) {
        const run = await door(args, { timeout: 10000 });
        assert.equal(run.code, 2, `${args.join(' ')}: exit ${run.code} ${run.out} ${run.err}`);
        assert.equal(run.lines.length, 1, `${args.join(' ')}: one line: ${run.out}`);
        assert.equal(run.json?.ok, false);
        assert.match(run.json.error, error);
        assert.equal(run.err, '', 'nothing on stderr');
    }
    // Other one-shots keep their old behaviour (stderr line, exit 2).
    const other = await door(['games', '--bogus'], { timeout: 10000 });
    assert.equal(other.code, 2);
    assert.match(other.err, /unknown option --bogus/);
});
