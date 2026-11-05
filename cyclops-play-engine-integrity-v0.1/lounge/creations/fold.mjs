// Fold: exquisite corpse on a shared 6×6 sheet. Three bands of two rows — head (rows 1–2), body (rows 3–4),
// legs (rows 5–6). The active painter inks their band (`paint 3 2 #`) and creases the paper (`fold`): the
// earlier row folds under (`~`), leaving only the connecting seam row visible for the next painter. Folding
// the third band unfolds the whole sheet so both painters see the creature they made together. Nobody loses;
// a forfeit leaves the sheet only partly drawn, keeping what was made.
//
// Each cell is a kit pixel in the World; folded rows sit in state `FOLDED` (`~`) while hidden in `view` and
// `look`, and unfold back to their true ink states when the third band finishes.
import { createHash, randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { utcDay } from '../boards.mjs';

const COLS = 6;
const ROWS = 6;
const CELLS = [];
for (let r = 1; r <= ROWS; r++) for (let c = 1; c <= COLS; c++) CELLS.push({ id: `cell-${c}-${r}`, label: `${c}-${r}`, col: c, row: r });

const INKS = Object.freeze({ '#': 'BLOCK', '*': 'STAR', 'o': 'RING', '+': 'CROSS', '.': 'EMPTY' });

export const BANDS = Object.freeze({
    1: Object.freeze({ band: 1, name: 'head', rows: [1, 2], seam: 2, seamName: 'neck seam', foldRows: [1] }),
    2: Object.freeze({ band: 2, name: 'body', rows: [3, 4], seam: 4, seamName: 'waist seam', foldRows: [2, 3] }),
    3: Object.freeze({ band: 3, name: 'legs', rows: [5, 6], seam: null, seamName: null, foldRows: [] }),
});

export const SUBJECTS = Object.freeze([
    'the star-crowned owl',
    'the clockwork river cat',
    'the lantern-bellied moth',
    'the mossy teapot knight',
    'the horned cloud spirit',
    'the crystal-footed golem',
]);

const RULES = Object.freeze({ cols: COLS, rows: ROWS, bands: 3, inks: Object.keys(INKS) });
const otherSeat = (seat) => (seat === 1 ? 2 : 1);

const firstSeatOf = (loaded) => (loaded.playKit.makeRng(loaded.seed.value, 'first')() < 0.5 ? 1 : 2);
const subjectOf = (loaded) => SUBJECTS[Math.floor(loaded.playKit.makeRng(loaded.seed.value, 'fold-subject')() * SUBJECTS.length)];
const inkedOf = (loaded) => loaded.sheet.filter((state) => state !== 'EMPTY').length;
const rowCells = (row) => CELLS.filter((cell) => cell.row === row);
const rowInked = (loaded, row) => rowCells(row).some((cell) => loaded.sheet[(cell.row - 1) * COLS + (cell.col - 1)] !== 'EMPTY');

function turnOf(loaded) {
    if (loaded.over) return null;
    return loaded.band === 2 ? otherSeat(loaded.first) : loaded.first;
}

function setWorldCells(loaded, changes) {
    for (const change of changes) {
        loaded.play.engine.effectSystem.apply(
            loaded.playKit.compileEffects([change], { actor: loaded.play.player, target: null, world: loaded.play.world, kit: loaded.kit }),
        );
    }
}

function readPaint(loaded, args) {
    const col = Number(args?.[0]);
    const row = Number(args?.[1]);
    const ink = String(args?.[2] ?? '');
    if (!Number.isInteger(col) || col < 1 || col > COLS || !Number.isInteger(row) || row < 1 || row > ROWS) {
        return { error: `paint <col> <row> <ink>: a column 1 to ${COLS} and a row 1 to ${ROWS}, like \`paint 3 2 #\`` };
    }
    if (!(ink in INKS)) return { error: "paint <col> <row> <ink>: an ink `#`, `*`, `o` or `+` — or `.` to erase" };
    const band = BANDS[loaded.band];
    if (!band || !band.rows.includes(row)) {
        return { error: `band ${loaded.band} (the ${band?.name ?? 'sheet'}) is rows ${band.rows[0]}–${band.rows[1]}; row ${row} is outside this band` };
    }
    const index = (row - 1) * COLS + (col - 1);
    if (loaded.sheet[index] === INKS[ink]) return { error: `${col}-${row} is already ${ink === '.' ? 'blank' : ink}` };
    return { index, col, row, ink };
}

function readFold(loaded, args) {
    if (args?.length) return { error: 'fold takes no arguments: type `fold` when this band is ready' };
    const band = BANDS[loaded.band];
    if (!band) return { error: 'the sheet is already unfolded' };
    if (band.seam && !rowInked(loaded, band.seam)) {
        return { error: `paint at least one cell on row ${band.seam} (the ${band.seamName}) before folding band ${band.band}, so the next painter has a seam to join to` };
    }
    if (!band.seam && !band.rows.some((r) => rowInked(loaded, r))) {
        return { error: `paint at least one cell in rows ${band.rows[0]}–${band.rows[1]} (the ${band.name}) before unfolding the sheet` };
    }
    return { band };
}

function applyPaint(session, loaded, seat, args) {
    const { index, col, row, ink } = readPaint(loaded, args);
    const cell = CELLS[index];
    loaded.sheet[index] = INKS[ink];
    setWorldCells(loaded, [{ set: cell.id, state: INKS[ink] }]);
    for (let i = 0; i < 3; i++) session.step();
    const move = {
        n: loaded.played.length + 1, seat, by: loaded.names[seat], kind: 'paint', band: loaded.band, cell: cell.id, ink,
        line: ink === '.' ? `${loaded.names[seat]} erases ${col}-${row}` : `${loaded.names[seat]} paints ${ink} at ${col}-${row}`,
    };
    loaded.played.push(move);
    return move;
}

function applyFold(session, loaded, seat) {
    const band = BANDS[loaded.band];
    let line;
    if (loaded.band < 3) {
        const changes = band.foldRows.flatMap((r) => rowCells(r).map((cell) => ({ set: cell.id, state: 'FOLDED' })));
        setWorldCells(loaded, changes);
        loaded.band += 1;
        const nextBand = BANDS[loaded.band];
        line = `${loaded.names[seat]} folds band ${band.band} (the ${band.name}), leaving row ${band.seam} (${band.seamName}) showing for the ${nextBand.name}`;
    } else {
        const changes = [1, 2, 3].flatMap((r) => rowCells(r).map((cell) => ({ set: cell.id, state: loaded.sheet[(cell.row - 1) * COLS + (cell.col - 1)] })));
        setWorldCells(loaded, changes);
        loaded.band = 4;
        line = `${loaded.names[seat]} unfolds the sheet: ${loaded.subject} is revealed`;
    }
    for (let i = 0; i < 3; i++) session.step();
    const move = { n: loaded.played.length + 1, seat, by: loaded.names[seat], kind: 'fold', band: band.band, line };
    loaded.played.push(move);
    if (loaded.band === 4 && !loaded.over) {
        loaded.over = { winner: null, text: `Unfolded together: ${loaded.subject} is complete in ${loaded.played.length} moves (${inkedOf(loaded)} inked cells).` };
    }
    return move;
}

async function load({ engineImport, engineRoot, session = null, seed = null }) {
    await engineImport('src/content/entities.js');
    const [playKit, { buildWorldFromMapData, serializeWorld }] = await Promise.all([
        engineImport('src/content/playKit.js'),
        engineImport('src/content/MapSerializer.js?v=geometry-maps-1'),
    ]);
    const mapFile = join(engineRoot, 'src/content/seed/fold.map.json');
    const map = JSON.parse(readFileSync(mapFile, 'utf8'));
    const { kit, issues } = playKit.checkKit(map.kit, { mapEntityIds: map.entities.map((e) => e.id), momentIds: (map.worldMomentDefinitions ?? []).map((d) => d.id), verbsRequired: false });
    if (!kit) throw new Error(`Fold cannot be played: ${issues.join('; ')}`);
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
        band: 1, sheet: CELLS.map(() => 'EMPTY'), played: [], over: null, play: null, session: null, subject: null,
    };
    loaded.subject = subjectOf(loaded);
    return loaded;
}

const commands = {
    paint(session, args) {
        const loaded = session.loaded;
        if (loaded.over) return { ok: false, error: `the sheet is unfolded: ${loaded.over.text}` };
        const read = readPaint(loaded, args);
        if (read.error) return { ok: false, error: read.error };
        const move = applyPaint(session, loaded, turnOf(loaded), args);
        return { ok: true, move, said: move.line, view: session.view() };
    },
    fold(session, args) {
        const loaded = session.loaded;
        if (loaded.over) return { ok: false, error: `the sheet is unfolded: ${loaded.over.text}` };
        const read = readFold(loaded, args);
        if (read.error) return { ok: false, error: read.error };
        const move = applyFold(session, loaded, turnOf(loaded));
        return { ok: true, move, said: move.line, view: session.view() };
    },
};

const table = {
    seats: 2,
    moves: ['paint', 'fold'],
    hint: '`paint <col> <row> <ink>` in the current band, then `fold` to crease and pass the sheet',
    begin(loaded, names) { loaded.mode = 'table'; loaded.first = firstSeatOf(loaded); loaded.seated = new Set(Object.keys(names).map(Number)); loaded.names = { 1: names[1] ?? 'seat 1', 2: names[2] ?? 'seat 2' }; },
    name(loaded, seat, label) { loaded.names[seat] = label; loaded.seated.add(seat); },
    turn: turnOf,
    check(loaded, seat, command, args) {
        if (command === 'paint') return readPaint(loaded, args).error ?? null;
        if (command === 'fold') return readFold(loaded, args).error ?? null;
        return `${command} is not a move here`;
    },
    apply(session, seat, command, args) {
        const move = command === 'fold' ? applyFold(session, session.loaded, seat) : applyPaint(session, session.loaded, seat, args);
        return { move, said: move.line };
    },
    forfeit(loaded, seat, why) {
        if (!loaded.over) loaded.over = { winner: null, text: `Left folded: ${loaded.names[seat]} ${why}; the sheet keeps what you drew together (${inkedOf(loaded)} inked cells).` };
    },
    result: (loaded) => loaded.over,
    state: (loaded) => ({ band: loaded.band, moves: loaded.played.length, over: loaded.over }),
};

function welcome(loaded) {
    if (loaded.mode === 'table') {
        const first = loaded.first;
        const who = loaded.seated.has(first) ? loaded.names[first] : 'whoever joins';
        return [`At a table: ${who} (seat ${first}, chosen by the seed) draws band 1 (the head, rows 1–2) of ${loaded.subject}, then types \`fold\` to pass the creased sheet. Band 2 draws the body (rows 3–4); band 3 draws the legs (rows 5–6) and unfolds the whole creature together.`];
    }
    return [`A folded sheet for ${loaded.subject}: draw band 1 (the head, rows 1–2), \`fold\` to band 2 (the body, rows 3–4), and \`fold\` to band 3 (the legs, rows 5–6) before unfolding. For a partner, open a table: \`table open fold\`.`];
}

function status(play, loaded) {
    const band = BANDS[loaded.band];
    const bandPart = loaded.over ? 'unfolded' : `band ${band.band}/3 (${band.name}, rows ${band.rows[0]}–${band.rows[1]})`;
    const parts = [loaded.mode === 'practice' ? 'Fold (solo sheet)' : 'Fold', loaded.subject, bandPart, `${inkedOf(loaded)} inked`, `move ${loaded.played.length}`];
    if (loaded.over) parts.push(loaded.over.text);
    else if (loaded.mode !== 'practice') parts.push(`${loaded.names[turnOf(loaded)]} to draw`);
    const complete = Boolean(loaded.over);
    return {
        line: parts.join(' · '), complete,
        outcome: { complete, mode: loaded.mode, moves: loaded.played.length, inked: inkedOf(loaded), band: loaded.band, subject: loaded.subject, winner: null, ended: loaded.over?.text ?? null, seed: loaded.seed.value, daily: loaded.seed.daily },
    };
}

function viewHeader(loaded) {
    const band = BANDS[loaded.band];
    const next = turnOf(loaded);
    const waiting = loaded.mode === 'table' && loaded.seated.size < 2;
    const turn = loaded.over ? loaded.over.text
        : waiting ? 'waiting for a fellow drawer'
        : loaded.mode === 'practice' ? `band ${band.band}/3 (the ${band.name}, rows ${band.rows[0]}–${band.rows[1]}) — paint in this band, then \`fold\``
        : `${loaded.names[next]} to draw · band ${band.band}/3 (the ${band.name}, rows ${band.rows[0]}–${band.rows[1]})`;
    const lines = [turn];
    const last = loaded.played.at(-1);
    if (last) lines.push(`last: ${last.line}`);
    if (!loaded.over && band) {
        const seamHint = band.seam ? `leave at least one ink on row ${band.seam} (${band.seamName}) before \`fold\`` : 'paint the legs in rows 5–6, then `fold` to unfold the whole sheet';
        lines.push(`subject — ${loaded.subject} · ${seamHint}`);
    } else {
        lines.push(`subject — ${loaded.subject} · unfolded together`);
    }
    return lines;
}

export const id = 'fold';
export const title = 'Fold';
export const area = 'play';
export const summary = 'Exquisite corpse on a 6×6 sheet: draw in three 2-row bands — head (rows 1–2), body (rows 3–4), legs (rows 5–6) — and `fold` to crease the paper so the next painter sees only the seam row until the whole creature unfolds.';
export const loungeOnly = true;
export const kit = true;
export { RULES, load, commands, table, welcome, status, viewHeader };
export const reportsEvent = () => false;
export function afterStart(play, loaded, session) { loaded.play = play; loaded.session = session; }
export const help = [
    summary,
    '`paint <col> <row> <ink>` in the current band (band 1: rows 1–2, band 2: rows 3–4, band 3: rows 5–6). Inks: `#`, `*`, `o`, `+`; `.` erases. Then `fold` to crease the band and pass the sheet.',
    'Band 1 requires at least one inked cell on row 2 (the neck seam) before `fold`; band 2 requires at least one inked cell on row 4 (the waist seam). Folding masks earlier rows as `~` in `view` and `look` until band 3 unfolds the whole sheet (table files on disk stay plain text, so the surprise is kept by fair agreement).',
];
export const view = { cellW: 32, cellH: 32 };
export function drawView(grid) {
    const dim = '#8a8f98';
    '123456'.split('').forEach((digit, i) => grid.put(1 + i, 0, digit, dim));
    '123456'.split('').forEach((digit, i) => grid.put(0, 1 + i, digit, dim));
}
