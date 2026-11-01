// Tic-Tac-Toe: three in a row on a 3×3 board — the smallest table game there is, kept because it proves the
// table layer plays more than Bell Duel. `play b2` marks a square (columns a–c, rows 1–3 from the top).
// At a table the seed chooses who plays first, and who is X; alone it is an open board (see board-game.mjs).
import { boardGame } from './board-game.mjs';

const SQUARES = ['a1', 'b1', 'c1', 'a2', 'b2', 'c2', 'a3', 'b3', 'c3'];

const game = boardGame({
    id: 'tic-tac-toe',
    title: 'Tic-Tac-Toe',
    summary: 'Three in a row on a 3×3 board: `play b2` marks a square. At a table, two players take turns and the seed chooses who starts; alone, an open board where you play both sides.',
    mapPath: 'src/content/seed/tic-tac-toe.map.json',
    cols: 3, rows: 3, run: 3,
    moveCommand: 'play',
    usage: 'play <square>',
    moveHelp: 'A square is a column a, b or c and a row 1 (top) to 3, like `play b2` for the middle.',
    hint: '`play <square>` (a1 to c3, like b2)',
    cells: SQUARES.map((square) => ({ id: `cell-${square}`, label: square })),
    readMove(args) {
        const square = String(args?.[0] ?? '').toLowerCase();
        if (!/^[a-c][1-3]$/.test(square)) return { error: 'play <square>: a column a, b or c and a row 1, 2 or 3, like `play b2`' };
        return { label: square };
    },
    resolve(marks, label) {
        const index = SQUARES.indexOf(label);
        if (marks[index] !== 'EMPTY') return { error: `${label} is already ${marks[index]}` };
        return { index };
    },
    lineFor: (name, mark, label) => `${name} (${mark}) plays ${label}`,
    viewSpec: { cellW: 32, cellH: 32 },
    // The board sits in tiles (1..3, 1..3) of a 4×4 map; row and column 0 carry its coordinates.
    drawView(grid) {
        const dim = '#8a8f98';
        'abc'.split('').forEach((letter, i) => grid.put(1 + i, 0, letter, dim));
        '123'.split('').forEach((digit, i) => grid.put(0, 1 + i, digit, dim));
    },
});

export const { id, title, area, summary, loungeOnly, kit, RULES, load, reportsEvent, afterStart, commands, table, help, welcome, status, view, drawView, viewHeader } = game;
