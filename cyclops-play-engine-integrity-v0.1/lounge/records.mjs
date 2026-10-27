// Lounge records: the only thing the Agent Play Lounge shares with anything
// else. A session record says who entered which creation, what state the
// session is in, exactly how much time it has used and what the Owner's
// current limits are. Every figure is either measured exactly or printed as
// "not measured"; nothing here estimates.
//
// Layout under the lounge directory (CYCLOPS_PLAY_LOUNGE_DIR, else
// ${XDG_STATE_HOME:-~/.local/state}/cyclops-play-engine/lounge):
//   sessions/<sessionId>.json   one record per session, replaced atomically
//   ledger.jsonl                append-only: entered / stopped / remark
//   limits.json                 the Owner's current settings (optional)
//
// Readers (the Cyclops CLI project page) treat every string as source text:
// records are sanitized on the way in and on the way out, and a malformed
// file is reported, never repaired or deleted.
import { randomUUID } from 'node:crypto';
import { closeSync, constants, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync, writeSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

export const CONTRACT = 'cyclops-play-engine.lounge-session';
export const SCHEMA_VERSION = 1;
export const LOUNGE_VERSION = 'agent-play-lounge-v0';
/** What a stopped session saved. Play mode discards its live World on stop; only the outcome and the authored map remain. */
export const SAVED = 'saved: outcome + authored map; live world not saved';
/** Typed reasons a session stops. A reader may show these words; it never invents others. */
export const STOP_REASONS = Object.freeze(['limit_session', 'limit_daily', 'budget', 'concurrency', 'left', 'host_closed']);
export const NOT_MEASURED = 'not measured';

/** Defaults apply only where limits.json says nothing; each limit carries its own source. */
export const DEFAULT_LIMITS = Object.freeze({ sessionSeconds: 1800, dailySeconds: 7200, moves: 400, concurrency: 3 });

export function loungeDir(env = process.env) {
    if (env.CYCLOPS_PLAY_LOUNGE_DIR) return env.CYCLOPS_PLAY_LOUNGE_DIR;
    const state = env.XDG_STATE_HOME || join(homedir(), '.local', 'state');
    return join(state, 'cyclops-play-engine', 'lounge');
}

/** Source text for a terminal: no escapes or control characters, single spaces, bounded length. */
export function sanitizeText(value, max = 120) {
    const text = String(value ?? '')
        .replace(/\x1b\][\s\S]*?(?:\x07|\x1b\\)/g, '')
        .replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '')
        .replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    return text.length > max ? `${text.slice(0, Math.max(0, max - 1))}…` : text;
}

const ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
export const isId = (value) => typeof value === 'string' && ID.test(value);
const isIso = (value) => typeof value === 'string' && Number.isFinite(Date.parse(value));
const finiteOrNull = (value) => (Number.isFinite(value) ? value : null);

// ---- files ---------------------------------------------------------------------

export function ensureDir(path) {
    mkdirSync(path, { recursive: true, mode: 0o700 });
}

/** Same-directory temp file, fsync, rename, directory fsync: a reader never sees a torn record. */
export function writeJsonAtomic(path, value) {
    const dir = dirname(path);
    ensureDir(dir);
    const temp = join(dir, `.lounge-${randomUUID()}.tmp`);
    const fd = openSync(temp, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL, 0o600);
    try { writeFileSync(fd, `${JSON.stringify(value, null, 2)}\n`); fsyncSync(fd); }
    catch (error) { try { unlinkSync(temp); } catch {} throw error; }
    finally { closeSync(fd); }
    try { renameSync(temp, path); }
    catch (error) { try { unlinkSync(temp); } catch {} throw error; }
    const directory = openSync(dir, constants.O_RDONLY | constants.O_DIRECTORY);
    try { fsyncSync(directory); } finally { closeSync(directory); }
}

export const sessionsDir = (dir) => join(dir, 'sessions');
export const sessionPath = (dir, sessionId) => join(sessionsDir(dir), `${sessionId}.json`);
export const ledgerPath = (dir) => join(dir, 'ledger.jsonl');
export const limitsPath = (dir) => join(dir, 'limits.json');

/** One complete line, appended with O_APPEND and synced before the call returns. */
export function appendLedger(dir, entry) {
    ensureDir(dir);
    const line = `${JSON.stringify(entry)}\n`;
    const fd = openSync(ledgerPath(dir), constants.O_WRONLY | constants.O_CREAT | constants.O_APPEND, 0o600);
    try { writeSync(fd, line); fsyncSync(fd); } finally { closeSync(fd); }
    return entry;
}

export function readLedger(dir, { limit = 200 } = {}) {
    const path = ledgerPath(dir);
    if (!existsSync(path)) return { entries: [], issues: [] };
    const issues = [];
    const entries = [];
    const lines = readFileSync(path, 'utf8').split('\n');
    lines.forEach((line, index) => {
        if (!line.trim()) return;
        try {
            const entry = JSON.parse(line);
            if (entry && typeof entry === 'object' && typeof entry.kind === 'string') entries.push(entry);
            else issues.push(`ledger line ${index + 1} is not a lounge entry`);
        } catch { issues.push(`ledger line ${index + 1} is unreadable (kept as is)`); }
    });
    return { entries: entries.slice(-Math.max(0, limit)), issues };
}

// ---- limits -----------------------------------------------------------------------

/**
 * The Owner's current limits: each field is { value, source } where source is
 * 'owner-setting' (read from limits.json now) or 'default' (no setting). A
 * limits.json that cannot be read leaves every field at its default and says so.
 */
export function readLimits(dir) {
    const path = limitsPath(dir);
    const issues = [];
    let raw = null;
    if (existsSync(path)) {
        try { raw = JSON.parse(readFileSync(path, 'utf8')); }
        catch (error) { issues.push(`limits.json is unreadable (${error.message}); defaults apply`); raw = null; }
        if (raw !== null && (typeof raw !== 'object' || Array.isArray(raw))) { issues.push('limits.json is not an object; defaults apply'); raw = null; }
    }
    const limits = {};
    for (const [key, fallback] of Object.entries(DEFAULT_LIMITS)) {
        const value = raw?.[key];
        if (value === undefined || value === null) { limits[key] = { value: fallback, source: 'default' }; continue; }
        if (!Number.isFinite(value) || value < 0) { issues.push(`limits.json ${key} is not a non-negative number; default applies`); limits[key] = { value: fallback, source: 'default' }; continue; }
        limits[key] = { value, source: 'owner-setting' };
    }
    return { limits, issues, path: existsSync(path) ? path : null };
}

export const limitLabel = (limit) => (limit.source === 'owner-setting' ? 'current Owner setting' : 'default, no Owner setting');

// ---- records ----------------------------------------------------------------------

/** Freshness window: three heartbeats, at least 15 s. A record older than this says nothing about now. */
export function freshnessWindowMs(record) {
    const heartbeat = Number.isFinite(record?.heartbeatSeconds) ? record.heartbeatSeconds : 5;
    return Math.max(15000, 3 * heartbeat * 1000);
}

export function isFresh(record, now = Date.now()) {
    if (!record || record.state === 'stopped') return false;
    const updated = Date.parse(record.updatedAt);
    return Number.isFinite(updated) && now - updated <= freshnessWindowMs(record) && updated <= now + 60000;
}

/**
 * Validate and sanitize one raw record. Returns { record, issues }; `record` is
 * null when the file is not a lounge session record at all. Unknown fields are dropped.
 */
export function normalizeRecord(raw) {
    const issues = [];
    if (!raw || typeof raw !== 'object' || raw.contract !== CONTRACT || raw.schemaVersion !== SCHEMA_VERSION) return { record: null, issues: ['not a lounge session record'] };
    if (!isId(raw.sessionId)) return { record: null, issues: ['record has no usable sessionId'] };
    if (!isIso(raw.startedAt) || !isIso(raw.updatedAt)) return { record: null, issues: [`record ${raw.sessionId} has unreadable times`] };
    const state = ['entered', 'playing', 'stopped'].includes(raw.state) ? raw.state : null;
    if (!state) return { record: null, issues: [`record ${raw.sessionId} has an unknown state`] };
    const actor = raw.actor && typeof raw.actor === 'object' ? raw.actor : {};
    const creation = raw.creation && typeof raw.creation === 'object' ? raw.creation : {};
    const time = raw.timeUsed && typeof raw.timeUsed === 'object' ? raw.timeUsed : {};
    const meter = raw.meter && typeof raw.meter === 'object' ? raw.meter : {};
    const limit = (entry) => (entry && typeof entry === 'object' && Number.isFinite(entry.limit)
        ? { limit: entry.limit, source: entry.source === 'owner-setting' ? 'owner-setting' : 'default' } : null);
    const stop = raw.stop && typeof raw.stop === 'object' && STOP_REASONS.includes(raw.stop.reason)
        ? { reason: raw.stop.reason, at: isIso(raw.stop.at) ? raw.stop.at : null, detail: sanitizeText(raw.stop.detail ?? '', 160) }
        : null;
    if (state === 'stopped' && !stop) issues.push(`record ${raw.sessionId} stopped without a typed reason`);
    const pending = raw.meter?.pending && typeof raw.meter.pending === 'object'
        ? { command: sanitizeText(raw.meter.pending.command ?? '', 24), seconds: finiteOrNull(raw.meter.pending.seconds) }
        : null;
    return {
        issues,
        record: {
            sessionId: raw.sessionId,
            state,
            startedAt: raw.startedAt,
            updatedAt: raw.updatedAt,
            heartbeatSeconds: Number.isFinite(raw.heartbeatSeconds) && raw.heartbeatSeconds > 0 ? raw.heartbeatSeconds : 5,
            actor: {
                tier: ['single', 'individual'].includes(actor.tier) ? actor.tier : null,
                label: sanitizeText(actor.label ?? 'unknown', 40) || 'unknown',
                host: sanitizeText(actor.host ?? '', 24) || null,
                participantId: isId(actor.participantId) ? actor.participantId : null,
                roomId: isId(actor.roomId) ? actor.roomId : null,
                leaseId: isId(actor.leaseId) ? actor.leaseId : null,
                authenticated: false,
            },
            creation: { id: isId(creation.id) ? creation.id : null, title: sanitizeText(creation.title ?? creation.id ?? 'unknown creation', 60) || 'unknown creation' },
            timeUsed: {
                wallSeconds: finiteOrNull(time.wallSeconds),
                simSeconds: finiteOrNull(time.simSeconds),
                measured: time.wallSeconds !== undefined && Number.isFinite(time.wallSeconds) ? 'exact' : NOT_MEASURED,
            },
            moves: Number.isSafeInteger(raw.moves) && raw.moves >= 0 ? raw.moves : null,
            meter: {
                session: limit(meter.session),
                daily: meter.daily && typeof meter.daily === 'object' ? { ...limit(meter.daily), usedSecondsAtEnter: finiteOrNull(meter.daily.usedSecondsAtEnter) } : null,
                moves: limit(meter.moves),
                concurrency: meter.concurrency && typeof meter.concurrency === 'object' ? { ...limit(meter.concurrency), live: Number.isSafeInteger(meter.concurrency.live) ? meter.concurrency.live : null } : null,
                tokens: NOT_MEASURED,
                cpuMemory: NOT_MEASURED,
                pending,
            },
            outcome: raw.outcome && typeof raw.outcome === 'object'
                ? Object.fromEntries(Object.entries(raw.outcome).slice(0, 12).map(([key, value]) => [sanitizeText(key, 32), typeof value === 'number' || typeof value === 'boolean' ? value : sanitizeText(value, 80)]))
                : {},
            stop,
            saved: state === 'stopped' ? SAVED : null,
        },
    };
}

/** Every readable session record under the lounge directory, newest update first, plus what could not be read. */
export function readSessions(dir) {
    const folder = sessionsDir(dir);
    if (!existsSync(folder)) return { records: [], issues: [] };
    const records = [];
    const issues = [];
    let names = [];
    try { names = readdirSync(folder).filter((name) => name.endsWith('.json')); }
    catch (error) { return { records: [], issues: [`sessions folder unreadable (${error.message})`] }; }
    for (const name of names) {
        let raw;
        try { raw = JSON.parse(readFileSync(join(folder, name), 'utf8')); }
        catch { issues.push(`${name} is unreadable (kept as is)`); continue; }
        const { record, issues: own } = normalizeRecord(raw);
        issues.push(...own.map((issue) => `${name}: ${issue}`));
        if (record) records.push(record);
    }
    records.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
    return { records, issues };
}

/** Live sessions: fresh records that have not stopped. Everything else says nothing about now. */
export function liveSessions(dir, now = Date.now()) {
    return readSessions(dir).records.filter((record) => isFresh(record, now));
}

const utcDay = (iso) => (Number.isFinite(Date.parse(iso)) ? new Date(iso).toISOString().slice(0, 10) : null);

/**
 * Exactly measured wall seconds spent in the lounge on the UTC day of `now`:
 * stopped sessions from the ledger plus the current use of live sessions.
 * `excludeSessionId` leaves one session's own use out, so it can add its own.
 */
export function dailyUsedSeconds(dir, { now = Date.now(), excludeSessionId = null } = {}) {
    const today = utcDay(new Date(now).toISOString());
    let used = 0;
    for (const entry of readLedger(dir, { limit: 5000 }).entries) {
        if (entry.kind !== 'stopped' || entry.sessionId === excludeSessionId) continue;
        if (utcDay(entry.startedAt) !== today || !Number.isFinite(entry.wallSeconds)) continue;
        used += entry.wallSeconds;
    }
    for (const record of liveSessions(dir, now)) {
        if (record.sessionId === excludeSessionId || utcDay(record.startedAt) !== today) continue;
        if (Number.isFinite(record.timeUsed.wallSeconds)) used += record.timeUsed.wallSeconds;
    }
    return used;
}
