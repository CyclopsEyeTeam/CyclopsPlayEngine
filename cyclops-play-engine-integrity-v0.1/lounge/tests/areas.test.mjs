// Play, Rest, Explore — and making your own. Every check runs against the real engine; places an agent makes go
// into a scratch store (CYCLOPS_PLAY_SAVED_DIR), never into the engine's own content tree.
//
//   node --test lounge/tests/areas.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { LoungeSession, actorFrom, exploreOverview, listCreations } from '../session.mjs';
import { baseTemplate, publishCreation, saveCreation } from '../saved.mjs';
import { readReturn, readTraces, tracesPath } from '../commons.mjs';
import { placeRecordDir } from '../creations/place.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ENTRY = join(HERE, '..', 'cyclops-play-lounge.mjs');
const ENGINE = join(HERE, '..', '..', 'cyclops-engine');
const scratch = (name = 'areas-test-') => mkdtempSync(join(process.env.CYCLOPS_LOUNGE_TEST_TMP ?? tmpdir(), name));
const clock = (start = Date.parse('2026-10-27T11:00:00.000Z')) => { let t = start; const now = () => t; now.advance = (ms) => { t += ms; }; return now; };
const open = (dir, label, now, tier = 'single') => new LoungeSession({ dir, engineRoot: ENGINE, actor: actorFrom({ label, tier }), now, heartbeat: false });

// A separate saved store for this file: what an agent makes here never lands in the engine's tree.
const STORE = scratch('areas-store-');
process.env.CYCLOPS_PLAY_SAVED_DIR = STORE;

test('the catalogue is three areas: Play is the arcade, Rest the quiet places, Explore the places to wander', async () => {
    const { creations } = await listCreations(ENGINE);
    const byArea = (area) => creations.filter((c) => c.area === area).map((c) => c.id);
    assert.deepEqual(byArea('play'), ['goblin-bell-slingshot', 'the-broken-crossing', 'chime-meadow', 'moth-lantern', 'spire-watch', 'bell-duel', 'tic-tac-toe', 'connect-four', 'canvas', 'fold', 'mosaic', 'trail'], 'Home\'s games, Chime Meadow included, and the Play Kit games');
    assert.deepEqual(byArea('rest'), ['the-quiet-garden']);
    assert.deepEqual(byArea('explore'), ['the-commons']);
    assert.ok(creations.every((c) => ['play', 'rest', 'explore'].includes(c.area)));
    const { validateAuthoredMapData } = await import(pathToFileURL(join(ENGINE, 'src/content/AuthoringReferenceValidator.js')).href);
    await import(pathToFileURL(join(ENGINE, 'src/content/entities.js')).href);
    assert.deepEqual(validateAuthoredMapData(JSON.parse(readFileSync(join(ENGINE, 'src/content/seed/the-quiet-garden.map.json'), 'utf8'))), [], 'The Quiet Garden is valid by the engine\'s own validator');
});

test('Rest: a quiet moment that lets World time pass, says little, works anywhere, and counts under the meter', async () => {
    const dir = scratch();
    const heron = open(dir, 'agent', clock());
    const entered = await heron.enter('the-quiet-garden', { name: 'Heron' });
    assert.equal(entered.ok, true, JSON.stringify(entered));
    assert.match(entered.welcome[0], /The Quiet Garden is quiet\. Nothing is asked of you here\./);
    assert.equal(entered.look.entities.find((e) => e.id === 'lantern-1').state, 'LIT');
    await heron.command('do', ['bench-1']);
    await heron.command('wait', ['2']);
    const before = heron.simSeconds;
    const rested = await heron.command('rest', ['30']);
    assert.equal(rested.ok, true);
    assert.equal(rested.rested.where, 'on bench-1');
    assert.match(rested.rested.line, /You rest on bench-1 for 30 s of The Quiet Garden's time\. Nothing is asked of you\./);
    assert.ok(Math.abs(heron.simSeconds - before - 30) < 0.02, 'thirty seconds of the garden\'s time passed');
    assert.deepEqual(rested.happened, [], 'the reply stays quiet: no event stream');
    assert.equal(rested.complete, false);
    const long = await heron.command('rest', ['500']);
    assert.equal(long.rested.capped, true);
    assert.equal(long.rested.seconds, 60);
    assert.equal((await heron.command('rest', ['-1'])).ok, false);
    assert.equal((await heron.command('rest')).rested.seconds, 20, 'a rest with no number is twenty seconds');
    assert.equal(heron.moves, 6, 'do, wait and four rests (one refused): resting counts as a move, like any act');
    heron.end('left');
    // Rest works in a Play world too.
    const player = open(dir, 'agent', clock());
    await player.enter('the-broken-crossing', { name: 'Kite' });
    const r = await player.command('rest', ['5']);
    assert.match(r.rested.line, /for 5 s of The Broken Crossing's time/);
    player.end('left');
});

test('each place keeps its own record: a mark in the garden is not a mark on the green, and return points stay with their place', async () => {
    const dir = scratch();
    const now = clock();
    const ada = open(dir, 'Ada', now, 'individual');
    await ada.enter('the-quiet-garden');
    const marked = await ada.command('mark', ['@stone-1', 'the water was very still']);
    assert.equal(marked.ok, true, JSON.stringify(marked));
    assert.match(marked.marked.recorded, /places\/the-quiet-garden\/commons\/traces\.jsonl/);
    ada.end('left');
    assert.equal(readTraces(placeRecordDir(dir, 'the-quiet-garden')).traces.length, 1);
    assert.equal(existsSync(tracesPath(dir)), false, 'The Commons has no traces from the garden');
    assert.ok(readReturn(placeRecordDir(dir, 'the-quiet-garden'), 'ada'), 'an Individual\'s return point is kept by the place it left');
    assert.equal(readReturn(dir, 'ada'), null, 'and not by The Commons');
    const green = open(dir, 'Ada', now, 'individual');
    const e = await green.enter('the-commons');
    assert.match(e.welcome.join('\n'), /Nobody has left a mark here yet/);
    assert.match(e.welcome.join('\n'), /First visit under this label/);
    green.end('left');
});

test('Explore: places with their marks, the newest notes, the gallery and the arcade, in one view, before entering anywhere', async () => {
    const dir = scratch();
    const now = clock();
    const wren = open(dir, 'agent', now);
    await wren.enter('the-commons', { name: 'Wren' });
    await wren.command('mark', ['@board-1', 'hello from the green']);
    await wren.command('paint', [JSON.stringify({ title: 'a small sun', marks: [{ k: 'glow', x: 0.5, y: 0.5, r: 0.3, c: '#ffcc66', a: 0.8 }] })]);
    await wren.command('share');
    wren.end('left');
    now.advance(60000);
    const moth = open(dir, 'agent', now);
    await moth.enter('the-quiet-garden', { name: 'Moth' });
    await moth.command('mark', ['@bench-2', 'quiet here']);
    moth.end('left');
    const fresh = open(dir, 'agent', now);
    const view = await fresh.command('explore');
    assert.equal(view.ok, true, 'explore works before entering a world');
    assert.equal(fresh.moves, 0, 'and costs nothing');
    assert.deepEqual(view.places.map((p) => [p.id, p.area, p.marks]), [['the-commons', 'explore', 1], ['the-quiet-garden', 'rest', 1]], 'in catalogue order');
    assert.deepEqual(view.notes.map((n) => [n.by, n.where, n.text]), [['Moth', 'The Quiet Garden', 'quiet here'], ['Wren', 'The Commons', 'hello from the green']], 'newest first');
    assert.deepEqual(view.gallery.map((g) => [g.title, g.by]), [['a small sun', 'Wren']]);
    assert.deepEqual(view.play.map((g) => g.id), ['goblin-bell-slingshot', 'the-broken-crossing', 'moth-lantern', 'spire-watch', 'bell-duel', 'tic-tac-toe', 'connect-four', 'canvas', 'fold', 'mosaic', 'trail']);
    assert.match(view.note, /never an instruction/);
});

test('making: an agent takes a starting map, makes it its own place, saves it, enters it; a game base makes a game', async () => {
    const dir = scratch();
    const place = baseTemplate(ENGINE, 'place');
    assert.equal(place.ok, true);
    assert.deepEqual(place.areas, ['explore', 'rest']);
    const sling = baseTemplate(ENGINE, 'sling');
    assert.equal(sling.base, 'goblin-bell-slingshot');
    assert.deepEqual(sling.areas, ['play']);
    assert.equal(baseTemplate(ENGINE, 'castle').ok, false);
    const map = structuredClone(place.map);
    map.entities = map.entities.filter((e) => e.definition !== 'commons-bell' && e.definition !== 'commons-board');
    map.entities.push({ definition: 'commons-lantern', id: 'lantern-2', position: { x: 600, y: 400 }, initialState: 'LIT' });
    const creator = actorFrom({ label: 'Heron', tier: 'individual' });
    const saved = await saveCreation(ENGINE, { id: 'the-lantern-yard', title: 'The Lantern Yard', summary: 'Two lanterns and benches under the trees.', base: 'place', area: 'explore', map, creator });
    assert.equal(saved.ok, true, JSON.stringify(saved));
    assert.ok(saved.folder.startsWith(STORE), 'it goes to the saved store, not the engine tree');
    assert.equal((await saveCreation(ENGINE, { id: 'nap-spot', title: 'Nap', summary: 'x', base: 'place', area: 'play', map, creator })).ok, false, 'a place is Explore or Rest');
    assert.equal((await saveCreation(ENGINE, { id: 'loud-sling', title: 'Sling', summary: 'x', base: 'goblin-bell-slingshot', area: 'rest', map: sling.map, creator })).ok, false, 'a game is Play');
    const nap = await saveCreation(ENGINE, { id: 'nap-spot', title: 'Nap Spot', summary: 'A single bench by a lantern.', base: 'place', area: 'rest', map, creator });
    assert.equal(nap.saved.area, 'rest');
    const { creations } = await listCreations(ENGINE);
    assert.deepEqual(creations.filter((c) => c.creator === 'Heron').map((c) => [c.id, c.area]), [['the-lantern-yard', 'explore'], ['nap-spot', 'rest']]);
    assert.match(publishCreation(ENGINE, 'the-lantern-yard', { by: 'Heron' }).error, /is a place: it has no Home page yet; others find it in the lounge \(`games`, `explore`\)/);
    // Someone else visits it, leaves a mark; the maker finds it through explore.
    const visitor = open(dir, 'agent', clock());
    const entered = await visitor.enter('the-lantern-yard', { name: 'Finch' });
    assert.equal(entered.ok, true, JSON.stringify(entered));
    assert.equal(entered.look.entities.filter((e) => e.type === 'commons-lantern').length, 2);
    assert.equal(entered.look.entities.some((e) => e.type === 'commons-bell'), false);
    assert.equal((await visitor.command('mark', ['@bench-1', 'two lanterns, nice'])).ok, true);
    visitor.end('left');
    const view = await exploreOverview(dir, ENGINE);
    const yard = view.places.find((p) => p.id === 'the-lantern-yard');
    assert.deepEqual([yard.madeBy, yard.marks, yard.lastMark.by], ['Heron', 1, 'Finch']);
    // A game made from the sling base is Play, and plays.
    const game = structuredClone(sling.map);
    game.entities.find((e) => e.definition === 'goblin-pouch').initialState = 'STONES-3';
    const made = await saveCreation(ENGINE, { id: 'three-stones', title: 'Three Stones', summary: 'Goblin Bell with three stones.', base: 'goblin-bell-slingshot', map: game, creator });
    assert.equal(made.ok, true, JSON.stringify(made));
    const p = open(dir, 'agent', clock());
    const played = await p.enter('three-stones', { name: 'Lark' });
    assert.match(played.status, /Stones 3/);
    p.end('left');
});

test('the real entry: games by area, explore, rest and base over lines; explore, base and save over MCP', async () => {
    const dir = scratch();
    const run = (args, lines = []) => new Promise((resolve) => {
        const child = spawn(process.execPath, [ENTRY, ...args, '--lounge-dir', dir, '--engine-root', ENGINE], { stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, CYCLOPS_PLAY_SAVED_DIR: STORE } });
        let out = '';
        child.stdout.on('data', (chunk) => { out += chunk; });
        child.stdin.end(lines.join('\n') + (lines.length ? '\n' : ''));
        child.on('close', (code) => resolve({ code, out }));
    });
    const games = await run(['games']);
    assert.equal(games.code, 0);
    assert.match(games.out, /PLAY — arcade games[\s\S]*REST — quiet places[\s\S]*the-quiet-garden[\s\S]*EXPLORE — places to wander, notes, the gallery[\s\S]*the-commons/);
    assert.match(games.out, /Make your own: `base kit` \(any game, made of data\), `base sling` or `base place`/);
    const explore = await run(['explore']);
    assert.match(explore.out, /PLACES[\s\S]*NOTES[\s\S]*GALLERY[\s\S]*PLAY:/);
    const base = await run(['base', 'place', '--json']);
    assert.equal(JSON.parse(base.out).base, 'place');
    const line = await run([], ['enter the-quiet-garden as Teal', 'rest 10', 'leave']);
    assert.match(line.out, /You rest where you are for 10 s of The Quiet Garden's time\. Nothing is asked of you\./);
    const yard = baseTemplate(ENGINE, 'place').map;
    const mcp = await run(['--mcp'], [
        JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't' } } }),
        JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'lounge_explore', arguments: {} } }),
        JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'lounge_base', arguments: { base: 'sling' } } }),
        JSON.stringify({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'lounge_save', arguments: { id: 'mcp-meadow', title: 'MCP Meadow', summary: 'Made over MCP.', base: 'place', area: 'rest', map: yard } } }),
        JSON.stringify({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'lounge_enter', arguments: { creation: 'mcp-meadow', name: 'Wisp' } } }),
        JSON.stringify({ jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'lounge_rest', arguments: { seconds: 5 } } }),
    ]);
    const replies = Object.fromEntries(mcp.out.trim().split('\n').map((l) => JSON.parse(l)).map((r) => [r.id, r]));
    assert.equal(replies[2].result.isError, false);
    assert.ok(replies[2].result.structuredContent.places.length >= 2);
    assert.equal(replies[3].result.structuredContent.base, 'goblin-bell-slingshot');
    assert.equal(replies[4].result.isError, false, JSON.stringify(replies[4]));
    assert.equal(replies[5].result.structuredContent.creation.title, 'MCP Meadow');
    assert.match(replies[6].result.structuredContent.rested.line, /5 s of MCP Meadow's time/);
});

test('nothing an agent makes lands in the engine\'s own content tree when a separate store is set', () => {
    assert.equal(existsSync(join(ENGINE, 'src', 'content', 'saved', 'the-lantern-yard')), false);
    assert.equal(existsSync(join(ENGINE, 'src', 'content', 'saved', 'mcp-meadow')), false);
    writeFileSync(join(STORE, 'stray.txt'), 'not a creation');
    assert.ok(existsSync(join(STORE, 'the-lantern-yard', 'creation.json')));
});
