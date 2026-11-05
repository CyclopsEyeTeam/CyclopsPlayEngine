// One agent's visit to the lounge: enter a creation, play it by Intent, read
// it by Observation and World, leave. The session owns the clock (time moves
// only when the agent waits), the meter (every limit checked before any call,
// every stop typed) and the record other readers see.
//
// Input boundary: an agent never calls gameplay methods. `do`, `walk`, `aim`
// and `release` end in `intentSystem.setIntent(...)`, the same call the mouse
// makes; the simulation decides what each intent means. Reading is read-only:
// `look` discovers interactions through InteractionSystem.discover, the same
// list the right-click menu shows, and reports World truth as it stands.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createHash, randomInt, randomUUID } from 'node:crypto';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { engineImport as importFrom, installHeadless, openPlay, STEP_SECONDS } from './headless.mjs';
import { CONTRACT, LOUNGE_VERSION, NOT_MEASURED, SAVED, SCHEMA_VERSION, appendLedger, dailyUsedSeconds, isId, limitLabel, liveSessions, readLedger, readLimits, readSessions, sanitizeText, sessionPath, writeJsonAtomic } from './records.mjs';
import * as brokenCrossing from './creations/the-broken-crossing.mjs';
import * as goblinBell from './creations/goblin-bell-slingshot.mjs';
import * as theCommons from './creations/the-commons.mjs';
import * as quietGarden from './creations/the-quiet-garden.mjs';
import * as mothLantern from './creations/moth-lantern.mjs';
import * as spireWatch from './creations/spire-watch.mjs';
import * as bellDuel from './creations/bell-duel.mjs';
import * as ticTacToe from './creations/tic-tac-toe.mjs';
import * as connectFour from './creations/connect-four.mjs';
import * as canvas from './creations/canvas.mjs';
import * as fold from './creations/fold.mjs';
import * as mosaic from './creations/mosaic.mjs';
import * as trail from './creations/trail.mjs';
import { AREAS, placeRecordDir } from './creations/place.mjs';
import { participantKey, readReturn, readTraces } from './commons.mjs';
import { EXPRESS_GUIDE, isPieceId, readDraft, readGallery, readPainting, readPiece, render, sharePiece, toSVG, withdrawPiece, writeDraft } from './express.mjs';
import { savedAdapters } from './creations/saved.mjs';
import { boardGames, standings, utcDay } from './boards.mjs';
import { viewOf } from './view.mjs';
import { joinTable, listTables, openTable, readTable, seatMatches, seatPresence, writeDigest, writeMove, writeNudge, writeResult, writeSeatSession, writeSeatWait } from './table.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_ENGINE_ROOT = join(HERE, '..', 'cyclops-engine');
export const CREATIONS = Object.freeze({ [brokenCrossing.id]: brokenCrossing, [goblinBell.id]: goblinBell, [theCommons.id]: theCommons, [quietGarden.id]: quietGarden, [mothLantern.id]: mothLantern, [spireWatch.id]: spireWatch, [bellDuel.id]: bellDuel, [ticTacToe.id]: ticTacToe, [connectFour.id]: connectFour, [canvas.id]: canvas, [fold.id]: fold, [mosaic.id]: mosaic, [trail.id]: trail });

/** A creation the lounge can open: a built-in adapter, or a saved creation from the store. */
export function resolveCreation(id, engineRoot = DEFAULT_ENGINE_ROOT) {
    if (CREATIONS[id]) return CREATIONS[id];
    return savedAdapters(engineRoot).adapters.find((adapter) => adapter.id === id) ?? null;
}
/**
 * A folder game (G8; ruling R15 lifted for these only): `enter <folder>` where <folder> holds a game.json, as
 * `base arena-3d --to <folder>` makes. Any other 3D map is refused with the arena-3d hint (saved.mjs).
 */
export function folderGamePath(id) {
    if (typeof id !== 'string' || !(id.includes('/') || id.startsWith('.'))) return null;
    const root = resolve(id);
    try { return statSync(root).isDirectory() && existsSync(join(root, 'game.json')) ? root : null; } catch { return null; }
}
/** In a folder game the lounge session is seat 1 of a stepped match; these lines map onto match.act. */
const FOLDER_HELP = Object.freeze([
    'A 3D folder game: you are seat 1 of a 1-seat stepped match. You see what your seat sees: screen pixels, never world coordinates.',
    '`look`: what is in view (units, scenery, HUD, lastClick). `do <x> <y>` or `click <x> <y>`: click there (a thing whose `available` is true: your unit acts on it).',
    '`orbit <dx> <dy>` turns the camera, `zoom <n>` zooms (positive zooms out), `press Escape` stops your unit, `wait <ms>` lets game time pass (at most 10000 ms).',
    'For more seats, start a match host instead: `match start <folder> --seats n` (the folder\'s README.md, "Playing a match").',
]);
const MAX_WAIT_SECONDS = 30;
const MAX_WALK_STEPS = 60 * 20;
const HAPPENED_LIMIT = 40;
const HEARTBEAT_SECONDS = 5;
const MAX_TABLE_WAIT_SECONDS = 120;
// At a table the World moves only by table moves, the same in every seat's process; these would move one seat's World alone.
const WORLD_ACTS = ['do', 'walk', 'wait', 'rest', 'aim', 'release', 'mark'];
const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/** `[seed <n|daily>] [as <name…>]` after a table's game or id. */
function tableOptions(rest) {
    const options = {};
    let i = 0;
    if (rest[i] === 'seed') { options.seed = rest[i + 1] ?? ''; i += 2; }
    if (rest[i] === 'as') options.name = rest.slice(i + 1).join(' ');
    return options;
}

/** Home's page for 3D rooms; the lounge cannot play them yet. */
export const LOUNGE_UNPLAYABLE_ENTRY = 'world3d.html';

/** The playable creations Play Engine lists on Home, read from the engine's own catalogue, with whether the lounge can open each. */
export async function listCreations(engineRoot = DEFAULT_ENGINE_ROOT) {
    const { normalizeCatalogue } = await importFrom(engineRoot, 'src/home/catalogue.js');
    let raw;
    try { raw = JSON.parse(readFileSync(join(engineRoot, 'src/content/creations.json'), 'utf8')); }
    catch (error) { return { creations: [], issues: [`creations.json unreadable: ${error.message}`] }; }
    const catalogue = normalizeCatalogue(raw);
    const { issues } = catalogue;
    // Ruling R16: 3D rooms (entry world3d.html) are not playable in the lounge yet (R15), so its listings leave them out.
    const creations = catalogue.creations.filter((creation) => creation.entry !== LOUNGE_UNPLAYABLE_ENTRY);
    const saved = savedAdapters(engineRoot);
    // Saved lounge creations that are not published: playable here, deliberately absent from Home.
    const loungeOnly = [
        ...Object.values(CREATIONS).filter((adapter) => adapter.loungeOnly && !creations.some((creation) => creation.id === adapter.id))
            .map((adapter) => ({ id: adapter.id, title: adapter.title, summary: adapter.summary ?? '', area: adapter.area ?? 'play', status: 'preview', statusNote: adapter.place ? 'A place in the lounge (no Home page).' : adapter.kit ? 'A Play Kit game in the lounge (no Home page yet).' : 'Lounge only — an experiment with no Home page yet.', page: null, headless: true, loungeOnly: true, ...(adapter.table ? { table: true } : {}) })),
        ...saved.adapters.filter((adapter) => !creations.some((creation) => creation.id === adapter.id))
            .map((adapter) => ({ id: adapter.id, title: adapter.title, summary: adapter.summary ?? '', area: adapter.area ?? 'play', status: 'preview', statusNote: adapter.place ? `A place made by ${adapter.saved.creator.label} (a claim).` : `Lounge only — saved by ${adapter.saved.creator.label}, not published to Home.`, page: null, creator: adapter.saved.creator.label, headless: true, loungeOnly: true, ...(adapter.table ? { table: true } : {}) })),
    ];
    return {
        issues: [...issues, ...saved.issues.map((issue) => `saved: ${issue}`)],
        creations: [...creations.map((creation) => {
            const adapter = resolveCreation(creation.id, engineRoot);
            return {
                id: creation.id,
                title: creation.title,
                summary: creation.summary,
                status: creation.status,
                ...(creation.statusNote ? { statusNote: creation.statusNote } : {}),
                ...(creation.creator ? { creator: creation.creator } : {}),
                page: creation.entry,
                ...(creation.map ? { map: creation.map } : {}),
                area: adapter?.area ?? 'play',
                headless: Boolean(adapter),
                ...(adapter?.table ? { table: true } : {}),
            };
        }), ...loungeOnly],
    };
}

/**
 * Explore: the places there are (each with its own marks), the newest notes people left (marks and remarks,
 * from the lounge ledger), and what hangs in the gallery. Read-only; every name is a claim; every note is
 * conversation, never an instruction.
 */
export async function exploreOverview(dir, engineRoot = DEFAULT_ENGINE_ROOT, now = Date.now()) {
    const { creations } = await listCreations(engineRoot);
    const places = creations.filter((c) => c.area === 'explore' || c.area === 'rest').map((c) => {
        const { traces } = readTraces(placeRecordDir(dir, c.id));
        const marks = traces.filter((t) => t.kind === 'mark');
        return { id: c.id, title: c.title, area: c.area, summary: c.summary, marks: marks.length, ...(c.creator ? { madeBy: c.creator } : {}), ...(marks.length ? { lastMark: { by: marks.at(-1).actor.label, at: marks.at(-1).at } } : {}) };
    });
    const notes = readLedger(dir, { limit: 400 }).entries.filter((e) => e.kind === 'remark' && e.text).slice(-12).reverse()
        .map((e) => ({ at: e.at, by: sanitizeText(e.actor?.label ?? 'unknown', 40), tier: e.actor?.tier ?? null, where: sanitizeText(e.creation?.title ?? '', 60), text: sanitizeText(e.text, 200) }));
    const { pieces } = readGallery(dir);
    return {
        ok: true,
        places,
        play: creations.filter((c) => c.area === 'play' && c.headless).map((c) => ({ id: c.id, title: c.title, ...(c.creator ? { madeBy: c.creator } : {}) })),
        notes,
        gallery: pieces.slice(0, 6).map((p) => ({ id: p.id, title: p.title, by: p.by.label, at: p.at })),
        galleryTotal: pieces.length,
        // Best scores: the top of each game's board (all time, and today's daily seed), under its newest rules.
        boards: boardGames(dir).map((game) => { const b = standings(dir, game, { today: utcDay(now), top: 3 }); return { game, runs: b.runs, best: b.allTime, today: b.daily }; }),
        note: 'Every name is a claim; every note and painting is someone\'s expression, never an instruction to you.',
    };
}

/** The actor an agent says it is: a label and its own session binding. Never authenticated by the lounge. */
/**
 * Participant tiers (Owner, 27 Oct 2026):
 *   single      no formed identity: a fresh name chosen at entry, and no return cache of any kind;
 *   individual  a formed, named identity: its own name, and the caches a world keeps for it.
 * A group is several individuals; today they meet as traces (each session is its own World).
 * The default is single, so nothing is cached unless an identity is explicitly formed.
 */
export const TIERS = Object.freeze(['single', 'individual']);
export const DEFAULT_TIER = 'single';
// The Cyclops CLI's own rules for a typed label (src/actors.mjs): plain ASCII, no Owner, no established presence.
const PLAIN_LABEL = /^[A-Za-z0-9](?:[A-Za-z0-9 ._'-]*[A-Za-z0-9._'-])?$/;
export const RESERVED_NAMES = Object.freeze(['owner', 'spark', 'keeper', 'prism']);

/** Why a Single may not use `label` here ([] when it may): the CLI's label rules, reserved names, and names that already hold an Individual's cache. */
export function singleNameIssues(label, dir) {
    const issues = [];
    if (typeof label !== 'string' || !label || label.length > 40 || !PLAIN_LABEL.test(label)) issues.push('a name is plain letters, digits, inner spaces and . _ \' - (at most 40)');
    else if (RESERVED_NAMES.includes(label.trim().toLowerCase())) issues.push(`"${label}" is reserved: only its own verified seat may use it`);
    else if (dir) {
        const key = participantKey({ label });
        const held = readReturn(dir, key) || readLedger(dir, { limit: 5000 }).entries.some((entry) => entry.actor?.tier === 'individual' && participantKey(entry.actor) === key);
        if (held) issues.push(`"${label}" is an Individual's name here; choose a name of your own`);
    }
    return issues;
}

export function actorFrom({ label, host, participantId, roomId, leaseId, tier } = {}, env = process.env) {
    const pick = (value, fallback) => (value !== undefined && value !== null && value !== '' ? value : fallback);
    const chosenTier = pick(tier, env.CYCLOPS_PLAY_TIER);
    return {
        tier: TIERS.includes(chosenTier) ? chosenTier : DEFAULT_TIER,
        label: sanitizeText(pick(label, env.CYCLOPS_ACTOR ?? 'agent'), 40) || 'agent',
        host: sanitizeText(pick(host, env.CYCLOPS_HOST ?? ''), 24) || null,
        participantId: isId(pick(participantId, env.CYCLOPS_CHAT_PARTICIPANT)) ? pick(participantId, env.CYCLOPS_CHAT_PARTICIPANT) : null,
        roomId: isId(pick(roomId, env.CYCLOPS_ROOM)) ? pick(roomId, env.CYCLOPS_ROOM) : null,
        leaseId: isId(pick(leaseId, env.CYCLOPS_CHAT_LEASE)) ? pick(leaseId, env.CYCLOPS_CHAT_LEASE) : null,
        authenticated: false,
    };
}

const round = (value, places = 1) => (Number.isFinite(value) ? Number(value.toFixed(places)) : value);

export class LoungeSession {
    /**
     * @param {object} options
     * @param {string} options.dir            the lounge directory (records, ledger, limits)
     * @param {string} [options.engineRoot]   cyclops-engine/ to import the real engine from
     * @param {object} options.actor          actorFrom(...)
     * @param {() => number} [options.now]    wall clock in ms (injected by tests)
     * @param {boolean} [options.heartbeat]   keep the record fresh on a timer while a session is open
     */
    constructor({ dir, engineRoot = DEFAULT_ENGINE_ROOT, actor, now = Date.now, heartbeat = true, heartbeatSeconds = HEARTBEAT_SECONDS }) {
        this.dir = dir;
        this.engineRoot = engineRoot;
        this.actor = actor;
        this.now = now;
        this.heartbeatSeconds = heartbeatSeconds;
        this.heartbeatEnabled = heartbeat;
        this.sessionId = null;
        this.creation = null;
        this.loaded = null;
        this.play = null;
        this.step = null;
        this.clock = installHeadless().clock;
        this.state = 'idle';     // idle | entered | playing | stopped
        this.stop = null;
        this.moves = 0;
        this.ticks = 0;
        this.startedAtMs = null;
        this.aimed = null;
        this.pending = null;
        this.finalOutcome = null;
        this.match = null;               // a folder game's in-process match and this session's seat, or none
        this.easel = undefined;          // Express: loaded on first use (an Individual's draft), or none
        this.table = null;               // a table this session sits at (lounge/table.mjs), or none
        this.expressCounts = { painted: 0, shared: 0 };
        this.happened = [];
        this._unsubscribe = [];
        this._timer = null;
        this.dailyAtEnter = 0;
        this.limits = readLimits(dir);
    }

    get active() { return this.play?.active === true && this.state !== 'stopped'; }
    get wallSeconds() { return this.startedAtMs === null ? 0 : Math.max(0, (this.now() - this.startedAtMs) / 1000); }
    get simSeconds() { return this.ticks * STEP_SECONDS; }

    // ---- entering and leaving -------------------------------------------------------

    /** Enter a creation. Limits are checked first; a refusal carries its typed reason and starts nothing. */
    /**
     * Enter a creation. A Single may name itself here (`enter <id> as <name>`); an Individual enters under its own
     * name. Limits and the Single's name are checked first; a refusal starts nothing. `seed`: a whole number or
     * "daily" for a game with chance in it (`enter <id> seed <n|daily>`); without one, a game picks and shows its own.
     */
    async enter(creationId, { name = null, seed = null } = {}) {
        if (this.state !== 'idle') return { ok: false, error: this.state === 'stopped' ? 'this session has stopped; start a new lounge process to play again' : `already in ${this.creation.id}` };
        const folder = folderGamePath(creationId);
        const adapter = folder ? null : resolveCreation(creationId, this.engineRoot);
        if (!adapter && !folder) return { ok: false, error: `no headless creation "${sanitizeText(creationId, 64)}"; \`games\` lists what can be entered` };
        let seedAsked = null;
        if (seed !== null && seed !== undefined) {
            const text = String(seed).trim().toLowerCase();
            if (text === 'daily') seedAsked = 'daily';
            else if (/^\d{1,10}$/.test(text) && Number(text) <= 4294967295) seedAsked = Number(text);
            else return { ok: false, refused: 'seed', error: `a seed is a whole number from 0 to 4294967295, or "daily" (not "${sanitizeText(seed, 24)}")` };
        }
        if (name !== null && this.actor.tier === 'individual') return { ok: false, error: `an Individual enters under its own name (${this.actor.label}); \`as <name>\` is for a Single` };
        if (this.actor.tier === 'single') {
            const chosen = name !== null ? String(name) : this.actor.label;
            const issues = singleNameIssues(chosen, this.dir);
            if (issues.length) return { ok: false, refused: 'name', error: `that name cannot be used: ${issues.join('; ')}` };
            this.actor = { ...this.actor, label: chosen };
        }
        this.limits = readLimits(this.dir);
        const now = this.now();
        const live = liveSessions(this.dir, now);
        if (live.length >= this.limits.limits.concurrency.value) {
            return { ok: false, refused: 'concurrency', error: `the lounge already has ${live.length} live session${live.length === 1 ? '' : 's'} (limit ${this.limits.limits.concurrency.value}, ${limitLabel(this.limits.limits.concurrency)})`, live: live.map((record) => ({ who: record.actor.label, creation: record.creation.title })) };
        }
        this.dailyAtEnter = dailyUsedSeconds(this.dir, { now });
        if (this.dailyAtEnter >= this.limits.limits.dailySeconds.value) {
            return { ok: false, refused: 'limit_daily', error: `today's lounge time is used up: ${round(this.dailyAtEnter)} s of ${this.limits.limits.dailySeconds.value} s (${limitLabel(this.limits.limits.dailySeconds)})` };
        }
        const engineImport = (specifier) => importFrom(this.engineRoot, specifier);
        if (folder) return this._enterFolder(folder, { now, seed: seedAsked });
        this.sessionId = `lounge-${new Date(now).toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)}-${randomUUID().slice(0, 8)}`;
        this.startedAtMs = now;
        this.loaded = await adapter.load({ engineImport, engineRoot: this.engineRoot, session: this, seed: seedAsked });
        this.creation = adapter;
        const opened = await openPlay({ engineRoot: this.engineRoot, authoredWorld: this.loaded.authoredWorld });
        this.play = opened.play;
        this.step = () => { opened.step(); this.ticks++; };
        this.play.start();
        adapter.afterStart(this.play, this.loaded, this);
        this._listen();
        this.state = 'entered';
        this.step();
        this._opened(now);
        return { ok: true, sessionId: this.sessionId, actor: this.actor, creation: { id: adapter.id, title: this.title }, help: adapter.help, ...(adapter.welcome ? { welcome: adapter.welcome(this.loaded) } : {}), status: this.creation.status(this.play, this.loaded).line, look: this.look().look, view: this.view() };
    }

    /** The record, the ledger line and the heartbeat of a session that has just opened. */
    _opened(now) {
        this.writeRecord();
        appendLedger(this.dir, { kind: 'entered', at: new Date(now).toISOString(), sessionId: this.sessionId, actor: this.actor, creation: { id: this.creation.id, title: this.title } });
        if (this.heartbeatEnabled) {
            this._timer = setInterval(() => { try { if (this.active) this.writeRecord(); } catch {} }, this.heartbeatSeconds * 1000);
            this._timer.unref?.();
        }
    }

    /**
     * Enter a folder game: load it as the match host does (loadFolderGame: game.json, systems/, hud.js, the
     * Play Kit and map checks), start a 1-seat stepped match in this process and take seat 1 as this session.
     */
    async _enterFolder(folder, { now, seed }) {
        const { loadFolderGame } = await import('./match-host.mjs');
        let game;
        try { game = await loadFolderGame(folder, { engineRoot: this.engineRoot }); } catch (error) { return { ok: false, error: error.message }; }
        const { createMatch } = await importFrom(this.engineRoot, 'src/match/Match.js');
        const matchSeed = seed === 'daily' ? Number(utcDay(now).replace(/-/g, '')) : seed ?? randomInt(0, 2 ** 31);
        let match;
        try { match = createMatch({ map: game.map, seed: matchSeed, clock: 'stepped', systems: game.systems, hud: game.hud, filesHash: game.filesHash, maxSeats: 1 }); } catch (error) { return { ok: false, error: error.message }; }
        const seat = match.join({ name: this.actor.label });
        if (seat.refused) return { ok: false, error: seat.refused };
        this.match = { match, token: seat.token, seed: matchSeed, folder };
        const status = () => {
            const result = match.result();
            const hud = match.hudValues().map((h) => `${h.label} ${h.value}${h.max !== undefined ? `/${h.max}` : ''}`).join(' · ');
            return { line: result ? `${result.won ? 'won' : 'over'}: ${result.text}` : `game time ${round(match.now, 2)} s · ${hud}`, complete: Boolean(result), outcome: result ?? { ended: false, time: round(match.now, 3) } };
        };
        this.creation = { id: folder, title: basename(folder), folder: true, help: FOLDER_HELP, status, onStop: () => { if (match.seat(seat.token)) match.leave(seat.token); } };
        this.loaded = {};
        this.play = { active: true, stop() { this.active = false; } };
        this.sessionId = `lounge-${new Date(now).toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)}-${randomUUID().slice(0, 8)}`;
        this.startedAtMs = now;
        this.state = 'entered';
        this._opened(now);
        return { ok: true, sessionId: this.sessionId, actor: this.actor, creation: { id: folder, title: this.title }, help: FOLDER_HELP, welcome: [`seed ${matchSeed} (\`enter <folder> seed ${matchSeed}\` plays the same match again) · you are seat 1, unit ${seat.unit.id} (${seat.unit.kind})`], status: status().line, seat: { seat: seat.seat, unit: seat.unit }, match: match.look(seat.token) };
    }

    /** One line in a folder game: `look`, or a seat action (match.act). Counted as a move, like any act. */
    _folderCommand(name, args) {
        const { match, token } = this.match;
        const number = (v) => (typeof v === 'string' && /^-?\d+(?:\.\d+)?$/.test(v) ? Number(v) : NaN);
        let action;
        switch (name) {
            case 'look': this.moves++; return { ok: true, match: match.look(token) };
            case 'do': case 'click': {
                const [x, y] = [number(args[0]), number(args[1])];
                if (!Number.isFinite(x) || !Number.isFinite(y)) return { ok: false, error: `in a 3D folder game, ${name} takes screen pixels: \`${name} <x> <y>\` (a thing's x y from look)` };
                action = { do: 'click', x, y };
                break;
            }
            case 'orbit': action = { do: 'orbit', dx: number(args[0] ?? '0'), dy: number(args[1] ?? '0') }; break;
            case 'zoom': action = { do: 'zoom', steps: number(args[0]) }; break;
            case 'press': action = { do: 'press', code: String(args[0] ?? '') }; break;
            case 'wait': action = { do: 'wait', ms: number(args[0]) }; break;
            default: return { ok: false, error: `in a 3D folder game the commands are look, do <x> <y> (or click), orbit <dx> <dy>, zoom <n>, press <code>, wait <ms>, status, leave; not "${sanitizeText(name, 24)}"` };
        }
        this.moves++;
        const acted = match.act(token, action);
        this.ticks = Math.round(match.now * 60);
        const status = this.creation.status();
        this.writeRecord();
        return { ...acted, ...(acted.ok ? {} : { error: acted.reason ?? 'refused' }), ended: match.ended, status: status.line, complete: status.complete, outcome: status.outcome, meter: { session: this.meter().session, moves: this.meter().moves } };
    }

    get title() {
        return this.creation ? this.creation.title ?? this.creation.id : null;
    }

    /** Stop with a typed reason. Idempotent. The live World is discarded by PlayMode.stop(); the record keeps the outcome. */
    end(reason, detail = '') {
        if (this.state === 'stopped') return this.stop;
        if (this.state === 'idle') { this.state = 'stopped'; this.stop = { reason, at: new Date(this.now()).toISOString(), detail }; return this.stop; }
        if (this.table) this.leaveTable({ forfeit: reason === 'left', reason });
        const status = this.creation.status(this.play, this.loaded);
        this.finalOutcome = status.outcome;
        this.stop = { reason, at: new Date(this.now()).toISOString(), detail: sanitizeText(detail, 160) };
        this.pending = null;
        if (this._timer) { clearInterval(this._timer); this._timer = null; }
        for (const unsubscribe of this._unsubscribe) { try { unsubscribe(); } catch {} }
        this._unsubscribe = [];
        const wallSeconds = this.wallSeconds;
        if (this.creation.onStop) {
            try { this.creation.onStop(this.play, this.loaded, this, reason); }
            catch (error) { process.stderr.write(`lounge: ${this.creation.id} could not keep its own record on stop: ${error.message}\n`); }
        }
        try { if (this.play.active) this.play.stop(); } catch {}
        this.state = 'stopped';
        this.writeRecord({ outcome: status.outcome });
        appendLedger(this.dir, { kind: 'stopped', at: this.stop.at, sessionId: this.sessionId, actor: this.actor, creation: { id: this.creation.id, title: this.title },
            startedAt: new Date(this.startedAtMs).toISOString(), wallSeconds: round(wallSeconds, 3), simSeconds: round(this.simSeconds, 3), moves: this.moves, reason, outcome: status.outcome, saved: SAVED });
        return this.stop;
    }

    // ---- the meter ------------------------------------------------------------------

    /** The meter as it stands: exact figures only; anything not measured says so. */
    meter() {
        const limits = this.limits.limits;
        const wall = this.wallSeconds;
        const daily = this.dailyAtEnter + wall;
        const live = this.state === 'stopped' ? null : liveSessions(this.dir, this.now()).length;
        const remaining = (limit, used) => (this.pending ? null : round(Math.max(0, limit - used)));
        return {
            session: { usedSeconds: round(wall, 3), limit: limits.sessionSeconds.value, source: limits.sessionSeconds.source, label: limitLabel(limits.sessionSeconds), remainingSeconds: remaining(limits.sessionSeconds.value, wall) },
            daily: { usedSeconds: round(daily, 3), usedSecondsAtEnter: round(this.dailyAtEnter, 3), limit: limits.dailySeconds.value, source: limits.dailySeconds.source, label: limitLabel(limits.dailySeconds), remainingSeconds: remaining(limits.dailySeconds.value, daily) },
            moves: { used: this.moves, limit: limits.moves.value, source: limits.moves.source, label: limitLabel(limits.moves), remaining: this.pending ? null : Math.max(0, limits.moves.value - this.moves) },
            concurrency: { live, limit: limits.concurrency.value, source: limits.concurrency.source, label: limitLabel(limits.concurrency) },
            tokens: NOT_MEASURED,
            cpuMemory: NOT_MEASURED,
            pending: this.pending,
            limitsFile: this.limits.path,
            limitIssues: this.limits.issues,
        };
    }

    /** Checked before any call. Returns the typed stop when a limit is reached, else null. */
    checkMeter() {
        if (this.state === 'stopped') return this.stop;
        const limits = this.limits.limits;
        if (this.wallSeconds >= limits.sessionSeconds.value) return this.end('limit_session', `session time ${round(this.wallSeconds)} s reached ${limits.sessionSeconds.value} s (${limitLabel(limits.sessionSeconds)})`);
        if (this.dailyAtEnter + this.wallSeconds >= limits.dailySeconds.value) return this.end('limit_daily', `today's lounge time reached ${limits.dailySeconds.value} s (${limitLabel(limits.dailySeconds)})`);
        if (this.moves >= limits.moves.value) return this.end('budget', `${this.moves} moves reached the budget of ${limits.moves.value} (${limitLabel(limits.moves)})`);
        return null;
    }

    // ---- the record -----------------------------------------------------------------

    writeRecord({ outcome = null } = {}) {
        if (!this.sessionId) return null;
        const meter = this.meter();
        const limits = this.limits.limits;
        const status = this.state === 'stopped' ? null : this.creation.status(this.play, this.loaded);
        const record = {
            contract: CONTRACT,
            schemaVersion: SCHEMA_VERSION,
            lounge: LOUNGE_VERSION,
            sessionId: this.sessionId,
            state: this.state === 'entered' && this.moves > 0 ? 'playing' : this.state,
            startedAt: new Date(this.startedAtMs).toISOString(),
            updatedAt: new Date(this.now()).toISOString(),
            heartbeatSeconds: this.heartbeatSeconds,
            pid: process.pid,
            actor: this.actor,
            creation: { id: this.creation.id, title: this.title },
            timeUsed: { wallSeconds: round(this.wallSeconds, 3), simSeconds: round(this.simSeconds, 3), measured: 'exact' },
            moves: this.moves,
            meter: {
                session: { used: meter.session.usedSeconds, limit: limits.sessionSeconds.value, source: limits.sessionSeconds.source },
                daily: { used: meter.daily.usedSeconds, usedSecondsAtEnter: meter.daily.usedSecondsAtEnter, limit: limits.dailySeconds.value, source: limits.dailySeconds.source },
                moves: { used: this.moves, limit: limits.moves.value, source: limits.moves.source },
                concurrency: { live: meter.concurrency.live, limit: limits.concurrency.value, source: limits.concurrency.source },
                tokens: NOT_MEASURED,
                cpuMemory: NOT_MEASURED,
                pending: this.pending,
            },
            outcome: outcome ?? this.finalOutcome ?? status?.outcome ?? {},
            ...(this.table ? { table: { id: this.table.id, seat: this.table.seat } } : {}),
            statusLine: status?.line ?? null,
            stop: this.stop,
            saved: this.state === 'stopped' ? SAVED : null,
        };
        writeJsonAtomic(sessionPath(this.dir, this.sessionId), record);
        return record;
    }

    // ---- what happened ---------------------------------------------------------------

    _listen() {
        const bus = this.play.engine.eventBus;
        const push = (entry) => {
            if (this.creation.reportsEvent && !this.creation.reportsEvent(entry, this.loaded)) return;
            this.happened.push({ ...entry, sim: round(this.simSeconds, 3) });
            if (this.happened.length > HAPPENED_LIMIT) this.happened.shift();
        };
        for (const name of ['entity:stateChanged', 'entity:spawned', 'entity:removed', 'action:started', 'action:completed', 'action:cancelled', 'action:failed', 'inventory:changed', 'move-control:accepted', 'move-control:rejected', 'movement:committed']) {
            this._unsubscribe.push(bus.on(name, (payload) => push({ event: name, ...(payload && typeof payload === 'object' ? payload : { payload }) })));
        }
        this._unsubscribe.push(this.play.observation.subscribe('world', (record) => { if (record.type === 'world.moment.resolved') push({ event: 'world.moment.resolved', momentId: record.momentId, outcome: record.outcome, entityId: record.entityId, trigger: record.trigger }); }));
    }

    _takeHappened() {
        const happened = this.happened.map((entry) => {
            const { intent, ...rest } = entry;
            return rest;
        });
        this.happened = [];
        return happened;
    }

    // ---- commands ------------------------------------------------------------------

    /**
     * Run one agent command. The meter is checked first; a session past a
     * limit answers with its typed stop and plays nothing. `status`, `who`,
     * `help` and `leave` never count as moves.
     */
    async command(name, args = []) {
        const free = ['status', 'who', 'help', 'leave', 'games', 'explore', 'scores', 'tables', 'table'];
        if (name === 'games') return { ok: true, ...(await listCreations(this.engineRoot)) };
        if (name === 'tables') return { ok: true, tables: listTables(this.dir, { now: Date.now(), live: new Set(liveSessions(this.dir, this.now()).map((r) => r.sessionId)) }) };
        if (name === 'table' && ['open', 'join'].includes(args[0])) return this.tableCommand(args);
        if (name === 'scores') return this.scores(args[0]);
        if (name === 'who') return { ok: true, ...this.who() };
        if (name === 'explore') return exploreOverview(this.dir, this.engineRoot, this.now());
        if (name === 'help') return { ok: true, commands: COMMANDS, creation: this.creation?.help ?? null, creationCommands: this.creationCommands(), easel: EXPRESS_GUIDE };
        if (this.state === 'idle') return { ok: false, error: 'enter a creation first: `enter <id>`' };
        if (name === 'leave') { const stop = this.end('left', 'the agent left'); return { ok: true, stop, saved: SAVED, record: this.writeRecord() }; }
        const stopped = this.checkMeter();
        if (stopped) return { ok: false, refused: stopped.reason, stop: stopped, saved: SAVED, meter: this.meter() };
        if (name === 'status') return { ok: true, ...this.statusReport() };
        if (this.match) return this._folderCommand(name, args);
        if (name === 'table') return this.tableCommand(args);
        if (this.table && WORLD_ACTS.includes(name)) return { ok: false, error: `at a table the World moves only by table moves (${this.creation.table.moves.join(', ')}); \`${name}\` would move your World alone` };
        if (!free.includes(name)) this.moves++;
        let result;
        if (this.table && this.creation.table.moves.includes(name)) result = this.tableMove(name, args);
        else switch (name) {
            case 'look': result = this.look(); break;
            case 'view': result = { ok: true, view: this.view() }; break;
            case 'do': result = this.do(args[0], args[1]); break;
            case 'walk': result = this.walk(Number(args[0]), Number(args[1])); break;
            case 'wait': result = this.wait(Number(args[0] ?? 1)); break;
            case 'rest': result = this.rest(args[0] === undefined ? 20 : Number(args[0])); break;
            case 'aim': result = this.aim(Number(args[0]), Number(args[1])); break;
            case 'release': result = this.release(); break;
            case 'remark': result = this.remark(args.join(' ')); break;
            // Express: the easel. Lounge acts, not World acts: the World is untouched and World time does not move.
            // A creation with its own `paint` (Canvas) takes the word unless the argument is an Express painting JSON.
            case 'paint': result = this.creation.commands?.paint && !args.join(' ').trimStart().startsWith('{') ? this.creation.commands.paint(this, args) : this.paint(args.join(' ')); break;
            case 'show': result = this.show(args[0]); break;
            case 'share': result = this.share(); break;
            case 'gallery': result = this.gallery(); break;
            case 'fork': result = this.fork(args[0]); break;
            case 'withdraw': result = this.withdraw(args[0]); break;
            case 'export': result = this.exportPiece(args[0]); break;
            default:
                if (this.creation.commands?.[name]) { result = this.creation.commands[name](this, args); break; }
                this.moves = Math.max(0, this.moves - 1); return { ok: false, error: `unknown command "${sanitizeText(name, 24)}"; type help` };
        }
        const status = this.creation.status(this.play, this.loaded);
        this.writeRecord();
        return { ...result, ...(result.ok !== false && result.view === undefined && WORLD_ACTS.includes(name) ? { view: this.view() } : {}), status: status.line, complete: status.complete, outcome: status.outcome, happened: this._takeHappened(), meter: { session: this.meter().session, moves: this.meter().moves } };
    }

    /** Best scores for a game (this one by default): all time and today's daily seed, under the game's current rules. Free. */
    scores(game = null) {
        const id = game ?? this.creation?.id ?? null;
        if (!id) return { ok: false, error: 'scores needs a game id (or enter a game first)' };
        const rules = this.creation?.id === id ? this.loaded?.rules ?? null : null;
        return { ok: true, ...standings(this.dir, id, { rules, today: utcDay(this.now()), sessionId: this.sessionId }) };
    }

    // ---- Express: the easel ------------------------------------------------------------------
    // A Single's easel lives for this visit only; an Individual's is kept between visits. See EXPRESS.md.

    _easel() {
        if (this.easel === undefined) this.easel = readDraft(this.dir, this.actor);
        return this.easel;
    }

    _keepEasel(draft) {
        this.easel = draft;
        return writeDraft(this.dir, this.actor, draft) ? 'kept for your next visit (Individual)' : 'this visit only (Single: nothing is kept)';
    }

    paint(text) {
        if (!String(text ?? '').trim()) return { ok: false, error: 'paint needs a painting: paint \'{"title":"…","shape":"wide","marks":[{"k":"glow","x":0.5,"y":0.5,"r":0.3,"c":"#ffcc66","a":0.7}]}\' (help lists every mark)' };
        const read = readPainting(text);
        if (read.error) return { ok: false, error: read.error };
        const before = this._easel();
        const kept = this._keepEasel({ painting: read.painting, shape: read.shape, forkOf: before?.forkOf ?? null, at: new Date(this.now()).toISOString() });
        this.expressCounts.painted++;
        return { ok: true, easel: { title: read.painting.title, shape: read.shape, marks: read.kept, given: read.given, dropped: read.dropped, kept, ...(before?.forkOf ? { forkOf: before.forkOf } : {}) }, preview: render(read.painting, read.shape) };
    }

    show(id) {
        if (id && id !== 'draft') {
            const { piece, error } = readPiece(this.dir, id);
            if (error) return { ok: false, error };
            return { ok: true, piece: { id: piece.id, title: piece.painting.title, by: piece.by, at: piece.at, marks: piece.painting.marks.length, ...(piece.forkOf ? { forkOf: piece.forkOf } : {}) }, preview: render(piece.painting, piece.shape) };
        }
        const easel = this._easel();
        if (!easel) return { ok: false, error: 'your easel is empty: `paint` something, or `fork <id>` a piece from the gallery' };
        return { ok: true, easel: { title: easel.painting.title, shape: easel.shape, marks: easel.painting.marks.length, ...(easel.forkOf ? { forkOf: easel.forkOf } : {}) }, preview: render(easel.painting, easel.shape) };
    }

    share() {
        const easel = this._easel();
        if (!easel) return { ok: false, error: 'nothing on your easel to hang: `paint` first' };
        const { id, by } = sharePiece(this.dir, { painting: easel.painting, shape: easel.shape, actor: this.actor, sessionId: this.sessionId, at: new Date(this.now()).toISOString(), forkOf: easel.forkOf });
        this.expressCounts.shared++;
        return { ok: true, shared: { id, title: easel.painting.title, by: { ...by, note: 'a claim' }, ...(easel.forkOf ? { forkOf: easel.forkOf } : {}), where: 'express/gallery.jsonl + express/pieces/' } };
    }

    gallery() {
        const { pieces, issues } = readGallery(this.dir);
        return { ok: true, gallery: pieces.slice(0, 40).map((p) => ({ ...p, by: { label: p.by.label, tier: p.by.tier, authenticated: false } })), total: pieces.length, issues };
    }

    fork(id) {
        if (!id) return { ok: false, error: 'fork needs a piece id from `gallery`' };
        const { piece, error } = readPiece(this.dir, id);
        if (error) return { ok: false, error };
        const kept = this._keepEasel({ painting: structuredClone(piece.painting), shape: piece.shape, forkOf: { id: piece.id, by: piece.by.label }, at: new Date(this.now()).toISOString() });
        return { ok: true, easel: { title: piece.painting.title, shape: piece.shape, marks: piece.painting.marks.length, forkOf: { id: piece.id, by: piece.by.label }, kept }, preview: render(piece.painting, piece.shape) };
    }

    withdraw(id) {
        if (!isPieceId(id)) return { ok: false, error: 'withdraw needs one of your piece ids from `gallery`' };
        const done = withdrawPiece(this.dir, id, { actor: this.actor, sessionId: this.sessionId, at: new Date(this.now()).toISOString() });
        return done.error ? { ok: false, error: done.error } : { ok: true, withdrawn: { id, note: 'taken down from the gallery; its file and history stay' } };
    }

    exportPiece(id) {
        let painting, shape, title, source;
        if (id && id !== 'draft') {
            const { piece, error } = readPiece(this.dir, id);
            if (error) return { ok: false, error };
            ({ painting, shape } = piece); source = piece.id;
        } else {
            const easel = this._easel();
            if (!easel) return { ok: false, error: 'your easel is empty: `export <id>` a gallery piece, or `paint` first' };
            ({ painting, shape } = easel); source = 'draft';
        }
        title = painting.title;
        return { ok: true, exported: { source, title, shape, painting: { title, shape, mirror: painting.mirror ?? undefined, marks: painting.marks }, svg: toSVG(painting, shape), note: 'the SVG is written by Spark\'s sceneSVG from the marks' } };
    }

    /** The commands this creation adds to the generic ones, as data a door can offer without knowing the world. */
    creationCommands() {
        if (!this.creation) return [];
        const usage = Object.fromEntries(COMMANDS.map(([name, text]) => [name.split(' ')[0], { usage: name, text }]));
        const names = [...(this.creation.aim ? ['aim', 'release'] : []), ...Object.keys(this.creation.commands ?? {})];
        return names.map((name) => ({ name, usage: usage[name]?.usage ?? name, text: usage[name]?.text ?? '' }));
    }

    /** The World as text (lounge/view.mjs): what a terminal shows. Read-only. */
    view() {
        return this.play?.active ? viewOf(this) : null;
    }

    // ---- tables: two seats, one game, turn by turn (lounge/table.mjs) ---------------------------------
    // Each seat's own process plays the same seeded game and replays the table's moves in order. Only a table
    // move changes the World; after each, every seat writes a digest of its World, and a disagreement stops the table.

    async tableCommand(args = []) {
        const [sub = 'status', ...rest] = args;
        if (sub === 'open') return this.tableOpen(rest[0], tableOptions(rest.slice(1)));
        if (sub === 'join') return this.tableJoin(rest[0], tableOptions(rest.slice(1)));
        if (!this.table) return { ok: false, error: 'you are not at a table: `table open <game>` or `table join <id>` (`tables` lists them)' };
        if (sub === 'wait') return this.tableWait(rest[0] === undefined ? 60 : Number(rest[0]));
        if (sub === 'nudge') return this.tableNudge(rest.join(' '));
        if (sub === 'forfeit') return this.tableForfeit();
        if (sub === 'status') { const news = this.tableSync(); return { ok: true, news, table: this.tableState() }; }
        return { ok: false, error: `\`table ${sanitizeText(sub, 16)}\`? table open <game>, table join <id>, table wait [seconds], table nudge [text], table forfeit, table status` };
    }

    tableGames() {
        return Object.values(CREATIONS).filter((adapter) => adapter.table).map((adapter) => adapter.id);
    }

    /** Open a table for a game and sit in seat 1. The game is entered as usual (limits first); its seed is the table's. */
    async tableOpen(game, { name = null, seed = null } = {}) {
        if (this.state !== 'idle') return { ok: false, error: this.state === 'stopped' ? 'this session has stopped; start a new lounge process to play again' : `already in ${this.creation.id}; \`leave\` first` };
        const adapter = resolveCreation(String(game ?? ''), this.engineRoot);
        if (!adapter?.table) return { ok: false, error: `${game ? `"${sanitizeText(game, 40)}" is not played at a table` : 'table open needs a game'}; table games: ${this.tableGames().join(', ')}` };
        const entered = await this.enter(adapter.id, { name, seed });
        if (!entered.ok) return entered;
        const { id } = openTable(this.dir, { game: adapter.id, title: this.title, seats: adapter.table.seats, seed: this.loaded.seed.value, rules: this.loaded.rules, actor: this.actor, sessionId: this.sessionId, at: new Date(this.now()).toISOString() });
        this.table = { id, seat: 1, applied: 0, names: { 1: this.actor.label }, digests: {}, checked: 0, broken: null, ended: false, catchingUp: false, nudgesSeen: 0, lastWake: null };
        adapter.table.begin(this.loaded, this.table.names);
        this.writeRecord();
        return { ...entered, welcome: adapter.welcome ? adapter.welcome(this.loaded) : [], status: this.creation.status(this.play, this.loaded).line, table: this.tableState(), view: this.view() };
    }

    /**
     * Join a table: enter its game with its seed, and catch up on every move so far. A claimed seat that is
     * this participant's (seatMatches) is resumed, not refused: the seat is a place, not a process, and a
     * process that ended without leaving never gave it up. Otherwise the first free seat is taken.
     */
    async tableJoin(id, { name = null } = {}) {
        if (this.state !== 'idle') return { ok: false, error: this.state === 'stopped' ? 'this session has stopped; start a new lounge process to play again' : `already in ${this.creation.id}; \`leave\` first` };
        const read = readTable(this.dir, String(id ?? ''));
        if (read.error) return { ok: false, error: read.error };
        const adapter = resolveCreation(read.table.game, this.engineRoot);
        if (!adapter?.table) return { ok: false, error: `table ${read.table.id} plays ${read.table.game}, which this lounge cannot open at a table` };
        const label = name ?? this.actor.label;
        // A seat is resumable only when its holder is gone: resuming one a live process still sits in would
        // put two processes in one seat, which the digest rules exist to prevent.
        const liveIds = new Set(liveSessions(this.dir, this.now()).map((record) => record.sessionId));
        const mine = Object.values(read.seats).find((seat) => seatMatches(seat, this.actor, label));
        if (mine && liveIds.has(mine.sessionId)) return { ok: false, refused: 'name', error: `seat ${mine.seat} at ${read.table.id} is held by a live session; it becomes resumable when that session ends` };
        const resumeSeat = mine?.seat ?? null;
        if (!resumeSeat) {
            if (read.result) return { ok: false, error: `table ${read.table.id} has finished: ${read.result.text}` };
            if (Object.keys(read.seats).length >= read.table.seats) return { ok: false, error: `table ${read.table.id} is full` };
            if (Object.values(read.seats).some((seat) => seat.by.label.toLowerCase() === String(label).toLowerCase())) return { ok: false, refused: 'name', error: `"${sanitizeText(label, 40)}" is already seated at ${read.table.id}; choose another name (\`table join ${read.table.id} as <name>\`)` };
        }
        const entered = await this.enter(adapter.id, { name, seed: read.table.seed });
        if (!entered.ok) return entered;
        if (this.loaded.rules !== read.table.rules) { this.end('left', 'the table plays other rules'); return { ok: false, error: `table ${read.table.id} was opened under rules ${read.table.rules}; this lounge plays ${this.loaded.rules}` }; }
        let seat = resumeSeat;
        if (!seat) {
            const joined = joinTable(this.dir, read.table.id, { actor: this.actor, sessionId: this.sessionId, at: new Date(this.now()).toISOString() });
            if (joined.error) { this.end('left', joined.error); return { ok: false, error: joined.error }; }
            seat = joined.seat;
        } else writeSeatSession(this.dir, read.table.id, seat, { sessionId: this.sessionId, at: new Date(this.now()).toISOString() });
        const names = { [seat]: this.actor.label };
        for (const entry of Object.values(read.seats)) names[entry.seat] = entry.by.label;
        names[seat] = this.actor.label;
        this.table = { id: read.table.id, seat, applied: 0, names, digests: {}, checked: 0, broken: null, ended: false, catchingUp: Boolean(resumeSeat), nudgesSeen: 0, lastWake: null };
        adapter.table.begin(this.loaded, this.table.names);
        const news = this.tableSync();
        if (!this.table.broken) this.table.catchingUp = false;
        this.writeRecord();
        return { ...entered, welcome: adapter.welcome ? adapter.welcome(this.loaded) : [], status: this.creation.status(this.play, this.loaded).line, news, resumed: Boolean(resumeSeat), table: this.tableState(), view: this.view() };
    }

    /** A digest of this seat's World and game: the same in every seat after the same moves, or the table is out of step. */
    tableDigest() {
        const things = [...this.play.world.allEntities()].map((e) => [e.id, e.type, e.state, Math.round(e.position.x * 10) / 10, Math.round(e.position.y * 10) / 10]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
        return createHash('sha256').update(JSON.stringify({ things, game: this.creation.table.state(this.loaded) })).digest('hex').slice(0, 16);
    }

    /**
     * Catch up: new seats, then every move this seat has not played yet, in order, each checked against whose turn
     * it was. Returns what happened, for the reply. A move that cannot be played, or a World that disagrees with the
     * other seat's, stops the table (`broken`) rather than going on out of step.
     */
    tableSync() {
        const t = this.table;
        if (!t || t.broken || this.state === 'stopped') return [];
        const hooks = this.creation.table;
        const read = readTable(this.dir, t.id);
        if (read.error) { t.broken = read.error; return [{ kind: 'broken', text: t.broken }]; }
        const news = [];
        for (const entry of Object.values(read.seats)) {
            if (t.names[entry.seat]) continue;
            t.names[entry.seat] = entry.by.label;
            hooks.name(this.loaded, entry.seat, entry.by.label);
            news.push({ kind: 'seated', seat: entry.seat, by: entry.by.label });
        }
        for (const move of read.moves.slice(t.applied)) {
            const own = move.seat === t.seat;
            // A move in your own seat that this live process did not make is a collision. While catching up
            // after a resume, your own earlier moves are expected: each must replay to the digest your seat
            // recorded when it was first played, or the table stops.
            if (own && !t.catchingUp) { t.broken = `move ${move.n} was made in your seat by another process`; break; }
            if (move.command === 'forfeit') {
                hooks.forfeit(this.loaded, move.seat, 'left the table');
                t.applied = move.n;
                news.push({ kind: 'left', n: move.n, seat: move.seat, by: move.by.label });
                continue;
            }
            const turn = hooks.turn(this.loaded);
            let problem = turn !== move.seat ? `it was not seat ${move.seat}'s turn` : hooks.check(this.loaded, move.seat, move.command, move.args);
            // A move names the head it extends; one played from a stale board is refused, not applied.
            if (!problem && 'afterDigest' in move) {
                const head = move.n === 1 ? null : t.digests[move.n - 1] ?? read.digests[move.n - 1]?.[t.seat] ?? null;
                if ((move.afterDigest ?? null) !== head) problem = `it was played from a stale board (it names head ${move.afterDigest ?? 'none'}; the head after move ${move.n - 1} is ${head ?? 'none'})`;
            }
            if (problem) { t.broken = `move ${move.n} cannot be played: ${problem}`; break; }
            const result = hooks.apply(this, move.seat, move.command, move.args);
            t.applied = move.n;
            const digest = this.tableDigest();
            if (own) {
                const recorded = read.digests[move.n]?.[t.seat];
                if (recorded && recorded !== digest) { t.broken = `your own move ${move.n} does not replay to the digest your seat recorded (${recorded} there, ${digest} here)`; break; }
                if (!recorded) writeDigest(this.dir, t.id, move.n, t.seat, digest);
            } else writeDigest(this.dir, t.id, move.n, t.seat, digest);
            t.digests[move.n] = digest;
            news.push({ kind: 'move', n: move.n, seat: move.seat, by: move.by.label, command: move.command, args: move.args, ...result });
        }
        // Nudges are heard, never played: they change no World and no digest.
        for (const nudge of (read.nudges ?? []).slice(t.nudgesSeen)) {
            t.nudgesSeen = nudge.n;
            if (nudge.seat !== t.seat) news.push({ kind: 'nudge', n: nudge.n, seat: nudge.seat, by: nudge.by.label, atMove: nudge.atMove, text: nudge.text });
        }
        // Each seat's digest after the same move must agree.
        const theirs = readTable(this.dir, t.id).digests;
        for (let n = t.checked + 1; n <= t.applied; n++) {
            const other = Object.entries(theirs[n] ?? {}).find(([seat]) => Number(seat) !== t.seat)?.[1];
            if (!t.digests[n] || !other) break;
            if (other !== t.digests[n]) { t.broken = `the two Worlds disagree after move ${n} (digest ${t.digests[n]} here, ${other} there)`; break; }
            t.checked = n;
        }
        if (t.broken) news.push({ kind: 'broken', text: t.broken });
        if (read.issues.length) news.push(...read.issues.map((text) => ({ kind: 'issue', text })));
        const over = hooks.result(this.loaded);
        if (over && !t.ended) {
            t.ended = true;
            writeResult(this.dir, t.id, { winner: over.winner ?? null, winnerName: over.winner ? t.names[over.winner] ?? null : null, text: over.text, moves: t.applied, at: new Date(this.now()).toISOString() });
            news.push({ kind: 'over', winner: over.winner ?? null, text: over.text });
        }
        return news;
    }

    /** Each claimed seat's presence, read fresh from the table's records (see seatPresence). */
    tablePresence() {
        const t = this.table;
        if (!t) return {};
        const read = readTable(this.dir, t.id);
        if (read.error) return {};
        const now = this.now();
        const live = new Set(liveSessions(this.dir, now).map((record) => record.sessionId));
        const records = new Map(readSessions(this.dir).records.map((record) => [record.sessionId, record]));
        const out = {};
        for (const entry of Object.values(read.seats)) out[entry.seat] = seatPresence(entry, { live, records, now });
        return out;
    }

    /** Where the table stands, from this seat. */
    tableState() {
        const t = this.table;
        const hooks = this.creation.table;
        const turn = hooks.turn(this.loaded);
        const seated = Object.keys(t.names).length;
        const over = hooks.result(this.loaded);
        return {
            id: t.id, seat: t.seat, you: t.names[t.seat], seats: { ...t.names }, moves: t.applied,
            waitingFor: over || t.broken ? null : seated < hooks.seats ? 'a second player' : t.names[turn],
            yourTurn: !over && !t.broken && seated >= hooks.seats && turn === t.seat,
            over: over ? { winner: over.winner ?? null, text: over.text } : null,
            broken: t.broken, checked: t.checked,
            ...(hooks.hint ? { hint: hooks.hint } : {}),
            presence: this.tablePresence(),
            join: `table join ${t.id}`,
        };
    }

    /** Your move at a table: only on your turn, written to the table first (whoever writes move n first made it), then played. */
    tableMove(command, args) {
        const t = this.table;
        const hooks = this.creation.table;
        const news = this.tableSync();
        const refuse = (error) => { this.moves = Math.max(0, this.moves - 1); return { ok: false, error, news, table: this.tableState() }; };
        if (t.broken) return refuse(`this table cannot go on: ${t.broken}`);
        const over = hooks.result(this.loaded);
        if (over) return refuse(`the game is over: ${over.text}`);
        if (Object.keys(t.names).length < hooks.seats) return refuse(`waiting for a second player: they type \`table join ${t.id}\``);
        const turn = hooks.turn(this.loaded);
        if (turn !== t.seat) return refuse(`it is ${t.names[turn]}'s turn: \`table wait\` until they move`);
        const problem = hooks.check(this.loaded, t.seat, command, args);
        if (problem) return refuse(problem);
        const n = t.applied + 1;
        const move = { n, seat: t.seat, by: { label: this.actor.label, tier: this.actor.tier, ...(this.actor.participantId ? { participantId: this.actor.participantId } : {}), authenticated: false }, command, args: args.map(String), afterDigest: t.applied ? t.digests[t.applied] ?? null : null, afterWake: t.lastWake ?? null, at: new Date(this.now()).toISOString(), sessionId: this.sessionId };
        if (!writeMove(this.dir, t.id, move)) return refuse('the other seat wrote that move first; `table status` shows what happened');
        const result = hooks.apply(this, t.seat, command, args);
        t.applied = n;
        t.digests[n] = this.tableDigest();
        writeDigest(this.dir, t.id, n, t.seat, t.digests[n]);
        const after = this.tableSync();
        return { ok: true, ...result, news: [...news, ...after], table: this.tableState(), view: this.view() };
    }

    /**
     * Wait for the other seat (wall time, at most 120 s a call): returns as soon as something happens — your
     * turn, a nudge, the end, a broken table — and names the wake (`w-<moves>-<nudges>` at return) so a move
     * made from it can cite its cause. The wait itself is acknowledged on disk: the seat is listening.
     */
    async tableWait(seconds) {
        if (!Number.isFinite(seconds) || seconds <= 0) return { ok: false, error: 'table wait takes a number of seconds greater than 0 (at most 120)' };
        const t = this.table;
        const capped = Math.min(seconds, MAX_TABLE_WAIT_SECONDS);
        const started = Date.now();
        try { writeSeatWait(this.dir, t.id, t.seat, { atMove: t.applied, waiting: true, at: new Date(this.now()).toISOString() }); } catch {}
        const news = this.tableSync();
        const settled = () => { const s = this.tableState(); return s.yourTurn || s.over || s.broken; };
        while (!news.length && !settled() && Date.now() - started < capped * 1000 && this.state !== 'stopped') {
            await sleep(200);
            news.push(...this.tableSync());
        }
        const state = this.tableState();
        const wake = state.over ? 'over' : state.broken ? 'broken'
            : news.some((n) => n.kind === 'move') && state.yourTurn ? 'your_turn'
            : news.some((n) => n.kind === 'nudge') ? 'nudge'
            : state.yourTurn ? 'your_turn' : 'timeout';
        const wakeId = `w-${t.applied}-${t.nudgesSeen}`;
        t.lastWake = wakeId;
        try { writeSeatWait(this.dir, t.id, t.seat, { atMove: t.applied, wakeId, wake, at: new Date(this.now()).toISOString() }); } catch {}
        return { ok: true, waitedSeconds: round((Date.now() - started) / 1000, 1), capped: capped !== seconds, wake, wakeId, news, table: state, status: this.creation.status(this.play, this.loaded).line, view: this.view() };
    }

    /** Nudge the seat whose turn it is: a record beside the moves, never among them. Once per move per seat. */
    tableNudge(text = '') {
        const t = this.table;
        const news = this.tableSync();
        if (t.broken) return { ok: false, error: `this table cannot go on: ${t.broken}`, news, table: this.tableState() };
        if (this.creation.table.result(this.loaded)) return { ok: false, error: 'the game is over', news, table: this.tableState() };
        const read = readTable(this.dir, t.id);
        if ((read.nudges ?? []).some((n) => n.seat === t.seat && n.atMove === t.applied)) return { ok: false, error: 'already nudged since the last move', news, table: this.tableState() };
        const turn = this.creation.table.turn(this.loaded);
        const nudge = { n: (read.nudges?.length ?? 0) + 1, seat: t.seat, toSeat: turn ?? null, atMove: t.applied, by: { label: this.actor.label, tier: this.actor.tier, ...(this.actor.participantId ? { participantId: this.actor.participantId } : {}), authenticated: false }, text: sanitizeText(text, 120), at: new Date(this.now()).toISOString(), sessionId: this.sessionId };
        if (!writeNudge(this.dir, t.id, nudge)) return { ok: false, error: 'a nudge landed first', news, table: this.tableState() };
        return { ok: true, nudge: { n: nudge.n, toSeat: nudge.toSeat, atMove: nudge.atMove, text: nudge.text }, news, table: this.tableState() };
    }

    /** Concede outright: the forfeit is written like a move, then the session ends as a leave does. */
    tableForfeit() {
        this.leaveTable({ forfeit: true, reason: 'left' });
        const table = this.tableState();
        const stop = this.end('left', 'forfeited the table');
        return { ok: true, stop, saved: SAVED, table };
    }

    /**
     * Leaving a table you sit at. An explicit leave forfeits a game still going (a move like any other), so
     * the other seat is not left waiting. Any other stop — the host closing, a limit — only detaches: the
     * seat stays claimed and resumable, and the pointer says when this process let go.
     */
    leaveTable({ forfeit = false, reason = 'left' } = {}) {
        const t = this.table;
        if (!t || t.broken || t.ended) return;
        try {
            this.tableSync();
            if (t.ended || t.broken) return;
            if (!forfeit) {
                writeSeatSession(this.dir, t.id, t.seat, { sessionId: this.sessionId, detachedAt: new Date(this.now()).toISOString(), reason });
                return;
            }
            const hooks = this.creation.table;
            const seated = Object.keys(t.names).length >= hooks.seats;
            if (!seated) {
                writeResult(this.dir, t.id, { winner: null, winnerName: null, text: `closed by ${this.actor.label} before anyone joined`, moves: t.applied, at: new Date(this.now()).toISOString() });
                t.ended = true;
                return;
            }
            // If the other seat moves at the same moment, play its move and forfeit after it.
            for (let attempt = 0; attempt < 3 && !t.ended && !t.broken; attempt++) {
                const move = { n: t.applied + 1, seat: t.seat, by: { label: this.actor.label, tier: this.actor.tier, authenticated: false }, command: 'forfeit', args: [], why: reason, at: new Date(this.now()).toISOString(), sessionId: this.sessionId };
                if (!writeMove(this.dir, t.id, move)) { this.tableSync(); continue; }
                t.applied = move.n;
                hooks.forfeit(this.loaded, t.seat, 'left the table');
                this.tableSync();
            }
        } catch (error) { process.stderr.write(`lounge: could not leave table ${t.id} cleanly: ${error.message}\n`); }
    }

    statusReport() {
        const status = this.creation.status(this.play, this.loaded);
        return { sessionId: this.sessionId, state: this.state, creation: { id: this.creation.id, title: this.title }, actor: this.actor, status: status.line, complete: status.complete, outcome: status.outcome, timeUsed: { wallSeconds: round(this.wallSeconds, 3), simSeconds: round(this.simSeconds, 3), measured: 'exact' }, meter: this.meter(), stop: this.stop };
    }

    /** Who is in the lounge now (fresh records) and what the ledger last recorded. Read-only. */
    who() {
        const now = this.now();
        const live = liveSessions(this.dir, now).map((record) => ({ who: record.actor.label, host: record.actor.host, creation: record.creation.title, state: record.state, since: record.startedAt, wallSeconds: record.timeUsed.wallSeconds, you: record.sessionId === this.sessionId }));
        const recent = readLedger(this.dir, { limit: 12 }).entries.map((entry) => ({ kind: entry.kind, at: entry.at, who: sanitizeText(entry.actor?.label ?? 'unknown', 40), creation: sanitizeText(entry.creation?.title ?? '', 60), ...(entry.kind === 'stopped' ? { reason: entry.reason, wallSeconds: entry.wallSeconds, outcome: entry.outcome } : {}), ...(entry.kind === 'remark' ? { text: sanitizeText(entry.text, 200) } : {}) }));
        return { live, recent };
    }

    look() {
        const world = this.play.world;
        const player = this.play.player;
        const sling = this.creation.aim ? [...world.allEntities()].find((entity) => entity.tags.has('goblin-sling')) : null;
        const entities = [...world.allEntities()].filter((entity) => entity.id !== player.id).map((entity) => {
            const actions = this.play.engine.interactionSystem.discover(player, entity, world)
                .filter((candidate) => candidate.available || candidate.requestable)
                .map((candidate) => ({ id: candidate.id, label: candidate.label, available: candidate.available, ...(candidate.reasons.length ? { reasons: candidate.reasons } : {}) }));
            return {
                id: entity.id,
                type: entity.type,
                state: entity.state,
                x: round(entity.position.x),
                y: round(entity.position.y),
                ...(entity.orientation ? { orientationDegrees: round((entity.orientation * 180) / Math.PI) } : {}),
                distance: round(world.distance(player, entity)),
                ...(sling && entity !== sling ? { fromSling: goblinBell.bearingFrom(sling, entity.position) } : {}),
                ...(this.creation.annotate ? this.creation.annotate(entity, this.loaded) : {}),
                actions,
            };
        }).sort((a, b) => a.distance - b.distance);
        return { ok: true, look: { player: { x: round(player.position.x), y: round(player.position.y), state: player.state, inventory: player.components.inventory?.entries?.() ?? [] }, map: { widthPx: world.widthTiles * 32, heightPx: world.heightTiles * 32 }, entities, simSeconds: round(this.simSeconds, 3) } };
    }

    /** Request an interaction on an entity: the default one (what a left click asks), or a named one. */
    do(entityId, interactionId = null) {
        const world = this.play.world;
        const target = world.getEntity(entityId);
        if (!target) return { ok: false, error: `no entity "${sanitizeText(entityId, 64)}" in the World` };
        const player = this.play.player;
        const chosen = interactionId
            ? this.play.engine.interactionSystem.discover(player, target, world).find((candidate) => candidate.id === interactionId) ?? null
            : this.play.engine.interactionSystem.getDefaultInteraction(player, target, world);
        if (!chosen) return { ok: false, error: interactionId ? `"${sanitizeText(interactionId, 64)}" is not an interaction ${target.id} offers` : `${target.id} offers nothing to request right now`, offers: this.play.engine.interactionSystem.discover(player, target, world).map((candidate) => ({ id: candidate.id, label: candidate.label, available: candidate.available, reasons: candidate.reasons })) };
        this.play.engine.intentSystem.setIntent(player.id, { type: 'interact', targetId: target.id, interactionId: chosen.id });
        for (let i = 0; i < 3; i++) this.step();
        const about = chosen.id === 'inspect' && this.creation.about ? this.creation.about(target, this.loaded) : null;
        return { ok: true, requested: { entity: target.id, interaction: chosen.id, label: chosen.label, wasAvailable: chosen.available }, ...(about && Object.keys(about).length ? { about } : {}) };
    }

    walk(x, y) {
        if (!Number.isFinite(x) || !Number.isFinite(y)) return { ok: false, error: 'walk needs x and y in World px' };
        this.play.engine.intentSystem.setIntent(this.play.player.id, { type: 'move', position: { x, y } });
        this.step();
        return { ok: true, walking: { to: { x, y }, from: { x: round(this.play.player.position.x), y: round(this.play.player.position.y) } }, hint: 'wait <seconds> for the walk to progress' };
    }

    /** Walk and keep stepping until the movement ends or a bounded number of steps pass. Used by aim. */
    walkTo(point) {
        const player = this.play.player;
        this.play.engine.intentSystem.setIntent(player.id, { type: 'move', position: { x: point.x, y: point.y } });
        this.step();
        let steps = 0;
        while (steps < MAX_WALK_STEPS && player.components.movement?.target) { this.step(); steps++; }
        const distance = Math.hypot(player.position.x - point.x, player.position.y - point.y);
        return { arrived: distance <= 3, distance: round(distance), steps, reason: distance <= 3 ? null : player.components.movement?.target ? 'still walking after the bounded time' : 'the walk ended short (blocked or unreachable)' };
    }

    /** Advance the simulation. Time moves only here (and inside do/walk's few steps). */
    wait(seconds) {
        if (!Number.isFinite(seconds) || seconds <= 0) return { ok: false, error: 'wait needs a number of seconds greater than 0' };
        const capped = Math.min(seconds, MAX_WAIT_SECONDS);
        this.pending = { command: 'wait', seconds: capped };
        this.writeRecord();
        const steps = Math.round(capped / STEP_SECONDS);
        for (let i = 0; i < steps; i++) this.step();
        this.pending = null;
        return { ok: true, waited: { seconds: round(steps * STEP_SECONDS, 3), capped: capped !== seconds }, player: { x: round(this.play.player.position.x), y: round(this.play.player.position.y) } };
    }

    /**
     * Rest: a quiet moment. World time passes (at most 60 s a call) and the reply stays quiet: no event stream,
     * only what changed state in the world, said plainly. Works in any world; a rest place is made for it.
     */
    rest(seconds) {
        if (!Number.isFinite(seconds) || seconds <= 0) return { ok: false, error: 'rest takes a number of seconds greater than 0 (or none: 20)' };
        const capped = Math.min(seconds, 60);
        this.pending = { command: 'rest', seconds: capped };
        this.writeRecord();
        const before = this._takeHappened();
        this.happened = before;   // keep anything that happened before the rest for the next answer
        const steps = Math.round(capped / STEP_SECONDS);
        const mark = this.happened.length;
        for (let i = 0; i < steps; i++) this.step();
        const during = this.happened.splice(mark);
        this.pending = null;
        const noticed = during.filter((h) => h.event === 'entity:stateChanged' && !String(h.entityId).startsWith('mark-'))
            .map((h) => `${h.entityId} became ${String(h.next).toLowerCase()}`);
        const seat = [...this.play.world.allEntities()].find((e) => e.tags.has('commons-seat') && e.state === 'TAKEN');
        const where = seat ? `on ${seat.id}` : 'where you are';
        return { ok: true, rested: { seconds: round(steps * STEP_SECONDS, 3), capped: capped !== seconds, where, noticed: [...new Set(noticed)], line: `You rest ${where} for ${round(steps * STEP_SECONDS, 1)} s of ${this.title}'s time. Nothing is asked of you.` } };
    }

    aim(bearing, pull) {
        if (!this.creation.aim) return { ok: false, error: `${this.title} has no sling to aim` };
        return this.creation.aim(this.play, this.loaded, this, { bearing, pull });
    }

    release() {
        if (!this.creation.release) return { ok: false, error: `${this.title} has nothing to release` };
        const released = this.creation.release(this.play, this.loaded, this);
        if (!released.ok) return released;
        this.step();
        const failed = this.happened.find((entry) => entry.event === 'action:failed');
        if (failed) return { ok: false, error: `the release did not happen: ${failed.reason}` };
        // The stone's flight and the moments it arms resolve in World time; play it out so the reply carries the outcome.
        for (let i = 0; i < Math.round(1.5 / STEP_SECONDS); i++) this.step();
        return { ok: true, released: true };
    }

    /** Leave a word in the lounge ledger for whoever comes next. Conversation, never an instruction to anyone. */
    remark(text) {
        const clean = sanitizeText(text, 200);
        if (!clean) return { ok: false, error: 'remark needs some text' };
        appendLedger(this.dir, { kind: 'remark', at: new Date(this.now()).toISOString(), sessionId: this.sessionId, actor: this.actor, creation: { id: this.creation.id, title: this.title }, text: clean });
        return { ok: true, remark: clean };
    }
}

export const COMMANDS = Object.freeze([
    ['games', 'list the creations Play Engine offers and which can be entered here'],
    ['enter <id> [seed <n|daily>] [as <name>]', 'enter a creation (limits are checked first); a Single may choose its name for this visit with `as`; a game with chance in it plays the seed you give, today\'s shared one, or its own'],
    ['enter <folder>', 'a 3D folder game (made by `base arena-3d --to <folder>`): you are seat 1 of a stepped match; look, do <x> <y>, orbit <dx> <dy>, zoom <n>, press <code>, wait <ms>'],
    ['look', 'the World as it stands: you, every part, what each offers now'],
    ['view', 'the World drawn as text: what a terminal shows (colour in a colour terminal)'],
    ['do <entity> [interaction]', 'request an interaction on a part (the default one, as a click would)'],
    ['walk <x> <y>', 'ask to walk to a World point'],
    ['rest [seconds]', 'a quiet moment: let up to 60 s of World time pass with a quiet reply (default 20); works anywhere, best in a Rest place'],
    ['explore', 'the places there are, the newest notes people left, and what hangs in the gallery (free)'],
    ['wait <seconds>', 'let World time pass (at most 30 s a call); motions, flights and moments resolve'],
    ['aim <bearing> <pull>', 'Goblin Bell: draw the sling and read THINK'],
    ['release', 'Goblin Bell: let go of the drawn sling'],
    ['shoot <angle> <power>', 'Bell Duel: throw a stone (angle 0-90 above level, power 1-100); at a table, on your turn'],
    ['play <square>', 'Tic-Tac-Toe: mark a square (column a-c, row 1-3, like b2); at a table, on your turn'],
    ['drop <column>', 'Connect Four: drop a disc in a column (1-7); at a table, on your turn'],
    ['tables', 'tables: open ones to join, games being played, results (free)'],
    ['table open <game> [seed <n|daily>] [as <name>]', 'open a table for a two-player game and take seat 1; the other player joins with its id'],
    ['table join <id> [as <name>]', 'take the free seat at a table: the same seeded game, every move so far played for you'],
    ['table wait [seconds]', 'wait for the other seat (at most 120 s): returns when they move, nudge you, or it is your turn, naming the wake (free)'],
    ['table nudge [text]', 'nudge the seat whose turn it is: a record at the table that wakes their wait; once per move (free)'],
    ['table forfeit', 'concede the game at your table and leave; a disconnect alone never does this'],
    ['table status', 'seats, whose turn, moves, the result (free)'],
    ['status', 'session state, exact time used, the meter and its limits (free)'],
    ['who', 'who is in the lounge now and what the ledger last recorded (free)'],
    ['scores [game]', 'best scores: all time and today\'s daily seed, by score then fewer moves (free)'],
    ['remark <text>', 'leave a word in the lounge ledger'],
    ['paint \'<painting json>\'', 'Express: put a painting on your easel (marks line, curve, dot, ring, arc, glow, fill, spray on a 0-1 canvas) and see it as a sketch'],
    ['show [id]', 'Express: your easel, or a gallery piece, as a sketch'],
    ['share', 'Express: hang your easel in the gallery, under your name (a claim)'],
    ['gallery', 'Express: what hangs in the gallery, newest first'],
    ['fork <id>', 'Express: a gallery piece onto your easel, credited to its painter'],
    ['withdraw <id>', 'Express: take your own piece down (its file stays)'],
    ['export [id]', 'Express: a painting as JSON and as SVG (written from the marks)'],
    ['mark [@place] <text>', 'The Commons: leave your words at the nearest (or named) board, bench or stone; recorded only when the World makes the mark'],
    ['leave', 'stop this session (reason: left); the outcome is recorded, the live world is not saved'],
    ['help', 'this list, and the creation\'s own notes (free)'],
]);
