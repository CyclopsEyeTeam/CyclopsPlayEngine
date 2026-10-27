// Best-scores boards: one append-only file a game, `boards/<game>.jsonl` under the lounge directory.
//
// A line is written once, when a run of a board game ends (lost, out of moves, or won); nothing is ever
// rewritten. A board ranks by score (higher first), then by fewer moves, then by who got there first.
// Runs are only compared under the same rules: each line carries a short hash of the game's checked kit,
// so a changed game starts a fresh board and older lines stay readable as history. Names are what each
// player said it was called (a claim, not an identity); a score is what that run recorded, not verified.
import { closeSync, constants, existsSync, fsyncSync, openSync, readdirSync, readFileSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import { ensureDir, sanitizeText } from './records.mjs';

export const BOARD_CONTRACT = 'cyclops.lounge.board.v1';
const GAME_ID = /^[a-z][a-z0-9-]{0,63}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const boardsDir = (dir) => join(dir, 'boards');
export const boardPath = (dir, game) => join(boardsDir(dir), `${game}.jsonl`);
/** The UTC day of a time in ms: the daily board's key and the daily seed's. */
export const utcDay = (ms) => new Date(ms).toISOString().slice(0, 10);

/** Add one finished run. Returns the entry as written. */
export function recordRun(dir, game, run) {
    if (!GAME_ID.test(game)) throw Error(`not a game id: ${game}`);
    ensureDir(boardsDir(dir));
    const entry = {
        contract: BOARD_CONTRACT, game, rules: String(run.rules), at: run.at,
        seed: run.seed ?? null, daily: run.daily ?? null,
        score: run.score, moves: run.moves, sim: run.sim,
        counters: run.counters ?? {}, ended: sanitizeText(run.ended ?? '', 80),
        by: { label: sanitizeText(run.by?.label ?? 'unknown', 40), tier: run.by?.tier === 'individual' ? 'individual' : 'single' },
        sessionId: run.sessionId ?? null,
    };
    const fd = openSync(boardPath(dir, game), constants.O_WRONLY | constants.O_CREAT | constants.O_APPEND, 0o600);
    try { writeSync(fd, `${JSON.stringify(entry)}\n`); fsyncSync(fd); } finally { closeSync(fd); }
    return entry;
}

/** Every readable line of a game's board, oldest first, plus anything unreadable (reported, kept). */
export function readBoard(dir, game) {
    if (!GAME_ID.test(String(game))) return { entries: [], issues: [`"${sanitizeText(game, 40)}" is not a game id`] };
    const file = boardPath(dir, game);
    if (!existsSync(file)) return { entries: [], issues: [] };
    const entries = [];
    const issues = [];
    readFileSync(file, 'utf8').split('\n').forEach((line, index) => {
        if (!line.trim()) return;
        let e;
        try { e = JSON.parse(line); } catch { issues.push(`board line ${index + 1} is unreadable (kept as is)`); return; }
        const ok = e?.contract === BOARD_CONTRACT && e.game === game && typeof e.rules === 'string'
            && Number.isFinite(e.score) && Number.isSafeInteger(e.moves) && e.moves >= 0 && typeof e.at === 'string';
        if (!ok) { issues.push(`board line ${index + 1} is not a board entry`); return; }
        entries.push({
            at: e.at, rules: sanitizeText(e.rules, 16), seed: Number.isSafeInteger(e.seed) ? e.seed : null, daily: DATE.test(e.daily ?? '') ? e.daily : null,
            score: e.score, moves: e.moves, sim: Number.isFinite(e.sim) ? e.sim : null,
            counters: Object.fromEntries(Object.entries(e.counters && typeof e.counters === 'object' ? e.counters : {}).filter(([k, v]) => /^[a-z][a-z0-9-]{0,31}$/.test(k) && Number.isSafeInteger(v)).slice(0, 8)),
            ended: sanitizeText(e.ended ?? '', 80),
            by: { label: sanitizeText(e.by?.label ?? 'unknown', 40), tier: e.by?.tier === 'individual' ? 'individual' : 'single', authenticated: false },
            sessionId: typeof e.sessionId === 'string' ? sanitizeText(e.sessionId, 64) : null,
        });
    });
    return { entries, issues };
}

const better = (a, b) => b.score - a.score || a.moves - b.moves || (a.at < b.at ? -1 : a.at > b.at ? 1 : 0);

/**
 * A board as standings: the all-time list and today's daily-seed list under one set of rules (the given
 * rules, else those of the newest run), each best-first, plus where one run (by sessionId) placed.
 */
export function standings(dir, game, { rules = null, today, top = 10, sessionId = null } = {}) {
    const { entries, issues } = readBoard(dir, game);
    const current = rules ?? entries.at(-1)?.rules ?? null;
    const same = entries.filter((e) => e.rules === current);
    const allTime = [...same].sort(better);
    const daily = same.filter((e) => e.daily && e.daily === today).sort(better);
    const place = (list) => { const i = sessionId ? list.findIndex((e) => e.sessionId === sessionId) : -1; return i < 0 ? null : i + 1; };
    return {
        game, rules: current, today, runs: same.length, otherRules: entries.length - same.length,
        allTime: allTime.slice(0, top), daily: daily.slice(0, top), dailyRuns: daily.length,
        ...(sessionId ? { placed: { allTime: place(allTime), daily: place(daily) } } : {}),
        ranking: 'score (higher first), then fewer moves, then earlier',
        note: 'names are claims, not identities; scores are what each run recorded',
        issues,
    };
}

/** Games that have a board here. */
export function boardGames(dir) {
    const d = boardsDir(dir);
    if (!existsSync(d)) return [];
    return readdirSync(d).filter((f) => f.endsWith('.jsonl')).map((f) => f.slice(0, -6)).filter((g) => GAME_ID.test(g)).sort();
}
