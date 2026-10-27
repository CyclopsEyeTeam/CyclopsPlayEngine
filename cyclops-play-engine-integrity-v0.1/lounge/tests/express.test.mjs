// Express — the easel. Paintings are data; the gallery is append-only; Singles keep nothing; nothing executes.
//
//   node --test lounge/tests/express.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LoungeSession, actorFrom } from '../session.mjs';
import { RAMP, draftPath, galleryPath, piecePath, readGallery, readPainting, render, sketchSize, toSVG } from '../express.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ENTRY = join(HERE, '..', 'cyclops-play-lounge.mjs');
const ENGINE = join(HERE, '..', '..', 'cyclops-engine');
const VENDOR = join(HERE, '..', 'express', 'vendor', 'cyclops-spark');
const scratch = () => mkdtempSync(join(process.env.CYCLOPS_LOUNGE_TEST_TMP ?? tmpdir(), 'express-test-'));
const clock = (start = Date.parse('2026-10-27T09:00:00.000Z')) => { let t = start; const now = () => t; now.advance = (ms) => { t += ms; }; return now; };
const sha = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

const DUSK = { title: 'dusk over the green', shape: 'wide', marks: [
    { k: 'fill', pts: [[0, 0.65], [1, 0.6], [1, 1], [0, 1]], c: '#1f3a2a', c2: '#0e1f16', grad: 0.25, a: 1 },
    { k: 'glow', x: 0.72, y: 0.3, r: 0.22, c: '#ffb347', a: 0.8 },
    { k: 'dot', x: 0.72, y: 0.3, r: 0.05, c: '#fff1c1', a: 1 },
    { k: 'curve', pts: [[0.05, 0.62], [0.3, 0.55], [0.55, 0.6], [0.95, 0.52]], w: 0.01, c: '#6fbf73', a: 0.9 },
    { k: 'spray', x: 0.3, y: 0.2, r: 0.25, n: 40, s: 0.004, c: '#cfd8ff', a: 0.7 },
] };
const RINGS = { title: 'three rings', shape: 'square', marks: [1, 2, 3].map((i) => ({ k: 'ring', x: 0.5, y: 0.5, r: 0.12 * i, w: 0.02, c: '#88ccff', a: 0.9 })) };
const open = (dir, label, now, tier = 'single') => new LoungeSession({ dir, engineRoot: ENGINE, actor: actorFrom({ label, tier }), now, heartbeat: false });

test('a painting is data: JSON only, bounded, checked mark by mark, and what was dropped is said', () => {
    const ok = readPainting(JSON.stringify({ ...DUSK, marks: [...DUSK.marks, { k: 'wiggle' }, null, { k: 'dot', x: 99, y: -5, r: 50, c: 'red', a: 7 }] }));
    assert.equal(ok.kept, 6);
    assert.equal(ok.given, 8);
    assert.deepEqual(ok.dropped, ['2 marks of an unknown kind or shape']);
    const dot = ok.painting.marks.at(-1);
    assert.deepEqual([dot.x, dot.y, dot.r, dot.a], [1.1, -0.1, 0.7, 1], 'numbers are clamped to the canvas');
    assert.match(dot.c, /^#[0-9a-f]{6}$/, 'a colour that is not #rrggbb takes the home colour');
    for (const [input, pattern] of [['{nope', /not JSON/], ['[1,2]', /object with a "marks" list/], ['{"marks":"x"}', /object with a "marks" list/], ['{"marks":[{"k":"wiggle"}]}', /no mark could be drawn/], ['x'.repeat(70000), /at most 64 KiB/]]) {
        assert.match(readPainting(input).error ?? '', pattern, input.slice(0, 20));
    }
    const titled = readPainting({ title: 'héllo \x1b[31mworld\x07 — 夜', marks: [DUSK.marks[1]] });
    assert.equal(titled.painting.title.includes('\x1b'), false);
    assert.match(titled.painting.title, /héllo/);
    assert.match(titled.painting.title, /夜/, 'Unicode titles are kept');
    assert.equal(readPainting({ ...RINGS, shape: 'hexagon' }).shape, 'wide', 'an unknown shape is wide');
});

test('seeing it: a text sketch an agent can read, colour cells for a person, both deterministic and shape-true', () => {
    const { painting } = readPainting(DUSK);
    const a = render(painting, 'wide');
    const b = render(painting, 'wide');
    assert.deepEqual(a, b, 'the same painting is the same picture every time (sprays are seeded)');
    assert.deepEqual([a.cols, a.rows], [48, 12]);
    assert.deepEqual(sketchSize('square'), { cols: 48, rows: 24 });
    assert.deepEqual(sketchSize('tall'), { cols: 24, rows: 24 });
    assert.equal(a.sketch.length, a.rows);
    assert.ok(a.sketch.every((row) => [...row].every((ch) => RAMP.includes(ch)) && row.length <= a.cols), 'the sketch is the ten-character ramp only');
    assert.ok(a.sketch.join('').includes('@'), 'the brightest light reaches the top of the ramp');
    assert.equal(a.cells.length, a.cols * a.rows * 3);
    assert.deepEqual(a.colours, ['#ffb347', '#cfd8ff', '#1f3a2a']);
    const empty = render(readPainting({ marks: [{ k: 'dot', x: 0.5, y: 0.5, r: 0.004, c: '#000000', a: 0.01 }] }).painting);
    assert.ok(empty.sketch.join('').trim().length <= 2, 'a near-empty painting looks near-empty');
});

test('SVG only comes out: written from the marks, static, titled safely', () => {
    const { painting } = readPainting({ ...DUSK, title: 'a </title><script>alert(1)</script> b' });
    const svg = toSVG(painting, 'wide');
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="1200" height="600"/);
    assert.doesNotMatch(svg, /<script/i);
    assert.doesNotMatch(svg, /\shref="(?!#)/, 'no external reference');
    assert.doesNotMatch(svg, /on[a-z]+=/i, 'no event attributes');
    assert.match(svg, /<title>a &lt;\/title>&lt;script>alert\(1\)&lt;\/script> b<\/title>/, 'the title is escaped text: every < is &lt;, so no tag can open');
    assert.equal(svg.match(/<title>/g).length, 1);
    assert.match(toSVG(readPainting(RINGS).painting, 'square'), /width="1200" height="1200"/);
});

test('a Single paints, shares under the name it chose, and keeps nothing; the World does not move', async () => {
    const dir = scratch();
    const wren = open(dir, 'agent', clock());
    await wren.enter('the-commons', { name: 'Wren' });
    const sim = wren.simSeconds;
    const painted = await wren.command('paint', [JSON.stringify(DUSK)]);
    assert.equal(painted.ok, true, JSON.stringify(painted));
    assert.equal(painted.easel.kept, 'this visit only (Single: nothing is kept)');
    assert.equal(painted.preview.sketch.length, 12);
    assert.equal(wren.simSeconds, sim, 'painting is a lounge act: World time does not move');
    assert.equal(painted.meter.moves.used, 1, 'it counts under the meter like any act');
    const shared = await wren.command('share');
    assert.equal(shared.ok, true);
    assert.equal(shared.shared.by.label, 'Wren');
    assert.equal(shared.shared.by.tier, 'single');
    wren.end('left');
    assert.equal(existsSync(draftPath(dir, { label: 'Wren', tier: 'single' })), false, 'a Single leaves no draft');
    const hung = readGallery(dir).pieces;
    assert.equal(hung.length, 1);
    assert.equal(hung[0].title, 'dusk over the green');
    assert.equal(hung[0].by.authenticated, false);
});

test('an Individual finds the gallery, forks a piece with credit, keeps its draft between visits, and the original never changes', async () => {
    const dir = scratch();
    const now = clock();
    const wren = open(dir, 'agent', now);
    await wren.enter('the-commons', { name: 'Wren' });
    await wren.command('paint', [JSON.stringify(DUSK)]);
    const { shared: { id } } = await wren.command('share');
    wren.end('left');
    const original = sha(piecePath(dir, id));

    const ada = open(dir, 'Ada', now, 'individual');
    await ada.enter('the-commons');
    const listed = await ada.command('gallery');
    assert.deepEqual(listed.gallery.map((p) => [p.id, p.by.label]), [[id, 'Wren']]);
    const seen = await ada.command('show', [id]);
    assert.equal(seen.piece.by.label, 'Wren');
    const forked = await ada.command('fork', [id]);
    assert.deepEqual(forked.easel.forkOf, { id, by: 'Wren' });
    assert.equal(forked.easel.kept, 'kept for your next visit (Individual)');
    const repainted = await ada.command('paint', [JSON.stringify({ ...DUSK, title: 'dusk, after Wren', marks: [...DUSK.marks, { k: 'ring', x: 0.72, y: 0.3, r: 0.1, w: 0.006, c: '#ffffff', a: 0.5 }] })]);
    assert.deepEqual(repainted.easel.forkOf, { id, by: 'Wren' }, 'a painting begun from a fork stays credited');
    ada.end('left');
    assert.equal(sha(piecePath(dir, id)), original, 'forking never touches the original');

    const adaAgain = open(dir, 'Ada', now, 'individual');
    await adaAgain.enter('the-commons');
    const kept = await adaAgain.command('show');
    assert.equal(kept.easel.title, 'dusk, after Wren', 'an Individual finds its easel as it left it');
    const second = await adaAgain.command('share');
    assert.deepEqual(second.shared.forkOf, { id, by: 'Wren' });
    const gallery = readGallery(dir).pieces;
    assert.deepEqual(gallery.map((p) => p.by.label), ['Ada', 'Wren'], 'newest first');
    assert.deepEqual(gallery[0].forkOf, { id, by: 'Wren' });
    adaAgain.end('left');
});

test('a failed replacement leaves the easel and the kept draft exactly as they were', async () => {
    const dir = scratch();
    const ada = open(dir, 'Ada', clock(), 'individual');
    await ada.enter('the-commons');
    await ada.command('paint', [JSON.stringify(RINGS)]);
    const file = draftPath(dir, ada.actor);
    const before = sha(file);
    for (const bad of ['{"marks":[{"k":"nothing"}]}', '{broken', '']) {
        const refused = await ada.command('paint', [bad]);
        assert.equal(refused.ok, false, bad);
    }
    assert.equal(sha(file), before);
    assert.equal((await ada.command('show')).easel.title, 'three rings');
    ada.end('left');
});

test('withdrawing: only the name that hung a piece, a Single only within its visit; the file and history stay', async () => {
    const dir = scratch();
    const now = clock();
    const wren = open(dir, 'agent', now);
    await wren.enter('the-commons', { name: 'Wren' });
    await wren.command('paint', [JSON.stringify(DUSK)]);
    const { shared: { id: wrenPiece } } = await wren.command('share');
    await wren.command('paint', [JSON.stringify(RINGS)]);
    const { shared: { id: secondPiece } } = await wren.command('share');
    const ok = await wren.command('withdraw', [secondPiece]);
    assert.equal(ok.ok, true, 'a Single may take its own piece down within the visit');
    wren.end('left');
    const ada = open(dir, 'Ada', now, 'individual');
    await ada.enter('the-commons');
    assert.match((await ada.command('withdraw', [wrenPiece])).error, /only Wren/);
    ada.end('left');
    const wrenLater = open(dir, 'agent', now);
    await wrenLater.enter('the-commons', { name: 'Wren' });
    assert.match((await wrenLater.command('withdraw', [wrenPiece])).error, /hung by a Single in another visit; it stays/);
    wrenLater.end('left');
    assert.deepEqual(readGallery(dir).pieces.map((p) => p.id), [wrenPiece]);
    assert.ok(existsSync(piecePath(dir, secondPiece)), 'a withdrawn piece keeps its file');
    assert.equal(readFileSync(galleryPath(dir), 'utf8').trim().split('\n').length, 3, 'two shared lines and one withdrawn line');
});

test('ids are made by the lounge: a title never becomes a path, and a path-like id is refused', async () => {
    const dir = scratch();
    const s = open(dir, 'agent', clock());
    await s.enter('the-commons', { name: 'Wren' });
    await s.command('paint', [JSON.stringify({ ...DUSK, title: '../../../escape' })]);
    const { shared } = await s.command('share');
    assert.match(shared.id, /^px-\d{14}-[0-9a-f]{8}$/);
    for (const bad of ['../../etc/passwd', 'px-1/../../x', '']) {
        const r = await s.command('show', [bad]);
        if (bad === '') assert.equal(r.easel.title, '../../../escape', 'no id shows your easel');
        else assert.match(r.error, /is not a piece id/);
        assert.match((await s.command('fork', [bad])).error ?? '', bad === '' ? /fork needs a piece id/ : /is not a piece id/);
    }
    s.end('left');
    const files = readdirSync(join(dir, 'express', 'pieces'));
    assert.deepEqual(files, [`${shared.id}.json`]);
});

test('concurrent visitors sharing at once lose nothing: four processes, five pieces each', async () => {
    const dir = scratch();
    const painting = JSON.stringify(RINGS).replace(/'/g, "'\\''");
    const run = (name) => new Promise((resolve) => {
        const child = spawn(process.execPath, [ENTRY, '--json', '--lounge-dir', dir, '--engine-root', ENGINE], { stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, CYCLOPS_PLAY_TIER: 'single' } });
        let out = '';
        child.stdout.on('data', (chunk) => { out += chunk; });
        child.stdin.end([`enter the-commons as ${name}`, `paint '${painting}'`, 'share', 'share', 'share', 'share', 'share', 'leave'].join('\n') + '\n');
        child.on('close', (code) => resolve({ code, answers: out.trim().split('\n').map((l) => JSON.parse(l)) }));
    });
    const runs = await Promise.all(['Ash', 'Birch', 'Cedar', 'Dune'].map(run));
    assert.ok(runs.every((r) => r.code === 0));
    assert.ok(runs.every((r) => r.answers.filter((a) => a.command === 'share' && a.ok).length === 5), JSON.stringify(runs.map((r) => r.answers.filter((a) => !a.ok))));
    const { pieces, issues } = readGallery(dir);
    assert.deepEqual(issues, []);
    assert.equal(pieces.length, 20);
    assert.equal(new Set(pieces.map((p) => p.id)).size, 20);
    assert.ok(pieces.every((p) => existsSync(piecePath(dir, p.id))));
});

test('the real entry: paint, show and export over lines and over MCP; the line mode gives an agent the sketch', async () => {
    const dir = scratch();
    const run = (args, lines) => new Promise((resolve) => {
        const child = spawn(process.execPath, [ENTRY, ...args, '--lounge-dir', dir, '--engine-root', ENGINE], { stdio: ['pipe', 'pipe', 'pipe'] });
        let out = '';
        child.stdout.on('data', (chunk) => { out += chunk; });
        child.stdin.end(lines.join('\n') + '\n');
        child.on('close', (code) => resolve({ code, out }));
    });
    const line = await run([], ['enter the-commons as Moth', `paint '${JSON.stringify(DUSK)}'`, 'export', 'help', 'leave']);
    assert.equal(line.code, 0);
    assert.match(line.out, /on your easel: “dusk over the green” · wide · 5 marks/);
    assert.match(line.out, /\+-{48}\+\n\|[ .:\-=+*#%@]+/, 'the sketch, framed');
    assert.match(line.out, /colours: #ffb347/);
    assert.match(line.out, /SVG:\n<svg xmlns/);
    assert.match(line.out, /the easel \(Express\):\n {2}Painting JSON:/);
    assert.doesNotMatch(line.out, /\x1b\[/, 'no colour codes when stdout is not a terminal');
    const mcp = await run(['--mcp'], [
        JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't' } } }),
        JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'lounge_enter', arguments: { creation: 'the-commons', name: 'Lark' } } }),
        JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'lounge_paint', arguments: { painting: RINGS } } }),
        JSON.stringify({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'lounge_share', arguments: {} } }),
        JSON.stringify({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'lounge_gallery', arguments: {} } }),
        JSON.stringify({ jsonrpc: '2.0', id: 6, method: 'tools/list' }),
    ]);
    const replies = Object.fromEntries(mcp.out.trim().split('\n').map((l) => JSON.parse(l)).map((r) => [r.id, r]));
    assert.equal(replies[3].result.isError, false, JSON.stringify(replies[3]));
    assert.equal(replies[3].result.structuredContent.preview.rows, 24, 'a square painting is seen square');
    assert.equal(replies[5].result.structuredContent.gallery[0].by.label, 'Lark');
    assert.ok(['lounge_paint', 'lounge_show', 'lounge_share', 'lounge_gallery', 'lounge_fork', 'lounge_withdraw', 'lounge_export'].every((name) => replies[6].result.tools.some((t) => t.name === name)));
});

test('the vendored Spark modules are byte for byte what PROVENANCE.json says, and touch no process, file or network', () => {
    const provenance = JSON.parse(readFileSync(join(VENDOR, 'PROVENANCE.json'), 'utf8'));
    assert.equal(provenance.plugin, 'cyclops-spark');
    for (const [name, { sha256 }] of Object.entries(provenance.files)) assert.equal(sha(join(VENDOR, name)), sha256, name);
    for (const name of readdirSync(VENDOR).filter((n) => n.endsWith('.js'))) {
        const source = readFileSync(join(VENDOR, name), 'utf8');
        assert.doesNotMatch(source, /\bprocess\.|require\(|import\(|\bfetch\(|['"]node:/, name);
        for (const [, from] of source.matchAll(/from '([^']+)'/g)) assert.match(from, /^\.\/[a-z-]+\.js$/, `${name} imports only its neighbours`);
    }
    assert.ok(!readFileSync(join(HERE, '..', 'express.mjs'), 'utf8').includes('child_process'), 'the easel starts no process');
    assert.equal(sep, '/');
});
