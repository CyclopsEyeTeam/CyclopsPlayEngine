import {
    createOpenRouteCancellationMapData,
    OPEN_ROUTE_CANCELLATION_SCENE_ID,
    OPEN_ROUTE_CANCELLATION_NETWORK_ID,
    OPEN_ROUTE_CANCELLATION_MOVE_IDS,
    OPEN_ROUTE_CANCELLATION_PRESSURE,
} from '../src/content/seed/openRouteCancellationVignette.js?v=2';
import {
    createSeparatedSideReadinessWithdrawalMapData,
    SEPARATED_READINESS_WITHDRAWAL_EVENTS,
    SEPARATED_READINESS_WITHDRAWAL_CLIPS,
} from '../src/content/seed/separatedSideReadinessWithdrawalVignette.js?v=open-route-cancellation-v1-1';
import {
    SEPARATED_SIDE_RECOVERY_EVENTS,
    SEPARATED_SIDE_RECOVERY_MOVE_IDS,
} from '../src/content/seed/separatedSideCooperativeRecoveryVignette.js?v=open-route-cancellation-v1-1';
import {
    COOPERATIVE_ACCESS_REVERSAL_EVENTS,
    COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS,
    COOPERATIVE_ACCESS_REVERSAL_CLIPS,
} from '../src/content/seed/cooperativeAccessReversalVignette.js?v=open-route-cancellation-v1-1';
import { COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS } from '../src/content/seed/cooperativeConsequenceUseVignette.js?v=open-route-cancellation-v1-1';
import {
    COOPERATIVE_CALIBRATION_MOVE_IDS,
    COOPERATIVE_CALIBRATION_CLIPS,
} from '../src/content/seed/cooperativeCalibrationVignette.js?v=open-route-cancellation-v1-1';
import {
    RECIPROCAL_TOOL_CORE_ID,
    getReciprocalToolPartIds,
} from '../src/content/seed/reciprocalToolServiceVignette.js?v=mark-trolley-probe-handoff-v1-1';
import { DRAWPLAYER_CORE_ID, DRAWPLAYER_RIGHT_HAND_ID } from '../src/content/seed/drawplayerMarkIIIWorldVignette.js?v=9';
import { ALIGNMENT_FIXTURE_LIGHT_ID } from '../src/content/seed/drawplayerTwoHandAlignmentVignette.js?v=direct-control-workshop-v1-1';
import {
    DOWNSTREAM_PARTICIPANT_CORE_ID,
    DOWNSTREAM_TARGET_CORE_ID,
    DOWNSTREAM_TARGET_LENS_ID,
    getDownstreamTargetPartIds,
} from '../src/content/seed/installedBeamDownstreamTaskVignette.js?v=open-route-cancellation-v1-1';
import {
    BEAM_MACHINE_ACTUATOR_ID,
    BEAM_MACHINE_BARRIER_ID,
    BEAM_MACHINE_ID,
} from '../src/content/seed/installedBeamMachineConsequenceVignette.js?v=installed-beam-downstream-task-v1-1';

const resultEl = document.getElementById('result');
const lines = [];
let checks = 0;
let failures = 0;
const check = (condition, message) => {
    checks++;
    lines.push(`${condition ? '[PASS]' : '[FAIL]'} ${message}`);
    if (!condition) failures++;
};
const near = (actual, expected, epsilon = 1) => Math.abs(actual - expected) <= epsilon;
const samePosition = (a, b, epsilon = 1) => near(a.x, b.x, epsilon) && near(a.y, b.y, epsilon);
const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
const frame = (win) => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    win.requestAnimationFrame(finish);
    win.setTimeout(finish, 60);
});

async function bootMap() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?open-route-cancellation-validation=${Date.now()}`;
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

function discoverRole(play, entityId, roleId) {
    const target = play.world.getEntity(entityId);
    return play.engine.interactionSystem.discover(play.player, target, play.world)
        .find((entry) => entry.id === `move-control:${roleId}`);
}

function chooseRole(play, entityId, roleId) {
    const discovered = discoverRole(play, entityId, roleId);
    if (!discovered) throw new Error(`Role ${roleId} is not discoverable on ${entityId}`);
    pressEntity(play, entityId, 2);
    const buttons = [...play.contextMenu.el.querySelectorAll('.cyclops-context-menu__item')];
    const button = buttons.find((candidate) => candidate.textContent.replace(' · UNAVAILABLE', '') === discovered.label);
    if (!button) throw new Error(`Role ${roleId} is absent from the real context menu on ${entityId}`);
    button.click();
    tick(play);
    return { moveId: play.moveNetwork.currentMoveId, available: discovered.available };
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

const position = (play, entityId) => {
    const value = play.world.getEntity(entityId).position;
    return { x: value.x, y: value.y };
};
const presented = (play, entityId, slot = 'transient') => {
    const value = play.spatial.inspect(entityId, { slot }).presentedPosition;
    return { x: value.x, y: value.y };
};
const available = (play, moveId) => play.moveNetwork.getOutgoingMoves()
    .some((entry) => entry.available && entry.move?.id === moveId);
const statusClip = (play) => play.presentation
    .getActiveMotion(`${BEAM_MACHINE_ID}--status`, 'ambient')?.clip?.id;
const barrierClip = (play) => play.presentation
    .getActiveMotion(`${BEAM_MACHINE_BARRIER_ID}--shutter-top`, 'ambient')?.clip?.id;
const relayInteractionId = () => getDownstreamTargetPartIds()
    .find((entityId) => entityId.endsWith('--post-left'));

function finishMarkContribution(play, suffix) {
    const id = COOPERATIVE_CALIBRATION_MOVE_IDS;
    chooseRole(play, DRAWPLAYER_CORE_ID, 'cooperative-mark-travel');
    finishCurrentPerformance(play);
    chooseRole(play, ALIGNMENT_FIXTURE_LIGHT_ID, 'cooperative-zone-a-prepare');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-probe-acquire');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-probe-seat');
    finishCurrentPerformance(play);
    return play.moveNetwork.currentMoveId === id[`markSeat${suffix}`];
}

function finishTrolleyContribution(play, suffix) {
    const id = COOPERATIVE_CALIBRATION_MOVE_IDS;
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-trolley-travel');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_TARGET_LENS_ID, 'cooperative-zone-b-regulate');
    finishCurrentPerformance(play);
    return play.moveNetwork.currentMoveId === id[`trolleyRegulate${suffix}`];
}

function establishSeparatedState(play, order = 'mark-first') {
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    const orderOkay = order === 'mark-first'
        ? finishMarkContribution(play, 'First') && finishTrolleyContribution(play, 'AfterMark')
        : finishTrolleyContribution(play, 'First') && finishMarkContribution(play, 'AfterTrolley');
    chooseRole(play, BEAM_MACHINE_ACTUATOR_ID, 'cooperative-final-operate');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-use-trolley-traverse');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-use-trolley-traverse');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-reversal-probe');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-reversal-probe');
    finishCurrentPerformance(play);
    return orderOkay && play.moveNetwork.currentMoveId === reversal.withdrawArrive;
}

function completeMarkFirst(play) {
    const id = SEPARATED_SIDE_RECOVERY_MOVE_IDS;
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'separated-recovery-mark');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'separated-recovery-mark');
    finishCurrentPerformance(play);
    return play.moveNetwork.currentMoveId === id.markRestoredFirst;
}

function completeTrolleyAfterMark(play) {
    const id = SEPARATED_SIDE_RECOVERY_MOVE_IDS;
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'separated-recovery-trolley');
    finishCurrentPerformance(play);
    chooseRole(play, relayInteractionId(), 'separated-recovery-relay');
    finishCurrentPerformance(play);
    chooseRole(play, relayInteractionId(), 'separated-recovery-relay');
    finishCurrentPerformance(play);
    chooseRole(play, relayInteractionId(), 'separated-recovery-relay');
    finishCurrentPerformance(play);
    return play.moveNetwork.currentMoveId === id.trolleyRestoredAfterMark;
}

function completeTrolleyFirst(play) {
    const use = COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS;
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-use-trolley-traverse');
    finishCurrentPerformance(play);
    chooseRole(play, relayInteractionId(), 'cooperative-use-far-side-work');
    finishCurrentPerformance(play);
    chooseRole(play, relayInteractionId(), 'cooperative-use-far-side-work');
    finishCurrentPerformance(play);
    chooseRole(play, relayInteractionId(), 'cooperative-use-far-side-work');
    finishCurrentPerformance(play);
    return play.moveNetwork.currentMoveId === use.workComplete;
}

function completeMarkAfterTrolley(play) {
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-reversal-probe');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-reversal-probe');
    finishCurrentPerformance(play);
    return play.moveNetwork.currentMoveId === reversal.restoreArrive;
}

function completeTrolleyDuringMark(play) {
    const id = SEPARATED_SIDE_RECOVERY_MOVE_IDS;
    const markBefore = presented(play, DRAWPLAYER_RIGHT_HAND_ID);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'separated-recovery-trolley');
    const markAfter = position(play, DRAWPLAYER_RIGHT_HAND_ID);
    const markPaused = !!play.presentation.getActiveMotion(DRAWPLAYER_RIGHT_HAND_ID, 'transient')?.paused;
    finishCurrentPerformance(play);
    chooseRole(play, relayInteractionId(), 'separated-recovery-relay');
    finishCurrentPerformance(play);
    chooseRole(play, relayInteractionId(), 'separated-recovery-relay');
    finishCurrentPerformance(play);
    chooseRole(play, relayInteractionId(), 'separated-recovery-relay');
    finishCurrentPerformance(play);
    return {
        complete: play.moveNetwork.currentMoveId === id.trolleyRestoredDuringMark,
        markPaused,
        markBefore,
        markAfter,
    };
}

function resumeMarkAfterTrolley(play) {
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-reversal-probe');
    const resumedAt = play.presentation.getActiveMotion(DRAWPLAYER_RIGHT_HAND_ID, 'transient')?.timeMs ?? 0;
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-reversal-probe');
    finishCurrentPerformance(play);
    return {
        complete: play.moveNetwork.currentMoveId === reversal.restoreArrive,
        resumedAt,
    };
}

function reachBothReady(play, order = 'mark-first') {
    const separated = establishSeparatedState(play, order);
    const complete = order === 'mark-first'
        ? completeMarkFirst(play) && completeTrolleyAfterMark(play)
        : completeTrolleyFirst(play) && completeMarkAfterTrolley(play);
    return {
        separated,
        complete,
        pressAvailable: available(play, COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS.reopen),
        relation: play.spatial.inspectRelationship(RECIPROCAL_TOOL_CORE_ID),
        status: statusClip(play),
    };
}

function reachBothReadyWithInterruption(play) {
    const separated = establishSeparatedState(play, 'mark-first');
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'separated-recovery-mark');
    setProgress(play, 0.41);
    const trolley = completeTrolleyDuringMark(play);
    const mark = resumeMarkAfterTrolley(play);
    return {
        separated,
        trolley,
        mark,
        pressAvailable: available(play, COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS.reopen),
    };
}

function pressOpen(play) {
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    chooseRole(play, BEAM_MACHINE_ACTUATOR_ID, 'cooperative-reversal-reopen');
    const clip = barrierClip(play);
    finishCurrentPerformance(play);
    return {
        moveId: play.moveNetwork.currentMoveId,
        phase: play.moveNetwork.currentPhase,
        clip,
        crossingAvailable: available(play, reversal.return),
    };
}

function withdrawOpenRoute(play, { interruptPreparation = false } = {}) {
    const id = OPEN_ROUTE_CANCELLATION_MOVE_IDS;
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'open-route-cancellation-probe');
    const started = play.moveNetwork.currentMoveId === id.prepare
        && play.presentation.getActiveMotion(DRAWPLAYER_RIGHT_HAND_ID, 'transient')?.clip?.id
            === SEPARATED_READINESS_WITHDRAWAL_CLIPS.unlatch;
    let interrupted = false;
    let routeOpenWhileInterrupted = false;
    let resumed = false;
    let resumedAt = 0;
    if (interruptPreparation) {
        setProgress(play, 0.46);
        chooseRole(play, DRAWPLAYER_CORE_ID, 'open-route-cancellation-interrupt');
        interrupted = play.moveNetwork.currentMoveId === id.prepareInterrupt
            && !!play.presentation.getActiveMotion(DRAWPLAYER_RIGHT_HAND_ID, 'transient')?.paused;
        finishCurrentPerformance(play);
        routeOpenWhileInterrupted = available(play, reversal.return)
            && play.spatial.inspectRelationship(RECIPROCAL_TOOL_CORE_ID)?.carrierId === ALIGNMENT_FIXTURE_LIGHT_ID;
        chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'open-route-cancellation-probe');
        resumedAt = play.presentation.getActiveMotion(DRAWPLAYER_RIGHT_HAND_ID, 'transient')?.timeMs ?? 0;
        resumed = play.moveNetwork.currentMoveId === id.prepareResume && resumedAt > 0;
    }
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'open-route-cancellation-probe');
    const withdrawalStarted = play.moveNetwork.currentMoveId === reversal.withdraw
        && barrierClip(play) === COOPERATIVE_ACCESS_REVERSAL_CLIPS.barrierClose
        && !available(play, reversal.return);
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'open-route-cancellation-probe');
    finishCurrentPerformance(play);
    return {
        started,
        interrupted,
        routeOpenWhileInterrupted,
        resumed,
        resumedAt,
        withdrawalStarted,
        complete: play.moveNetwork.currentMoveId === reversal.withdrawArrive,
        crossingAvailable: available(play, reversal.return),
        relation: play.spatial.inspectRelationship(RECIPROCAL_TOOL_CORE_ID),
        clip: barrierClip(play),
    };
}

function restoreProbe(play, { interrupt = false } = {}) {
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'open-route-cancellation-probe');
    let interrupted = false;
    let closedWhileInterrupted = false;
    let resumed = false;
    let resumedAt = 0;
    if (interrupt) {
        setProgress(play, 0.48);
        chooseRole(play, DRAWPLAYER_CORE_ID, 'open-route-cancellation-interrupt');
        interrupted = play.moveNetwork.currentMoveId === reversal.restoreInterrupt;
        finishCurrentPerformance(play);
        closedWhileInterrupted = !available(play, reversal.return);
        chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'open-route-cancellation-probe');
        resumedAt = play.presentation.getActiveMotion(DRAWPLAYER_RIGHT_HAND_ID, 'transient')?.timeMs ?? 0;
        resumed = play.moveNetwork.currentMoveId === reversal.restoreResume && resumedAt > 0;
    }
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'open-route-cancellation-probe');
    finishCurrentPerformance(play);
    return {
        interrupted,
        closedWhileInterrupted,
        resumed,
        resumedAt,
        complete: play.moveNetwork.currentMoveId === reversal.restoreArrive,
        pressAvailable: available(play, reversal.reopen),
        crossingAvailable: available(play, reversal.return),
        relation: play.spatial.inspectRelationship(RECIPROCAL_TOOL_CORE_ID),
    };
}

function returnTrolley(play, { interrupt = false } = {}) {
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    const before = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-reversal-return');
    let interrupted = false;
    let resumed = false;
    let resumedAt = 0;
    if (interrupt) {
        setProgress(play, 0.48);
        chooseRole(play, DRAWPLAYER_CORE_ID, 'open-route-cancellation-interrupt');
        interrupted = play.moveNetwork.currentMoveId === reversal.returnInterrupt;
        finishCurrentPerformance(play);
        chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-reversal-return');
        resumedAt = play.presentation.getActiveMotion(DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient')?.timeMs ?? 0;
        resumed = play.moveNetwork.currentMoveId === reversal.returnResume && resumedAt > 0;
    }
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-reversal-return');
    finishCurrentPerformance(play);
    tick(play);
    return {
        before,
        after: position(play, DOWNSTREAM_PARTICIPANT_CORE_ID),
        interrupted,
        resumed,
        resumedAt,
        finalMove: play.moveNetwork.currentMoveId,
        finalPhase: play.moveNetwork.currentPhase,
    };
}

function requestCachedAction(play, discovered) {
    const beforeMove = play.moveNetwork.currentMoveId;
    const beforePosition = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    const beforeMotion = play.presentation.getActiveMotion(DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient')?.clip?.id ?? null;
    const rejectedBefore = play.moveInteraction.history.filter((entry) => entry.type === 'direct-control.rejected').length;
    play.engine.intentSystem.setIntent(play.player.id, {
        type: 'interact',
        targetId: DOWNSTREAM_PARTICIPANT_CORE_ID,
        interactionId: discovered.id,
    });
    tick(play);
    const rejectedAfter = play.moveInteraction.history.filter((entry) => entry.type === 'direct-control.rejected').length;
    return {
        stableMove: play.moveNetwork.currentMoveId === beforeMove,
        stablePosition: samePosition(position(play, DOWNSTREAM_PARTICIPANT_CORE_ID), beforePosition),
        stableMotion: (play.presentation.getActiveMotion(DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient')?.clip?.id ?? null) === beforeMotion,
        rejected: rejectedAfter === rejectedBefore + 1,
        action: play.engine.actionSystem.getCurrentAction(play.player.id),
    };
}

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const markII = await fetch('../src/content/seed/drawplayer-mark-ii.map.json').then((response) => response.json());
    const parent = createSeparatedSideReadinessWithdrawalMapData(markII);
    const map = createOpenRouteCancellationMapData(markII);
    const network = map.moveNetworkDefinition;
    const id = OPEN_ROUTE_CANCELLATION_MOVE_IDS;
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    const probeIds = getReciprocalToolPartIds();

    check(map.sceneId === OPEN_ROUTE_CANCELLATION_SCENE_ID && network.id === OPEN_ROUTE_CANCELLATION_NETWORK_ID,
        'one Scene and finite Move Network identify open-route cancellation');
    check(map.entities.length === parent.entities.length && map.compounds.length === parent.compounds.length,
        'the exact separated world is retained without an opportunity object or prepared cancellation fixture');
    check(probeIds.every((entityId) => map.entities.filter((entry) => entry.id === entityId).length === 1),
        'the exact ordinary probe remains the sole reversible near-side cause');
    check(map.motionClips.length === parent.motionClips.length,
        'open-route cancellation adds no Motion clip and reuses the real unlatch, inverse and traversal performances');
    check(map.sceneDefinition.bindings.length === parent.sceneDefinition.bindings.length,
        'no new Scene event or binding duplicates existing physical ownership');
    check(network.moves.length === parent.moveNetworkDefinition.moves.length + 3,
        'three finite Moves distinguish open-route preparation, interruption and resume');
    check(network.links.length === parent.moveNetworkDefinition.links.length + 10,
        'ten links express interruption, physical reversal, restoration and unused traversal without stored permission');
    check(network.routes.length === parent.moveNetworkDefinition.routes.length + 5,
        'five saved routes cover both orders, stale action, interruption and rapid cancellation');
    check(network.directControl.roles.length === parent.moveNetworkDefinition.directControl.roles.length + 2,
        'two direct roles reuse ordinary probe and participant interaction');
    check(network.links.some((link) => link.from === reversal.reopen && link.to === id.prepare)
        && network.links.some((link) => link.from === id.prepare && link.to === reversal.return),
        'the genuinely open route exposes both unused crossing and optional withdrawal preparation');
    check(network.links.some((link) => link.from === id.prepareInterrupt && link.to === reversal.return)
        && network.links.some((link) => link.from === id.prepareResume && link.to === reversal.withdraw),
        'interrupted preparation leaves crossing legitimate while resumed real reversal may remove it');
    check(!network.links.some((link) => link.from === reversal.withdrawArrive && link.to === reversal.return)
        && network.links.some((link) => link.from === reversal.withdrawArrive && link.to === reversal.restore),
        'completed withdrawal retains no historical route but may restore the real probe');
    check(Object.values(OPEN_ROUTE_CANCELLATION_PRESSURE).every((entry) => typeof entry === 'string')
        && OPEN_ROUTE_CANCELLATION_PRESSURE.finiteCancellableAvailability.startsWith('SUFFICIENT')
        && OPEN_ROUTE_CANCELLATION_PRESSURE.actionRevalidationAtRequestTime.startsWith('SUFFICIENT')
        && OPEN_ROUTE_CANCELLATION_PRESSURE.runtimeArchitecture.startsWith('NO NEW SEAM EARNED'),
        'finite availability and request-time revalidation remain sufficient with no runtime seam');
    check(!map.entities.some((entry) => entry.components?.opportunity || entry.components?.reservation
        || entry.components?.accessState || entry.components?.predicate || entry.components?.worldCondition
        || entry.components?.rollback || entry.components?.cancellation),
        'no opportunity, reservation, access, predicate, condition, rollback or cancellation state was added');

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
        `open-route cancellation survives save/reload byte-identically [${authoredBytes.length} bytes]`);

    // Run 1 — open, expose crossing, withdraw, reject stale action, restore,
    // require fresh operation, then cross.
    let play = await freshPlay(api, doc, win);
    const run1Ready = reachBothReady(play, 'mark-first');
    const run1Open = pressOpen(play);
    const run1Trolley = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    const run1Discovered = discoverRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-reversal-return');
    check(run1Ready.separated && run1Ready.complete && run1Ready.pressAvailable
        && run1Ready.relation?.carrierId === ALIGNMENT_FIXTURE_LIGHT_ID,
        'Run 1: genuine separated cooperation reaches both-ready through the real world');
    check(run1Open.moveId === reversal.reopen && run1Open.phase === 'complete'
        && run1Open.clip === COOPERATIVE_CALIBRATION_CLIPS.machineOperate,
        'Run 1: explicit human press physically opens the existing barrier');
    check(run1Open.crossingAvailable && run1Discovered?.available === true
        && samePosition(position(play, DOWNSTREAM_PARTICIPANT_CORE_ID), run1Trolley),
        'Run 1: crossing is genuinely available, visibly discoverable and still unused');
    const run1Withdraw = withdrawOpenRoute(play);
    check(run1Withdraw.started && run1Withdraw.withdrawalStarted && run1Withdraw.complete
        && run1Withdraw.relation?.carrierId === DRAWPLAYER_RIGHT_HAND_ID,
        'Run 1: Mark reverses the exact physical probe cause and closes the route');
    check(!run1Withdraw.crossingAvailable && samePosition(position(play, DOWNSTREAM_PARTICIPANT_CORE_ID), run1Trolley),
        'Run 1: completed cancellation removes traversal while the trolley remains exactly unmoved');
    const run1Stale = requestCachedAction(play, run1Discovered);
    check(run1Stale.rejected && run1Stale.stableMove && run1Stale.stablePosition
        && run1Stale.stableMotion && !run1Stale.action,
        'Run 1: the earlier-discovered crossing revalidates against current truth and rejects without Motion');
    const run1Restore = restoreProbe(play);
    check(run1Restore.complete && run1Restore.pressAvailable && !run1Restore.crossingAvailable
        && run1Restore.relation?.carrierId === ALIGNMENT_FIXTURE_LIGHT_ID,
        'Run 1: the same probe restores both-ready but cannot auto-open the barrier');
    const run1Reopen = pressOpen(play);
    const run1Return = returnTrolley(play);
    check(run1Reopen.crossingAvailable && run1Return.finalMove === reversal.returnArrive
        && run1Return.finalPhase === 'complete' && !samePosition(run1Return.before, run1Return.after),
        'Run 1: fresh human operation reopens access and explicit trolley traversal commits World position');

    // Run 2 — the opposite original contribution order reaches the same result.
    play = await freshPlay(api, doc, win);
    const run2Ready = reachBothReady(play, 'trolley-first');
    const run2Open = pressOpen(play);
    const run2Before = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    const run2Withdraw = withdrawOpenRoute(play);
    const run2Restore = restoreProbe(play);
    const run2Reopen = pressOpen(play);
    const run2Return = returnTrolley(play);
    check(run2Ready.separated && run2Ready.complete && run2Open.crossingAvailable,
        'Run 2: trolley-first contribution order honestly reaches the same open unused route');
    check(run2Withdraw.complete && !run2Withdraw.crossingAvailable
        && samePosition(position(play, DOWNSTREAM_PARTICIPANT_CORE_ID), run2Return.after)
        && !samePosition(run2Before, run2Return.after),
        'Run 2: opposite-order cancellation preserves the trolley until the later explicit return');
    check(run2Restore.complete && !run2Restore.crossingAvailable
        && run2Reopen.crossingAvailable && run2Return.finalMove === reversal.returnArrive,
        'Run 2: restoration still requires a fresh press before successful traversal');

    // Run 3 — deliberately execute one cached interaction id after the world changes.
    play = await freshPlay(api, doc, win);
    reachBothReady(play, 'mark-first');
    pressOpen(play);
    const run3Displayed = discoverRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-reversal-return');
    const run3Before = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    withdrawOpenRoute(play);
    const run3CurrentDiscovery = discoverRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-reversal-return');
    const run3Stale = requestCachedAction(play, run3Displayed);
    check(run3Displayed?.available === true && run3CurrentDiscovery?.available === false,
        'Run 3: presentation distinguishes earlier shown availability from current unavailable truth');
    check(run3Stale.rejected && run3Stale.stableMove && run3Stale.stablePosition
        && run3Stale.stableMotion && samePosition(position(play, DOWNSTREAM_PARTICIPANT_CORE_ID), run3Before),
        'Run 3: deliberately replaying the stale displayed interaction id rejects at request time');
    const run3Restore = restoreProbe(play);
    const run3Reopen = pressOpen(play);
    const run3Return = returnTrolley(play);
    check(run3Restore.complete && run3Reopen.crossingAvailable && run3Return.finalMove === reversal.returnArrive,
        'Run 3: rejected stale input leaves a clean recovery path through restore, fresh press and return');

    // Run 4 — interrupt initial cooperation, withdrawal preparation,
    // restoration and the final traversal.
    play = await freshPlay(api, doc, win);
    const run4Ready = reachBothReadyWithInterruption(play);
    const run4Open = pressOpen(play);
    const run4Withdraw = withdrawOpenRoute(play, { interruptPreparation: true });
    check(run4Ready.separated && run4Ready.trolley.complete && run4Ready.trolley.markPaused
        && samePosition(run4Ready.trolley.markBefore, run4Ready.trolley.markAfter)
        && run4Ready.mark.complete && run4Ready.mark.resumedAt > 0 && run4Ready.pressAvailable,
        'Run 4: initial cooperative preparation survives participant interruption and resumes to both-ready');
    check(run4Open.crossingAvailable && run4Withdraw.interrupted
        && run4Withdraw.routeOpenWhileInterrupted && run4Withdraw.resumed && run4Withdraw.resumedAt > 0,
        'Run 4: interrupted withdrawal preparation leaves the physical route open until real reversal');
    check(run4Withdraw.complete && !run4Withdraw.crossingAvailable,
        'Run 4: only completed withdrawal closes the route');
    const run4Restore = restoreProbe(play, { interrupt: true });
    check(run4Restore.interrupted && run4Restore.closedWhileInterrupted
        && run4Restore.resumed && run4Restore.resumedAt > 0,
        'Run 4: interrupted restoration remains closed and resumes the same authored Motion');
    check(run4Restore.complete && run4Restore.pressAvailable && !run4Restore.crossingAvailable,
        'Run 4: completed restoration returns readiness without historical auto-open');
    const run4Reopen = pressOpen(play);
    const run4Return = returnTrolley(play, { interrupt: true });
    check(run4Reopen.crossingAvailable && run4Return.interrupted && run4Return.resumed
        && run4Return.resumedAt > 0 && run4Return.finalMove === reversal.returnArrive,
        'Run 4: final traversal interruption resumes and commits exactly once');

    // Run 5 — two complete cancellation cycles before interrupted traversal.
    play = await freshPlay(api, doc, win);
    reachBothReady(play, 'mark-first');
    const run5Open1 = pressOpen(play);
    const run5Withdraw1 = withdrawOpenRoute(play);
    const run5Restore1 = restoreProbe(play);
    const run5Open2 = pressOpen(play);
    const run5Withdraw2 = withdrawOpenRoute(play);
    const run5Restore2 = restoreProbe(play);
    const run5Open3 = pressOpen(play);
    const run5Return = returnTrolley(play, { interrupt: true });
    check(run5Open1.crossingAvailable && run5Withdraw1.complete && run5Restore1.complete
        && run5Open2.crossingAvailable && run5Withdraw2.complete && run5Restore2.complete,
        'Run 5: two rapid open/cancel/restore cycles remain finite and deterministic');
    check(!run5Withdraw1.crossingAvailable && !run5Restore1.crossingAvailable
        && !run5Withdraw2.crossingAvailable && !run5Restore2.crossingAvailable,
        'Run 5: no cancelled cycle accumulates or leaks access through restoration');
    check(run5Open3.crossingAvailable && run5Return.interrupted && run5Return.resumed
        && run5Return.finalMove === reversal.returnArrive,
        'Run 5: a third fresh press supports one successful interrupted/resumed traversal');
    tick(play);
    check(play.moveNetwork.currentMoveId === reversal.returnArrive,
        'completed held Motion cannot overwrite accepted return-arrival Move identity after Spatial Commit');

    const sceneEvents = play.scene.getRecentEvents(24);
    check(sceneEvents.some((entry) => entry.event === COOPERATIVE_ACCESS_REVERSAL_EVENTS.withdraw)
        && sceneEvents.some((entry) => entry.event === COOPERATIVE_ACCESS_REVERSAL_EVENTS.restoreArrive)
        && sceneEvents.some((entry) => entry.event === COOPERATIVE_ACCESS_REVERSAL_EVENTS.returnArrive),
        'bounded Scene provenance retains physical cancellation, restoration and final arrival');
    check(play.moveInteraction.history.some((entry) => entry.type === 'direct-control.accepted')
        && play.moveInteraction.history.length <= 24 && play.moveNetwork.history.length <= 24
        && sceneEvents.length <= 24 && play.spatial.getRecent(99).length <= 24,
        'Interaction, Move, Scene and Spatial provenance remain useful and bounded');
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'five direct-play runs and all transient opportunity changes never enter authored MapData');

    // Keep the established semantic regression explicit: completed held
    // confirmation cannot replace current Move identity, but genuine external
    // live Motion is still observable.
    play = await freshPlay(api, doc, win);
    reachBothReady(play, 'mark-first');
    pressOpen(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'open-route-cancellation-probe');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'open-route-cancellation-probe');
    finishCurrentPerformance(play);
    const completedWithdrawalSource = play.moveNetwork.currentMoveId === reversal.withdraw;
    play.scene.triggerEvent(COOPERATIVE_ACCESS_REVERSAL_EVENTS.restore, { cause: 'live-external-regression' });
    tick(play);
    check(completedWithdrawalSource && play.moveNetwork.currentMoveId === reversal.restore,
        'genuinely live externally triggered Motion remains observable as a Move');

    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'STOP restores the open-route cancellation creation byte-identically');
    play = await freshPlay(api, doc, win);
    check(play.moveNetwork.currentMoveId === 'idle'
        && !play.spatial.inspectRelationship(RECIPROCAL_TOOL_CORE_ID)
        && !play.presentation.getActiveMotion(DOWNSTREAM_TARGET_CORE_ID, 'ambient'),
        'restart contains no stale route, probe relationship, participant work or Move truth');
    check(!play.scene.getRecentEvents(99).some((entry) => [
        ...Object.values(SEPARATED_READINESS_WITHDRAWAL_EVENTS),
        ...Object.values(SEPARATED_SIDE_RECOVERY_EVENTS),
        ...Object.values(COOPERATIVE_ACCESS_REVERSAL_EVENTS),
    ].includes(entry.event)),
        'restart retains no stale cancellation or cooperative provenance');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'repeated PLAY/STOP leaves open-route cancellation authoring exact');

    if (persist) api.saveToLocalStorage();
    else iframe.remove();
    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__openRouteCancellation = { map, frame: iframe };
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
