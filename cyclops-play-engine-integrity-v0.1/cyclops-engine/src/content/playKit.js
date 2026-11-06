// Play Kit — games made of data.
//
// A Play Kit game is an ordinary authored map plus a `kit` section: the KINDS of
// thing in it (shape, size, colour by state, tags, solid or not, how fast it
// travels when sent somewhere), the ITEMS a player can carry, the VERBS the
// player can use on things (each with plain conditions and plain effects), a
// START (effects applied when play begins) and an optional GOAL. Nothing in a
// kit is code: every field is checked here, and anything unknown is refused
// with a reason before a game is saved or played.
//
// This module only translates that data onto the engine's existing seams:
//   kinds  → entity definitions in the ContentRegistry (`kit:<kind>`), so a map
//            places them like any content and the renderer draws them by state;
//   verbs  → InteractionDefinitions (`kit:<verb>`), so a player reaches them by
//            the same Input → Intent → Interaction → Action path as every verb,
//            and `discover` lists them with their reasons. A verb may carry
//            `by: [kind…]` (1 to LIMITS.roster kit kinds): only those units may use
//            it; for any other unit it is listed unavailable ("only X can");
//   effects→ the EffectSystem's own effects (changeEntityState, giveItem,
//            removeItem, spawnEntity, removeEntity, changeCollision,
//            scheduleAfter, armWorldMoment, emitEvent), plus one session-level
//            effect, `kitDecide`, that makes its effects when it is applied (a
//            routine's run, an `if` judged in order);
//   routines, reactions (`when`), `repeat` and seeded `pick` → games that go on
//            and differ run to run: a run's chance comes only from its seed, so
//            the same seed and the same moves always play the same.
// Travel is the MovementSystem's own (a body sent to a point, ARRIVED/BLOCKED
// announced to R3 world moments). No physics, no pathfinding, no new engine
// state: a kit game can be anything those seams can express, and says so when
// it asks for more.
//
// A kind may also carry a `glyph`: the character a text view draws it with (one
// character, or one per state). It is how the thing looks in a terminal, never a
// rule of the game.
//
// Metres (G5): on a geometry map (`checkKit(raw, { space: 'geometry' })`) a kind's
// `size` is { w, d, h } in metres (each 0.2 to 20), and every point, verb `range`,
// `near.within` and edge `inset` is in metres; the normalized kit holds px (through
// spaceScale) and the kind's `size3d` in metres; a kind's `speed` is m/s, stored as px/s
// (Ruling T3a). Tile kits stay in px. A spawn may
// say `at: { edge: 'any'|'north'|'south'|'east'|'west', inset? }` (inset defaults to
// 1 m on geometry, 1 tile on tiles): a seeded walkable point on that rim, or, when
// the rim has no room, a kit:say and the routine goes on.
//
// Roster (G6, ruling 3): `roster: [{ kind, label, benefit, respawn?: { after } }]`, at
// most 6, lists the unit kinds a match seat may pick (each a kind with speed > 0;
// `after` 1 to 120 s). Ruling 7: `@actor` is the acting unit, so it is refused in
// `start` and routines (what `when` runs); the runtime's actor is set while a verb's
// effects compile and reset afterwards (ruling T5a). A kit with a roster (or checked
// with `match: true`) is a match kit: it refuses `goal.items`, and `give`/`take`
// outside verbs, since a match has no single player to carry things.
//
// Nearest (fix round T10): `{ nearest: tag, within? }` (metres on geometry, px on tiles) is a `towards`
// target and a damage/heal target: the nearest thing with that tag that is not DESTROYED, chosen when the
// effect compiles (ties by id). A spawn measures from its spawn point (none found: a kit:say, no spawn);
// damage/heal from the routine's @target when it has one, else the acting unit, never that subject itself.
// Team stock (addendum B): `stock: { <name>: { start?, max?, label? } }` (at most LIMITS.stock names) are shared
// counters the whole team draws on. Effects `{ gain: name, amount }` and `{ spend: name, amount }` change one,
// clamped to 0..max, and announce `kit:stock` { name, value, delta } (delta is the change actually made; no
// change, no event). Conditions `{ stock: name, atLeast: n }` / `{ stock: name, below: n }`, and `goal.stock`
// ({ name: n }, met at value >= n; allowed in a match), read them. Values live in the kit runtime
// (`runtime.stock`), start from `start`, and so are per match or per lounge session.
// Ruling T10b: geometry kits refuse unknown fields on kinds, verbs and roster entries; tile kits do not.
// Guards (addendum C): a kind may carry `guards: { at: tag, range, every, damage }` (range in metres 0.5 to 30 on
// geometry kits, px 16 to 960 on tiles; every 0.2 to 60 game seconds; damage 1 to LIMITS.health; `at` a tag some
// kind carries; unknown fields refused on every kit). makeKitGuardSystem(kit, { runtime }) is the G1 system that
// makes every living guard damage the nearest living thing with that tag in range, every `every` seconds (ties by
// id). Matches add it by themselves; the lounge's 2D play does not run game systems, so there guards stand idle.
import { createEntity } from '../world/Entity.js';
import { registerEntityDefinition } from './ContentRegistry.js';
import { mToPx } from '../space/spaceScale.js';

export const KIT_PREFIX = 'kit:';
export const KIT_EVENTS = Object.freeze({ say: 'kit:say', score: 'kit:score', end: 'kit:end', destroyed: 'kit:destroyed', stock: 'kit:stock' });
export const KIT_HEALTH = 'kitHealth';
/** The state a thing comes to when its health reaches 0. */
export const DESTROYED = 'DESTROYED';
export const KIT_DECIDE = 'kitDecide';
export const KIT_STOCK = 'kitStock';
export const LIMITS = Object.freeze({ kinds: 40, items: 40, verbs: 60, effects: 16, depth: 4, text: 120, conditions: 8, routines: 16, when: 16, repeat: 50, pick: 8, runs: 5000, roster: 6, health: 10000, stock: 8, stockMax: 100000, stockLabel: 24 });
const ID = /^[a-z][a-z0-9-]{0,31}$/;
const HEX = /^#[0-9a-fA-F]{6}$/;
const STATE = /^[A-Z][A-Z0-9_-]{0,23}$/;
const SHAPES = ['circle', 'rect'];
const EDGES = ['any', 'north', 'south', 'east', 'west'];
const EDGE_TRIES = 16;
const TILE_PX = 32;   // = World's TILE_SIZE (a test pins it)
const TOKENS = ['@target', '@actor'];
// Ruling T10b: on geometry kits these are the only fields a kind, verb or roster entry may carry.
const KIND_FIELDS = new Set(['label', 'shape', 'size', 'color', 'states', 'initial', 'tags', 'solid', 'speed', 'health', 'glyph', 'guards']);
const VERB_FIELDS = new Set(['id', 'label', 'on', 'range', 'seconds', 'cooldown', 'if', 'do', 'by']);
const ROSTER_FIELDS = new Set(['kind', 'label', 'benefit', 'respawn']);
const STOCK_FIELDS = new Set(['start', 'max', 'label']);
const NEAREST_FIELDS = new Set(['nearest', 'within']);
const GUARD_FIELDS = new Set(['at', 'range', 'every', 'damage']);
const unknownFields = (obj, allowed, where, issues) => { for (const key of Object.keys(obj)) if (!allowed.has(key)) issues.push(`${where}: unknown field "${text(key, 32)}"`); };
// One printable character that a terminal draws one cell wide: no space, control or combining mark, nothing past U+2FFF.
const isGlyph = (g) => typeof g === 'string' && /^[^\s\p{C}\p{M}]$/u.test(g) && g.codePointAt(0) <= 0x2fff;

const text = (value, max = LIMITS.text) => String(value ?? '').replace(/[\x00-\x1f\x7f-\x9f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const num = (value, lo, hi) => (Number.isFinite(value) && value >= lo && value <= hi ? value : null);
const point = (value) => (value && Number.isFinite(value.x) && Number.isFinite(value.y) ? { x: value.x, y: value.y } : null);

// ---- checking a kit ----------------------------------------------------------------------

/**
 * Check a kit against the map it belongs to. Returns { kit, issues }: `kit` is the normalized, safe form;
 * `issues` names everything refused (a game with issues is not saved or played). `mapEntityIds` are the ids
 * the map places; `momentIds` the world-moment definitions it authors. `verbsRequired: false` is for a game whose
 * play comes from its own commands (a duel's shots), so a kit with no verbs is not refused for having none.
 */
export function checkKit(raw, { mapEntityIds = [], momentIds = [], verbsRequired = true, space = 'tile', match = false } = {}) {
    const issues = [];
    const geo = space === 'geometry';
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { kit: null, issues: ['the map has no "kit" section (an object)'] };
    const kit = { title: text(raw.title, 60), kinds: {}, items: {}, verbs: [], start: [], goal: null, routines: {}, when: [], counters: [], board: false, moves: null, random: false };

    // kinds
    const kinds = raw.kinds && typeof raw.kinds === 'object' ? Object.entries(raw.kinds) : [];
    if (!kinds.length) issues.push('kit.kinds: at least one kind of thing');
    if (kinds.length > LIMITS.kinds) issues.push(`kit.kinds: at most ${LIMITS.kinds}`);
    for (const [name, k] of kinds.slice(0, LIMITS.kinds)) {
        const where = `kit.kinds.${text(name, 32)}`;
        if (!ID.test(name)) { issues.push(`${where}: a kind's name is lower-case letters, digits and -`); continue; }
        if (!k || typeof k !== 'object') { issues.push(`${where}: an object`); continue; }
        if (geo) unknownFields(k, KIND_FIELDS, where, issues);
        const shape = k.shape ?? 'circle';
        if (!SHAPES.includes(shape)) issues.push(`${where}.shape: circle or rect`);
        // Tile kits: `size` is a number of px. Geometry kits: { w, d, h } in metres, stored as px plus size3d.
        let size, size3d;
        if (geo) {
            const s3 = k.size;
            const ok = s3 && typeof s3 === 'object' && !Array.isArray(s3) && ['w', 'd', 'h'].every((a) => num(s3[a], 0.2, 20) !== null);
            if (!ok) issues.push(`${where}.size: { w, d, h } in metres, each 0.2 to 20`);
            else { size3d = { w: s3.w, d: s3.d, h: s3.h }; size = mToPx(Math.max(s3.w, s3.d) / 2); }
        } else {
            size = num(k.size ?? 10, 2, 64);
            if (size === null) issues.push(`${where}.size: 2 to 64 px (a geometry map takes { w, d, h } in metres)`);
        }
        const colour = k.color ?? '#cccccc';
        if (!HEX.test(colour)) issues.push(`${where}.color: #rrggbb`);
        const states = {};
        for (const [state, c] of Object.entries(k.states ?? {})) {
            if (!STATE.test(state)) issues.push(`${where}.states.${text(state, 24)}: a state is UPPER_CASE`);
            else if (!HEX.test(c)) issues.push(`${where}.states.${state}: #rrggbb`);
            else states[state] = c;
        }
        const tags = (Array.isArray(k.tags) ? k.tags : []).filter((t) => typeof t === 'string');
        for (const t of tags) if (!ID.test(t)) issues.push(`${where}.tags: "${text(t, 32)}" is not a tag (lower-case, digits, -)`);
        // Ruling T3a: on geometry kits speed is metres/second (stored as px/s); tile kits keep px/s.
        const speedRaw = k.speed === undefined ? 0 : num(k.speed, 0, geo ? 400 / mToPx(1) : 400);
        const speed = speedRaw === null ? null : geo ? mToPx(speedRaw) : speedRaw;
        if (speed === null) issues.push(geo ? `${where}.speed: 0 to ${400 / mToPx(1)} m/s` : `${where}.speed: 0 to 400 px/s`);
        let health;
        if (k.health !== undefined) {
            const max = k.health && typeof k.health === 'object' ? k.health.max : undefined;
            if (!Number.isInteger(max) || max < 1 || max > LIMITS.health) issues.push(`${where}.health.max: a whole number, 1 to ${LIMITS.health}`);
            else health = { max };
        }
        const guards = k.guards === undefined ? undefined : checkGuards(k.guards, `${where}.guards`, geo, issues);
        let glyph;
        if (typeof k.glyph === 'string') { if (isGlyph(k.glyph)) glyph = k.glyph; else issues.push(`${where}.glyph: one printable character`); }
        else if (k.glyph && typeof k.glyph === 'object' && !Array.isArray(k.glyph)) {
            const byState = Object.entries(k.glyph);
            if (!byState.length || byState.length > 16 || byState.some(([state, g]) => (state !== '*' && !STATE.test(state)) || !isGlyph(g))) issues.push(`${where}.glyph: one printable character, or {STATE: character, "*": character}`);
            else glyph = Object.fromEntries(byState);
        } else if (k.glyph !== undefined) issues.push(`${where}.glyph: one printable character, or {STATE: character, "*": character}`);
        kit.kinds[name] = {
            label: text(k.label ?? name, 40) || name,
            shape, size: size ?? 10, ...(size3d ? { size3d } : {}), color: colour, states,
            initial: STATE.test(k.initial ?? '') ? k.initial : (Object.keys(states)[0] ?? 'HERE'),
            tags: [...new Set([name, ...tags.filter((t) => ID.test(t))])],
            solid: k.solid === true,
            speed: speed ?? 0,
            ...(health ? { health } : {}),
            ...(guards ? { guards } : {}),
            ...(glyph ? { glyph } : {}),
        };
    }
    const kindNames = new Set(Object.keys(kit.kinds));
    // guards (addendum C): what a guard shoots at must be a tag some kind carries
    const kindTagSet = new Set(Object.values(kit.kinds).flatMap((k) => k.tags));
    for (const [name, k] of Object.entries(kit.kinds)) {
        if (k.guards && !kindTagSet.has(k.guards.at)) { issues.push(`kit.kinds.${name}.guards.at: "${k.guards.at}" is not a tag any kind carries`); delete k.guards; }
    }

    // roster (G6): the unit kinds a match seat may pick, each one that travels, with an optional respawn (ruling 3)
    if (raw.roster !== undefined) {
        kit.roster = [];
        if (!Array.isArray(raw.roster)) issues.push('kit.roster: a list of {kind, label, benefit, respawn?: {after: seconds}}');
        else {
            if (raw.roster.length > LIMITS.roster) issues.push(`kit.roster: at most ${LIMITS.roster} entries`);
            raw.roster.slice(0, LIMITS.roster).forEach((r, i) => {
                const at = `kit.roster[${i}]`;
                if (!r || typeof r !== 'object' || Array.isArray(r)) { issues.push(`${at}: {kind, label, benefit, respawn?}`); return; }
                if (geo) unknownFields(r, ROSTER_FIELDS, at, issues);
                if (!kindNames.has(r.kind)) { issues.push(`${at}.kind: "${text(r.kind, 32)}" is not one of kit.kinds`); return; }
                if (!(kit.kinds[r.kind].speed > 0)) { issues.push(`${at}.kind: "${r.kind}" has no speed, and a seat's unit must move (give the kind speed > 0)`); return; }
                if (typeof r.benefit !== 'string' || r.benefit.length > LIMITS.text) { issues.push(`${at}.benefit: one line, up to ${LIMITS.text} characters`); return; }
                let respawn;
                if (r.respawn !== undefined) {
                    const after = r.respawn && typeof r.respawn === 'object' ? num(r.respawn.after, 1, 120) : null;
                    if (after === null) { issues.push(`${at}.respawn: {after: 1 to 120 seconds}`); return; }
                    respawn = { after };
                }
                kit.roster.push({ kind: r.kind, label: text(r.label ?? kit.kinds[r.kind].label, 40) || r.kind, benefit: text(r.benefit), ...(respawn ? { respawn } : {}) });
            });
        }
    }

    // stock (addendum B): shared team counters
    if (raw.stock !== undefined) {
        kit.stock = {};
        const entries = raw.stock && typeof raw.stock === 'object' && !Array.isArray(raw.stock) ? Object.entries(raw.stock) : null;
        if (!entries) issues.push('kit.stock: an object of { name: { start?, max?, label? } }');
        else {
            if (entries.length > LIMITS.stock) issues.push(`kit.stock: at most ${LIMITS.stock} names`);
            const whole = (v, lo) => Number.isInteger(v) && v >= lo && v <= LIMITS.stockMax;
            for (const [name, s] of entries.slice(0, LIMITS.stock)) {
                const where = `kit.stock.${text(name, 32)}`;
                if (!ID.test(name)) { issues.push(`${where}: a stock's name is lower-case letters, digits and -`); continue; }
                if (!s || typeof s !== 'object' || Array.isArray(s)) { issues.push(`${where}: an object { start?, max?, label? }`); continue; }
                const before = issues.length;
                if (geo) unknownFields(s, STOCK_FIELDS, where, issues);
                if (s.start !== undefined && !whole(s.start, 0)) issues.push(`${where}.start: a whole number, 0 to ${LIMITS.stockMax}`);
                if (s.max !== undefined && !whole(s.max, 1)) issues.push(`${where}.max: a whole number, 1 to ${LIMITS.stockMax}`);
                if (s.start !== undefined && s.max !== undefined && whole(s.start, 0) && whole(s.max, 1) && s.start > s.max) issues.push(`${where}.start: more than max`);
                if (s.label !== undefined && (typeof s.label !== 'string' || !text(s.label, LIMITS.stockLabel + 1) || text(s.label, LIMITS.stockLabel + 1).length > LIMITS.stockLabel)) issues.push(`${where}.label: text up to ${LIMITS.stockLabel} characters`);
                if (issues.length > before) continue;
                kit.stock[name] = { start: s.start ?? 0, ...(s.max !== undefined ? { max: s.max } : {}), ...(s.label !== undefined ? { label: text(s.label, LIMITS.stockLabel) } : {}) };
            }
        }
    }

    // items
    for (const [name, label] of Object.entries(raw.items && typeof raw.items === 'object' ? raw.items : {}).slice(0, LIMITS.items)) {
        if (!ID.test(name)) issues.push(`kit.items.${text(name, 32)}: an item's name is lower-case letters, digits and -`);
        else kit.items[name] = text(label, 40) || name;
    }
    const rawRoutines = raw.routines && typeof raw.routines === 'object' && !Array.isArray(raw.routines) ? Object.entries(raw.routines) : [];
    if (raw.routines !== undefined && (typeof raw.routines !== 'object' || Array.isArray(raw.routines))) issues.push('kit.routines: an object of named effect lists');
    if (rawRoutines.length > LIMITS.routines) issues.push(`kit.routines: at most ${LIMITS.routines}`);
    // Ruling T5a: a kit with a roster (or checked for a match) is a match kit: no single player carries items.
    const matchKit = match === true || raw.roster !== undefined;
    // Ruling 7: in a match (or on a geometry map) @actor is the acting seat's unit, so it means something only
    // inside a verb. A tile kit's start and routines keep their single player as @actor.
    if (geo || matchKit) {
        scanActor(raw.start, 'kit.start', issues);
        for (const [name, list] of rawRoutines.slice(0, LIMITS.routines)) scanActor(list, `kit.routines.${text(name, 32)}`, issues);
    }
    const known = { geo, match: matchKit, kinds: kindNames, items: new Set(Object.keys(kit.items)), entities: new Set(mapEntityIds), moments: new Set(momentIds), stock: new Set(Object.keys(kit.stock ?? {})), spawned: new Set(), kindTags: Object.fromEntries(Object.entries(kit.kinds).map(([name, k]) => [name, k.tags])),
        routines: new Set(rawRoutines.slice(0, LIMITS.routines).map(([name]) => name).filter((name) => ID.test(name))), random: false };

    // verbs
    const verbs = Array.isArray(raw.verbs) ? raw.verbs : [];
    if (verbs.length > LIMITS.verbs) issues.push(`kit.verbs: at most ${LIMITS.verbs}`);
    const seen = new Set();
    // Spawn ids are known before any verb is checked, so a verb may name a thing another verb or the start spawns.
    const collectSpawns = (list) => { for (const e of Array.isArray(list) ? list : []) { if (e && typeof e === 'object') { if (typeof e.spawn === 'string' && ID.test(e.id ?? '')) known.spawned.add(e.id); if (Array.isArray(e.do)) collectSpawns(e.do); if (Array.isArray(e.else)) collectSpawns(e.else); if (Array.isArray(e.pick)) for (const o of e.pick) collectSpawns(o?.do); } } };
    for (const v of verbs) collectSpawns(v?.do);
    collectSpawns(raw.start);
    for (const [, list] of rawRoutines) collectSpawns(list);
    verbs.slice(0, LIMITS.verbs).forEach((v, index) => {
        const where = `kit.verbs[${index}]`;
        if (!v || typeof v !== 'object') { issues.push(`${where}: an object`); return; }
        if (geo) unknownFields(v, VERB_FIELDS, where, issues);
        if (!ID.test(v.id ?? '')) { issues.push(`${where}.id: lower-case letters, digits and -`); return; }
        if (seen.has(v.id)) { issues.push(`${where}.id: "${v.id}" is used twice`); return; }
        seen.add(v.id);
        const on = (Array.isArray(v.on) ? v.on : [v.on]).filter((t) => typeof t === 'string');
        if (!on.length || on.some((t) => !ID.test(t))) issues.push(`${where}.on: one or more tags (a kind's name is also its tag)`);
        const allTags = new Set(Object.values(kit.kinds).flatMap((k) => k.tags));
        for (const t of on) if (ID.test(t) && !allTags.has(t)) issues.push(`${where}.on: no kind carries the tag "${t}"`);
        const range = geo ? num(v.range ?? 1, 0.1, 60) : num(v.range ?? 32, 4, 2000);
        const seconds = num(v.seconds ?? 0.3, 0, 10);
        if (range === null) issues.push(geo ? `${where}.range: 0.1 to 60 metres` : `${where}.range: 4 to 2000 px`);
        if (seconds === null) issues.push(`${where}.seconds: 0 to 10`);
        const cooldown = v.cooldown === undefined ? undefined : num(v.cooldown, 0.1, 60);
        if (cooldown === null) issues.push(`${where}.cooldown: 0.1 to 60 seconds`);
        // `by`: the kit kinds whose units may use this verb (any unit, when absent).
        let by;
        if (v.by !== undefined) {
            const list = Array.isArray(v.by) ? v.by : null;
            if (!list || !list.length || list.length > LIMITS.roster) issues.push(`${where}.by: 1 to ${LIMITS.roster} kit kinds`);
            else {
                const bad = list.filter((k) => typeof k !== 'string' || !kindNames.has(k));
                if (bad.length) issues.push(`${where}.by: ${bad.map((k) => `"${text(k, 32)}"`).join(', ')} ${bad.length > 1 ? 'are' : 'is'} not one of kit.kinds`);
                else by = [...new Set(list)];
            }
        }
        const conditions = checkConditions(v.if ?? [], `${where}.if`, known, issues);
        const effects = checkEffects(v.do ?? [], `${where}.do`, known, issues, 0);
        if (!effects.length) issues.push(`${where}.do: at least one effect`);
        kit.verbs.push({ id: v.id, label: text(v.label ?? v.id, 40) || v.id, on, range: range === null ? 32 : (geo ? mToPx(range) : range), seconds: seconds ?? 0.3, ...(cooldown ? { cooldown } : {}), ...(by ? { by } : {}), if: conditions, do: effects });
    });
    if (!kit.verbs.length && verbsRequired) issues.push('kit.verbs: at least one verb, or there is nothing to play');

    kit.start = checkEffects(raw.start ?? [], 'kit.start', known, issues, 0, { start: true });

    // routines: named effect lists, run by `run` (from the start, a verb, a reaction or another routine, after a delay)
    for (const [name, list] of rawRoutines.slice(0, LIMITS.routines)) {
        const where = `kit.routines.${text(name, 32)}`;
        if (!ID.test(name)) { issues.push(`${where}: a routine's name is lower-case letters, digits and -`); continue; }
        const effects = checkEffects(list, where, known, issues, 0, { routine: true });
        if (!effects.length) issues.push(`${where}: at least one effect`);
        kit.routines[name] = effects;
    }
    // reactions: when a thing with this tag comes to this state, run a routine on it (it is that run's @target)
    const when = raw.when === undefined ? [] : raw.when;
    if (!Array.isArray(when)) issues.push('kit.when: a list of {tag, state, run}');
    else {
        if (when.length > LIMITS.when) issues.push(`kit.when: at most ${LIMITS.when}`);
        const allTags = new Set(Object.values(kit.kinds).flatMap((k) => k.tags));
        when.slice(0, LIMITS.when).forEach((w, i) => {
            const at = `kit.when[${i}]`;
            if (!w || typeof w !== 'object' || !ID.test(w.tag ?? '') || !STATE.test(w.state ?? '') || !ID.test(w.run ?? '')) { issues.push(`${at}: {tag, state: "STATE", run: routine}`); return; }
            if (!allTags.has(w.tag)) issues.push(`${at}.tag: no kind carries the tag "${w.tag}"`);
            else if (!known.routines.has(w.run)) issues.push(`${at}.run: "${text(w.run, 32)}" is not one of kit.routines`);
            else kit.when.push({ tag: w.tag, state: w.state, run: w.run });
        });
    }
    // counters: routines whose number of runs the status shows ("wave 7")
    for (const name of Array.isArray(raw.counters) ? raw.counters : raw.counters === undefined ? [] : [null]) {
        if (!known.routines.has(name)) issues.push(`kit.counters: "${text(name, 32)}" is not one of kit.routines`);
        else if (!kit.counters.includes(name)) kit.counters.push(name);
    }
    // board: this game keeps a best-scores board. moves: a fixed allowance of moves per run, the same for everyone.
    if (raw.board !== undefined) { if (typeof raw.board !== 'boolean') issues.push('kit.board: true or false'); else kit.board = raw.board; }
    if (raw.moves !== undefined) { kit.moves = num(raw.moves, 10, 10000); if (kit.moves === null || !Number.isInteger(raw.moves)) { issues.push('kit.moves: a whole number of moves per run, 10 to 10000'); kit.moves = null; } }
    kit.random = known.random;

    // goal (optional): a game may be endless
    if (raw.goal !== undefined && raw.goal !== null) {
        const g = raw.goal;
        const goal = { text: text(g?.text ?? '', 80) };
        if (g && typeof g === 'object') {
            if (g.score !== undefined) { goal.score = num(g.score, 1, 100000); if (goal.score === null) issues.push('kit.goal.score: 1 or more'); }
            if (g.states !== undefined) {
                goal.states = (Array.isArray(g.states) ? g.states : []).map((s, i) => {
                    if (!s || !known.entities.has(s.id) && !known.spawned.has(s.id) || !STATE.test(s.state ?? '')) { issues.push(`kit.goal.states[${i}]: {id of a thing in the map, state}`); return null; }
                    return { id: s.id, state: s.state };
                }).filter(Boolean);
            }
            if (g.items !== undefined && known.match) issues.push('kit.goal.items: a match has no single player to carry items (a kit with a roster is a match); use score, states or lose');
            else if (g.items !== undefined) {
                goal.items = Object.entries(g.items ?? {}).map(([item, count]) => {
                    if (!known.items.has(item) || num(count, 1, 1000) === null) { issues.push(`kit.goal.items.${text(item, 32)}: a known item and a count`); return null; }
                    return { item, count };
                }).filter(Boolean);
            }
        } else issues.push('kit.goal: an object');
        if (g && typeof g === 'object' && g.stock !== undefined) {
            if (!g.stock || typeof g.stock !== 'object' || Array.isArray(g.stock)) issues.push('kit.goal.stock: an object of { stock name: amount }');
            else goal.stock = Object.entries(g.stock).map(([name, count]) => {
                const where = `kit.goal.stock.${text(name, 32)}`;
                if (!known.stock.has(name) || !Number.isInteger(count) || count < 1 || count > LIMITS.stockMax) { issues.push(`${where}: a known stock and a whole number, 1 to ${LIMITS.stockMax}`); return null; }
                if (kit.stock[name].max !== undefined && count > kit.stock[name].max) { issues.push(`${where}: more than its max (${kit.stock[name].max}), so the goal could never be met`); return null; }
                return { stock: name, count };
            }).filter(Boolean);
        }
        if (g && typeof g === 'object' && g.lose !== undefined) {
            goal.lose = (Array.isArray(g.lose) ? g.lose : []).map((s, i) => {
                if (!s || !(known.entities.has(s.id) || known.spawned.has(s.id)) || !STATE.test(s.state ?? '')) { issues.push(`kit.goal.lose[${i}]: {id of a thing in the map, state}`); return null; }
                return { id: s.id, state: s.state };
            }).filter(Boolean);
        }
        if (goal.score === undefined && !goal.states?.length && !goal.items?.length && !goal.stock?.length && !goal.lose?.length) issues.push('kit.goal: needs score, states, items or lose (or stock: {name: n}; or leave the goal out for an endless game; a `win` effect can also end it)');
        kit.goal = goal;
    }
    return { kit: issues.length ? null : kit, issues };
}

const ACTOR_OUTSIDE_VERB = '@actor only means something inside a verb';
/** Refuse every "@actor" found in a start or routine (its effects, their conditions, nested lists). */
function scanActor(value, where, issues, depth = 0) {
    if (value === '@actor') { issues.push(`${where}: ${ACTOR_OUTSIDE_VERB}`); return; }
    if (!value || typeof value !== 'object' || depth > 16) return;
    if (Array.isArray(value)) value.forEach((v, i) => scanActor(v, `${where}[${i}]`, issues, depth + 1));
    else for (const [key, v] of Object.entries(value)) scanActor(v, `${where}.${key}`, issues, depth + 1);
}

/**
 * A kind's `guards: { at: tag, range, every, damage }` (addendum C): range in metres on geometry kits (0.5 to 30,
 * stored as px), px on tile kits (16 to 960); every 0.2 to 60 game seconds; damage a whole number 1 to LIMITS.health.
 * Unknown fields are refused on every kit. The normalized form, or undefined (with issues) when anything is wrong;
 * whether some kind carries `at` is checked once every kind is known.
 */
function checkGuards(g, where, geo, issues) {
    if (!g || typeof g !== 'object' || Array.isArray(g)) { issues.push(`${where}: { at: tag, range, every, damage }`); return undefined; }
    const before = issues.length;
    unknownFields(g, GUARD_FIELDS, where, issues);
    if (typeof g.at !== 'string' || !ID.test(g.at)) issues.push(`${where}.at: a tag (lower-case, digits, -)`);
    const range = geo ? num(g.range, 0.5, 30) : num(g.range, 16, 960);
    if (range === null) issues.push(`${where}.range: ${geo ? '0.5 to 30 metres' : '16 to 960 px'}`);
    const every = num(g.every, 0.2, 60);
    if (every === null) issues.push(`${where}.every: 0.2 to 60 seconds`);
    if (!Number.isInteger(g.damage) || g.damage < 1 || g.damage > LIMITS.health) issues.push(`${where}.damage: a whole number, 1 to ${LIMITS.health}`);
    if (issues.length > before) return undefined;
    return { at: g.at, range: geo ? mToPx(range) : range, every, damage: g.damage };
}

function checkConditions(list, where, known, issues) {
    const out = [];
    if (!Array.isArray(list)) { issues.push(`${where}: a list`); return out; }
    if (list.length > LIMITS.conditions) issues.push(`${where}: at most ${LIMITS.conditions}`);
    list.slice(0, LIMITS.conditions).forEach((c, i) => {
        const at = `${where}[${i}]`;
        if (!c || typeof c !== 'object') { issues.push(`${at}: an object`); return; }
        if (c.targetState !== undefined) {
            const states = Array.isArray(c.targetState) ? c.targetState : [c.targetState];
            if (!states.length || states.some((s) => !STATE.test(s))) issues.push(`${at}.targetState: UPPER_CASE states`);
            else out.push({ targetState: states });
        } else if (c.has !== undefined || c.lacks !== undefined) {
            const item = c.has ?? c.lacks;
            if (!known.items.has(item)) issues.push(`${at}: "${text(item, 32)}" is not one of kit.items`);
            else out.push({ [c.has !== undefined ? 'has' : 'lacks']: item, count: num(c.count ?? 1, 1, 1000) ?? 1 });
        } else if (c.state !== undefined) {
            const s = c.state;
            const ok = s && typeof s === 'object' && (known.entities.has(s.id) || known.spawned.has(s.id)) && Array.isArray(s.in) && s.in.length && s.in.every((x) => STATE.test(x));
            if (!ok) issues.push(`${at}.state: {id of a thing, in: [STATES]}`);
            else out.push({ state: { id: s.id, in: s.in } });
        } else if (c.near !== undefined) {
            // Some other thing with this tag (and state) within `within` px of the target: a tower in range, a light nearby.
            const n = c.near;
            const allTags = new Set(Object.values(known.kindTags ?? {}).flat());
            const ok = n && typeof n === 'object' && ID.test(n.tag ?? '') && (n.state === undefined || STATE.test(n.state)) && (known.geo ? num(n.within, 0.1, 60) : num(n.within, 1, 2000)) !== null;
            if (!ok) issues.push(`${at}.near: {tag, state?, within: ${known.geo ? 'metres' : 'px'}}`);
            else if (!allTags.has(n.tag)) issues.push(`${at}.near: no kind carries the tag "${n.tag}"`);
            else out.push({ near: { tag: n.tag, ...(n.state ? { state: n.state } : {}), within: known.geo ? mToPx(n.within) : n.within } });
        } else if (c.things !== undefined) {
            // How many things with this tag (and state) the World holds: at least / at most so many.
            const t = c.things;
            const allTags = new Set(Object.values(known.kindTags ?? {}).flat());
            const ok = t && typeof t === 'object' && ID.test(t.tag ?? '') && (t.state === undefined || STATE.test(t.state))
                && (t.atLeast !== undefined || t.atMost !== undefined)
                && (t.atLeast === undefined || num(t.atLeast, 0, 10000) !== null) && (t.atMost === undefined || num(t.atMost, 0, 10000) !== null);
            if (!ok) issues.push(`${at}.things: {tag, state?, atLeast?, atMost?}`);
            else if (!allTags.has(t.tag)) issues.push(`${at}.things: no kind carries the tag "${t.tag}"`);
            else out.push({ things: { tag: t.tag, ...(t.state ? { state: t.state } : {}), ...(t.atLeast !== undefined ? { atLeast: t.atLeast } : {}), ...(t.atMost !== undefined ? { atMost: t.atMost } : {}) } });
        } else if (c.health !== undefined) {
            // The target's health (an absolute number of points): below n, or at least n.
            const bound = c.below !== undefined ? c.below : c.atLeast;
            if (!TARGET(c.health, known)) issues.push(`${at}.health: "@target", "@actor" or an id`);
            else if ((c.below === undefined) === (c.atLeast === undefined) || num(bound, 0, LIMITS.health) === null) issues.push(`${at}: {health: target, below: n} or {health: target, atLeast: n}`);
            else out.push({ health: c.health, ...(c.below !== undefined ? { below: c.below } : { atLeast: c.atLeast }) });
        } else if (c.stock !== undefined) {
            const bound = c.below !== undefined ? c.below : c.atLeast;
            if (!known.stock.has(c.stock)) issues.push(`${at}.stock: "${text(c.stock, 32)}" is not one of kit.stock`);
            else if ((c.below === undefined) === (c.atLeast === undefined)) issues.push(`${at}: {stock: name, atLeast: n} or {stock: name, below: n} (exactly one of atLeast or below)`);
            else if (!Number.isInteger(bound) || bound < 0 || bound > LIMITS.stockMax) issues.push(`${at}.${c.below !== undefined ? 'below' : 'atLeast'}: a whole number, 0 to ${LIMITS.stockMax}`);
            else out.push({ stock: c.stock, ...(c.below !== undefined ? { below: c.below } : { atLeast: c.atLeast }) });
        } else if (c.score !== undefined) {
            const n = num(c.score?.atLeast, 0, 100000);
            if (n === null) issues.push(`${at}.score: {atLeast: n}`);
            else out.push({ score: { atLeast: n } });
        } else issues.push(`${at}: a condition is targetState, has, lacks, state, near, things or score (or health: {health: target, below|atLeast: n}, or stock: {stock: name, atLeast|below: n})`);
    });
    return out;
}

const TARGET = (value, known) => TOKENS.includes(value) || known.entities.has(value) || known.spawned.has(value);

/**
 * `{ nearest: tag, within? }`: the nearest thing with that tag that is not DESTROYED, chosen when the effect
 * compiles (ties broken by entity id). `within` is metres on geometry kits, px on tile kits. Returns the
 * normalized selector ({ nearest, within? px }) or null after naming the problem.
 */
function checkNearest(sel, where, known, issues) {
    if (!ID.test(sel.nearest ?? '')) { issues.push(`${where}: {nearest: tag, within?}`); return null; }
    const before = issues.length;
    unknownFields(sel, NEAREST_FIELDS, where, issues);
    const allTags = new Set(Object.values(known.kindTags ?? {}).flat());
    if (!allTags.has(sel.nearest)) issues.push(`${where}: no kind carries the tag "${sel.nearest}"`);
    let within;
    if (sel.within !== undefined) {
        within = known.geo ? num(sel.within, 0.1, 60) : num(sel.within, 1, 2000);
        if (within === null) issues.push(`${where}.within: ${known.geo ? '0.1 to 60 metres' : '1 to 2000 px'}`);
    }
    if (issues.length > before) return null;
    return { nearest: sel.nearest, ...(within !== undefined ? { within: known.geo ? mToPx(within) : within } : {}) };
}

function checkEffects(list, where, known, issues, depth, { start = false, routine = false, delayed = false } = {}) {
    const inner = (sub, at, more = {}) => {
        if (depth + 1 > LIMITS.depth) { issues.push(`${at}: effects nest at most ${LIMITS.depth} deep`); return []; }
        return checkEffects(sub ?? [], at, known, issues, depth + 1, { start, routine, delayed, ...more });
    };
    const out = [];
    if (!Array.isArray(list)) { issues.push(`${where}: a list`); return out; }
    if (list.length > LIMITS.effects) issues.push(`${where}: at most ${LIMITS.effects}`);
    list.slice(0, LIMITS.effects).forEach((e, i) => {
        const at = `${where}[${i}]`;
        if (!e || typeof e !== 'object') { issues.push(`${at}: an object`); return; }
        const targetOk = (value) => (start ? (known.entities.has(value) || known.spawned.has(value) || value === '@actor') : TARGET(value, known));
        if (e.set !== undefined) {
            if (!targetOk(e.set) || !STATE.test(e.state ?? '')) issues.push(`${at}: {set: "@target" | "@actor" | an id, state: "STATE"}`);
            else out.push({ set: e.set, state: e.state });
        } else if (e.damage !== undefined || e.heal !== undefined) {
            const key = e.damage !== undefined ? 'damage' : 'heal';
            let who = e[key];
            if (who && typeof who === 'object' && !Array.isArray(who)) { who = checkNearest(who, `${at}.${key}`, known, issues); if (!who) return; }
            if ((typeof who === 'string' && !targetOk(who)) || !Number.isInteger(e.amount) || e.amount < 1 || e.amount > LIMITS.health) issues.push(`${at}: {${key}: "@target" | "@actor" | an id | {nearest: tag, within?}, amount: a whole number 1 to ${LIMITS.health}}`);
            else out.push({ [key]: who, amount: e.amount });
        } else if (e.gain !== undefined || e.spend !== undefined) {
            const key = e.gain !== undefined ? 'gain' : 'spend';
            if (!known.stock.has(e[key])) issues.push(`${at}.${key}: "${text(e[key], 32)}" is not one of kit.stock`);
            else if (!Number.isInteger(e.amount) || e.amount < 1 || e.amount > LIMITS.stockMax) issues.push(`${at}.amount: a whole number 1 to ${LIMITS.stockMax}`);
            else out.push({ [key]: e[key], amount: e.amount });
        } else if (e.give !== undefined || e.take !== undefined) {
            const item = e.give ?? e.take;
            if (known.match && (start || routine)) issues.push(`${at}: in a match, ${e.give !== undefined ? 'give' : 'take'} works only inside a verb (the start and routines have no acting unit)`);
            else if (!known.items.has(item)) issues.push(`${at}: "${text(item, 32)}" is not one of kit.items`);
            else out.push({ [e.give !== undefined ? 'give' : 'take']: item, count: num(e.count ?? 1, 1, 1000) ?? 1 });
        } else if (e.remove !== undefined) {
            if (!targetOk(e.remove)) issues.push(`${at}: {remove: "@target" | an id}`);
            else out.push({ remove: e.remove });
        } else if (e.solid !== undefined) {
            if (!targetOk(e.target ?? '@target') || typeof e.solid !== 'boolean') issues.push(`${at}: {solid: true|false, target?}`);
            else out.push({ solid: e.solid, target: e.target ?? '@target' });
        } else if (e.spawn !== undefined) {
            if (!known.kinds.has(e.spawn)) { issues.push(`${at}: "${text(e.spawn, 32)}" is not one of kit.kinds`); return; }
            const unit = known.geo ? ' (metres)' : '';
            const px = (p) => (p && known.geo ? { x: mToPx(p.x), y: mToPx(p.y) } : p);
            let at2;
            if (typeof e.at === 'string') at2 = TOKENS.includes(e.at) || known.entities.has(e.at) ? e.at : null;
            else if (e.at && typeof e.at === 'object' && e.at.edge !== undefined) {
                const inset = e.at.inset === undefined ? undefined : num(e.at.inset, 0, known.geo ? 50 : 100);
                if (!EDGES.includes(e.at.edge) || inset === null) { issues.push(`${at}.at: {edge: ${EDGES.join('|')}, inset?: ${known.geo ? 'metres' : 'tiles'}, 0 or more}`); return; }
                at2 = { edge: e.at.edge, inset: known.geo ? mToPx(inset ?? 1) : (inset ?? 1) * TILE_PX };
            } else at2 = px(point(e.at));
            if (!at2 || (start && e.at === '@target')) { issues.push(`${at}.at: "@target", "@actor", an id, {x, y}${unit} or {edge, inset?}`); return; }
            let towards;
            if (e.towards && typeof e.towards === 'object' && e.towards.nearest !== undefined) { towards = checkNearest(e.towards, `${at}.towards`, known, issues); if (!towards) return; }
            else towards = e.towards === undefined ? null : (typeof e.towards === 'string' ? (TOKENS.includes(e.towards) || known.entities.has(e.towards) ? e.towards : undefined) : px(point(e.towards)) ?? undefined);
            if (towards === undefined) { issues.push(`${at}.towards: "@actor", an id, {x, y}${unit} or {nearest: tag, within?}`); return; }
            for (const key of ['onArrive', 'onBlocked']) if (e[key] !== undefined && !known.moments.has(e[key])) issues.push(`${at}.${key}: "${text(e[key], 40)}" is not one of the map's worldMomentDefinitions`);
            if (e.id !== undefined && !ID.test(e.id)) issues.push(`${at}.id: lower-case letters, digits and -`);
            if (e.state !== undefined && !STATE.test(e.state)) issues.push(`${at}.state: UPPER_CASE`);
            out.push({ spawn: e.spawn, at: at2, ...(towards ? { towards } : {}), ...(e.id ? { id: e.id } : {}), ...(e.state ? { state: e.state } : {}), ...(e.onArrive ? { onArrive: e.onArrive } : {}), ...(e.onBlocked ? { onBlocked: e.onBlocked } : {}) });
        } else if (e.after !== undefined) {
            const seconds = num(e.after, 0.05, 600);
            if (seconds === null) issues.push(`${at}.after: 0.05 to 600 seconds`);
            if (depth + 1 > LIMITS.depth) { issues.push(`${at}: "after" nests at most ${LIMITS.depth} deep`); return; }
            out.push({ after: seconds ?? 1, do: inner(e.do, `${at}.do`, { delayed: true }) });
        } else if (e.moment !== undefined) {
            const subject = e.on ?? '@target';
            if (!known.moments.has(e.moment)) issues.push(`${at}: "${text(e.moment, 40)}" is not one of the map's worldMomentDefinitions`);
            else if (!targetOk(subject)) issues.push(`${at}.on: "@target" | an id`);
            else if (num(e.in ?? 1, 0.01, 600) === null) issues.push(`${at}.in: seconds until the moment, 0.01 to 600`);
            else out.push({ moment: e.moment, on: subject, in: e.in ?? 1 });
        } else if (e.score !== undefined) {
            const n = num(e.score, -100000, 100000);
            if (n === null || n === 0) issues.push(`${at}.score: a number of points (not 0)`);
            else out.push({ score: n });
        } else if (e.say !== undefined) {
            const said = text(e.say);
            if (!said) issues.push(`${at}.say: some words`);
            else out.push({ say: said });
        } else if (e.win !== undefined || e.lose !== undefined) {
            out.push({ [e.win !== undefined ? 'win' : 'lose']: text(e.win ?? e.lose) || (e.win !== undefined ? 'You won.' : 'Game over.') });
        } else if (e.run !== undefined) {
            // A routine may not run another straight away (that could never end): from a routine, `run` sits in an `after`.
            if (!known.routines.has(e.run)) issues.push(`${at}: "${text(e.run, 32)}" is not one of kit.routines`);
            else if (routine && !delayed) issues.push(`${at}: inside a routine, \`run\` must sit in an \`after\` (at least 0.05 s later)`);
            else out.push({ run: e.run });
        } else if (e.repeat !== undefined) {
            // repeat: n copies, or {base, perRun, max}: base copies on a routine's first run, perRun more each run after, never more than max.
            const r = e.repeat;
            const count = typeof r === 'number'
                ? (Number.isInteger(r) && r >= 1 && r <= LIMITS.repeat ? { base: r, perRun: 0, max: r } : null)
                : (r && typeof r === 'object' && num(r.base, 0, LIMITS.repeat) !== null && num(r.perRun ?? 0, 0, 10) !== null && num(r.max ?? LIMITS.repeat, 1, LIMITS.repeat) !== null
                    ? { base: r.base, perRun: r.perRun ?? 0, max: r.max ?? LIMITS.repeat } : null);
            if (!count) issues.push(`${at}.repeat: 1 to ${LIMITS.repeat}, or {base, perRun?, max?}`);
            const every = num(e.every ?? 0, 0, 60);
            if (every === null) issues.push(`${at}.every: 0 to 60 seconds between copies`);
            const body = inner(e.do, `${at}.do`);
            if (!body.length) issues.push(`${at}.do: at least one effect`);
            if (count && every !== null) out.push({ repeat: count, every, do: body });
        } else if (e.pick !== undefined) {
            // pick: one of these, by weight, drawn from the run's seed. weight grows by perRun each run; from: not before that run.
            if (!Array.isArray(e.pick) || e.pick.length < 2 || e.pick.length > LIMITS.pick) { issues.push(`${at}.pick: 2 to ${LIMITS.pick} options`); return; }
            known.random = true;
            const options = e.pick.map((o, j) => {
                const there = `${at}.pick[${j}]`;
                if (!o || typeof o !== 'object') { issues.push(`${there}: {weight?, perRun?, from?, do}`); return null; }
                const weight = num(o.weight ?? 1, 0, 1000), perRun = num(o.perRun ?? 0, -100, 100), from = num(o.from ?? 1, 1, 100000);
                if (weight === null || perRun === null || from === null) { issues.push(`${there}: weight 0-1000, perRun -100 to 100, from a run number`); return null; }
                return { weight, perRun, from, do: inner(o.do, `${there}.do`) };
            }).filter(Boolean);
            if (options.length === e.pick.length) out.push({ pick: options });
        } else if (e.if !== undefined) {
            // if: judged when it is applied, in order with the effects around it.
            const conditions = checkConditions(e.if, `${at}.if`, known, issues);
            if (!conditions.length) issues.push(`${at}.if: at least one condition`);
            out.push({ if: conditions, do: inner(e.do, `${at}.do`), else: inner(e.else, `${at}.else`) });
        } else issues.push(`${at}: an effect is set, give, take, gain, spend, remove, solid, spawn, after, moment, score, say, win, lose, run, repeat, pick, if, damage or heal`);
    });
    return out;
}

// ---- installing a kit ---------------------------------------------------------------------

const kindId = (name) => `${KIT_PREFIX}${name}`;
// The serial a spawn without its own id is named by, counted per World: a second match or a replay in the same
// process names its spawns as the first did.
const spawnSerials = new WeakMap();
function nextSpawnId(world, kind) {
    let n = spawnSerials.get(world) ?? 0, id;
    do { n++; id = `${kind}-${n}`; } while (world.getEntity(id));
    spawnSerials.set(world, n);
    return id;
}

function makeThing(kind, name, position, id, { state = null, towards = null, builtBy = null } = {}) {
    const renderable = kind.shape === 'rect'
        ? { shape: 'rect', width: kind.size * 2, height: kind.size * 2, color: kind.color, colorByState: kind.states, castsShadow: true }
        : { shape: 'circle', radius: kind.size, color: kind.color, colorByState: kind.states, castsShadow: true };
    return createEntity({
        id, type: kindId(name), position, state: state ?? kind.initial,
        tags: ['inspectable', ...kind.tags],
        components: {
            renderable,
            ...(kind.health ? { health: { current: kind.health.max, max: kind.health.max } } : {}),
            // On a geometry map the space gives the thing a box body of this size (metres).
            ...(kind.size3d ? { kitShape: { ...kind.size3d } } : {}),
            ...(kind.solid ? { collision: { blocksMovement: true } } : {}),
            // A guard spawned by a unit's verb remembers that unit, so a match credits its hits to the unit's seat.
            ...(kind.guards && builtBy ? { kitBuiltBy: { id: builtBy } } : {}),
            // A thing that travels owns its destination, announced to R3 world moments when it arrives or is blocked.
            ...(towards && kind.speed > 0 ? { movement: { speed: kind.speed, target: { ...towards }, arrivalRadius: 2, announcesOutcome: true } } : {}),
            presentation: { responses: { stateChanged: { durationMs: 260, visual: { scale: 1.2 } } } },
        },
    });
}

/** Register every kind as a placeable entity definition (`kit:<kind>`), so the map and the renderer know them. */
export function registerKitKinds(kit) {
    for (const [name, kind] of Object.entries(kit.kinds)) {
        registerEntityDefinition({ id: kindId(name), label: kind.label, category: 'entity', create: (position, id) => makeThing(kind, name, position, id) });
    }
}

function resolvePoint(value, ctx) {
    if (value === '@target') return ctx.target ? { ...ctx.target.position } : null;
    if (value === '@actor') return { ...ctx.actor.position };
    if (typeof value === 'string') { const e = ctx.world.getEntity(value); return e ? { ...e.position } : null; }
    if (value && value.edge !== undefined) return resolveEdgePoint(value, { world: ctx.world, rng: ctx.rng ?? makeRng(0, 'unseeded') });
    return { ...value };
}

/**
 * A point on a map's rim, `inset` px inward (G5). Up to 16 tries, each drawn from `rng`: for 'any' each try
 * first draws one of the four sides (Ruling T3b: one blocked side never stops an 'any' spawn while another is
 * free), then a position along that side; a named side keeps its one side ("north" is the smallest y). The
 * first point `world.space.isWalkable` accepts is returned ({ x, y } px), or null when none is.
 */
export function resolveEdgePoint(spec, { world, rng }) {
    const b = world.space.bounds();
    const inset = spec.inset ?? (world.space.kind === 'geometry' ? mToPx(1) : TILE_PX);
    const x0 = b.minX + inset, x1 = b.maxX - inset, y0 = b.minY + inset, y1 = b.maxY - inset;
    if (x1 < x0 || y1 < y0) return null;
    for (let i = 0; i < EDGE_TRIES; i++) {
        const side = spec.edge === 'any' ? EDGES.slice(1)[Math.min(3, Math.floor(rng() * 4))] : spec.edge;
        const t = rng();
        const p = side === 'north' ? { x: x0 + t * (x1 - x0), y: y0 }
            : side === 'south' ? { x: x0 + t * (x1 - x0), y: y1 }
            : side === 'west' ? { x: x0, y: y0 + t * (y1 - y0) }
            : { x: x1, y: y0 + t * (y1 - y0) };
        if (world.space.isWalkable(p.x, p.y)) return p;
    }
    return null;
}
const resolveId = (value, ctx) => (value === '@target' ? ctx.target?.id : value === '@actor' ? ctx.actor.id : value);

/**
 * The nearest live thing with `sel.nearest`'s tag to `from` (px), not `excludeId`, within `sel.within`; ties by id.
 * `accept(entity)`, when given, must also hold (the guards pass only things with health).
 */
export function findNearest(sel, from, world, excludeId = null, accept = null) {
    if (!from) return null;
    let best = null, bestD = Infinity;
    for (const e of world.allEntities()) {
        if (e.id === excludeId || e.state === DESTROYED || !e.tags?.has(sel.nearest)) continue;
        if (accept && !accept(e)) continue;
        const d = Math.hypot(e.position.x - from.x, e.position.y - from.y);
        if (sel.within !== undefined && d > sel.within) continue;
        if (d < bestD || (d === bestD && e.id < best.id)) { best = e; bestD = d; }
    }
    return best;
}
/** A damage/heal target: a token or id, or a nearest selector resolved from the effect's subject (a routine's
 *  @target when it has one, else the acting unit). */
const resolveTarget = (value, ctx) => {
    if (!value || typeof value !== 'object') return resolveId(value, ctx);
    const subject = ctx.subject ?? ctx.actor;
    return findNearest(value, subject?.position, ctx.world, subject?.id ?? null)?.id ?? null;
};

/** The kit's effects as the EffectSystem's own effects, for one act (`ctx`: { actor, target?, world, kit }). */
export function compileEffects(list, ctx) {
    const out = [];
    for (const e of list) {
        if (e.set) out.push({ type: 'changeEntityState', targetId: resolveId(e.set, ctx), state: e.state });
        else if (e.damage || e.heal) {
            const targetId = resolveTarget(e.damage ?? e.heal, ctx);
            // `from` names who did it for a match's seat events (addendum A): a routine's or `when` reaction's
            // subject (its @target), never the target itself; a verb has no subject (its credit is `by`).
            const from = ctx.subject?.id && ctx.subject.id !== targetId ? ctx.subject.id : null;
            if (targetId) out.push({ type: KIT_HEALTH, targetId, delta: e.damage ? -e.amount : e.amount, ...(from ? { from } : {}) });
        }
        else if (e.gain || e.spend) out.push({ type: KIT_STOCK, runtime: ctx.runtime, name: e.gain ?? e.spend, delta: e.gain ? e.amount : -e.amount });
        else if (e.give) out.push({ type: 'giveItem', actorId: ctx.actor.id, itemId: e.give, amount: e.count });
        else if (e.take) out.push({ type: 'removeItem', actorId: ctx.actor.id, itemId: e.take, amount: e.count });
        else if (e.remove) out.push({ type: 'removeEntity', targetId: resolveId(e.remove, ctx) });
        else if (e.solid !== undefined) out.push({ type: 'changeCollision', targetId: resolveId(e.target, ctx), blocksMovement: e.solid });
        else if (e.spawn) {
            const kind = ctx.kit.kinds[e.spawn];
            const at = resolvePoint(e.at, ctx);
            if (!at && e.at?.edge !== undefined) { out.push({ type: 'emitEvent', eventName: KIT_EVENTS.say, payload: { text: `no room to spawn ${e.spawn} at the ${e.at.edge} edge` } }); continue; }
            if (!at) continue;
            let towards = null;
            if (e.towards?.nearest) {
                const goal = findNearest(e.towards, at, ctx.world);
                if (!goal) { out.push({ type: 'emitEvent', eventName: KIT_EVENTS.say, payload: { text: `no ${e.towards.nearest} within reach for ${e.spawn} to go towards` } }); continue; }
                towards = { ...goal.position };
            } else if (e.towards) towards = resolvePoint(e.towards, ctx);
            let id = e.id;
            if (!id || ctx.world.getEntity(id)) id = nextSpawnId(ctx.world, e.spawn);
            const builtBy = kind.guards ? ctx.actor?.id ?? null : null;
            out.push({ type: 'spawnEntity', factory: () => makeThing(kind, e.spawn, at, id, { state: e.state ?? null, towards, builtBy }) });
            if (towards && kind.speed > 0) {
                if (e.onArrive) out.push({ type: 'armWorldMoment', momentId: e.onArrive, subjectId: id, on: 'ARRIVED', cause: 'kit' });
                if (e.onBlocked) out.push({ type: 'armWorldMoment', momentId: e.onBlocked, subjectId: id, on: 'BLOCKED', cause: 'kit' });
            }
        } else if (e.after !== undefined) {
            // Resolved now (so "@target" means this act's target), applied after World time passes.
            out.push({ type: 'scheduleAfter', delaySeconds: e.after, effects: compileEffects(e.do, ctx) });
        } else if (e.moment) out.push({ type: 'armWorldMoment', momentId: e.moment, subjectId: resolveId(e.on, ctx), after: e.in, cause: 'kit' });
        else if (e.score !== undefined) out.push({ type: 'emitEvent', eventName: KIT_EVENTS.score, payload: { points: e.score } });
        else if (e.say) out.push({ type: 'emitEvent', eventName: KIT_EVENTS.say, payload: { text: e.say.replaceAll('{run}', String(ctx.run ?? 1)) } });
        else if (e.win || e.lose) out.push({ type: 'emitEvent', eventName: KIT_EVENTS.end, payload: { won: Boolean(e.win), text: e.win ?? e.lose } });
        else if (e.run) out.push({ type: KIT_DECIDE, decide: () => ctx.runtime?.run(e.run, ctx.target ?? null) ?? [] });
        else if (e.repeat) {
            const n = Math.min(e.repeat.max, Math.floor(e.repeat.base + e.repeat.perRun * ((ctx.run ?? 1) - 1)));
            for (let i = 0; i < n; i++) {
                const copy = compileEffects(e.do, ctx);   // each copy draws its own picks
                if (i * e.every > 0) out.push({ type: 'scheduleAfter', delaySeconds: i * e.every, effects: copy });
                else out.push(...copy);
            }
        } else if (e.pick) {
            const run = ctx.run ?? 1;
            const open = e.pick.map((o) => ({ o, w: o.from <= run ? Math.max(0, o.weight + o.perRun * (run - 1)) : 0 }));
            const total = open.reduce((sum, x) => sum + x.w, 0);
            if (total > 0) {
                let r = (ctx.rng ?? makeRng(0, 'unseeded'))() * total;
                const chosen = open.find((x) => (r -= x.w) < 0 && x.w > 0) ?? open.filter((x) => x.w > 0).at(-1);
                out.push(...compileEffects(chosen.o.do, ctx));
            }
        } else if (e.if) {
            // Once the game is over, a choice still waiting decides nothing.
            out.push({ type: KIT_DECIDE, decide: () => (ctx.runtime?.isOver() ? [] : compileEffects(conditionFailures(e.if, { ...ctx, stock: ctx.runtime?.stock }, ctx.runtime?.score ?? (() => 0)).length ? e.else : e.do, ctx)) });
        }
    }
    return out;
}

// ---- chance, routines and reactions -----------------------------------------------------------

/** A 32-bit hash of some text (FNV-1a): seeds from words, the daily seed from a date. */
export function seedFrom(value) {
    let h = 0x811c9dc5;
    for (const ch of String(value)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193); }
    return h >>> 0;
}
/** The seed every player shares on one UTC day ("2026-10-27"). */
export const dailySeed = (date) => seedFrom(`daily:${date}`);
/** A seeded stream of numbers in [0, 1) (mulberry32). Each routine run draws from its own stream, so the waves of a
 *  seed are the same whatever the player does between them. */
export function makeRng(seed, stream = '') {
    let a = seedFrom(`${seed >>> 0}:${stream}`);
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Register the one session-level effect a kit needs (`kitDecide`: make the effects when applied, apply them). */
export function registerKitEffects(effectSystem) {
    effectSystem.register(KIT_DECIDE, (effect) => effectSystem.apply(effect.decide()));
    // Team stock: one change to a runtime's stock, clamped to 0..max; kit:stock says what actually changed.
    effectSystem.register(KIT_STOCK, (effect) => {
        const change = effect.runtime?.changeStock(effect.name, effect.delta);
        if (change && change.delta !== 0) effectSystem.eventBus?.emit(KIT_EVENTS.stock, { name: effect.name, value: change.value, delta: change.delta });
    });
    // Health: one whole-number change, kept between 0 and max. A thing with no health, or already destroyed, is left alone.
    effectSystem.register(KIT_HEALTH, (effect) => {
        const target = effectSystem.world.getEntity(effect.targetId);
        const health = target?.components.health;
        if (!health || target.state === DESTROYED) return;
        health.current = Math.min(health.max, Math.max(0, health.current + effect.delta));
        if (health.current > 0) return;
        effectSystem.apply([{ type: 'changeEntityState', targetId: target.id, state: DESTROYED }]);
        effectSystem.eventBus?.emit(KIT_EVENTS.destroyed, { id: target.id, kind: String(target.type).startsWith(KIT_PREFIX) ? target.type.slice(KIT_PREFIX.length) : target.type });
    });
}

// ---- built-in guards (addendum C) ------------------------------------------------------------

/** Game seconds are a sum of 1/60 s steps: a cooldown that is due "now" may sit a rounding error short. */
const GUARD_EPSILON = 1e-6;

/**
 * The G1 game system that makes a kit's guards shoot: `{ id: 'kit-guards', update(dt, ctx) }`. Each step, every
 * living (not DESTROYED) thing whose kind has `guards`, in id order, fires once `every` game seconds have passed
 * since its last shot (or since it appeared: the start of the step it was first seen in) at the nearest living thing
 * with health carrying `guards.at` within `range` (ground plane, px; ties by id; never itself). A shot is the kit's own damage
 * effect through ctx.effectSystem (so health clamps, DESTROYED, kit:destroyed and `when` reactions all follow), and
 * carries `by` = the unit whose verb spawned the guard, when one did, for a match's damage credit. No target: no
 * shot, and the guard stays ready. Nothing fires once runtime.isOver(). Its only state is each guard's last shot.
 */
export function makeKitGuardSystem(kit, { runtime = null } = {}) {
    const guarded = new Set(Object.entries(kit.kinds).filter(([, k]) => k.guards).map(([name]) => `${KIT_PREFIX}${name}`));
    const last = new Map();   // guard id → game seconds of its last shot (or its appearing)
    return {
        id: 'kit-guards',
        update(dt, ctx) {
            const guards = [];
            for (const e of ctx.world.allEntities()) if (guarded.has(e.type) && e.state !== DESTROYED) guards.push(e);
            guards.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
            const living = new Set(guards.map((g) => g.id));
            for (const id of [...last.keys()]) if (!living.has(id)) last.delete(id);   // fallen or gone: a return starts afresh
            if (runtime?.isOver?.()) return;
            for (const guard of guards) {
                if (!last.has(guard.id)) last.set(guard.id, ctx.time - dt);
                if (guard.state === DESTROYED || !ctx.world.getEntity(guard.id)) continue;   // an earlier shot this step
                const g = kit.kinds[guard.type.slice(KIT_PREFIX.length)].guards;
                if (ctx.time - last.get(guard.id) < g.every - GUARD_EPSILON) continue;
                // Only a thing with health can be shot (ruling AC1): one without is passed over and costs no cooldown.
                const target = findNearest({ nearest: g.at, within: g.range }, guard.position, ctx.world, guard.id, (e) => Boolean(e.components?.health));
                if (!target) continue;
                const by = guard.components.kitBuiltBy?.id;
                // `from` names the guard for a match's seat events (addendum A); the health change ignores it.
                ctx.effectSystem.apply([{ type: KIT_HEALTH, targetId: target.id, delta: -g.damage, from: guard.id, ...(by ? { by } : {}) }]);
                last.set(guard.id, ctx.time);
            }
        },
    };
}

/**
 * One play session's kit runtime: counts each routine's runs and gives each run its own seeded stream.
 * `isOver()` stops routines once the game has ended; `now()` is the game clock in seconds (cooldowns); at most LIMITS.runs runs a session.
 */
export function makeKitRuntime(kit, { world, actor, seed = 0, score = () => 0, isOver = () => false, now = () => 0 }) {
    const runtime = {
        seed, score, isOver, now,
        /** Who acts: the session's player, or in a match the unit of the seat whose verb ran last (set per verb call). */
        actor,
        /** When each actor last used each cooldown verb, in game seconds ("actor|verb"). */
        lastUsed: new Map(), runs: {}, total: 0, refused: 0,
        /** The team's stock, by name (addendum B): starts from each `start`, changed only through changeStock. */
        stock: Object.fromEntries(Object.entries(kit.stock ?? {}).map(([name, s]) => [name, s.start])),
        /** Change one stock, clamped to 0..max: { value, delta } as actually made, or null for an unknown name. */
        changeStock(name, delta) {
            const def = kit.stock?.[name];
            if (!def) return null;
            const value = Math.min(def.max ?? LIMITS.stockMax, Math.max(0, runtime.stock[name] + delta));
            const made = value - runtime.stock[name];
            runtime.stock[name] = value;
            return { value, delta: made };
        },
        verbRng: makeRng(seed, 'verbs'),
        run(name, target = null) {
            if (isOver() || !kit.routines[name]) return [];
            if (runtime.total >= LIMITS.runs) { runtime.refused++; return []; }
            runtime.total++;
            const n = (runtime.runs[name] = (runtime.runs[name] ?? 0) + 1);
            return compileEffects(kit.routines[name], { actor: runtime.actor, target, subject: target, world, kit, runtime, run: n, rng: makeRng(seed, `${name}#${n}`) });
        },
        /** The start's effects, drawn from the seed's own "start" stream. */
        start() { return compileEffects(kit.start, { actor: runtime.actor, target: null, world, kit, runtime, run: 1, rng: makeRng(seed, 'start') }); },
        /** Reactions: a thing that came to a state runs its routine with itself as @target. */
        react(entity, state) {
            const out = [];
            for (const w of kit.when) if (w.state === state && entity?.tags?.has(w.tag)) out.push(...runtime.run(w.run, entity));
            return out;
        },
    };
    return runtime;
}

/** Why the verb cannot be used right now ([] when it can). `score()` reads the session's current score. */
export function conditionFailures(conditions, { actor, target, world, stock, kit }, score = () => 0) {
    const failures = [];
    const inventory = actor.components.inventory;
    for (const c of conditions) {
        if (c.targetState && !target) failures.push('nothing is targeted');
        else if (c.targetState && !c.targetState.includes(target.state)) failures.push(`it is ${target.state.toLowerCase()}, not ${c.targetState.map((s) => s.toLowerCase()).join(' or ')}`);
        else if (c.has && !inventory?.has(c.has, c.count)) failures.push(`you need ${c.count > 1 ? `${c.count} × ` : ''}${c.has}`);
        else if (c.lacks && inventory?.has(c.lacks, c.count)) failures.push(`not while you carry ${c.lacks}`);
        else if (c.state) { const e = world.getEntity(c.state.id); if (!e || !c.state.in.includes(e.state)) failures.push(`${c.state.id} is ${e ? e.state.toLowerCase() : 'gone'}`); }
        else if (c.near && !target) failures.push('nothing is targeted');
        else if (c.near) {
            const found = world.entitiesNear(target.position, c.near.within, target.id).some((e) => e.tags.has(c.near.tag) && (!c.near.state || e.state === c.near.state));
            if (!found) failures.push(`no ${c.near.tag}${c.near.state ? ` (${c.near.state.toLowerCase()})` : ''} within ${c.near.within} px`);
        }
        else if (c.things) {
            let n = 0;
            for (const e of world.allEntities()) if (e.tags.has(c.things.tag) && (!c.things.state || e.state === c.things.state)) n++;
            const what = `${c.things.tag}${c.things.state ? ` (${c.things.state.toLowerCase()})` : ''}`;
            if (c.things.atLeast !== undefined && n < c.things.atLeast) failures.push(`${n} ${what}, not yet ${c.things.atLeast}`);
            else if (c.things.atMost !== undefined && n > c.things.atMost) failures.push(`${n} ${what}, more than ${c.things.atMost}`);
        }
        else if (c.health) {
            const who = c.health === '@target' ? target : c.health === '@actor' ? actor : world.getEntity(c.health);
            const hp = who?.components.health?.current;
            if (hp === undefined) failures.push(`${c.health === '@target' ? 'it' : c.health === '@actor' ? 'you' : c.health} has no health`);
            else if (c.below !== undefined && hp >= c.below) failures.push(`health ${hp}, not below ${c.below}`);
            else if (c.atLeast !== undefined && hp < c.atLeast) failures.push(`health ${hp}, needs ${c.atLeast}`);
        }
        else if (c.stock) {
            const v = stock?.[c.stock] ?? 0;
            const label = kit?.stock?.[c.stock]?.label ?? c.stock;
            if (c.atLeast !== undefined && v < c.atLeast) failures.push(`needs ${c.atLeast} ${label} (team has ${v})`);
            else if (c.below !== undefined && v >= c.below) failures.push(`team has ${v} ${label}, not below ${c.below}`);
        }
        else if (c.score && score() < c.score.atLeast) failures.push(`it needs a score of ${c.score.atLeast}`);
    }
    return failures;
}

/** Whether an effect list (nested lists included) damages or heals the verb's own target ("@target"). */
function hurtsTarget(list) {
    return (list ?? []).some((e) => e && ((e.damage ?? e.heal) === '@target'
        || hurtsTarget(e.do) || hurtsTarget(e.else) || (Array.isArray(e.pick) && e.pick.some((o) => hurtsTarget(o?.do)))));
}
/** A unit with health that has been destroyed: it neither starts nor finishes a verb. */
const isDown = (actor) => actor?.state === DESTROYED && Boolean(actor.components?.health);

/** Register the kit's verbs on one PLAY session's InteractionSystem. `score()` gives the session's current score. */
export function registerKitVerbs(interactionSystem, kit, { score = () => 0, runtime = null } = {}) {
    for (const verb of kit.verbs) {
        // Only a verb that damages or heals its target is refused on a destroyed one; a rebuild verb still works.
        const hurts = hurtsTarget(verb.do);
        const unmet = (ctx) => (hurts && ctx.target?.state === DESTROYED ? ['it is destroyed'] : conditionFailures(verb.if, { ...ctx, kit, stock: runtime?.stock }, score));
        interactionSystem.register({
            id: `${KIT_PREFIX}${verb.id}`,
            label: verb.label,
            targetTags: verb.on,
            requirements: [{ type: 'inRange' }],
            range: verb.range,
            duration: verb.seconds,
            priority: 5,
            // Listed even when not yet usable, with the reason; asking anyway gets the World's refusal, never a fake success.
            requestableWhenUnavailable: true,
            getAvailability: (ctx) => {
                if (isDown(ctx.actor)) return { ok: false, failures: ['you are down'] };
                if (verb.by) {
                    const type = String(ctx.actor?.type ?? '');
                    const kind = type.startsWith(KIT_PREFIX) ? type.slice(KIT_PREFIX.length) : null;
                    if (!verb.by.includes(kind)) return { ok: false, wrongUnit: true, failures: [`only ${verb.by.map((k) => kit.kinds[k]?.label ?? k).join(' or ')} can`] };
                }
                const failures = unmet(ctx);
                if (verb.cooldown && !failures.length) {
                    const last = runtime?.lastUsed.get(`${ctx.actor.id}|${verb.id}`);
                    if (last !== undefined && runtime.now() - last < verb.cooldown) failures.push('cooling down');
                }
                return failures.length ? { ok: false, failures } : { ok: true, failures: [] };
            },
            getEffects: (ctx) => {
                // An actor destroyed while the verb was under way does nothing when it completes.
                if (isDown(ctx.actor)) return [];
                // Conditions are re-checked at completion: another seat's verb finishing first (same tick) may have
                // spent the stock or destroyed the target, so a verb that no longer holds does nothing.
                if (unmet(ctx).length) return [];
                if (verb.cooldown) runtime?.lastUsed.set(`${ctx.actor.id}|${verb.id}`, runtime.now());
                // Ruling T5a: the acting unit is the runtime's actor only while this verb's effects compile; then
                // it is reset, so a routine the verb runs (or a later reaction) never acts on the last seat's unit.
                const before = runtime?.actor;
                if (runtime) runtime.actor = ctx.actor;
                try { return compileEffects(verb.do, { ...ctx, kit, runtime, run: 1, rng: runtime?.verbRng }); } finally { if (runtime) runtime.actor = before; }
            },
        });
    }
}

/** Where the goal stands: { met, parts: [...] } (null for an endless game). */
export function goalProgress(kit, { world, actor, score, stock = {} }) {
    if (!kit.goal) return null;
    const parts = [];
    if (kit.goal.score !== undefined) parts.push({ what: `score ${score} / ${kit.goal.score}`, met: score >= kit.goal.score });
    for (const s of kit.goal.states ?? []) { const e = world.getEntity(s.id); parts.push({ what: `${s.id} ${s.state.toLowerCase()}`, met: e?.state === s.state }); }
    for (const it of kit.goal.items ?? []) { const n = actor.components.inventory?.count(it.item) ?? 0; parts.push({ what: `${it.item} ${n} / ${it.count}`, met: n >= it.count }); }
    for (const g of kit.goal.stock ?? []) { const v = stock[g.stock] ?? 0; parts.push({ what: `${kit.stock[g.stock].label ?? g.stock} ${v} / ${g.count}`, met: v >= g.count }); }
    // A lose condition is met when any of its things reaches its state.
    const lost = (kit.goal.lose ?? []).find((s) => world.getEntity(s.id)?.state === s.state) ?? null;
    return { met: parts.length > 0 && parts.every((p) => p.met), parts, lost: lost ? `${lost.id} ${lost.state.toLowerCase()}` : null };
}
