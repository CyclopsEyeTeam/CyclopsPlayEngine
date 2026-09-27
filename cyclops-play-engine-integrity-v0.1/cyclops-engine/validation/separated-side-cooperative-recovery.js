import {
    createSeparatedSideCooperativeRecoveryMapData,
    SEPARATED_SIDE_RECOVERY_SCENE_ID,
    SEPARATED_SIDE_RECOVERY_NETWORK_ID,
    SEPARATED_SIDE_RECOVERY_EVENTS,
    SEPARATED_SIDE_RECOVERY_MOVE_IDS,
    SEPARATED_SIDE_RECOVERY_PRESSURE,
} from '../src/content/seed/separatedSideCooperativeRecoveryVignette.js?v=1';
import {
    createCooperativeAccessReversalMapData,
    COOPERATIVE_ACCESS_REVERSAL_EVENTS,
    COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS,
    COOPERATIVE_ACCESS_REVERSAL_CLIPS,
} from '../src/content/seed/cooperativeAccessReversalVignette.js?v=separated-side-cooperative-recovery-v1-1';
import {
    COOPERATIVE_CONSEQUENCE_USE_EVENTS,
    COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS,
} from '../src/content/seed/cooperativeConsequenceUseVignette.js?v=separated-side-cooperative-recovery-v1-1';
import {
    COOPERATIVE_CALIBRATION_MOVE_IDS,
    COOPERATIVE_CALIBRATION_CLIPS,
} from '../src/content/seed/cooperativeCalibrationVignette.js?v=separated-side-cooperative-recovery-v1-1';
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
    DOWNSTREAM_CROSS_CLIP,
    DOWNSTREAM_APPROACH_CLIP,
    DOWNSTREAM_WORK_CLIP,
    getDownstreamParticipantPartIds,
    getDownstreamTargetPartIds,
} from '../src/content/seed/installedBeamDownstreamTaskVignette.js?v=separated-side-cooperative-recovery-v1-1';
import { WORKSHOP_READABILITY_POSITIONS } from '../src/content/seed/workshopReadabilityCompositionVignette.js?v=separated-side-cooperative-recovery-v1-1';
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
    iframe.src = `../map.html?separated-side-cooperative-recovery-validation=${Date.now()}`;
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

function presented(play, entityId, slot = 'transient') {
    const value = play.spatial.inspect(entityId, { slot }).presentedPosition;
    return { x: value.x, y: value.y };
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

function available(play, moveId) {
    return play.moveNetwork.getOutgoingMoves().some((entry) => entry.available && entry.move?.id === moveId);
}

function requestRejected(play, moveId, cause) {
    const beforeMove = play.moveNetwork.currentMoveId;
    const before = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    const result = play.moveNetwork.requestMove(moveId, { cause });
    tick(play);
    const after = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    return !result.accepted && play.moveNetwork.currentMoveId === beforeMove
        && near(before.x, after.x) && near(before.y, after.y);
}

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
    const use = COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS;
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
    const far = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-reversal-probe');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-reversal-probe');
    finishCurrentPerformance(play);
    return {
        orderOkay,
        crossed: far,
        separated: play.moveNetwork.currentMoveId === reversal.withdrawArrive,
        trolley: position(play, DOWNSTREAM_PARTICIPANT_CORE_ID),
        probeRelation: play.spatial.inspectRelationship(RECIPROCAL_TOOL_CORE_ID),
        barrier: position(play, `${BEAM_MACHINE_BARRIER_ID}--shutter-top`),
        statusClip: play.presentation.getActiveMotion(`${BEAM_MACHINE_ID}--status`, 'ambient')?.clip?.id,
        approachAvailable: available(play, use.approach),
        markAvailable: available(play, SEPARATED_SIDE_RECOVERY_MOVE_IDS.markRestoreFirst),
    };
}

function completeMarkFirst(play) {
    const id = SEPARATED_SIDE_RECOVERY_MOVE_IDS;
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'separated-recovery-mark');
    const restoreClip = play.presentation.getActiveMotion(DRAWPLAYER_RIGHT_HAND_ID, 'transient')?.clip?.id;
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'separated-recovery-mark');
    finishCurrentPerformance(play);
    return {
        complete: play.moveNetwork.currentMoveId === id.markRestoredFirst,
        restoreClip,
        relation: play.spatial.inspectRelationship(RECIPROCAL_TOOL_CORE_ID),
        pressAvailable: available(play, COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS.reopen),
        returnAvailable: available(play, COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS.return),
        statusClip: play.presentation.getActiveMotion(`${BEAM_MACHINE_ID}--status`, 'ambient')?.clip?.id,
    };
}

const relayInteractionId = () => getDownstreamTargetPartIds().find((entityId) => entityId.endsWith('--post-left'));

function completeTrolleyFirst(play) {
    const use = COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS;
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-use-trolley-traverse');
    finishCurrentPerformance(play);
    chooseRole(play, relayInteractionId(), 'cooperative-use-far-side-work');
    finishCurrentPerformance(play);
    chooseRole(play, relayInteractionId(), 'cooperative-use-far-side-work');
    const workClip = play.presentation.getActiveMotion(DOWNSTREAM_TARGET_CORE_ID, 'ambient')?.clip?.id;
    finishCurrentPerformance(play);
    chooseRole(play, relayInteractionId(), 'cooperative-use-far-side-work');
    finishCurrentPerformance(play);
    return {
        complete: play.moveNetwork.currentMoveId === use.workComplete,
        workClip,
        relayPosition: position(play, DOWNSTREAM_TARGET_CORE_ID),
        pressAvailable: available(play, COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS.reopen),
        returnAvailable: available(play, COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS.return),
        statusClip: play.presentation.getActiveMotion(`${BEAM_MACHINE_ID}--status`, 'ambient')?.clip?.id,
    };
}

function completeMarkAfterTrolley(play, { interrupt = false } = {}) {
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-reversal-probe');
    let interrupted = false;
    let resumed = false;
    if (interrupt) {
        setProgress(play, 0.42);
        chooseRole(play, DRAWPLAYER_CORE_ID, 'cooperative-reversal-interrupt');
        interrupted = play.moveNetwork.currentMoveId === reversal.restoreInterrupt;
        finishCurrentPerformance(play);
        chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-reversal-probe');
        resumed = play.moveNetwork.currentMoveId === reversal.restoreResume;
    }
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-reversal-probe');
    finishCurrentPerformance(play);
    return {
        complete: play.moveNetwork.currentMoveId === reversal.restoreArrive,
        interrupted,
        resumed,
        relation: play.spatial.inspectRelationship(RECIPROCAL_TOOL_CORE_ID),
        pressAvailable: available(play, reversal.reopen),
        statusClip: play.presentation.getActiveMotion(`${BEAM_MACHINE_ID}--status`, 'ambient')?.clip?.id,
    };
}

function completeTrolleyAfterMark(play, { interrupt = false } = {}) {
    const id = SEPARATED_SIDE_RECOVERY_MOVE_IDS;
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'separated-recovery-trolley');
    finishCurrentPerformance(play);
    chooseRole(play, relayInteractionId(), 'separated-recovery-relay');
    finishCurrentPerformance(play);
    chooseRole(play, relayInteractionId(), 'separated-recovery-relay');
    let paused = false;
    let resumed = false;
    let committedAtInterrupt = null;
    let presentedAtInterrupt = null;
    if (interrupt) {
        setProgress(play, 0.46);
        presentedAtInterrupt = presented(play, DOWNSTREAM_TARGET_CORE_ID, 'ambient');
        chooseRole(play, DRAWPLAYER_CORE_ID, 'separated-recovery-switch');
        committedAtInterrupt = position(play, DOWNSTREAM_TARGET_CORE_ID);
        paused = play.moveNetwork.currentMoveId === id.trolleyServiceInterrupt
            && !!play.presentation.getActiveMotion(DOWNSTREAM_TARGET_CORE_ID, 'ambient')?.paused;
        finishCurrentPerformance(play);
        chooseRole(play, relayInteractionId(), 'separated-recovery-relay');
        resumed = play.moveNetwork.currentMoveId === id.trolleyServiceResume;
    }
    finishCurrentPerformance(play);
    chooseRole(play, relayInteractionId(), 'separated-recovery-relay');
    finishCurrentPerformance(play);
    return {
        complete: play.moveNetwork.currentMoveId === id.trolleyRestoredAfterMark,
        paused,
        resumed,
        committedAtInterrupt,
        presentedAtInterrupt,
        pressAvailable: available(play, COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS.reopen),
        statusClip: play.presentation.getActiveMotion(`${BEAM_MACHINE_ID}--status`, 'ambient')?.clip?.id,
    };
}

function completeTrolleyDuringMark(play) {
    const id = SEPARATED_SIDE_RECOVERY_MOVE_IDS;
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'separated-recovery-trolley');
    const markCommit = play.spatial.getRecent(24).findLast((entry) =>
        entry.type === 'spatial.committed'
        && entry.cause === SEPARATED_SIDE_RECOVERY_EVENTS.trolleyApproachDuringMark);
    const markAfter = position(play, DRAWPLAYER_RIGHT_HAND_ID);
    const markPresented = presented(play, DRAWPLAYER_RIGHT_HAND_ID);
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
        markCommit,
        markAfter,
        markPresented,
        probeRelation: play.spatial.inspectRelationship(RECIPROCAL_TOOL_CORE_ID),
        pressAvailable: available(play, COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS.reopen),
        returnAvailable: available(play, COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS.return),
    };
}

function resumeMarkAfterTrolley(play, { interrupt = false } = {}) {
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-reversal-probe');
    const resumedAt = play.presentation.getActiveMotion(DRAWPLAYER_RIGHT_HAND_ID, 'transient')?.timeMs;
    let interrupted = false;
    let resumedAgain = false;
    if (interrupt) {
        setProgress(play, 0.64);
        chooseRole(play, DRAWPLAYER_CORE_ID, 'cooperative-reversal-interrupt');
        interrupted = play.moveNetwork.currentMoveId === reversal.restoreInterrupt;
        finishCurrentPerformance(play);
        chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-reversal-probe');
        resumedAgain = play.moveNetwork.currentMoveId === reversal.restoreResume;
    }
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-reversal-probe');
    finishCurrentPerformance(play);
    return {
        complete: play.moveNetwork.currentMoveId === reversal.restoreArrive,
        resumedAt,
        interrupted,
        resumedAgain,
        pressAvailable: available(play, reversal.reopen),
        relation: play.spatial.inspectRelationship(RECIPROCAL_TOOL_CORE_ID),
    };
}

function reopenAndReturn(play, { interruptReturn = false } = {}) {
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    chooseRole(play, BEAM_MACHINE_ACTUATOR_ID, 'cooperative-reversal-reopen');
    const openClip = play.presentation.getActiveMotion(`${BEAM_MACHINE_BARRIER_ID}--shutter-top`, 'ambient')?.clip?.id;
    finishCurrentPerformance(play);
    const returnAvailable = available(play, reversal.return);
    const before = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-reversal-return');
    let interrupted = false;
    let resumed = false;
    if (interruptReturn) {
        setProgress(play, 0.48);
        chooseRole(play, DRAWPLAYER_CORE_ID, 'cooperative-reversal-interrupt');
        interrupted = play.moveNetwork.currentMoveId === reversal.returnInterrupt;
        finishCurrentPerformance(play);
        chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-reversal-return');
        resumed = play.moveNetwork.currentMoveId === reversal.returnResume;
    }
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-reversal-return');
    finishCurrentPerformance(play);
    tick(play);
    return {
        openClip,
        returnAvailable,
        before,
        after: position(play, DOWNSTREAM_PARTICIPANT_CORE_ID),
        interrupted,
        resumed,
        finalMove: play.moveNetwork.currentMoveId,
        finalPhase: play.moveNetwork.currentPhase,
    };
}

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const markII = await fetch('../src/content/seed/drawplayer-mark-ii.map.json').then((response) => response.json());
    const parent = createCooperativeAccessReversalMapData(markII);
    const map = createSeparatedSideCooperativeRecoveryMapData(markII);
    const network = map.moveNetworkDefinition;
    const id = SEPARATED_SIDE_RECOVERY_MOVE_IDS;
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    const use = COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS;
    const probeIds = getReciprocalToolPartIds();
    const trolleyIds = getDownstreamParticipantPartIds();
    const authoredBarrier = map.entities.find((entry) => entry.id === `${BEAM_MACHINE_BARRIER_ID}--shutter-top`).position;
    const terminalValue = (clipId, property) => {
        const clip = map.motionClips.find((entry) => entry.id === clipId);
        return clip?.tracks.find((entry) => entry.property === property)?.keyframes.at(-1)?.value ?? 0;
    };
    const crossTravel = {
        x: terminalValue(DOWNSTREAM_CROSS_CLIP, 'offsetX'),
        y: terminalValue(DOWNSTREAM_CROSS_CLIP, 'offsetY'),
    };

    check(map.sceneId === SEPARATED_SIDE_RECOVERY_SCENE_ID && network.id === SEPARATED_SIDE_RECOVERY_NETWORK_ID,
        'one Scene and finite Move Network identify separated-side cooperative recovery');
    check(map.entities.length === parent.entities.length && map.compounds.length === parent.compounds.length,
        'the exact reversal entity/compound structure is retained without a recovery test arrangement');
    check(probeIds.every((entityId) => map.entities.filter((entry) => entry.id === entityId).length === 1)
        && trolleyIds.every((entityId) => map.entities.filter((entry) => entry.id === entityId).length === 1),
    'the same probe and trolley remain ordinary single World identities');
    check(map.motionClips.length === parent.motionClips.length,
        'separated recovery adds no Motion clip and reuses all existing performance language');
    check(map.sceneDefinition.bindings.length === parent.sceneDefinition.bindings.length + 5
        && Object.values(SEPARATED_SIDE_RECOVERY_EVENTS).every((event) => map.sceneDefinition.bindings.some((binding) => binding.event === event)),
    'five new semantic Scene events conduct only the missing branch-specific responses');
    check(network.moves.length === parent.moveNetworkDefinition.moves.length + 12,
        'twelve finite Moves distinguish Mark-only, trolley-only, interruption and both-ready paths');
    check(network.links.length === parent.moveNetworkDefinition.links.length + 16,
        'sixteen links express two independent contributions without a predicate runtime');
    check(network.routes.length === parent.moveNetworkDefinition.routes.length + 1
        && network.routes.filter((route) => route.id.startsWith('separated-side-recovery-')).length === 5,
    'five complete recovery routes replace four older one-order reversal routes');
    check(network.directControl.roles.length === parent.moveNetworkDefinition.directControl.roles.length + 4,
        'four direct roles expose near-side work, far-side work and interruption through ordinary interaction');
    check(network.links.some((link) => link.from === reversal.withdrawArrive && link.to === id.markRestoreFirst)
        && network.links.some((link) => link.from === reversal.withdrawArrive && link.to === use.approach),
    'the real closed-access state exposes either local contribution first');
    check(!network.links.some((link) => [id.markRestoredFirst, use.workComplete].includes(link.from)
        && [reversal.reopen, reversal.return].includes(link.to)),
    'neither single completed contribution links directly to press or return');
    check(network.links.some((link) => link.from === id.trolleyRestoredAfterMark && link.to === reversal.reopen)
        && network.links.some((link) => link.from === reversal.restoreArrive && link.to === reversal.reopen),
    'each ordering converges on shared operation availability only after both real contributions');
    check(network.links.some((link) => link.from === id.markRestoreFirst && link.to === id.trolleyApproachDuringMark)
        && network.links.some((link) => link.from === id.trolleyRestoredDuringMark && link.to === reversal.restoreResume),
    'Mark restoration may be interrupted by far-side work and resume from the same authored playhead');
    check(network.links.some((link) => link.from === id.trolleyServiceAfterMark && link.to === id.trolleyServiceInterrupt)
        && network.links.some((link) => link.from === id.trolleyServiceInterrupt && link.to === id.trolleyServiceResume),
    'far-side relay service may be interrupted and resumed without counting partial work');
    check(!network.links.some((link) => [id.markRestoredFirst, use.workComplete, id.trolleyRestoredDuringMark]
        .includes(link.from) && link.to === reversal.return)
        && network.links.some((link) => link.from === reversal.reopen && link.to === reversal.return),
    'fresh shared machine operation remains distinct from preparation and alone exposes return');
    check(Object.values(SEPARATED_SIDE_RECOVERY_PRESSURE).every((value) => typeof value === 'string')
        && SEPARATED_SIDE_RECOVERY_PRESSURE.finiteSeparatedReadiness.startsWith('SUFFICIENT')
        && SEPARATED_SIDE_RECOVERY_PRESSURE.generalizedPredicates.startsWith('NOT EARNED')
        && SEPARATED_SIDE_RECOVERY_PRESSURE.runtimeArchitecture.startsWith('NO NEW SEAM EARNED'),
    'finite separated readiness remains sufficient and earns no runtime architecture');
    check(!map.entities.some((entry) => entry.components?.remoteCooperation || entry.components?.predicate
        || entry.components?.cooperativeSynchronization || entry.components?.task || entry.components?.zone
        || entry.components?.inventory || entry.components?.capability || entry.components?.navigation
        || entry.components?.persistentRuntime),
    'no cooperation, predicate, synchronization, task, zone, inventory, capability, navigation or persistence truth was added');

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
        `separated recovery authoring survives save/reload byte-identically [${authoredBytes.length} bytes]`);

    // Run 1 — Mark first, trolley second, explicit press, physical return.
    let play = await freshPlay(api, doc, win);
    const run1Start = establishSeparatedState(play, 'mark-first');
    check(run1Start.orderOkay && run1Start.separated && run1Start.markAvailable && run1Start.approachAvailable,
        'Run 1: genuine cooperation, press, crossing and withdrawal produce two available local recovery choices');
    check(near(run1Start.trolley.x - WORKSHOP_READABILITY_POSITIONS.trolleyStart.x,
        crossTravel.x + 80, 1.5) && near(run1Start.trolley.y, 270, 1.5),
    `Run 1: trolley begins recovery at truthful far-side World coordinates [${run1Start.trolley.x.toFixed(1)},${run1Start.trolley.y.toFixed(1)}]`);
    check(run1Start.probeRelation?.carrierId === DRAWPLAYER_RIGHT_HAND_ID
        && near(run1Start.barrier.x, authoredBarrier.x) && near(run1Start.barrier.y, authoredBarrier.y),
    'Run 1: Mark remains near-side with the removed probe while the barrier is physically closed');
    check(run1Start.statusClip === COOPERATIVE_ACCESS_REVERSAL_CLIPS.withdrawArrived,
        'Run 1: withdrawal retires the old both-ready presentation before recovery begins');
    check(requestRejected(play, reversal.reopen, 'run-1-neither-press')
        && requestRejected(play, reversal.return, 'run-1-neither-return'),
    'Run 1: neither contribution permits a premature press or stale return');
    const run1Mark = completeMarkFirst(play);
    check(run1Mark.complete && run1Mark.restoreClip === COOPERATIVE_ACCESS_REVERSAL_CLIPS.probeRestore
        && run1Mark.relation?.carrierId === ALIGNMENT_FIXTURE_LIGHT_ID,
    'Run 1: Mark restores and reseats the exact near-side probe through existing Motion and Spatial Commit');
    check(!run1Mark.pressAvailable && !run1Mark.returnAvailable
        && run1Mark.statusClip !== COOPERATIVE_CALIBRATION_CLIPS.centralReady,
    'Run 1: Mark-only completion leaves access closed and shared readiness withheld');
    const run1Trolley = completeTrolleyAfterMark(play);
    check(run1Trolley.complete && run1Trolley.pressAvailable
        && run1Trolley.statusClip === COOPERATIVE_CALIBRATION_CLIPS.centralReady,
    'Run 1: far-side service completes the second branch and visibly exposes shared readiness');
    check(requestRejected(play, reversal.return, 'run-1-both-before-press-return'),
        'Run 1: both contributions still do not substitute for fresh human operation');
    const run1Return = reopenAndReturn(play);
    check(run1Return.openClip === COOPERATIVE_CALIBRATION_CLIPS.machineOperate && run1Return.returnAvailable,
        'Run 1: the existing shared press genuinely reopens the physical barrier');
    check(run1Return.finalMove === reversal.returnArrive && run1Return.finalPhase === 'complete'
        && near(run1Return.after.x, WORKSHOP_READABILITY_POSITIONS.trolleyStart.x, 1.5)
        && near(run1Return.after.y, WORKSHOP_READABILITY_POSITIONS.trolleyStart.y, 1.5),
    `Run 1: the same trolley returns physically to its near-side station [${run1Return.after.x.toFixed(1)},${run1Return.after.y.toFixed(1)}]`);

    // Run 2 — trolley first, Mark second.
    play = await freshPlay(api, doc, win);
    const run2Start = establishSeparatedState(play, 'trolley-first');
    const run2Trolley = completeTrolleyFirst(play);
    check(run2Start.orderOkay && run2Start.separated && run2Trolley.complete
        && run2Trolley.workClip === DOWNSTREAM_WORK_CLIP,
    'Run 2: the far-side trolley independently completes real relay work first');
    check(!run2Trolley.pressAvailable && !run2Trolley.returnAvailable
        && run2Trolley.statusClip !== COOPERATIVE_CALIBRATION_CLIPS.centralReady,
    'Run 2: trolley-only completion neither presents shared readiness nor opens return');
    check(play.spatial.inspectRelationship(RECIPROCAL_TOOL_CORE_ID)?.carrierId === DRAWPLAYER_RIGHT_HAND_ID,
        'Run 2: far-side work cannot magically manipulate Mark III or the near-side probe');
    const run2Mark = completeMarkAfterTrolley(play);
    check(run2Mark.complete && run2Mark.relation?.carrierId === ALIGNMENT_FIXTURE_LIGHT_ID
        && run2Mark.pressAvailable && run2Mark.statusClip === COOPERATIVE_CALIBRATION_CLIPS.centralReady,
    'Run 2: later near-side restoration combines with preserved trolley work into both-ready truth');
    const run2Return = reopenAndReturn(play);
    check(run2Return.finalMove === reversal.returnArrive
        && near(run2Return.after.x, WORKSHOP_READABILITY_POSITIONS.trolleyStart.x, 1.5),
    'Run 2: trolley-first recovery reaches the same explicit reopen and truthful homecoming');

    // Run 3 — interrupt Mark with the separated trolley, finish far-side,
    // resume the same Mark restoration.
    play = await freshPlay(api, doc, win);
    establishSeparatedState(play, 'mark-first');
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'separated-recovery-mark');
    setProgress(play, 0.41);
    const run3PartialProbe = presented(play, RECIPROCAL_TOOL_CORE_ID);
    const run3Trolley = completeTrolleyDuringMark(play);
    const committedHand = run3Trolley.markCommit?.entities.find(({ entityId }) => entityId === DRAWPLAYER_RIGHT_HAND_ID);
    const committedProbe = run3Trolley.markCommit?.entities.find(({ entityId }) => entityId === RECIPROCAL_TOOL_CORE_ID);
    check(run3Trolley.complete && run3Trolley.markPaused
        && run3Trolley.markCommit?.paused && committedHand && committedProbe
        && near(run3Trolley.markAfter.x, committedHand.to.x, 0.001)
        && near(run3Trolley.markAfter.y, committedHand.to.y, 0.001)
        && near(run3Trolley.markPresented.x, run3Trolley.markAfter.x, 0.001)
        && near(run3Trolley.markPresented.y, run3Trolley.markAfter.y, 0.001)
        && near(committedHand.delta.x, committedProbe.delta.x, 0.001)
        && near(committedHand.delta.y, committedProbe.delta.y, 0.001),
    'Run 3: switching sides commits and pauses Mark at current restoration truth before trolley work proceeds');
    check(run3Trolley.probeRelation?.carrierId === DRAWPLAYER_RIGHT_HAND_ID
        && !run3Trolley.pressAvailable && !run3Trolley.returnAvailable,
    'Run 3: completed far-side work plus partial Mark Motion still counts as trolley-only');
    const run3Mark = resumeMarkAfterTrolley(play);
    check(run3Mark.complete && run3Mark.resumedAt > 0
        && run3Mark.relation?.carrierId === ALIGNMENT_FIXTURE_LIGHT_ID && run3Mark.pressAvailable,
    `Run 3: Mark resumes the same interrupted restoration and finishes both-ready [paused probe ${run3PartialProbe.x.toFixed(1)},${run3PartialProbe.y.toFixed(1)}]`);
    const run3Return = reopenAndReturn(play);
    check(run3Return.finalMove === reversal.returnArrive,
        'Run 3: interrupted Mark-first recovery resolves deterministically through explicit press and return');

    // Run 4 — Mark completes, trolley work is interrupted and resumes.
    play = await freshPlay(api, doc, win);
    establishSeparatedState(play, 'trolley-first');
    completeMarkFirst(play);
    const run4Trolley = completeTrolleyAfterMark(play, { interrupt: true });
    check(run4Trolley.paused && run4Trolley.resumed
        && near(run4Trolley.committedAtInterrupt.x, run4Trolley.presentedAtInterrupt.x, 1.5)
        && near(run4Trolley.committedAtInterrupt.y, run4Trolley.presentedAtInterrupt.y, 1.5),
    'Run 4: switching to Mark pauses relay service at current world expression and trolley resumes that playhead');
    check(run4Trolley.complete && run4Trolley.pressAvailable
        && run4Trolley.statusClip === COOPERATIVE_CALIBRATION_CLIPS.centralReady,
    'Run 4: partial trolley work never counts; only resumed completion produces both-ready');
    const run4Return = reopenAndReturn(play);
    check(run4Return.finalMove === reversal.returnArrive,
        'Run 4: interrupted trolley-second recovery reopens and returns cleanly');

    // Run 5 — repeated participant switching and premature requests.
    play = await freshPlay(api, doc, win);
    establishSeparatedState(play, 'mark-first');
    check(requestRejected(play, reversal.reopen, 'run-5-neither-press')
        && requestRejected(play, reversal.return, 'run-5-neither-return'),
    'Run 5: repeated premature operation and return intent reject at the initial separated state');
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'separated-recovery-mark');
    setProgress(play, 0.36);
    check(requestRejected(play, reversal.reopen, 'run-5-partial-mark-press')
        && requestRejected(play, reversal.return, 'run-5-partial-mark-return'),
    'Run 5: partial Mark work does not expose hidden readiness');
    const run5Trolley = completeTrolleyDuringMark(play);
    check(run5Trolley.complete && requestRejected(play, reversal.reopen, 'run-5-trolley-only-press')
        && requestRejected(play, reversal.return, 'run-5-trolley-only-return'),
    'Run 5: completed trolley work with Mark paused still rejects stale operation and return');
    const run5Mark = resumeMarkAfterTrolley(play, { interrupt: true });
    check(run5Mark.interrupted && run5Mark.resumedAgain && run5Mark.complete && run5Mark.pressAvailable,
        'Run 5: repeated participant switching preserves the same Mark playhead and eventually reaches both-ready');
    check(requestRejected(play, reversal.return, 'run-5-both-before-press'),
        'Run 5: both-ready still withholds return until explicit machine operation');
    const run5Return = reopenAndReturn(play, { interruptReturn: true });
    check(run5Return.interrupted && run5Return.resumed
        && run5Return.finalMove === reversal.returnArrive
        && near(run5Return.after.x, WORKSHOP_READABILITY_POSITIONS.trolleyStart.x, 1.5)
        && near(run5Return.after.y, WORKSHOP_READABILITY_POSITIONS.trolleyStart.y, 1.5),
    'Run 5: interrupted return resumes the same physical journey and commits home exactly once');
    tick(play);
    check(play.moveNetwork.currentMoveId === reversal.returnArrive,
        'completed held Motion cannot overwrite accepted return-arrival Move identity after Spatial Commit');

    const sceneEvents = play.scene.getRecentEvents(24);
    check(sceneEvents.some((entry) => entry.event === SEPARATED_SIDE_RECOVERY_EVENTS.trolleyApproachDuringMark)
        && sceneEvents.some((entry) => entry.event === COOPERATIVE_CONSEQUENCE_USE_EVENTS.work)
        && sceneEvents.some((entry) => entry.event === COOPERATIVE_ACCESS_REVERSAL_EVENTS.restoreResume)
        && sceneEvents.some((entry) => entry.event === COOPERATIVE_ACCESS_REVERSAL_EVENTS.restoreArrive),
    'Scene provenance retains independent far-side work and resumed near-side restoration branches');
    check(play.moveNetwork.history.some((entry) => entry.type === 'move.rejected')
        && play.moveInteraction.history.some((entry) => entry.type === 'direct-control.accepted'),
    'Move and direct Interaction provenance retain rejected premature intent and accepted human decisions');
    check(play.spatial.getRecent(24).some((entry) => entry.type === 'spatial.translationFollowEstablished')
        && play.spatial.getRecent(24).some((entry) => entry.type === 'spatial.committed'
            && entry.entities?.some((entity) => trolleyIds.includes(entity.entityId))),
    'Spatial provenance records the restored probe relation and trolley return truth');
    check(play.manaic.getRecentImpulses(48).some((entry) => entry.impulse?.sourceEvent?.event
        ?.includes('installed-beam.downstream.work')),
    'far-side contribution retains its ordinary Manaic consequence and does not become cooperation state');
    check(play.moveInteraction.history.length <= 24 && play.moveNetwork.history.length <= 24
        && sceneEvents.length <= 24 && play.spatial.getRecent(99).length <= 24
        && play.manaic.getRecentImpulses(99).length <= 48,
    'Interaction, Move, Scene, Spatial and Manaic histories remain bounded');
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'separation, contributions, readiness, interruptions and return never enter authored MapData');

    play.scene.triggerEvent(COOPERATIVE_ACCESS_REVERSAL_EVENTS.restore, { cause: 'live-external-regression' });
    tick(play);
    check(play.moveNetwork.currentMoveId === reversal.restore,
        'genuinely live externally triggered Motion remains observable as a Move');

    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'STOP restores the complete separated recovery creation byte-identically');
    play = await freshPlay(api, doc, win);
    const restartedTrolley = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    check(play.moveNetwork.currentMoveId === 'idle'
        && near(restartedTrolley.x, WORKSHOP_READABILITY_POSITIONS.trolleyStart.x)
        && near(restartedTrolley.y, WORKSHOP_READABILITY_POSITIONS.trolleyStart.y),
    `restart restores authored participants and initial finite availability [${restartedTrolley.x.toFixed(1)},${restartedTrolley.y.toFixed(1)}]`);
    check(!play.spatial.inspectRelationship(RECIPROCAL_TOOL_CORE_ID)
        && !play.presentation.getActiveMotion(`${BEAM_MACHINE_BARRIER_ID}--shutter-top`, 'ambient')
        && !play.presentation.getActiveMotion(DOWNSTREAM_TARGET_CORE_ID, 'ambient'),
    'restart retains no stale relationship, access, relay contribution or readiness presentation');
    check(!play.scene.getRecentEvents(99).some((entry) => Object.values(SEPARATED_SIDE_RECOVERY_EVENTS).includes(entry.event)),
        'restart retains no stale separated-recovery provenance or cooperative runtime truth');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'repeated PLAY/STOP leaves separated cooperative authoring exact');

    if (persist) api.saveToLocalStorage();
    else iframe.remove();
    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__separatedSideCooperativeRecovery = { map, frame: iframe };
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
