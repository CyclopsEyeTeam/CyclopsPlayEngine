// Play Kit games, as the lounge opens them: a map with a `kit` section (see
// cyclops-engine/src/content/playKit.js). The kit's kinds become entity
// definitions before the map is built; its verbs become this session's own
// interactions after PLAY starts; its start effects run once; score, words and
// endings come from the World's own events. Area: Play.
//
// A kit with chance in it (`pick`) plays from a seed: given (`enter <id> seed N`),
// the day's (`seed daily`, the same for everyone that UTC day), or chosen at
// random and shown, so any run can be played again. A kit with `board: true`
// writes one line to its best-scores board when a run ends; `moves: N` gives every
// run the same allowance of moves.
import { createHash, randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { recordRun, standings, utcDay } from '../boards.mjs';

const MAX_SAID = 6;

/** Check a kit map with the engine's own Play Kit rules: { kit, issues }. Also every placed thing must be known. */
export async function checkKitMap(map, engineImport) {
    const [{ checkKit, KIT_PREFIX }, { getEntityDefinition }] = await Promise.all([
        engineImport('src/content/playKit.js'),
        engineImport('src/content/ContentRegistry.js'),
    ]);
    if (!map || typeof map !== 'object' || !Array.isArray(map.entities)) return { kit: null, issues: ['a map with an "entities" list'] };
    const { kit, issues } = checkKit(map.kit, { mapEntityIds: map.entities.map((e) => e?.id).filter(Boolean), momentIds: (map.worldMomentDefinitions ?? []).map((d) => d?.id).filter(Boolean) });
    const placed = [];
    for (const [i, entry] of map.entities.entries()) {
        const def = String(entry?.definition ?? '');
        if (def.startsWith(KIT_PREFIX) ? !(kit?.kinds ?? {})[def.slice(KIT_PREFIX.length)] && !map.kit?.kinds?.[def.slice(KIT_PREFIX.length)] : !getEntityDefinition(def)) placed.push(`entities[${i}]: "${def}" is neither a kit kind (kit:<kind>) nor known content`);
    }
    return { kit: issues.length || placed.length ? null : kit, issues: [...issues, ...placed] };
}

/** The rules a board keeps runs under: a hash of the checked kit. A glyph is how a thing looks in a text view, not a rule. */
export const rulesOf = (kit) => createHash('sha256').update(JSON.stringify(kit, (key, value) => (key === 'glyph' ? undefined : value))).digest('hex').slice(0, 12);

/** A Play Kit game adapter. `spec`: { id, title, summary, mapFile | mapPath, saved? }. */
export function makeKitGame(spec) {
    const { id, title, summary } = spec;

    async function load({ engineImport, engineRoot, session = null, seed = null }) {
        await engineImport('src/content/entities.js');
        const [playKit, { buildWorldFromMapData, serializeWorld }] = await Promise.all([
            engineImport('src/content/playKit.js'),
            engineImport('src/content/MapSerializer.js?v=geometry-maps-1'),
        ]);
        const mapFile = spec.mapFile ?? join(engineRoot, spec.mapPath);
        const authoredMap = JSON.parse(readFileSync(mapFile, 'utf8'));
        const { kit, issues } = await checkKitMap(authoredMap, engineImport);
        if (!kit) throw new Error(`${title} cannot be played: ${issues.slice(0, 6).join('; ')}${issues.length > 6 ? ` (and ${issues.length - 6} more)` : ''}`);
        // The kinds must be known before the map is built, or the map would skip them.
        playKit.registerKitKinds(kit);
        const { world: authoredWorld } = buildWorldFromMapData(authoredMap);
        const now = session?.now?.() ?? Date.now();
        // The run's seed. Only a kit with chance in it uses one; for any other, a seed changes nothing (and says so).
        const day = utcDay(now);
        const chosen = !kit.random ? { value: 0, daily: null, how: seed === null ? null : 'no chance in this game: a seed changes nothing' }
            : seed === 'daily' ? { value: playKit.dailySeed(day), daily: day, how: `the daily seed for ${day} (UTC): everyone today faces the same run` }
            : seed !== null ? { value: seed, daily: null, how: 'the seed you gave' }
            : { value: randomInt(0, 2 ** 31), daily: null, how: 'chosen at random' };
        const rules = rulesOf(kit);
        return { authoredMap, authoredWorld, authoredBytes: () => JSON.stringify(serializeWorld(authoredWorld)), mapFile, kit, playKit, score: 0, said: [], ended: null, seed: chosen, rules, runtime: null, session: null, board: null };
    }

    // A game whose goal has only lose states is a survival run: it ends, and the score is what it made.
    // A stock goal (normalized to a list) is something to reach, so a kit with one is not a survival run.
    const survival = (kit) => Boolean(kit.goal) && kit.goal.score === undefined && !kit.goal.states?.length && !kit.goal.items?.length && !kit.goal.stock?.length;
    const lostText = (kit, lost) => (survival(kit) ? `Run over: ${lost}.` : `Lost: ${lost}.`);

    /** The run ends once: the first ending stands, and a board game writes its line then. */
    function finish(loaded, ended) {
        if (loaded.ended) return;
        loaded.ended = ended;
        const session = loaded.session;
        if (!loaded.kit.board || !session?.dir) return;
        const counters = Object.fromEntries(loaded.kit.counters.map((name) => [name, loaded.runtime?.runs[name] ?? 0]));
        const at = new Date(session.now()).toISOString();
        try {
            recordRun(session.dir, id, { rules: loaded.rules, at, seed: loaded.seed.value, daily: loaded.seed.daily, score: loaded.score, moves: session.moves, sim: Number(session.simSeconds.toFixed(3)), counters, ended: ended.text, by: session.actor, sessionId: session.sessionId });
            const placed = standings(session.dir, id, { rules: loaded.rules, today: utcDay(session.now()), sessionId: session.sessionId }).placed;
            loaded.board = { recorded: true, placed: { allTime: placed.allTime, daily: loaded.seed.daily ? placed.daily : null } };
        } catch (error) { loaded.board = { recorded: false, error: error.message }; }
    }

    function afterStart(play, loaded, session) {
        const { kit, playKit } = loaded;
        loaded.session = session;
        const isOver = () => Boolean(loaded.ended) || Boolean(playKit.goalProgress(kit, { world: play.world, actor: play.player, score: loaded.score, stock: loaded.runtime?.stock })?.lost);
        const runtime = playKit.makeKitRuntime(kit, { world: play.world, actor: play.player, seed: loaded.seed.value, score: () => loaded.score, isOver, now: () => session.simSeconds });
        loaded.runtime = runtime;
        playKit.registerKitEffects(play.engine.effectSystem);
        playKit.registerKitVerbs(play.engine.interactionSystem, kit, { score: () => loaded.score, runtime });
        const bus = play.engine.eventBus;
        const note = (entry) => session.happened.push({ ...entry, sim: Number(session.simSeconds.toFixed(3)) });
        // Once a run has ended its score stands: later points (a timed act landing after) do not count.
        bus.on(playKit.KIT_EVENTS.score, ({ points }) => { if (loaded.ended) return; loaded.score += points; note({ event: 'kit:score', points, score: loaded.score }); });
        if (kit.when.length) {
            bus.on('entity:stateChanged', ({ entityId, next }) => {
                const effects = runtime.react(play.world.getEntity(entityId), next);
                if (effects.length) play.engine.effectSystem.apply(effects);
            });
        }
        bus.on(playKit.KIT_EVENTS.stock, ({ name, value, delta }) => note({ event: 'kit:stock', name, label: kit.stock?.[name]?.label ?? name, value, delta }));
        bus.on(playKit.KIT_EVENTS.say, ({ text }) => { loaded.said.push(text); if (loaded.said.length > MAX_SAID) loaded.said.shift(); note({ event: 'kit:say', text }); });
        bus.on(playKit.KIT_EVENTS.end, ({ won, text }) => {
            // A lose condition already reached stands, even if a timed `win` fires afterwards.
            const lost = playKit.goalProgress(kit, { world: play.world, actor: play.player, score: loaded.score, stock: loaded.runtime?.stock })?.lost;
            finish(loaded, lost ? { won: false, text: lostText(kit, lost) } : { won, text });
            note({ event: 'kit:end', won: loaded.ended.won, text: loaded.ended.text });
        });
        if (kit.start.length) play.engine.effectSystem.apply(runtime.start());
    }

    function welcome(loaded) {
        const lines = [];
        if (loaded.kit.goal?.text) lines.push(`Goal: ${loaded.kit.goal.text}`);
        else if (!loaded.kit.goal) lines.push('No goal: play as long as you like.');
        lines.push(`Verbs here: ${loaded.kit.verbs.map((v) => v.label).join(', ')}. \`look\` shows which thing offers which, and why not yet.`);
        if (loaded.kit.random) lines.push(`Seed ${loaded.seed.value}: ${loaded.seed.how}.${loaded.seed.daily ? '' : ` \`enter ${id} seed ${loaded.seed.value}\` plays this run again; \`enter ${id} seed daily\` is today's shared run.`}`);
        else if (loaded.seed.how) lines.push(`Seed: ${loaded.seed.how}.`);
        if (loaded.kit.moves) lines.push(`This run allows ${loaded.kit.moves} moves (every command but status, help, who, scores and leave is one).`);
        if (loaded.kit.board) lines.push('Best scores: `scores` (ranked by score, then fewer moves). A run goes on the board when it ends.');
        return lines;
    }

    function status(play, loaded) {
        const progress = loaded.playKit.goalProgress(loaded.kit, { world: play.world, actor: play.player, score: loaded.score, stock: loaded.runtime?.stock });
        // A lose condition reached first stands: a later `win` does not undo it.
        if (progress?.lost && !loaded.ended) finish(loaded, { won: false, text: lostText(loaded.kit, progress.lost) });
        const used = loaded.session?.moves ?? 0;
        if (loaded.kit.moves && used >= loaded.kit.moves && !loaded.ended) finish(loaded, { won: false, text: `Out of moves (${loaded.kit.moves}).` });
        const counters = loaded.kit.counters.map((name) => [name, loaded.runtime?.runs[name] ?? 0]);
        const stocks = Object.entries(loaded.kit.stock ?? {}).map(([name, d]) => [name, d.label ?? name, loaded.runtime?.stock[name] ?? d.start]);
        const won = loaded.ended ? loaded.ended.won : progress?.met === true;
        const complete = Boolean(loaded.ended) || progress?.met === true;
        const carrying = play.player.components.inventory?.entries() ?? [];
        const line = [
            title,
            ...(loaded.kit.goal?.score === undefined ? [`score ${loaded.score}`] : []),
            ...counters.map(([name, n]) => `${name} ${n}`),
            ...stocks.map(([, label, v]) => `${label} ${v}`),
            ...(loaded.kit.moves ? [`moves ${Math.min(used, loaded.kit.moves)} / ${loaded.kit.moves}`] : []),
            ...(progress?.parts.length ? [`goal: ${progress.parts.map((p) => `${p.what}${p.met ? ' ✓' : ''}`).join(', ')}`] : []),
            ...(carrying.length ? [`carrying ${carrying.map(([item, n]) => `${item}×${n}`).join(', ')}`] : []),
            ...(loaded.ended ? [loaded.ended.text] : progress?.met ? ['goal reached'] : []),
            ...(loaded.ended && loaded.board?.recorded ? [`board: ${[loaded.board.placed.daily ? `#${loaded.board.placed.daily} today` : null, `#${loaded.board.placed.allTime} all time`].filter(Boolean).join(', ')}`] : []),
            ...(loaded.kit.random ? [loaded.seed.daily ? `daily ${loaded.seed.daily}` : `seed ${loaded.seed.value}`] : []),
            ...(loaded.said.length && !loaded.ended ? [`“${loaded.said.at(-1)}”`] : []),
        ].join(' · ');
        return { line, complete, outcome: { complete, won: complete ? won : null, score: loaded.score, goal: progress ? progress.parts : null, carrying,
            ...(counters.length ? { counters: Object.fromEntries(counters) } : {}),
            ...(stocks.length ? { stock: Object.fromEntries(stocks.map(([name, , v]) => [name, v])) } : {}),   // keyed by stock name; the line shows labels
            ...(loaded.kit.random ? { seed: loaded.seed.value, daily: loaded.seed.daily } : {}),
            ...(loaded.kit.moves ? { moves: { used: Math.min(used, loaded.kit.moves), allowance: loaded.kit.moves } } : {}),
            ...(loaded.board ? { board: loaded.board } : {}) } };
    }

    function viewHeader(_loaded, session) {
        const play = session?.play;
        if (!play) return [];
        const offers = [];
        for (const entity of play.world.allEntities()) {
            if (entity.id === play.player.id) continue;
            const ready = play.engine.interactionSystem.discover(play.player, entity, play.world).filter((a) => a.available && a.id !== 'inspect');
            if (ready.length) offers.push(`${entity.id} (${ready.map((a) => a.label).join('/')})`);
        }
        return offers.length ? [`do <thing> [verb]: ${offers.slice(0, 6).join(' · ')}${offers.length > 6 ? ` · +${offers.length - 6} more (\`look\`)` : ''}`] : [];
    }

    return {
        id, title, summary, area: 'play', kit: true, loungeOnly: true, board: spec.board === true, ...(spec.saved ? { saved: spec.saved } : {}),
        help: [
            summary,
            'A Play Kit game: everything here was made from data. `look` lists each thing and the verbs it offers now (with the reason when not); `do <thing> [verb]` uses one; `wait` lets World time pass.',
        ],
        load, afterStart, welcome, status, viewHeader,
    };
}
