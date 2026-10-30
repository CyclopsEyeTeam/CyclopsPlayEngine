// Tables: two seats, one game, turn by turn — a person in their terminal and an
// agent in its own session, or any two participants.
//
// No server and no shared process. A table is a folder in the lounge directory
// with an append-only log of moves; each seat's own lounge process plays the same
// seeded game and replays every move in order, so both Worlds come out the same.
// Each seat writes a digest of its World after every move; a disagreement is
// reported, never smoothed over.
//
//   tables/<id>/table.json          the game, its seed and rules (written once)
//   tables/<id>/seats/<n>.json      who sits where (each claimed once: first claim wins)
//   tables/<id>/moves/<000001>.json one move each (each written once: whoever writes first moved)
//   tables/<id>/moves/<000001>.<n>  seat n's World digest after that move
//   tables/<id>/result.json         how it ended (the first seat to see the end writes it)
//
// Every file is created once (linked into place, never overwritten), so two seats
// can never both take a seat or both make move n. Names are claims; nothing here authenticates anyone.
import { closeSync, existsSync, fsyncSync, linkSync, openSync, readFileSync, readdirSync, statSync, unlinkSync, writeSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { ensureDir, sanitizeText } from './records.mjs';

export const TABLE_CONTRACT = 'cyclops.lounge.table.v1';
const TABLE_ID = /^t-[a-z0-9]{6}$/;
const MOVE_FILE = /^(\d{6})\.json$/;
const DIGEST_FILE = /^(\d{6})\.(\d)$/;
const OPEN_FOR_MS = 60 * 60 * 1000;

export const isTableId = (value) => typeof value === 'string' && TABLE_ID.test(value);
export const tablesDir = (dir) => join(dir, 'tables');
const tablePath = (dir, id) => join(tablesDir(dir), id);
const moveName = (n) => String(n).padStart(6, '0');

/**
 * Write a new file once, whole: false when it already exists (someone else wrote it first). The text goes to a
 * private file in the same folder first and is then linked into place, so a reader never sees half a file.
 */
function createOnce(path, text) {
    const temp = `${path}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
    const fd = openSync(temp, 'wx', 0o644);
    try { writeSync(fd, text); fsyncSync(fd); } finally { closeSync(fd); }
    try { linkSync(temp, path); return true; }
    catch (error) { if (error.code === 'EEXIST') return false; throw error; }
    finally { try { unlinkSync(temp); } catch {} }
}

const readJson = (path) => { try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return null; } };
const who = (actor) => ({ label: sanitizeText(actor?.label ?? 'unknown', 40), tier: actor?.tier ?? 'single', authenticated: false });

export function newTableId() {
    const letters = 'abcdefghijkmnpqrstuvwxyz23456789';
    return `t-${[...randomBytes(6)].map((b) => letters[b % letters.length]).join('')}`;
}

/** Open a table for `game` and take seat 1. */
export function openTable(dir, { game, title, seats = 2, seed, rules, actor, sessionId, at }) {
    for (let attempt = 0; attempt < 5; attempt++) {
        const id = newTableId();
        const path = tablePath(dir, id);
        if (existsSync(path)) continue;
        ensureDir(join(path, 'seats'));
        ensureDir(join(path, 'moves'));
        const table = { contract: TABLE_CONTRACT, id, game, title, seats, seed, rules, openedAt: at, openedBy: who(actor) };
        if (!createOnce(join(path, 'table.json'), `${JSON.stringify(table)}\n`)) continue;
        createOnce(join(path, 'seats', '1.json'), `${JSON.stringify({ seat: 1, by: who(actor), sessionId, at })}\n`);
        return { id, table };
    }
    throw new Error('could not find a free table id');
}

/** Take the first empty seat at a table. */
export function joinTable(dir, id, { actor, sessionId, at }) {
    const read = readTable(dir, id);
    if (read.error) return { error: read.error };
    if (read.result) return { error: `table ${id} has finished: ${read.result.text}` };
    for (let seat = 1; seat <= read.table.seats; seat++) {
        if (read.seats[seat]) continue;
        if (createOnce(join(tablePath(dir, id), 'seats', `${seat}.json`), `${JSON.stringify({ seat, by: who(actor), sessionId, at })}\n`)) return { seat };
    }
    return { error: `table ${id} is full` };
}

/** Everything a table holds, in order. Unreadable files are named in `issues`, never guessed at. */
export function readTable(dir, id) {
    if (!isTableId(id)) return { error: `"${sanitizeText(id, 24)}" is not a table id (t- and six letters or digits)` };
    const path = tablePath(dir, id);
    const table = readJson(join(path, 'table.json'));
    if (!table || table.contract !== TABLE_CONTRACT) return { error: `no table ${id} here` };
    const seats = {};
    const issues = [];
    for (let seat = 1; seat <= table.seats; seat++) {
        const file = join(path, 'seats', `${seat}.json`);
        if (!existsSync(file)) continue;
        const entry = readJson(file);
        if (entry) seats[seat] = entry; else issues.push(`seat ${seat} is unreadable`);
    }
    const moves = [];
    const digests = {};
    let names = [];
    try { names = readdirSync(join(path, 'moves')).sort(); } catch {}
    for (const name of names) {
        const move = MOVE_FILE.exec(name);
        if (move) {
            const entry = readJson(join(path, 'moves', name));
            if (!entry || entry.n !== Number(move[1])) { issues.push(`move ${Number(move[1])} is unreadable`); break; }
            moves.push(entry);
            continue;
        }
        const digest = DIGEST_FILE.exec(name);
        if (digest) {
            const n = Number(digest[1]);
            (digests[n] ??= {})[Number(digest[2])] = readFileSync(join(path, 'moves', name), 'utf8').trim();
        }
    }
    // Moves are numbered from 1 with no gaps; anything after a gap is not part of the game.
    const inOrder = [];
    for (const move of moves) { if (move.n !== inOrder.length + 1) { issues.push(`move ${move.n} follows a gap and is ignored`); break; } inOrder.push(move); }
    const result = readJson(join(path, 'result.json'));
    return { table, seats, moves: inOrder, digests, result, issues };
}

/** Make move n: false when move n already exists (the other seat moved first). */
export function writeMove(dir, id, move) {
    return createOnce(join(tablePath(dir, id), 'moves', `${moveName(move.n)}.json`), `${JSON.stringify(move)}\n`);
}

/** This seat's World digest after move n. */
export function writeDigest(dir, id, n, seat, digest) {
    return createOnce(join(tablePath(dir, id), 'moves', `${moveName(n)}.${seat}`), `${digest}\n`);
}

/** How the table ended, once: the first seat to see the end writes it. */
export function writeResult(dir, id, result) {
    return createOnce(join(tablePath(dir, id), 'result.json'), `${JSON.stringify(result)}\n`);
}

/** Tables in this lounge, newest first: open ones (a seat free, opened within the hour), playing ones, finished ones. */
export function listTables(dir, { now = Date.now(), limit = 20, live = new Set() } = {}) {
    let ids = [];
    try { ids = readdirSync(tablesDir(dir)).filter((name) => TABLE_ID.test(name)); } catch { return []; }
    const out = [];
    for (const id of ids) {
        const read = readTable(dir, id);
        if (read.error) continue;
        const { table, seats, moves, result } = read;
        let updated = Date.parse(table.openedAt) || 0;
        try { updated = Math.max(updated, statSync(join(tablePath(dir, id), 'moves')).mtimeMs); } catch {}
        const full = Object.keys(seats).length >= table.seats;
        const state = result ? 'finished' : !full ? (now - (Date.parse(table.openedAt) || 0) < OPEN_FOR_MS ? 'open' : 'stale') : 'playing';
        out.push({
            id, game: table.game, title: table.title, state, moves: moves.length, updatedAt: new Date(updated).toISOString(),
            seats: Object.values(seats).map((s) => ({ seat: s.seat, by: s.by, here: live.has(s.sessionId) })),
            ...(result ? { result: { winner: result.winner, text: result.text } } : {}),
        });
    }
    return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, limit);
}
