// Task 12 (T12a): the arena-3d starter's play/seat-loop.mjs drives one seat through the door's
// look/act one-shots to the end of a real 1-seat stepped match. The host it starts is stopped in t.after.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const DOOR = join(HERE, '..', 'cyclops-play-lounge.mjs');

test('seat-loop.mjs plays a 1-seat stepped match to its end', { timeout: 280000 }, async (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'seat-loop-'));
    t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
    const folder = join(dir, 'game');
    const made = spawnSync(process.execPath, [DOOR, 'base', 'arena-3d', '--to', folder, '--json'], { encoding: 'utf8' });
    assert.equal(made.status, 0, made.stdout + made.stderr);
    const started = spawnSync(process.execPath, [DOOR, 'match', 'start', folder, '--seats', '1', '--seed', '3'], { encoding: 'utf8' });
    const start = JSON.parse(started.stdout.trim().split('\n').pop());
    assert.equal(start.ok, true, started.stdout + started.stderr);
    t.after(() => { try { process.kill(start.pid, 'SIGKILL'); } catch { /* already gone */ } });

    const loop = spawn(process.execPath, [join(folder, 'play', 'seat-loop.mjs'), start.address, start.seats[0], '--unit', 'guard'], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    loop.stdout.on('data', (d) => { out += d; });
    loop.stderr.on('data', (d) => { err += d; });
    const code = await new Promise((resolve) => loop.on('close', resolve));
    assert.equal(code, 0, err);
    const done = JSON.parse(out.trim().split('\n').pop());
    assert.equal(done.ok, true);
    assert.ok(done.acts > 20, `it acted (${done.acts} actions)`);
    assert.ok(done.result && (typeof done.result.won === 'boolean' || done.result.out), `it ended with a result: ${JSON.stringify(done.result)}`);
});
