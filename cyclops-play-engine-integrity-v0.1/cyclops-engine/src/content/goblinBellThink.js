// Goblin Bell THINK — the sling's physical presentation and the pre-commit
// expression of a release the player is considering.
//
// Everything here is a view of the held sling as it actually is: the pointer's
// request, the hand where the player's arm has got it to, the pouch where it
// has yielded to against the bands (the hold's three places), and that pouch
// resolved by the sling (goblinBellSling.js, via solveSling). THINK never
// computes aim, reach, pull or landing itself.
//
//   the request — where the pointer is (untouched), drawn quietly
//   the strain  — from the hand to the request: near rest they almost
//                 coincide; under load the request runs ahead of a hand that
//                 cannot follow, and the line thickens and warms as the arm
//                 spends more of what it can pull
//   the arm     — from the player's body to the hand, plainer and thicker the
//                 further out the hand reaches: the pointer may go anywhere,
//                 the hand cannot
//   the hand    — where the player's hand actually is
//   the grip    — the hand to the pouch: a short stretch under load
//   the bands   — each from its fork to the pouch, thinner and hotter as its
//                 own tension takes more of what the arm can pull
//   the guide   — more quietly, the dashed line and landing marker: what
//                 letting go now would commit
//
// Without a hold, the line and marker are drawn quieter still for the sling as
// the player's body would hold it, standing behind it (the alternate control).
//
// The hand is drawn where it holds the pouch, and the request where the pointer
// asks that hand to be (the pointer less where on the pouch the hand took
// hold), so the arm drawn is exactly the arm the hold checks. A loaded sling
// turns more slowly than the pointer can sweep: the request then swings round
// ahead of the hand, the bands and the guide, which follow it only as the
// loaded sling yields — the guide always shows where the sling actually is,
// never where the pointer has gone. When the grip is
// lost (the player walked out of reach, or to where the arm would pass through
// the sling), the hand, the arm, the strain and the guide go at once and the
// pouch snaps home with its stone still in it.
//
// Letting go snaps the pouch through the forks. The stone the World releases
// is given a short presentation-only motion so it starts in the pouch and
// converges onto its real flight within SNAP_MS; its World position is never
// touched. The release itself never waits for any of this.
//
// THINK owns nothing. It creates no entity, spends nothing, arms nothing, sets
// no Intent and is never saved. If drawing fails, THINK switches itself off and
// play continues untouched.

import { RELEASE_INTERACTION, bodyHold, bodySettledHold, holdProperties, reachOf, solveSling, stonesIn } from './goblinBellContent.js';
import { holdFailures } from './goblinBellHold.js';
import { aroundSling, holdStrain, holdTurning, slingFrame } from './goblinBellSling.js';

export { RELEASE_INTERACTION };

// The snap: the pouch races back to the forks in SNAP_MS, overshoots through
// them and settles by SNAP_MS + SETTLE_MS.
export const SNAP_MS = 90;
export const SETTLE_MS = 140;
const OVERSHOOT = 0.22;

const slingIn = (world) => [...world.allEntities()].find((entity) => entity.tags.has('goblin-sling')) ?? null;
const pouchIn = (world) => [...world.allEntities()].find((entity) => entity.tags.has('goblin-pouch')) ?? null;
const atSling = (sling, offset) => ({ x: sling.position.x + offset.x, y: sling.position.y + offset.y });

/** The sling's two forks in the World (the solver's own frame geometry). */
export function forksOf(sling) {
    return slingFrame(sling).forks.map((fork) => atSling(sling, fork));
}

/** How far back the pouch still is, as a share of where it was let go, `ms` after letting go (1 → 0, then a small overshoot through the forks). */
export function snapShare(ms) {
    if (ms <= 0) return 1;
    if (ms < SNAP_MS) return (1 - ms / SNAP_MS) ** 2;
    if (ms < SNAP_MS + SETTLE_MS) {
        const u = (ms - SNAP_MS) / SETTLE_MS;
        return -OVERSHOOT * Math.sin(Math.PI * u) * (1 - u);
    }
    return 0;
}

/**
 * The stone's departure motion for a release from `pouch` (its offset from the
 * sling): a presentation offset that starts at the pouch and converges to
 * zero, onto the stone's own World flight, by SNAP_MS.
 */
export function departureClip(pouch) {
    const steps = [0, 0.25, 0.5, 0.75, 1];
    const track = (axis) => ({ property: axis === 'x' ? 'offsetX' : 'offsetY', keyframes: steps.map((u) => ({ t: u * SNAP_MS, value: pouch[axis] * (1 - u) ** 2 })) });
    return { id: 'goblin-bell-stone-departure', duration: SNAP_MS, loop: false, tracks: [track('x'), track('y')] };
}

// One band's share of the strain: drawn straight, each band takes half the pull the arm is holding.
const bandLoad = (band, solution, strain) => (solution.pullStrength > 0 ? Math.min(1, (2 * band.tension * strain) / solution.pullStrength) : 0);

/**
 * The release the player is considering, or null when letting go now would
 * not release. `held` is where a mouse hold's pouch has actually yielded to (an
 * offset from the sling), `hand` and `body` where its hand and the player's
 * body are (offsets from the sling); without a hold, it is the body's settled
 * hold.
 * `strain` is how much of what the arm can pull, where the hand is, the bands
 * take. Read-only.
 */
export function considerRelease({ world, player, interactionSystem, held = null, hand = null, body = null, request = null }) {
    const sling = world && slingIn(world);
    if (!player || !sling) return null;
    let solution;
    let strain;
    if (held) {
        solution = solveSling(sling, held);
        if (holdFailures({ world, player, interactionSystem }, solution, hand ? { hand, pouch: held } : null).length) return null;
        strain = hand && body ? holdStrain(sling, { hand, pouch: held }, body, holdProperties(player), request) : solution.effort;
    } else {
        const release = interactionSystem?.getDefinition(RELEASE_INTERACTION);
        if (!release || !interactionSystem.checkFullyValid(release, player, sling, world).ok) return null;
        const settled = bodySettledHold(player, sling);
        solution = solveSling(sling, settled.pouch);
        strain = holdStrain(sling, settled, bodyHold(player, sling), holdProperties(player), bodyHold(player, sling));
    }
    return Object.freeze({
        held: !!held,
        slingId: sling.id,
        origin: Object.freeze({ x: sling.position.x, y: sling.position.y }),
        solution,
        landing: Object.freeze({ ...solution.landing }),
        strain,
    });
}

const SHADE = 'rgba(16, 22, 13, 0.6)';
const CREAM = '255, 246, 214';
const mix = (a, b, t) => Math.round(a + (b - a) * t);

function stroke(ctx, from, to, width, style, under = SHADE, dash = []) {
    ctx.setLineDash(dash);
    for (const [lineWidth, colour] of under ? [[width + 2.2, under], [width, style]] : [[width, style]]) {
        ctx.lineWidth = lineWidth;
        ctx.strokeStyle = colour;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
    }
    ctx.setLineDash([]);
}
function ring(ctx, at, radius, style, width, dash = []) {
    ctx.setLineDash(dash);
    ctx.lineWidth = width;
    ctx.strokeStyle = style;
    ctx.beginPath();
    ctx.arc(at.x, at.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
}
function disc(ctx, at, radius, fill, edge = SHADE) {
    ctx.fillStyle = fill;
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(at.x, at.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
}

// The sling itself: while held, the arm from the body to the hand and the
// strain from the hand to the pointer's request; the grip, the two bands (each
// showing its own tension), the forks, the pouch and its stone.
function drawRig(ctx, camera, { forks, pouch, bands, held, loaded, hand, request, body, reach, strain }) {
    const zoom = camera.zoom ?? 1;
    const t = Math.min(1, strain);
    bands.forEach((band, i) => {
        stroke(ctx, forks[i], pouch, 3 - 1.6 * band.load, `rgb(${mix(150, 238, band.load)}, ${mix(112, 104, band.load)}, ${mix(72, 48, band.load)})`);
    });
    for (const fork of forks) disc(ctx, fork, 3, '#8a6a3f');
    if (held) {
        // The arm: the hand attached to the body, plainer the further out it reaches.
        stroke(ctx, body, hand, 1.5 + 2 * reach, `rgba(236, 206, 160, ${0.3 + 0.55 * reach})`, `rgba(16, 22, 13, ${0.2 + 0.3 * reach})`);
        stroke(ctx, hand, pouch, 1.5, `rgba(${CREAM}, 0.55)`, null);
        // The request ahead of the hand: how hard the arm is working right now.
        const lead = Math.hypot(request.x - hand.x, request.y - hand.y);
        if (lead > 0.5) {
            stroke(ctx, hand, request, 1 + 2 * t, `rgba(${mix(220, 255, t)}, ${mix(214, 120, t)}, ${mix(180, 70, t)}, ${Math.min(0.9, 0.25 + lead / 40)})`, 'rgba(16, 22, 13, 0.35)');
            ring(ctx, request, 3.5, `rgba(${CREAM}, ${Math.min(0.6, 0.15 + lead / 60)})`, 1.2);
        }
    }
    disc(ctx, pouch, 7 * Math.max(zoom, 0.5), '#6b4a2e');
    if (loaded) disc(ctx, pouch, 4.5 * Math.max(zoom, 0.5), '#c9c3b6', 'rgba(16, 22, 13, 0.4)');
    // The hand, warming as it strains.
    if (held) disc(ctx, hand, 4.5 - t, `rgb(${mix(236, 255, t)}, ${mix(206, 150, t)}, ${mix(160, 96, t)})`, 'rgba(16, 22, 13, 0.7)');
}

// The request: from the sling to the landing point, and the landing marker — secondary to the rig.
function drawRequest(ctx, camera, thought) {
    const origin = camera.worldToScreen(thought.origin.x, thought.origin.y);
    const landing = camera.worldToScreen(thought.landing.x, thought.landing.y);
    const strain = Math.min(1, thought.strain);
    const confidence = thought.held ? strain : 0.35 * strain;   // the standing guide stays quiet
    ctx.save();
    ctx.lineCap = 'round';
    stroke(ctx, origin, landing, 1.5, `rgba(${CREAM}, ${0.18 + 0.6 * confidence})`, `rgba(16, 22, 13, ${0.2 + 0.3 * confidence})`, [7, 7]);
    ring(ctx, landing, 7, `rgba(16, 22, 13, ${0.3 + 0.3 * confidence})`, 3.5);
    ring(ctx, landing, 7, `rgba(${CREAM}, ${0.35 + 0.6 * confidence})`, 1.5);
    ctx.fillStyle = `rgba(${CREAM}, ${0.35 + 0.6 * confidence})`;
    ctx.beginPath();
    ctx.arc(landing.x, landing.y, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

/**
 * THINK for one PlayMode, drawn on `overlay` (a canvas laid over the range).
 * `hold` (optional) is the page's mouse hold. Call draw() once per frame,
 * after the World has been rendered for that frame; it reads the PlayMode's
 * current World, camera and hold each time.
 */
export function createGoblinBellThink({ overlay, play, hold = null }) {
    const ctx = overlay.getContext('2d');
    let current = null;
    let holding = false;
    let frame = null;
    let failure = null;
    let boundEngine = null;
    let unbind = null;
    let bindings = 0;
    let departedAt = null;            // the release whose stone has been given its departure

    // When this run's World spawns the stone of a held release, start its
    // departure from the pouch. Runs inside the engine's step, so it must
    // never throw and never touch the World.
    function onSpawned({ entityId }) {
        try {
            const release = hold?.lastRelease;
            const stone = play.world?.getEntity(entityId);
            if (!release || !stone || stone.type !== 'goblin-stone' || release.at === departedAt || performance.now() - release.at > SNAP_MS) return;
            departedAt = release.at;
            play.presentation.playMotion(stone.id, departureClip(release.pouch), { slot: 'transient', startedAt: release.at });
        } catch (error) {
            console.warn('Goblin Bell THINK: the stone departs without its pouch motion.', error);
        }
    }
    function bindRun() {
        if (play.engine === boundEngine) return;
        unbind?.();
        unbind = null;
        boundEngine = play.engine;
        if (boundEngine && hold) {
            unbind = boundEngine.eventBus.on('entity:spawned', onSpawned);
            bindings++;
        }
    }

    const clear = () => {
        current = null;
        holding = false;
        frame = null;
        try { ctx.clearRect(0, 0, overlay.width, overlay.height); } catch { /* nothing to clear onto */ }
    };
    return {
        draw() {
            if (failure) return null;
            try {
                ctx.clearRect(0, 0, overlay.width, overlay.height);
                current = null;
                holding = false;
                frame = null;
                if (!play.active) { bindRun(); return null; }
                bindRun();
                const world = play.world;
                const camera = play.camera;
                const sling = slingIn(world);
                if (!sling) return null;
                const held = hold?.resolvedPouch() ?? null;      // where the pouch has yielded to
                const handAt = hold?.reachableHand() ?? null;    // where the arm has got the hand to
                const request = hold?.pointerRequest() ?? null;  // where the pointer asks the hand to be
                const bodyAt = hold?.body() ?? null;             // where the player stands
                current = considerRelease({ world, player: play.player, interactionSystem: play.engine.interactionSystem, held, hand: handAt, body: bodyAt, request });
                holding = !!held;

                // The pouch, bands and tension are all the resolved sling: held where the hand holds it;
                // otherwise resting at the centre — or, just after letting go or losing the grip,
                // snapping back through the forks.
                const release = hold?.lastRelease ?? null;
                const lost = hold?.lastBreak ?? null;
                const snapping = [release && { ...release, fired: true }, lost && { ...lost, fired: false }].filter(Boolean).sort((a, b) => b.at - a.at)[0] ?? null;
                const sinceSnap = snapping ? performance.now() - snapping.at : Infinity;
                let state = 'rest';
                let pose = { x: 0, y: 0 };
                if (held) { state = 'held'; pose = held; }
                else if (sinceSnap < SNAP_MS + SETTLE_MS) {
                    const share = snapShare(sinceSnap);
                    state = snapping.fired ? 'snap' : 'grip-lost';
                    pose = { x: snapping.pouch.x * share, y: snapping.pouch.y * share };
                }
                const solution = state === 'held' && current ? current.solution : solveSling(sling, pose);
                const strain = current?.strain ?? (held && handAt && bodyAt ? holdStrain(sling, { hand: handAt, pouch: held }, bodyAt, holdProperties(play.player), request) : 0);
                const pouchWorld = atSling(sling, solution.pouch);
                const forkWorld = forksOf(sling);
                // The hand where it holds the pouch, the request where the pointer asks it to be, the body where the player stands.
                const placed = (offset) => offset && atSling(sling, offset);
                const places = { hand: placed(handAt), request: placed(request), body: placed(bodyAt) };
                const reach = held && handAt && bodyAt ? Math.hypot(handAt.x - bodyAt.x, handAt.y - bodyAt.y) / reachOf(play.player) : 0;
                // How the loaded sling turns: which way the request, the hand and the pouch lie around the sling, and how freely it yields.
                const turning = held && handAt && bodyAt && request ? (() => {
                    const { yield: yields, armSpare, bandSpare } = holdTurning(sling, { hand: handAt, pouch: held }, bodyAt, holdProperties(play.player));
                    const bearings = { request: aroundSling(request), hand: aroundSling(handAt), pouch: aroundSling(held) };
                    return Object.freeze({ ...bearings, delta: ((bearings.request - bearings.pouch + 540) % 360) - 180, yield: yields, armSpare, bandSpare });
                })() : null;
                const toScreen = (point) => point && camera.worldToScreen(point.x, point.y);
                const pouch = toScreen(pouchWorld);
                const loaded = state !== 'snap' && sling.state === 'READY' && stonesIn(pouchIn(world)) > 0;
                const forks = forkWorld.map(toScreen);
                const bands = solution.bands.map((band, i) => ({ from: forks[i], to: pouch, tension: band.tension, load: bandLoad(band, solution, strain) }));
                ctx.save();
                ctx.lineCap = 'round';
                drawRig(ctx, camera, { forks, pouch, bands, held: !!held, loaded, hand: toScreen(places.hand), request: toScreen(places.request), body: toScreen(places.body), reach, strain });
                ctx.restore();
                if (current) drawRequest(ctx, camera, current);
                frame = Object.freeze({
                    camera: { x: camera.x, y: camera.y, zoom: camera.zoom ?? 1 },
                    state,
                    status: hold?.status ?? null,
                    reason: hold?.reason ?? null,
                    held: held && { ...held },
                    hand: handAt && { ...handAt },
                    request: request && { ...request },
                    body: bodyAt && { ...bodyAt },
                    lead: held && request && handAt ? Math.hypot(request.x - handAt.x, request.y - handAt.y) : 0,
                    gap: held && request ? Math.hypot(request.x - held.x, request.y - held.y) : 0,
                    reach,
                    strain,
                    turning,
                    solution,
                    pouch: { world: pouchWorld, screen: pouch },
                    places: Object.fromEntries(Object.entries(places).map(([name, world]) => [name, world && { world, screen: toScreen(world) }])),
                    forks: forkWorld.map((world, i) => ({ world, screen: forks[i] })),
                    bands,
                    pointer: hold?.pointerOnCanvas() ?? null,
                    loaded,
                    landing: current ? { world: current.landing, screen: camera.worldToScreen(current.landing.x, current.landing.y) } : null,
                });
                return current;
            } catch (error) {
                failure = error;
                unbind?.();
                clear();
                console.warn('Goblin Bell THINK switched off; play continues without the aiming guide.', error);
                return null;
            }
        },
        clear,
        /** This run's presentation evidence from the last draw (read-only), or null. */
        get frame() { return frame; },
        get current() { return current; },
        get holding() { return holding; },
        get failure() { return failure; },
        get bindings() { return bindings; },
    };
}
