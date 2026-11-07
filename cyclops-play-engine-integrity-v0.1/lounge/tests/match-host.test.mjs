// Task 8: the loopback match host (G7). Spawned on port 0 against a copy of the
// arena-mini fixture; every spawned host is killed in t.after.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { request } from 'node:http';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const HOST = join(HERE, '..', 'match-host.mjs');
const FIXTURE = join(HERE, '..', '..', 'cyclops-engine', 'validation', 'toolkit', 'fixtures', 'arena-mini');

function gameCopy(t) {
    const dir = mkdtempSync(join(tmpdir(), 'match-host-'));
    cpSync(FIXTURE, dir, { recursive: true });
    t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
    return dir;
}

/** Spawn the host; resolves { child, start, exited, stderr } once its start line (or its exit) arrives. */
function spawnHost(t, args) {
    const child = spawn(process.execPath, [HOST, ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    const kill = child.kill.bind(child);
    child.kill = (signal = 'SIGKILL') => kill(signal); // tests stop hosts hard, so no log is written after the temp folder goes
    let out = '', err = '';
    const exited = new Promise((resolve) => child.on('close', (code) => resolve(code)));
    t.after(async () => { if (child.exitCode === null) child.kill('SIGKILL'); await exited; });
    child.stderr.on('data', (d) => { err += d; });
    return new Promise((resolve) => {
        const finish = (start) => resolve({ child, start, exited, stderr: () => err });
        child.stdout.on('data', (d) => { out += d; const i = out.indexOf('\n'); if (i >= 0) finish(JSON.parse(out.slice(0, i))); });
        exited.then(() => finish(null));
    });
}

const post = async (host, path, body) => {
    const res = await fetch(host.start.address + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return { status: res.status, body: await res.json() };
};
const get = async (host, path, headers = {}) => {
    const res = await fetch(host.start.address + path, { headers });
    return { status: res.status, body: await res.json() };
};

test('host prints address and tokens, binds 127.0.0.1', async (t) => {
    const host = await spawnHost(t, ['--game', gameCopy(t), '--seats', '3', '--port', '0']);
    assert.ok(host.start, host.stderr());
    const { address, seats, watch, log } = host.start;
    assert.match(address, /^http:\/\/127\.0\.0\.1:\d+$/);
    assert.equal(seats.length, 3);
    assert.equal(new Set([...seats, watch]).size, 4, 'seat tokens and the watch token are all distinct');
    assert.ok(seats.every((s) => /^[0-9a-f]{16}$/.test(s)) && /^[0-9a-f]{16}$/.test(watch));
    assert.ok(log.endsWith('.json') && log.includes('matches'));
    host.child.kill();
});

test('join/look/act/leave round trip', async (t) => {
    const host = await spawnHost(t, ['--game', gameCopy(t), '--seats', '2', '--seed', '5']);
    const [a, b] = host.start.seats;
    const joined = await post(host, '/join', { token: a, name: 'Ada', unit: 'runner' });
    assert.equal(joined.status, 200, JSON.stringify(joined.body));
    assert.equal(joined.body.ok, true);
    assert.equal(joined.body.seat, 1);
    assert.equal(joined.body.unit.kind, 'runner');
    assert.equal((await post(host, '/join', { token: a, name: 'Ada' })).status, 409, 'a token joins once');

    const look = await post(host, '/look', { token: a });
    assert.equal(look.status, 200);
    assert.equal(look.body.ok, true);
    assert.deepEqual(look.body.view, { width: 960, height: 600 });
    assert.ok(look.body.you && Array.isArray(look.body.units));
    assert.ok(!/"z"|"position"/.test(JSON.stringify(look.body)), 'a seat never sees world coordinates');

    // a pre-created token that never joined cannot look
    const early = await post(host, '/look', { token: b });
    assert.equal(early.status, 409);
    assert.equal(early.body.ok, false);
    assert.equal((await post(host, '/join', { token: b, name: 'Bo', unit: 'guard' })).body.seat, 2);

    const act = await post(host, '/act', { token: a, action: { do: 'wait', ms: 500 } });
    assert.equal(act.status, 200, JSON.stringify(act.body));
    assert.equal(act.body.ok, true);
    assert.equal(act.body.duration, 500);
    const busy = await post(host, '/act', { token: a, action: { do: 'wait', ms: 500 } });
    assert.equal(busy.status, 409, 'stepped pacing: the second act of a busy seat is refused');
    assert.equal(busy.body.ok, false);
    assert.match(busy.body.error, /still busy/);

    const watch = await get(host, `/watch?token=${host.start.watch}`);
    assert.equal(watch.status, 200);
    assert.ok(watch.body.map?.kit && Array.isArray(watch.body.bodies) && Array.isArray(watch.body.hud));
    assert.equal(watch.body.ended, false);
    const me = watch.body.bodies.find((x) => x.seat === 1);
    assert.ok(me && me.kind === 'runner' && me.health === 1 && me.size3d && me.position && typeof me.position.x === 'number');
    assert.ok(Math.abs(me.position.x - 4) < 1 && Math.abs(me.position.y - 4) < 1, 'seat 1 starts at the pad (4 m, 4 m)');
    const beacon = watch.body.bodies.find((x) => x.id === 'beacon');
    assert.equal(beacon.kind, 'beacon');
    const bearer = await get(host, '/watch', { authorization: `Bearer ${host.start.watch}` });
    assert.equal(bearer.status, 200);
    assert.equal((await get(host, '/watch')).status, 403, 'no token');
    assert.equal((await get(host, `/watch?token=${a}`)).status, 403, 'a seat token is not the watch token');
    assert.equal((await get(host, '/log')).status, 403);
    assert.equal((await get(host, `/log?token=${host.start.watch}`)).body.log.contract, 'cyclops-play.match-log');
    assert.equal((await get(host, `/log?token=${a}`)).status, 403, 'a seat token cannot read the log mid-match');

    const left = await post(host, '/leave', { token: a });
    assert.equal(left.status, 200);
    assert.equal(left.body.ok, true);
    assert.equal((await post(host, '/look', { token: a })).status, 403, 'a departed token is dead');
    assert.equal((await post(host, '/act', { token: a, action: { do: 'wait', ms: 1 } })).status, 403, 'a departed token cannot act');
    host.child.kill();
});

test('bad token gets 403 JSON error; bad requests get 4xx JSON, never a hang', async (t) => {
    const host = await spawnHost(t, ['--game', gameCopy(t)]);
    for (const path of ['/join', '/look', '/act', '/leave']) {
        const r = await post(host, path, { token: 'nope', name: 'x', action: { do: 'wait', ms: 1 } });
        assert.equal(r.status, 403, path);
        assert.equal(r.body.ok, false);
        assert.equal(typeof r.body.error, 'string');
    }
    assert.equal((await post(host, '/look', {})).status, 403, 'missing token');
    const garbage = await fetch(host.start.address + '/look', { method: 'POST', body: '{nope' });
    assert.equal(garbage.status, 400);
    assert.equal((await garbage.json()).ok, false);
    const missing = await fetch(host.start.address + '/nothing', { method: 'POST', body: '{}' });
    assert.equal(missing.status, 404);
    assert.equal((await missing.json()).ok, false);
    assert.equal((await fetch(host.start.address + '/look')).status, 405);
    const [a] = host.start.seats;
    await post(host, '/join', { token: a });
    const badAct = await post(host, '/act', { token: a, action: { do: 'dance' } });
    assert.equal(badAct.status, 409);
    assert.equal(badAct.body.ok, false);
    host.child.kill();
});

test('match end writes the log to matches/ and exits', async (t) => {
    const dir = gameCopy(t);
    const host = await spawnHost(t, ['--game', dir, '--seats', '1', '--seed', '3', '--exit-on-end']);
    const [a] = host.start.seats;
    assert.equal((await post(host, '/join', { token: a, name: 'Solo' })).status, 200);
    // one long wait after another: the sim runs only while the seat is busy, and the arena win lands at 90 s
    let last;
    for (let i = 0; i < 20 && !last?.body.ended; i++) last = await post(host, '/act', { token: a, action: { do: 'wait', ms: 10000 } });
    assert.equal(last.body.ended, true, JSON.stringify(last.body));
    assert.equal(await host.exited, 0);
    const files = readdirSync(join(dir, 'matches'));
    assert.equal(files.length, 1);
    assert.match(files[0], /-3\.json$/);
    assert.equal(join(dir, 'matches', files[0]), host.start.log);
    const log = JSON.parse(readFileSync(join(dir, 'matches', files[0]), 'utf8'));
    assert.equal(log.contract, 'cyclops-play.match-log');
    assert.equal(log.seed, 3);
    assert.equal(log.result.won, true);
    assert.match(log.filesHash, /^[0-9a-f]{64}$/);
});

test('idle host writes the log and exits', async (t) => {
    const dir = gameCopy(t);
    const host = await spawnHost(t, ['--game', dir, '--idle-ms', '300']);
    assert.equal(await host.exited, 0);
    assert.ok(existsSync(host.start.log));
});

test('a real-clock host steps on its own and refuses a too-soon second act', async (t) => {
    const host = await spawnHost(t, ['--game', gameCopy(t), '--clock', 'real', '--seats', '1']);
    const [a] = host.start.seats;
    await post(host, '/join', { token: a });
    const first = await post(host, '/act', { token: a, action: { do: 'wait', ms: 150 } });
    assert.equal(first.body.ok, true, JSON.stringify(first.body));
    const second = await post(host, '/act', { token: a, action: { do: 'wait', ms: 150 } });
    assert.equal(second.status, 409);
    assert.match(second.body.error, /too soon/);
    const before = (await get(host, `/watch?token=${host.start.watch}`)).body.now;
    await new Promise((r) => setTimeout(r, 400));
    const after = (await get(host, `/watch?token=${host.start.watch}`)).body.now;
    assert.ok(after > before + 0.2, `real clock advanced (${before} -> ${after})`);
    host.child.kill();
});

test('a folder with an invalid kit exits 2 with the reason', async (t) => {
    const dir = gameCopy(t);
    const game = JSON.parse(readFileSync(join(dir, 'game.json'), 'utf8'));
    game.kit.kinds.runner.size = { w: 99, d: 1, h: 1 };
    writeFileSync(join(dir, 'game.json'), JSON.stringify(game));
    const host = await spawnHost(t, ['--game', dir]);
    assert.equal(host.start, null);
    assert.equal(await host.exited, 2);
    assert.match(host.stderr(), /size/);

    const none = await spawnHost(t, ['--game', join(dir, 'missing')]);
    assert.equal(await none.exited, 2);
    assert.match(none.stderr(), /game\.json/);
    const noGame = await spawnHost(t, []);
    assert.equal(await noGame.exited, 2);
    assert.match(noGame.stderr(), /--game/);
    const badSeats = await spawnHost(t, ['--game', dir, '--seats', '9']);
    assert.equal(await badSeats.exited, 2);
});

test('a seat token may read /log only after the match has ended', async (t) => {
    const host = await spawnHost(t, ['--game', gameCopy(t), '--seats', '1', '--seed', '3']);
    const [a] = host.start.seats;
    await post(host, '/join', { token: a });
    assert.equal((await get(host, `/log?token=${a}`)).status, 403);
    assert.equal((await get(host, `/log?token=${host.start.watch}`)).status, 200);
    let last;
    for (let i = 0; i < 20 && !last?.body.ended; i++) last = await post(host, '/act', { token: a, action: { do: 'wait', ms: 10000 } });
    assert.equal(last.body.ended, true);
    const after = await get(host, `/log?token=${a}`);
    assert.equal(after.status, 200);
    assert.equal(after.body.log.result.won, true);
    host.child.kill();
});

test('a body over 64 KB gets 413 JSON, not a hang', async (t) => {
    const host = await spawnHost(t, ['--game', gameCopy(t)]);
    const res = await fetch(host.start.address + '/look', { method: 'POST', body: JSON.stringify({ token: host.start.seats[0], pad: 'x'.repeat(200 * 1024) }), signal: AbortSignal.timeout(5000) });
    assert.equal(res.status, 413);
    assert.equal((await res.json()).ok, false);
    assert.equal((await get(host, `/watch?token=${host.start.watch}`)).status, 200, 'the host still serves');
    host.child.kill();
});

test('--seats is 1 to 6', async (t) => {
    const dir = gameCopy(t);
    const seven = await spawnHost(t, ['--game', dir, '--seats', '7']);
    assert.equal(await seven.exited, 2);
    assert.match(seven.stderr(), /--seats/);
    const six = await spawnHost(t, ['--game', dir, '--seats', '6']);
    assert.equal(six.start.seats.length, 6);
    six.child.kill();
});

test('SIGTERM writes the log before exiting', async (t) => {
    const host = await spawnHost(t, ['--game', gameCopy(t)]);
    host.child.kill('SIGTERM');
    assert.equal(await host.exited, 0);
    assert.ok(existsSync(host.start.log));
});

test('CORS: a loopback page origin is echoed, a foreign origin gets no header; preflight for POST JSON', async (t) => {
    const host = await spawnHost(t, ['--game', gameCopy(t), '--seats', '1']);
    assert.ok(host.start, host.stderr());
    const { address, watch, seats: [seat] } = host.start;
    for (const origin of ['http://127.0.0.1:8793', 'http://localhost:8793', 'http://localhost:1']) {
        const res = await fetch(`${address}/watch?token=${watch}`, { headers: { origin } });
        assert.equal(res.status, 200);
        assert.equal(res.headers.get('access-control-allow-origin'), origin, `${origin} is echoed`);
        assert.match(res.headers.get('vary') ?? '', /origin/i);
        await res.arrayBuffer();
    }
    for (const origin of ['http://example.com', 'http://127.0.0.1.evil.test:8793', 'https://127.0.0.1:8793', 'http://10.0.0.2:8793', 'null']) {
        const res = await fetch(`${address}/watch?token=${watch}`, { headers: { origin } });
        assert.equal(res.headers.get('access-control-allow-origin'), null, `${origin} gets no CORS header`);
        await res.arrayBuffer();
    }
    // error replies carry it too, so the page can read the reason
    const bad = await fetch(`${address}/watch?token=nope`, { headers: { origin: 'http://127.0.0.1:8793' } });
    assert.equal(bad.status, 403);
    assert.equal(bad.headers.get('access-control-allow-origin'), 'http://127.0.0.1:8793');
    await bad.arrayBuffer();

    const preflight = await fetch(`${address}/act`, {
        method: 'OPTIONS',
        headers: { origin: 'http://localhost:8793', 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type, authorization' },
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('access-control-allow-origin'), 'http://localhost:8793');
    assert.match(preflight.headers.get('access-control-allow-methods') ?? '', /POST/);
    assert.match(preflight.headers.get('access-control-allow-headers') ?? '', /content-type/i);
    assert.match(preflight.headers.get('access-control-allow-headers') ?? '', /authorization/i);
    const foreign = await fetch(`${address}/act`, { method: 'OPTIONS', headers: { origin: 'http://example.com', 'access-control-request-method': 'POST' } });
    assert.equal(foreign.headers.get('access-control-allow-origin'), null);
    assert.equal(foreign.headers.get('access-control-allow-methods'), null);
    await foreign.arrayBuffer();

    // a cross-origin POST from the page works end to end
    const joined = await fetch(`${address}/join`, { method: 'POST', headers: { origin: 'http://127.0.0.1:8793', 'content-type': 'application/json' }, body: JSON.stringify({ token: seat, name: 'Page' }) });
    assert.equal(joined.status, 200);
    assert.equal(joined.headers.get('access-control-allow-origin'), 'http://127.0.0.1:8793');
    assert.equal((await joined.json()).ok, true);
    host.child.kill();
});

/** A raw request with its own Host header (fetch may not set one). */
const withHost = (host, path, hostHeader, { method = 'GET', body = null } = {}) => new Promise((resolve, reject) => {
    const url = new URL(host.start.address + path);
    const req = request({ host: '127.0.0.1', port: url.port, path, method, headers: { host: hostHeader, ...(body ? { 'content-type': 'application/json' } : {}) } }, (res) => {
        let text = '';
        res.on('data', (d) => { text += d; });
        res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(text) }));
    });
    req.on('error', reject);
    req.end(body ? JSON.stringify(body) : undefined);
});

test('item 10: a request whose Host is not 127.0.0.1:<port> or localhost:<port> gets 403 and does not keep the host alive', async (t) => {
    const host = await spawnHost(t, ['--game', gameCopy(t), '--seats', '1', '--idle-ms', '600']);
    const port = new URL(host.start.address).port;
    const [a] = host.start.seats;
    for (const name of [`127.0.0.1:${port}`, `localhost:${port}`]) {
        const ok = await withHost(host, '/join', name, { method: 'POST', body: { token: a } });
        assert.notEqual(ok.status, 403, `${name}: ${JSON.stringify(ok.body)}`);
    }
    for (const name of ['evil.test', `evil.test:${port}`, `127.0.0.1:${Number(port) + 1}`, `localhost`, `127.0.0.1.evil.test:${port}`]) {
        const no = await withHost(host, `/watch?token=${host.start.watch}`, name);
        assert.equal(no.status, 403, name);
        assert.equal(no.body.ok, false);
        assert.match(no.body.error, /host/i);
    }
    // Foreign-Host requests every 100 ms do not bump the idle timer: the host still exits on time.
    const t0 = Date.now();
    let code = null;
    host.exited.then((c) => { code = c; });
    while (code === null && Date.now() - t0 < 3000) {
        await withHost(host, `/watch?token=${host.start.watch}`, 'evil.test').catch(() => {});
        await new Promise((r) => setTimeout(r, 100));
    }
    assert.equal(await host.exited, 0, 'the idle host exited although foreign requests kept coming');
    assert.ok(Date.now() - t0 < 2500, `exited after ${Date.now() - t0} ms`);
});

test('a stepped seat that falls silent while it owes its action is waited for it, so the others play on', async (t) => {
    // Crystal Lighthouse 2 (7 Nov): one player's program quit without leaving and the stepped match stood still for everyone.
    const host = await spawnHost(t, ['--game', gameCopy(t), '--seats', '2', '--seed', '5', '--seat-timeout-ms', '1500']);
    const [a, b] = host.start.seats;
    assert.equal((await post(host, '/join', { token: a, name: 'Ada' })).status, 200);
    assert.equal((await post(host, '/join', { token: b, name: 'Bo' })).status, 200);
    assert.equal((await post(host, '/act', { token: a, action: { do: 'wait', ms: 500 } })).status, 200);
    const stuck = await post(host, '/act', { token: a, action: { do: 'wait', ms: 500 } });
    assert.equal(stuck.status, 409, 'Bo has not acted, so the game has not moved');
    let moved = false;
    for (let i = 0; i < 40 && !moved; i++) {
        await new Promise((r) => setTimeout(r, 100));
        moved = (await post(host, '/act', { token: a, action: { do: 'wait', ms: 500 } })).status === 200;
    }
    assert.ok(moved, 'after Bo was silent past the timeout, Ada could act again');
    assert.equal((await post(host, '/act', { token: b, action: { do: 'wait', ms: 200 } })).status, 200, 'Bo can come back and play');
    host.child.kill();
});
