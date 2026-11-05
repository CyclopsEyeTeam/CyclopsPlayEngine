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
// streams (ctx.time is the engine's own game time); the systems are added; the
// kit's start runs.
//
// Seats: join → { seat: 1..6, token, unit: { id, kind } }. Seat numbers are
// handed out in join order and never reused, so a log names each seat once. A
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
//
// The match ends when the kit's `end` event fires (a lose condition already
// reached stands over a later win), when its goal is met or lost, when every
// seat has left, or after MATCH_TIME_LIMIT_S of game time. `stepOnce()` is the
// one way time passes (one fixed 1/60 s step); Task 7's clocks build on it.
//
// No node: imports and no DOM: the same module runs in the match host and in
// the browser.
import { buildWorldFromMapData } from '../content/MapSerializer.js';
import { getEntityDefinition } from '../content/ContentRegistry.js';
import { Inventory } from '../inventory/Inventory.js';
import { Engine } from '../engine/Engine.js';
import {
    checkKit, registerKitKinds, registerKitEffects, registerKitVerbs, makeKitRuntime, goalProgress, makeRng,
    KIT_PREFIX, KIT_EVENTS, KIT_HEALTH, KIT_DECIDE,
} from '../content/playKit.js';
import { mToPx } from '../space/spaceScale.js';
import { createHud } from './hud.js';

export const MATCH_TIME_LIMIT_S = 1800;
export const MATCH_STEP_S = 1 / 60;
export const MAX_SEATS = 6;
export const CLOCKS = Object.freeze(['stepped', 'real']);
const STEPS_PER_S = 60;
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

export function createMatch({ map, seed = 0, clock = 'stepped', systems = [], hud = [], maxSeats = MAX_SEATS, makeToken = randomToken } = {}) {
    if (!map || typeof map !== 'object' || !Array.isArray(map.entities)) throw new Error('createMatch: map is parsed MapData with an "entities" list');
    if (map.space?.kind !== 'geometry') throw new Error('createMatch: a match plays on a geometry map (space.kind "geometry")');
    if (!Number.isInteger(seed)) throw new Error('createMatch: seed is a whole number');
    if (!CLOCKS.includes(clock)) throw new Error(`createMatch: clock is ${CLOCKS.join(' or ')}`);
    if (!Number.isInteger(maxSeats) || maxSeats < 1 || maxSeats > MAX_SEATS) throw new Error(`createMatch: maxSeats is 1 to ${MAX_SEATS}`);
    if (!Array.isArray(systems)) throw new Error('createMatch: systems is a list of { id, update(dt, ctx) }');
    if (typeof makeToken !== 'function') throw new Error('createMatch: makeToken is a function');

    // ---- the kit, the World, the Engine ----
    const { kit, issues } = checkKit(map.kit, {
        space: 'geometry',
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
    const { world } = buildWorldFromMapData(map);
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

    const progress = () => goalProgress(kit, { world, actor: nobody, score: state.score });
    const isOver = () => Boolean(state.ended) || Boolean(progress()?.lost);
    const runtime = makeKitRuntime(kit, { world, actor: nobody, seed, score: () => state.score, isOver, now: () => engine.time });

    const finish = (ended) => { if (!state.ended) state.ended = ended; };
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
        health(effect);
        const seat = effect.by ? seatOfUnit.get(effect.by) : null;
        if (seat && before !== undefined && effect.delta < 0) seat.damageDealt += before - target.components.health.current;
    });
    effects.register(KIT_DECIDE, (effect) => {
        const made = effect.decide();
        effects.apply(effect.by ? creditTo(made, effect.by) : made);
    });

    const bus = engine.eventBus;
    bus.on(KIT_EVENTS.score, ({ points }) => { if (!state.ended) state.score += points; });
    bus.on(KIT_EVENTS.say, ({ text: said }) => { state.said.push(said); if (state.said.length > MAX_SAID) state.said.shift(); });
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
        const seat = seatOfUnit.get(id);
        if (!seat || seat.left || seat.unit !== id) return;
        seat.unitsLost++;
        const respawn = kit.roster.find((r) => r.kind === seat.kind)?.respawn;
        if (respawn) pending.push({ seat, due: state.step + Math.round(respawn.after * STEPS_PER_S) });
        else seat.out = true;
    });

    // ---- game systems, then the kit's start ----
    const streams = new Map();
    const rng = (stream = '') => {
        const key = String(stream);
        if (!streams.has(key)) streams.set(key, makeRng(seed, `system:${key}`));
        return streams.get(key);
    };
    engine.setGameContext({ rng });
    for (const system of systems) engine.addSystem(system);
    if (kit.start.length) effects.apply(runtime.start());

    // ---- seats and units ----
    const makeThing = (kind, position, id) => {
        const def = getEntityDefinition(`${KIT_PREFIX}${kind}`);
        if (!def || !kit.kinds[kind]) throw new Error(`no kit kind "${kind}"`);
        return def.create({ x: position.x, y: position.y }, id);
    };
    const freeId = (base) => { let id = base, k = 1; while (world.getEntity(id)) id = `${base}-${++k}`; return id; };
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
        effects.apply([{ type: 'spawnEntity', factory: () => entity }]);
        seat.unit = id;
        seatOfUnit.set(id, seat);
        return id;
    };
    const live = (token) => (typeof token === 'string' ? seats.find((s) => s.token === token && !s.left) ?? null : null);
    const view = (s) => ({ seat: s.seat, name: s.name, kind: s.kind, unit: s.unit, out: s.out, actions: s.actions, damageDealt: s.damageDealt, unitsLost: s.unitsLost });

    const match = {
        clock, seed, kit, world, engine, runtime,
        get ended() { return Boolean(state.ended); },
        /** Game time in seconds. */
        get time() { return engine.time; },
        get score() { return state.score; },
        /** The last few `say` lines, oldest first. */
        get said() { return [...state.said]; },
        get maxSeats() { return maxSeats; },

        /** Take a seat: { seat, token, unit: { id, kind } }, or { refused: reason }. */
        join({ name, unit } = {}) {
            if (state.ended) return { refused: 'the match has ended' };
            if (seats.length >= maxSeats) return { refused: `the match is full (${maxSeats} seats)` };
            const entry = unit === undefined ? kit.roster[0] : kit.roster.find((r) => r.kind === unit);
            if (!entry) return { refused: `"${text(unit, 32)}" is not a unit here; the roster is ${kit.roster.map((r) => r.kind).join(', ')}` };
            const token = makeToken();
            if (typeof token !== 'string' || !TOKEN.test(token)) throw new Error('makeToken must give 16 hex characters');
            if (seats.some((s) => s.token === token)) throw new Error('makeToken gave a token already in use');
            const n = seats.length + 1;
            const seat = { seat: n, token, name: text(name, 40) || `seat ${n}`, kind: entry.kind, unit: null, start: seatStart(n), life: 1, out: false, left: false, actions: 0, damageDealt: 0, unitsLost: 0 };
            seats.push(seat);
            spawnUnit(seat);
            return { seat: n, token, unit: { id: seat.unit, kind: seat.kind } };
        },
        /** Leave: the seat's unit leaves the World with it. When every seat has left, the match ends. */
        leave(token) {
            const seat = live(token);
            if (!seat) return false;
            seat.left = true;
            for (let i = pending.length - 1; i >= 0; i--) if (pending[i].seat === seat) pending.splice(i, 1);
            if (world.getEntity(seat.unit)) effects.apply([{ type: 'removeEntity', targetId: seat.unit }]);
            if (seats.every((s) => s.left)) finish({ won: false, text: 'Everyone left.' });
            return true;
        },
        /** A live seat's record (a copy), or null for an unknown or departed token. */
        seat(token) {
            const seat = live(token);
            return seat ? view(seat) : null;
        },
        /** Every seat that has joined, in seat order, departed ones included (copies). */
        seats() { return seats.map((s) => ({ ...view(s), left: s.left })); },
        /** Count one action for a seat (Task 6's act calls this). */
        noteAction(token) {
            const seat = live(token);
            if (seat) seat.actions++;
            return Boolean(seat);
        },
        /** A thing of a kit kind, not yet in the World (spawn it through a spawnEntity effect). */
        makeThing,

        /** HUD items, then each kit counter (runs), then score unless the goal is a score goal. */
        hudValues() {
            const counters = Object.fromEntries(kit.counters.map((n) => [n, runtime.runs[n] ?? 0]));
            const ctx = { world, time: engine.time, score: state.score, counters };
            return [
                ...hudList.values(ctx),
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
            engine.update(MATCH_STEP_S);
            state.step++;
            for (let i = 0; i < pending.length;) {
                const p = pending[i];
                if (state.step < p.due) { i++; continue; }
                pending.splice(i, 1);
                const fallen = p.seat.unit;
                if (world.getEntity(fallen)) effects.apply([{ type: 'removeEntity', targetId: fallen }]);
                p.seat.life++;
                spawnUnit(p.seat);
            }
            const now = progress();
            if (now?.lost) finish({ won: false, text: lostText(now.lost) });
            else if (now?.met) finish({ won: true, text: kit.goal.text || 'Goal reached.' });
            if (state.step >= MATCH_TIME_LIMIT_S * STEPS_PER_S) finish({ won: false, text: `Time is up (${MATCH_TIME_LIMIT_S} s of game time).` });
            return true;
        },
    };
    return match;
}
