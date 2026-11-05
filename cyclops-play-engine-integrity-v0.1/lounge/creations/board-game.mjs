// Board games: marks in a grid, a run wins. One small engine for the lounge's grid games — Tic-Tac-Toe,
// Connect Four, and whatever comes next — made for a table (lounge/table.mjs), like Bell Duel: two seats
// play the same seeded game turn by turn, each replaying every move and comparing World digests.
//
// The board is the World's: one kit thing per cell, its state EMPTY, X or O, drawn by the text view from
// the kind's glyphs. A move sets one cell's state through the kit's own effects; the win is read from the
// World afterwards. The seed decides only who plays first (and so who is X). Alone, a board game is an
// open board: the visitor plays both sides, X first — a place to learn the commands, with no score board.
//
// A game definition gives: the grid (cols, rows, run), its cells in reading order (top row first), how a
// move is read (`readMove`: syntax only) and where it lands (`resolve`: against the marks as they stand —
// an occupied square, a full column), and its words (`usage`, `lineFor`, `hint`).
import { createHash, randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { utcDay } from '../boards.mjs';

/** Every run of `run` cells in a cols×rows grid (reading order), as index lines. */
export function winningLines(cols, rows, run) {
    const lines = [];
    const at = (c, r) => r * cols + c;
    for (let r = 0; r < rows; r++) for (let c = 0; c + run <= cols; c++) lines.push(Array.from({ length: run }, (_, i) => at(c + i, r)));
    for (let c = 0; c < cols; c++) for (let r = 0; r + run <= rows; r++) lines.push(Array.from({ length: run }, (_, i) => at(c, r + i)));
    for (let r = 0; r + run <= rows; r++) for (let c = 0; c + run <= cols; c++) lines.push(Array.from({ length: run }, (_, i) => at(c + i, r + i)));
    for (let r = 0; r + run <= rows; r++) for (let c = run - 1; c < cols; c++) lines.push(Array.from({ length: run }, (_, i) => at(c - i, r + i)));
    return lines;
}

const otherSeat = (seat) => (seat === 1 ? 2 : 1);

export function boardGame(def) {
    const LINES = winningLines(def.cols, def.rows, def.run);
    const RULES = Object.freeze({ cols: def.cols, rows: def.rows, run: def.run });

    const firstSeatOf = (loaded) => (loaded.playKit.makeRng(loaded.seed.value, 'first')() < 0.5 ? 1 : 2);
    const markOf = (loaded, seat) => (seat === loaded.first ? 'X' : 'O');
    const marksOf = (loaded) => def.cells.map((cell) => loaded.play.world.getEntity(cell.id)?.state ?? 'EMPTY');

    function turnOf(loaded) {
        if (loaded.over) return null;
        return loaded.played.length % 2 === 0 ? loaded.first : otherSeat(loaded.first);
    }

    /** A move read and placed, or the refusal: syntax first, then the board as it stands. */
    function checkMove(loaded, args) {
        const read = def.readMove(args);
        if (read.error) return read;
        const placed = def.resolve(marksOf(loaded), read.label);
        return placed.error ? placed : { ...placed, label: read.label };
    }

    function applyMove(session, loaded, seat, args) {
        const { index, label } = checkMove(loaded, args);
        const mark = markOf(loaded, seat);
        const cell = def.cells[index];
        loaded.play.engine.effectSystem.apply(
            loaded.playKit.compileEffects([{ set: cell.id, state: mark }], { actor: loaded.play.player, target: null, world: loaded.play.world, kit: loaded.kit }),
        );
        for (let i = 0; i < 3; i++) session.step();
        const move = { n: loaded.played.length + 1, seat, by: loaded.names[seat], mark, cell: cell.id, line: def.lineFor(loaded.names[seat], mark, label) };
        loaded.played.push(move);
        settle(loaded, seat, mark);
        return move;
    }

    function settle(loaded, seat, mark) {
        if (loaded.over) return;
        const marks = marksOf(loaded);
        if (LINES.some((line) => line.every((i) => marks[i] === mark))) {
            loaded.over = { winner: seat, text: `${mark} wins: ${loaded.names[seat]} makes ${def.run} in a row.` };
        } else if (marks.every((m) => m !== 'EMPTY')) {
            loaded.over = { winner: null, text: `A draw: the board is full, with no ${def.run} in a row.` };
        }
    }

    async function load({ engineImport, engineRoot, session = null, seed = null }) {
        await engineImport('src/content/entities.js');
        const [playKit, { buildWorldFromMapData, serializeWorld }] = await Promise.all([
            engineImport('src/content/playKit.js'),
            engineImport('src/content/MapSerializer.js?v=geometry-maps-1'),
        ]);
        const mapFile = join(engineRoot, def.mapPath);
        const map = JSON.parse(readFileSync(mapFile, 'utf8'));
        const { kit, issues } = playKit.checkKit(map.kit, { mapEntityIds: map.entities.map((e) => e.id), momentIds: (map.worldMomentDefinitions ?? []).map((d) => d.id), verbsRequired: false });
        if (!kit) throw new Error(`${def.title} cannot be played: ${issues.join('; ')}`);
        playKit.registerKitKinds(kit);
        const day = utcDay(session?.now?.() ?? Date.now());
        const chosen = seed === 'daily' ? { value: playKit.dailySeed(day), daily: day, how: `the daily seed for ${day} (UTC)` }
            : seed !== null ? { value: seed, daily: null, how: 'the seed given' }
            : { value: randomInt(0, 2 ** 31), daily: null, how: 'chosen at random' };
        const { world: authoredWorld } = buildWorldFromMapData(map);
        const rules = createHash('sha256').update(JSON.stringify({ kit, RULES }, (key, value) => (key === 'glyph' ? undefined : value))).digest('hex').slice(0, 12);
        const label = session?.actor?.label ?? 'you';
        return {
            authoredMap: map, authoredWorld, authoredBytes: () => JSON.stringify(serializeWorld(authoredWorld)), mapFile,
            kit, playKit, seed: chosen, rules,
            mode: 'practice', first: 1, names: { 1: label, 2: label }, seated: new Set([1, 2]),
            played: [], over: null, play: null, session: null,
        };
    }

    const commands = {
        [def.moveCommand](session, args) {
            const loaded = session.loaded;
            if (loaded.over) return { ok: false, error: `the game is over: ${loaded.over.text}` };
            const checked = checkMove(loaded, args);
            if (checked.error) return { ok: false, error: checked.error };
            const move = applyMove(session, loaded, turnOf(loaded), args);
            return { ok: true, move, said: move.line, view: session.view() };
        },
    };

    const table = {
        seats: 2,
        moves: [def.moveCommand],
        hint: def.hint,
        begin(loaded, names) { loaded.mode = 'table'; loaded.first = firstSeatOf(loaded); loaded.seated = new Set(Object.keys(names).map(Number)); loaded.names = { 1: names[1] ?? 'seat 1', 2: names[2] ?? 'seat 2' }; },
        name(loaded, seat, label) { loaded.names[seat] = label; loaded.seated.add(seat); },
        turn: turnOf,
        check(loaded, seat, command, args) { return command !== def.moveCommand ? `${command} is not a move here` : checkMove(loaded, args).error ?? null; },
        apply(session, seat, command, args) { const move = applyMove(session, session.loaded, seat, args); return { move, said: move.line }; },
        forfeit(loaded, seat, why) { if (!loaded.over) loaded.over = { winner: otherSeat(seat), text: `${loaded.names[otherSeat(seat)]} wins: ${loaded.names[seat]} ${why}.` }; },
        result: (loaded) => loaded.over,
        state: (loaded) => ({ moves: loaded.played.length, over: loaded.over }),
    };

    function welcome(loaded) {
        if (loaded.mode === 'table') {
            const first = loaded.first;
            const who = loaded.seated.has(first) ? loaded.names[first] : 'whoever joins';
            return [`At a table: ${who} (seat ${first}, X, chosen by the seed) plays first, then turn by turn. First to ${def.run} in a row wins; a full board is a draw.`];
        }
        return [`An open board: you play both sides, X first — \`${def.usage}\`. For a real opponent, open a table: \`table open ${def.id}\`.`];
    }

    function status(play, loaded) {
        const next = turnOf(loaded);
        const parts = [loaded.mode === 'practice' ? `${def.title} (open board)` : def.title, `move ${loaded.played.length}`];
        if (loaded.over) parts.push(loaded.over.text);
        else if (loaded.mode === 'practice') parts.push(`${markOf(loaded, next)} to play`);
        else parts.push(`${loaded.names[next]} (${markOf(loaded, next)}) to play`);
        const complete = Boolean(loaded.over);
        return {
            line: parts.join(' · '), complete,
            outcome: { complete, mode: loaded.mode, moves: loaded.played.length, winner: loaded.over?.winner ?? null, ended: loaded.over?.text ?? null, seed: loaded.seed.value, daily: loaded.seed.daily },
        };
    }

    function viewHeader(loaded) {
        const next = turnOf(loaded);
        const waiting = loaded.mode === 'table' && loaded.seated.size < 2;
        const turn = loaded.over ? loaded.over.text
            : waiting ? 'waiting for a second player'
            : loaded.mode === 'practice' ? `${markOf(loaded, next)} to play — you play both sides`
            : `${loaded.names[1]} (${markOf(loaded, 1)}) · ${loaded.names[next]} to play · ${loaded.names[2]} (${markOf(loaded, 2)})`;
        const lines = [...(def.headerTop ? [def.headerTop] : []), turn];
        const last = loaded.played.at(-1);
        if (last) lines.push(`last: ${last.line}`);
        return lines;
    }

    return {
        id: def.id, title: def.title, area: 'play', summary: def.summary,
        loungeOnly: true, kit: true, RULES,
        load,
        reportsEvent: () => false,
        afterStart(play, loaded, session) { loaded.play = play; loaded.session = session; },
        commands, table,
        help: [
            def.summary,
            `\`${def.usage}\`. ${def.moveHelp}`,
            `\`view\` draws the board: . an empty cell, X and O the marks. First to ${def.run} in a row wins; a full board is a draw.`,
            `Alone it is an open board (you play both sides). At a table (\`table open ${def.id}\`, \`table join <id>\`) two players take turns; the seed chooses who plays first, and who is X.`,
        ],
        welcome, status,
        view: def.viewSpec,
        ...(def.drawView ? { drawView: def.drawView } : {}),
        viewHeader,
    };
}
