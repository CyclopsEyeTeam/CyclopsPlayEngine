// Canvas: draw together. One shared 6×5 canvas at a two-seat table; seats take turns painting one cell
// (`paint 3 2 #`), and win together when the canvas matches the goal picture the seed dealt. Nobody
// loses: a forfeit just leaves the canvas unfinished, keeping what was made. Repainting and erasing
// (`.`) are allowed — it is drawing, not territory. Alone it is an open canvas toward the same goal.
//
// The canvas is the World's, like the board games': one kit pixel per cell, its state an ink, drawn by
// the text view from the kind's glyphs. The goal is derived from the seed alone, so every seat replaying
// the same seed paints toward the same picture and the digests agree.
import { createHash, randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { utcDay } from '../boards.mjs';

const COLS = 6;
const ROWS = 5;
// Reading order, top row first. Columns 1 (left) to 6, rows 1 (top) to 5.
const CELLS = [];
for (let r = 1; r <= ROWS; r++) for (let c = 1; c <= COLS; c++) CELLS.push({ id: `cell-${c}-${r}`, label: `${c}-${r}`, col: c, row: r });

const INKS = Object.freeze({ '#': 'BLOCK', '*': 'STAR', 'o': 'RING', '+': 'CROSS', '.': 'EMPTY' });
const GLYPH_OF_STATE = Object.freeze(Object.fromEntries(Object.entries(INKS).map(([glyph, state]) => [state, glyph])));

// The goal pictures: 5 rows of 6 inks. Small enough to finish together, big enough to need both painters.
export const STAMPS = Object.freeze([
    { name: 'heart', rows: ['.#..#.', '######', '######', '.####.', '..##..'] },
    { name: 'star', rows: ['..**..', '..**..', '******', '.****.', '.*..*.'] },
    { name: 'house', rows: ['..##..', '.####.', '######', '.#oo#.', '.#++#.'] },
    { name: 'boat', rows: ['..#...', '..##..', '..###.', '######', '.oooo.'] },
    { name: 'cat', rows: ['#....#', '##..##', '######', '#o##o#', '.####.'] },
    { name: 'flower', rows: ['.*.*..', '.***..', '..+...', '.+++..', '..+...'] },
]);

const RULES = Object.freeze({ cols: COLS, rows: ROWS, inks: Object.keys(INKS) });
const otherSeat = (seat) => (seat === 1 ? 2 : 1);

const firstSeatOf = (loaded) => (loaded.playKit.makeRng(loaded.seed.value, 'first')() < 0.5 ? 1 : 2);
const stampOf = (loaded) => STAMPS[Math.floor(loaded.playKit.makeRng(loaded.seed.value, 'canvas-goal')() * STAMPS.length)];
const statesOf = (loaded) => CELLS.map((cell) => loaded.play.world.getEntity(cell.id)?.state ?? 'EMPTY');
const matchingOf = (loaded) => statesOf(loaded).filter((state, i) => state === loaded.target[i]).length;

function turnOf(loaded) {
    if (loaded.over) return null;
    return loaded.played.length % 2 === 0 ? loaded.first : otherSeat(loaded.first);
}

function readPaint(loaded, args) {
    const col = Number(args?.[0]);
    const row = Number(args?.[1]);
    const ink = String(args?.[2] ?? '');
    if (!Number.isInteger(col) || col < 1 || col > COLS || !Number.isInteger(row) || row < 1 || row > ROWS) {
        return { error: `paint <col> <row> <ink>: a column 1 to ${COLS} and a row 1 to ${ROWS}, like \`paint 3 2 #\`` };
    }
    if (!(ink in INKS)) return { error: "paint <col> <row> <ink>: an ink `#`, `*`, `o` or `+` — or `.` to erase" };
    const index = (row - 1) * COLS + (col - 1);
    if (statesOf(loaded)[index] === INKS[ink]) return { error: `${col}-${row} is already ${ink === '.' ? 'blank' : ink}` };
    return { index, col, row, ink };
}

function applyPaint(session, loaded, seat, args) {
    const { index, col, row, ink } = readPaint(loaded, args);
    const cell = CELLS[index];
    loaded.play.engine.effectSystem.apply(
        loaded.playKit.compileEffects([{ set: cell.id, state: INKS[ink] }], { actor: loaded.play.player, target: null, world: loaded.play.world, kit: loaded.kit }),
    );
    for (let i = 0; i < 3; i++) session.step();
    const move = {
        n: loaded.played.length + 1, seat, by: loaded.names[seat], cell: cell.id, ink,
        line: ink === '.' ? `${loaded.names[seat]} erases ${col}-${row}` : `${loaded.names[seat]} paints ${ink} at ${col}-${row}`,
    };
    loaded.played.push(move);
    if (!loaded.over && matchingOf(loaded) === CELLS.length) {
        loaded.over = { winner: null, text: `Finished together: the ${loaded.stamp.name} is complete in ${loaded.played.length} paints.` };
    }
    return move;
}

async function load({ engineImport, engineRoot, session = null, seed = null }) {
    await engineImport('src/content/entities.js');
    const [playKit, { buildWorldFromMapData, serializeWorld }] = await Promise.all([
        engineImport('src/content/playKit.js'),
        engineImport('src/content/MapSerializer.js?v=geometry-maps-1'),
    ]);
    const mapFile = join(engineRoot, 'src/content/seed/canvas.map.json');
    const map = JSON.parse(readFileSync(mapFile, 'utf8'));
    const { kit, issues } = playKit.checkKit(map.kit, { mapEntityIds: map.entities.map((e) => e.id), momentIds: (map.worldMomentDefinitions ?? []).map((d) => d.id), verbsRequired: false });
    if (!kit) throw new Error(`Canvas cannot be played: ${issues.join('; ')}`);
    playKit.registerKitKinds(kit);
    const day = utcDay(session?.now?.() ?? Date.now());
    const chosen = seed === 'daily' ? { value: playKit.dailySeed(day), daily: day, how: `the daily seed for ${day} (UTC)` }
        : seed !== null ? { value: seed, daily: null, how: 'the seed given' }
        : { value: randomInt(0, 2 ** 31), daily: null, how: 'chosen at random' };
    const { world: authoredWorld } = buildWorldFromMapData(map);
    const rules = createHash('sha256').update(JSON.stringify({ kit, RULES }, (key, value) => (key === 'glyph' ? undefined : value))).digest('hex').slice(0, 12);
    const label = session?.actor?.label ?? 'you';
    const loaded = {
        authoredMap: map, authoredWorld, authoredBytes: () => JSON.stringify(serializeWorld(authoredWorld)), mapFile,
        kit, playKit, seed: chosen, rules,
        mode: 'practice', first: 1, names: { 1: label, 2: label }, seated: new Set([1, 2]),
        played: [], over: null, play: null, session: null, stamp: null, target: null,
    };
    loaded.stamp = stampOf(loaded);
    loaded.target = loaded.stamp.rows.flatMap((row) => [...row].map((glyph) => INKS[glyph]));
    return loaded;
}

const commands = {
    paint(session, args) {
        const loaded = session.loaded;
        if (loaded.over) return { ok: false, error: `the canvas is finished: ${loaded.over.text}` };
        const read = readPaint(loaded, args);
        if (read.error) return { ok: false, error: read.error };
        const move = applyPaint(session, loaded, turnOf(loaded), args);
        return { ok: true, move, said: move.line, view: session.view() };
    },
};

const table = {
    seats: 2,
    moves: ['paint'],
    hint: '`paint <col> <row> <ink>` (like paint 3 2 #)',
    begin(loaded, names) { loaded.mode = 'table'; loaded.first = firstSeatOf(loaded); loaded.seated = new Set(Object.keys(names).map(Number)); loaded.names = { 1: names[1] ?? 'seat 1', 2: names[2] ?? 'seat 2' }; },
    name(loaded, seat, label) { loaded.names[seat] = label; loaded.seated.add(seat); },
    turn: turnOf,
    check(loaded, seat, command, args) { return command !== 'paint' ? `${command} is not a move here` : readPaint(loaded, args).error ?? null; },
    apply(session, seat, command, args) { const move = applyPaint(session, session.loaded, seat, args); return { move, said: move.line }; },
    forfeit(loaded, seat, why) { if (!loaded.over) loaded.over = { winner: null, text: `Left unfinished: ${loaded.names[seat]} ${why}; the canvas keeps what you made together (${matchingOf(loaded)}/${CELLS.length} cells right).` }; },
    result: (loaded) => loaded.over,
    state: (loaded) => ({ moves: loaded.played.length, over: loaded.over }),
};

function welcome(loaded) {
    if (loaded.mode === 'table') {
        const first = loaded.first;
        const who = loaded.seated.has(first) ? loaded.names[first] : 'whoever joins';
        return [`At a table: ${who} (seat ${first}, chosen by the seed) paints first, then turn by turn. Together, match the goal — the ${loaded.stamp.name} shown over the canvas. Nobody loses; the picture is the point.`];
    }
    return [`An open canvas: paint toward the goal — the ${loaded.stamp.name} shown over the canvas — at your own pace. For a fellow painter, open a table: \`table open canvas\`.`];
}

function status(play, loaded) {
    const matching = matchingOf(loaded);
    const parts = [loaded.mode === 'practice' ? 'Canvas (open canvas)' : 'Canvas', `the ${loaded.stamp.name}`, `${matching}/${CELLS.length} cells right`, `paint ${loaded.played.length}`];
    if (loaded.over) parts.push(loaded.over.text);
    else if (loaded.mode !== 'practice') parts.push(`${loaded.names[turnOf(loaded)]} to paint`);
    const complete = Boolean(loaded.over);
    return {
        line: parts.join(' · '), complete,
        outcome: { complete, mode: loaded.mode, moves: loaded.played.length, matching, cells: CELLS.length, stamp: loaded.stamp.name, winner: null, ended: loaded.over?.text ?? null, seed: loaded.seed.value, daily: loaded.seed.daily },
    };
}

function viewHeader(loaded) {
    const next = turnOf(loaded);
    const waiting = loaded.mode === 'table' && loaded.seated.size < 2;
    const turn = loaded.over ? loaded.over.text
        : waiting ? 'waiting for a fellow painter'
        : loaded.mode === 'practice' ? 'paint away — the canvas is yours'
        : `${loaded.names[next]} to paint · painting together`;
    const lines = [turn];
    const last = loaded.played.at(-1);
    if (last) lines.push(`last: ${last.line}`);
    lines.push(`goal — the ${loaded.stamp.name} · ${matchingOf(loaded)}/${CELLS.length} cells right:`);
    for (const row of loaded.stamp.rows) lines.push(` ${row}`);
    return lines;
}

export const id = 'canvas';
export const title = 'Canvas';
export const area = 'play';
export const summary = 'Draw together: take turns painting one cell of a shared 6×5 canvas (`paint 3 2 #`) to match the goal picture the seed dealt. At a table two painters win together; alone, an open canvas toward the same goal.';
export const loungeOnly = true;
export const kit = true;
export { RULES, load, commands, table, welcome, status, viewHeader };
export const reportsEvent = () => false;
export function afterStart(play, loaded, session) { loaded.play = play; loaded.session = session; }
export const help = [
    summary,
    '`paint <col> <row> <ink>`. Columns 1 (left) to 6, rows 1 (top) to 5. Inks: `#`, `*`, `o`, `+`; `.` erases. Repainting a cell is allowed; painting what is already there is refused.',
    '`view` draws the canvas under its goal picture, with how many cells already match. Match every cell to finish — together at a table (`table open canvas`, `table join <id>`), or alone on the open canvas.',
];
export const view = { cellW: 32, cellH: 32 };
// The canvas sits in tiles (1..6, 1..5) of a 7×6 map; row and column 0 carry its coordinates.
export function drawView(grid) {
    const dim = '#8a8f98';
    '123456'.split('').forEach((digit, i) => grid.put(1 + i, 0, digit, dim));
    '12345'.split('').forEach((digit, i) => grid.put(0, 1 + i, digit, dim));
}
