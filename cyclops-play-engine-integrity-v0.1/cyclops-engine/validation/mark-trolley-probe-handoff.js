import {
    createMarkTrolleyProbeHandoffMapData,
    PROBE_HANDOFF_SCENE_ID,
    PROBE_HANDOFF_NETWORK_ID,
    PROBE_HANDOFF_POSITIONS,
    PROBE_HANDOFF_EVENTS,
    PROBE_HANDOFF_MOVE_IDS,
    PROBE_HANDOFF_CLIPS,
    PROBE_HANDOFF_PRESSURE,
} from '../src/content/seed/markTrolleyProbeHandoffVignette.js?v=mark-trolley-probe-handoff-v1-1';
import {
    createReciprocalToolServiceMapData,
    RECIPROCAL_TOOL_CORE_ID,
    getReciprocalToolPartIds,
} from '../src/content/seed/reciprocalToolServiceVignette.js?v=mark-trolley-probe-handoff-v1-1';
import {
    DRAWPLAYER_CORE_ID,
    DRAWPLAYER_RIGHT_HAND_ID,
} from '../src/content/seed/drawplayerMarkIIIWorldVignette.js?v=9';
import {
    ALIGNMENT_FIXTURE_LIGHT_ID,
} from '../src/content/seed/drawplayerTwoHandAlignmentVignette.js?v=direct-control-workshop-v1-1';
import {
    DOWNSTREAM_PARTICIPANT_CORE_ID,
    DOWNSTREAM_TARGET_LENS_ID,
} from '../src/content/seed/installedBeamDownstreamTaskVignette.js?v=direct-control-workshop-v1-1';

const resultEl = document.getElementById('result');
const lines = [];
let checks = 0;
let failures = 0;
const check = (condition, message) => {
    checks++;
    lines.push(`${condition ? '[PASS]' : '[FAIL]'} ${message}`);
    if (!condition) failures++;
};
const near = (actual, expected, epsilon = 0.5) => Math.abs(actual - expected) <= epsilon;
const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
const frame = (win) => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    win.requestAnimationFrame(finish);
    win.setTimeout(finish, 60);
});

async function bootMap() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?mark-trolley-probe-handoff-validation=${Date.now()}`;
    document.body.appendChild(iframe);
    await new Promise((resolve, reject) => {
        iframe.addEventListener('load', resolve, { once: true });
        setTimeout(() => reject(new Error('Cyclops Map did not load')), 6000);
    });
    for (let i = 0; i < 120 && !iframe.contentWindow.__cyclopsMap; i++) await delay(iframe.contentWindow, 20);
    return iframe;
}

function startPlay(doc) { doc.querySelector('#map-header .cyclops-map-btn--play').click(); }
function stopPlay(doc) { doc.querySelector('#map-header .cyclops-map-btn--stop').click(); }

function entityScreen(play, entityId) {
    play.camera.follow(play.player.position, 1 / 60);
    const entity = play.world.getEntity(entityId);
    const state = play.presentation.getState(entity, play.canvas.ownerDocument.defaultView.performance.now());
    return play.camera.worldToScreen(
        entity.position.x + (state.offsetX ?? 0),
        entity.position.y + (state.offsetY ?? 0) - (state.elevation ?? 0),
    );
}

function pressEntity(play, entityId, button = 0) {
    const screen = entityScreen(play, entityId);
    const rect = play.canvas.getBoundingClientRect();
    play.canvas.dispatchEvent(new play.canvas.ownerDocument.defaultView.MouseEvent('mousedown', {
        clientX: rect.left + screen.x,
        clientY: rect.top + screen.y,
        button,
        bubbles: true,
        cancelable: true,
    }));
}

function focusEntityWithoutAction(play, entityId) {
    pressEntity(play, entityId, 2);
    play.contextMenu.hide();
    tick(play);
}

function tick(play, dt = 1 / 60) {
    const now = play.canvas.ownerDocument.defaultView.performance.now();
    play.engine.update(dt);
    play.spatial.update(now);
    play.presentation.update(now);
    play.moveNetwork.update(now);
    play.moveInteraction.update();
    play.manaic.update(now);
    play.light.update(now);
    play.particles.update(now);
    play.reflection.update(now);
    play.scene.update(now);
}

function chooseRole(play, entityId, roleId) {
    const target = play.world.getEntity(entityId);
    const discovered = play.engine.interactionSystem.discover(play.player, target, play.world);
    const index = discovered.findIndex((entry) => entry.id === `move-control:${roleId}`);
    if (index < 0) throw new Error(`Role ${roleId} is not discoverable on ${entityId}`);
    pressEntity(play, entityId, 2);
    const buttons = [...play.contextMenu.el.querySelectorAll('.cyclops-context-menu__item')];
    buttons[index]?.click();
    tick(play);
    return play.moveNetwork.currentMoveId;
}

function setProgress(play, fraction) {
    const now = play.canvas.ownerDocument.defaultView.performance.now();
    for (const slots of play.presentation._motion.values()) {
        for (const entry of Object.values(slots)) {
            if (!entry?.clip?.loop && !Number.isFinite(entry.pausedAtMs)) {
                entry.startedAt = now - entry.clip.duration * fraction;
            }
        }
    }
    tick(play);
}

function finishCurrentPerformance(play) {
    const now = play.canvas.ownerDocument.defaultView.performance.now();
    for (const slots of play.presentation._motion.values()) {
        for (const entry of Object.values(slots)) {
            if (!entry?.clip?.loop && !Number.isFinite(entry.pausedAtMs)) {
                entry.startedAt = now - Math.max(2, entry.clip.duration + 2);
            }
        }
    }
    tick(play);
    play.moveInteraction.update(true);
}

function position(play, entityId) {
    const value = play.world.getEntity(entityId).position;
    return { x: value.x, y: value.y };
}

function presented(play, entityId) {
    const value = play.spatial.inspect(entityId, { slot: 'transient' }).presentedPosition;
    return { x: value.x, y: value.y };
}

function moved(a, b, epsilon = 0.5) {
    return Math.abs(a.x - b.x) > epsilon || Math.abs(a.y - b.y) > epsilon;
}

async function freshPlay(api, doc, win) {
    if (api.playMode.active) {
        stopPlay(doc);
        await frame(win);
    }
    startPlay(doc);
    await frame(win);
    const play = api.playMode;
    play.loop.stop();
    tick(play);
    return play;
}

function relationships(play, partIds) {
    return play.spatial.getActiveTranslationFollows()
        .filter((entry) => partIds.includes(entry.followerId));
}

function hasSingleCarrier(play, partIds, carrierId) {
    const active = relationships(play, partIds);
    return active.length === partIds.length && active.every((entry) => entry.carrierId === carrierId)
        && new Set(active.map((entry) => entry.carrierId)).size === 1;
}

function completePreparation(play, id) {
    chooseRole(play, DRAWPLAYER_CORE_ID, 'probe-handoff-mark-travel');
    finishCurrentPerformance(play);
    chooseRole(play, ALIGNMENT_FIXTURE_LIGHT_ID, 'probe-handoff-zone-a');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'probe-handoff-probe-acquire');
    finishCurrentPerformance(play);
    return play.moveNetwork.currentMoveId === id.markAcquire;
}

function finishFirstHandoff(play, id) {
    chooseRole(play, DRAWPLAYER_CORE_ID, 'probe-handoff-mark-hand');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'probe-handoff-trolley-control');
    finishCurrentPerformance(play);
    return play.moveNetwork.currentMoveId === id.trolleyAccept;
}

function finishTrolleyUseAndReturn(play, id) {
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'probe-handoff-trolley-control');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_TARGET_LENS_ID, 'probe-handoff-zone-b');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'probe-handoff-trolley-control');
    finishCurrentPerformance(play);
    return play.moveNetwork.currentMoveId === id.trolleyReturn;
}

function finishReturnHandoffAndRelease(play, id) {
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'probe-handoff-trolley-control');
    finishCurrentPerformance(play);
    chooseRole(play, DRAWPLAYER_CORE_ID, 'probe-handoff-mark-hand');
    finishCurrentPerformance(play);
    chooseRole(play, DRAWPLAYER_CORE_ID, 'probe-handoff-mark-travel');
    finishCurrentPerformance(play);
    chooseRole(play, DRAWPLAYER_CORE_ID, 'probe-handoff-mark-hand');
    finishCurrentPerformance(play);
    return play.moveNetwork.currentMoveId === id.markFinalRelease;
}

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const markII = await fetch('../src/content/seed/drawplayer-mark-ii.map.json').then((response) => response.json());
    const parent = createReciprocalToolServiceMapData(markII);
    const map = createMarkTrolleyProbeHandoffMapData(markII);
    const network = map.moveNetworkDefinition;
    const id = PROBE_HANDOFF_MOVE_IDS;
    const toolIds = getReciprocalToolPartIds();

    check(map.sceneId === PROBE_HANDOFF_SCENE_ID && network.id === PROBE_HANDOFF_NETWORK_ID,
        'one Scene and finite Move Network identify participant cooperation');
    check(map.entities.length === parent.entities.length && map.compounds.length === parent.compounds.length,
        'the exact reciprocal 64-entry place and its existing compounds are reused without additions');
    check(toolIds.every((entityId) => map.entities.filter((entry) => entry.id === entityId).length === 1),
        'the existing service probe retains one exact three-entity identity');
    check(network.moves.length === 25 && network.links.length === 31 && network.routes.length === 3,
        '25 Moves, 31 links and three routes keep cooperation finite and explicit');
    check(network.directControl.roles.length === 6,
        'six physical-world roles expose Mark, right hand, trolley, probe and service targets without a trade UI');
    check(Object.values(PROBE_HANDOFF_CLIPS).every((clipId) => map.motionClips.some((clip) => clip.id === clipId
        || clip.id.startsWith(`${clipId}-`))),
    'rendezvous, handoff, carry, use, return and final release are ordinary authored Motion');
    check(network.links.some((link) => link.from === id.markOffer && link.to === id.trolleyAccept)
        && network.links.some((link) => link.from === id.markOffer && link.to === id.markReacquire)
        && network.links.some((link) => link.from === id.trolleyOffer && link.to === id.markAccept),
    'explicit release/accept and abandoned-transfer recovery are finite authored alternatives');
    check(map.sceneDefinition.bindings.find((binding) => binding.event === PROBE_HANDOFF_EVENTS.markOffer)?.responses
        .some((response) => response.effect === 'release-translation-follow')
        && map.sceneDefinition.bindings.find((binding) => binding.event === PROBE_HANDOFF_EVENTS.trolleyAccept)?.responses
            .some((response) => response.effect === 'establish-translation-follow'
                && response.carrierId === DOWNSTREAM_PARTICIPANT_CORE_ID),
    'Scene explicitly releases the old carrier before a later input establishes the trolley');
    check(map.sceneDefinition.bindings.find((binding) => binding.event === PROBE_HANDOFF_EVENTS.trolleyOffer)?.responses
        .some((response) => response.effect === 'release-translation-follow')
        && map.sceneDefinition.bindings.find((binding) => binding.event === PROBE_HANDOFF_EVENTS.markAccept)?.responses
            .some((response) => response.effect === 'establish-translation-follow'
                && response.carrierId === DRAWPLAYER_RIGHT_HAND_ID),
    'return handoff uses the same truthful release-then-establish sequence in reverse');
    check(!map.entities.some((entry) => entry.components?.inventory || entry.components?.ownership
        || entry.components?.cooperation || entry.components?.transfer || entry.components?.offer
        || entry.components?.capability || entry.components?.task || entry.components?.socket
        || entry.components?.equipment || entry.components?.ai),
    'no inventory, ownership, cooperation, transfer, offer, capability, task, socket, equipment or AI truth was added');
    check(PROBE_HANDOFF_PRESSURE.explicitParticipantHandoff.startsWith('SUFFICIENT')
        && PROBE_HANDOFF_PRESSURE.transferTransactionSemantics.startsWith('NOT EARNED')
        && PROBE_HANDOFF_PRESSURE.dualMultipleCarrier.startsWith('NOT EARNED'),
    'the creation classifies direct handoff sufficient without transaction or multiple-carrier promotion');

    const iframe = await bootMap();
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    const api = win.__cyclopsMap;
    api.loadMap(structuredClone(map));
    await frame(win);
    const authoredBytes = JSON.stringify(api.serializeCurrent());
    api.loadMap(JSON.parse(authoredBytes));
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        `participant-cooperation authoring survives save/reload byte-identically [${authoredBytes.length} bytes]`);

    // Run 1: Mark first, explicit handoff, trolley use, return handoff, release.
    let play = await freshPlay(api, doc, win);
    const authoredProbe = position(play, RECIPROCAL_TOOL_CORE_ID);
    const identity = toolIds.map((entityId) => play.world.getEntity(entityId));
    check(completePreparation(play, id),
        'Run 1: Mark III approaches, services Zone A and explicitly acquires the real probe');
    check(hasSingleCarrier(play, toolIds, DRAWPLAYER_RIGHT_HAND_ID),
        'Run 1: all probe parts follow only the genuine Mark III right hand');
    check(chooseRole(play, DRAWPLAYER_CORE_ID, 'probe-handoff-mark-travel') === id.markRendezvousFirst,
        'Run 1: human input starts Mark III walking with the probe to rendezvous');
    const probeBeforeMarkTravel = presented(play, RECIPROCAL_TOOL_CORE_ID);
    setProgress(play, 0.5);
    check(moved(presented(play, RECIPROCAL_TOOL_CORE_ID), probeBeforeMarkTravel),
        'the same probe visibly travels with Mark III rather than changing representation');
    finishCurrentPerformance(play);
    const beforeEarlyOffer = play.moveNetwork.currentMoveId;
    chooseRole(play, DRAWPLAYER_CORE_ID, 'probe-handoff-mark-hand');
    check(play.moveNetwork.currentMoveId === beforeEarlyOffer,
        'Mark III cannot hand off before the independently controlled trolley arrives');
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'probe-handoff-trolley-control') === id.trolleyRendezvousAfterMark,
        'Run 1: explicit control switch sends the ordinary trolley to the shared handoff area');
    finishCurrentPerformance(play);
    const markAtRendezvous = presented(play, DRAWPLAYER_CORE_ID);
    const trolleyAtRendezvous = presented(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    check(near(markAtRendezvous.x, PROBE_HANDOFF_POSITIONS.markRendezvous.x)
        && near(trolleyAtRendezvous.x, PROBE_HANDOFF_POSITIONS.trolleyRendezvous.x),
    `both independently moved participants genuinely occupy the readable rendezvous area [Mark ${markAtRendezvous.x.toFixed(1)}, trolley ${trolleyAtRendezvous.x.toFixed(1)}]`);
    const probeBeforeRelease = presented(play, RECIPROCAL_TOOL_CORE_ID);
    const offerResult = chooseRole(play, DRAWPLAYER_CORE_ID, 'probe-handoff-mark-hand');
    check(offerResult === id.markOffer,
        `Run 1: a deliberate right-hand input releases the probe for transfer [${offerResult}; ${play.moveNetwork.currentPhase}]`);
    check(relationships(play, toolIds).length === 0
        && near(presented(play, RECIPROCAL_TOOL_CORE_ID).x, probeBeforeRelease.x, 0.8)
        && near(presented(play, RECIPROCAL_TOOL_CORE_ID).y, probeBeforeRelease.y, 0.8),
    'old carrier release leaves stable World truth with no teleport or stale hand relation');
    const releasedWorld = position(play, RECIPROCAL_TOOL_CORE_ID);
    finishCurrentPerformance(play);
    focusEntityWithoutAction(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    check(relationships(play, toolIds).length === 0,
        'switching focus to the trolley neither accepts nor moves the waiting probe');
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'probe-handoff-trolley-control') === id.trolleyAccept,
        'Run 1: a second deliberate input makes the trolley accept the waiting probe');
    check(hasSingleCarrier(play, toolIds, DOWNSTREAM_PARTICIPANT_CORE_ID)
        && near(position(play, RECIPROCAL_TOOL_CORE_ID).x, releasedWorld.x, 0.8),
    'new carrier establishes from stable truth; one and only one carrier exists');
    const attemptedDual = play.spatial.establishTranslationFollow(toolIds, {
        carrierId: DRAWPLAYER_RIGHT_HAND_ID,
        slot: 'transient',
        nowMs: win.performance.now(),
        cause: 'validation-second-carrier-attempt',
    });
    check(attemptedDual === null && hasSingleCarrier(play, toolIds, DOWNSTREAM_PARTICIPANT_CORE_ID),
        'Spatial Commit refuses a simultaneous second carrier and preserves the trolley relationship');
    finishCurrentPerformance(play);
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'probe-handoff-trolley-control') === id.trolleyCarryToB,
        'Run 1: direct trolley control carries the same probe toward existing Zone B');
    const earlyUse = play.moveNetwork.currentMoveId;
    chooseRole(play, DOWNSTREAM_TARGET_LENS_ID, 'probe-handoff-zone-b');
    check(play.moveNetwork.currentMoveId === earlyUse,
        'probe use rejects until trolley and probe genuinely arrive');
    finishCurrentPerformance(play);
    check(chooseRole(play, DOWNSTREAM_TARGET_LENS_ID, 'probe-handoff-zone-b') === id.trolleyUseB,
        'Run 1: explicit trolley use triggers the existing Zone B service path');
    check(hasSingleCarrier(play, toolIds, DOWNSTREAM_PARTICIPANT_CORE_ID)
        && play.presentation.getActiveMotion(RECIPROCAL_TOOL_CORE_ID, 'transient')?.clip?.id === PROBE_HANDOFF_CLIPS.use,
    'ordinary Scene/Manaic response occurs while the same probe remains with the trolley for return');
    finishCurrentPerformance(play);
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'probe-handoff-trolley-control') === id.trolleyReturn,
        'Run 1: trolley explicitly returns the same probe to the rendezvous');
    finishCurrentPerformance(play);
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'probe-handoff-trolley-control') === id.trolleyOffer,
        'Run 1: trolley explicitly releases the probe back to stable World truth');
    check(relationships(play, toolIds).length === 0,
        'return release clears the trolley carrier before Mark III can accept');
    finishCurrentPerformance(play);
    check(chooseRole(play, DRAWPLAYER_CORE_ID, 'probe-handoff-mark-hand') === id.markAccept
        && hasSingleCarrier(play, toolIds, DRAWPLAYER_RIGHT_HAND_ID),
    'Run 1: Mark III explicitly accepts the returned probe with the same right-hand relation');
    finishCurrentPerformance(play);
    check(chooseRole(play, DRAWPLAYER_CORE_ID, 'probe-handoff-mark-travel') === id.markCarryAway,
        'Run 1: Mark III can move away carrying the returned identity');
    finishCurrentPerformance(play);
    check(chooseRole(play, DRAWPLAYER_CORE_ID, 'probe-handoff-mark-hand') === id.markFinalRelease,
        'Run 1: final release is a separate deliberate human action');
    finishCurrentPerformance(play);
    const finalProbe = presented(play, RECIPROCAL_TOOL_CORE_ID);
    check(relationships(play, toolIds).length === 0,
        'final release leaves no stale Mark or trolley relationship');
    chooseRole(play, DRAWPLAYER_CORE_ID, 'probe-handoff-mark-travel');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'probe-handoff-trolley-control');
    setProgress(play, 0.7);
    const markIndependent = presented(play, DRAWPLAYER_CORE_ID);
    const trolleyIndependent = presented(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    const probeIndependent = presented(play, RECIPROCAL_TOOL_CORE_ID);
    check(moved(markIndependent, PROBE_HANDOFF_POSITIONS.markRelease)
        && moved(trolleyIndependent, PROBE_HANDOFF_POSITIONS.trolleyRendezvous)
        && near(probeIndependent.x, finalProbe.x, 2)
        && near(probeIndependent.y, finalProbe.y, 2),
    `after release both participants move independently while the probe stays put [Mark ${markIndependent.x.toFixed(1)}, trolley ${trolleyIndependent.x.toFixed(1)}, probe ${probeIndependent.x.toFixed(1)}/${probeIndependent.y.toFixed(1)} vs ${finalProbe.x.toFixed(1)}/${finalProbe.y.toFixed(1)}]`);
    check(identity.every((entity, index) => play.world.getEntity(toolIds[index]) === entity),
        'acquire, two transfers, use and release preserve one continuous probe identity');
    finishCurrentPerformance(play);

    // Run 2: trolley reaches rendezvous first, then Mark arrives with the probe.
    play = await freshPlay(api, doc, win);
    check(completePreparation(play, id), 'Run 2: the same explicit acquisition path restarts cleanly');
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'probe-handoff-trolley-control') === id.trolleyRendezvousFirst,
        'Run 2: the human chooses the alternate participant order and moves trolley first');
    finishCurrentPerformance(play);
    const waitingProbe = presented(play, RECIPROCAL_TOOL_CORE_ID);
    check(hasSingleCarrier(play, toolIds, DRAWPLAYER_RIGHT_HAND_ID),
        'moving the trolley first does not silently transfer the probe away from Mark III');
    check(chooseRole(play, DRAWPLAYER_CORE_ID, 'probe-handoff-mark-travel') === id.markRendezvousAfterTrolley,
        'Run 2: Mark III later carries the probe to the waiting trolley');
    setProgress(play, 0.55);
    check(moved(presented(play, RECIPROCAL_TOOL_CORE_ID), waitingProbe),
        'alternate order still expresses physical Mark-plus-probe travel');
    finishCurrentPerformance(play);
    check(finishFirstHandoff(play, id) && hasSingleCarrier(play, toolIds, DOWNSTREAM_PARTICIPANT_CORE_ID),
        'Run 2: the same explicit sequential Mark-to-trolley handoff succeeds');
    check(finishTrolleyUseAndReturn(play, id),
        'Run 2: trolley carries, uses and returns the same probe through real world responses');
    check(finishReturnHandoffAndRelease(play, id) && relationships(play, toolIds).length === 0,
        'Run 2: return handoff and final release remain coherent in the alternate ordering');

    // Run 3: interrupt approach and trolley carry; abandon and recover transfer.
    play = await freshPlay(api, doc, win);
    completePreparation(play, id);
    chooseRole(play, DRAWPLAYER_CORE_ID, 'probe-handoff-mark-travel');
    setProgress(play, 0.42);
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'probe-handoff-trolley-control') === id.trolleyRendezvousDuringMark,
        'Run 3: switching participants interrupts Mark III before rendezvous');
    const approachInterruptCommit = play.spatial.getRecent(5).findLast((entry) =>
        entry.type === 'spatial.committed' && entry.cause === PROBE_HANDOFF_EVENTS.trolleyRendezvous);
    const committedHand = approachInterruptCommit?.entities.find(({ entityId }) => entityId === DRAWPLAYER_RIGHT_HAND_ID);
    const committedProbe = approachInterruptCommit?.entities.find(({ entityId }) => entityId === RECIPROCAL_TOOL_CORE_ID);
    const probeWorld = position(play, RECIPROCAL_TOOL_CORE_ID);
    const probePresented = presented(play, RECIPROCAL_TOOL_CORE_ID);
    check(committedHand && committedProbe && approachInterruptCommit.paused
        && near(probeWorld.x, committedProbe.to.x, 0.001)
        && near(probeWorld.y, committedProbe.to.y, 0.001)
        && near(probePresented.x, probeWorld.x, 0.001)
        && near(probePresented.y, probeWorld.y, 0.001)
        && near(committedHand.delta.x, committedProbe.delta.x, 0.001)
        && near(committedHand.delta.y, committedProbe.delta.y, 0.001)
        && hasSingleCarrier(play, toolIds, DRAWPLAYER_RIGHT_HAND_ID),
    'interruption commits Mark and probe together while retaining the truthful right-hand carrier');
    finishCurrentPerformance(play);
    check(chooseRole(play, DRAWPLAYER_CORE_ID, 'probe-handoff-mark-travel') === id.markRendezvousResume,
        'Run 3: returning to Mark III resumes the same authored rendezvous playhead');
    finishCurrentPerformance(play);
    chooseRole(play, DRAWPLAYER_CORE_ID, 'probe-handoff-mark-hand');
    finishCurrentPerformance(play);
    const waitingReleased = position(play, RECIPROCAL_TOOL_CORE_ID);
    check(relationships(play, toolIds).length === 0,
        'Run 3: interruption after old-carrier release is a truthful uncarried world state');
    check(chooseRole(play, DRAWPLAYER_CORE_ID, 'probe-handoff-mark-hand') === id.markReacquire,
        'Run 3: the player can abort the first transfer and explicitly reacquire with Mark III');
    check(hasSingleCarrier(play, toolIds, DRAWPLAYER_RIGHT_HAND_ID)
        && near(position(play, RECIPROCAL_TOOL_CORE_ID).x, waitingReleased.x, 0.8),
    'aborted transfer recovers from current World truth without a reset or clone');
    finishCurrentPerformance(play);
    check(chooseRole(play, DRAWPLAYER_CORE_ID, 'probe-handoff-mark-hand') === id.markReoffer,
        'Run 3: Mark III deliberately re-releases the same probe');
    finishCurrentPerformance(play);
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'probe-handoff-trolley-control') === id.trolleyAccept,
        'Run 3: trolley accepts only after the recovered re-offer completes');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'probe-handoff-trolley-control');
    setProgress(play, 0.45);
    const beforeCarryInterrupt = presented(play, RECIPROCAL_TOOL_CORE_ID);
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'probe-handoff-trolley-control') === id.trolleyCarryInterrupt,
        'Run 3: trolley carry may be interrupted under direct control');
    const committedCarryProbe = position(play, RECIPROCAL_TOOL_CORE_ID);
    const carryCommit = [...play.spatial.getRecent(24)].reverse()
        .find((entry) => entry.type === 'spatial.committed'
            && entry.entities?.some((entity) => entity.entityId === DOWNSTREAM_PARTICIPANT_CORE_ID)
            && entry.entities?.some((entity) => entity.entityId === RECIPROCAL_TOOL_CORE_ID));
    const carrierDelta = carryCommit?.entities.find((entity) => entity.entityId === DOWNSTREAM_PARTICIPANT_CORE_ID)?.delta;
    const probeDelta = carryCommit?.entities.find((entity) => entity.entityId === RECIPROCAL_TOOL_CORE_ID)?.delta;
    check(near(committedCarryProbe.x, beforeCarryInterrupt.x, 5)
        && near(committedCarryProbe.y, beforeCarryInterrupt.y, 5)
        && carrierDelta && probeDelta
        && near(carrierDelta.x, probeDelta.x, 0.1) && near(carrierDelta.y, probeDelta.y, 0.1)
        && hasSingleCarrier(play, toolIds, DOWNSTREAM_PARTICIPANT_CORE_ID),
    `trolley interruption commits participant and probe together without releasing or double-displacing [${committedCarryProbe.x.toFixed(1)}/${committedCarryProbe.y.toFixed(1)} vs ${beforeCarryInterrupt.x.toFixed(1)}/${beforeCarryInterrupt.y.toFixed(1)}]`);
    finishCurrentPerformance(play);
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'probe-handoff-trolley-control') === id.trolleyCarryResume,
        'Run 3: trolley resumes the same carry playhead');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_TARGET_LENS_ID, 'probe-handoff-zone-b');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'probe-handoff-trolley-control');
    finishCurrentPerformance(play);
    check(finishReturnHandoffAndRelease(play, id),
        'Run 3: interrupted and aborted paths recover through use, return, handoff and final release');

    // Run 4: stale/invalid transfer requests and repeated control focus remain harmless.
    play = await freshPlay(api, doc, win);
    const idle = play.moveNetwork.currentMoveId;
    chooseRole(play, DRAWPLAYER_CORE_ID, 'probe-handoff-mark-hand');
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'probe-handoff-trolley-control');
    check(play.moveNetwork.currentMoveId === idle,
        'Run 4: handoff and trolley requests reject before the authored acquisition path');
    completePreparation(play, id);
    const acquired = play.moveNetwork.currentMoveId;
    chooseRole(play, DRAWPLAYER_CORE_ID, 'probe-handoff-mark-hand');
    check(play.moveNetwork.currentMoveId === acquired,
        'Run 4: a premature handoff request rejects while participants are apart');
    focusEntityWithoutAction(play, DRAWPLAYER_CORE_ID);
    focusEntityWithoutAction(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    focusEntityWithoutAction(play, DRAWPLAYER_CORE_ID);
    check(play.moveNetwork.currentMoveId === acquired && hasSingleCarrier(play, toolIds, DRAWPLAYER_RIGHT_HAND_ID),
        'repeated participant focus changes neither advance Motion nor transfer the probe');
    chooseRole(play, DRAWPLAYER_CORE_ID, 'probe-handoff-mark-travel');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'probe-handoff-trolley-control');
    finishCurrentPerformance(play);
    finishFirstHandoff(play, id);
    const trolleyCarrierMove = play.moveNetwork.currentMoveId;
    chooseRole(play, DRAWPLAYER_CORE_ID, 'probe-handoff-mark-hand');
    chooseRole(play, DOWNSTREAM_TARGET_LENS_ID, 'probe-handoff-zone-b');
    check(play.moveNetwork.currentMoveId === trolleyCarrierMove
        && hasSingleCarrier(play, toolIds, DOWNSTREAM_PARTICIPANT_CORE_ID),
    'stale Mark acceptance and too-early use reject without disturbing the trolley carrier');
    finishTrolleyUseAndReturn(play, id);
    finishReturnHandoffAndRelease(play, id);
    check(relationships(play, toolIds).length === 0,
        'Run 4: invalid requests still recover to a clean final release');

    const sceneEvents = play.scene.getRecentEvents(24);
    check(sceneEvents.some((entry) => entry.event === PROBE_HANDOFF_EVENTS.markOffer)
        && sceneEvents.some((entry) => entry.event === PROBE_HANDOFF_EVENTS.trolleyAccept)
        && sceneEvents.some((entry) => entry.event === PROBE_HANDOFF_EVENTS.trolleyUseB)
        && sceneEvents.some((entry) => entry.event === PROBE_HANDOFF_EVENTS.markFinalRelease),
    'Scene provenance preserves release, accept, use, return and final release meaning');
    check(play.spatial.getRecent(24).some((entry) => entry.type === 'spatial.translationFollowReleased')
        && play.spatial.getRecent(24).some((entry) => entry.type === 'spatial.translationFollowEstablished')
        && play.moveInteraction.history.some((entry) => entry.type === 'direct-control.rejected'),
    'Spatial and Interaction provenance expose carrier changes and rejected human requests');
    check(play.moveInteraction.history.length <= 24 && play.moveNetwork.history.length <= 24
        && sceneEvents.length <= 24 && play.spatial.getRecent(99).length <= 24,
    'Interaction, Move, Scene and Spatial histories remain bounded');
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'rendezvous, relationships, use, position, transfer and interruption never enter authored MapData');

    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'STOP restores the complete cooperation creation byte-identically');
    play = await freshPlay(api, doc, win);
    check(play.moveNetwork.currentMoveId === 'idle'
        && relationships(play, toolIds).length === 0
        && play.spatial.getRecent(99).length === 0,
    'restart contains no stale transfer, carrier, current Move, commit or provenance');
    check(toolIds.every((entityId) => near(position(play, entityId).x,
        map.entities.find((entry) => entry.id === entityId).position.x)
        && near(position(play, entityId).y, map.entities.find((entry) => entry.id === entityId).position.y))
        && near(position(play, RECIPROCAL_TOOL_CORE_ID).x, authoredProbe.x),
    'restart restores the same probe to its authored dock and both participants to authored truth');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'repeated PLAY/STOP leaves the saved cooperation creation exact');

    if (persist) api.saveToLocalStorage();
    else iframe.remove();
    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__markTrolleyProbeHandoff = { map, frame: iframe };
}

run().catch((error) => {
    failures++;
    lines.push(`[ERROR] ${error.stack ?? error.message}`);
    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
});
