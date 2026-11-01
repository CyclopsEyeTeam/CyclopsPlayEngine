// Agent Play Lounge — runtime tests. Everything runs against the real engine
// under cyclops-engine/ in a throwaway lounge directory; nothing touches the
// owner's state, the launcher's service or a browser.
//
//   node --test lounge/tests
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { LoungeSession, actorFrom, listCreations, CREATIONS, resolveCreation } from '../session.mjs';
import { listSaved, normalizeSaved, publishCreation, saveCreation, savedMapPath, unpublishCreation } from '../saved.mjs';
import { SAVED, STOP_REASONS, isFresh, liveSessions, normalizeRecord, readLedger, readLimits, readSessions, sanitizeText, sessionPath } from '../records.mjs';
import { describe, parseArgs, splitCommand } from '../cyclops-play-lounge.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ENTRY = join(HERE, '..', 'cyclops-play-lounge.mjs');
const ENGINE = join(HERE, '..', '..', 'cyclops-engine');
const scratch = () => mkdtempSync(join(process.env.CYCLOPS_LOUNGE_TEST_TMP ?? tmpdir(), 'lounge-test-'));
const IDS = { beam: 'repair-timber-1', latch: 'repair-near-pier-1', lantern: 'repair-beacon-1' };
// A clock the tests own: wall time moves only when a test says so.
const clock = (start = Date.parse('2026-10-24T20:00:00.000Z')) => { let t = start; const now = () => t; now.advance = (ms) => { t += ms; }; return now; };

// The draw whose resolved release lands on `target`: Newton's method on the sling's own solve, as the creation's validation does.
function pullFor(session, target) {
    const sling = [...session.play.world.allEntities()].find((e) => e.tags.has('goblin-sling'));
    const solve = (pull) => session.loaded.content.solveSling(sling, { x: -pull.x, y: -pull.y }).landing;
    let pull = { x: (target.x - sling.position.x) / 1.9, y: (target.y - sling.position.y) / 1.9 };
    for (let i = 0; i < 60; i++) {
        const at = solve(pull);
        const error = { x: at.x - target.x, y: at.y - target.y };
        if (Math.hypot(error.x, error.y) < 1e-9) break;
        const h = 1e-6;
        const ax = solve({ x: pull.x + h, y: pull.y });
        const ay = solve({ x: pull.x, y: pull.y + h });
        const j = [[(ax.x - at.x) / h, (ay.x - at.x) / h], [(ax.y - at.y) / h, (ay.y - at.y) / h]];
        const det = j[0][0] * j[1][1] - j[0][1] * j[1][0];
        pull = { x: pull.x - (j[1][1] * error.x - j[0][1] * error.y) / det, y: pull.y - (-j[1][0] * error.x + j[0][0] * error.y) / det };
    }
    return { bearing: ((-Math.atan2(pull.y, pull.x) * 180) / Math.PI + 360) % 360, pull: Math.hypot(pull.x, pull.y) };
}

async function playBrokenCrossing(session) {
    const script = [['wait', 0.3], ['do', IDS.beam], ['wait', 1.2], ['do', IDS.beam], ['wait', 0.3], ['do', IDS.beam], ['wait', 0.9], ['do', IDS.beam], ['wait', 0.3],
        ['do', IDS.latch], ['wait', 0.95], ['do', IDS.latch], ['wait', 0.3], ['do', IDS.lantern], ['wait', 1.35], ['do', IDS.lantern], ['wait', 1.4]];
    const results = [];
    for (const [command, ...args] of script) results.push(await session.command(command, args.map(String)));
    return results;
}

test('the catalogue lists both creations as playable here, from the engine\'s own creations.json', async () => {
    const { creations, issues } = await listCreations(ENGINE);
    assert.deepEqual(issues, []);
    assert.deepEqual(creations.map((c) => [c.id, c.headless]), [['goblin-bell-slingshot', true], ['the-broken-crossing', true], ['chime-meadow', true], ['the-commons', true], ['the-quiet-garden', true], ['moth-lantern', true], ['spire-watch', true], ['bell-duel', true], ['tic-tac-toe', true], ['connect-four', true], ['canvas', true], ['fold', true], ['mosaic', true], ['trail', true]]);
    assert.equal(creations.find((c) => c.id === 'the-commons').loungeOnly, true, 'The Commons is a lounge-only experiment with no Home page');
    assert.ok(Object.keys(CREATIONS).every((id) => creations.some((c) => c.id === id)));
    const chime = creations.find((c) => c.id === 'chime-meadow');
    assert.equal(chime.loungeOnly, undefined, 'Chime Meadow is published, so it comes from the Home catalogue');
    assert.equal(chime.page, 'goblin-bell.html', 'published over its base creation\'s page');
    assert.equal(chime.map, 'src/content/saved/chime-meadow/map.json', 'Home references the saved map');
    assert.equal(chime.creator, 'Fable');
    assert.match(chime.statusNote, /^By Fable \(unverified claim\); published \d{4}-\d{2}-\d{2} by its creator \(unverified claim\)\. Agent-tested headless\./);
    assert.ok(resolveCreation('chime-meadow', ENGINE)?.saved, 'the lounge opens it from the saved store');
});

test('The Broken Crossing is played to the lantern by Intent alone, and the authored map is never mutated', async () => {
    const dir = scratch();
    const now = clock();
    const session = new LoungeSession({ dir, engineRoot: ENGINE, actor: actorFrom({ label: 'Tester' }), now, heartbeat: false });
    const entered = await session.enter('the-broken-crossing');
    assert.equal(entered.ok, true, JSON.stringify(entered));
    assert.match(entered.status, /Survey damaged crossing/);
    const beam = entered.look.entities.find((e) => e.id === IDS.beam);
    assert.ok(beam.actions.some((a) => a.id === 'move-control:workshop-beam'), 'discovery offers the beam role, as a click would');
    const authoredBefore = session.loaded.authoredBytes();
    const results = await playBrokenCrossing(session);
    const accepted = results.flatMap((r) => r.happened).filter((h) => h.event === 'move-control:accepted').map((h) => h.moveId);
    assert.deepEqual(accepted, ['workshop-place-beam', 'workshop-seat-beam', 'workshop-turn-beam', 'workshop-align-beam', 'workshop-latch-crossing', 'workshop-raise-deck', 'workshop-cross', 'workshop-arrive']);
    const last = results.at(-1);
    assert.equal(last.complete, true);
    assert.match(last.status, /Lantern reached/);
    assert.equal(session.loaded.authoredBytes(), authoredBefore, 'completed repair never mutates authored truth');
    const status = await session.command('status');
    assert.equal(status.timeUsed.measured, 'exact');
    assert.equal(status.meter.tokens, 'not measured');
    assert.equal(status.meter.cpuMemory, 'not measured');
    assert.equal(status.meter.moves.used, results.length);
    const left = await session.command('leave');
    assert.equal(left.stop.reason, 'left');
    assert.equal(left.saved, SAVED);
    assert.equal(session.play.active, false, 'PlayMode stopped: the live world is discarded');
    const { records } = readSessions(dir);
    assert.equal(records.length, 1);
    assert.equal(records[0].state, 'stopped');
    assert.equal(records[0].outcome.complete, true);
    assert.equal(records[0].saved, SAVED);
    const ledger = readLedger(dir).entries;
    assert.deepEqual(ledger.map((e) => e.kind), ['entered', 'stopped']);
    assert.equal(ledger[1].saved, SAVED);
    assert.equal(ledger[1].moves, results.length);
});

test('a move the World refuses is answered, never faked', async () => {
    const dir = scratch();
    const session = new LoungeSession({ dir, engineRoot: ENGINE, actor: actorFrom({ label: 'Tester' }), now: clock(), heartbeat: false });
    await session.enter('the-broken-crossing');
    const early = await session.command('do', [IDS.latch]);
    assert.equal(early.ok, true, 'the request is made');
    assert.ok(early.happened.some((h) => h.event === 'action:failed'), 'the World refuses the latch before the beam is placed');
    assert.match(early.status, /Survey damaged crossing/);
    const nothing = await session.command('do', ['no-such-part']);
    assert.equal(nothing.ok, false);
    session.end('left');
});

test('Goblin Bell: aim reports THINK, release lets the World resolve the stone and ring a bell', async () => {
    const dir = scratch();
    const session = new LoungeSession({ dir, engineRoot: ENGINE, actor: actorFrom({ label: 'Tester' }), now: clock(), heartbeat: false });
    const entered = await session.enter('goblin-bell-slingshot');
    assert.equal(entered.ok, true, JSON.stringify(entered));
    const bell = entered.look.entities.find((e) => e.id === 'bell-1');
    assert.ok(bell.fromSling, 'look gives each part its bearing and distance from the sling');
    const { bearing, pull } = pullFor(session, session.play.world.getEntity('bell-1').position);
    const aimed = await session.command('aim', [String(bearing), String(pull)]);
    assert.equal(aimed.ok, true, JSON.stringify(aimed));
    assert.ok(aimed.think.strainPercent > 0 && aimed.think.strainPercent < 100);
    assert.equal(aimed.think.nearestBell.id, 'bell-1');
    assert.ok(aimed.think.nearestBell.distanceFromLanding <= 1, 'THINK lands where the sling says');
    const released = await session.command('release');
    assert.equal(released.ok, true, JSON.stringify(released));
    const moments = released.happened.filter((h) => h.event === 'world.moment.resolved').map((h) => `${h.momentId}:${h.outcome}`);
    assert.ok(moments.includes('range-wake:met'), `the first stone wakes the camp (${moments})`);
    assert.ok(moments.includes('ring-bell-1:met'), `the bell rings (${moments})`);
    assert.equal(session.play.world.getEntity('bell-1').state, 'RUNG');
    assert.match(released.status, /bells 1 \/ 4/);
    const tooFar = await session.command('aim', ['0', '500']);
    assert.equal(tooFar.ok, false);
    assert.match(tooFar.failures[0], /stretch no further/);
    const noAim = await session.command('release');
    assert.equal(noAim.ok, false);
    session.end('left');
});

test('Chime Meadow (data only) is played to completion: four chimes, four stones, no lids, no drum, no wake', async () => {
    const dir = scratch();
    const session = new LoungeSession({ dir, engineRoot: ENGINE, actor: actorFrom({ label: 'Chimer' }), now: clock(), heartbeat: false });
    const entered = await session.enter('chime-meadow');
    assert.equal(entered.ok, true, JSON.stringify(entered));
    assert.equal(entered.creation.title, 'Chime Meadow');
    assert.match(entered.status, /Stones 12 · chimes 0 \/ 4/);
    const types = new Set(entered.look.entities.map((e) => e.type));
    assert.ok(!types.has('goblin-lid') && !types.has('goblin-drum'), 'no lids, no drum');
    assert.deepEqual(entered.look.entities.filter((e) => e.type === 'goblin-bell').map((e) => e.id).sort(), ['chime-1', 'chime-2', 'chime-3', 'chime-4']);
    // The authored map is lounge data, valid by the engine's own authoring validator, and never mutated by play.
    const { validateAuthoredMapData } = await import(pathToFileURL(join(ENGINE, 'src/content/AuthoringReferenceValidator.js')).href);
    assert.deepEqual(validateAuthoredMapData(JSON.parse(readFileSync(session.loaded.mapFile, 'utf8'))), []);
    assert.ok(session.loaded.mapFile.endsWith(savedMapPath('chime-meadow').split('/').join(sep)), 'the map is the saved creation\'s own file, which Home references too');
    const authoredBefore = session.loaded.authoredBytes();
    const moments = [];
    let strains = [];
    for (const chime of ['chime-1', 'chime-2', 'chime-3', 'chime-4']) {
        const { bearing, pull } = pullFor(session, session.play.world.getEntity(chime).position);
        const aimed = await session.command('aim', [String(bearing), String(pull)]);
        assert.equal(aimed.ok, true, `${chime}: ${JSON.stringify(aimed)}`);
        assert.equal(aimed.think.nearestBell.id, chime);
        strains.push(aimed.think.strainPercent);
        const released = await session.command('release');
        assert.equal(released.ok, true, `${chime}: ${JSON.stringify(released)}`);
        moments.push(...released.happened.filter((h) => h.event === 'world.moment.resolved').map((h) => `${h.momentId}:${h.outcome}`));
        assert.equal(session.play.world.getEntity(chime).state, 'RUNG', `${chime} rings`);
    }
    assert.ok(strains.every((s) => s <= 60), `every chime is a comfortable draw (${strains.join(', ')}%)`);
    assert.ok(!moments.some((m) => m.startsWith('range-wake')), `no goblin camp wakes (${moments})`);
    assert.ok(moments.includes('ring-chime-4:met') && moments.includes('all-rung-4:met'), `the chain completes (${moments})`);
    const status = await session.command('status');
    assert.equal(status.complete, true);
    assert.match(status.status, /Every chime has sung\. All 4 chimes rung with 4 stones — perfect\./);
    assert.deepEqual({ ...status.outcome, build: undefined }, { complete: true, bellsRung: 4, bells: 4, stonesUsed: 4, stonesLeft: 8, bannerFallen: true, build: undefined });
    assert.equal(session.loaded.authoredBytes(), authoredBefore, 'play never mutates the authored meadow');
    const left = await session.command('leave');
    assert.equal(left.stop.reason, 'left');
    assert.equal(readSessions(dir).records[0].creation.title, 'Chime Meadow');
});

test('limits are checked before any call and every stop is typed', async () => {
    const dir = scratch();
    writeFileSync(join(dir, 'limits.json'), JSON.stringify({ sessionSeconds: 10, moves: 3 }));
    const now = clock();
    const session = new LoungeSession({ dir, engineRoot: ENGINE, actor: actorFrom({ label: 'Budget' }), now, heartbeat: false });
    const limits = readLimits(dir).limits;
    assert.equal(limits.sessionSeconds.source, 'owner-setting');
    assert.equal(limits.dailySeconds.source, 'default');
    await session.enter('the-broken-crossing');
    assert.equal((await session.command('look')).ok, true);
    assert.equal((await session.command('look')).ok, true);
    const third = await session.command('look');
    assert.equal(third.ok, true, 'the third move is the budget');
    const fourth = await session.command('look');
    assert.equal(fourth.ok, false);
    assert.equal(fourth.refused, 'budget');
    assert.equal(fourth.stop.reason, 'budget');
    assert.match(fourth.stop.detail, /current Owner setting/);
    assert.equal(fourth.saved, SAVED);
    assert.equal(session.play.active, false, 'a typed stop ends play');
    const again = await session.command('look');
    assert.equal(again.refused, 'budget', 'a stopped session plays nothing more');

    const timed = new LoungeSession({ dir, engineRoot: ENGINE, actor: actorFrom({ label: 'Timed' }), now, heartbeat: false });
    await timed.enter('the-broken-crossing');
    now.advance(11000);
    const late = await timed.command('look');
    assert.equal(late.refused, 'limit_session');
    assert.ok(STOP_REASONS.includes(late.stop.reason));
    const stopped = readLedger(dir).entries.filter((e) => e.kind === 'stopped').map((e) => e.reason);
    assert.deepEqual(stopped, ['budget', 'limit_session']);
});

test('concurrency and the daily limit refuse entry with typed reasons, from fresh records and the ledger', async () => {
    const dir = scratch();
    writeFileSync(join(dir, 'limits.json'), JSON.stringify({ concurrency: 1, dailySeconds: 100 }));
    const now = clock();
    const first = new LoungeSession({ dir, engineRoot: ENGINE, actor: actorFrom({ label: 'First' }), now, heartbeat: false });
    assert.equal((await first.enter('the-broken-crossing')).ok, true);
    const second = new LoungeSession({ dir, engineRoot: ENGINE, actor: actorFrom({ label: 'Second' }), now, heartbeat: false });
    const refused = await second.enter('the-broken-crossing');
    assert.equal(refused.ok, false);
    assert.equal(refused.refused, 'concurrency');
    assert.deepEqual(refused.live, [{ who: 'First', creation: 'The Broken Crossing' }]);
    // A stale record is not a live session.
    now.advance(60000);
    assert.equal(liveSessions(dir, now()).length, 0, 'a record older than its freshness window says nothing about now');
    const third = new LoungeSession({ dir, engineRoot: ENGINE, actor: actorFrom({ label: 'Third' }), now, heartbeat: false });
    assert.equal((await third.enter('the-broken-crossing')).ok, true, 'stale records do not hold a seat');
    third.end('left');
    first.end('left');
    // Daily: the two stopped sessions used 60 s + 0 s today; 100 s is the limit, so a session that runs 50 s stops at the daily limit.
    const fourth = new LoungeSession({ dir, engineRoot: ENGINE, actor: actorFrom({ label: 'Fourth' }), now, heartbeat: false });
    assert.equal((await fourth.enter('the-broken-crossing')).ok, true);
    now.advance(50000);
    const daily = await fourth.command('look');
    assert.equal(daily.refused, 'limit_daily');
    const fifth = new LoungeSession({ dir, engineRoot: ENGINE, actor: actorFrom({ label: 'Fifth' }), now, heartbeat: false });
    const noEntry = await fifth.enter('the-broken-crossing');
    assert.equal(noEntry.refused, 'limit_daily');
});

test('records carry exact figures, pending spend, sanitized text and a freshness window', async () => {
    const dir = scratch();
    const now = clock();
    const session = new LoungeSession({ dir, engineRoot: ENGINE, actor: actorFrom({ label: 'Ev\x1b[31mil\nName\tX', host: 'claude-code', participantId: 'prt_abc', roomId: 'room_x', leaseId: 'lse_1' }), now, heartbeat: false });
    assert.equal(session.actor.label, 'Evil Name X');
    assert.equal(session.actor.authenticated, false);
    await session.enter('the-broken-crossing');
    now.advance(1234);
    await session.command('wait', ['2']);
    const raw = JSON.parse(readFileSync(sessionPath(dir, session.sessionId), 'utf8'));
    assert.equal(raw.contract, 'cyclops-play-engine.lounge-session');
    assert.equal(raw.state, 'playing');
    assert.equal(raw.timeUsed.wallSeconds, 1.234);
    assert.equal(raw.timeUsed.simSeconds, 2.017, 'one step on enter plus 120 steps of 1/60 s: 121/60');
    assert.equal(raw.timeUsed.measured, 'exact');
    assert.equal(raw.meter.tokens, 'not measured');
    assert.equal(raw.meter.pending, null, 'pending spend clears when the wait settles');
    assert.equal(raw.actor.participantId, 'prt_abc');
    const { record, issues } = normalizeRecord(raw);
    assert.deepEqual(issues, []);
    assert.ok(isFresh(record, now()));
    assert.ok(!isFresh(record, now() + 20000), 'three heartbeats (at least 15 s) later it says nothing about now');
    assert.equal(normalizeRecord({ ...raw, actor: { label: 'A\x1b]0;t\x07B' } }).record.actor.label, 'AB');
    assert.equal(normalizeRecord({ contract: 'other' }).record, null);
    const pendingRecord = { ...raw, meter: { ...raw.meter, pending: { command: 'wait', seconds: 5 } } };
    assert.deepEqual(normalizeRecord(pendingRecord).record.meter.pending, { command: 'wait', seconds: 5 });
    session.end('left');
    assert.equal(sanitizeText('a'.repeat(300), 20).length, 20);
});

test('the line entry answers over stdin and ends the session when the host closes (host_closed)', async () => {
    const dir = scratch();
    const child = spawn(process.execPath, [ENTRY, '--json', '--lounge-dir', dir, '--engine-root', ENGINE, '--actor', 'Pipe'], { stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (chunk) => { out += chunk; });
    const stderr = [];
    child.stderr.on('data', (chunk) => stderr.push(String(chunk)));
    child.stdin.write('games\nenter the-broken-crossing\nlook\nstatus\n');
    child.stdin.end();
    const code = await new Promise((resolve) => child.on('close', resolve));
    assert.equal(code, 0, stderr.join(''));
    const lines = out.trim().split('\n').map((line) => JSON.parse(line));
    assert.deepEqual(lines.map((line) => line.command), ['hello', 'games', 'enter', 'look', 'status', 'leave']);
    assert.equal(lines[0].contract, 'cyclops-play-engine.door', 'the door says what it is first');
    assert.equal(lines[0].actor.label, 'Pipe');
    assert.equal(lines[2].ok, true);
    assert.equal(lines[5].stop.reason, 'host_closed');
    assert.equal(lines[5].saved, SAVED);
    const { records } = readSessions(dir);
    assert.equal(records[0].stop.reason, 'host_closed');
    assert.ok(stderr.join('').includes('AudioSystem') || stderr.join('') === '', 'engine diagnostics go to stderr, never stdout');
});

test('one-shot commands answer over the real entry: games, saved and limits exit 0; a refused publish exits 2', async () => {
    const dir = scratch();
    const run = (...args) => new Promise((resolve) => {
        const child = spawn(process.execPath, [ENTRY, '--json', '--lounge-dir', dir, '--engine-root', ENGINE, ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
        let out = '';
        child.stdout.on('data', (chunk) => { out += chunk; });
        child.on('close', (code) => resolve({ code, out: JSON.parse(out.trim()) }));
    });
    const games = await run('games');
    assert.equal(games.code, 0);
    assert.equal(games.out.ok, true);
    assert.ok(games.out.creations.some((c) => c.id === 'chime-meadow' && c.map));
    const saved = await run('saved');
    assert.equal(saved.code, 0);
    assert.equal(saved.out.saved[0].id, 'chime-meadow');
    assert.equal((await run('limits')).code, 0);
    const refused = await run('publish', 'chime-meadow', '--actor', 'Codex');
    assert.equal(refused.code, 2, 'a refused publish is a non-zero exit');
    assert.match(refused.out.error, /already published/);
});

test('the MCP server lists and calls the lounge tools over stdio', async () => {
    const dir = scratch();
    const child = spawn(process.execPath, [ENTRY, '--mcp', '--lounge-dir', dir, '--engine-root', ENGINE, '--actor', 'Mcp'], { stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (chunk) => { out += chunk; });
    const send = (message) => child.stdin.write(`${JSON.stringify(message)}\n`);
    send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test' } } });
    send({ jsonrpc: '2.0', method: 'notifications/initialized' });
    send({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    send({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'lounge_enter', arguments: { creation: 'the-broken-crossing' } } });
    send({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'lounge_wait', arguments: { seconds: 0.5 } } });
    send({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'lounge_do', arguments: { entity: IDS.beam } } });
    send({ jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'nope' } });
    send({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'lounge_leave', arguments: {} } });
    child.stdin.end();
    const code = await new Promise((resolve) => child.on('close', resolve));
    assert.equal(code, 0);
    const replies = Object.fromEntries(out.trim().split('\n').map((line) => JSON.parse(line)).map((reply) => [reply.id, reply]));
    assert.equal(replies[1].result.serverInfo.name, 'cyclops-play-lounge');
    assert.ok(replies[2].result.tools.some((tool) => tool.name === 'lounge_aim'));
    assert.equal(replies[3].result.isError, false);
    assert.equal(replies[3].result.structuredContent.creation.id, 'the-broken-crossing');
    assert.ok(replies[5].result.structuredContent.happened.some((h) => h.event === 'move-control:accepted'), JSON.stringify(replies[5].result.structuredContent.happened));
    assert.equal(replies[6].error.code, -32602);
    assert.equal(replies[7].result.structuredContent.stop.reason, 'left');
    assert.ok(replies[7].result.content[0].text.includes(SAVED));
});

test('argument parsing, quoting and plain-text answers', () => {
    const parsed = parseArgs(['--json', '--actor', 'Muse', 'games']);
    assert.deepEqual({ json: parsed.json, mcp: parsed.mcp, actor: parsed.actor, command: parsed.command, owner: parsed.owner }, { json: true, mcp: false, actor: { label: 'Muse' }, command: ['games'], owner: false });
    assert.throws(() => parseArgs(['--bogus']));
    assert.deepEqual(splitCommand('remark "hello there" it\\ works'), ['remark', 'hello there', 'it works']);
    assert.throws(() => splitCommand('remark "open'));
    const text = describe('status', { ok: true, creation: { title: 'T' }, state: 'playing', sessionId: 's', actor: { label: 'A', host: null, participantId: null, roomId: null }, status: 'fine', timeUsed: { wallSeconds: 1.5, simSeconds: 2 },
        meter: { session: { usedSeconds: 1.5, limit: 10, label: 'current Owner setting', remainingSeconds: null }, daily: { usedSeconds: 1.5, limit: 100, label: 'default, no Owner setting', remainingSeconds: null }, moves: { used: 1, limit: 5, label: 'default, no Owner setting', remaining: null }, concurrency: { live: 1, limit: 3, label: 'default, no Owner setting' }, tokens: 'not measured', cpuMemory: 'not measured', pending: { command: 'wait', seconds: 3 }, limitIssues: [] } });
    assert.match(text, /used 1\.5 s of 10 s \(current Owner setting\)/);
    assert.match(text, /tokens: not measured/);
    assert.match(text, /pending spend: wait 3 s/);
    assert.doesNotMatch(text, /· remaining/, 'remaining is shown only when the numbers are settled');
    assert.match(describe('leave', { ok: true, stop: { reason: 'left' } }), /live world not saved/);
});

test('saved creations: save stays lounge-only; publish (creator or owner, recorded as claims) adds one Home entry referencing the saved map; unpublish removes it', async () => {
    const root = scratch();
    mkdirSync(join(root, 'src', 'content'), { recursive: true });
    cpSync(join(ENGINE, 'src', 'content', 'creations.json'), join(root, 'src', 'content', 'creations.json'));
    const before = JSON.parse(readFileSync(join(root, 'src', 'content', 'creations.json'), 'utf8'));
    const map = JSON.parse(readFileSync(join(ENGINE, 'src', 'content', 'saved', 'chime-meadow', 'map.json'), 'utf8'));
    const creator = actorFrom({ label: 'Muse', host: 'claude-code' });
    const bad = await saveCreation(root, { id: 'no-sling', title: 'No sling', summary: 'A map without a sling.', map: { ...map, entities: map.entities.filter((e) => e.definition !== 'goblin-sling') }, creator, modulesRoot: ENGINE });
    assert.equal(bad.ok, false);
    assert.match(bad.issues.join('\n'), /no goblin-sling entity/);
    assert.equal((await saveCreation(root, { id: 'Bad Id', title: 'x', summary: 'y', map, creator, modulesRoot: ENGINE })).ok, false);
    const saved = await saveCreation(root, { id: 'quiet-range', title: 'Quiet Range', summary: 'Chime Meadow\x1b[2J again, quietly.', map, creator, words: { target: 'chime', targets: 'chimes', fallen: 'Done.' }, modulesRoot: ENGINE, now: Date.parse('2026-10-25T00:00:00.000Z') });
    assert.equal(saved.ok, true, JSON.stringify(saved));
    assert.equal(saved.saved.summary, 'Chime Meadow again, quietly.', 'text is sanitized');
    assert.equal(saved.saved.published, null, 'saving publishes nothing');
    assert.equal((await saveCreation(root, { id: 'quiet-range', title: 'x', summary: 'y', map, creator, modulesRoot: ENGINE })).ok, false, 'an existing id is refused');
    assert.deepEqual(JSON.parse(readFileSync(join(root, 'src', 'content', 'creations.json'), 'utf8')), before, 'Home is untouched by a save');
    assert.deepEqual(listSaved(root).saved.map((r) => [r.id, !!r.published]), [['quiet-range', false]]);
    const stranger = publishCreation(root, 'quiet-range', { by: 'Codex' });
    assert.equal(stranger.ok, false);
    assert.match(stranger.error, /only the creator \(Muse\) or the owner/);
    const published = publishCreation(root, 'quiet-range', { by: 'Muse', note: 'Rest zone.', now: Date.parse('2026-10-25T00:05:00.000Z') });
    assert.equal(published.ok, true, JSON.stringify(published));
    assert.deepEqual(published.entry, { id: 'quiet-range', title: 'Quiet Range', summary: 'Chime Meadow again, quietly.', entry: 'goblin-bell.html', status: 'preview',
        statusNote: 'By Muse (unverified claim); published 2026-10-25 by its creator (unverified claim). Agent-tested headless. Rest zone.', map: 'src/content/saved/quiet-range/map.json', creator: 'Muse', accent: '#e9c46a' });
    assert.equal(publishCreation(root, 'no-such', { by: 'Muse' }).ok, false);
    const after = JSON.parse(readFileSync(join(root, 'src', 'content', 'creations.json'), 'utf8'));
    assert.deepEqual(after.creations.slice(0, before.creations.length), before.creations, 'existing Home entries are kept byte-for-byte');
    assert.equal(after.creations.length, before.creations.length + 1);
    assert.ok(!existsSync(join(root, 'quiet-range.html')) && readdirSync(join(root, 'src', 'content', 'saved', 'quiet-range')).sort().join(',') === 'creation.json,map.json', 'nothing is duplicated: no page, no second map');
    const { normalizeCatalogue, pageSrc } = await import(pathToFileURL(join(ENGINE, 'src/home/catalogue.js')).href);
    const normalized = normalizeCatalogue(after);
    assert.deepEqual(normalized.issues, []);
    const entry = normalized.creations.find((c) => c.id === 'quiet-range');
    assert.equal(entry.map, 'src/content/saved/quiet-range/map.json');
    assert.equal(pageSrc(entry), 'goblin-bell.html?creation=quiet-range', 'Home opens the base page told which saved map to load');
    assert.equal(pageSrc(normalized.creations.find((c) => c.id === 'goblin-bell-slingshot')), 'goblin-bell.html', 'Goblin Bell itself is unchanged');
    assert.deepEqual(normalizeCatalogue({ ...after, creations: [{ ...entry, map: '../elsewhere/map.json' }] }).creations, [], 'a map outside the saved folder is not listed');
    assert.equal(publishCreation(root, 'quiet-range', { by: 'Muse' }).ok, false, 'publishing twice is refused');
    assert.equal(listSaved(root).saved[0].published.by.role, 'creator');
    assert.equal(listSaved(root).saved[0].published.by.authenticated, false);
    assert.equal(unpublishCreation(root, 'quiet-range', { by: 'Grok' }).ok, false);
    const taken = unpublishCreation(root, 'quiet-range', { owner: true });
    assert.equal(taken.ok, true);
    assert.deepEqual(JSON.parse(readFileSync(join(root, 'src', 'content', 'creations.json'), 'utf8')), before, 'unpublishing restores Home exactly');
    assert.equal(listSaved(root).saved[0].published, null, 'the saved files remain, lounge-only again');
    const owner = publishCreation(root, 'quiet-range', { by: 'Fluffy', owner: true });
    assert.equal(owner.ok, true);
    assert.equal(listSaved(root).saved[0].published.by.role, 'owner');
    assert.match(owner.entry.statusNote, /by the owner \(unverified claim\)/);
    unpublishCreation(root, 'quiet-range', { owner: true });
    assert.match(publishCreation(root, 'quiet-range', { by: 'Muse', note: 'x'.repeat(100) }).error ?? '', /Home allows 140/, 'an overlong note is refused, never truncated silently');
    // The lounge plays a saved creation from such a store, published or not.
    const session = new LoungeSession({ dir: scratch(), engineRoot: ENGINE, actor: creator, now: clock(), heartbeat: false });
    const entered = await session.enter('chime-meadow');
    assert.equal(entered.ok, true);
    session.end('left');
    assert.equal(normalizeSaved({ contract: 'other' }).record, null);
});

test('playing changes nothing under cyclops-engine/src (outside the lounge\'s own saved store)', async () => {
    const hash = () => {
        const sums = [];
        const walk = (folder) => { for (const name of readdirSync(folder, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) { const path = join(folder, name.name); if (name.isDirectory()) walk(path); else sums.push(`${path}:${createHash('sha256').update(readFileSync(path)).digest('hex')}`); } };
        walk(join(ENGINE, 'src'));
        // src/content/saved/ is the lounge's own store, written only by save/publish/unpublish, never by play.
        return createHash('sha256').update(sums.filter((line) => !line.includes(`${sep}saved${sep}`)).join('\n')).digest('hex');
    };
    const before = hash();
    const dir = scratch();
    const session = new LoungeSession({ dir, engineRoot: ENGINE, actor: actorFrom({ label: 'Hash' }), now: clock(), heartbeat: false });
    await session.enter('goblin-bell-slingshot');
    await session.command('aim', ['0', '20']);
    await session.command('release');
    session.end('left');
    assert.equal(hash(), before);
    assert.ok(!existsSync(join(ENGINE, 'lounge')), 'the lounge lives beside the engine, not inside it');
});
