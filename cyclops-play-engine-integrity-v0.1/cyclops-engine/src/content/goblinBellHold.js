// Goblin Bell hold — the mouse as the player's hand on the sling.
//
//   press on the sling  → take hold of its pouch (nothing is spent, created
//                         or armed); the hand keeps the grip it took, so the
//                         pouch never jumps to the pointer
//   drag away from it   → the pointer requests where the hand should go; the
//                         hand follows as far as the player's arm lets it,
//                         from where the player's body stands, and the pouch
//                         yields to the hand against the bands, light near
//                         rest and heavier as they stretch (advanceHold,
//                         goblinBellSling.js)
//   let go              → commit: one release Intent carrying the pouch where
//                         it actually is — never the pointer, never the hand
//
// Three places are kept apart all through a hold: the pointer request (where
// the pointer is, in the World), the reachable hand (where the arm has got the
// hand to) and the resolved pouch (where the grip and the bands let the pouch
// be). Each is read from the one before; none is ever written into another.
//
// Every update first asks whether the hold can still exist where the player
// now stands. When it cannot — the player walked out of reach of the hand, or
// to where the arm would pass through the sling — the grip is lost there and
// then: the hold ends, the pouch snaps home, nothing fires and nothing is
// spent. The player's walking is never stopped or undone for it. Asking for
// more than is possible (the pointer beyond reach, or through the sling) only
// constrains the hand; the pointer stays the player's.
//
// While held, the hold keeps runtime-only state: the hand and the pouch (and
// time below one resolution step). It is not saved, not the World and not
// Intent; STOP, a new run or letting go clears it. The pointer is only ever
// read, and the player's body is only ever read: the hold never moves either.
//
// Before letting go, the player owns the held pull and nothing in the World
// changes; THINK draws what letting go now would request. Letting go is the
// player's commitment; from then on the stone belongs to the World exactly as
// any release. A press that begins on the sling belongs to the sling until it
// ends: it is never also a click-to-walk. A press anywhere else is left to the
// ordinary input (walk, right-click menu).
//
// Too short a pull, out of reach, a lost pointer, Escape, STOP or a new round
// all end the hold without firing.

import { HELD_RELEASE_INTERACTION, gripFailures, holdProperties, releaseRuleFailures, solveSling } from './goblinBellContent.js';
import { HOLD_STATUS, advanceHold, holdPossibility, restingHold } from './goblinBellSling.js';
import { evaluateAll } from '../interaction/RequirementEvaluator.js';

// Where a press takes hold of the sling: on the sling as it is drawn, with the
// same allowance the Play Engine's own click picking gives every drawn entity
// (InputSystem: its drawn half-extent plus 6 px). For the sling, drawn 14 × 30,
// that is 15 + 6 = 21 px from its centre.
const PICK_PADDING = 6;
/** How far from the sling's centre a press still lands on it (World px). */
export function grabReach(sling) {
    const renderable = sling.components?.renderable ?? {};
    const extent = renderable.radius ?? Math.max(renderable.width ?? 0, renderable.height ?? 0) / 2;
    return extent + PICK_PADDING;
}

const slingIn = (world) => [...world.allEntities()].find((entity) => entity.tags.has('goblin-sling')) ?? null;

/**
 * Why a held release could not happen right now ([] when it could): the held
 * release's own requirement (a READY sling), whether the player could be
 * holding `held` from where they stand, and the release rules for a resolved
 * sling when one is given. Taking hold asks the same of the pouch at rest.
 * Read-only.
 */
export function holdFailures({ world, player, interactionSystem }, solution = null, held = null) {
    const sling = world && slingIn(world);
    const release = interactionSystem?.getDefinition(HELD_RELEASE_INTERACTION);
    if (!player || !sling || !release) return ['there is no sling to hold'];
    const ctx = { actor: player, target: sling, world, interaction: release };
    return [...evaluateAll(release.requirements, ctx).failures, ...gripFailures(player, sling, held ?? restingHold()), ...releaseRuleFailures(world, solution)];
}

// What losing the grip says, by why it was lost.
const GRIP_LOST = {
    'out of reach': 'You lost your grip on the sling: it was out of your reach.',
    'through the frame': 'You lost your grip on the sling: your arm cannot reach through it.',
};

function sayWhy(failures, fallback) {
    if (failures.includes('the sling is out of reach')) return 'Walk up to the sling to take hold of it.';
    if (failures.includes('the arm cannot reach through the sling')) return 'Walk round to the near side of the sling to take hold of it.';
    if (failures.includes('pull the sling back further')) return 'Too short a pull, so nothing fired. Drag further back from the sling.';
    if (failures.includes('the hand cannot hold the sling drawn that far')) return 'The sling was drawn further than the hand can hold, so nothing fired.';
    if (failures.includes('the stone pouch is empty')) return 'The pouch is empty.';
    if (failures.includes('every bell has already rung')) return 'Every bell has already rung.';
    return fallback;
}

/**
 * A World point as an offset from the sling's centre, less the grip (where on
 * the pouch the hand took hold, if any): the pointer at `world` asks the hand
 * to hold the pouch at heldAt(...), so taking hold never jumps the pouch.
 */
export function heldAt(sling, world, grip = { x: 0, y: 0 }) {
    return { x: world.x - grip.x - sling.position.x, y: world.y - grip.y - sling.position.y };
}

// The longest stretch of time one update resolves (s): a stalled tab does not
// cost unbounded work, and nothing visible is lost.
const MAX_UPDATE = 2;

/**
 * The page's hold. `clock` (ms) is what the held pull is resolved against —
 * the page uses performance.now; validation passes its own clock.
 */
export function createGoblinBellHold({ canvas, play, onMessage = () => {}, clock = () => performance.now() }) {
    let held = null;        // { pointerId, clientX, clientY, grip, engine, state: { hand, pouch, carry, status, reason }, time }
    let refused = null;     // pointerId of a press on the sling that could not take hold
    let commits = 0;
    let lastRelease = null; // { pouch, at, engine }: the most recent commit, for its presentation
    let lastBreak = null;   // { pouch, at, engine, reason }: the most recent lost grip, for its presentation

    const live = () => play.active && play.world && play.engine;
    const sources = () => ({ world: play.world, player: play.player, interactionSystem: play.engine.interactionSystem });
    const sling = () => slingIn(play.world);
    function worldAt(clientX, clientY) {
        const rect = canvas.getBoundingClientRect();
        const x = ((clientX - rect.left) * canvas.width) / rect.width;
        const y = ((clientY - rect.top) * canvas.height) / rect.height;
        return play.camera.screenToWorld(x, y);
    }
    const onSling = (event) => {
        const at = worldAt(event.clientX, event.clientY);
        const target = sling();
        return !!target && Math.hypot(at.x - target.position.x, at.y - target.position.y) <= grabReach(target);
    };
    function end(reason) {
        if (!held) return;
        const { pointerId } = held;
        held = null;
        canvas.style.cursor = '';
        try { if (canvas.hasPointerCapture?.(pointerId)) canvas.releasePointerCapture(pointerId); } catch { /* already released */ }
        if (reason) onMessage(reason);
    }
    // A hold belongs to the PLAY run it began in; STOP or a new run ends it.
    const current = () => {
        if (held && (!live() || play.engine !== held.engine)) end(null);
        return held;
    };
    // The grip is lost: the hold ends where it was, nothing fires, nothing is spent.
    function loseGrip(reason) {
        lastBreak = { pouch: { ...held.state.pouch }, at: performance.now(), engine: play.engine, reason };
        end(GRIP_LOST[reason] ?? 'You lost your grip on the sling.');
    }

    function onPointerDown(event) {
        if (event.button !== 0 || !live() || !onSling(event)) return;
        event.preventDefault();             // the press belongs to the sling: no click-to-walk, no click release
        end(null);
        const failures = holdFailures(sources());
        if (failures.length) {
            refused = event.pointerId;
            onMessage(sayWhy(failures, 'The sling is not ready yet.'));
            return;
        }
        // The pouch rests at the sling's centre; keep where on it the hand took hold.
        const at = worldAt(event.clientX, event.clientY);
        const rest = sling().position;
        held = { pointerId: event.pointerId, clientX: event.clientX, clientY: event.clientY, grip: { x: at.x - rest.x, y: at.y - rest.y }, engine: play.engine,
            state: { ...restingHold(), status: HOLD_STATUS.VALID, reason: null }, time: clock() };
        canvas.style.cursor = 'grabbing';
        onMessage('');
        try { canvas.setPointerCapture(event.pointerId); } catch { /* not a live pointer; the hold still works */ }
    }
    function onPointerMove(event) {
        if (current() && event.pointerId === held.pointerId) {
            held.clientX = event.clientX;
            held.clientY = event.clientY;
            return;
        }
        if (!held && live()) canvas.style.cursor = onSling(event) && !holdFailures(sources()).length ? 'grab' : '';
    }
    function onPointerUp(event) {
        if (refused === event.pointerId) { refused = null; return; }
        if (!current() || event.pointerId !== held.pointerId) return;
        held.clientX = event.clientX;
        held.clientY = event.clientY;
        // A defence only: every update already lets go of a hold that has become impossible.
        const possible = holdPossibility(sling(), held.state, body(), holdProperties(play.player));
        if (possible.status === HOLD_STATUS.BROKEN) { loseGrip(possible.reason); return; }
        // Commit the sling as it actually is: the pouch where it has yielded to, as last resolved
        // (and drawn) this frame — never the pointer, never the hand.
        const solution = solveSling(sling(), held.state.pouch);
        const hand = { ...held.state.hand };
        const failures = holdFailures(sources(), solution, { hand, pouch: held.state.pouch });
        end(null);
        if (failures.length) {
            onMessage(sayWhy(failures, 'The sling is not ready, so nothing fired.'));
            return;
        }
        commits++;
        onMessage('');
        const pouch = { x: solution.pouch.x, y: solution.pouch.y };
        lastRelease = { pouch, at: performance.now(), engine: play.engine };
        play.engine.intentSystem.setIntent(play.player.id, { type: 'interact', targetId: sling().id, interactionId: HELD_RELEASE_INTERACTION, pouch, hand });
    }
    const abandon = () => end(null);
    const onCancel = (event) => { if (refused === event.pointerId) refused = null; if (held && event.pointerId === held.pointerId) end('The hold was lost, so nothing fired.'); };
    const onKeyDown = (event) => { if (event.code === 'Escape' && current()) end('The hold was cancelled, so nothing fired.'); };

    /** Where the pointer requests the hand right now (the hold's frame: see heldAt), or null. Read-only. */
    function pointerRequest() {
        if (!current()) return null;
        const target = sling();
        return target ? heldAt(target, worldAt(held.clientX, held.clientY), held.grip) : null;
    }

    /** Where the player's body is right now (an offset from the sling's centre), or null. Read-only: the hold never moves the player. */
    function body() {
        if (!current()) return null;
        const target = sling();
        return target && play.player ? heldAt(target, play.player.position) : null;
    }

    /** Where the player's hand has got to (the hold's frame), or null. Read-only. */
    function reachableHand() {
        return current() ? { ...held.state.hand } : null;
    }

    /** Where the pouch actually is (an offset from the sling's centre), or null. Read-only. */
    function resolvedPouch() {
        return current() ? { ...held.state.pouch } : null;
    }

    /**
     * Resolve the held pull up to the clock's now: first whether the hold can
     * still exist where the player stands (if not, the grip is lost now), then
     * the hand following the pointer as far as is possible and the pouch
     * yielding to the hand.
     */
    function update() {
        if (!current()) return null;
        const now = clock();
        const dt = Math.min(MAX_UPDATE, Math.max(0, (now - held.time) / 1000));
        held.time = now;
        const next = advanceHold(sling(), held.state, pointerRequest(), body(), dt, holdProperties(play.player));
        if (next.status === HOLD_STATUS.BROKEN) { loseGrip(next.reason); return null; }
        held.state = next;
        return resolvedPouch();
    }

    /** Where the hand is right now, in canvas pixels (for the presentation's evidence), or null. */
    function pointerOnCanvas() {
        if (!current()) return null;
        const rect = canvas.getBoundingClientRect();
        return { x: ((held.clientX - rect.left) * canvas.width) / rect.width, y: ((held.clientY - rect.top) * canvas.height) / rect.height };
    }

    return {
        attach() {
            canvas.addEventListener('pointerdown', onPointerDown);
            canvas.addEventListener('pointermove', onPointerMove);
            canvas.addEventListener('pointerup', onPointerUp);
            canvas.addEventListener('pointercancel', onCancel);
            canvas.addEventListener('lostpointercapture', onCancel);
            window.addEventListener('keydown', onKeyDown);
        },
        detach() {
            abandon();
            canvas.removeEventListener('pointerdown', onPointerDown);
            canvas.removeEventListener('pointermove', onPointerMove);
            canvas.removeEventListener('pointerup', onPointerUp);
            canvas.removeEventListener('pointercancel', onCancel);
            canvas.removeEventListener('lostpointercapture', onCancel);
            window.removeEventListener('keydown', onKeyDown);
        },
        abandon,
        update,
        pointerRequest,
        reachableHand,
        resolvedPouch,
        body,
        pointerOnCanvas,
        get grip() { return current() ? { ...held.grip } : null; },
        /** VALID or CONSTRAINED while held (and why it is constrained), or null. */
        get status() { return current() ? held.state.status : null; },
        get reason() { return current() ? held.state.reason : null; },
        /** The latest commit of this PLAY run ({ pouch, at }), or null. */
        get lastRelease() { return lastRelease && live() && lastRelease.engine === play.engine ? { pouch: { ...lastRelease.pouch }, at: lastRelease.at } : null; },
        /** The latest lost grip of this PLAY run ({ pouch, at, reason }), or null. Presentation only. */
        get lastBreak() { return lastBreak && live() && lastBreak.engine === play.engine ? { pouch: { ...lastBreak.pouch }, at: lastBreak.at, reason: lastBreak.reason } : null; },
        get holding() { return !!current(); },
        get commits() { return commits; },
    };
}
