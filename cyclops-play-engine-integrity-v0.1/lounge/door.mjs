// The door, from the outside: a zero-dependency client any Node program (the
// Cyclops CLI, a script, a test) can use to find Cyclops Play Engine and play
// through it. It spawns the engine's own entry (`lounge/cyclops-play-lounge.mjs
// --json`) as a child process, one process per session, and speaks the line
// protocol: one command a line in, one JSON object a line out, in order. It
// never imports the engine (the headless engine installs browser globals it
// would be rude to put in a host's process), never touches a record file, and
// starts no service. Contract: DOOR-CONTRACT.md; manifest: door.json.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DOOR_CONTRACT = 'cyclops-play-engine.door';
export const DOOR_SCHEMA_VERSION = 1;
const HERE = dirname(fileURLToPath(import.meta.url));
const MANIFEST = join('lounge', 'door.json');

/**
 * Find the engine: an explicit root, else CYCLOPS_PLAY_ENGINE, else the project
 * this file sits in. A root counts only if it holds lounge/door.json with the
 * door contract. Returns { ok, root, manifest, source } or { ok:false, error }.
 */
export function discoverEngine({ root = null, env = process.env } = {}) {
    const candidates = [
        root ? { root: resolve(root), source: 'argument' } : null,
        env.CYCLOPS_PLAY_ENGINE ? { root: resolve(env.CYCLOPS_PLAY_ENGINE), source: 'CYCLOPS_PLAY_ENGINE' } : null,
        { root: resolve(HERE, '..'), source: 'beside door.mjs' },
    ].filter(Boolean);
    const tried = [];
    for (const candidate of candidates) {
        const file = join(candidate.root, MANIFEST);
        tried.push(file);
        if (!existsSync(file)) { if (candidate.source !== 'beside door.mjs') return { ok: false, error: `${candidate.source} names ${candidate.root}, which has no ${MANIFEST}`, tried }; continue; }
        let manifest;
        try { manifest = JSON.parse(readFileSync(file, 'utf8')); } catch (error) { return { ok: false, error: `${file} is unreadable: ${error.message}`, tried }; }
        if (manifest?.contract !== DOOR_CONTRACT || manifest.schemaVersion !== DOOR_SCHEMA_VERSION) return { ok: false, error: `${file} is not a door manifest this client understands (${manifest?.contract} ${manifest?.schemaVersion})`, tried };
        const entry = join(candidate.root, ...manifest.entry.command.slice(1));
        if (!existsSync(entry)) return { ok: false, error: `the manifest's entry ${entry} does not exist`, tried };
        return { ok: true, root: candidate.root, manifest, entry, source: candidate.source };
    }
    return { ok: false, error: 'no Cyclops Play Engine found', tried };
}

/** Quote one argument so the entry's splitCommand reads it back exactly. */
export function quoteArg(value) {
    const text = String(value);
    return /^[A-Za-z0-9_.@:+\/=-]+$/.test(text) ? text : `"${text.replace(/[\\"]/g, (c) => `\\${c}`)}"`;
}

/**
 * Open a door: spawn one session process. Resolves once the engine's hello
 * line has arrived. `actor` is the participant's claim (label, host,
 * participantId, roomId, leaseId); `loungeDir` the record directory.
 */
export function openDoor({ root = null, actor = {}, loungeDir = null, env = process.env, nodePath = process.execPath, stderr = null, timeoutMs = 60000 } = {}) {
    const found = discoverEngine({ root, env });
    if (!found.ok) return Promise.reject(Error(found.error));
    const args = [found.entry, '--json'];
    const option = (flag, value) => { if (value !== undefined && value !== null && value !== '') args.push(flag, String(value)); };
    option('--actor', actor.label); option('--host', actor.host); option('--participant', actor.participantId); option('--room', actor.roomId); option('--lease', actor.leaseId); option('--tier', actor.tier);
    option('--lounge-dir', loungeDir ? (isAbsolute(loungeDir) ? loungeDir : resolve(loungeDir)) : null);
    const child = spawn(nodePath, args, { cwd: found.root, stdio: ['pipe', 'pipe', stderr ? 'pipe' : 'ignore'], env });
    if (stderr) child.stderr.on('data', (chunk) => { try { stderr(String(chunk)); } catch {} });
    const pending = [];     // { resolve, reject, timer } in send order; answers arrive in the same order
    const lines = [];
    let hello = null;
    let closed = null;      // { code, signal }
    let exitWaiters = [];
    const settle = (reply) => {
        const next = pending.shift();
        if (!next) { lines.push(reply); return; }
        clearTimeout(next.timer);
        next.resolve(reply);
    };
    const rl = createInterface({ input: child.stdout, terminal: false });
    const ready = new Promise((resolveReady, rejectReady) => {
        const onFirst = (line) => {
            let reply;
            try { reply = JSON.parse(line); } catch { rejectReady(Error(`the engine's first line was not JSON: ${line.slice(0, 120)}`)); return; }
            if (reply.command !== 'hello' || reply.contract !== DOOR_CONTRACT) { rejectReady(Error(`the engine did not say hello: ${line.slice(0, 120)}`)); return; }
            hello = reply;
            rl.off('line', onFirst);
            rl.on('line', (text) => { if (!text.trim()) return; let parsed; try { parsed = JSON.parse(text); } catch { parsed = { ok: false, command: 'unparsed', error: text }; } settle(parsed); });
            resolveReady();
        };
        rl.on('line', onFirst);
        child.once('error', rejectReady);
    });
    child.once('close', (code, signal) => {
        closed = { code, signal };
        for (const waiter of pending.splice(0)) { clearTimeout(waiter.timer); waiter.reject(Error(`the engine process ended (code ${code}${signal ? `, ${signal}` : ''}) before answering`)); }
        for (const waiter of exitWaiters.splice(0)) waiter(closed);
    });
    const door = {
        get hello() { return hello; },
        get pid() { return child.pid; },
        get closed() { return closed; },
        root: found.root,
        manifest: found.manifest,
        /** Send one command; the engine's answer for it. */
        send(name, args = []) {
            if (closed) return Promise.reject(Error('the door is closed'));
            const line = [name, ...args.map(quoteArg)].join(' ');
            return new Promise((resolveSend, rejectSend) => {
                const timer = setTimeout(() => { const index = pending.findIndex((p) => p.resolve === resolveSend); if (index >= 0) pending.splice(index, 1); rejectSend(Error(`no answer to "${name}" within ${timeoutMs} ms`)); }, timeoutMs);
                timer.unref?.();
                pending.push({ resolve: resolveSend, reject: rejectSend, timer });
                child.stdin.write(`${line}\n`);
            });
        },
        /** Close the door: end input; an open session stops with host_closed and the final leave line is returned. */
        close() {
            return new Promise((resolveClose) => {
                if (closed) { resolveClose({ ...closed, last: lines.at(-1) ?? null }); return; }
                exitWaiters.push((result) => resolveClose({ ...result, last: lines.at(-1) ?? null }));
                try { child.stdin.end(); } catch {}
            });
        },
    };
    return ready.then(() => door);
}
