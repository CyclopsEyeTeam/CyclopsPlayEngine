// Task 10 (G10): the arena-3d starter base. A plain copy of lounge/bases/arena-3d
// plus an `engine` symlink to the Play Engine (what `base arena-3d --to` will do)
// must pass its own `node --test test/*.test.mjs`, and the host must load it as a folder game.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = join(HERE, '..', 'bases', 'arena-3d');
const ENGINE = resolve(HERE, '..', '..', 'cyclops-engine');

function baseCopy(t) {
    const dir = mkdtempSync(join(tmpdir(), 'arena-3d-'));
    cpSync(BASE, dir, { recursive: true });
    symlinkSync(ENGINE, join(dir, 'engine'), 'dir');
    t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
    return dir;
}

test('arena base has the starter files and no engine of its own', () => {
    for (const f of ['README.md', 'game.json', 'hud.js', 'systems/waves-log.js', 'test/match.test.mjs', 'play/seat-loop.mjs', 'ENGINE-REQUESTS.md']) {
        assert.ok(existsSync(join(BASE, f)), `bases/arena-3d/${f}`);
    }
    assert.ok(!existsSync(join(BASE, 'engine')), 'the base carries no engine link; the copy step makes it');
    const readme = readFileSync(join(BASE, 'README.md'), 'utf8');
    assert.ok(readme.split('\n').length <= 200, 'the README stays short');
    for (const word of ['ENGINE-REQUESTS.md', 'checkKit', 'node --test test/*.test.mjs', 'match start', 'ctx.rng', 'metres']) assert.ok(readme.includes(word), `README mentions ${word}`);
    const all = ['README.md', 'game.json', 'hud.js', 'systems/waves-log.js', 'test/match.test.mjs'].map((f) => readFileSync(join(BASE, f), 'utf8')).join('\n');
    assert.ok(!/goblin|crystal|lighthouse/i.test(all), 'the demo stays neutral');
});

test('arena base copies and its own match test passes', (t) => {
    const dir = baseCopy(t);
    // A fresh test run, not a child of this one: without NODE_TEST_CONTEXT it prints its own TAP report.
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const run = spawnSync(process.execPath, ['--test', '--test-reporter=tap', 'test/*.test.mjs'], { cwd: dir, env, encoding: 'utf8', timeout: 120000 });
    assert.equal(run.status, 0, `node --test test/*.test.mjs in the copy:\n${run.stdout}\n${run.stderr}`);
    assert.match(run.stdout, /# fail 0/);
    assert.match(run.stdout, /kit:say .*walkers/, 'the waves-log system speaks during the match');
});

test('the match host loads the copied base as a folder game', async (t) => {
    const dir = baseCopy(t);
    const { loadFolderGame } = await import(join(HERE, '..', 'match-host.mjs'));
    const game = await loadFolderGame(dir, { engineRoot: ENGINE });
    assert.equal(game.kit.roster.map((r) => r.kind).join(','), 'guard,ranger');
    assert.equal(game.systems.map((s) => s.id).join(','), 'waves-log');
    assert.equal(game.hud.length ?? game.hud.size, 1);
    assert.match(game.filesHash, /^[0-9a-f]{64}$/);
});
