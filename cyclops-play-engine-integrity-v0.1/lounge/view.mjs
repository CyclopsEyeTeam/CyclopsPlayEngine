// The text view: a World drawn as characters, for a terminal. Read-only.
//
// Each cell covers a patch of the map; walls are `#`; every thing is its kind's
// glyph (a kit kind's `glyph`, one per state if it has them, else the first
// letter of its kind) in its colour for the state it is in now. A creation may
// draw its own ground first (`drawView`) and head the view with its own lines
// (`viewHeader`). An agent reads the plain lines; a person's colour terminal
// gets the same characters in colour. Nothing here changes the World.

const DEFAULT_COLS = 64;
const PALETTE_KEYS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const WALL = { glyph: '#', colour: '#4a4a52' };

const kindName = (type) => String(type).replace(/^kit:/, '');

const hexColour = (raw) => {
    if (!raw) return null;
    const text = String(raw).trim();
    if (/^#[0-9a-fA-F]{6}$/.test(text)) return text.toLowerCase();
    const m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(text);
    if (!m) return null;
    return `#${[m[1], m[2], m[3]].map((n) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0')).join('')}`;
};

/** The glyph and colour a thing is drawn with now. */
export function lookOf(entity, { kit = null, glyphFor = null } = {}) {
    const renderable = entity.components?.renderable ?? {};
    const colour = hexColour(renderable.colorByState?.[entity.state] ?? renderable.color ?? null);
    const own = glyphFor?.(entity);
    if (own) return { glyph: own, colour };
    const glyph = kit?.kinds?.[kindName(entity.type)]?.glyph;
    if (typeof glyph === 'string') return { glyph, colour };
    if (glyph && typeof glyph === 'object') return { glyph: glyph[entity.state] ?? glyph['*'] ?? kindName(entity.type)[0], colour };
    return { glyph: kindName(entity.type)[0] ?? '?', colour };
}

/**
 * Draw a session's World as text. Returns { cols, rows, cellW, cellH, header, lines, colours, palette, legend }:
 * `lines` are the plain characters, `colours` the same grid as palette keys ('.' for none).
 */
export function viewOf(session) {
    const { play, loaded, creation } = session;
    const world = play.world;
    const widthPx = world.widthTiles * 32;
    const heightPx = world.heightTiles * 32;
    const spec = creation.view ?? {};
    const cellW = spec.cellW ?? Math.max(8, Math.ceil(widthPx / DEFAULT_COLS));
    const cellH = spec.cellH ?? cellW * 2;
    const cols = Math.ceil(widthPx / cellW);
    const rows = Math.ceil(heightPx / cellH);
    const glyphs = Array.from({ length: rows }, () => Array(cols).fill(' '));
    const tints = Array.from({ length: rows }, () => Array(cols).fill(null));
    const put = (col, row, glyph, colour = null) => {
        if (col < 0 || row < 0 || col >= cols || row >= rows) return;
        glyphs[row][col] = glyph;
        tints[row][col] = colour;
    };
    const at = (x, y) => [Math.floor(x / cellW), Math.floor(y / cellH)];
    const grid = { cols, rows, cellW, cellH, put, at };

    if (creation.drawView) creation.drawView(grid, loaded, session);
    else {
        // Walls, from the map's own tiles: a cell is wall when most of it is.
        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                const tx = Math.floor(((col + 0.5) * cellW) / 32);
                const ty = Math.floor(((row + 0.5) * cellH) / 32);
                if (world.tileKinds?.[ty]?.[tx] === 'wall') put(col, row, WALL.glyph, WALL.colour);
            }
        }
    }

    const legend = new Map();
    const things = [...world.allEntities()].filter((entity) => (spec.showPlayer ? true : entity.id !== play.player.id));
    for (const entity of things) {
        const look = entity.id === play.player.id ? { glyph: '@', colour: '#ffffff' } : lookOf(entity, { kit: loaded.kit, glyphFor: creation.glyphFor });
        const [col, row] = at(entity.position.x, entity.position.y);
        put(col, row, look.glyph, look.colour);
        const what = entity.id === play.player.id ? 'you' : loaded.kit?.kinds?.[kindName(entity.type)]?.label ?? creation.labelFor?.(entity) ?? kindName(entity.type);
        const key = `${look.glyph} ${what}`;
        if (!legend.has(key)) legend.set(key, { glyph: look.glyph, what, states: new Set() });
        if (entity.state) legend.get(key).states.add(entity.state.toLowerCase());
    }

    const palette = [];
    const colours = tints.map((row) => row.map((colour) => {
        if (!colour) return '.';
        let index = palette.indexOf(colour);
        if (index < 0 && palette.length < PALETTE_KEYS.length) { palette.push(colour); index = palette.length - 1; }
        return index < 0 ? '.' : PALETTE_KEYS[index];
    }).join(''));
    // A seat that is not live says so on the board itself: a stale frame must never wear a live header.
    const presence = session.table && typeof session.tablePresence === 'function' ? session.tablePresence() : {};
    const gone = Object.entries(presence).filter(([seat, p]) => Number(seat) !== session.table?.seat && p.state !== 'live')
        .map(([seat, p]) => `seat ${seat}${session.table?.names?.[seat] ? ` (${session.table.names[seat]})` : ''} is ${p.state}${p.state === 'detached' ? ' — the seat is theirs to resume' : ' — no sign of life for a while'}`);
    return {
        cols, rows, cellW, cellH,
        header: [...(creation.viewHeader ? creation.viewHeader(loaded, session) : []), ...gone],
        lines: glyphs.map((row) => row.join('')),
        colours, palette,
        legend: [...legend.values()].map((entry) => ({ glyph: entry.glyph, what: entry.what, states: [...entry.states] })),
        note: `one character is ${cellW}×${cellH} px of the map`,
    };
}

/** The view as plain text: header, the grid in a frame, the legend. */
export function viewText(view) {
    const bar = `+${'-'.repeat(view.cols)}+`;
    return [
        ...view.header,
        bar, ...view.lines.map((line) => `|${line}|`), bar,
        view.legend.map((entry) => `${entry.glyph} ${entry.what}${entry.states.length ? ` (${entry.states.join(', ')})` : ''}`).join(' · '),
    ];
}

/** The same view for a colour terminal: each character in its colour. */
export function viewAnsi(view) {
    const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(';');
    const bar = `+${'-'.repeat(view.cols)}+`;
    const lines = view.lines.map((line, row) => {
        let out = '|';
        let current = null;
        for (let col = 0; col < line.length; col++) {
            const key = view.colours[row][col];
            const colour = key === '.' ? null : view.palette[PALETTE_KEYS.indexOf(key)] ?? null;
            if (colour !== current) { out += colour ? `\x1b[38;2;${rgb(colour)}m` : '\x1b[39m'; current = colour; }
            out += line[col];
        }
        return `${out}\x1b[39m|`;
    });
    const text = viewText(view);
    return [...view.header, bar, ...lines, bar, text.at(-1)];
}
