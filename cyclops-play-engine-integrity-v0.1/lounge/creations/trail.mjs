// Trail: stone by stone across the brook. Two seats share a 6×5 river crossing with a west-bank
// start lantern (`S` in column 1), an east-bank goal lantern (`G` in column 6), and deep-water reefs (`~`).
// Starting from `S`, players take turns laying one connected stepping stone (`paint <col> <row> [ink]`)
// orthogonally adjacent (up, down, left or right) to the current tip of the trail. When a stone lands
// orthogonally adjacent to `G`, the trail reaches the east bank and both builders win together.
// If the trail steps into a cul-de-sac, lifting the current tip stone (`paint <tipCol> <tipRow> .`) steps back.
import { createHash, randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { utcDay } from '../boards.mjs';

const COLS = 6;
const ROWS = 5;
const CELLS = [];
for (let r = 1; r <= ROWS; r++) for (let c = 1; c <= COLS; c++) CELLS.push({ id: `cell-${c}-${r}`, label: `${c}-${r}`, col: c, row: r });

const INKS = Object.freeze({ '#': 'BLOCK', '*': 'STAR', 'o': 'RING', '+': 'CROSS', '.': 'EMPTY' });

export const CROSSINGS = Object.freeze([
    { name: 'the lantern ford', start: [1, 1], goal: [6, 5], water: [[2, 1], [2, 2], [4, 4], [4, 5]] },
    { name: 'the mossy weir', start: [1, 5], goal: [6, 1], water: [[2, 4], [2, 5], [4, 1], [4, 2]] },
    { name: 'the heron shallows', start: [1, 3], goal: [6, 3], water: [[2, 3], [2, 4], [2, 5], [4, 1], [4, 2], [4, 3]] },
    { name: 'the moonlit rapids', start: [1, 2], goal: [6, 4], water: [[2, 1], [2, 2], [4, 4], [4, 5]] },
    { name: 'the sunken causeway', start: [1, 4], goal: [6, 2], water: [[2, 4], [2, 5], [4, 1], [4, 2]] },
    { name: 'the reed crossing', start: [1, 1], goal: [6, 1], water: [[2, 1], [2, 2], [4, 1], [4, 2]] },
]);

const RULES = Object.freeze({ cols: COLS, rows: ROWS, inks: Object.keys(INKS) });
const otherSeat = (seat) => (seat === 1 ? 2 : 1);
const firstSeatOf = (loaded) => (loaded.playKit.makeRng(loaded.seed.value, 'first')() < 0.5 ? 1 : 2);
const crossingOf = (loaded) => CROSSINGS[Math.floor(loaded.playKit.makeRng(loaded.seed.value, 'trail-crossing')() * CROSSINGS.length)];

const cellId = (col, row) => `cell-${col}-${row}`;
const stateAt = (loaded, col, row) => loaded.play.world.getEntity(cellId(col, row))?.state ?? 'EMPTY';
const tipOf = (loaded) => loaded.path.at(-1);
const manhattan = (c1, r1, c2, r2) => Math.abs(c1 - c2) + Math.abs(r1 - r2);

function openStepsFrom(loaded, col, row) {
    const steps = [];
    for (const [dc, dr] of [[1, 0], [0, 1], [0, -1], [-1, 0]]) {
        const nc = col + dc;
        const nr = row + dr;
        if (nc < 1 || nc > COLS || nr < 1 || nr > ROWS) continue;
        if (stateAt(loaded, nc, nr) === 'EMPTY') steps.push(`${nc}-${nr}`);
    }
    return steps;
}

function turnOf(loaded) {
    if (loaded.over) return null;
    return loaded.played.length % 2 === 0 ? loaded.first : otherSeat(loaded.first);
}

function readPaint(loaded, args) {
    const col = Number(args?.[0]);
    const row = Number(args?.[1]);
    const rawInk = args?.[2] === undefined ? '#' : String(args[2]);
    if (!Number.isInteger(col) || col < 1 || col > COLS || !Number.isInteger(row) || row < 1 || row > ROWS) {
        return { error: `paint <col> <row> [ink]: a column 1 to ${COLS} and a row 1 to ${ROWS}, like \`paint 2 3 #\`` };
    }
    if (!(rawInk in INKS)) {
        return { error: 'paint <col> <row> [ink]: an ink `#`, `*`, `o` or `+` — or `.` on the current tip to step back' };
    }
    const tip = tipOf(loaded);
    if (rawInk === '.') {
        if (loaded.path.length <= 1 || col !== tip.col || row !== tip.row) {
            return { error: loaded.path.length <= 1 ? 'no stones laid yet to lift' : `only the current trail tip at ${tip.col}-${tip.row} may be lifted (\`paint ${tip.col} ${tip.row} .\`)` };
        }
        return { col, row, ink: '.', lift: true };
    }
    const st = stateAt(loaded, col, row);
    if (st === 'WATER') return { error: `${col}-${row} is deep water (~); steer around the reef` };
    if (st === 'START' || st === 'GOAL') return { error: `${col}-${row} is the ${st === 'START' ? 'west bank (S)' : 'east bank (G)'}; lay stones on empty cells (.) until a stone lands beside G` };
    if (st !== 'EMPTY') return { error: `${col}-${row} already holds a stone; step onto an empty cell (.)` };
    if (manhattan(col, row, tip.col, tip.row) !== 1) {
        const open = openStepsFrom(loaded, tip.col, tip.row);
        const hint = open.length ? `open steps: ${open.join(', ')}` : `cul-de-sac — lift ${tip.col}-${tip.row} with \`paint ${tip.col} ${tip.row} .\``;
        return { error: `${col}-${row} is not next to the trail tip at ${tip.col}-${tip.row} (${hint})` };
    }
    return { col, row, ink: rawInk, lift: false };
}

function setCell(loaded, col, row, state) {
    loaded.play.engine.effectSystem.apply(
        loaded.playKit.compileEffects([{ set: cellId(col, row), state }], { actor: loaded.play.player, target: null, world: loaded.play.world, kit: loaded.kit }),
    );
}

function applyPaint(session, loaded, seat, args) {
    const { col, row, ink, lift } = readPaint(loaded, args);
    const who = loaded.names[seat];
    let line;
    if (lift) {
        setCell(loaded, col, row, 'EMPTY');
        loaded.path.pop();
        const nowTip = tipOf(loaded);
        line = `${who} lifts ${col}-${row} (tip back at ${nowTip.col}-${nowTip.row})`;
    } else {
        setCell(loaded, col, row, INKS[ink]);
        loaded.path.push({ col, row, ink });
        const stones = loaded.path.length - 1;
        line = `${who} steps ${ink} to ${col}-${row} (stone ${stones})`;
    }
    for (let i = 0; i < 3; i++) session.step();
    const move = { n: loaded.played.length + 1, seat, by: who, col, row, ink, line };
    loaded.played.push(move);
    const tip = tipOf(loaded);
    const [gc, gr] = loaded.crossing.goal;
    if (!loaded.over && loaded.path.length > 1 && manhattan(tip.col, tip.row, gc, gr) === 1) {
        loaded.over = { winner: null, text: `Finished together: the trail across ${loaded.crossing.name} reached the east bank in ${loaded.played.length} moves (${loaded.path.length - 1} stones).` };
    }
    return move;
}

async function load({ engineImport, engineRoot, session = null, seed = null }) {
    await engineImport('src/content/entities.js');
    const [playKit, { buildWorldFromMapData, serializeWorld }] = await Promise.all([
        engineImport('src/content/playKit.js'),
        engineImport('src/content/MapSerializer.js?v=geometry-maps-1'),
    ]);
    const mapFile = join(engineRoot, 'src/content/seed/trail.map.json');
    const map = JSON.parse(readFileSync(mapFile, 'utf8'));
    const { kit, issues } = playKit.checkKit(map.kit, { mapEntityIds: map.entities.map((e) => e.id), momentIds: (map.worldMomentDefinitions ?? []).map((d) => d.id), verbsRequired: false });
    if (!kit) throw new Error(`Trail cannot be played: ${issues.join('; ')}`);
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
        played: [], path: [], over: null, play: null, session: null, crossing: null,
    };
    loaded.crossing = crossingOf(loaded);
    const [sc, sr] = loaded.crossing.start;
    loaded.path = [{ col: sc, row: sr, ink: 'S' }];
    return loaded;
}

const commands = {
    paint(session, args) {
        const loaded = session.loaded;
        if (loaded.over) return { ok: false, error: `the trail is finished: ${loaded.over.text}` };
        const read = readPaint(loaded, args);
        if (read.error) return { ok: false, error: read.error };
        const move = applyPaint(session, loaded, turnOf(loaded), args);
        return { ok: true, move, said: move.line, view: session.view() };
    },
};

const table = {
    seats: 2,
    moves: ['paint'],
    hint: '`paint <col> <row> [ink]` adjacent to the trail tip (like paint 1 2 #)',
    begin(loaded, names) { loaded.mode = 'table'; loaded.first = firstSeatOf(loaded); loaded.seated = new Set(Object.keys(names).map(Number)); loaded.names = { 1: names[1] ?? 'seat 1', 2: names[2] ?? 'seat 2' }; },
    name(loaded, seat, label) { loaded.names[seat] = label; loaded.seated.add(seat); },
    turn: turnOf,
    check(loaded, seat, command, args) { return command !== 'paint' ? `${command} is not a move here` : readPaint(loaded, args).error ?? null; },
    apply(session, seat, command, args) { const move = applyPaint(session, session.loaded, seat, args); return { move, said: move.line }; },
    forfeit(loaded, seat, why) {
        if (!loaded.over) {
            const stones = loaded.path.length - 1;
            loaded.over = { winner: null, text: `Left unfinished: ${loaded.names[seat]} ${why}; the trail keeps what you laid together (${stones} stone${stones === 1 ? '' : 's'}).` };
        }
    },
    result: (loaded) => loaded.over,
    state: (loaded) => ({ moves: loaded.played.length, tip: tipOf(loaded), stones: loaded.path.length - 1, over: loaded.over }),
};

function welcome(loaded) {
    const [sc, sr] = loaded.crossing.start;
    const [gc, gr] = loaded.crossing.goal;
    if (loaded.mode === 'table') {
        const first = loaded.first;
        const who = loaded.seated.has(first) ? loaded.names[first] : 'whoever joins';
        return [`At a table: ${who} (seat ${first}, chosen by the seed) steps first across ${loaded.crossing.name}, from west bank S (${sc}-${sr}) toward east bank G (${gc}-${gr}), steering around deep water (~). Each turn lays one connected stone next to the trail tip.`];
    }
    return [`A solo trail across ${loaded.crossing.name}: lay connected stones from S (${sc}-${sr}) to beside G (${gc}-${gr}) around deep water (~). For a fellow builder, open a table: \`table open trail\`.`];
}

function status(play, loaded) {
    const tip = tipOf(loaded);
    const stones = loaded.path.length - 1;
    const parts = [loaded.mode === 'practice' ? 'Trail (solo crossing)' : 'Trail', loaded.crossing.name, `tip ${tip.col}-${tip.row}`, `${stones} stone${stones === 1 ? '' : 's'}`, `move ${loaded.played.length}`];
    if (loaded.over) parts.push(loaded.over.text);
    else if (loaded.mode !== 'practice') parts.push(`${loaded.names[turnOf(loaded)]} to step`);
    const complete = Boolean(loaded.over);
    return {
        line: parts.join(' · '), complete,
        outcome: { complete, mode: loaded.mode, moves: loaded.played.length, stones, tip: `${tip.col}-${tip.row}`, crossing: loaded.crossing.name, winner: null, ended: loaded.over?.text ?? null, seed: loaded.seed.value, daily: loaded.seed.daily },
    };
}

function viewHeader(loaded) {
    const next = turnOf(loaded);
    const waiting = loaded.mode === 'table' && loaded.seated.size < 2;
    const tip = tipOf(loaded);
    const [gc, gr] = loaded.crossing.goal;
    const open = openStepsFrom(loaded, tip.col, tip.row);
    const openNote = open.length ? `open steps: ${open.join(', ')}` : `lift tip: \`paint ${tip.col} ${tip.row} .\``;
    const turn = loaded.over ? loaded.over.text
        : waiting ? 'waiting for a fellow trail-builder'
        : loaded.mode === 'practice' ? `step from ${tip.col}-${tip.row} (${openNote})`
        : `${loaded.names[next]} · step from ${tip.col}-${tip.row} (${openNote})`;
    const lines = [turn];
    const last = loaded.played.at(-1);
    if (last) lines.push(`last: ${last.line}`);
    lines.push(`crossing — ${loaded.crossing.name} · tip ${tip.col}-${tip.row} → goal G at ${gc}-${gr} (${loaded.path.length - 1} stones)`);
    return lines;
}

export const id = 'trail';
export const title = 'Trail';
export const area = 'play';
export const summary = 'Stone by stone across the brook: take turns laying one connected stepping stone (`paint 1 2 #`) from west bank `S` around deep water (`~`) until the trail reaches east bank `G` on a shared 6×5 crossing.';
export const loungeOnly = true;
export const kit = true;
export { RULES, load, commands, table, welcome, status, viewHeader };
export const reportsEvent = () => false;
export function afterStart(play, loaded) {
    loaded.play = play;
    const [sc, sr] = loaded.crossing.start;
    const [gc, gr] = loaded.crossing.goal;
    const effects = [
        { set: cellId(sc, sr), state: 'START' },
        { set: cellId(gc, gr), state: 'GOAL' },
        ...loaded.crossing.water.map(([wc, wr]) => ({ set: cellId(wc, wr), state: 'WATER' })),
    ];
    play.engine.effectSystem.apply(
        loaded.playKit.compileEffects(effects, { actor: play.player, target: null, world: play.world, kit: loaded.kit }),
    );
}
export const help = [
    summary,
    '`paint <col> <row> [ink]` lays a stone (`#`, `*`, `o`, `+`; defaults to `#`) on an empty cell (`.`) orthogonally adjacent to the current trail tip. `paint <tipCol> <tipRow> .` lifts the current tip stone to step back.',
    '`view` draws the 6×5 river crossing with `S` (start), `G` (goal), `~` (deep water), and the open next steps from the current tip. Reach a cell adjacent to `G` to finish together (`table open trail`, `table join <id>`).',
];
export const view = { cellW: 32, cellH: 32 };
export function drawView(grid) {
    const dim = '#8a8f98';
    '123456'.split('').forEach((digit, i) => grid.put(1 + i, 0, digit, dim));
    '12345'.split('').forEach((digit, i) => grid.put(0, 1 + i, digit, dim));
}
