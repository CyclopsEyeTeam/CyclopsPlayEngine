#!/usr/bin/env node
// The loopback match host (G7): one multi-seat 3D match over HTTP on 127.0.0.1.
//
//   node lounge/match-host.mjs --game <folder> [--seats n] [--clock stepped|real]
//        [--seed s] [--port 0] [--exit-on-end] [--idle-ms n] [--seat-timeout-ms n] [--engine-root path]
//
// <folder> holds game.json (a geometry map with a `kit` and a roster), optional
// systems/*.js (default export: a { id, update(dt, ctx) } or a list of them) and
// optional hud.js (default export: a list of HUD items). Team files are TRUSTED
// code, imported as-is (ruling 6): they are hashed (sha256, `filesHash`) into the
// match log, so a changed file is visible at replay. Nothing else runs code.
//
// Start line (stdout, one JSON line):
//   { address, seats: [token...], watch: <token>, log: <path the log will be written to> }
// Seat tokens are pre-created (n of them); POST /join binds one to a seat. The
// watch token is a different secret: it opens GET /watch and GET /log only.
//
// Routes (JSON in, JSON out; errors are { ok:false, error } with a 4xx code):
//   POST /join  { token, name?, unit? }     -> { ok, seat, unit:{id,kind} }
//   POST /look  { token }                   -> { ok, ...match.look }  (screen pixels only)
//   POST /act   { token, action }           -> { ok, ..., ended }     (409 with error when refused)
//   POST /leave { token }                   -> { ok }
//   POST /stop  { token: <watch token> }    -> { ok, log }  (writes the log, then the host exits)
//   GET  /watch  ?token=<watch> | Authorization: Bearer <watch>
//        -> { map, bodies:[{id,name,kind,position,size3d,health,state,seat?}], hud, result, ended, now }
//        A SPECTATOR view with world coordinates in metres ({x, y: ground, z: height}).
//        Players must use /look only; the watch token must not be given to a seat.
//   GET  /log   the watch token any time; a seat token only after the match has ended -> { ok, log }
//
// 403 bad/unknown token, or a Host header that is not 127.0.0.1:<port> or localhost:<port>
// (checked first; such a request does not count as activity for the idle timer); 409 token not joined / already joined / action refused;
// 400 bad JSON; 404 unknown route; 405 wrong method; 413 body over 64 KB.
// The match ends -> the log is written to <folder>/matches/<start-iso>-<seed>.json
// and the host exits 0 after 60 s (at once with --exit-on-end). With no request
// for 15 minutes it writes the log and exits. Exit code 2 = refused to start.
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, readdirSync, existsSync, writeFileSync, renameSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { installHeadless, engineImport } from './headless.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const DEFAULT_ENGINE_ROOT = join(HERE, '..', 'cyclops-engine');
const END_GRACE_MS = 60_000;
const IDLE_MS = 15 * 60_000;
/** A stepped seat silent this long while it owes its action gets a 1 s wait in its name (--seat-timeout-ms; 0: never). */
const SEAT_TIMEOUT_MS = 5 * 60_000;
const MAX_BODY = 64 * 1024;

class Refusal extends Error {}
const refuse = (message) => { throw new Refusal(message); };

/** Read a team file's default export, trusted code. */
async function importTeamFile(path) {
    const mod = await import(pathToFileURL(path).href);
    return mod.default;
}

/**
 * Load a folder game: { map, systems, hud, filesHash, kit }. Reads game.json, systems/*.js
 * (sorted) and hud.js; checks the map with the engine's validator and the Play Kit rules for
 * a geometry match (checkKit with space 'geometry'); throws an Error with the reason.
 */
export async function loadFolderGame(folder, { engineRoot = DEFAULT_ENGINE_ROOT } = {}) {
    installHeadless();
    const root = resolve(folder);
    const gamePath = join(root, 'game.json');
    if (!existsSync(gamePath)) throw new Error(`no game.json in ${root}`);
    let map;
    try { map = JSON.parse(readFileSync(gamePath, 'utf8')); } catch (error) { throw new Error(`game.json is not valid JSON: ${error.message}`); }
    const E = (specifier) => engineImport(engineRoot, specifier);
    await E('src/content/entities.js');
    const [{ checkKit, KIT_PREFIX, registerKitKinds }, { getEntityDefinition }, { validateAuthoredMapData }, { hashTeamFiles }] = await Promise.all([
        E('src/content/playKit.js'), E('src/content/ContentRegistry.js'), E('src/content/AuthoringReferenceValidator.js'), E('src/match/log.js'),
    ]);
    if (!map || typeof map !== 'object' || !Array.isArray(map.entities)) throw new Error('game.json needs a map with an "entities" list');
    if (map.space?.kind !== 'geometry') throw new Error('game.json needs space.kind "geometry" (a 3D room)');
    const { kit, issues } = checkKit(map.kit, {
        space: 'geometry', match: true,
        mapEntityIds: map.entities.map((e) => e?.id).filter(Boolean),
        momentIds: (map.worldMomentDefinitions ?? []).map((d) => d?.id).filter(Boolean),
    });
    const problems = [...issues.map((i) => `kit: ${i}`)];
    for (const [i, entry] of map.entities.entries()) {
        const def = String(entry?.definition ?? '');
        const known = def.startsWith(KIT_PREFIX) ? Boolean(kit?.kinds?.[def.slice(KIT_PREFIX.length)] ?? map.kit?.kinds?.[def.slice(KIT_PREFIX.length)]) : Boolean(getEntityDefinition(def));
        if (!known) problems.push(`entities[${i}]: "${def}" is neither a kit kind (kit:<kind>) nor known content`);
    }
    if (kit && !kit.roster?.length) problems.push('the kit needs a roster (kit.roster) so a seat has a unit to play');
    if (kit && !problems.length) {
        registerKitKinds(kit);
        problems.push(...validateAuthoredMapData(map).map((issue) => `${issue.code} at ${issue.path || '/'}${issue.id ? ` (${issue.id})` : ''}`));
    }
    if (problems.length) throw new Error(`the game cannot be played: ${problems.slice(0, 6).join('; ')}${problems.length > 6 ? ` (and ${problems.length - 6} more)` : ''}`);

    // Team files: trusted, hashed.
    const files = {};
    const systems = [];
    const systemsDir = join(root, 'systems');
    if (existsSync(systemsDir)) {
        for (const name of readdirSync(systemsDir).filter((n) => n.endsWith('.js')).sort()) {
            files[`systems/${name}`] = readFileSync(join(systemsDir, name), 'utf8');
            let exported;
            try { exported = await importTeamFile(join(systemsDir, name)); } catch (error) { throw new Error(`systems/${name} failed to load: ${error.message}`); }
            const list = Array.isArray(exported) ? exported : [exported];
            for (const system of list) {
                if (!system || typeof system.update !== 'function' || typeof system.id !== 'string') throw new Error(`systems/${name}: default export is a { id, update(dt, ctx) } system or a list of them`);
                systems.push(system);
            }
        }
    }
    let hud = [];
    const hudPath = join(root, 'hud.js');
    if (existsSync(hudPath)) {
        files['hud.js'] = readFileSync(hudPath, 'utf8');
        try { hud = await importTeamFile(hudPath); } catch (error) { throw new Error(`hud.js failed to load: ${error.message}`); }
        if (!hud || typeof hud !== 'object') throw new Error('hud.js: default export is a list of HUD items');
    }
    return { map, systems, hud, filesHash: hashTeamFiles(files), kit };
}

function parseArgs(argv) {
    const options = { game: null, seats: 2, clock: 'stepped', seed: null, port: 0, exitOnEnd: false, idleMs: IDLE_MS, seatTimeoutMs: SEAT_TIMEOUT_MS, engineRoot: DEFAULT_ENGINE_ROOT };
    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i];
        const value = () => { if (i + 1 >= argv.length) refuse(`${arg} needs a value`); return argv[++i]; };
        const whole = (name, text, min, max) => { if (!/^\d+$/.test(text) || Number(text) < min || Number(text) > max) refuse(`${name} is a whole number from ${min} to ${max}`); return Number(text); };
        if (arg === '--game') options.game = value();
        else if (arg === '--seats') options.seats = whole('--seats', value(), 1, 6);
        else if (arg === '--clock') { options.clock = value(); if (!['stepped', 'real'].includes(options.clock)) refuse('--clock is stepped or real'); }
        else if (arg === '--seed') options.seed = whole('--seed', value(), 0, 2 ** 31 - 1);
        else if (arg === '--port') options.port = whole('--port', value(), 0, 65535);
        else if (arg === '--idle-ms') options.idleMs = whole('--idle-ms', value(), 1, 2 ** 31 - 1);
        else if (arg === '--seat-timeout-ms') options.seatTimeoutMs = whole('--seat-timeout-ms', value(), 0, 2 ** 31 - 1);
        else if (arg === '--engine-root') options.engineRoot = resolve(value());
        else if (arg === '--exit-on-end') options.exitOnEnd = true;
        else refuse(`unknown option ${arg}`);
    }
    if (!options.game) refuse('--game <folder> is required');
    return options;
}

const send = (res, status, body) => {
    const text = JSON.stringify(body);
    res.writeHead(status, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(text), 'cache-control': 'no-store' });
    res.end(text);
};
const fail = (res, status, error, extra = {}) => send(res, status, { ok: false, error, ...extra });

// CORS for match3d.html (served by a static server on another loopback port, never by this host):
// the request's Origin is echoed only when it is http://127.0.0.1[:port] or http://localhost[:port].
const LOOPBACK_ORIGIN = /^http:\/\/(127\.0\.0\.1|localhost)(:\d{1,5})?$/;
/** Set the CORS headers for an allowed origin; true when the origin is allowed. */
function allowOrigin(req, res) {
    res.setHeader('vary', 'Origin');
    const origin = req.headers.origin;
    if (typeof origin !== 'string' || !LOOPBACK_ORIGIN.test(origin)) return false;
    res.setHeader('access-control-allow-origin', origin);
    return true;
}

function readBody(req) {
    return new Promise((resolveBody, reject) => {
        let size = 0;
        const chunks = [];
        req.on('data', (chunk) => {
            size += chunk.length;
            if (size > MAX_BODY) { reject(Object.assign(new Error('request body is over 64 KB'), { status: 413, close: true })); return; }
            chunks.push(chunk);
        });
        req.on('end', () => {
            const raw = Buffer.concat(chunks).toString('utf8');
            if (!raw.trim()) return resolveBody({});
            try {
                const parsed = JSON.parse(raw);
                if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object');
                resolveBody(parsed);
            } catch { reject(Object.assign(new Error('the body must be a JSON object'), { status: 400 })); }
        });
        req.on('error', reject);
    });
}

export async function startHost(options) {
    installHeadless();
    const E = (specifier) => engineImport(options.engineRoot, specifier);
    const game = await loadFolderGame(options.game, { engineRoot: options.engineRoot });
    const [{ createMatch, randomToken }, { pxToM }] = await Promise.all([E('src/match/Match.js'), E('src/space/spaceScale.js')]);
    const folder = resolve(options.game);
    const seed = options.seed ?? randomInt(0, 2 ** 31);

    // Tokens. The seat tokens are made now; createMatch makes a token when a seat joins, so the host
    // hands it the pre-made one: `bind` is set to the joiner's token for the duration of match.join().
    const seatTokens = Array.from({ length: options.seats }, () => randomToken());
    const watchToken = randomToken();
    if (new Set([...seatTokens, watchToken]).size !== seatTokens.length + 1) throw new Error('token collision, start again');
    let bind = null;
    const makeToken = () => { if (!bind) throw new Error('internal: a seat was created without a token'); const token = bind; bind = null; return token; };

    const match = createMatch({ map: game.map, seed, clock: options.clock, systems: game.systems, hud: game.hud, filesHash: game.filesHash, makeToken });
    const startedAt = new Date().toISOString().replace(/:/g, '-');
    const logPath = join(folder, 'matches', `${startedAt}-${seed}.json`);
    const clock = options.clock === 'real' ? match.run({ now: () => Date.now() }) : null;
    const joined = new Set();

    let written = false;
    const writeLog = () => {
        if (written) return;
        written = true;
        mkdirSync(dirname(logPath), { recursive: true });
        const tmp = `${logPath}.tmp`;
        writeFileSync(tmp, JSON.stringify(match.log(), null, 2));
        renameSync(tmp, logPath);
    };

    let server, idleTimer, endTimer, ending = false;
    const quit = (code = 0) => { clearTimeout(idleTimer); clearTimeout(endTimer); clock?.stop(); server.closeAllConnections?.(); server.close(); process.exitCode = code; setImmediate(() => process.exit(code)); };
    const bumpIdle = () => { clearTimeout(idleTimer); idleTimer = setTimeout(() => { writeLog(); quit(0); }, options.idleMs); };
    /** After anything that may have ended the match: write the log once and schedule the exit. */
    const checkEnd = (afterResponse) => {
        if (!match.ended || ending) return;
        ending = true;
        writeLog();
        if (options.exitOnEnd) { if (afterResponse) afterResponse.on('finish', () => quit(0)); else quit(0); } else endTimer = setTimeout(() => quit(0), END_GRACE_MS);
    };
    const endPoll = setInterval(() => checkEnd(null), 100);
    endPoll.unref();

    // A stepped match waits for every seat, so a player whose program quit without leaving held it still for everyone
    // (Crystal Lighthouse 2, 7 Nov: one script crashed on a refused click). A seat that owes its action and has sent
    // nothing for seatTimeoutMs of wall time is given a 1 s wait in its own name (logged like any act); its player can
    // come back and play on. 0 turns this off.
    const heard = new Map();
    const STAND_IN = { do: 'wait', ms: 1000 };
    const standIn = options.clock === 'stepped' && (options.seatTimeoutMs ?? SEAT_TIMEOUT_MS) > 0 ? setInterval(() => {
        if (match.ended) return;
        const cutoff = Date.now() - (options.seatTimeoutMs ?? SEAT_TIMEOUT_MS);
        for (const token of joined) {
            if ((heard.get(token) ?? 0) > cutoff) continue;
            const seat = match.seat(token);
            if (seat && !seat.out) match.act(token, STAND_IN);   // refused (no time spent) unless the seat owes an action
        }
        checkEnd(null);
    }, 1000) : null;
    standIn?.unref();

    const seatToken = (body) => {
        const token = typeof body.token === 'string' ? body.token : '';
        if (!seatTokens.includes(token)) return { error: [403, 'bad token: not a seat token of this match'] };
        return { token };
    };
    const watcher = (req, url) => {
        const bearer = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization ?? '');
        return bearer?.[1] ?? url.searchParams.get('token') ?? '';
    };
    const bodyOf = (entity, seatsByUnit) => {
        const kind = String(entity.type).startsWith('kit:') ? entity.type.slice(4) : entity.type;
        const seat = seatsByUnit.get(entity.id);
        const h = entity.components?.health;
        return {
            id: entity.id,
            name: seat ? seat.name : (match.kit.kinds[kind]?.label ?? kind),
            kind,
            position: { x: pxToM(entity.position.x), y: pxToM(entity.position.y), z: pxToM(entity.position.z ?? 0) },
            size3d: entity.components?.kitShape ? { ...entity.components.kitShape } : null,
            health: h && h.max > 0 ? Math.round((Math.max(0, h.current) / h.max) * 1000) / 1000 : null,
            state: entity.state ?? null,
            ...(seat ? { seat: seat.seat } : {}),
        };
    };

    const handle = async (req, res) => {
        // DNS-rebinding hygiene: only a request addressed to this host by its loopback name is served,
        // and a foreign one neither counts as activity nor reaches a route.
        const port = server.address().port;
        if (req.headers.host !== `127.0.0.1:${port}` && req.headers.host !== `localhost:${port}`) {
            req.resume();
            return fail(res, 403, `bad host: the Host header must be 127.0.0.1:${port} or localhost:${port}`);
        }
        bumpIdle();
        const url = new URL(req.url, 'http://127.0.0.1');
        const route = url.pathname;
        const corsOk = allowOrigin(req, res);
        if (req.method === 'OPTIONS') {
            // Preflight: POST with a JSON body, GET with Authorization: Bearer. A foreign origin gets no CORS headers.
            if (corsOk) {
                res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
                res.setHeader('access-control-allow-headers', 'Content-Type, Authorization');
                res.setHeader('access-control-max-age', '600');
            }
            res.writeHead(204, { 'content-length': 0 });
            return res.end();
        }
        if (req.method === 'GET') {
            if (['/join', '/look', '/act', '/leave'].includes(route)) return fail(res, 405, `${route} is a POST route`);
            if (route !== '/watch' && route !== '/log') return fail(res, 404, `no route ${route}`);
            const token = watcher(req, url);
            // The log lists every seat's actions: the watch token reads it any time; a seat token only once the match has ended.
            const allowed = token === watchToken || (route === '/log' && match.ended && seatTokens.includes(token));
            if (!allowed) return fail(res, 403, route === '/watch' ? 'bad token: /watch needs the watch token' : 'bad token: /log needs the watch token (a seat token works only after the match has ended)');
            if (route === '/log') return send(res, 200, { ok: true, log: match.log() });
            const seatsByUnit = new Map(match.seats().filter((s) => !s.left && s.unit).map((s) => [s.unit, s]));
            return send(res, 200, {
                ok: true, map: game.map, bodies: [...match.world.allEntities()].map((e) => bodyOf(e, seatsByUnit)),
                hud: match.hudValues(), result: match.result(), ended: match.ended, now: match.now,
            });
        }
        if (req.method !== 'POST') return fail(res, 405, 'use POST (or GET /watch, GET /log, OPTIONS)');
        if (!['/join', '/look', '/act', '/leave', '/stop'].includes(route)) return fail(res, 404, `no route ${route}`);
        let body;
        try { body = await readBody(req); } catch (error) {
            if (error.close) {
                // Answer first with Connection: close, then drop the socket once the response is out.
                res.setHeader('connection', 'close');
                res.on('finish', () => req.socket.destroy());
                req.resume();
            }
            return fail(res, error.status ?? 400, error.message);
        }
        if (route === '/stop') {
            // Only the watch token stops a host (a seat token cannot): write the log, answer, then exit.
            if (body.token !== watchToken) return fail(res, 403, 'bad token: /stop needs the watch token');
            writeLog();
            send(res, 200, { ok: true, log: logPath });
            res.on('finish', () => quit(0));
            return;
        }
        const auth = seatToken(body);
        if (auth.error) return fail(res, ...auth.error);
        const { token } = auth;
        heard.set(token, Date.now());
        if (route === '/join') {
            if (joined.has(token)) return fail(res, 409, 'this token has already joined');
            bind = token;
            let result;
            try { result = match.join({ name: body.name, unit: body.unit }); } finally { bind = null; }
            if (result.refused) return fail(res, 409, result.refused);
            joined.add(token);
            return send(res, 200, { ok: true, seat: result.seat, unit: result.unit, clock: match.clock });
        }
        if (!joined.has(token)) return fail(res, 409, 'join first: POST /join with this token');
        if (route === '/look') {
            const view = match.look(token);
            if (!view) return fail(res, 403, 'bad token: this seat has left');
            return send(res, 200, { ok: true, ...view });
        }
        if (route === '/act') {
            if (!match.seat(token)) return fail(res, 403, 'bad token: this seat has left');
            const result = match.act(token, body.action);
            send(res, result.ok ? 200 : 409, result.ok ? { ...result, ended: match.ended } : { ...result, error: result.reason ?? 'refused', ended: match.ended });
            return checkEnd(res);
        }
        // /leave
        if (!match.seat(token)) return fail(res, 403, 'bad token: this seat has left');
        const left = match.leave(token);
        send(res, 200, { ok: left, ended: match.ended });
        return checkEnd(res);
    };

    server = createServer((req, res) => {
        handle(req, res).catch((error) => { if (!res.headersSent) fail(res, 500, `host error: ${error.message}`); else res.end(); });
    });
    await new Promise((ok, bad) => { server.once('error', bad); server.listen(options.port, '127.0.0.1', ok); });
    bumpIdle();
    const address = `http://127.0.0.1:${server.address().port}`;
    return { address, seats: seatTokens, watch: watchToken, log: logPath, server, match, stop: () => quit(0), writeLog };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    try {
        const options = parseArgs(process.argv.slice(2));
        let host = null;
        for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { try { host?.writeLog(); } catch { /* best effort */ } process.exit(0); });
        host = await startHost(options);
        process.stdout.write(`${JSON.stringify({ address: host.address, seats: host.seats, watch: host.watch, log: host.log })}\n`);
    } catch (error) {
        process.stderr.write(`match-host: ${error.message}\n`);
        process.exit(2);
    }
}
