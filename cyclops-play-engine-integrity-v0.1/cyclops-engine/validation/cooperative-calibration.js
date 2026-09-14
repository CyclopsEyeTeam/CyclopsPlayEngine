import {
    createCooperativeCalibrationMapData,
    COOPERATIVE_CALIBRATION_SCENE_ID,
    COOPERATIVE_CALIBRATION_NETWORK_ID,
    COOPERATIVE_CALIBRATION_EVENTS,
    COOPERATIVE_CALIBRATION_MOVE_IDS,
    COOPERATIVE_CALIBRATION_CLIPS,
    COOPERATIVE_CALIBRATION_PRESSURE,
} from '../src/content/seed/cooperativeCalibrationVignette.js?v=cooperative-calibration-v1-3';
import {
    createMarkTrolleyProbeHandoffMapData,
} from '../src/content/seed/markTrolleyProbeHandoffVignette.js?v=cooperative-calibration-v1-1';
import {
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
import {
    BEAM_MACHINE_ACTUATOR_ID,
    BEAM_MACHINE_BARRIER_ID,
    BEAM_MACHINE_ID,
    MACHINE_OPERATION_PROFILE_ID,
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
const near = (actual, expected, epsilon = 0.6) => Math.abs(actual - expected) <= epsilon;
const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
const frame = (win) => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    win.requestAnimationFrame(finish);
    win.setTimeout(finish, 60);
});

async function bootMap() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?cooperative-calibration-validation=${Date.now()}`;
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
        .findIndex((entry) => entry.id === `move-control:${roleId}`);
}

function chooseRole(play, entityId, roleId) {
    const index = discoverRole(play, entityId, roleId);
    if (index < 0) throw new Error(`Role ${roleId} is not discoverable on ${entityId}`);
    pressEntity(play, entityId, 2);
    const buttons = [...play.contextMenu.el.querySelectorAll('.cyclops-context-menu__item')];
    buttons[index]?.click();
    tick(play);
    return play.moveNetwork.currentMoveId;
}

function focusEntityWithoutAction(play, entityId) {
    pressEntity(play, entityId, 2);
    play.contextMenu.hide();
    tick(play);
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

function moved(a, b, epsilon = 0.6) {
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

function hasCarrier(play, partIds, carrierId) {
    const active = relationships(play, partIds);
    return active.length === partIds.length && active.every((entry) => entry.carrierId === carrierId);
}

function finalAvailable(play) {
    return play.moveNetwork.getOutgoingMoves().some((entry) => entry.available
        && entry.move?.id === COOPERATIVE_CALIBRATION_MOVE_IDS.finalOperate);
}

function requestRejectedFinal(play, cause) {
    const before = play.moveNetwork.currentMoveId;
    const result = play.moveNetwork.requestMove(COOPERATIVE_CALIBRATION_MOVE_IDS.finalOperate, { cause });
    tick(play);
    return !result.accepted && play.moveNetwork.currentMoveId === before;
}

function finishMarkContribution(play, ids, suffix) {
    chooseRole(play, DRAWPLAYER_CORE_ID, 'cooperative-mark-travel');
    finishCurrentPerformance(play);
    chooseRole(play, ALIGNMENT_FIXTURE_LIGHT_ID, 'cooperative-zone-a-prepare');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-probe-acquire');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-probe-seat');
    finishCurrentPerformance(play);
    return play.moveNetwork.currentMoveId === ids[`markSeat${suffix}`];
}

function finishTrolleyContribution(play, ids, suffix) {
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-trolley-travel');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_TARGET_LENS_ID, 'cooperative-zone-b-regulate');
    finishCurrentPerformance(play);
    return play.moveNetwork.currentMoveId === ids[`trolleyRegulate${suffix}`];
}

function finishFinal(play, ids) {
    chooseRole(play, BEAM_MACHINE_ACTUATOR_ID, 'cooperative-final-operate');
    const started = play.moveNetwork.currentMoveId === ids.finalOperate;
    const barrierMotion = play.presentation.getActiveMotion(`${BEAM_MACHINE_BARRIER_ID}--shutter-top`, 'ambient');
    finishCurrentPerformance(play);
    return started && barrierMotion?.clip?.id === COOPERATIVE_CALIBRATION_CLIPS.machineOperate;
}

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const markII = await fetch('../src/content/seed/drawplayer-mark-ii.map.json').then((response) => response.json());
    const parent = createMarkTrolleyProbeHandoffMapData(markII);
    const map = createCooperativeCalibrationMapData(markII);
    const network = map.moveNetworkDefinition;
    const id = COOPERATIVE_CALIBRATION_MOVE_IDS;
    const toolIds = getReciprocalToolPartIds();

    check(map.sceneId === COOPERATIVE_CALIBRATION_SCENE_ID && network.id === COOPERATIVE_CALIBRATION_NETWORK_ID,
        'one Scene and finite Move Network identify the cooperative creation');
    check(map.entities.length === parent.entities.length && map.compounds.length === parent.compounds.length,
        'the exact preserved two-zone workshop, participants, probe and mechanisms are reused without additions');
    check(toolIds.every((entityId) => map.entities.filter((entry) => entry.id === entityId).length === 1),
        'the existing three-part service probe remains one exact World identity');
    check(network.moves.length === 22 && network.links.length === 24 && network.routes.length === 4,
        '22 Moves, 24 links and four routes express the four bounded readiness situations');
    check(network.directControl.roles.length === 7,
        'seven direct roles expose two participants, two places, the probe and final press without task UI');
    check(Object.values(COOPERATIVE_CALIBRATION_EVENTS).every((event) => map.sceneDefinition.bindings.some((binding) => binding.event === event)),
        'six new Scene events conduct only the missing contribution, resume and final meanings');
    check(Object.values(COOPERATIVE_CALIBRATION_CLIPS).every((clipId) => map.motionClips.some((clip) => clip.id === clipId
        || clip.id.startsWith(`${clipId}-`))),
    'all preparation and shared-consequence expression uses existing authored Motion vocabulary');
    check(network.links.filter((link) => link.from === 'idle').length === 2,
        'neither-ready exposes exactly the two genuine participant choices');
    check(!network.links.some((link) => link.from === id.markSeatFirst && link.to === id.finalOperate)
        && !network.links.some((link) => link.from === id.trolleyRegulateFirst && link.to === id.finalOperate),
    'neither single-contribution state can expose the final operation');
    check(network.links.some((link) => link.from === id.trolleyRegulateAfterMark && link.to === id.finalOperate)
        && network.links.some((link) => link.from === id.markSeatAfterTrolley && link.to === id.finalOperate),
    'both order-specific completed states alone expose the shared operation');
    check(network.links.some((link) => link.from === id.markTravelFirst && link.to === id.trolleyTravelDuringMark)
        && network.links.some((link) => link.from === id.trolleyTravelFirst && link.to === id.markTravelDuringTrolley),
    'both participant journeys have one explicit interruption/replacement path');
    check(map.sceneDefinition.bindings.find((binding) => binding.event === COOPERATIVE_CALIBRATION_EVENTS.markSeatFirst)?.responses
        .some((response) => response.effect === 'establish-translation-follow' && response.carrierId === ALIGNMENT_FIXTURE_LIGHT_ID),
    'Mark contribution is a real probe-to-fixture spatial relationship, not a hidden readiness flag');
    check(map.sceneDefinition.bindings.find((binding) => binding.event === COOPERATIVE_CALIBRATION_EVENTS.trolleyRegulateFirst)?.responses
        .some((response) => response.targetId === DOWNSTREAM_TARGET_LENS_ID),
    'trolley contribution is a spatially separate ordinary regulator response');
    check(map.sceneDefinition.bindings.find((binding) => binding.event === COOPERATIVE_CALIBRATION_EVENTS.finalOperate)?.responses
        .some((response) => response.system === 'manaic' && response.effect === MACHINE_OPERATION_PROFILE_ID),
    'final operation reuses the existing machine Manaic profile and its domain owners');
    check(!map.entities.some((entry) => entry.components?.cooperation || entry.components?.task
        || entry.components?.objective || entry.components?.condition || entry.components?.predicate
        || entry.components?.capability || entry.components?.inventory || entry.components?.ownership
        || entry.components?.synchronization || entry.components?.navigation || entry.components?.ai),
    'no cooperation, task, objective, condition, capability, inventory, synchronization, navigation or AI truth was added');
    check(COOPERATIVE_CALIBRATION_PRESSURE.finiteCooperativeReadiness.startsWith('SUFFICIENT')
        && COOPERATIVE_CALIBRATION_PRESSURE.worldConditionedAvailability.startsWith('NOT EARNED')
        && COOPERATIVE_CALIBRATION_PRESSURE.generalizedPredicatesConditions === 'NOT EARNED',
    'finite readiness is sufficient and generalized world conditions remain unearned');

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
        `cooperative authoring survives save/reload byte-identically [${authoredBytes.length} bytes]`);

    // Run 1: Mark contribution first, then trolley, then explicit useful operation.
    let play = await freshPlay(api, doc, win);
    check(!finalAvailable(play) && requestRejectedFinal(play, 'run-1-neither-ready'),
        'Run 1: final operation is absent and rejects while neither contribution is complete');
    check(finishMarkContribution(play, id, 'First'),
        'Run 1: Mark III explicitly prepares, acquires and seats the same probe');
    check(hasCarrier(play, toolIds, ALIGNMENT_FIXTURE_LIGHT_ID),
        'Run 1: all three probe parts are physically related only to the existing fixture');
    check(play.presentation.getActiveMotion(ALIGNMENT_FIXTURE_LIGHT_ID, 'ambient')?.clip?.id === COOPERATIVE_CALIBRATION_CLIPS.probeSeat,
        'Run 1: Zone A visibly retains Mark III preparation in the world');
    check(!finalAvailable(play) && requestRejectedFinal(play, 'run-1-mark-only'),
        'Run 1: Mark-only readiness cannot falsely operate the shared machine');
    check(finishTrolleyContribution(play, id, 'AfterMark'),
        'Run 1: trolley travels elsewhere and explicitly settles the remote regulator');
    check(play.presentation.getActiveMotion(DOWNSTREAM_TARGET_LENS_ID, 'ambient')?.clip?.id === COOPERATIVE_CALIBRATION_CLIPS.zoneBRegulatorReady,
        'Run 1: Zone B independently retains trolley preparation');
    check(play.presentation.getActiveMotion(`${BEAM_MACHINE_ID}--status`, 'ambient')?.clip?.id === COOPERATIVE_CALIBRATION_CLIPS.centralReady,
        'Run 1: both visible preparations produce restrained central readiness');
    check(finalAvailable(play),
        'Run 1: and only now the explicit final operation is discoverable');
    check(finishFinal(play, id),
        'Run 1: human intent runs the existing press and opens substantial useful access');
    const run1Impulse = play.manaic.getLastImpulse();
    check(run1Impulse?.impulse.profileId === MACHINE_OPERATION_PROFILE_ID
        && run1Impulse?.impulse.sourceEvent.event === COOPERATIVE_CALIBRATION_EVENTS.finalOperate,
    'Run 1: existing Manaic/domain provenance names the genuine cooperative final cause');
    check(play.particles.getBudget().activeParticles > 0,
        'Run 1: existing machine particle response participates without a cooperative renderer path');

    // Run 2: trolley contribution first, then Mark III, then the same final operation.
    play = await freshPlay(api, doc, win);
    const run2Identities = toolIds.map((entityId) => play.world.getEntity(entityId));
    check(finishTrolleyContribution(play, id, 'First'),
        'Run 2: trolley may complete its distinct remote contribution first');
    check(!finalAvailable(play) && requestRejectedFinal(play, 'run-2-trolley-only'),
        'Run 2: trolley-only readiness visibly settles but cannot operate the machine');
    check(finishMarkContribution(play, id, 'AfterTrolley'),
        'Run 2: Mark III later completes the physical probe seating path');
    check(hasCarrier(play, toolIds, ALIGNMENT_FIXTURE_LIGHT_ID)
        && play.presentation.getActiveMotion(DOWNSTREAM_TARGET_LENS_ID, 'ambient')?.clip?.id === COOPERATIVE_CALIBRATION_CLIPS.zoneBRegulatorReady,
    'Run 2: both independent world truths coexist regardless of completion order');
    check(finalAvailable(play) && finishFinal(play, id),
        'Run 2: the same explicit useful operation succeeds after trolley-first preparation');
    check(run2Identities.every((entity, index) => play.world.getEntity(toolIds[index]) === entity),
        'Run 2: the exact probe identity survives both orderings without replacement');

    // Run 3: Mark travel interrupted; trolley completes; Mark resumes exact work.
    play = await freshPlay(api, doc, win);
    chooseRole(play, DRAWPLAYER_CORE_ID, 'cooperative-mark-travel');
    setProgress(play, 0.42);
    const interruptedMark = presented(play, DRAWPLAYER_CORE_ID);
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-trolley-travel') === id.trolleyTravelDuringMark,
        'Run 3: switching participants interrupts Mark III before contribution completion');
    check(near(position(play, DRAWPLAYER_CORE_ID).x, interruptedMark.x, 1.5),
        'Run 3: interruption commits Mark III at current World position rather than counting completion');
    finishCurrentPerformance(play);
    check(chooseRole(play, DOWNSTREAM_TARGET_LENS_ID, 'cooperative-zone-b-regulate') === id.trolleyRegulateDuringMark,
        'Run 3: trolley completes its own remote contribution while Mark III waits');
    finishCurrentPerformance(play);
    check(!finalAvailable(play) && requestRejectedFinal(play, 'run-3-mark-interrupted'),
        'Run 3: trolley completion plus interrupted Mark travel is still not both-ready');
    check(chooseRole(play, DRAWPLAYER_CORE_ID, 'cooperative-mark-travel') === id.markResumeAfterTrolley,
        'Run 3: control returns to the same paused Mark III journey');
    finishCurrentPerformance(play);
    chooseRole(play, ALIGNMENT_FIXTURE_LIGHT_ID, 'cooperative-zone-a-prepare');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-probe-acquire');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-probe-seat');
    finishCurrentPerformance(play);
    check(play.moveNetwork.currentMoveId === id.markSeatAfterTrolley && finalAvailable(play),
        'Run 3: only explicit resumed service, acquisition and seating complete shared readiness');
    check(finishFinal(play, id),
        'Run 3: interrupted work recovers cleanly to the same useful world consequence');

    // Reverse interruption: trolley pauses, Mark completes, trolley resumes.
    play = await freshPlay(api, doc, win);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-trolley-travel');
    setProgress(play, 0.44);
    const interruptedTrolley = presented(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    check(chooseRole(play, DRAWPLAYER_CORE_ID, 'cooperative-mark-travel') === id.markTravelDuringTrolley,
        'Reverse run: switching to Mark III interrupts the trolley journey');
    check(near(position(play, DOWNSTREAM_PARTICIPANT_CORE_ID).x, interruptedTrolley.x, 1.5),
        'Reverse run: trolley position is committed without remote-service completion');
    finishCurrentPerformance(play);
    chooseRole(play, ALIGNMENT_FIXTURE_LIGHT_ID, 'cooperative-zone-a-prepare');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-probe-acquire');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-probe-seat');
    finishCurrentPerformance(play);
    check(play.moveNetwork.currentMoveId === id.markSeatDuringTrolley && !finalAvailable(play),
        'Reverse run: complete Mark preparation plus interrupted trolley travel remains Mark-only');
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-trolley-travel') === id.trolleyResumeAfterMark,
        'Reverse run: trolley resumes its exact paused journey after Mark III finishes');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_TARGET_LENS_ID, 'cooperative-zone-b-regulate');
    finishCurrentPerformance(play);
    check(play.moveNetwork.currentMoveId === id.trolleyRegulateAfterMark && finalAvailable(play),
        'Reverse run: explicit trolley regulation—not arrival or focus—completes readiness');
    check(finishFinal(play, id),
        'Reverse run: the shared useful operation remains deterministic after replacement/resume');

    // Run 4: deliberate rejection in all three incomplete states, focus-only safety, then recovery.
    play = await freshPlay(api, doc, win);
    const neither = play.moveNetwork.currentMoveId;
    focusEntityWithoutAction(play, DRAWPLAYER_CORE_ID);
    focusEntityWithoutAction(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    focusEntityWithoutAction(play, BEAM_MACHINE_ACTUATOR_ID);
    check(play.moveNetwork.currentMoveId === neither,
        'Run 4: participant and machine focus changes neither advance Motion nor alter readiness');
    check(requestRejectedFinal(play, 'run-4-neither'),
        'Run 4: deliberate final request rejects in neither-ready');
    finishMarkContribution(play, id, 'First');
    check(requestRejectedFinal(play, 'run-4-mark-only'),
        'Run 4: deliberate final request rejects in Mark-only');
    play = await freshPlay(api, doc, win);
    finishTrolleyContribution(play, id, 'First');
    check(requestRejectedFinal(play, 'run-4-trolley-only'),
        'Run 4: deliberate final request rejects in trolley-only');
    finishMarkContribution(play, id, 'AfterTrolley');
    check(finalAvailable(play) && finishFinal(play, id),
        'Run 4: all rejected partial states recover to both-ready and one explicit final result');

    const sceneEvents = play.scene.getRecentEvents(24);
    check(sceneEvents.some((entry) => entry.event === COOPERATIVE_CALIBRATION_EVENTS.trolleyRegulateFirst)
        && sceneEvents.some((entry) => entry.event === COOPERATIVE_CALIBRATION_EVENTS.markSeatAfterTrolley)
        && sceneEvents.some((entry) => entry.event === COOPERATIVE_CALIBRATION_EVENTS.finalOperate),
    'Scene provenance preserves independent contributions, order and final operation');
    check(play.moveNetwork.history.some((entry) => entry.type === 'move.rejected')
        && play.moveInteraction.history.some((entry) => entry.type === 'direct-control.accepted'),
    'Move and direct Interaction provenance preserve rejection and accepted human intent');
    check(play.spatial.getRecent(24).some((entry) => entry.type === 'spatial.translationFollowEstablished'
        && entry.carrierId === ALIGNMENT_FIXTURE_LIGHT_ID),
    'Spatial provenance preserves the ordinary probe-to-fixture relationship');
    check(play.moveInteraction.history.length <= 24 && play.moveNetwork.history.length <= 24
        && sceneEvents.length <= 24 && play.spatial.getRecent(99).length <= 24
        && play.manaic.getRecentImpulses(99).length <= 48,
    'Interaction, Move, Scene, Spatial and Manaic histories remain bounded');
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'readiness, interruption, relationships and final consequence never enter authored MapData');

    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'STOP restores the complete cooperative creation byte-identically');
    play = await freshPlay(api, doc, win);
    const restartEvents = play.scene.getRecentEvents(99);
    check(play.moveNetwork.currentMoveId === 'idle'
        && relationships(play, toolIds).length === 0
        && !restartEvents.some((entry) => Object.values(COOPERATIVE_CALIBRATION_EVENTS).includes(entry.event))
        && play.spatial.getRecent(99).length === 0,
    'restart contains no stale readiness, relationship, cooperative event or spatial provenance');
    check(toolIds.every((entityId) => {
        const authored = map.entities.find((entry) => entry.id === entityId).position;
        const current = position(play, entityId);
        return near(current.x, authored.x) && near(current.y, authored.y);
    }), 'restart restores the exact probe and all ordinary World truth');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'repeated PLAY/STOP leaves cooperative authoring exact');

    if (persist) api.saveToLocalStorage();
    else iframe.remove();
    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__cooperativeCalibration = { map, frame: iframe };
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
