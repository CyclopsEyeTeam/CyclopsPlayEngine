// Play Kit — any game made of data, on the engine's own interactions, effects, travel and world moments.
// Games agents make here go into a scratch store (CYCLOPS_PLAY_SAVED_DIR), never into the engine's tree.
//
//   node --test lounge/tests/kit.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { LoungeSession, actorFrom, listCreations } from '../session.mjs';
import { baseTemplate, publishCreation, saveCreation } from '../saved.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ENTRY = join(HERE, '..', 'cyclops-play-lounge.mjs');
const ENGINE = join(HERE, '..', '..', 'cyclops-engine');
const scratch = (name = 'kit-test-') => mkdtempSync(join(process.env.CYCLOPS_LOUNGE_TEST_TMP ?? tmpdir(), name));
const clock = (start = Date.parse('2026-10-27T12:00:00.000Z')) => { let t = start; const now = () => t; now.advance = (ms) => { t += ms; }; return now; };
const open = (dir, name) => new LoungeSession({ dir, engineRoot: ENGINE, actor: actorFrom({ label: 'agent', tier: 'single' }), now: clock(), heartbeat: false });
const { checkKit } = await import(pathToFileURL(join(ENGINE, 'src/content/playKit.js')).href);
const STORE = scratch('kit-store-');
process.env.CYCLOPS_PLAY_SAVED_DIR = STORE;

async function untilState(session, id, state, seconds = 20) {
    for (let i = 0; i < seconds; i++) { if (session.play.world.getEntity(id)?.state === state) return true; await session.command('wait', ['1']); }
    return session.play.world.getEntity(id)?.state === state;
}

test('Moth Lantern is a Play game made only of data, and plays to its goal by Intent alone', async () => {
    const { creations } = await listCreations(ENGINE);
    assert.deepEqual(creations.filter((c) => c.area === 'play').map((c) => c.id).includes('moth-lantern'), true);
    const dir = scratch();
    const s = open(dir);
    const entered = await s.enter('moth-lantern', { name: 'Lark' });
    assert.equal(entered.ok, true, JSON.stringify(entered));
    assert.match(entered.welcome[0], /Goal: Light the lamp/);
    const authoredBefore = s.loaded.authoredBytes();
    const stand = entered.look.entities.find((e) => e.id === 'stand-1');
    assert.deepEqual(stand.actions.filter((a) => a.id.startsWith('kit:')).map((a) => [a.id, a.available]), [['kit:take-jar', true], ['kit:let-go', false]]);
    assert.match(stand.actions.find((a) => a.id === 'kit:let-go').reasons.join(), /you need moth/, 'an unavailable verb says why');
    await s.command('do', ['stand-1', 'kit:take-jar']);
    await s.command('wait', ['1']);
    assert.deepEqual(s.play.player.components.inventory.entries(), [['jar', 1]]);
    await s.command('do', ['lamp-1']);
    await s.command('wait', ['2']);
    assert.equal(s.play.world.getEntity('lamp-1').state, 'LIT');
    assert.ok(s.play.world.getEntity('moth-1') && s.play.world.getEntity('moth-2'), 'lighting the lamp spawned moths');
    await s.command('wait', ['8']);
    assert.ok(s.play.world.getEntity('moth-3'), 'the delayed effect spawned a third');
    for (const moth of ['moth-1', 'moth-2', 'moth-3']) {
        assert.ok(await untilState(s, moth, 'RESTING'), `${moth} flew to the lamp and settled (an R3 moment on ARRIVED)`);
        await s.command('do', [moth, 'kit:catch']);
        await s.command('wait', ['2']);
        assert.equal(s.play.world.getEntity(moth) ?? null, null, `${moth} was caught`);
        await s.command('do', ['stand-1', 'kit:let-go']);
        await s.command('wait', ['3']);
    }
    const status = await s.command('status');
    assert.equal(status.complete, true, status.status);
    assert.deepEqual([status.outcome.won, status.outcome.score], [true, 3]);
    assert.match(status.status, /goal: score 3 \/ 3 ✓ · carrying jar×1 · goal reached/);
    assert.equal(s.loaded.authoredBytes(), authoredBefore, 'play never mutates the authored map');
    s.end('left');
});

test('a kit is data: everything is checked, and anything unknown is refused with a reason', () => {
    const base = { kinds: { box: { shape: 'rect', size: 8, color: '#ffffff', states: { SHUT: '#888888', OPEN: '#ffffff' } } }, items: { coin: 'a coin' }, verbs: [{ id: 'open', on: 'box', if: [{ targetState: 'SHUT' }], do: [{ set: '@target', state: 'OPEN' }] }] };
    assert.deepEqual(checkKit(base, { mapEntityIds: ['box-1'] }).issues, []);
    const cases = [
        [{ ...base, kinds: {} }, /at least one kind/],
        [{ ...base, kinds: { 'Bad Name': {} } }, /a kind's name is lower-case/],
        [{ ...base, kinds: { box: { color: 'red' } } }, /\.color: #rrggbb/],
        [{ ...base, verbs: [{ id: 'open', on: 'nothing', do: [{ say: 'x' }] }] }, /no kind carries the tag "nothing"/],
        [{ ...base, verbs: [{ id: 'open', on: 'box', do: [{ explode: true }] }] }, /an effect is set, give, take/],
        [{ ...base, verbs: [{ id: 'open', on: 'box', do: [{ give: 'diamond' }] }] }, /"diamond" is not one of kit\.items/],
        [{ ...base, verbs: [{ id: 'open', on: 'box', do: [{ spawn: 'dragon', at: '@target' }] }] }, /"dragon" is not one of kit\.kinds/],
        [{ ...base, verbs: [{ id: 'open', on: 'box', do: [{ set: '@target', state: 'open' }] }] }, /\{set: "@target"/],
        [{ ...base, verbs: [{ id: 'open', on: 'box', do: [{ moment: 'nope', on: '@target' }] }] }, /not one of the map's worldMomentDefinitions/],
        [{ ...base, verbs: [{ id: 'open', on: 'box', if: [{ magic: 1 }], do: [{ say: 'x' }] }] }, /a condition is targetState, has, lacks, state, near, things or score/],
        [{ ...base, verbs: [{ id: 'open', on: 'box', do: [{ after: 1, do: [{ after: 1, do: [{ after: 1, do: [{ after: 1, do: [{ after: 1, do: [{ say: 'deep' }] }] }] }] }] }] }] }, /nests at most 4 deep/],
        [{ ...base, goal: { text: 'nothing' } }, /needs score, states, items or lose/],
        [{ ...base, verbs: [] }, /at least one verb/],
    ];
    for (const [kit, pattern] of cases) assert.match(checkKit(kit, { mapEntityIds: ['box-1'] }).issues.join('\n'), pattern);
    const words = checkKit({ ...base, verbs: [{ id: 'open', on: 'box', do: [{ say: '${process.exit(1)} \x1b[2J <script>' }] }] }, { mapEntityIds: ['box-1'] });
    assert.equal(words.kit.verbs[0].do[0].say, '${process.exit(1)} [2J <script>', 'words are only words: control characters dropped, nothing evaluated');
});

// A completely different game, made from `base kit` by editing data only: a key, a door that blocks the way, a chest.
function keyAndChest() {
    const map = structuredClone(baseTemplate(ENGINE, 'kit').map);
    map.entities = [
        { definition: 'kit:key', id: 'key-1', position: { x: 160, y: 352 } },
        { definition: 'kit:door', id: 'door-1', position: { x: 336, y: 240 }, initialState: 'LOCKED' },
        { definition: 'kit:chest', id: 'chest-1', position: { x: 496, y: 240 }, initialState: 'SHUT' },
        { definition: 'kit:nettle', id: 'nettle-1', position: { x: 160, y: 160 } },
    ];
    // A wall with one gap the door fills.
    for (let y = 1; y < 13; y++) if (y !== 7) map.tiles[y][10] = 'wall';
    map.playerSpawn = { x: 224, y: 352 };
    map.worldMomentDefinitions = [];
    map.kit = {
        title: 'Key and Chest',
        kinds: {
            key: { shape: 'circle', size: 5, color: '#ffd700', tags: ['pickup'] },
            door: { shape: 'rect', size: 15, color: '#6b3e1e', states: { LOCKED: '#6b3e1e', OPEN: '#2a1a0a' }, solid: true },
            chest: { shape: 'rect', size: 10, color: '#8b5a2b', states: { SHUT: '#8b5a2b', OPEN: '#ffd27a' } },
            nettle: { shape: 'circle', size: 7, color: '#3e7a3e', tags: ['sting'] },
        },
        items: { key: 'an iron key' },
        verbs: [
            { id: 'pick-up', label: 'Pick up', on: 'pickup', do: [{ remove: '@target' }, { give: 'key' }, { say: 'An iron key.' }] },
            { id: 'unlock', label: 'Unlock', on: 'door', if: [{ targetState: 'LOCKED' }, { has: 'key' }], do: [{ set: '@target', state: 'OPEN' }, { solid: false }, { take: 'key' }, { score: 10 }, { say: 'The door swings open.' }], range: 40 },
            { id: 'open-chest', label: 'Open', on: 'chest', if: [{ targetState: 'SHUT' }], do: [{ set: '@target', state: 'OPEN' }, { score: 50 }, { win: 'Treasure!' }] },
            { id: 'touch', label: 'Touch', on: 'sting', do: [{ lose: 'Stung by the nettle.' }] },
        ],
        goal: { text: 'Open the chest behind the locked door.', states: [{ id: 'chest-1', state: 'OPEN' }] },
    };
    return map;
}

test('a different game from `base kit`: an agent saves it, enters it, and a solid door really blocks until unlocked', async () => {
    const creator = actorFrom({ label: 'Heron', tier: 'individual' });
    const saved = await saveCreation(ENGINE, { id: 'key-and-chest', title: 'Key and Chest', summary: 'Find the key, open the door, open the chest.', base: 'kit', map: keyAndChest(), creator });
    assert.equal(saved.ok, true, JSON.stringify(saved));
    assert.equal(saved.saved.area, 'play');
    assert.ok(saved.folder.startsWith(STORE));
    const bad = keyAndChest();
    bad.kit.verbs[0].do.push({ teleport: 'moon' });
    const refused = await saveCreation(ENGINE, { id: 'bad-game', title: 'Bad', summary: 'x', base: 'kit', map: bad, creator });
    assert.equal(refused.ok, false);
    assert.match(refused.issues.join('\n'), /kit: kit\.verbs\[0\]\.do\[3\]: an effect is set, give, take/);
    assert.match(publishCreation(ENGINE, 'key-and-chest', { by: 'Heron' }).error, /Play Kit game: it has no Home page yet/);
    const { creations } = await listCreations(ENGINE);
    assert.deepEqual(creations.filter((c) => c.id === 'key-and-chest').map((c) => [c.area, c.creator]), [['play', 'Heron']]);

    const dir = scratch();
    const s = open(dir);
    const entered = await s.enter('key-and-chest', { name: 'Finch' });
    assert.equal(entered.ok, true, JSON.stringify(entered));
    const door = s.play.world.getEntity('door-1');
    assert.equal(s.play.world.isWalkable(door.position.x, door.position.y, 'player'), false, 'the locked door is solid');
    const early = entered.look.entities.find((e) => e.id === 'door-1').actions.find((a) => a.id === 'kit:unlock');
    assert.equal(early.available, false);
    assert.match(early.reasons.join(), /you need key/);
    await s.command('do', ['key-1']);
    await s.command('wait', ['2']);
    assert.deepEqual(s.play.player.components.inventory.entries(), [['key', 1]]);
    await s.command('do', ['door-1']);
    await s.command('wait', ['3']);
    assert.equal(door.state, 'OPEN');
    assert.equal(s.play.world.isWalkable(door.position.x, door.position.y, 'player'), true, 'unlocking made it passable');
    await s.command('do', ['chest-1']);
    await s.command('wait', ['6']);
    const status = await s.command('status');
    assert.deepEqual([status.complete, status.outcome.won, status.outcome.score], [true, true, 60], status.status);
    assert.match(status.status, /Treasure!/);
    s.end('left');

    const unlucky = open(dir);
    await unlucky.enter('key-and-chest', { name: 'Wren' });
    await unlucky.command('do', ['nettle-1']);
    await unlucky.command('wait', ['3']);
    const lost = await unlucky.command('status');
    assert.deepEqual([lost.complete, lost.outcome.won], [true, false]);
    assert.match(lost.status, /Stung by the nettle\./);
    unlucky.end('left');
});

test('the real entry: `base kit` over lines, and an agent saves and plays a kit game over MCP', async () => {
    const dir = scratch();
    const run = (args, lines = []) => new Promise((resolve) => {
        const child = spawn(process.execPath, [ENTRY, ...args, '--lounge-dir', dir, '--engine-root', ENGINE], { stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, CYCLOPS_PLAY_SAVED_DIR: STORE } });
        let out = '';
        child.stdout.on('data', (chunk) => { out += chunk; });
        child.stdin.end(lines.join('\n') + (lines.length ? '\n' : ''));
        child.on('close', (code) => resolve({ code, out }));
    });
    const base = JSON.parse((await run(['base', 'kit', '--json'])).out);
    assert.equal(base.base, 'kit');
    assert.deepEqual(base.areas, ['play']);
    assert.ok(base.map.kit.verbs.length >= 4);
    const games = await run(['games']);
    assert.match(games.out, /PLAY — arcade games[\s\S]*moth-lantern — Moth Lantern/);
    assert.match(games.out, /`base kit` \(any game, made of data\)/);
    const map = keyAndChest();
    map.kit.title = 'Over MCP';
    const mcp = await run(['--mcp'], [
        JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't' } } }),
        JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'lounge_save', arguments: { id: 'mcp-keys', title: 'MCP Keys', summary: 'Made over MCP.', base: 'kit', map } } }),
        JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'lounge_enter', arguments: { creation: 'mcp-keys', name: 'Wisp' } } }),
        JSON.stringify({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'lounge_do', arguments: { entity: 'key-1' } } }),
        JSON.stringify({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'lounge_wait', arguments: { seconds: 2 } } }),
    ]);
    const replies = Object.fromEntries(mcp.out.trim().split('\n').map((l) => JSON.parse(l)).map((r) => [r.id, r]));
    assert.equal(replies[2].result.isError, false, JSON.stringify(replies[2]));
    assert.equal(replies[3].result.structuredContent.creation.title, 'MCP Keys');
    assert.ok(replies[5].result.structuredContent.happened.some((h) => h.event === 'kit:say' && h.text === 'An iron key.'), JSON.stringify(replies[5].result.structuredContent.happened));
    assert.match(replies[5].result.content[0].text, /“An iron key\.”/);
    assert.equal(existsSync(join(ENGINE, 'src', 'content', 'saved', 'mcp-keys')), false, 'nothing lands in the engine tree');
    assert.ok(readFileSync(join(STORE, 'mcp-keys', 'map.json'), 'utf8').includes('"kit"'));
});
