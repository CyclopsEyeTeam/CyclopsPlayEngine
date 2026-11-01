// Connect Four: drop a disc down a column of the 7×6 grid; first to four in a row — across, down or
// diagonal — wins. `drop 4` plays column 4 (counted from the left). At a table the seed chooses who plays
// first, and who is X; alone it is an open board (see board-game.mjs).
import { boardGame } from './board-game.mjs';

const COLS = 7;
const ROWS = 6;
// Reading order, top row first: row 6 (the top) down to row 1 (the bottom a disc lands on first).
const CELLS = [];
for (let r = ROWS; r >= 1; r--) for (let c = 1; c <= COLS; c++) CELLS.push({ id: `cell-${c}-${r}`, label: `${c}-${r}` });

const game = boardGame({
    id: 'connect-four',
    title: 'Connect Four',
    summary: 'Drop discs down the columns of a 7×6 grid (`drop 4`); first to four in a row — across, down or diagonal — wins. At a table, two players take turns and the seed chooses who starts; alone, an open board where you play both sides.',
    mapPath: 'src/content/seed/connect-four.map.json',
    cols: COLS, rows: ROWS, run: 4,
    moveCommand: 'drop',
    usage: 'drop <column>',
    moveHelp: 'A column is a whole number 1 (left) to 7; the disc falls to the lowest free slot.',
    hint: '`drop <column>` (1 to 7)',
    headerTop: ' 1234567',
    cells: CELLS,
    readMove(args) {
        const column = Number(args?.[0]);
        if (!Number.isInteger(column) || column < 1 || column > COLS) return { error: `drop <column>: a whole number 1 to ${COLS}, like \`drop 4\`` };
        return { label: String(column) };
    },
    resolve(marks, label) {
        const column = Number(label) - 1;
        for (let rowFromTop = ROWS - 1; rowFromTop >= 0; rowFromTop--) {
            const index = rowFromTop * COLS + column;
            if (marks[index] === 'EMPTY') return { index };
        }
        return { error: `column ${label} is full` };
    },
    lineFor: (name, mark, label) => `${name} (${mark}) drops in column ${label}`,
    viewSpec: { cellW: 32, cellH: 32 },
});

export const { id, title, area, summary, loungeOnly, kit, RULES, load, reportsEvent, afterStart, commands, table, help, welcome, status, view, drawView, viewHeader } = game;
