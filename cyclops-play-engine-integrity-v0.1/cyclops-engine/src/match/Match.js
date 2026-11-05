// Match — one deterministic simulation that several seats share (G6, G7, G9,
// rulings 3 and 7). A match is a geometry map with a Play Kit, built into one
// World and one Engine; each seat that joins gets a token and one unit of a
// kit `roster` kind, spawned at its seat start.
//
//   createMatch({ map, seed, clock, systems, hud, maxSeats, makeToken }) → Match
//
// What it wires, in order: the kit is checked (geometry, metres) and its kinds
// registered; the World and Engine are built; the kit runtime is made (its
// `now` is the engine's game time, so cooldowns run on game time; its actor is
// whoever's verb ran last, `@actor` meaning something only inside a verb);
// the kit verbs, effects and events (score, say, end, destroyed, `when`) are
// wired; `engine.setGameContext({ rng })` gives game systems the match's seeded
// streams (ctx.time is the engine's own game time); the systems are added (first
// the kit's own `kit-guards` when any kind has `guards`, addendum C; then the
// team's, so a team system may not take that id); the kit's start runs. A guard
// built by a seat's verb credits its hits to that seat's damageDealt; a guard the
// map or a routine placed credits no seat.
//
// Seats: join → { seat: 1..6, token, unit: { id, kind } }. At most maxSeats
// live seats; a join takes the lowest seat number no live seat holds, so a
// seat that left frees its number (ruling T5b; unit ids are never reused). A
// token is 16 hex characters from `makeToken` (default: the platform's
// crypto.getRandomValues); it is never part of the sim, so the same seed plays
// the same whatever the tokens. Seat n starts at the map entity `seat-<n>`
// when the map has one, else on a 2 m ring round the room centre at
// (n - 1) * 60 degrees.
//
// Death and respawn (ruling 3): when a seat's unit is destroyed, a roster entry
// with `respawn: { after }` spawns a fresh unit of the same kind at the seat
// start `after` seconds later (the fallen unit is cleared then) and re-binds
// the seat; without it the seat is `out` (it may still look, as a watcher).
// When every live seat is out the match is lost: "Every unit is out." (T5c).
//
// News and events (addendum A; events.js): look() also gives the last kit say
// lines and the last happenings this seat may know, as names and numbers only.
// They are recorded from sim events and never read back into the sim.
//
// Seat views (G4, ruling 8; seatView.js): look(token) and act(token, action)
// give each seat its own camera, screen-pixel view and click/key actions,
// which become intents on its own unit only. Units carry `actor` so the
// ActionSystem carries those intents out. The map's own player is removed.
//
// Clocks (G7, ruling 1; clock.js). `stepped` (default): an act is accepted only
// when the seat's busyUntil <= now (else 'still busy: your last action ends in
// <s> s'), applies at once, makes the seat busy for its duration in game time,
// and then advance() steps the sim while every live, not-out seat is busy (to
// the earliest busyUntil). `real`: run({ now }) steps at 60 Hz from wall time;
// an act needs 150 ms of wall time since the seat's last one, is queued, and
// applies at the next step. In both, acts on one tick apply as if in seat-number
// order: a seat action only sets its own unit's intent and its own camera, the
// World changes only inside steps, and the log lists them in seat order (the
// real clock's queue applies in seat order too).
//
// The log (log.js): match.log() → { contract, schemaVersion, seed, clock,
// kitHash, filesHash, seats, actions: [{ seat, t, action }], result }, with
// joins and leaves as actions. replayMatch(log, { map, systems, hud,
// filesHash }) plays it again → { result, same, why? }.
//
// The match ends when the kit's `end` event fires (a lose condition already
// reached stands over a later win), when its goal is met or lost, when every
// seat has left, or after MATCH_TIME_LIMIT_S of game time. `stepOnce()` is the
// one way time passes (one fixed 1/60 s step); the clocks build on it. Calling
// it by hand in a logged match makes a log that does not replay.
//
// No node: imports and no DOM: the same module runs in the match host and in
// the browser.
import { buildWorldFromMapData } from '../content/MapSerializer.js';
import { getEntityDefinition } from '../content/ContentRegistry.js';
import { Inventory } from '../inventory/Inventory.js';
import { Engine } from '../engine/Engine.js';
import {
    checkKit, registerKitKinds, registerKitEffects, registerKitVerbs, makeKitRuntime, makeKitGuardSystem, goalProgress, makeRng,
    KIT_PREFIX, KIT_EVENTS, KIT_HEALTH, KIT_DECIDE, DESTROYED,
} from '../content/playKit.js';
import { mToPx } from '../space/spaceScale.js';
import { createHud } from './hud.js';
import { createSeatView, seatDuration, SEAT_RECT, SEAT_KEYS, SEAT_ZOOM_MAX_STEPS, SEAT_WAIT_MAX_MS } from './seatView.js';
import { steppedClock, realClock, STEPS_PER_S } from './clock.js';
import { createLog, checkLog, rulesOf } from './log.js';
import { createMatchEvents, createSeatEvents, seatEvents } from './events.js';

export const MATCH_TIME_LIMIT_S = 1800;
export const MATCH_STEP_S = 1 / 60;
export const MAX_SEATS = 6;
export const CLOCKS = Object.freeze(['stepped', 'real']);
const SEAT_RING_M = 2;
const MAX_SAID = 6;
const TOKEN = /^[0-9a-f]{16}$/;

const text = (value, max) => String(value ?? '').replace(/[\x00-\x1f\x7f-\x9f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

/** 16 hex characters from the platform's crypto (Node >= 22 and browsers). */
export function randomToken() {
    const bytes = new Uint8Array(8);
    globalThis.crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Credit every health change and decision in an effect list (and those it schedules) to the unit `by`. */
function creditTo(effects, by) {
    for (const e of effects) {
        if (e.type === KIT_HEALTH || e.type === KIT_DECIDE) e.by ??= by;
        else if (e.type === 'scheduleAfter') creditTo(e.effects ?? [], by);
    }
    return effects;
}

/** Internal hook replayMatch uses to apply logged entries at the current step, without pacing. */
const REPLAY = Symbol('replay');

export function createMatch({ map, seed = 0, clock = 'stepped', systems = [], hud = [], maxSeats = MAX_SEATS, makeToken = randomToken, filesHash = null } = {}) {
    if (!map || typeof map !== 'object' || !Array.isArray(map.entities)) throw new Error('createMatch: map is parsed MapData with an "entities" list');
    if (map.space?.kind !== 'geometry') throw new Error('createMatch: a match plays on a geometry map (space.kind "geometry")');
    if (!Number.isInteger(seed)) throw new Error('createMatch: seed is a whole number');
    if (!CLOCKS.includes(clock)) throw new Error(`createMatch: clock is ${CLOCKS.join(' or ')}`);
    if (!Number.isInteger(maxSeats) || maxSeats < 1 || maxSeats > MAX_SEATS) throw new Error(`createMatch: maxSeats is 1 to ${MAX_SEATS}`);
    if (!Array.isArray(systems)) throw new Error('createMatch: systems is a list of { id, update(dt, ctx) }');
    if (typeof makeToken !== 'function') throw new Error('createMatch: makeToken is a function');
    if (filesHash !== null && typeof filesHash !== 'string') throw new Error('createMatch: filesHash is hashTeamFiles(...) or null');

    // ---- the kit, the World, the Engine ----
    const { kit, issues } = checkKit(map.kit, {
        space: 'geometry', match: true,
        mapEntityIds: map.entities.map((e) => e?.id).filter(Boolean),
        momentIds: (map.worldMomentDefinitions ?? []).map((d) => d?.id).filter(Boolean),
    });
    const placed = [];
    for (const [i, entry] of map.entities.entries()) {
        const def = String(entry?.definition ?? '');
        const known = def.startsWith(KIT_PREFIX) ? Boolean(kit?.kinds[def.slice(KIT_PREFIX.length)] ?? map.kit?.kinds?.[def.slice(KIT_PREFIX.length)]) : Boolean(getEntityDefinition(def));
        if (!known) placed.push(`entities[${i}]: "${def}" is neither a kit kind (kit:<kind>) nor known content`);
    }
    const all = [...issues, ...placed];
    if (!kit || all.length) throw new Error(`the match cannot start: ${all.slice(0, 6).join('; ')}${all.length > 6 ? ` (and ${all.length - 6} more)` : ''}`);
    if (!kit.roster?.length) throw new Error('the match cannot start: the kit needs a roster (kit.roster: [{ kind, label, benefit, respawn? }]) so a seat has a unit to play');
    registerKitKinds(kit);
    const { world, player: mapPlayer } = buildWorldFromMapData(map);
    // A match has no single player: the seats' units are its players, so the map's own player body goes.
    world.removeEntity(mapPlayer.id);
    const engine = new Engine(world);
    const effects = engine.effectSystem;
    const hudList = Array.isArray(hud) ? createHud(hud) : hud;
    if (!hudList || typeof hudList.values !== 'function') throw new Error('createMatch: hud is a list of { id, label, value(ctx), max? } or a createHud() HUD');

    const bounds = world.space.bounds();
    const centre = { x: (bounds.minX + bounds.maxX) / 2, y: (bounds.minY + bounds.maxY) / 2 };
    // Start and routine effects have no acting unit (ruling 7): a stand-in that is not in the World, so give/take there is a no-op.
    const nobody = { id: null, type: 'match', state: 'HERE', position: { ...centre }, tags: new Set(), components: {} };

    const state = { score: 0, said: [], ended: null, step: 0 };
    const seats = [];
    const seatOfUnit = new Map();   // every unit id a seat has had → its seat record
    const pending = [];             // respawns: { seat, due (step) }
    const queue = [];               // real clock: accepted acts waiting for the next step { seat, action }
    const now = () => state.step / STEPS_PER_S;
    const record = createLog({ seed, clock, kitHash: rulesOf(kit), filesHash });
    // Addendum A: what happened, for the seats' look() only; nothing here is read back into the sim.
    const happened = createMatchEvents({ now });

    const progress = () => goalProgress(kit, { world, actor: nobody, score: state.score, stock: runtime.stock });
    const isOver = () => Boolean(state.ended) || Boolean(progress()?.lost);
    const runtime = makeKitRuntime(kit, { world, actor: nobody, seed, score: () => state.score, isOver, now: () => engine.time });

    const finish = (ended) => { if (!state.ended) state.ended = ended; };
    // Ruling T5c: when every seat still in the match is out, the match is lost.
    const allOut = () => {
        const here = seats.filter((s) => !s.left);
        if (here.length && here.every((s) => s.out)) finish({ won: false, text: 'Every unit is out.' });
    };
    const lostText = (lost) => `Lost: ${lost}.`;

    // ---- kit verbs, effects and events ----
    registerKitEffects(effects);
    registerKitVerbs(engine.interactionSystem, kit, { score: () => state.score, runtime });
    for (const verb of kit.verbs) {
        const def = engine.interactionSystem.getDefinition(`${KIT_PREFIX}${verb.id}`);
        const made = def.getEffects;
        def.getEffects = (ctx) => creditTo(made(ctx), ctx.actor?.id);
    }
    // Damage a seat's verb deals (after clamping) is credited to that seat; decisions made later carry the credit on.
    const health = effects.handlers.get(KIT_HEALTH);
    effects.register(KIT_HEALTH, (effect) => {
        const target = world.getEntity(effect.targetId);
        const before = target?.components.health?.current;
        // Recorded before the change is made, so a hit comes before the destroyed it causes; amount is filled in after.
        const note = before !== undefined && effect.delta !== 0
            ? happened.push({ what: effect.delta < 0 ? 'hit' : 'healed', id: effect.targetId, amount: 0, ...(effect.by ? { by: effect.by } : {}), ...(effect.from ? { from: effect.from } : {}) })
            : null;
        health(effect);
        if (note) note.amount = Math.abs(target.components.health.current - before);
        const seat = effect.by ? seatOfUnit.get(effect.by) : null;
        if (seat && before !== undefined && effect.delta < 0) seat.damageDealt += before - target.components.health.current;
    });
    effects.register(KIT_DECIDE, (effect) => {
        const made = effect.decide();
        effects.apply(effect.by ? creditTo(made, effect.by) : made);
    });

    const bus = engine.eventBus;
    bus.on(KIT_EVENTS.score, ({ points }) => { if (!state.ended) state.score += points; });
    bus.on(KIT_EVENTS.say, ({ text: said }) => { state.said.push({ t: Math.round(now() * 10) / 10, text: said }); if (state.said.length > MAX_SAID) state.said.shift(); });
    bus.on(KIT_EVENTS.stock, ({ name, delta }) => happened.push({ what: 'stock', name: kit.stock?.[name]?.label ?? name, amount: delta }));
    bus.on('entity:spawned', ({ entityId }) => {
        if (String(world.getEntity(entityId)?.type ?? '').startsWith(KIT_PREFIX)) happened.push({ what: 'spawned', id: entityId });
    });
    bus.on(KIT_EVENTS.end, ({ won, text: why }) => {
        const lost = progress()?.lost;
        finish(lost ? { won: false, text: lostText(lost) } : { won: Boolean(won), text: why });
    });
    if (kit.when.length) {
        bus.on('entity:stateChanged', ({ entityId, next }) => {
            const out = runtime.react(world.getEntity(entityId), next);
            if (out.length) effects.apply(out);
        });
    }
    bus.on(KIT_EVENTS.destroyed, ({ id }) => {
        happened.push({ what: 'destroyed', id });
        const seat = seatOfUnit.get(id);
        if (!seat || seat.left || seat.unit !== id) return;
        seat.unitsLost++;
        happened.push({ what: 'down', seat });
        // A downed unit stops where it fell: its walk and any verb under way end now.
        const fallen = world.getEntity(id);
        if (fallen) { engine.actionSystem._cancelCurrentAction(fallen, 'unit destroyed'); engine.movementSystem.stop(fallen); }
        const respawn = kit.roster.find((r) => r.kind === seat.kind)?.respawn;
        // Ruling T5d: state.step is the step being run (inside engine.update) or the last one run (between steps).
        if (respawn) pending.push({ seat, due: state.step + Math.round(respawn.after * STEPS_PER_S) });
        else { seat.out = true; allOut(); }
    });
    // A seat's lastClick follows what the World did with its clicked verb.
    bus.on('action:failed', ({ actorId, reason }) => {
        const seat = seatOfUnit.get(actorId);
        if (!seat || seat.left || seat.unit !== actorId || seat.view.lastClick !== 'acted') return;
        if (reason === 'could not reach target') seat.view.outOfReach();
        else seat.view.refusedByWorld();
    });
    bus.on('action:cancelled', ({ actorId, reason }) => {
        const seat = seatOfUnit.get(actorId);
        if (seat && !seat.left && seat.unit === actorId && seat.view.lastClick === 'acted' && reason === 'target vanished while approaching') seat.view.outOfReach();
    });

    // ---- game systems, then the kit's start ----
    const streams = new Map();
    const rng = (stream = '') => {
        const key = String(stream);
        if (!streams.has(key)) streams.set(key, makeRng(seed, `system:${key}`));
        return streams.get(key);
    };
    engine.setGameContext({ rng });
    // Built-in guards (addendum C): a kit whose kinds guard gets the kit-guards system, before the team's own.
    if (Object.values(kit.kinds).some((k) => k.guards)) engine.addSystem(makeKitGuardSystem(kit, { runtime }));
    for (const system of systems) engine.addSystem(system);
    if (kit.start.length) effects.apply(runtime.start());

    // ---- seats and units ----
    const makeThing = (kind, position, id) => {
        const def = getEntityDefinition(`${KIT_PREFIX}${kind}`);
        if (!def || !kit.kinds[kind]) throw new Error(`no kit kind "${kind}"`);
        return def.create({ x: position.x, y: position.y }, id);
    };
    // A unit id is never reused, even after its seat left (a departed unit's credit stays its own).
    const freeId = (base) => { let id = base, k = 1; while (world.getEntity(id) || seatOfUnit.has(id)) id = `${base}-${++k}`; return id; };
    const seatStart = (n) => {
        const marker = world.getEntity(`seat-${n}`);
        if (marker) return { x: marker.position.x, y: marker.position.y };
        const angle = ((n - 1) * Math.PI) / 3;
        return { x: centre.x + mToPx(SEAT_RING_M) * Math.cos(angle), y: centre.y + mToPx(SEAT_RING_M) * Math.sin(angle) };
    };
    const spawnUnit = (seat) => {
        const id = freeId(seat.life === 1 ? `unit-${seat.seat}` : `unit-${seat.seat}-${seat.life}`);
        const entity = makeThing(seat.kind, seat.start, id);
        entity.components.movement = { speed: kit.kinds[seat.kind].speed, target: null, arrivalRadius: 2 };
        entity.components.inventory = new Inventory();
        // An actor, so the ActionSystem carries out the seat's intents (move, interact) for it.
        entity.components.actor = {};
        effects.apply([{ type: 'spawnEntity', factory: () => entity }]);
        seat.unit = id;
        seatOfUnit.set(id, seat);
        return id;
    };
    const live = (token) => (typeof token === 'string' ? seats.find((s) => s.token === token && !s.left) ?? null : null);
    const view = (s) => ({ seat: s.seat, name: s.name, kind: s.kind, unit: s.unit, out: s.out, actions: s.actions, damageDealt: s.damageDealt, unitsLost: s.unitsLost, busyUntil: s.busyUntil ?? null });

    // ---- one seat action: check it, then apply it ----
    const ACTIONS = 'an action is { do: click | orbit | zoom | press | wait, ... }';
    const OUT = 'your unit is out; you may still look, orbit, zoom and wait';
    /** Why a seat whose unit is down (destroyed, waiting for its respawn) cannot click or press, or null. */
    const down = (seat) => {
        if (seat.out) return OUT;
        if (world.getEntity(seat.unit)?.state !== DESTROYED) return null;
        const back = pending.find((p) => p.seat === seat);
        return back ? `your unit is down; it is back in ${Number(Math.max(0, (back.due - state.step) / STEPS_PER_S).toFixed(1))} s` : 'your unit is down';
    };
    const finite = (...v) => v.every(Number.isFinite);
    const inView = (x, y) => x >= 0 && y >= 0 && x < SEAT_RECT.width && y < SEAT_RECT.height;
    /** Why this seat cannot take this action now, or null. Changes nothing. */
    const check = (seat, action) => {
        if (state.ended) return 'the match has ended';
        if (!action || typeof action !== 'object') return ACTIONS;
        switch (action.do) {
            case 'click':
                if (!finite(action.x, action.y)) return 'click needs x and y, screen pixels';
                if (!inView(action.x, action.y)) return 'outside the view';
                return down(seat);
            case 'orbit': {
                const dx = action.dx ?? 0, dy = action.dy ?? 0;
                if (!finite(dx, dy)) return 'orbit needs dx and dy, screen pixels';
                return inView(SEAT_RECT.width / 2 + dx, SEAT_RECT.height / 2 + dy) ? null : 'outside the view';
            }
            case 'zoom': return Number.isFinite(action.steps) ? null : 'zoom needs steps (wheel notches; positive zooms out)';
            case 'press':
                if (!SEAT_KEYS.includes(action.code)) return `only ${SEAT_KEYS.join(' and ')} (stop) are keys here`;
                return down(seat);
            case 'wait': return Number.isFinite(action.ms) && action.ms >= 0 ? null : `wait needs ms, 0 to ${SEAT_WAIT_MAX_MS}`;
            default: return ACTIONS;
        }
    };
    /** Apply a checked action now: it counts for the seat and is logged at the current step. */
    const apply = (seat, action, duration) => {
        let out = { ok: true, duration };
        switch (action.do) {
            case 'click': {
                const r = seat.view.click(action.x, action.y);
                out = { ok: true, ...(r.reason ? { reason: r.reason } : {}), lastClick: r.lastClick, duration };
                break;
            }
            case 'orbit': seat.view.orbit(action.dx ?? 0, action.dy ?? 0); break;
            case 'zoom': seat.view.zoom(Math.sign(action.steps) * Math.min(SEAT_ZOOM_MAX_STEPS, Math.abs(Math.round(action.steps)))); break;
            case 'press': seat.view.stop(); break;
            default: break; // a wait changes nothing
        }
        seat.actions++;
        record.add(seat.seat, now(), action);
        return out;
    };
    // Real clock: queued acts apply just before the next step, in seat-number order (call order within a seat).
    const flush = () => {
        if (!queue.length) return;
        const due = queue.splice(0).map((q, i) => [q, i]).sort((p, q) => p[0].seat.seat - q[0].seat.seat || p[1] - q[1]).map(([q]) => q);
        for (const { seat, action } of due) if (!seat.left && !check(seat, action)) apply(seat, action, seatDuration(action));
    };
    const pace = clock === 'stepped'
        ? steppedClock({ now, blocking: () => seats.filter((s) => !s.left && !s.out), step: () => match.stepOnce() })
        : realClock({ step: () => match.stepOnce(), flush });

    const joinSeat = ({ name, unit } = {}) => {
        if (state.ended) return { refused: 'the match has ended' };
        // Ruling T5b: at most maxSeats live seats; a seat that left frees its number for a later join.
        const here = seats.filter((s) => !s.left);
        if (here.length >= maxSeats) return { refused: `the match is full (${maxSeats} seats)` };
        const entry = unit === undefined ? kit.roster[0] : kit.roster.find((r) => r.kind === unit);
        if (!entry) return { refused: `"${text(unit, 32)}" is not a unit here; the roster is ${kit.roster.map((r) => r.kind).join(', ')}` };
        const token = makeToken();
        if (typeof token !== 'string' || !TOKEN.test(token)) throw new Error('makeToken must give 16 hex characters');
        if (seats.some((s) => s.token === token)) throw new Error('makeToken gave a token already in use');
        let n = 1;
        while (here.some((s) => s.seat === n)) n++;
        const seat = { seat: n, token, name: text(name, 40) || `seat ${n}`, kind: entry.kind, unit: null, start: seatStart(n), life: 1, out: false, left: false, actions: 0, damageDealt: 0, unitsLost: 0, busyUntil: null, lastWall: null };
        seat.events = createSeatEvents(happened);
        seat.view = createSeatView({ world, engine, kit, unit: () => seat.unit, seatOf: (id) => { const s = seatOfUnit.get(id); return s && !s.left ? s : null; } });
        seats.push(seat);
        pace.joined(seat); // stepped: it owes its first action at once
        record.add(n, now(), { do: 'join', name: seat.name, unit: seat.kind });
        spawnUnit(seat);
        return { seat: n, token, unit: { id: seat.unit, kind: seat.kind } };
    };
    const leaveSeat = (seat) => {
        seat.left = true;
        record.add(seat.seat, now(), { do: 'leave' });
        for (let i = pending.length - 1; i >= 0; i--) if (pending[i].seat === seat) pending.splice(i, 1);
        for (let i = queue.length - 1; i >= 0; i--) if (queue[i].seat === seat) queue.splice(i, 1);
        if (world.getEntity(seat.unit)) effects.apply([{ type: 'removeEntity', targetId: seat.unit }]);
        if (seats.every((s) => s.left)) finish({ won: false, text: 'Everyone left.' });
        else allOut();
    };

    const match = {
        clock, seed, kit, world, engine, runtime,
        get ended() { return Boolean(state.ended); },
        /** Game time in seconds. */
        get time() { return engine.time; },
        get score() { return state.score; },
        /** The last few `say` lines, oldest first. */
        get said() { return state.said.map((s) => s.text); },
        get maxSeats() { return maxSeats; },
        /** Game time in seconds as the clocks count it: whole steps / 60. */
        get now() { return now(); },

        /** Take a seat: { seat, token, unit: { id, kind } }, or { refused: reason }. A stepped seat owes its first action at once. */
        join(options) { return joinSeat(options); },
        /** Leave: the seat's unit leaves the World with it. When every seat has left, the match ends. */
        leave(token) {
            const seat = live(token);
            if (!seat) return false;
            leaveSeat(seat);
            pace.advance();
            return true;
        },
        /** A live seat's record (a copy, with busyUntil: game seconds, null on the real clock), or null for an unknown or departed token. */
        seat(token) {
            const seat = live(token);
            return seat ? view(seat) : null;
        },
        /** Every seat that has joined, in seat order, departed ones included (copies). */
        seats() { return seats.map((s) => ({ ...view(s), left: s.left })); },
        /**
         * What a seat sees (G4, ruling 8): describeView for its own camera, each visible thing with
         * { label, health, verb, available, reason }, plus { you, hud, lastClick, out, ended, result,
         * news, events }. news: the last 6 kit say lines [{ t, text }]; events: the last 8 happenings
         * this seat may know [{ t, what, who?, whom?, amount?, by? }], newest last (events.js).
         * Screen pixels, names and numbers only. null for an unknown or departed token.
         */
        look(token) {
            const seat = live(token);
            if (!seat) return null;
            const view = seat.view.look();
            const inView = new Set([...view.units, ...view.scenery].map((t) => t.name));
            const events = seatEvents({ shared: happened, mine: seat.events, seat, seatOf: (id) => seatOfUnit.get(id), inView });
            return {
                ...view, you: seat.unit, hud: match.hudValues(), lastClick: seat.view.lastClick, out: seat.out, ended: Boolean(state.ended), result: match.result(),
                news: state.said.map((s) => ({ ...s })), events,
            };
        },
        /**
         * One seat action: { do: 'click', x, y } | { do: 'orbit', dx, dy } | { do: 'zoom', steps } |
         * { do: 'press', code } (Escape or KeyH: stop) | { do: 'wait', ms }.
         * → { ok, reason?, lastClick? (clicks), duration (ms) }. Accepted actions count for the seat.
         * Stepped: refused while the seat is busy; applies now, then the sim advances.
         * Real: refused inside 150 ms of wall time since the seat's last act; queued ({ ok, queued: true,
         * duration }) and applied at the next step (its lastClick shows in look()).
         */
        act(token, action) {
            const duration = seatDuration(action);
            const no = (reason) => ({ ok: false, reason, duration });
            const seat = live(token);
            if (!seat) return no('not a seat in this match (unknown or departed token)');
            const wrong = check(seat, action);
            if (wrong) return no(wrong);
            const busy = pace.refuse(seat);
            if (busy) return no(busy);
            pace.begin(seat, duration);
            if (clock === 'real') {
                queue.push({ seat, action: { ...action } });
                return { ok: true, queued: true, duration };
            }
            const out = apply(seat, action, duration);
            pace.advance();
            return out;
        },
        /**
         * Stepped: step while every live, not-out seat is busy (to the earliest busyUntil); the number
         * of steps run. act and leave call it; call it after anything else that frees a seat. Real: 0.
         */
        advance() { return pace.advance(); },
        /**
         * Real clock only: step at 60 Hz from wall time. now() is wall ms (injectable); every(fn, ms)
         * schedules the ticks and returns a cancel function (default setInterval; null: call tick()).
         * → { tick() (steps run), stop(), running }. The clock stops when the match ends.
         */
        run(options) {
            if (clock !== 'real') throw new Error('match.run is for the real clock; a stepped match advances as seats act');
            return pace.run(options);
        },
        /** The match log so far (log.js): seed, clock, hashes, seats, actions with their game time, result. */
        log() { return record.toJSON(match.result()); },
        /** Count one action for a seat (act counts its own; for other hosts' actions). */
        noteAction(token) {
            const seat = live(token);
            if (seat) seat.actions++;
            return Boolean(seat);
        },
        /** A thing of a kit kind, not yet in the World (spawn it through a spawnEntity effect). */
        makeThing,

        /** HUD items, then each team stock, then each kit counter (runs), then score unless the goal is a score goal. */
        hudValues() {
            const counters = Object.fromEntries(kit.counters.map((n) => [n, runtime.runs[n] ?? 0]));
            const ctx = { world, time: engine.time, score: state.score, counters };
            return [
                ...hudList.values(ctx),
                ...Object.entries(kit.stock ?? {}).map(([name, d]) => ({ label: d.label ?? name, value: runtime.stock[name], ...(d.max !== undefined ? { max: d.max } : {}) })),
                ...kit.counters.map((n) => ({ label: n, value: counters[n] })),
                ...(kit.goal?.score === undefined ? [{ label: 'score', value: state.score }] : []),
            ];
        },
        /** null while the match runs; then { won, text, score, counters, seats }. */
        result() {
            if (!state.ended) return null;
            return {
                won: state.ended.won, text: state.ended.text, score: state.score,
                counters: Object.fromEntries(kit.counters.map((n) => [n, runtime.runs[n] ?? 0])),
                seats: seats.map((s) => ({ seat: s.seat, name: s.name, unit: s.kind, actions: s.actions, damageDealt: s.damageDealt, unitsLost: s.unitsLost })),
            };
        },
        /** One fixed 1/60 s step; false (and nothing moves) once the match has ended. */
        stepOnce() {
            if (state.ended) return false;
            // Ruling T5d: the step counter names the step being run, so a unit destroyed inside
            // engine.update respawns exactly `after` seconds of steps later.
            state.step++;
            engine.update(MATCH_STEP_S);
            for (let i = 0; i < pending.length;) {
                const p = pending[i];
                if (state.step < p.due) { i++; continue; }
                pending.splice(i, 1);
                const fallen = p.seat.unit;
                if (world.getEntity(fallen)) effects.apply([{ type: 'removeEntity', targetId: fallen }]);
                p.seat.life++;
                spawnUnit(p.seat);
                happened.push({ what: 'back', seat: p.seat });
            }
            const goal = progress();
            if (goal?.lost) finish({ won: false, text: lostText(goal.lost) });
            else if (goal?.met) finish({ won: true, text: kit.goal.text || 'Goal reached.' });
            if (state.step >= MATCH_TIME_LIMIT_S * STEPS_PER_S) finish({ won: false, text: `Time is up (${MATCH_TIME_LIMIT_S} s of game time).` });
            return true;
        },
    };
    // replayMatch only: apply one logged entry at the current step, with no pacing and no advance.
    Object.defineProperty(match, REPLAY, {
        value: {
            get step() { return state.step; },
            apply(entry, tokens) {
                const { seat: n, action } = entry;
                if (action.do === 'join') {
                    const joined = joinSeat({ name: action.name, unit: action.unit });
                    if (joined.refused) return `seat ${n}'s join was refused: ${joined.refused}`;
                    if (joined.seat !== n) return `a join took seat ${joined.seat}, not seat ${n}`;
                    tokens.set(n, joined.token);
                    return null;
                }
                const seat = live(tokens.get(n));
                if (!seat) return `seat ${n} is not in the match at ${entry.t} s`;
                if (action.do === 'leave') { leaveSeat(seat); tokens.delete(n); return null; }
                const wrong = check(seat, action);
                if (wrong) return `seat ${n}'s ${String(action.do).slice(0, 12)} at ${entry.t} s was refused: ${wrong}`;
                const duration = seatDuration(action);
                if (clock === 'stepped') pace.begin(seat, duration);
                apply(seat, action, duration);
                return null;
            },
        },
    });
    return match;
}

/**
 * Play a match log again (G7, ruling 6): a fresh match from the log's seed and clock on `map`,
 * with these team `systems` and `hud`, each logged entry applied at its step (t * 60). A stepped
 * match then advances as it did after its last action; a real one that had ended runs to its end.
 * → { result, same, why? }. A log whose result is null gives same: false, why 'match not finished'. `same` compares the results byte for byte (JSON). `why` is
 * 'team files changed' when filesHash differs from the log's, 'the kit changed' when the kit hash
 * does, or what went differently when the results differ.
 */
export function replayMatch(log, { map, systems = [], hud = [], filesHash = null } = {}) {
    checkLog(log);
    let n = 0;
    const match = createMatch({ map, seed: log.seed, clock: log.clock, systems, hud, filesHash, makeToken: () => (++n).toString(16).padStart(16, '0') });
    const hook = match[REPLAY];
    const tokens = new Map();
    let diverged = null;
    for (const entry of log.actions) {
        const target = Math.round(entry.t * STEPS_PER_S);
        while (hook.step < target && match.stepOnce());
        if (hook.step !== target) { diverged = `the match ended at ${match.now} s, before seat ${entry.seat}'s action at ${entry.t} s`; break; }
        diverged = hook.apply(entry, tokens);
        if (diverged) break;
    }
    if (!diverged) {
        if (log.clock === 'stepped') match.advance();
        else if (log.result !== null) while (match.stepOnce());
    }
    const result = match.result();
    // A log of a match that had not ended proves nothing (null against null).
    if (log.result === null) return { result, same: false, why: 'match not finished' };
    const same = JSON.stringify(result) === JSON.stringify(log.result);
    const why = (log.filesHash ?? null) !== filesHash ? 'team files changed'
        : rulesOf(match.kit) !== log.kitHash ? 'the kit changed'
        : !same ? `the result differs${diverged ? `: ${diverged}` : ''}` : null;
    return { result, same, ...(why ? { why } : {}) };
}
