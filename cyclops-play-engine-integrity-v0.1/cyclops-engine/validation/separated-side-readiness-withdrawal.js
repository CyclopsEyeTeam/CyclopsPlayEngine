import {
    createSeparatedSideReadinessWithdrawalMapData,
    SEPARATED_READINESS_WITHDRAWAL_SCENE_ID,
    SEPARATED_READINESS_WITHDRAWAL_NETWORK_ID,
    SEPARATED_READINESS_WITHDRAWAL_EVENTS,
    SEPARATED_READINESS_WITHDRAWAL_MOVE_IDS,
    SEPARATED_READINESS_WITHDRAWAL_CLIPS,
    SEPARATED_READINESS_WITHDRAWAL_PRESSURE,
} from '../src/content/seed/separatedSideReadinessWithdrawalVignette.js?v=1';
import {
    createSeparatedSideCooperativeRecoveryMapData,
    SEPARATED_SIDE_RECOVERY_EVENTS,
    SEPARATED_SIDE_RECOVERY_MOVE_IDS,
} from '../src/content/seed/separatedSideCooperativeRecoveryVignette.js?v=separated-side-readiness-withdrawal-v1-1';
import {
    COOPERATIVE_ACCESS_REVERSAL_EVENTS,
    COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS,
    COOPERATIVE_ACCESS_REVERSAL_CLIPS,
} from '../src/content/seed/cooperativeAccessReversalVignette.js?v=separated-side-readiness-withdrawal-v1-1';
import {
    COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS,
} from '../src/content/seed/cooperativeConsequenceUseVignette.js?v=separated-side-readiness-withdrawal-v1-1';
import {
    COOPERATIVE_CALIBRATION_MOVE_IDS,
    COOPERATIVE_CALIBRATION_CLIPS,
} from '../src/content/seed/cooperativeCalibrationVignette.js?v=separated-side-readiness-withdrawal-v1-1';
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
    DOWNSTREAM_WORK_CLIP,
    getDownstreamTargetPartIds,
} from '../src/content/seed/installedBeamDownstreamTaskVignette.js?v=separated-side-readiness-withdrawal-v1-1';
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
const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
const frame = (win) => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    win.requestAnimationFrame(finish);
    win.setTimeout(finish, 60);
});

async function bootMap() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?separated-side-readiness-withdrawal-validation=${Date.now()}`;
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
const available = (play, moveId) => play.moveNetwork.getOutgoingMoves()
    .some((entry) => entry.available && entry.move?.id === moveId);
const statusClip = (play) => play.presentation
    .getActiveMotion(`${BEAM_MACHINE_ID}--status`, 'ambient')?.clip?.id;
const relayClip = (play) => play.presentation
    .getActiveMotion(DOWNSTREAM_TARGET_CORE_ID, 'ambient')?.clip?.id;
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

function reachBothReady(play, order = 'mark-first') {
    const separated = establishSeparatedState(play, order);
    const complete = order === 'mark-first'
        ? completeMarkFirst(play) && completeTrolleyAfterMark(play)
        : completeTrolleyFirst(play) && completeMarkAfterTrolley(play);
    return {
        separated,
        complete,
        moveId: play.moveNetwork.currentMoveId,
        pressAvailable: available(play, COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS.reopen),
        relation: play.spatial.inspectRelationship(RECIPROCAL_TOOL_CORE_ID),
        relayClip: relayClip(play),
        relayPosition: position(play, DOWNSTREAM_TARGET_CORE_ID),
        statusClip: statusClip(play),
    };
}

function withdrawMarkTruth(play, { interruptPreparation = false } = {}) {
    const id = SEPARATED_READINESS_WITHDRAWAL_MOVE_IDS;
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'separated-readiness-probe');
    const started = play.moveNetwork.currentMoveId === id.prepare
        && play.presentation.getActiveMotion(DRAWPLAYER_RIGHT_HAND_ID, 'transient')?.clip?.id
            === SEPARATED_READINESS_WITHDRAWAL_CLIPS.unlatch;
    let interrupted = false;
    let resumed = false;
    let readinessWhileInterrupted = false;
    let resumedAt = 0;
    if (interruptPreparation) {
        setProgress(play, 0.46);
        chooseRole(play, DRAWPLAYER_CORE_ID, 'separated-readiness-interrupt');
        interrupted = play.moveNetwork.currentMoveId === id.prepareInterrupt
            && !!play.presentation.getActiveMotion(DRAWPLAYER_RIGHT_HAND_ID, 'transient')?.paused;
        finishCurrentPerformance(play);
        readinessWhileInterrupted = available(play, reversal.reopen)
            && play.spatial.inspectRelationship(RECIPROCAL_TOOL_CORE_ID)?.carrierId === ALIGNMENT_FIXTURE_LIGHT_ID
            && statusClip(play) === COOPERATIVE_CALIBRATION_CLIPS.centralReady;
        chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'separated-readiness-probe');
        resumedAt = play.presentation.getActiveMotion(DRAWPLAYER_RIGHT_HAND_ID, 'transient')?.timeMs ?? 0;
        resumed = play.moveNetwork.currentMoveId === id.prepareResume && resumedAt > 0;
    }
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'separated-readiness-probe');
    const realWithdrawalStarted = play.moveNetwork.currentMoveId === id.withdraw
        && !available(play, reversal.reopen);
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'separated-readiness-probe');
    finishCurrentPerformance(play);
    return {
        started,
        interrupted,
        resumed,
        resumedAt,
        readinessWhileInterrupted,
        realWithdrawalStarted,
        complete: play.moveNetwork.currentMoveId === id.withdrawArrive,
        pressAvailable: available(play, reversal.reopen),
        relation: play.spatial.inspectRelationship(RECIPROCAL_TOOL_CORE_ID),
        statusClip: statusClip(play),
    };
}

function restoreMarkTruth(play, { interrupt = false } = {}) {
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'separated-readiness-probe');
    let interrupted = false;
    let resumed = false;
    let resumedAt = 0;
    if (interrupt) {
        setProgress(play, 0.48);
        chooseRole(play, DRAWPLAYER_CORE_ID, 'separated-readiness-interrupt');
        interrupted = play.moveNetwork.currentMoveId === reversal.restoreInterrupt;
        finishCurrentPerformance(play);
        chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'separated-readiness-probe');
        resumedAt = play.presentation.getActiveMotion(DRAWPLAYER_RIGHT_HAND_ID, 'transient')?.timeMs ?? 0;
        resumed = play.moveNetwork.currentMoveId === reversal.restoreResume && resumedAt > 0;
    }
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'separated-readiness-probe');
    finishCurrentPerformance(play);
    return {
        interrupted,
        resumed,
        resumedAt,
        complete: play.moveNetwork.currentMoveId === reversal.restoreArrive,
        pressAvailable: available(play, reversal.reopen),
        relation: play.spatial.inspectRelationship(RECIPROCAL_TOOL_CORE_ID),
        statusClip: statusClip(play),
    };
}

function rejectPressThroughWorld(play) {
    const beforeMove = play.moveNetwork.currentMoveId;
    const beforeBarrier = position(play, `${BEAM_MACHINE_BARRIER_ID}--shutter-top`);
    const beforeClip = play.presentation.getActiveMotion(`${BEAM_MACHINE_BARRIER_ID}--shutter-top`, 'ambient')?.clip?.id;
    const attempt = chooseRole(play, BEAM_MACHINE_ACTUATOR_ID, 'cooperative-reversal-reopen');
    const afterBarrier = position(play, `${BEAM_MACHINE_BARRIER_ID}--shutter-top`);
    return {
        unavailable: attempt.available === false,
        stableMove: play.moveNetwork.currentMoveId === beforeMove,
        stableBarrier: near(beforeBarrier.x, afterBarrier.x) && near(beforeBarrier.y, afterBarrier.y),
        noNewClip: play.presentation.getActiveMotion(`${BEAM_MACHINE_BARRIER_ID}--shutter-top`, 'ambient')?.clip?.id === beforeClip,
    };
}

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const markII = await fetch('../src/content/seed/drawplayer-mark-ii.map.json').then((response) => response.json());
    const parent = createSeparatedSideCooperativeRecoveryMapData(markII);
    const map = createSeparatedSideReadinessWithdrawalMapData(markII);
    const network = map.moveNetworkDefinition;
    const id = SEPARATED_READINESS_WITHDRAWAL_MOVE_IDS;
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    const probeIds = getReciprocalToolPartIds();

    check(map.sceneId === SEPARATED_READINESS_WITHDRAWAL_SCENE_ID
        && network.id === SEPARATED_READINESS_WITHDRAWAL_NETWORK_ID,
    'one Scene and finite Move Network identify current-truth readiness withdrawal');
    check(map.entities.length === parent.entities.length && map.compounds.length === parent.compounds.length,
        'the exact separated recovery world is retained without a prepared ready-state fixture');
    check(probeIds.every((entityId) => map.entities.filter((entry) => entry.id === entityId).length === 1),
        'the same ordinary three-part probe remains the sole near-side contribution identity');
    check(map.motionClips.length === parent.motionClips.length + 1
        && map.motionClips.some((clip) => clip.id === SEPARATED_READINESS_WITHDRAWAL_CLIPS.unlatch),
    'one small authored unlatch performance separates interruptible preparation from real reversal');
    check(map.sceneDefinition.bindings.length === parent.sceneDefinition.bindings.length + 5
        && Object.values(SEPARATED_READINESS_WITHDRAWAL_EVENTS)
            .every((event) => map.sceneDefinition.bindings.some((binding) => binding.event === event)),
    'five semantic Scene events conduct preparation, interruption and physical withdrawal only');
    check(network.moves.length === parent.moveNetworkDefinition.moves.length + 5,
        'five Moves express ready preparation, interruption, resume and completed withdrawal');
    check(network.links.length === parent.moveNetworkDefinition.links.length + 10,
        'ten links remove and restore shared availability through current finite identity');
    check(network.routes.length === parent.moveNetworkDefinition.routes.length + 4,
        'four saved routes preserve both orders, interruption and rapid repeated reversal');
    check(network.directControl.roles.length === parent.moveNetworkDefinition.directControl.roles.length + 2,
        'two direct roles expose probe work and interruption through ordinary interaction');
    check(network.links.some((link) => link.from === SEPARATED_SIDE_RECOVERY_MOVE_IDS.trolleyRestoredAfterMark && link.to === id.prepare)
        && network.links.some((link) => link.from === reversal.restoreArrive && link.to === id.prepare),
    'both genuine readiness orderings expose the same optional withdrawal creation');
    check(network.links.some((link) => link.from === id.prepareInterrupt && link.to === reversal.reopen)
        && network.links.some((link) => link.from === id.withdrawArrive && link.to === reversal.restore),
    'interrupted preparation preserves readiness while completed withdrawal preserves only the trolley branch');
    check(!network.links.some((link) => link.from === id.withdrawArrive && link.to === reversal.reopen),
        'completed withdrawal has no stale historical path to shared operation');
    check(SEPARATED_READINESS_WITHDRAWAL_PRESSURE.finiteReversibleSharedReadiness.startsWith('SUFFICIENT')
        && SEPARATED_READINESS_WITHDRAWAL_PRESSURE.generalizedPredicates.startsWith('NOT EARNED')
        && SEPARATED_READINESS_WITHDRAWAL_PRESSURE.runtimeArchitecture.startsWith('NO NEW SEAM EARNED'),
    'finite reversible shared readiness remains sufficient and earns no runtime seam');
    check(SEPARATED_READINESS_WITHDRAWAL_PRESSURE.trolleySideReversal.startsWith('NOT IMPLEMENTED')
        && !Object.values(SEPARATED_READINESS_WITHDRAWAL_EVENTS).some((event) => event.includes('trolley')),
    'trolley-side reversal is honestly absent because the relay has no existing reset cause or inverse performance');
    check(!map.entities.some((entry) => entry.components?.sharedReadiness || entry.components?.predicate
        || entry.components?.dependencyGraph || entry.components?.cooperativeTask
        || entry.components?.synchronization || entry.components?.rollback),
    'no shared-readiness, predicate, dependency, cooperative, synchronization or rollback truth was added');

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
        `readiness-withdrawal authoring survives save/reload byte-identically [${authoredBytes.length} bytes]`);

    // Run 1 — genuine both-ready, Mark withdrawal, rejected press, restoration.
    let play = await freshPlay(api, doc, win);
    const run1Ready = reachBothReady(play, 'mark-first');
    check(run1Ready.separated && run1Ready.complete && run1Ready.pressAvailable
        && run1Ready.relation?.carrierId === ALIGNMENT_FIXTURE_LIGHT_ID
        && run1Ready.statusClip === COOPERATIVE_CALIBRATION_CLIPS.centralReady,
    'Run 1: the real separated sequence reaches both-ready before any withdrawal');
    const run1RelayPosition = position(play, DOWNSTREAM_TARGET_CORE_ID);
    const run1Withdraw = withdrawMarkTruth(play);
    check(run1Withdraw.started && run1Withdraw.realWithdrawalStarted && run1Withdraw.complete
        && run1Withdraw.relation?.carrierId === DRAWPLAYER_RIGHT_HAND_ID,
    'Run 1: Mark explicitly withdraws the exact seated probe through existing physical ownership');
    check(!run1Withdraw.pressAvailable && run1Withdraw.statusClip === COOPERATIVE_ACCESS_REVERSAL_CLIPS.withdrawArrived,
        'Run 1: completed local reversal removes shared readiness visibly');
    check(near(position(play, DOWNSTREAM_TARGET_CORE_ID).x, run1RelayPosition.x)
        && near(position(play, DOWNSTREAM_TARGET_CORE_ID).y, run1RelayPosition.y)
        && relayClip(play) === run1Ready.relayClip,
    'Run 1: the trolley relay contribution and far-side world truth remain untouched');
    const run1Reject = rejectPressThroughWorld(play);
    check(run1Reject.unavailable && run1Reject.stableMove && run1Reject.stableBarrier && run1Reject.noNewClip,
        'Run 1: stale both-ready history cannot operate the press or move the closed barrier');
    check(play.moveInteraction.history.some((entry) => entry.type === 'direct-control.rejected'),
        'Run 1: direct Interaction provenance records the unavailable shared-press request');
    const run1Restore = restoreMarkTruth(play);
    check(run1Restore.complete && run1Restore.pressAvailable
        && run1Restore.relation?.carrierId === ALIGNMENT_FIXTURE_LIGHT_ID
        && run1Restore.statusClip === COOPERATIVE_CALIBRATION_CLIPS.centralReady,
    'Run 1: restoring the same probe restores shared readiness but does not auto-operate the press');

    // Run 2 — trolley-first reaches the same reversible truth.
    play = await freshPlay(api, doc, win);
    const run2Ready = reachBothReady(play, 'trolley-first');
    check(run2Ready.separated && run2Ready.complete && run2Ready.moveId === reversal.restoreArrive
        && run2Ready.pressAvailable,
    'Run 2: trolley-first readiness converges on the same genuine both-ready state');
    const run2Withdraw = withdrawMarkTruth(play);
    const run2Reject = rejectPressThroughWorld(play);
    const run2Restore = restoreMarkTruth(play);
    check(run2Withdraw.complete && run2Reject.unavailable && run2Reject.stableMove
        && run2Restore.complete && run2Restore.pressAvailable,
    'Run 2: later Mark completion may still be withdrawn and restored without clearing trolley truth');

    // Run 3 — interrupt preparation, then interrupt restoration.
    play = await freshPlay(api, doc, win);
    reachBothReady(play, 'mark-first');
    const run3Withdraw = withdrawMarkTruth(play, { interruptPreparation: true });
    check(run3Withdraw.interrupted && run3Withdraw.readinessWhileInterrupted
        && run3Withdraw.resumed && run3Withdraw.resumedAt > 0,
    'Run 3: interrupted preparation preserves seated-probe readiness and resumes the same playhead');
    check(run3Withdraw.complete && !run3Withdraw.pressAvailable,
        'Run 3: only the resumed and completed physical withdrawal removes availability');
    const run3Restore = restoreMarkTruth(play, { interrupt: true });
    check(run3Restore.interrupted && run3Restore.resumed && run3Restore.resumedAt > 0,
        'Run 3: interrupted restoration remains unavailable and resumes the same existing Motion');
    check(run3Restore.complete && run3Restore.pressAvailable
        && run3Restore.relation?.carrierId === ALIGNMENT_FIXTURE_LIGHT_ID,
    'Run 3: completed restoration alone returns both-ready truth');

    // Run 4 — rapid repeated reversal with invalid press attempts each cycle.
    play = await freshPlay(api, doc, win);
    reachBothReady(play, 'mark-first');
    const run4FirstWithdraw = withdrawMarkTruth(play);
    const run4FirstReject = rejectPressThroughWorld(play);
    const run4FirstRestore = restoreMarkTruth(play);
    const run4SecondWithdraw = withdrawMarkTruth(play);
    const run4SecondReject = rejectPressThroughWorld(play);
    const run4SecondRestore = restoreMarkTruth(play);
    check(run4FirstWithdraw.complete && run4FirstReject.unavailable && run4FirstRestore.complete
        && run4SecondWithdraw.complete && run4SecondReject.unavailable && run4SecondRestore.complete,
    'Run 4: two rapid withdraw/reject/restore cycles remain deterministic');
    check(play.moveNetwork.currentMoveId === reversal.restoreArrive
        && run4SecondRestore.pressAvailable
        && play.spatial.inspectRelationship(RECIPROCAL_TOOL_CORE_ID)?.carrierId === ALIGNMENT_FIXTURE_LIGHT_ID,
    'Run 4: repeated reversal leaves one current Move, one fixture relationship and one available press');

    // Run 5 — honest asymmetry audit plus one final direct cycle.
    play = await freshPlay(api, doc, win);
    const run5Ready = reachBothReady(play, 'trolley-first');
    const inverseCandidates = network.moves.filter((move) => /trolley.*(withdraw|reset)|relay.*(withdraw|reset)/i.test(`${move.id} ${move.label}`));
    check(run5Ready.complete && inverseCandidates.length === 0
        && SEPARATED_READINESS_WITHDRAWAL_PRESSURE.trolleySideReversal.includes('NO HONEST RESET'),
    'Run 5: no fake trolley-side reversal is authored where the source world has no inverse relay action');
    const run5RelayBefore = { position: position(play, DOWNSTREAM_TARGET_CORE_ID), clip: relayClip(play) };
    const run5Withdraw = withdrawMarkTruth(play);
    const run5Reject = rejectPressThroughWorld(play);
    const run5Restore = restoreMarkTruth(play);
    check(run5Withdraw.complete && run5Reject.unavailable && run5Restore.complete && run5Restore.pressAvailable,
        'Run 5: the honest Mark-side inverse still completes through direct world interaction');
    check(near(position(play, DOWNSTREAM_TARGET_CORE_ID).x, run5RelayBefore.position.x)
        && near(position(play, DOWNSTREAM_TARGET_CORE_ID).y, run5RelayBefore.position.y)
        && relayClip(play) === run5RelayBefore.clip,
    'Run 5: the preserved trolley contribution never rewinds, duplicates or silently resets');

    tick(play);
    check(play.moveNetwork.currentMoveId === reversal.restoreArrive,
        'completed held Motion cannot overwrite restored both-ready Move identity');
    const recentScene = play.scene.getRecentEvents(24);
    check(recentScene.some((entry) => entry.event === SEPARATED_READINESS_WITHDRAWAL_EVENTS.withdraw)
        && recentScene.some((entry) => entry.event === SEPARATED_READINESS_WITHDRAWAL_EVENTS.withdrawArrive)
        && recentScene.some((entry) => entry.event === COOPERATIVE_ACCESS_REVERSAL_EVENTS.restoreArrive),
    'Scene provenance retains withdrawal, local world reversal and readiness restoration');
    check(play.moveInteraction.history.some((entry) => entry.type === 'direct-control.accepted'),
        'bounded Interaction provenance retains direct human actions');
    check(play.spatial.getRecent(24).some((entry) => entry.type === 'spatial.translationFollowEstablished'),
        'Spatial provenance retains the exact probe carrier changes');
    check(play.moveInteraction.history.length <= 24 && play.moveNetwork.history.length <= 24
        && recentScene.length <= 24 && play.spatial.getRecent(99).length <= 24,
    'Interaction, Move, Scene and Spatial histories remain bounded');
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'readiness withdrawal, rejection and repeated restoration never enter authored MapData');

    // Isolate the live-Motion regression from the deliberately held arrival
    // confirmation above. Complete the physical withdrawal performance but
    // do not accept its confirmation Move; replacing that live hand source
    // with a Scene-started restore is therefore a genuine observable change.
    play = await freshPlay(api, doc, win);
    const liveReady = reachBothReady(play, 'mark-first');
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'separated-readiness-probe');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'separated-readiness-probe');
    finishCurrentPerformance(play);
    const completedWithdrawalSource = play.moveNetwork.currentMoveId === id.withdraw;
    play.scene.triggerEvent(COOPERATIVE_ACCESS_REVERSAL_EVENTS.restore, { cause: 'live-external-regression' });
    tick(play);
    check(liveReady.complete && completedWithdrawalSource
        && play.moveNetwork.currentMoveId === reversal.restore,
    'genuinely live externally triggered Motion remains observable as a Move');

    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'STOP restores the readiness-withdrawal creation byte-identically');
    play = await freshPlay(api, doc, win);
    check(play.moveNetwork.currentMoveId === 'idle'
        && !play.spatial.inspectRelationship(RECIPROCAL_TOOL_CORE_ID)
        && !play.presentation.getActiveMotion(DOWNSTREAM_TARGET_CORE_ID, 'ambient'),
    'restart contains no stale readiness, probe relationship, relay result or Move truth');
    check(!play.scene.getRecentEvents(99)
        .some((entry) => Object.values(SEPARATED_READINESS_WITHDRAWAL_EVENTS).includes(entry.event)),
    'restart retains no stale readiness-withdrawal provenance');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'repeated PLAY/STOP leaves reversible shared-readiness authoring exact');

    if (persist) api.saveToLocalStorage();
    else iframe.remove();
    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__separatedSideReadinessWithdrawal = { map, frame: iframe };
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
