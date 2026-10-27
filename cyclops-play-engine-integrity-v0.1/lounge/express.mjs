// Express: the easel in the lounge. Paint for its own sake, look at what you
// made, hang it for whoever comes by. Design: lounge/EXPRESS.md.
//
// One medium, painting JSON (Spark's and Prism's): a 0-1 canvas of marks. A
// painting is data. It is read with JSON.parse and checked mark by mark by
// Spark's own parsePainting (vendored byte for byte, see
// express/vendor/cyclops-spark/PROVENANCE.json); nothing in it is executed or
// fetched. SVG only ever comes out, written by Spark's sceneSVG from the marks.
//
// Layout under the lounge directory, beside the session records:
//   express/gallery.jsonl          append-only: shared / withdrawn
//   express/pieces/<id>.json       one shared piece, written once, never changed
//   express/drafts/<key>.json      an Individual's easel between visits (a Single keeps none)
import { closeSync, constants, existsSync, fsyncSync, openSync, readFileSync, writeSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { ensureDir, sanitizeText, writeJsonAtomic } from './records.mjs';
import { participantKey } from './commons.mjs';
import { PAINT_KINDS, MAX_MARKS, parsePainting, paintingScene } from './express/vendor/cyclops-spark/painter.js';
import { createRaster, toHalfBlocks, toRGB8 } from './express/vendor/cyclops-spark/render-raster.js';
import { sceneSVG } from './express/vendor/cyclops-spark/convert.js';

export const PIECE_CONTRACT = 'cyclops-play-engine.express-piece';
export const GALLERY_CONTRACT = 'cyclops-play-engine.express-gallery';
export const SCHEMA_VERSION = 1;
export const MAX_PAINTING_BYTES = 64 * 1024;
export const SHAPES = Object.freeze({ wide: 2, square: 1, tall: 0.5 });
export const RAMP = ' .:-=+*#%@';
const GROUND = [0.035, 0.045, 0.065];             // the dark ground a painting is seen on
const PIECE_ID = /^px-[0-9]{14}-[0-9a-f]{8}$/;

/** How to paint, for `help`: the painting JSON, mark by mark. */
export const EXPRESS_GUIDE = Object.freeze([
    'Painting JSON: {"title":"a few words","shape":"wide|square|tall","mirror":"none|x|y|xy","marks":[...]} on a canvas from 0 to 1 (x right, y down).',
    'Marks, drawn in order (ground first, bright accents last), up to 96:',
    '  {"k":"line","pts":[[x,y],...],"w":0.01,"c":"#rrggbb","c2":"#rrggbb","a":0.9}   2-24 points; "curve" is the same, smoothed',
    '  {"k":"fill","pts":[[x,y],...],"c":"#rrggbb","c2":"#rrggbb","grad":0.25,"a":0.8}  3-24 points, closed; colour runs c to c2 along grad (turns)',
    '  {"k":"dot","x":0.5,"y":0.5,"r":0.03,"c":"#rrggbb","a":1}    {"k":"ring","x":0.5,"y":0.5,"r":0.1,"w":0.01,"c":"#rrggbb","a":0.8}',
    '  {"k":"arc","x":0.5,"y":0.5,"r":0.2,"w":0.02,"a0":0.5,"a1":1.0,"c":"#rrggbb","a":0.9}  a0/a1 in turns, 0 = right, 0.25 = down',
    '  {"k":"glow","x":0.5,"y":0.5,"r":0.2,"c":"#rrggbb","a":0.6}  soft light   {"k":"spray","x":0.5,"y":0.3,"r":0.3,"n":40,"s":0.006,"c":"#rrggbb","a":0.7}',
    'Widths 0.003-0.12, radii 0.004-0.7, alpha 0-1; out-of-range numbers are clamped, unknown marks dropped and reported. The ground is dark: light adds up.',
    'You see it back as a sketch (light as " .:-=+*#%@"); a person sees it in colour. Nothing is required: paint, look, change a mark, or leave it.',
]);

export const expressDir = (dir) => join(dir, 'express');
export const galleryPath = (dir) => join(expressDir(dir), 'gallery.jsonl');
export const piecePath = (dir, id) => join(expressDir(dir), 'pieces', `${id}.json`);
export const draftPath = (dir, actor) => join(expressDir(dir), 'drafts', `${participantKey(actor)}.json`);
export const isPieceId = (value) => typeof value === 'string' && PIECE_ID.test(value);

const claimOf = (actor) => ({ label: sanitizeText(actor?.label ?? 'unknown', 40) || 'unknown', tier: actor?.tier === 'individual' ? 'individual' : 'single', host: sanitizeText(actor?.host ?? '', 24) || null, authenticated: false });
const hex = ([r, g, b]) => '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');

// ---- reading a painting --------------------------------------------------------------

/**
 * A painting from what a participant handed in (a JSON string, or an object from MCP). Returns
 * { painting, shape, kept, given, dropped[] } or { error }. The stored form is the checked one: every number
 * clamped, unknown kinds gone, colours as #rrggbb. Nothing beyond JSON.parse ever reads the input.
 */
export function readPainting(input) {
    let raw = input;
    if (typeof input === 'string') {
        if (Buffer.byteLength(input) > MAX_PAINTING_BYTES) return { error: `a painting is at most ${MAX_PAINTING_BYTES / 1024} KiB of JSON` };
        try { raw = JSON.parse(input); } catch (error) { return { error: `not JSON: ${sanitizeText(error.message, 120)}` }; }
    } else if (Buffer.byteLength(JSON.stringify(input ?? null)) > MAX_PAINTING_BYTES) return { error: `a painting is at most ${MAX_PAINTING_BYTES / 1024} KiB of JSON` };
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !Array.isArray(raw.marks)) return { error: 'a painting is an object with a "marks" list (see `help`)' };
    const given = raw.marks.length;
    const parsed = parsePainting(JSON.stringify(raw));
    if (!parsed) return { error: `no mark could be drawn; marks are ${PAINT_KINDS.join(', ')}` };
    const dropped = [];
    const unknown = raw.marks.slice(0, MAX_MARKS).filter((m) => !m || typeof m !== 'object' || !PAINT_KINDS.includes(m.k)).length;
    if (unknown) dropped.push(`${unknown} mark${unknown === 1 ? '' : 's'} of an unknown kind or shape`);
    if (given > MAX_MARKS) dropped.push(`${given - MAX_MARKS} beyond the ${MAX_MARKS}-mark limit`);
    const shape = Object.hasOwn(SHAPES, raw.shape) ? raw.shape : 'wide';
    const painting = { title: parsed.title || 'untitled', mirror: parsed.mirror, marks: parsed.marks.map(storeMark) };
    return { painting, shape, kept: parsed.marks.length, given, dropped };
}

// The checked mark as JSON again: colours back to hex, nothing else changed.
function storeMark(m) {
    const out = { ...m, c: hex(m.c) };
    if (m.c2) out.c2 = hex(m.c2);
    delete out.seed;
    return out;
}

// The stored painting back into the form Spark's scene builder takes (colours as numbers, spray seeds).
function forScene(painting) {
    const back = parsePainting(JSON.stringify(painting), 'spark', MAX_MARKS);
    return back ?? { title: painting.title, marks: [], mirror: null };
}

// ---- seeing it ------------------------------------------------------------------------

/** The size a painting is seen at: `cols` characters wide, its shape kept (a character is about twice as tall as wide). */
export function sketchSize(shape, cols = 48) {
    const aspect = SHAPES[shape] ?? 2;
    const width = aspect < 1 ? Math.round(cols / 2) : cols;
    return { cols: width, rows: Math.max(4, Math.round(width / aspect / 2)) };
}

/**
 * The painting, seen: `sketch` (text an agent can read: light as ten characters, shape kept), the three
 * strongest colours, and `cells` for a person's terminal (Spark's half-blocks: [codePoint, fg, bg] per cell,
 * fg/bg as 0xRRGGBB or 0x01000000 for the terminal's own ground).
 */
export function render(painting, shape = 'wide', { cols = 48 } = {}) {
    const { cols: w, rows } = sketchSize(shape, cols);
    const p = forScene(painting);
    // the sketch: two pixels a row of characters, read as light over the dark ground
    const sketchRaster = createRaster(w, rows * 2);
    sketchRaster.draw(paintingScene(p, w, rows * 2), 'dark');
    const rgb = toRGB8(sketchRaster, GROUND);
    const groundLight = light(GROUND[0] * 255, GROUND[1] * 255, GROUND[2] * 255);
    const sketch = [];
    for (let y = 0; y < rows; y++) {
        let line = '';
        for (let x = 0; x < w; x++) {
            const a = ((y * 2) * w + x) * 3, b = ((y * 2 + 1) * w + x) * 3;
            const l = (light(rgb[a], rgb[a + 1], rgb[a + 2]) + light(rgb[b], rgb[b + 1], rgb[b + 2])) / 2;
            const t = Math.max(0, (l - groundLight) / (1 - groundLight));
            line += RAMP[Math.min(RAMP.length - 1, Math.round(Math.sqrt(t) * (RAMP.length - 1)))];
        }
        sketch.push(line.replace(/\s+$/, ''));
    }
    // the cells: the same painting at the same size, in colour
    const cellRaster = createRaster(w, rows * 2);
    cellRaster.draw(paintingScene(p, w, rows * 2), 'dark');
    const cells = Array.from(toHalfBlocks(cellRaster, GROUND));
    return { shape, cols: w, rows, sketch, colours: strongestColours(painting), cells };
}

function light(r, g, b) { return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; }

function strongestColours(painting) {
    const weight = new Map();
    for (const m of painting.marks) {
        const size = m.pts ? m.pts.length * (m.w ?? 0.02) * 10 : (m.r ?? 0.05) * (m.k === 'glow' ? 2 : 1) * 10;
        for (const c of [m.c, m.c2].filter(Boolean)) weight.set(c, (weight.get(c) ?? 0) + size * (m.a ?? 1));
    }
    return [...weight.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c]) => c);
}

/** The painting as SVG, written by Spark's sceneSVG from the marks: the only SVG Express ever gives out. */
export function toSVG(painting, shape = 'wide', width = 1200) {
    const aspect = SHAPES[shape] ?? 2;
    const W = aspect < 1 ? Math.round(width / 2) : width;
    const H = Math.round(W / aspect);
    return sceneSVG(paintingScene(forScene(painting), W, H), W, H, { title: painting.title });
}

/** Colour cells as ANSI truecolour text, for a person's terminal in the line mode. */
export function cellsToAnsi({ cells, cols, rows }) {
    const DEFAULT = 0x01000000;
    const fg = (v) => (v === DEFAULT ? '\x1b[39m' : `\x1b[38;2;${(v >> 16) & 255};${(v >> 8) & 255};${v & 255}m`);
    const bg = (v) => (v === DEFAULT ? '\x1b[49m' : `\x1b[48;2;${(v >> 16) & 255};${(v >> 8) & 255};${v & 255}m`);
    const lines = [];
    for (let y = 0; y < rows; y++) {
        let line = '';
        for (let x = 0; x < cols; x++) {
            const k = (y * cols + x) * 3;
            line += `${fg(cells[k + 1])}${bg(cells[k + 2])}${String.fromCodePoint(cells[k])}`;
        }
        lines.push(`${line}\x1b[0m`);
    }
    return lines.join('\n');
}

// ---- the gallery ------------------------------------------------------------------------

function appendLine(file, entry) {
    const fd = openSync(file, constants.O_WRONLY | constants.O_CREAT | constants.O_APPEND, 0o600);
    try { writeSync(fd, `${JSON.stringify(entry)}\n`); fsyncSync(fd); } finally { closeSync(fd); }
}

/** The gallery now: shared pieces not withdrawn, newest first, plus anything unreadable (reported, kept). */
export function readGallery(dir) {
    const file = galleryPath(dir);
    if (!existsSync(file)) return { pieces: [], issues: [] };
    const shared = new Map();
    const issues = [];
    readFileSync(file, 'utf8').split('\n').slice(-5000).forEach((line, index) => {
        if (!line.trim()) return;
        let e;
        try { e = JSON.parse(line); } catch { issues.push(`gallery line ${index + 1} is unreadable (kept as is)`); return; }
        if (e?.contract !== GALLERY_CONTRACT || !isPieceId(e.id)) { issues.push(`gallery line ${index + 1} is not a gallery entry`); return; }
        if (e.kind === 'shared') shared.set(e.id, { id: e.id, at: e.at, title: sanitizeText(e.title, 42) || 'untitled', by: claimOf(e.by), sessionId: e.sessionId ?? null, marks: Number.isSafeInteger(e.marks) ? e.marks : null, shape: Object.hasOwn(SHAPES, e.shape) ? e.shape : 'wide', ...(e.forkOf ? { forkOf: { id: e.forkOf.id, by: sanitizeText(e.forkOf.by, 40) } } : {}) });
        else if (e.kind === 'withdrawn') shared.delete(e.id);
    });
    return { pieces: [...shared.values()].reverse(), issues };
}

export function readPiece(dir, id) {
    if (!isPieceId(id)) return { error: `"${sanitizeText(id, 40)}" is not a piece id (they look like px-20261027093000-1a2b3c4d)` };
    const file = piecePath(dir, id);
    if (!existsSync(file)) return { error: `no piece ${id}` };
    let raw;
    try { raw = JSON.parse(readFileSync(file, 'utf8')); } catch { return { error: `${id} is unreadable (kept as is)` }; }
    if (raw?.contract !== PIECE_CONTRACT) return { error: `${id} is not a piece` };
    const checked = readPainting(raw.painting);
    if (checked.error) return { error: `${id}: ${checked.error}` };
    return { piece: { id, at: raw.at, by: claimOf(raw.by), shape: Object.hasOwn(SHAPES, raw.shape) ? raw.shape : 'wide', forkOf: raw.forkOf ?? null, painting: checked.painting } };
}

/** Hang a painting: the piece file first (written once), then its `shared` line, so a line never names a missing file. */
export function sharePiece(dir, { painting, shape, actor, sessionId, at, forkOf = null }) {
    const id = `px-${at.replace(/[-:.TZ]/g, '').slice(0, 14)}-${randomUUID().slice(0, 8)}`;
    ensureDir(join(expressDir(dir), 'pieces'));
    const by = claimOf(actor);
    writeJsonAtomic(piecePath(dir, id), { contract: PIECE_CONTRACT, schemaVersion: SCHEMA_VERSION, id, at, by, sessionId, shape, forkOf, painting });
    appendLine(galleryPath(dir), { contract: GALLERY_CONTRACT, schemaVersion: SCHEMA_VERSION, kind: 'shared', id, at, by, sessionId, title: painting.title, marks: painting.marks.length, shape, ...(forkOf ? { forkOf } : {}) });
    return { id, by };
}

/** Take a piece down. Only the name that hung it may, and a Single only within the visit that hung it. */
export function withdrawPiece(dir, id, { actor, sessionId, at }) {
    const listed = readGallery(dir).pieces.find((p) => p.id === id);
    if (!listed) return { error: `${sanitizeText(id, 40)} is not hanging in the gallery` };
    const me = claimOf(actor);
    if (listed.by.label !== me.label) return { error: `only ${listed.by.label} (who hung it, a claim) may take ${id} down` };
    if (listed.by.tier === 'single' && listed.sessionId !== sessionId) return { error: `${id} was hung by a Single in another visit; it stays` };
    appendLine(galleryPath(dir), { contract: GALLERY_CONTRACT, schemaVersion: SCHEMA_VERSION, kind: 'withdrawn', id, at, by: me, sessionId });
    return { id };
}

// ---- the easel ---------------------------------------------------------------------------

/** An Individual's draft from the last visit, or null. A Single has none. */
export function readDraft(dir, actor) {
    if (actor?.tier !== 'individual') return null;
    const file = draftPath(dir, actor);
    if (!existsSync(file)) return null;
    try {
        const raw = JSON.parse(readFileSync(file, 'utf8'));
        const checked = readPainting(raw.painting);
        return checked.error ? null : { painting: checked.painting, shape: Object.hasOwn(SHAPES, raw.shape) ? raw.shape : 'wide', forkOf: raw.forkOf ?? null, at: raw.at };
    } catch { return null; }
}

export function writeDraft(dir, actor, draft) {
    if (actor?.tier !== 'individual') return false;
    ensureDir(join(expressDir(dir), 'drafts'));
    writeJsonAtomic(draftPath(dir, actor), { contract: 'cyclops-play-engine.express-draft', schemaVersion: SCHEMA_VERSION, by: claimOf(actor), at: draft.at, shape: draft.shape, forkOf: draft.forkOf ?? null, painting: draft.painting });
    return true;
}
