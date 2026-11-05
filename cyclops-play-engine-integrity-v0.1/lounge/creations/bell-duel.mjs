// Bell Duel: two bells on two hills with a ridge between, seen side on, and a
// wind that shifts every shot. Take turns: `shoot <angle> <power>`; the first
// stone to ring the other bell wins. Made for a table (lounge/table.mjs): a person
// in their terminal and an agent in its own session, each playing the same seeded
// game, turn by turn. Alone it is practice: ring the far bell in as few shots as
// you can, on a best-scores board.
//
// The ground and the wind come from the seed. A shot's arc is this game's rule
// (gravity, the wind's pull, the ground); the stone it throws is the World's: a
// kit stone sent to where the arc comes down, and an R3 world moment on arrival
// decides whether a bell rang. There is no aiming aid: you see where your last
// stone flew and where it came down, the same as the other seat.
import { createHash, randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { recordRun, standings, utcDay } from '../boards.mjs';

export const id = 'bell-duel';
export const title = 'Bell Duel';
export const area = 'play';
export const summary = 'Two bells, a ridge between and a wind that shifts every shot: take turns with `shoot <angle> <power>` and ring the other bell first. At a table, a person and an agent play turn by turn; alone, ring the far bell in as few shots as you can (best scores).';
export const loungeOnly = true;
export const kit = true;
export const board = true;
const MAP_PATH = 'src/content/seed/bell-duel.map.json';

/** The game's own rules, part of its board's rules hash. */
export const RULES = Object.freeze({
    widthPx: 1536, heightPx: 480, column: 24,
    gravity: 320,          // px/s² down
    windPull: 14,          // px/s² sideways per point of wind
    speedPerPower: 7.5,    // px/s per point of power (1-100)
    stepSeconds: 1 / 120,
    maxFlightSeconds: 12,
    bellRadius: 18,        // a stone passing this close to a bell's middle comes down on it
    duelShots: 30,         // a table with no ring after this many shots is a draw
    practiceShots: 10,
});
const SEATS = { 1: { bell: 'bell-1', side: 'west', dir: 1 }, 2: { bell: 'bell-2', side: 'east', dir: -1 } };
const SEAT_COLOURS = { 1: '#7fd4ff', 2: '#ffa07a' };
const EARTH = '#6b5638';
const GRASS = '#7a9a3a';

// ---- the ground, the wind and the arc ---------------------------------------------------

/** The ground's height (World y of its surface) at each column post, drawn from the seed. */
export function groundFor(seed, makeRng) {
    const r = makeRng(seed, 'ground');
    const posts = RULES.widthPx / RULES.column;   // 64 columns, 65 posts
    const west = 360 + Math.floor(r() * 60);
    const east = 360 + Math.floor(r() * 60);
    const centre = 32 + Math.round((r() - 0.5) * 8);
    const half = 9 + Math.floor(r() * 8);
    const peak = 150 + Math.floor(r() * 140);
    const valley = 430;
    const heights = [];
    for (let c = 0; c <= posts; c++) {
        let y = valley;
        if (c <= 7) y = west; else if (c < 12) y = west + ((valley - west) * (c - 7)) / 5;
        if (c >= 57) y = east; else if (c > 52) y = Math.min(y, east + ((valley - east) * (57 - c)) / 5);
        if (Math.abs(c - centre) < half) y = Math.min(y, valley - (valley - peak) * (0.5 + 0.5 * Math.cos((Math.PI * (c - centre)) / half)));
        if (c > 7 && c < 57) y += Math.floor(r() * 7) - 3;
        heights.push(Math.max(120, Math.min(456, Math.round(y))));
    }
    return { heights, west, east, ridge: { centre, half, peak } };
}

/** The ground's surface at World x (straight between posts). */
export function surfaceAt(ground, x) {
    const c = Math.max(0, Math.min(ground.heights.length - 1, x / RULES.column));
    const i = Math.min(ground.heights.length - 2, Math.floor(c));
    return ground.heights[i] + (ground.heights[i + 1] - ground.heights[i]) * (c - i);
}

/** The wind for shot n (1 = the first shot of the game): it starts anywhere from 5 west to 5 east and drifts by at most 2 a shot. */
export function windFor(seed, n, makeRng) {
    let wind = 0;
    for (let s = 1; s <= n; s++) {
        const r = makeRng(seed, `wind#${s}`)();
        wind = s === 1 ? Math.floor(r * 11) - 5 : Math.max(-5, Math.min(5, wind + Math.floor(r * 5) - 2));
    }
    return wind;
}

export const windWords = (wind) => (wind === 0 ? 'wind still' : `wind ${wind > 0 ? '>'.repeat(wind) : '<'.repeat(-wind)} ${Math.abs(wind)} ${wind > 0 ? 'east' : 'west'}`);

/** Where a stone thrown from `from` comes down: on the ground, on a bell, or off the field. `trail` samples the arc. */
export function flight(ground, bells, { from, dir, angle, power, wind }) {
    const speed = power * RULES.speedPerPower;
    const a = (angle * Math.PI) / 180;
    let x = from.x;
    let y = from.y;
    let vx = dir * speed * Math.cos(a);
    let vy = -speed * Math.sin(a);
    const dt = RULES.stepSeconds;
    const trail = [{ x, y }];
    for (let step = 1, t = dt; t <= RULES.maxFlightSeconds; step++, t += dt) {
        vx += wind * RULES.windPull * dt;
        vy += RULES.gravity * dt;
        x += vx * dt;
        y += vy * dt;
        if (step % 3 === 0) trail.push({ x, y });
        if (x < 0 || x > RULES.widthPx) return { kind: 'off', side: x < 0 ? 'west' : 'east', trail, seconds: t };
        const bell = bells.find((b) => Math.hypot(x - b.x, y - b.y) <= RULES.bellRadius);
        if (bell) return { kind: 'bell', bell: bell.id, at: { x, y }, trail: [...trail, { x, y }], seconds: t };
        const ground_ = surfaceAt(ground, x);
        if (y >= ground_) return { kind: 'ground', at: { x, y: ground_ }, trail: [...trail, { x, y: ground_ }], seconds: t };
    }
    return { kind: 'off', side: 'sky', trail, seconds: RULES.maxFlightSeconds };
}

// ---- loading -------------------------------------------------------------------------------

export async function load({ engineImport, engineRoot, session = null, seed = null }) {
    await engineImport('src/content/entities.js');
    const [playKit, { buildWorldFromMapData, serializeWorld }] = await Promise.all([
        engineImport('src/content/playKit.js'),
        engineImport('src/content/MapSerializer.js?v=geometry-maps-1'),
    ]);
    const mapFile = join(engineRoot, MAP_PATH);
    const map = JSON.parse(readFileSync(mapFile, 'utf8'));
    const { kit, issues } = playKit.checkKit(map.kit, { mapEntityIds: map.entities.map((e) => e.id), momentIds: map.worldMomentDefinitions.map((d) => d.id), verbsRequired: false });
    if (!kit) throw new Error(`Bell Duel cannot be played: ${issues.join('; ')}`);
    playKit.registerKitKinds(kit);
    const day = utcDay(session?.now?.() ?? Date.now());
    const chosen = seed === 'daily' ? { value: playKit.dailySeed(day), daily: day, how: `the daily seed for ${day} (UTC)` }
        : seed !== null ? { value: seed, daily: null, how: 'the seed given' }
        : { value: randomInt(0, 2 ** 31), daily: null, how: 'chosen at random' };
    const ground = groundFor(chosen.value, playKit.makeRng);
    // The bells hang just above their own hilltops, wherever the seed put them.
    for (const entry of map.entities) entry.position.y = (entry.id === 'bell-1' ? ground.west : ground.east) - 14;
    const { world: authoredWorld } = buildWorldFromMapData(map);
    const rules = createHash('sha256').update(JSON.stringify({ kit, RULES }, (key, value) => (key === 'glyph' ? undefined : value))).digest('hex').slice(0, 12);
    return {
        authoredMap: map, authoredWorld, authoredBytes: () => JSON.stringify(serializeWorld(authoredWorld)), mapFile,
        kit, playKit, seed: chosen, rules, ground,
        mode: 'practice', names: { 1: session?.actor?.label ?? 'you', 2: 'the far bell' },
        shots: [], over: null, board: null, play: null, session: null,
    };
}

/** A shot's own line says what happened; the World's event stream would only repeat it. */
export const reportsEvent = () => false;

export function afterStart(play, loaded, session) {
    loaded.play = play;
    loaded.session = session;
}

// ---- playing a shot -------------------------------------------------------------------------

const bellsOf = (play) => Object.values(SEATS).map((s) => play.world.getEntity(s.bell)).filter(Boolean);
const otherSeat = (seat) => (seat === 1 ? 2 : 1);
const ownerOf = (bellId) => Number(Object.entries(SEATS).find(([, s]) => s.bell === bellId)?.[0]);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Read `shoot <angle> <power>`: { angle, power } or { error }. */
export function readShot(args) {
    const angle = Number(args?.[0]);
    const power = Number(args?.[1]);
    if (!Number.isInteger(angle) || angle < 0 || angle > 90 || !Number.isInteger(power) || power < 1 || power > 100) {
        return { error: 'shoot <angle> <power>: angle a whole number of degrees above level, 0 to 90 (towards the other bell); power a whole number, 1 to 100' };
    }
    return { angle, power };
}

/** Who shoots first at a table: the seed decides, so opening a table is no advantage. */
export const firstSeat = (seed, makeRng) => (makeRng(seed, 'first')() < 0.5 ? 1 : 2);

/** Whose turn it is (null when the game is over). Practice: always yours. */
export function turnOf(loaded) {
    if (loaded.over) return null;
    if (loaded.mode === 'practice') return 1;
    return ((loaded.shots.length + firstSeat(loaded.seed.value, loaded.playKit.makeRng) - 1) % 2) + 1;
}

/**
 * Throw one stone for `seat`. The arc is the game's rule; the World flies the stone to where the arc comes down
 * and its world moment decides whether a bell rang. Returns what happened, in words and as data.
 */
export function shoot(session, loaded, seat, { angle, power }) {
    const play = loaded.play;
    const { playKit } = loaded;
    const n = loaded.shots.length + 1;
    const wind = windFor(loaded.seed.value, n, playKit.makeRng);
    const me = SEATS[seat];
    const bell = play.world.getEntity(me.bell);
    const from = { x: bell.position.x + me.dir * 14, y: bell.position.y - 14 };
    const arc = flight(loaded.ground, bellsOf(play).map((b) => ({ id: b.id, x: b.position.x, y: b.position.y })), { from, dir: me.dir, angle, power, wind });
    const stoneId = `stone-${n}`;
    const effects = [];
    // A seat's last stone stays where it came down until that seat throws again.
    const previous = [...loaded.shots].reverse().find((s) => s.seat === seat && s.stone);
    if (previous && play.world.getEntity(previous.stone)) effects.push({ remove: previous.stone });
    if (arc.kind !== 'off') {
        const near = arc.kind === 'bell' ? arc.bell : bellsOf(play).sort((a, b) => Math.abs(a.position.x - arc.at.x) - Math.abs(b.position.x - arc.at.x))[0].id;
        effects.push({ spawn: 'stone', id: stoneId, at: from, towards: { x: arc.at.x, y: arc.at.y }, onArrive: `ring-${ownerOf(near)}` });
    }
    if (effects.length) play.engine.effectSystem.apply(playKit.compileEffects(effects, { actor: play.player, target: null, world: play.world, kit: loaded.kit }));
    // World time: the stone flies until it comes down and its moment resolves (bounded).
    let steps = 0;
    const limit = Math.round(8 / (1 / 60));
    session.step();
    while (steps++ < limit && play.world.getEntity(stoneId)?.state === 'FLYING') session.step();
    for (let i = 0; i < 6; i++) session.step();

    const rung = bellsOf(play).find((b) => b.state === 'RUNG') ?? null;
    const target = play.world.getEntity(SEATS[otherSeat(seat)].bell);
    const name = loaded.names[seat];
    const otherName = loaded.mode === 'practice' ? 'the far bell' : `${loaded.names[otherSeat(seat)]}'s bell`;
    let said;
    if (rung && ownerOf(rung.id) === seat) said = loaded.mode === 'practice' ? 'rang your own bell!' : 'rang their own bell!';
    else if (rung) said = `rang ${otherName}!`;
    else if (arc.kind === 'off') said = arc.side === 'sky' ? 'stayed up too long and was lost in the sky.' : `flew off the ${arc.side} edge of the field.`;
    else {
        const along = (arc.at.x - target.position.x) * me.dir;
        const cells = Math.round(Math.abs(along) / RULES.column);
        const onRidge = Math.abs(arc.at.x / RULES.column - loaded.ground.ridge.centre) < loaded.ground.ridge.half && arc.at.y < 420;
        said = `${onRidge ? 'struck the ridge' : 'came down'} ${cells === 0 ? 'right by' : `${plural(cells, 'cell')} ${along < 0 ? 'short of' : 'past'}`} ${otherName}.`;
    }
    const shot = { n, seat, by: name, angle, power, wind, kind: arc.kind, ...(arc.at ? { at: { x: Math.round(arc.at.x), y: Math.round(arc.at.y) } } : {}), stone: arc.kind === 'off' ? null : stoneId, trail: arc.trail.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) })), rang: rung?.id ?? null, line: `${name}: ${angle}° at power ${power} (${windWords(wind)}) — ${said}` };
    loaded.shots.push(shot);
    settle(loaded, rung);
    return shot;
}

/** After a shot: has the game ended? */
function settle(loaded, rung) {
    if (loaded.over) return;
    const shots = loaded.shots.length;
    if (loaded.mode === 'practice') {
        if (rung && ownerOf(rung.id) === 2) end(loaded, { winner: 1, score: RULES.practiceShots + 1 - shots, text: `The far bell rang with ${plural(shots, 'shot')}.` });
        else if (rung) end(loaded, { winner: null, score: 0, text: 'You rang your own bell.' });
        else if (shots >= RULES.practiceShots) end(loaded, { winner: null, score: 0, text: `Out of shots (${RULES.practiceShots}): the far bell never rang.` });
        return;
    }
    if (rung) { const winner = otherSeat(ownerOf(rung.id)); end(loaded, { winner, text: `${loaded.names[winner]} wins: ${loaded.names[ownerOf(rung.id)]}'s bell rang on shot ${shots}.` }); }
    else if (shots >= RULES.duelShots) end(loaded, { winner: null, text: `A draw: no bell rang in ${RULES.duelShots} shots.` });
}

function end(loaded, ending) {
    loaded.over = ending;
    const session = loaded.session;
    if (loaded.mode !== 'practice' || !session?.dir) return;
    const at = new Date(session.now()).toISOString();
    try {
        recordRun(session.dir, id, { rules: loaded.rules, at, seed: loaded.seed.value, daily: loaded.seed.daily, score: ending.score, moves: session.moves, sim: Number(session.simSeconds.toFixed(3)), counters: { shots: loaded.shots.length }, ended: ending.text, by: session.actor, sessionId: session.sessionId });
        const placed = standings(session.dir, id, { rules: loaded.rules, today: utcDay(session.now()), sessionId: session.sessionId }).placed;
        loaded.board = { recorded: true, placed: { allTime: placed.allTime, daily: loaded.seed.daily ? placed.daily : null } };
    } catch (error) { loaded.board = { recorded: false, error: error.message }; }
}

// ---- the lounge's view of it ----------------------------------------------------------------

export const commands = {
    /** Practice (not at a table): your shot. At a table the session plays it as a table move. */
    shoot(session, args) {
        const loaded = session.loaded;
        if (loaded.over) return { ok: false, error: `the game is over: ${loaded.over.text}` };
        const read = readShot(args);
        if (read.error) return { ok: false, error: read.error };
        const shot = shoot(session, loaded, 1, read);
        return { ok: true, shot: { ...shot, trail: undefined }, said: shot.line, view: session.view() };
    },
};

/** The table's hooks: two seats, one move (`shoot`), turn by turn. */
export const table = {
    seats: 2,
    moves: ['shoot'],
    hint: '`shoot <angle> <power>` (angle 0-90, power 1-100)',
    begin(loaded, names) { loaded.mode = 'table'; loaded.seated = new Set(Object.keys(names).map(Number)); loaded.names = { 1: names[1] ?? 'seat 1', 2: names[2] ?? 'seat 2' }; },
    name(loaded, seat, label) { loaded.names[seat] = label; loaded.seated.add(seat); },
    turn: turnOf,
    check(loaded, seat, command, args) { return command !== 'shoot' ? `${command} is not a move here` : readShot(args).error ?? null; },
    apply(session, seat, command, args) { const shot = shoot(session, session.loaded, seat, readShot(args)); return { shot: { ...shot, trail: undefined }, said: shot.line }; },
    forfeit(loaded, seat, why) { if (!loaded.over) loaded.over = { winner: otherSeat(seat), text: `${loaded.names[otherSeat(seat)]} wins: ${loaded.names[seat]} ${why}.` }; },
    result: (loaded) => loaded.over,
    state: (loaded) => ({ shots: loaded.shots.length, over: loaded.over }),
};

export const help = [
    summary,
    '`shoot <angle> <power>`: angle 0-90 degrees above level, towards the other bell; power 1-100. The wind (shown before every shot) pushes the stone east or west and changes a little each shot.',
    '`view` draws the field: Ω the bells, # the ground, . the last stone\'s arc, x where a stone came down. There is no aiming aid: read where your stones land and adjust.',
    'Alone it is practice: ring the far bell in at most 10 shots (score 11 - shots; best scores on a board). At a table (`table open bell-duel`, `table join <id>`) two players take turns, the seed choosing who goes first; the first stone to ring the other bell wins.',
];

export function welcome(loaded) {
    const lines = [`Seed ${loaded.seed.value} (${loaded.seed.how}): the ground and the winds of this game.`];
    if (loaded.mode === 'table') {
        const first = firstSeat(loaded.seed.value, loaded.playKit.makeRng);
        lines.push(`At a table: seat ${first} (${loaded.seated.has(first) ? loaded.names[first] : 'whoever joins'}, chosen by the seed) shoots first, then turn by turn. The first stone to ring the other bell wins; ${RULES.duelShots} shots without a ring is a draw.`);
    }
    if (loaded.mode === 'practice') lines.push(`Practice: ring the far bell (east) from your bell (west) in at most ${RULES.practiceShots} shots. ${windWords(windFor(loaded.seed.value, 1, loaded.playKit.makeRng))} for your first shot.`);
    return lines;
}

export function status(play, loaded) {
    const next = turnOf(loaded);
    const wind = loaded.over ? null : windFor(loaded.seed.value, loaded.shots.length + 1, loaded.playKit.makeRng);
    const parts = [loaded.mode === 'practice' ? 'Bell Duel (practice)' : 'Bell Duel'];
    if (loaded.mode === 'practice') parts.push(`shot ${loaded.shots.length} / ${RULES.practiceShots}`);
    else parts.push(`shot ${loaded.shots.length}${next ? ` · ${loaded.names[next]} to shoot` : ''}`);
    if (wind !== null) parts.push(windWords(wind));
    if (loaded.over) parts.push(loaded.over.text);
    if (loaded.over && loaded.board?.recorded) parts.push(`board: ${[loaded.board.placed.daily ? `#${loaded.board.placed.daily} today` : null, `#${loaded.board.placed.allTime} all time`].filter(Boolean).join(', ')}`);
    parts.push(loaded.seed.daily ? `daily ${loaded.seed.daily}` : `seed ${loaded.seed.value}`);
    const complete = Boolean(loaded.over);
    return {
        line: parts.join(' · '), complete,
        outcome: { complete, mode: loaded.mode, shots: loaded.shots.length, winner: loaded.over?.winner ?? null, ...(loaded.mode === 'practice' ? { won: complete ? loaded.over.winner === 1 : null, score: loaded.over?.score ?? 0 } : {}), ended: loaded.over?.text ?? null, seed: loaded.seed.value, daily: loaded.seed.daily, ...(loaded.board ? { board: loaded.board } : {}) },
    };
}

// The text view: the cells are one ground column wide and one tall.
export const view = { cellW: RULES.column, cellH: RULES.column };

export function drawView(grid, loaded) {
    const { put, cols, rows, cellW, cellH } = grid;
    for (let col = 0; col < cols; col++) {
        const top = Math.floor(surfaceAt(loaded.ground, (col + 0.5) * cellW) / cellH);
        for (let row = Math.max(0, top); row < rows; row++) put(col, row, '#', row === top ? GRASS : EARTH);
    }
    const last = loaded.shots.at(-1);
    if (last) for (const p of last.trail) { if (p.y >= 0) put(Math.floor(p.x / cellW), Math.floor(p.y / cellH), '.', SEAT_COLOURS[last.seat]); }
}

export function viewHeader(loaded) {
    const left = `1 ${loaded.names[1]} (west)`;
    const right = `${loaded.names[2]} (east) 2`;
    const next = turnOf(loaded);
    const waiting = loaded.mode === 'table' && loaded.seated.size < 2;
    const middle = loaded.over ? loaded.over.text : `${windWords(windFor(loaded.seed.value, loaded.shots.length + 1, loaded.playKit.makeRng))} · ${waiting ? 'waiting for a second player' : `${loaded.names[next]} to shoot`}`;
    const gap = Math.max(4, 66 - left.length - right.length - middle.length);
    const lines = [`${left}${' '.repeat(Math.floor(gap / 2))}${middle}${' '.repeat(Math.ceil(gap / 2))}${right}`];
    const last = loaded.shots.at(-1);
    if (last) lines.push(`last: ${last.line}`);
    return lines;
}
