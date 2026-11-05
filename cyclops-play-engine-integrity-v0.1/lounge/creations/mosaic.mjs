// Mosaic: call-and-response mirror drawing on a shared 6×5 stained-glass window. One painter calls a tile
// (`paint 2 1 *`) on any empty left/right pair; the other painter mirrors it across the centre axis at column
// `7 - col` (`paint 5 1 *`), and then calls the next pair. After six mirrored pairs (12 tiles, 6 moves by each
// seat), both painters finish the symmetric mosaic together. Nobody loses; a forfeit leaves the window unfinished.
import { createHash, randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { utcDay } from '../boards.mjs';

const COLS = 6;
const ROWS = 5;
export const TARGET_PAIRS = 6;
const CELLS = [];
for (let r = 1; r <= ROWS; r++) for (let c = 1; c <= COLS; c++) CELLS.push({ id: `cell-${c}-${r}`, label: `${c}-${r}`, col: c, row: r });

const INKS = Object.freeze({ '#': 'BLOCK', '*': 'STAR', 'o': 'RING', '+': 'CROSS' });
const mirrorColOf = (col) => COLS + 1 - col;
const indexOf = (col, row) => (row - 1) * COLS + (col - 1);

export const THEMES = Object.freeze([
    'the rose window',
    'the twin moths',
    'the temple gate',
    'the frost crystal',
    'the owl mask',
    'the sunburst shield',
]);

const RULES = Object.freeze({ cols: COLS, rows: ROWS, targetPairs: TARGET_PAIRS, inks: Object.keys(INKS) });
const otherSeat = (seat) => (seat === 1 ? 2 : 1);

const firstSeatOf = (loaded) => (loaded.playKit.makeRng(loaded.seed.value, 'first')() < 0.5 ? 1 : 2);
const themeOf = (loaded) => THEMES[Math.floor(loaded.playKit.makeRng(loaded.seed.value, 'mosaic-theme')() * THEMES.length)];
const stateAt = (loaded, col, row) => loaded.play.world.getEntity(CELLS[indexOf(col, row)].id)?.state ?? 'EMPTY';

// Move 0 (call 1) -> first; Move 1 (mirror 1) & Move 2 (call 2) -> other; Move 3 (mirror 2) & Move 4 (call 3) -> first; ...
function turnOf(loaded) {
    if (loaded.over) return null;
    return Math.floor((loaded.played.length + 1) / 2) % 2 === 0 ? loaded.first : otherSeat(loaded.first);
}

function readPaint(loaded, args) {
    const col = Number(args?.[0]);
    const row = Number(args?.[1]);
    const ink = String(args?.[2] ?? '');
    if (!Number.isInteger(col) || col < 1 || col > COLS || !Number.isInteger(row) || row < 1 || row > ROWS) {
        return { error: `paint <col> <row> <ink>: a column 1 to ${COLS} and a row 1 to ${ROWS}, like \`paint 2 1 *\`` };
    }
    if (!(ink in INKS)) return { error: "paint <col> <row> <ink>: a tile ink `#`, `*`, `o` or `+`" };
    if (loaded.pending) {
        const p = loaded.pending;
        if (col !== p.mirrorCol || row !== p.row || ink !== p.ink) {
            return { error: `mirror the open call at ${p.col}-${p.row} first: \`paint ${p.mirrorCol} ${p.row} ${p.ink}\`` };
        }
        return { col, row, ink, kind: 'mirror' };
    }
    const mirrorCol = mirrorColOf(col);
    if (stateAt(loaded, col, row) !== 'EMPTY' || stateAt(loaded, mirrorCol, row) !== 'EMPTY') {
        return { error: `pair ${col}-${row} / ${mirrorCol}-${row} already holds a tile; call an empty pair` };
    }
    return { col, row, mirrorCol, ink, kind: 'call' };
}

function applyPaint(session, loaded, seat, args) {
    const { col, row, mirrorCol, ink, kind } = readPaint(loaded, args);
    const cell = CELLS[indexOf(col, row)];
    loaded.play.engine.effectSystem.apply(
        loaded.playKit.compileEffects([{ set: cell.id, state: INKS[ink] }], { actor: loaded.play.player, target: null, world: loaded.play.world, kit: loaded.kit }),
    );
    for (let i = 0; i < 3; i++) session.step();
    let line;
    if (kind === 'call') {
        loaded.pending = { col, row, mirrorCol, ink };
        line = `${loaded.names[seat]} calls ${ink} at ${col}-${row} (mirror at ${mirrorCol}-${row})`;
    } else {
        loaded.pending = null;
        loaded.pairs += 1;
        line = `${loaded.names[seat]} mirrors ${ink} at ${col}-${row} (${loaded.pairs}/${TARGET_PAIRS} pairs)`;
    }
    const move = { n: loaded.played.length + 1, seat, by: loaded.names[seat], kind, cell: cell.id, ink, line };
    loaded.played.push(move);
    if (!loaded.over && loaded.pairs >= TARGET_PAIRS) {
        loaded.over = { winner: null, text: `Finished together: ${loaded.theme} is complete in ${loaded.played.length} tiles (${TARGET_PAIRS} mirrored pairs).` };
    }
    return move;
}

async function load({ engineImport, engineRoot, session = null, seed = null }) {
    await engineImport('src/content/entities.js');
    const [playKit, { buildWorldFromMapData, serializeWorld }] = await Promise.all([
        engineImport('src/content/playKit.js'),
        engineImport('src/content/MapSerializer.js?v=geometry-maps-1'),
    ]);
    const mapFile = join(engineRoot, 'src/content/seed/mosaic.map.json');
    const map = JSON.parse(readFileSync(mapFile, 'utf8'));
    const { kit, issues } = playKit.checkKit(map.kit, { mapEntityIds: map.entities.map((e) => e.id), momentIds: (map.worldMomentDefinitions ?? []).map((d) => d.id), verbsRequired: false });
    if (!kit) throw new Error(`Mosaic cannot be played: ${issues.join('; ')}`);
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
        pairs: 0, pending: null, played: [], over: null, play: null, session: null, theme: null,
    };
    loaded.theme = themeOf(loaded);
    return loaded;
}

const commands = {
    paint(session, args) {
        const loaded = session.loaded;
        if (loaded.over) return { ok: false, error: `the mosaic is finished: ${loaded.over.text}` };
        const read = readPaint(loaded, args);
        if (read.error) return { ok: false, error: read.error };
        const move = applyPaint(session, loaded, turnOf(loaded), args);
        return { ok: true, move, said: move.line, view: session.view() };
    },
};

const table = {
    seats: 2,
    moves: ['paint'],
    hint: '`paint <col> <row> <ink>` — mirror an open call at column 7-col, then call a new tile',
    begin(loaded, names) { loaded.mode = 'table'; loaded.first = firstSeatOf(loaded); loaded.seated = new Set(Object.keys(names).map(Number)); loaded.names = { 1: names[1] ?? 'seat 1', 2: names[2] ?? 'seat 2' }; },
    name(loaded, seat, label) { loaded.names[seat] = label; loaded.seated.add(seat); },
    turn: turnOf,
    check(loaded, seat, command, args) { return command !== 'paint' ? `${command} is not a move here` : readPaint(loaded, args).error ?? null; },
    apply(session, seat, command, args) { const move = applyPaint(session, session.loaded, seat, args); return { move, said: move.line }; },
    forfeit(loaded, seat, why) {
        if (!loaded.over) loaded.over = { winner: null, text: `Left unfinished: ${loaded.names[seat]} ${why}; the mosaic keeps what you wove together (${loaded.pairs}/${TARGET_PAIRS} pairs).` };
    },
    result: (loaded) => loaded.over,
    state: (loaded) => ({ pairs: loaded.pairs, pending: loaded.pending, moves: loaded.played.length, over: loaded.over }),
};

function welcome(loaded) {
    if (loaded.mode === 'table') {
        const first = loaded.first;
        const who = loaded.seated.has(first) ? loaded.names[first] : 'whoever joins';
        return [`At a table: ${who} (seat ${first}, chosen by the seed) calls the first tile of ${loaded.theme} (\`paint <col> <row> <ink>\`); the other seat mirrors it across the centre axis at column \`7 - col\` and then calls the next pair. Six mirrored pairs (12 tiles) complete the window together.`];
    }
    return [`An open mosaic for ${loaded.theme}: call a tile (\`paint 2 1 *\`), mirror it across the centre axis at column \`7 - col\` (\`paint 5 1 *\`), and weave ${TARGET_PAIRS} mirrored pairs. For a partner, open a table: \`table open mosaic\`.`];
}

function status(play, loaded) {
    const parts = [loaded.mode === 'practice' ? 'Mosaic (solo loom)' : 'Mosaic', loaded.theme, `${loaded.pairs}/${TARGET_PAIRS} pairs`, `tile ${loaded.played.length}`];
    if (loaded.over) parts.push(loaded.over.text);
    else if (loaded.pending) {
        const p = loaded.pending;
        const who = loaded.mode === 'practice' ? 'mirror' : `${loaded.names[turnOf(loaded)]} to mirror`;
        parts.push(`${who} ${p.ink} at ${p.mirrorCol}-${p.row}`);
    } else if (loaded.mode !== 'practice') {
        parts.push(`${loaded.names[turnOf(loaded)]} to call`);
    }
    const complete = Boolean(loaded.over);
    return {
        line: parts.join(' · '), complete,
        outcome: { complete, mode: loaded.mode, moves: loaded.played.length, pairs: loaded.pairs, targetPairs: TARGET_PAIRS, theme: loaded.theme, winner: null, ended: loaded.over?.text ?? null, seed: loaded.seed.value, daily: loaded.seed.daily },
    };
}

function viewHeader(loaded) {
    const next = turnOf(loaded);
    const waiting = loaded.mode === 'table' && loaded.seated.size < 2;
    const step = loaded.pending
        ? `mirror ${loaded.pending.ink} at ${loaded.pending.mirrorCol}-${loaded.pending.row} (\`paint ${loaded.pending.mirrorCol} ${loaded.pending.row} ${loaded.pending.ink}\`)`
        : 'call a new tile on any empty pair (`paint <col> <row> <ink>`)';
    const turn = loaded.over ? loaded.over.text
        : waiting ? 'waiting for a fellow weaver'
        : loaded.mode === 'practice' ? step
        : `${loaded.names[next]} · ${step}`;
    const lines = [turn];
    const last = loaded.played.at(-1);
    if (last) lines.push(`last: ${last.line}`);
    lines.push(`theme — ${loaded.theme} · ${loaded.pairs}/${TARGET_PAIRS} mirrored pairs (axis between cols 3 and 4)`);
    return lines;
}

export const id = 'mosaic';
export const title = 'Mosaic';
export const area = 'play';
export const summary = 'Call-and-response mirror drawing on a 6×5 window: one painter calls a tile (`paint 2 1 *`), the other mirrors it across the centre axis at column `7 - col` (`paint 5 1 *`) and calls the next, finishing 6 mirrored pairs together.';
export const loungeOnly = true;
export const kit = true;
export { RULES, load, commands, table, welcome, status, viewHeader };
export const reportsEvent = () => false;
export function afterStart(play, loaded, session) { loaded.play = play; loaded.session = session; }
export const help = [
    summary,
    '`paint <col> <row> <ink>`. Columns 1 (left) to 6, rows 1 (top) to 5; the mirror of column `c` is `7 - c` (1↔6, 2↔5, 3↔4). Tile inks: `#`, `*`, `o`, `+`.',
    'Seat A calls pair 1; Seat B mirrors pair 1 and calls pair 2; Seat A mirrors pair 2 and calls pair 3 — so both painters invent three pairs and mirror three pairs (6 moves each) to finish the 12-tile window together.',
];
export const view = { cellW: 32, cellH: 32 };
export function drawView(grid) {
    const dim = '#8a8f98';
    '123456'.split('').forEach((digit, i) => grid.put(1 + i, 0, digit, dim));
    '12345'.split('').forEach((digit, i) => grid.put(0, 1 + i, digit, dim));
}
