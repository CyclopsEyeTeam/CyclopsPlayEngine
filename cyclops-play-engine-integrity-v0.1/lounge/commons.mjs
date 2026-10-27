// The Commons' record: what visitors left, and where each one was when they
// left. This is the social memory of the Commons, kept by the lounge, and it
// is deliberately NOT a saved World: every visit is a fresh PlayMode over a
// map authored from this record at entry, and the live World is discarded on
// stop as always. Contract: COMMONS-RECORD-CONTRACT.md.
//
// Layout under the lounge directory, beside (never inside) the session records:
//   commons/traces.jsonl           append-only: mark / contribution
//   commons/returns/<key>.json     one return point per participant key, replaced atomically
//
// A participant is a claim: the key is the sanitized actor label (plus the
// Chat participant id when the session carries one). Nothing here
// authenticates anyone; every record says so.
import { closeSync, constants, existsSync, fsyncSync, openSync, readFileSync, readdirSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import { ensureDir, isId, sanitizeText, writeJsonAtomic } from './records.mjs';

export const COMMONS_TRACE_CONTRACT = 'cyclops-play-engine.commons-trace';
export const COMMONS_RETURN_CONTRACT = 'cyclops-play-engine.commons-return';
export const COMMONS_SCHEMA_VERSION = 1;
export const MARK_MAX = 200;
export const TRACE_KINDS = Object.freeze(['mark', 'contribution']);

export const commonsDir = (dir) => join(dir, 'commons');
export const tracesPath = (dir) => join(commonsDir(dir), 'traces.jsonl');
export const returnsDir = (dir) => join(commonsDir(dir), 'returns');

/** A participant's key: the label as claimed, made safe for a file name, plus the Chat participant id when bound. */
export function participantKey(actor) {
    const label = sanitizeText(actor?.label ?? 'agent', 40).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'agent';
    return isId(actor?.participantId) ? `${label}~${actor.participantId}` : label;
}

const claimOf = (actor) => ({ label: sanitizeText(actor?.label ?? 'unknown', 40) || 'unknown', host: sanitizeText(actor?.host ?? '', 24) || null, participantId: isId(actor?.participantId) ? actor.participantId : null, authenticated: false });
const isIso = (value) => typeof value === 'string' && Number.isFinite(Date.parse(value));
const point = (value) => (value && Number.isFinite(value.x) && Number.isFinite(value.y) ? { x: value.x, y: value.y } : null);

/** One validated, sanitized trace, or null with an issue. Unknown fields are dropped. */
export function normalizeTrace(raw) {
    if (!raw || typeof raw !== 'object' || raw.contract !== COMMONS_TRACE_CONTRACT || raw.schemaVersion !== COMMONS_SCHEMA_VERSION) return { trace: null, issue: 'not a Commons trace' };
    if (!TRACE_KINDS.includes(raw.kind) || !isIso(raw.at) || !isId(raw.place)) return { trace: null, issue: 'trace has no usable kind, time or place' };
    const trace = { kind: raw.kind, at: raw.at, sessionId: isId(raw.sessionId) ? raw.sessionId : null, actor: claimOf(raw.actor), place: raw.place };
    if (raw.kind === 'mark') {
        const text = sanitizeText(raw.text, MARK_MAX);
        if (!text) return { trace: null, issue: 'mark has no text' };
        trace.text = text;
        trace.position = point(raw.position);
    } else {
        if (!isId(raw.state)) return { trace: null, issue: 'contribution has no state' };
        trace.state = raw.state;
    }
    return { trace, issue: null };
}

/** Every readable trace, oldest first, plus what could not be read (reported, never repaired). */
export function readTraces(dir, { limit = 1000 } = {}) {
    const path = tracesPath(dir);
    if (!existsSync(path)) return { traces: [], issues: [] };
    const traces = [];
    const issues = [];
    readFileSync(path, 'utf8').split('\n').forEach((line, index) => {
        if (!line.trim()) return;
        let raw;
        try { raw = JSON.parse(line); } catch { issues.push(`traces line ${index + 1} is unreadable (kept as is)`); return; }
        const { trace, issue } = normalizeTrace(raw);
        if (trace) traces.push(trace); else issues.push(`traces line ${index + 1}: ${issue}`);
    });
    return { traces: traces.slice(-Math.max(0, limit)), issues };
}

/** Append one trace (O_APPEND, synced). The caller has already seen the World complete the act. */
export function appendTrace(dir, { kind, at, sessionId, actor, place, text = null, position = null, state = null }) {
    const entry = { contract: COMMONS_TRACE_CONTRACT, schemaVersion: COMMONS_SCHEMA_VERSION, kind, at, sessionId, actor: claimOf(actor), place,
        ...(kind === 'mark' ? { text: sanitizeText(text, MARK_MAX), position: point(position) } : { state }) };
    const { trace, issue } = normalizeTrace(entry);
    if (!trace) throw Error(`refusing to record a trace: ${issue}`);
    const file = tracesPath(dir);
    ensureDir(commonsDir(dir));
    // The same append discipline as the lounge ledger: one complete line, O_APPEND, synced before returning.
    const fd = openSync(file, constants.O_WRONLY | constants.O_CREAT | constants.O_APPEND, 0o600);
    try { writeSync(fd, `${JSON.stringify(entry)}\n`); fsyncSync(fd); } finally { closeSync(fd); }
    return { trace, file };
}

/** The return point a participant key left last time, or null. */
export function readReturn(dir, key) {
    const file = join(returnsDir(dir), `${key}.json`);
    if (!existsSync(file)) return null;
    let raw;
    try { raw = JSON.parse(readFileSync(file, 'utf8')); } catch { return { issue: `${key}.json is unreadable (kept as is)` }; }
    if (raw?.contract !== COMMONS_RETURN_CONTRACT || raw.schemaVersion !== COMMONS_SCHEMA_VERSION || !point(raw.position) || !isIso(raw.at)) return { issue: `${key}.json is not a Commons return point` };
    return { key, actor: claimOf(raw.actor), at: raw.at, position: point(raw.position), seat: isId(raw.seat) ? raw.seat : null, visits: Number.isSafeInteger(raw.visits) && raw.visits > 0 ? raw.visits : 1, sessionId: isId(raw.sessionId) ? raw.sessionId : null };
}

/** Write a participant's return point: where they stood when they left, and the bench they held if any. */
export function writeReturn(dir, { actor, at, position, seat = null, sessionId, visits }) {
    const key = participantKey(actor);
    const record = { contract: COMMONS_RETURN_CONTRACT, schemaVersion: COMMONS_SCHEMA_VERSION, key, actor: claimOf(actor), at, position: point(position), seat, sessionId, visits,
        note: 'A return point for a claimed participant label; the label is not authenticated. It is not a saved World and not an engineering checkpoint.' };
    writeJsonAtomic(join(returnsDir(dir), `${key}.json`), record);
    return { key, record };
}

export function listReturns(dir) {
    const folder = returnsDir(dir);
    if (!existsSync(folder)) return [];
    return readdirSync(folder).filter((name) => name.endsWith('.json')).map((name) => readReturn(dir, name.slice(0, -5))).filter(Boolean);
}
