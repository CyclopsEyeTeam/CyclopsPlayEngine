// Goblin Bell Slingshot, as the lounge opens it: the saved map the page loads,
// the same PlayMode, the same held release the page's mouse hold commits.
//
// An agent has no mouse, so it draws the sling by geometry: `aim <bearing>
// <pull>` walks the player to the stance a person stands in to draw the pouch
// that far along that line, and resolves where the hand holds and where the
// pouch settles with the sling's own physics (goblinBellSling.js). THINK — what
// the page draws — is reported as numbers: strain, throw, aiming, landing.
// `release` commits exactly that resolved pouch in a release Intent, as the
// page does; from then on the World owns the stone and the Map's authored
// world moments decide what it means. Nothing here predicts a hit.
import { readFileSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const LOUNGE_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

export const id = 'goblin-bell-slingshot';
export const title = 'Goblin Bell Slingshot';
export const area = 'play';
/** Words a sling creation uses for its targets and its all-rung marker. */
export const WORDS = Object.freeze({ target: 'bell', targets: 'bells', fallen: 'The goblin banner falls!' });
const MAP_PATH = 'src/content/seed/goblin-bell-slingshot.map.json';

/**
 * Load a sling creation over `mapPath` (relative to cyclops-engine/, or to the
 * lounge for lounge-only maps when `loungeMap` is true). The Goblin Bell
 * content, solver and THINK are shared; only the authored map differs.
 */
export async function loadSling({ engineImport, engineRoot }, { mapPath = MAP_PATH, loungeMap = false, words = WORDS } = {}) {
    await engineImport('src/content/entities.js');
    const [content, sling, think, hold, { buildWorldFromMapData, serializeWorld }] = await Promise.all([
        engineImport('src/content/goblinBellContent.js'),
        engineImport('src/content/goblinBellSling.js'),
        engineImport('src/content/goblinBellThink.js'),
        engineImport('src/content/goblinBellHold.js'),
        engineImport('src/content/MapSerializer.js?v=geometry-maps-1'),
    ]);
    const file = isAbsolute(mapPath) ? mapPath : join(loungeMap ? LOUNGE_ROOT : engineRoot, mapPath);
    const authoredMap = JSON.parse(readFileSync(file, 'utf8'));
    const { world: authoredWorld } = buildWorldFromMapData(authoredMap);
    const authoredStones = content.stonesIn({ state: authoredMap.entities.find((entry) => entry.definition === 'goblin-pouch')?.initialState });
    return {
        authoredMap,
        authoredWorld,
        authoredBytes: () => JSON.stringify(serializeWorld(authoredWorld)),
        authoredStones,
        content,
        sling,
        think,
        hold,
        words,
        mapFile: file,
        build: sling.GOBLIN_BELL_BUILD,
    };
}

export const load = (context) => loadSling(context);

/** The page registers this run's held release per PLAY; so does the lounge. */
export function afterStart(play, loaded) {
    loaded.content.registerGoblinBellHeldRelease(play.engine.interactionSystem, play.engine.intentSystem);
}

export const help = [
    'Ring all four goblin bells with as few stones as you can. The first stone wakes the camp: the pit lids over bells 3 and 4 start opening and shutting.',
    '`aim <bearing°> <pull px>` draws the sling: bearing is the throw direction (0° = +x, 90° = up the map, counter-clockwise), pull is how far back the pouch is drawn.',
    'The reply is THINK: strain %, throw distance, aiming angle and the landing point. Adjust and `aim` again, or `release`. `look` lists bells with their bearing and distance from the sling.',
];

const slingIn = (world) => [...world.allEntities()].find((entity) => entity.tags.has('goblin-sling')) ?? null;
const tagged = (world, tag) => [...world.allEntities()].filter((entity) => entity.tags.has(tag));

export function status(play, loaded) {
    const world = play.world;
    const sling = slingIn(world);
    const pouch = tagged(world, 'goblin-pouch')[0];
    const banner = tagged(world, 'goblin-banner')[0];
    const bells = [...world.allEntities()].filter((entity) => entity.type === 'goblin-bell');
    const rung = bells.filter((bell) => bell.state === 'RUNG').length;
    const stones = loaded.content.stonesIn(pouch);
    const inFlight = [...world.allEntities()].some((entity) => entity.type === 'goblin-stone' && entity.state === 'FLYING');
    const used = loaded.authoredStones - stones;
    const words = loaded.words ?? WORDS;
    let line;
    let complete = false;
    if (banner?.state === 'FALLEN') {
        complete = true;
        line = `${words.fallen} All ${bells.length} ${words.targets} rung with ${used} stone${used === 1 ? '' : 's'}${used <= bells.length ? ' — perfect.' : '.'}`;
    } else if (sling?.state === 'FIRING' || inFlight) line = 'Stone in the air…';
    else if (stones === 0) { complete = true; line = `Out of stones — ${bells.length - rung} ${bells.length - rung === 1 ? words.target : words.targets} still hanging.`; }
    else line = `The sling is ready. Stones ${stones} · ${words.targets} ${rung} / ${bells.length}.`;
    return {
        line,
        complete,
        outcome: { complete, bellsRung: rung, bells: bells.length, stonesUsed: used, stonesLeft: stones, bannerFallen: banner?.state === 'FALLEN', build: loaded.build },
    };
}

/** Bearing (degrees, 0 = +x, counter-clockwise with the map's y pointing down) and distance from the sling to a point. */
export function bearingFrom(sling, point) {
    const dx = point.x - sling.position.x;
    const dy = point.y - sling.position.y;
    return { bearing: Math.round(((-Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360), distance: Math.round(Math.hypot(dx, dy)) };
}

// What holds the pouch still at `pouch` with the body at `body` (offsets from
// the sling): the hand pulls exactly against the bands' resultant through the
// grip, and the pointer leads the hand as far as the arm needs to pull that
// hard. null where this arm cannot hold the pouch there. The same statics the
// creation's own validation uses; only exported solver functions are read.
function heldFor(loaded, sling, pouch, body, props) {
    const { resultant, pullStrength } = loaded.content.solveSling(sling, pouch);
    const grip = props.gripStiffness;
    const hand = { x: pouch.x - resultant.x / grip, y: pouch.y - resultant.y / grip };
    if (pullStrength === 0) return { hand, request: { ...hand }, strain: 0 };
    const along = { x: -resultant.x / pullStrength, y: -resultant.y / pullStrength };
    const strength = loaded.sling.armStrength(hand, body, along, props);
    const strain = strength > 0 ? pullStrength / strength : Infinity;
    if (!(strain < 1) || Math.hypot(hand.x - body.x, hand.y - body.y) > props.armReach) return null;
    const lead = (props.armReach * strain) / (1 - strain);
    return { hand, request: { x: hand.x + along.x * lead, y: hand.y + along.y * lead }, strain };
}

/**
 * Draw the sling: walk to the stance for this draw, then resolve the hold.
 * `session` supplies walkTo(point) (an ordinary move Intent, stepped until
 * arrival) so the player really stands there. Returns THINK, or the failure.
 */
export function aim(play, loaded, session, { bearing, pull }) {
    const world = play.world;
    const sling = slingIn(world);
    if (!sling) return { ok: false, failures: ['there is no sling to hold'] };
    if (!Number.isFinite(bearing) || !Number.isFinite(pull) || pull <= 0) return { ok: false, failures: ['aim needs a bearing in degrees and a pull in px greater than 0'] };
    const player = play.player;
    const props = loaded.content.holdProperties(player);
    const reach = props.armReach;
    const theta = (bearing * Math.PI) / 180;
    const direction = { x: Math.cos(theta), y: -Math.sin(theta) };
    const pouch = { x: -direction.x * pull, y: -direction.y * pull };
    const limit = loaded.sling.bandLimit(sling, props);
    if (pull > limit.draw + 1e-9) return { ok: false, failures: [`the bands stretch no further than ${limit.draw.toFixed(1)} px straight back`] };
    // The stance a person stands in to draw this far: a step inside their reach, on the line of the draw.
    const stance = { x: sling.position.x - direction.x * 0.75 * reach, y: sling.position.y - direction.y * 0.75 * reach };
    const walked = session.walkTo(stance);
    const body = { x: player.position.x - sling.position.x, y: player.position.y - sling.position.y };
    if (!walked.arrived) return { ok: false, failures: [`could not stand at (${stance.x.toFixed(1)}, ${stance.y.toFixed(1)}): ${walked.reason}`], stance, body };
    const held = heldFor(loaded, sling, pouch, body, props);
    if (!held) return { ok: false, failures: ['the hand cannot hold the sling drawn that far'], stance, body };
    const thought = loaded.think.considerRelease({ world, player, interactionSystem: play.engine.interactionSystem, held: pouch, hand: held.hand, body, request: held.request });
    if (!thought) {
        const failures = loaded.hold.holdFailures({ world, player, interactionSystem: play.engine.interactionSystem }, loaded.content.solveSling(sling, pouch), { hand: held.hand, pouch });
        return { ok: false, failures: failures.length ? failures : ['letting go now would not release'], stance, body };
    }
    const solution = thought.solution;
    const aimDeg = Math.round(((-Math.atan2(solution.direction.y, solution.direction.x) * 180) / Math.PI + 360) % 360);
    const bells = [...world.allEntities()].filter((entity) => entity.type === 'goblin-bell')
        .map((bell) => ({ id: bell.id, state: bell.state, distanceFromLanding: Math.round(Math.hypot(bell.position.x - thought.landing.x, bell.position.y - thought.landing.y)) }))
        .sort((a, b) => a.distanceFromLanding - b.distanceFromLanding);
    session.aimed = { pouch: { ...pouch }, hand: { ...held.hand } };
    return {
        ok: true,
        think: {
            strainPercent: Math.round(thought.strain * 100),
            throwPx: Math.round(solution.distance),
            aimingDegrees: aimDeg,
            landing: { x: Math.round(thought.landing.x), y: Math.round(thought.landing.y) },
            releasable: solution.releasable,
            nearestBell: bells[0] ?? null,
        },
        stance: { x: Math.round(player.position.x), y: Math.round(player.position.y) },
    };
}

/** Let go: the release Intent the page's hold commits, carrying the resolved pouch and the hand. */
export function release(play, loaded, session) {
    if (!session.aimed) return { ok: false, failures: ['aim first: `aim <bearing> <pull>`'] };
    const sling = slingIn(play.world);
    const { pouch, hand } = session.aimed;
    session.aimed = null;
    play.engine.intentSystem.setIntent(play.player.id, { type: 'interact', targetId: sling.id, interactionId: loaded.content.HELD_RELEASE_INTERACTION, pouch, hand });
    return { ok: true };
}

export const view = { cellW: 16, cellH: 48, showPlayer: true };

export function glyphFor(entity) {
    switch (entity.type) {
        case 'goblin-sling': return 'Y';
        case 'goblin-pouch': return entity.state === 'STONES-0' ? '.' : 'o';
        case 'goblin-bell': return entity.state === 'RUNG' ? '~' : 'Ω';
        case 'goblin-lid': return entity.state === 'SHUT' ? '=' : entity.state === 'BROKEN' ? '.' : '_';
        case 'goblin-drum': return 'D';
        case 'goblin-banner': return entity.state === 'FALLEN' ? '_' : 'F';
        case 'goblin-stone': return '*';
        default: return null;
    }
}

export function labelFor(entity) {
    return String(entity.type).replace(/^goblin-/, '');
}

export function viewHeader(loaded, session) {
    const world = session?.play?.world;
    if (!world) return [];
    const sling = slingIn(world);
    if (!sling) return [];
    const words = loaded.words ?? WORDS;
    const bells = [...world.allEntities()].filter((e) => e.type === 'goblin-bell').map((bell) => {
        const b = bearingFrom(sling, bell.position);
        return `${bell.id} ${b.bearing}° ${b.distance}px (${bell.state.toLowerCase()})`;
    });
    return [
        `${words.targets} from sling: ${bells.join(' · ')}`,
        '`aim <bearing°> <pull px>` draws the sling · `release` lets fly',
    ];
}
