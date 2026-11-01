// The door — the engine as a program connects to it. Every check here goes
// through the real entry as a child process (door.mjs), never by importing
// the engine: discovery, hello, ordered answers, invalid actions, session
// isolation, timing, restart, and two different worlds through one client.
//
//   node --test lounge/tests/door.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOOR_CONTRACT, discoverEngine, openDoor, quoteArg } from '../door.mjs';
import { readLedger, readSessions } from '../records.mjs';
import { readReturn } from '../commons.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const ENTRY = join(ROOT, 'lounge', 'cyclops-play-lounge.mjs');
const scratch = () => mkdtempSync(join(process.env.CYCLOPS_LOUNGE_TEST_TMP ?? tmpdir(), 'door-test-'));
const open = (dir, label, extra = {}) => openDoor({ root: ROOT, actor: { label, host: 'node-test', ...extra }, loungeDir: dir });

test('discovery: an explicit root, CYCLOPS_PLAY_ENGINE, or the project beside door.mjs; anything else is refused with a reason', () => {
    const own = discoverEngine({ env: {} });
    assert.equal(own.ok, true, own.error);
    assert.equal(own.source, 'beside door.mjs');
    assert.equal(own.manifest.contract, DOOR_CONTRACT);
    assert.equal(own.manifest.requires.residentService, false);
    assert.deepEqual(own.manifest.entry.command, ['node', 'lounge/cyclops-play-lounge.mjs']);
    assert.equal(discoverEngine({ env: { CYCLOPS_PLAY_ENGINE: ROOT } }).source, 'CYCLOPS_PLAY_ENGINE');
    assert.equal(discoverEngine({ root: ROOT, env: { CYCLOPS_PLAY_ENGINE: '/nowhere' } }).source, 'argument', 'an explicit root wins');
    const missing = discoverEngine({ root: scratch(), env: {} });
    assert.equal(missing.ok, false);
    assert.match(missing.error, /has no lounge\/door\.json/);
    const bad = scratch();
    mkdirSync(join(bad, 'lounge'));
    writeFileSync(join(bad, 'lounge', 'door.json'), JSON.stringify({ contract: 'other', schemaVersion: 9 }));
    assert.match(discoverEngine({ root: bad, env: {} }).error, /not a door manifest/);
    assert.equal(quoteArg('plain-word'), 'plain-word');
    assert.equal(quoteArg('two words "quoted" back\\slash'), '"two words \\"quoted\\" back\\\\slash"');
});

test('the door one-shot describes the engine as JSON: contract, resolved entry, records, participants as claims, creations', async () => {
    const dir = scratch();
    const out = await new Promise((resolve) => { const child = spawn(process.execPath, [ENTRY, 'door', '--json', '--lounge-dir', dir], { stdio: ['ignore', 'pipe', 'ignore'] }); let text = ''; child.stdout.on('data', (c) => { text += c; }); child.on('close', () => resolve(JSON.parse(text))); });
    assert.equal(out.ok, true);
    assert.equal(out.contract, DOOR_CONTRACT);
    assert.equal(out.resolved.entry, ENTRY);
    assert.equal(out.resolved.loungeDir, dir);
    assert.equal(out.participant.authenticated, false);
    assert.deepEqual(out.creations.map((c) => [c.id, c.headless, c.loungeOnly]), [['goblin-bell-slingshot', true, false], ['the-broken-crossing', true, false], ['chime-meadow', true, false], ['the-commons', true, true], ['the-quiet-garden', true, true], ['moth-lantern', true, true], ['spire-watch', true, true], ['bell-duel', true, true], ['tic-tac-toe', true, true], ['connect-four', true, true], ['canvas', true, true], ['fold', true, true], ['mosaic', true, true], ['trail', true, true]]);
    assert.equal(out.limits.sessionSeconds.source, 'default');
});

test('CLI → engine → inspection → action → resolution → feedback, in order, through one child process; invalid actions are answered, never faked', async () => {
    const dir = scratch();
    const door = await open(dir, 'Fluffy');
    assert.equal(door.hello.contract, DOOR_CONTRACT);
    assert.equal(door.hello.actor.label, 'Fluffy');
    assert.equal(door.hello.actor.authenticated, false);
    assert.equal(door.hello.loungeDir, dir);
    const early = await door.send('look');
    assert.equal(early.ok, false, 'nothing to look at before entering');
    assert.match(early.error, /enter a creation first/);
    const nope = await door.send('enter', ['no-such-world']);
    assert.equal(nope.ok, false);
    const entered = await door.send('enter', ['the-broken-crossing']);
    assert.equal(entered.ok, true);
    assert.match(entered.sessionId, /^lounge-\d{14}-[0-9a-f]{8}$/);
    const help = await door.send('help');
    assert.deepEqual(help.creationCommands, [], 'the crossing adds no commands of its own');
    // Several commands in flight at once come back in order.
    const [unknown, badEntity, look] = await Promise.all([door.send('frobnicate'), door.send('do', ['no-such-part']), door.send('look')]);
    assert.equal(unknown.ok, false); assert.match(unknown.error, /unknown command/);
    assert.equal(badEntity.ok, false); assert.match(badEntity.error, /no entity/);
    assert.equal(look.ok, true);
    assert.equal(look.command, 'look');
    const beam = look.look.entities.find((e) => e.id === 'repair-timber-1');
    assert.ok(beam.actions.some((a) => a.id === 'move-control:workshop-beam'));
    // An action the World refuses right now is requested and answered by the World, not by the door.
    const latchEarly = await door.send('do', ['repair-near-pier-1', 'move-control:workshop-latch']);
    assert.equal(latchEarly.ok, true, 'the request is made');
    assert.ok(latchEarly.happened.some((h) => h.event === 'action:failed' || h.event === 'move-control:rejected'), JSON.stringify(latchEarly.happened));
    await door.send('wait', ['0.5']);
    const place = await door.send('do', ['repair-timber-1']);
    assert.equal(place.requested.interaction, 'move-control:workshop-beam');
    const settled = await door.send('wait', ['1.2']);
    assert.ok([...place.happened, ...settled.happened].some((h) => h.event === 'move-control:accepted' && h.moveId === 'workshop-place-beam'), 'the engine resolved the move');
    assert.equal(typeof settled.outcome.movesAccepted, 'number', 'every acting answer carries the world\'s outcome');
    assert.match(settled.status, /Place repair beam|Seat beam/);
    const status = await door.send('status');
    assert.equal(status.timeUsed.measured, 'exact');
    assert.equal(status.meter.tokens, 'not measured');
    const left = await door.send('leave');
    assert.equal(left.stop.reason, 'left');
    const after = await door.send('look');
    assert.equal(after.refused, 'left', 'a stopped session plays nothing more');
    const exit = await door.close();
    assert.equal(exit.code, 0);
    const { records } = readSessions(dir);
    assert.equal(records.length, 1);
    assert.equal(records[0].actor.host, 'node-test');
    assert.equal(records[0].stop.reason, 'left');
});

test('session isolation: two participants are two processes, two Worlds and two records; the Owner\'s concurrency limit refuses a third with a typed reason', async () => {
    const dir = scratch();
    writeFileSync(join(dir, 'limits.json'), JSON.stringify({ concurrency: 2 }));
    const [a, b] = await Promise.all([open(dir, 'Fable', { participantId: 'prt_fable' }), open(dir, 'Brother')]);
    assert.notEqual(a.pid, b.pid);
    const [ea, eb] = await Promise.all([a.send('enter', ['the-commons']), b.send('enter', ['the-commons'])]);
    assert.ok(ea.ok && eb.ok);
    assert.notEqual(ea.sessionId, eb.sessionId);
    await a.send('do', ['bench-1']);
    await a.send('wait', ['3']);
    const lookB = await b.send('look');
    assert.equal(lookB.look.entities.find((e) => e.id === 'bench-1').state, 'FREE', 'Fable sitting in one World changes nothing in Brother\'s');
    const whoB = await b.send('who');
    assert.deepEqual(whoB.live.map((l) => [l.who, l.you]).sort(), [['Brother', true], ['Fable', false]], 'records say who is in the lounge; Worlds stay apart');
    const c = await open(dir, 'Moss');
    const refused = await c.send('enter', ['the-commons']);
    assert.equal(refused.refused, 'concurrency');
    assert.match(refused.error, /current Owner setting/);
    const sa = await a.send('status');
    assert.equal(sa.actor.participantId, 'prt_fable');
    assert.equal(sa.actor.authenticated, false);
    await Promise.all([a.close(), b.close(), c.close()]);
    const stopped = readLedger(dir).entries.filter((e) => e.kind === 'stopped');
    assert.deepEqual(stopped.map((e) => e.reason), ['host_closed', 'host_closed'], 'closing the door without leave is a typed host_closed stop');
});

test('timing: World time moves only when asked, in exact 1/60 s steps, and wait is capped', async () => {
    const dir = scratch();
    const door = await open(dir, 'Clock');
    const entered = await door.send('enter', ['chime-meadow']);
    assert.equal(entered.look.simSeconds, 0.017, 'one step on enter');
    const look = await door.send('look');
    assert.equal(look.look.simSeconds, 0.017, 'looking costs no World time');
    const waited = await door.send('wait', ['2']);
    assert.deepEqual(waited.waited, { seconds: 2, capped: false });
    assert.equal((await door.send('status')).timeUsed.simSeconds, 2.017);
    const capped = await door.send('wait', ['45']);
    assert.deepEqual(capped.waited, { seconds: 30, capped: true });
    const bad = await door.send('wait', ['-1']);
    assert.equal(bad.ok, false);
    await door.close();
});

test('restart: a closed door ends its process; a new door is a new session; the only resume the engine supports is The Commons\' return point, for an Individual', async () => {
    const dir = scratch();
    const first = await open(dir, 'Ada', { tier: 'individual' });
    const e1 = await first.send('enter', ['the-commons']);
    await first.send('walk', ['384', '400']);
    await first.send('wait', ['4']);
    const marked = await first.send('mark', ['left before the restart']);
    assert.equal(marked.ok, true, JSON.stringify(marked));
    const exit = await first.close();
    assert.equal(exit.code, 0);
    assert.equal(exit.last.command, 'leave');
    assert.equal(exit.last.stop.reason, 'host_closed');
    assert.ok(readReturn(dir, 'ada'), 'the return point was written on host_closed');
    const second = await open(dir, 'Ada', { tier: 'individual' });
    const e2 = await second.send('enter', ['the-commons']);
    assert.notEqual(e2.sessionId, e1.sessionId, 'a new process is a new session');
    assert.match(e2.welcome.join('\n'), /back where you left/);
    assert.equal(e2.look.entities.filter((e) => e.type === 'commons-mark').length, 1, 'the trace is there; the live World was not');
    const crossing = await open(dir, 'Ada', { tier: 'individual' });
    const e3 = await crossing.send('enter', ['the-broken-crossing']);
    assert.match(e3.status, /Survey damaged crossing/, 'a world without its own record starts from its authored map every time');
    await Promise.all([second.close(), crossing.close()]);
});

test('another world through the same client: Chime Meadow\'s own commands are discovered from help, not known by the door', async () => {
    const dir = scratch();
    const door = await open(dir, 'Moss');
    const entered = await door.send('enter', ['chime-meadow']);
    assert.equal(entered.ok, true);
    const help = await door.send('help');
    assert.deepEqual(help.creationCommands.map((c) => c.name), ['aim', 'release']);
    assert.match(help.creationCommands[0].usage, /^aim <bearing> <pull>/);
    const aimed = await door.send('aim', ['40', '30']);
    assert.equal(aimed.ok, true, JSON.stringify(aimed));
    assert.ok(aimed.think.strainPercent > 0);
    const released = await door.send('release');
    assert.equal(released.ok, true);
    assert.ok(released.happened.some((h) => h.event === 'entity:spawned'), 'the World flew a stone');
    assert.ok(released.happened.some((h) => h.event === 'world.moment.resolved'), 'the Map\'s moments decided');
    assert.equal(released.outcome.stonesUsed, 1);
    const commons = await open(dir, 'Moss');
    await commons.send('enter', ['the-commons']);
    assert.deepEqual((await commons.send('help')).creationCommands.map((c) => c.name), ['mark']);
    const noAim = await commons.send('aim', ['0', '10']);
    assert.equal(noAim.ok, false, 'a command another world owns is refused here, by the engine');
    await Promise.all([door.close(), commons.close()]);
});
