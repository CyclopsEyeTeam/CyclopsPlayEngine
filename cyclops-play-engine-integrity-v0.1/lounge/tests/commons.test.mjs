// The Commons — Cyclops Social Worlds experiment 1. Two separate participant
// visits against the real engine in a throwaway lounge directory: the second
// finds what the first left, the first comes back to where they were.
//
//   node --test lounge/tests/commons.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { LoungeSession, actorFrom, listCreations } from '../session.mjs';
import { SAVED, readLedger, readSessions } from '../records.mjs';
import { normalizeTrace, participantKey, readReturn, readTraces, tracesPath } from '../commons.mjs';
import { authorVisit } from '../creations/the-commons.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ENTRY = join(HERE, '..', 'cyclops-play-lounge.mjs');
const ENGINE = join(HERE, '..', '..', 'cyclops-engine');
const scratch = () => mkdtempSync(join(process.env.CYCLOPS_LOUNGE_TEST_TMP ?? tmpdir(), 'commons-test-'));
const clock = (start = Date.parse('2026-10-25T01:00:00.000Z')) => { let t = start; const now = () => t; now.advance = (ms) => { t += ms; }; return now; };
const open = (dir, label, now, tier = 'individual') => new LoungeSession({ dir, engineRoot: ENGINE, actor: actorFrom({ label, tier }), now, heartbeat: false });
const hashSrc = () => {
    const sums = [];
    const walk = (folder) => { for (const name of readdirSync(folder, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) { const path = join(folder, name.name); if (name.isDirectory()) walk(path); else sums.push(`${path}:${createHash('sha256').update(readFileSync(path)).digest('hex')}`); } };
    walk(join(ENGINE, 'src'));
    return createHash('sha256').update(sums.filter((line) => !line.includes(`${sep}saved${sep}`)).join('\n')).digest('hex');
};

test('The Commons is listed as a lounge-only creation; its authored map is valid by the engine\'s own validator', async () => {
    const { creations, issues } = await listCreations(ENGINE);
    assert.deepEqual(issues, []);
    const commons = creations.find((c) => c.id === 'the-commons');
    assert.ok(commons?.headless && commons.loungeOnly && commons.page === null);
    const map = JSON.parse(readFileSync(join(ENGINE, 'src/content/seed/the-commons.map.json'), 'utf8'));
    await import(pathToFileURL(join(ENGINE, 'src/content/entities.js')).href);
    const { validateAuthoredMapData } = await import(pathToFileURL(join(ENGINE, 'src/content/AuthoringReferenceValidator.js')).href);
    assert.deepEqual(validateAuthoredMapData(map), []);
    assert.deepEqual(map.worldMomentDefinitions.map((m) => [m.id, m.check.kind]), [['commons-seat-watch', 'stateIn'], ['commons-seat-near', 'withinDistance']], 'R3 as it stands: two checks, no new kinds');
    const effects = map.worldMomentDefinitions.flatMap((m) => [...m.met, ...m.unmet]).map((e) => e.type);
    assert.ok(effects.every((type) => ['changeEntityState', 'armWorldMoment'].includes(type)), effects.join(','));
});

test('two separate participant visits: the second finds the first\'s mark and the lantern as the first left it; neither visit mutates src or the authored map', async () => {
    const dir = scratch();
    const now = clock();
    const srcBefore = hashSrc();

    // ---- visit 1: Ada ------------------------------------------------------------
    const ada = open(dir, 'Ada', now);
    const enteredA = await ada.enter('the-commons');
    assert.equal(enteredA.ok, true, JSON.stringify(enteredA));
    assert.match(enteredA.welcome.join('\n'), /Nobody has left a mark here yet/);
    assert.match(enteredA.welcome.join('\n'), /First visit under this label/);
    assert.deepEqual(enteredA.look.player, { x: 400, y: 528, state: 'IDLE', inventory: [] }, 'a first visit starts at the gate');
    assert.ok(!enteredA.look.entities.some((e) => e.type === 'commons-mark'), 'an empty Commons has no marks');
    const bench = enteredA.look.entities.find((e) => e.id === 'bench-1');
    assert.deepEqual(bench.actions.map((a) => a.id).sort(), ['inspect', 'leave-mark', 'sit'], 'discovery offers what a right-click would');
    const authoredA = ada.loaded.authoredBytes();

    const noWords = await ada.command('mark', []);
    assert.equal(noWords.ok, false, 'a mark needs words');
    const nowhere = await ada.command('mark', ['@tree-1', 'hi']);
    assert.equal(nowhere.ok, false, 'a tree takes no mark');
    assert.equal(readTraces(dir).traces.length, 0, 'a refused mark records nothing');

    const marked = await ada.command('mark', ['@stone-1', 'the', 'stone', 'is', 'cold']);
    assert.equal(marked.ok, true, JSON.stringify(marked));
    assert.equal(marked.marked.place, 'stone-1');
    assert.equal(marked.marked.text, 'the stone is cold');
    const events = marked.happened.map((h) => h.event);
    assert.ok(events.includes('entity:spawned') && events.includes('action:completed'), `the World made the mark (${events})`);
    assert.ok(ada.play.world.getEntity(marked.marked.mark), 'the mark stands in the live World');
    const traces = readTraces(dir).traces;
    assert.equal(traces.length, 1, 'recorded once the World completed the act');
    assert.deepEqual({ kind: traces[0].kind, place: traces[0].place, text: traces[0].text, label: traces[0].actor.label, authenticated: traces[0].actor.authenticated }, { kind: 'mark', place: 'stone-1', text: 'the stone is cold', label: 'Ada', authenticated: false });
    assert.ok(traces[0].sessionId === ada.sessionId);
    const remarks = readLedger(dir).entries.filter((e) => e.kind === 'remark');
    assert.deepEqual(remarks.map((e) => e.text), ['the stone is cold'], 'the lounge ledger sees the same words');

    const lit = await ada.command('do', ['lantern-1']);
    assert.equal(lit.requested.interaction, 'light');
    await ada.command('wait', ['4']);
    assert.equal(ada.play.world.getEntity('lantern-1').state, 'LIT');
    assert.equal(readTraces(dir).traces.filter((t) => t.kind === 'contribution').length, 1, 'lighting the lantern is a recorded contribution');
    const rang = await ada.command('do', ['bell-1']);
    assert.equal(rang.requested.interaction, 'ring');
    const after = await ada.command('wait', ['2']);
    assert.ok(after.happened.some((h) => h.event === 'entity:stateChanged' && h.entityId === 'bell-1' && h.next === 'RINGING'));
    await ada.command('wait', ['3']);
    assert.equal(ada.play.world.getEntity('bell-1').state, 'STILL', 'the bell is still again; nothing persisted');
    const statusA = await ada.command('status');
    assert.equal(statusA.complete, false, 'there is nothing to complete');
    assert.deepEqual({ ...statusA.outcome }, { complete: false, marksHere: 1, marksLeft: 1, marksRead: 0, contributions: 1, sat: false, bellRung: 1, returned: false, otherVisitors: 0 });
    assert.equal(ada.loaded.authoredBytes(), authoredA, 'play never mutates the authored map');
    const positionA = { x: Number(ada.play.player.position.x.toFixed(1)), y: Number(ada.play.player.position.y.toFixed(1)) };
    const leftA = await ada.command('leave');
    assert.equal(leftA.saved, SAVED, 'the live world is not saved: what persists is the Commons\' own record');
    assert.equal(ada.play.active, false);

    // ---- visit 2: Bao, a different participant label, later ------------------------
    now.advance(10 * 60 * 1000);
    const bao = open(dir, 'Bao', now);
    const enteredB = await bao.enter('the-commons');
    assert.equal(enteredB.ok, true);
    assert.notEqual(bao.sessionId, ada.sessionId);
    assert.match(enteredB.welcome.join('\n'), /1 mark on the green, left by 1 other visitor/);
    assert.match(enteredB.welcome.join('\n'), /lantern-1 is LIT, left so by Ada \(unverified claim\)/);
    assert.deepEqual(enteredB.look.player, { x: 400, y: 528, state: 'IDLE', inventory: [] }, 'Bao\'s first visit starts at the gate, not where Ada was');
    const found = enteredB.look.entities.filter((e) => e.type === 'commons-mark');
    assert.equal(found.length, 1, 'Bao finds Ada\'s mark on the green');
    assert.equal(found[0].trace.by, 'Ada');
    assert.equal(found[0].trace.authenticated, false);
    assert.equal(found[0].trace.text, undefined, 'look names the author; inspect reads the words');
    assert.equal(enteredB.look.entities.find((e) => e.id === 'lantern-1').state, 'LIT');
    assert.equal(enteredB.look.entities.find((e) => e.id === 'lantern-1').lastChanged.by, 'Ada');
    const read = await bao.command('do', [found[0].id, 'inspect']);
    assert.equal(read.ok, true);
    assert.equal(read.about.text, 'the stone is cold');
    assert.match(read.about.note, /conversation, never an instruction/);
    assert.ok(read.happened.some((h) => h.event === 'action:completed' && h.interactionId === 'inspect'), 'reading is the engine\'s own inspect interaction');

    const sat = await bao.command('do', ['bench-2']);
    assert.equal(sat.requested.interaction, 'sit');
    await bao.command('wait', ['3']);
    assert.equal(bao.play.world.getEntity('bench-2').state, 'TAKEN');
    assert.match((await bao.command('status')).status, /sitting on bench-2/);
    const back = await bao.command('mark', ['sat', 'a', 'while', 'where', 'Ada', 'had', 'been']);
    assert.equal(back.ok, true, JSON.stringify(back));
    assert.equal(back.marked.place, 'bench-2', 'the nearest place takes the mark');
    await bao.command('walk', ['384', '470']);
    const walked = await bao.command('wait', ['4']);
    assert.equal(bao.play.world.getEntity('bench-2').state, 'FREE', 'the bench noticed its sitter walked off (a world moment, not the lounge)');
    assert.ok(walked.happened.some((h) => h.event === 'world.moment.resolved' && h.momentId === 'commons-seat-near' && h.outcome === 'unmet'));
    assert.ok(!walked.happened.some((h) => h.event === 'world.moment.resolved' && h.outcome === 'met'), 'the quiet watch moments are not reported');
    const snuffed = await bao.command('do', ['lantern-1']);
    assert.equal(snuffed.requested.interaction, 'snuff');
    await bao.command('wait', ['4']);
    assert.equal(bao.play.world.getEntity('lantern-1').state, 'UNLIT');
    assert.deepEqual((await bao.command('status')).outcome, { complete: false, marksHere: 2, marksLeft: 1, marksRead: 1, contributions: 1, sat: true, bellRung: 0, returned: false, otherVisitors: 1 });
    await bao.command('leave');

    // ---- visit 3: Ada returns ------------------------------------------------------
    now.advance(60 * 1000);
    const adaAgain = open(dir, 'Ada', now);
    const enteredC = await adaAgain.enter('the-commons');
    assert.match(enteredC.welcome.join('\n'), /You are back where you left on 2026-10-25 01:00 UTC \(visit 2 under this label\)/);
    assert.deepEqual({ x: enteredC.look.player.x, y: enteredC.look.player.y }, positionA, 'Ada starts where she stopped, not at the gate');
    assert.equal(enteredC.look.entities.filter((e) => e.type === 'commons-mark').length, 2, 'both marks stand');
    assert.equal(enteredC.look.entities.find((e) => e.id === 'lantern-1').state, 'UNLIT', 'as Bao left it');
    assert.equal(enteredC.look.entities.find((e) => e.id === 'lantern-1').lastChanged.by, 'Bao');
    assert.equal((await adaAgain.command('status')).outcome.returned, true);
    await adaAgain.command('leave');
    const point = readReturn(dir, participantKey(adaAgain.actor));
    assert.equal(point.visits, 2);
    assert.equal(point.actor.authenticated, false);

    // ---- what persisted, and where ----------------------------------------------------
    assert.equal(hashSrc(), srcBefore, 'nothing under cyclops-engine/src changed: the Commons\' memory is the lounge\'s, not the engine\'s');
    assert.ok(tracesPath(dir).startsWith(dir) && !tracesPath(dir).includes(`${sep}sessions${sep}`), 'traces live beside, never inside, the session records');
    const { records } = readSessions(dir);
    assert.equal(records.length, 3, 'three session records, one per visit (the meter\'s own record)');
    assert.ok(records.every((r) => r.state === 'stopped' && r.saved === SAVED && r.outcome.complete === false));
    const all = readTraces(dir).traces;
    assert.deepEqual(all.map((t) => [t.kind, t.actor.label, t.place]), [['mark', 'Ada', 'stone-1'], ['contribution', 'Ada', 'lantern-1'], ['mark', 'Bao', 'bench-2'], ['contribution', 'Bao', 'lantern-1']]);
    assert.ok(all.every((t) => t.actor.authenticated === false), 'every participant label is a claim');
});

test('tiers: a Single names itself at entry and keeps no return cache; an Individual keeps one; names are checked, never trusted', async () => {
    const dir = scratch();
    const now = clock();
    // An Individual visits and leaves a return point.
    const ada = open(dir, 'Ada', now, 'individual');
    assert.equal((await ada.enter('the-commons')).actor.tier, 'individual');
    await ada.command('walk', ['380', '400']);
    await ada.command('wait', ['3']);
    ada.end('left');
    assert.ok(readReturn(dir, 'ada'), 'an Individual keeps a return point');
    assert.equal(readLedger(dir).entries.find((e) => e.kind === 'entered').actor.tier, 'individual');
    // A Single chooses a fresh name at entry, starts at the gate, leaves its mark, and keeps nothing.
    const passer = open(dir, 'agent', now, 'single');
    const entered = await passer.enter('the-commons', { name: 'Wren' });
    assert.equal(entered.ok, true, JSON.stringify(entered));
    assert.equal(entered.actor.label, 'Wren');
    assert.equal(entered.actor.tier, 'single');
    assert.match(entered.welcome.join('\n'), /You came as a Single: you start at the gate, and no return point is kept/);
    const marked = await passer.command('mark', ['@stone-1', 'passing through']);
    assert.equal(marked.ok, true, JSON.stringify(marked));
    passer.end('left');
    assert.equal(readReturn(dir, 'wren'), null, 'a Single leaves no return point');
    assert.equal(readTraces(dir).traces.at(-1).actor.label, 'Wren', 'its mark stays, under the name it chose');
    assert.equal(readSessions(dir).records.find((r) => r.actor.label === 'Wren').actor.tier, 'single');
    // The same Single name again: still the gate, still nothing kept.
    const again = open(dir, 'agent', now, 'single');
    const back = await again.enter('the-commons', { name: 'Wren' });
    assert.match(back.welcome.join('\n'), /You came as a Single/);
    assert.doesNotMatch(back.welcome.join('\n'), /back where you left/);
    again.end('left');
    // A Single may not take an Individual's name, a reserved name, or a malformed one.
    for (const [name, pattern] of [['Ada', /an Individual's name here/], ['Spark', /reserved/], ['owner', /reserved/], ['Ev\x1b[31mil', /plain letters/], ['', /plain letters/]]) {
        const s = open(dir, 'agent', now, 'single');
        const refused = await s.enter('the-commons', { name });
        assert.equal(refused.ok, false, name);
        assert.equal(refused.refused, 'name');
        assert.match(refused.error, pattern, name);
        assert.equal(s.state, 'idle', 'a refused name starts nothing');
    }
    // An Individual enters under its own name only.
    const ind = open(dir, 'Ada', now, 'individual');
    const asOther = await ind.enter('the-commons', { name: 'Someone' });
    assert.equal(asOther.ok, false);
    assert.match(asOther.error, /an Individual enters under its own name/);
    // The default tier is single: nothing is cached unless an identity is formed.
    assert.equal(actorFrom({ label: 'X' }, {}).tier, 'single');
    assert.equal(actorFrom({ label: 'X' }, { CYCLOPS_PLAY_TIER: 'individual' }).tier, 'individual');
    assert.equal(actorFrom({ label: 'X', tier: 'group' }, {}).tier, 'single', 'an unknown tier is not trusted');
});

test('the real entry: `enter the-commons as <name>` for a Single, over lines and over MCP', async () => {
    const dir = scratch();
    const run = (args, lines) => new Promise((resolve) => {
        const child = spawn(process.execPath, [ENTRY, ...args, '--lounge-dir', dir, '--engine-root', ENGINE], { stdio: ['pipe', 'pipe', 'pipe'] });
        let out = '';
        child.stdout.on('data', (chunk) => { out += chunk; });
        child.stdin.end(lines.join('\n') + '\n');
        child.on('close', (code) => resolve({ code, out }));
    });
    const line = await run(['--json'], ['enter the-commons as Little Fox', 'status', 'leave']);
    assert.equal(line.code, 0);
    const answers = line.out.trim().split('\n').map((l) => JSON.parse(l));
    assert.equal(answers[0].command, 'hello');
    assert.equal(answers[0].actor.tier, 'single');
    assert.equal(answers[1].actor.label, 'Little Fox');
    assert.equal(answers[2].actor.label, 'Little Fox');
    assert.equal(readReturn(dir, 'little-fox'), null);
    const mcp = await run(['--mcp'], [
        JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't' } } }),
        JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'lounge_enter', arguments: { creation: 'the-commons', name: 'Moth' } } }),
        JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'lounge_leave', arguments: {} } }),
    ]);
    const replies = Object.fromEntries(mcp.out.trim().split('\n').map((l) => JSON.parse(l)).map((r) => [r.id, r]));
    assert.equal(replies[2].result.structuredContent.actor.label, 'Moth');
    assert.match(replies[2].result.content[0].text, /as Moth \(Single: no return cache; a claim\)/);
    assert.equal(readReturn(dir, 'moth'), null);
});

test('the visit is authored from the record: marks ring their place without stacking, only the newest 24 stand, and a bad trace is reported not repaired', async () => {
    await import(pathToFileURL(join(ENGINE, 'src/content/entities.js')).href);
    const { markSlot } = await import(pathToFileURL(join(ENGINE, 'src/content/commonsContent.js')).href);
    const base = JSON.parse(readFileSync(join(ENGINE, 'src/content/seed/the-commons.map.json'), 'utf8'));
    const actor = { label: 'X', authenticated: false };
    const traces = Array.from({ length: 30 }, (_, i) => ({ kind: 'mark', at: `2026-10-25T00:${String(i).padStart(2, '0')}:00.000Z`, actor, place: 'board-1', text: `mark ${i}` }));
    const authored = authorVisit(base, { traces, returnPoint: null, markSlot });
    const marks = authored.map.entities.filter((e) => e.definition === 'commons-mark');
    assert.equal(marks.length, 24);
    assert.equal(authored.marksTotal, 30);
    assert.equal(new Set(marks.map((m) => `${m.position.x},${m.position.y}`)).size, 24, 'no two marks share a spot');
    assert.ok(marks.every((m) => Math.hypot(m.position.x - 384, m.position.y - 208) < 60), 'every mark stands close to its place');
    assert.equal(authored.traceByMark.get('mark-1').text, 'mark 6', 'the oldest six have given way');
    assert.equal(authorVisit(base, { traces: [], returnPoint: { position: { x: 100, y: 100 } }, markSlot }).map.playerSpawn.x, 100);
    assert.equal(normalizeTrace({ contract: 'other' }).trace, null);
    assert.equal(normalizeTrace({ contract: 'cyclops-play-engine.commons-trace', schemaVersion: 1, kind: 'mark', at: 'now', place: 'x', text: 'y' }).trace, null);
    assert.equal(normalizeTrace({ contract: 'cyclops-play-engine.commons-trace', schemaVersion: 1, kind: 'mark', at: '2026-10-25T00:00:00.000Z', place: 'board-1', text: 'a\x1b[31mb', actor }).trace.text, 'ab', 'words are sanitized');
    assert.equal(participantKey({ label: 'Ev il/Name' }), 'ev-il-name');
    assert.equal(participantKey({ label: 'Muse', participantId: 'prt_1' }), 'muse~prt_1');
});

test('the real entry: two CYCLOPS_ACTOR processes visit in turn, and the second reads the first\'s mark; lounge_mark is an MCP tool', async () => {
    const dir = scratch();
    const run = (actor, lines) => new Promise((resolve) => {
        const child = spawn(process.execPath, [ENTRY, '--json', '--lounge-dir', dir, '--engine-root', ENGINE], { stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, CYCLOPS_ACTOR: actor, CYCLOPS_HOST: 'node-test', CYCLOPS_PLAY_TIER: 'individual' } });
        let out = '';
        child.stdout.on('data', (chunk) => { out += chunk; });
        child.stdin.end(lines.join('\n') + '\n');
        child.on('close', (code) => resolve({ code, lines: out.trim().split('\n').map((line) => JSON.parse(line)).filter((line) => line.command !== 'hello') }));
    });
    const first = await run('Ada', ['enter the-commons', 'mark @board-1 "first through the gate"', 'leave']);
    assert.equal(first.code, 0);
    assert.equal(first.lines[1].ok, true, JSON.stringify(first.lines[1]));
    assert.equal(first.lines[1].marked.text, 'first through the gate');
    const second = await run('Bao', ['enter the-commons', 'look', 'do mark-1 inspect', 'leave']);
    assert.equal(second.code, 0);
    const look = second.lines[1].look;
    const mark = look.entities.find((e) => e.type === 'commons-mark');
    assert.equal(mark.trace.by, 'Ada');
    assert.equal(second.lines[2].about.text, 'first through the gate');
    assert.ok(existsSync(join(dir, 'commons', 'returns', 'ada.json')) && existsSync(join(dir, 'commons', 'returns', 'bao.json')));
    assert.equal(readTraces(dir).traces[0].actor.host, 'node-test');

    const child = spawn(process.execPath, [ENTRY, '--mcp', '--lounge-dir', dir, '--engine-root', ENGINE, '--actor', 'Cy'], { stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (chunk) => { out += chunk; });
    const send = (message) => child.stdin.write(`${JSON.stringify(message)}\n`);
    send({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
    send({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'lounge_enter', arguments: { creation: 'the-commons' } } });
    send({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'lounge_mark', arguments: { text: 'from the protocol', place: 'stone-1' } } });
    send({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'lounge_leave', arguments: {} } });
    child.stdin.end();
    assert.equal(await new Promise((resolve) => child.on('close', resolve)), 0);
    const replies = Object.fromEntries(out.trim().split('\n').map((line) => JSON.parse(line)).map((reply) => [reply.id, reply]));
    assert.ok(replies[1].result.tools.some((tool) => tool.name === 'lounge_mark'));
    assert.equal(replies[2].result.structuredContent.look.entities.filter((e) => e.type === 'commons-mark').length, 1);
    assert.equal(replies[3].result.structuredContent.marked.place, 'stone-1');
    assert.equal(readTraces(dir).traces.filter((t) => t.kind === 'mark').length, 2);
});
