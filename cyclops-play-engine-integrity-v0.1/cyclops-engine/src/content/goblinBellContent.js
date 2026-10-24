// Goblin Bell Slingshot — content for a small top-down slingshot creation.
//
// The player owns the held sling and the release: where the pouch is held
// (by the mouse hand, or by the body standing behind the sling) is resolved by
// the sling itself — its bands, their pull and the stored energy — and the
// release is an ordinary Interaction. At release the stone becomes a world
// body that owns its own planar destination, fixed by that resolution. What happens when its Movement ends — ARRIVED or BLOCKED — is decided
// by the Map's authored world-moment definitions (R3 V1), against the World
// as it is then. Nothing here predicts a hit, rings a bell or returns the
// sling: content only spawns the stone and arms its two alternative moments.
//
// The visible lob is presentation (an arc envelope over Depth elevation);
// World truth stays flat. No physics, velocity, gravity or wind exists here.

import { createEntity } from '../world/Entity.js';
import { registerEntityDefinition } from './ContentRegistry.js';
import { registerAudioAsset, registerAudioDefinition } from '../audio/AudioRegistry.js';
import { HOLD_STATUS, holdPossibility, resolveSling, settleHold } from './goblinBellSling.js';

export const GOBLIN_BELL = Object.freeze({
    // The sling's, the stone's and the player's authored physical properties, read by goblinBellSling.js.
    // One scale: the player is drawn 20 px across and reaches two of its body lengths (40 px); the
    // sling is drawn 14 × 30 (one and a half body lengths tall), its forks 28 px apart, each band
    // 14 px long at rest — and the bands give out where the player's own arm can still draw them.
    bandMaxStretch: 3,      // the longest a band can be, over its resting length (dimensionless): 42 px, so fully stretched straight back the pouch is 39.6 px behind the frame — about one of the player's reaches
    bandStiffness: 19,      // band tension per px of extension: fully stretched straight back, the two bands pull with half the hand's strength
    stoneMass: 0.153,       // the stone the bands throw: fully stretched, they throw it to the hilltop's far edge (353 px), the field's strongest shot
    handStrength: 2000,     // the hardest the player's hand can pull (drawing in towards the body)
    reachInBodyLengths: 2,  // how far the player's hand reaches from its centre, in its own body lengths (dimensionless: the reach in px is derived from the drawn body, see reachOf)
    handSpeed: 2500,        // how fast the hand moves when nothing resists it (px/s)
    gripStiffness: 200,     // how much harder the grip pulls the pouch for each px the hand is ahead of it: under the hand's full strength it gives 10 px, half the player's drawn width
    stoneRadius: 5,         // the stone's size: a release must at least carry it clear of the sling's frame
    flightSeconds: 0.8,     // every stone takes the same time aloft (speed = distance / time)
    stonePrefix: 'stone-',
    landedMoment: 'stone-lands',
    blockedMoment: 'stone-blocked',
    wakeMoment: 'range-wake',
});

const STONES_STATE = /^STONES-(\d+)$/;
export const stonesIn = (pouch) => Number(STONES_STATE.exec(pouch?.state ?? '')?.[1] ?? 0);
const firstTagged = (world, tag) => [...world.allEntities()].find((entity) => entity.tags.has(tag)) ?? null;

// ---- appearance ----------------------------------------------------------

const define = (id, label, tags, components, state) => registerEntityDefinition({
    id, label, category: 'entity',
    create: (position, entityId) => createEntity({ id: entityId, type: id, position, state, tags: ['inspectable', ...tags], components: structuredClone(components) }),
});

define('goblin-sling', 'Goblin Bell sling', ['goblin-sling'], {
    renderable: { shape: 'rect', width: 14, height: 30, color: '#c9a46a', colorByState: { READY: '#d8b273', FIRING: '#6e5434' }, castsShadow: true },
    presentation: { responses: {
        depthPlacement: { visual: { depth: 3 } },
        stateChanged: { durationMs: 220, visual: { scale: 1.25, audio: 'goblin-sling-twang' } },
    } },
}, 'READY');

define('goblin-pouch', 'Goblin Bell stone pouch', ['goblin-pouch'], {
    renderable: { shape: 'circle', radius: 9, color: '#8f8a7e', colorByState: { 'STONES-0': '#3d3a35' }, castsShadow: true },
    presentation: { responses: { stateChanged: { durationMs: 200, visual: { scale: 0.8 } } } },
}, 'STONES-5');

define('goblin-bell', 'Goblin bell', ['goblin-bell'], {
    renderable: { shape: 'circle', radius: 11, color: '#f2c14e', colorByState: { HUNG: '#f2c14e', RUNG: '#7d5a3a' }, castsShadow: true },
    presentation: { responses: {
        depthPlacement: { visual: { depth: 2 } },
        stateChanged: { durationMs: 650, visual: { shake: 7, scale: 1.35, particles: 'goblin-bell-sparks', audio: 'goblin-bell-clang' } },
    } },
}, 'HUNG');

define('goblin-lid', 'Goblin bell-pit lid', ['goblin-lid'], {
    renderable: { shape: 'rect', width: 30, height: 30, color: '#6b4a2b',
        colorByState: { OPEN: 'rgba(120,82,44,0.30)', SHUT: '#6b4a2b', BROKEN: 'rgba(90,62,34,0.12)' } },
    presentation: { responses: {
        depthPlacement: { visual: { depth: 3 } },
        stateChanged: { durationMs: 180, visual: { scale: 1.08 } },
    } },
}, 'OPEN');

define('goblin-drum', 'Goblin war drum', ['goblin-drum'], {
    renderable: { shape: 'circle', radius: 15, color: '#5b3b2a', colorByState: { SILENT: '#5b3b2a', BEATING: '#a5452e' }, castsShadow: true },
    presentation: { responses: {
        stateChanged: { durationMs: 700, visual: { shake: 6, scale: 1.2, audio: 'goblin-drum-boom' } },
    } },
}, 'SILENT');

define('goblin-banner', 'Goblin banner', ['goblin-banner'], {
    renderable: { shape: 'rect', width: 14, height: 36, color: '#3f8f4f', colorByState: { RAISED: '#3f8f4f', FALLEN: '#f0d27b' } },
    presentation: { responses: {
        stateChanged: { durationMs: 900, visual: {
            scale: 1.5, particles: 'goblin-victory', audio: 'goblin-bell-clang',
            lightFlash: { colorInfluence: 'daylight', base: 'yellow', intensity: 0.8, durationMs: 600, envelopeShape: 'decay' },
        } },
    } },
}, 'RAISED');

const stoneComponents = (target, speed) => ({
    renderable: { shape: 'circle', radius: GOBLIN_BELL.stoneRadius, color: '#c9c3b6', castsShadow: true },
    // Body-owned planar destination, fixed at release (R3 V1 opt-in).
    movement: { speed, target, arrivalRadius: 2, announcesOutcome: true },
    presentation: { responses: {
        depthPlacement: { visual: { depth: 4 } },
        // The apparent lob: one rise-and-fall over exactly the flight time.
        stateChanged: { durationMs: GOBLIN_BELL.flightSeconds * 1000, envelopeShape: 'arc', visual: {
            elevation: 46, particles: 'goblin-stone-dust', audio: 'tree-impact',
        } },
    } },
});
// Registered so a runtime snapshot reloads a stone honestly: inert, no destination.
registerEntityDefinition({
    id: 'goblin-stone', label: 'Goblin Bell stone', category: 'entity',
    create: (position, id) => createEntity({ id, type: 'goblin-stone', position, state: 'LANDED', tags: ['goblin-stone'], components: stoneComponents(null, 0) }),
});

// ---- sound (code-authored content, the same way audioSeed.js authors its own) ----

function makeBuffer(audioContext, seconds, fill) {
    const length = Math.max(1, Math.floor(seconds * audioContext.sampleRate));
    const buffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = fill(i / audioContext.sampleRate, i / length);
    return buffer;
}
registerAudioAsset({ id: 'goblin-bell-clang-01', label: 'Goblin bell clang', generate: (ctx) => makeBuffer(ctx, 1.1, (t, f) =>
    (Math.sin(2 * Math.PI * 880 * t) * 0.55 + Math.sin(2 * Math.PI * 1320 * t) * 0.3 + Math.sin(2 * Math.PI * 2093 * t) * 0.15) * Math.exp(-4.5 * f) * 0.8) });
registerAudioAsset({ id: 'goblin-sling-twang-01', label: 'Goblin sling twang', generate: (ctx) => makeBuffer(ctx, 0.22, (t, f) =>
    Math.sin(2 * Math.PI * (330 - 160 * f) * t) * Math.exp(-7 * f) * 0.7) });
registerAudioAsset({ id: 'goblin-drum-boom-01', label: 'Goblin drum boom', generate: (ctx) => makeBuffer(ctx, 0.7, (t, f) =>
    Math.sin(2 * Math.PI * (95 - 45 * f) * t) * Math.exp(-5 * f) * 0.95) });
registerAudioDefinition({ id: 'goblin-bell-clang', label: 'Goblin bell clang', asset: ['goblin-bell-clang-01'], bus: 'sfx', space: 'world',
    volume: 0.8, pitchVariation: [0.97, 1.04], priority: 7, maxVoices: 3, retriggerMs: 80, distance: { inner: 80, outer: 520 } });
registerAudioDefinition({ id: 'goblin-sling-twang', label: 'Goblin sling twang', asset: ['goblin-sling-twang-01'], bus: 'sfx', space: 'world',
    volume: 0.6, priority: 6, maxVoices: 2, retriggerMs: 60, distance: { inner: 60, outer: 420 } });
registerAudioDefinition({ id: 'goblin-drum-boom', label: 'Goblin drum boom', asset: ['goblin-drum-boom-01'], bus: 'sfx', space: 'world',
    volume: 0.85, priority: 6, maxVoices: 1, retriggerMs: 200, distance: { inner: 120, outer: 600 } });

// ---- the release: the player's last act before the World owns the shot ----
//
// The player pulls the sling's pouch — with the mouse hand, or by standing
// behind the sling with their body — through their own arm: the hand reaches
// only as far as the body allows, and the pouch yields to it against the bands
// over time (goblinBellSling.js). The sling then resolves the pouch where it
// actually is: the stretched bands, their resultant pull, the stored energy and
// the landing it would request. Both releases commit that resolved pouch;
// nothing else computes a shot.

export const RELEASE_INTERACTION = 'goblin-bell:release';
export const HELD_RELEASE_INTERACTION = 'goblin-bell:release-held';

/** The sling resolved with its pouch at `pouch` (an offset from the sling's centre). */
export function solveSling(sling, pouch) {
    return resolveSling(sling, pouch, GOBLIN_BELL);
}

// ---- the player's digital body: what is drawn, and what it can reach ------
//
// The player is drawn as a circle (its renderable). Its digital body is that
// circle: a centre (its position) and an extent (the drawn radius). Its hand
// reaches `reachInBodyLengths` of its own body lengths (diameters) from its
// centre — so the reach is always in the same World pixels as the body, the
// sling and the field, and grows or shrinks with the drawn body. Nothing here
// is a skeleton or an anatomy system: a centre, an extent and a reach.

/** The player's drawn body: { radius, diameter } in World px, from its renderable (as the renderer draws it). */
export function bodyOf(actor) {
    const renderable = actor?.components?.renderable ?? {};
    const radius = renderable.radius ?? (renderable.width != null || renderable.height != null ? Math.max(renderable.width ?? 0, renderable.height ?? 0) / 2 : 0);
    return { radius, diameter: 2 * radius };
}

/** How far the player's hand reaches from its centre (World px): its own body lengths, times reachInBodyLengths. */
export function reachOf(actor) {
    return bodyOf(actor).diameter * GOBLIN_BELL.reachInBodyLengths;
}

/** The sling's and this player's properties for a hold: the authored ones, with the reach derived from the player's body. */
export function holdProperties(actor) {
    return { ...GOBLIN_BELL, armReach: reachOf(actor) };
}

/** Where the player's body is: an offset from the sling's centre. */
export function bodyHold(actor, sling) {
    return { x: actor.position.x - sling.position.x, y: actor.position.y - sling.position.y };
}

/** The body's hold, settled: standing behind the sling, the hand draws the pouch in towards the body until it stops yielding ({ hand, pouch }). */
export function bodySettledHold(actor, sling) {
    const body = bodyHold(actor, sling);
    return settleHold(sling, body, body, holdProperties(actor));
}

/** Where the body's settled hold leaves the pouch (an offset from the sling's centre). */
export function bodyPouch(actor, sling) {
    return bodySettledHold(actor, sling).pouch;
}

/** The release's own rules for a resolved sling, besides its READY sling and reach requirements. */
export function releaseRuleFailures(world, solution) {
    const failures = [];
    if (stonesIn(firstTagged(world, 'goblin-pouch')) <= 0) failures.push('the stone pouch is empty');
    if (firstTagged(world, 'goblin-banner')?.state === 'FALLEN') failures.push('every bell has already rung');
    if (solution && !solution.releasable) failures.push('pull the sling back further');
    // A held pouch is one the hand can hold: the bands pull no harder than the hand can.
    if (solution && solution.effort > 1.001) failures.push('the hand cannot hold the sling drawn that far');
    return failures;
}

const finitePoint = (p) => (p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: p.x, y: p.y } : null);

/**
 * The held state a hold committed, carried by the release Intent itself: the
 * pouch (the shot) and the hand holding it (whether that grip could exist);
 * null when it carries none.
 */
export function heldStateOf(intent) {
    if (intent?.type !== 'interact' || intent.interactionId !== HELD_RELEASE_INTERACTION) return null;
    const pouch = finitePoint(intent.pouch);
    const hand = finitePoint(intent.hand);
    return pouch && hand ? { pouch, hand } : null;
}

/** Why the player could not be holding `held` (offsets from the sling's centre) where they stand now ([] when they could). */
export function gripFailures(actor, sling, held) {
    const possible = holdPossibility(sling, held, bodyHold(actor, sling), holdProperties(actor));
    if (possible.status !== HOLD_STATUS.BROKEN) return [];
    return [possible.reason === 'out of reach' ? 'the sling is out of reach' : 'the arm cannot reach through the sling'];
}

const availability = (failures) => (failures.length ? { ok: false, failures } : { ok: true, failures: [] });

function releaseEffects({ target: sling, world }, solution) {
    const pouch = firstTagged(world, 'goblin-pouch');
    const drum = firstTagged(world, 'goblin-drum');
    // The landing point is fixed now, by the resolved sling. The outcome is not.
    const { landing, speed } = solution;
    let n = 1;
    while (world.getEntity(`${GOBLIN_BELL.stonePrefix}${n}`)) n++;
    const id = `${GOBLIN_BELL.stonePrefix}${n}`;
    const origin = { x: sling.position.x, y: sling.position.y };
    return [
        { type: 'changeEntityState', targetId: sling.id, state: 'FIRING' },
        { type: 'changeEntityState', targetId: pouch.id, state: `STONES-${stonesIn(pouch) - 1}` },
        { type: 'spawnEntity', factory: () => createEntity({ id, type: 'goblin-stone', position: origin, state: 'NOCKED', tags: ['goblin-stone'], components: stoneComponents({ ...landing }, speed) }) },
        { type: 'changeEntityState', targetId: id, state: 'FLYING' },
        { type: 'armWorldMoment', momentId: GOBLIN_BELL.landedMoment, subjectId: id, on: 'ARRIVED', cause: 'release' },
        { type: 'armWorldMoment', momentId: GOBLIN_BELL.blockedMoment, subjectId: id, on: 'BLOCKED', cause: 'release' },
        // The first stone wakes the goblin camp; the authored wake moment
        // decides what waking means.
        ...(drum?.state === 'SILENT' ? [{ type: 'armWorldMoment', momentId: GOBLIN_BELL.wakeMoment, subjectId: drum.id, after: 0.05, cause: 'first-stone' }] : []),
    ];
}

// The body's release is a hold like any other: the player's arm drawing the pouch in to their body
// from where they stand, through the same arm, bands and possibility as the mouse hold. It has no
// range of its own, so the engine never walks the player towards the sling for it — an approach
// would choose where the player stands, and so how hard the sling is drawn. Out of the player's
// reach it is simply unavailable: walk up to the sling first.
const RELEASE_REQUIREMENTS = Object.freeze([{ type: 'targetStateIn', states: ['READY'] }]);

export function registerGoblinBellInteractions(interactionSystem) {
    // The body's settled hold, or null where the body cannot hold the sling from where it stands.
    const solved = ({ actor, target }) => {
        const settled = bodySettledHold(actor, target);
        return settled.status === HOLD_STATUS.BROKEN ? null : solveSling(target, settled.pouch);
    };
    interactionSystem.register({
        id: RELEASE_INTERACTION,
        label: 'Release',
        targetTags: ['goblin-sling'],
        requirements: RELEASE_REQUIREMENTS,
        range: Infinity,
        duration: 0,
        priority: 10,
        getAvailability: (ctx) => {
            const solution = solved(ctx);
            return availability([...(!solution ? ['the sling is out of reach'] : []), ...releaseRuleFailures(ctx.world, solution)]);
        },
        getLabel: ({ world }) => `Release (${stonesIn(firstTagged(world, 'goblin-pouch'))} stones left)`,
        getEffects: (ctx) => releaseEffects(ctx, solved(ctx)),
    });
}

/**
 * The release a mouse hold commits, for one Engine. The held state travels in
 * the player's release Intent (`{ ..., pouch, hand }`), so it is read from
 * that Engine's IntentSystem and the pouch is resolved by the same sling;
 * everything else is the release above. It is requested only by the page's
 * hold gesture: its target tag matches no entity, so it never appears in a
 * menu or as a click default.
 *
 * Whether the player can hold the sling from where they stand is the hold's
 * own possibility (goblinBellSling.js), not a distance to the sling: the hold
 * breaks the moment it becomes impossible. So this release has no range of its
 * own (the engine must never walk the player towards the sling for it); it
 * re-checks that possibility only as a defence.
 */
export const HELD_RELEASE_REQUIREMENTS = Object.freeze([{ type: 'targetStateIn', states: ['READY'] }]);

export function registerGoblinBellHeldRelease(interactionSystem, intentSystem) {
    const heldBy = ({ actor }) => heldStateOf(intentSystem.getIntent(actor.id));
    const solved = (ctx) => {
        const held = heldBy(ctx);
        return held ? solveSling(ctx.target, held.pouch) : null;
    };
    interactionSystem.register({
        id: HELD_RELEASE_INTERACTION,
        label: 'Let go',
        targetTags: ['goblin-bell-held-release'],
        requirements: HELD_RELEASE_REQUIREMENTS,
        range: Infinity,
        duration: 0,
        priority: 0,
        getAvailability: (ctx) => {
            const held = heldBy(ctx);
            const solution = solved(ctx);
            return availability(solution ? [...gripFailures(ctx.actor, ctx.target, held), ...releaseRuleFailures(ctx.world, solution)] : ['take hold of the sling and drag it back']);
        },
        getEffects: (ctx) => releaseEffects(ctx, solved(ctx)),
    });
}
