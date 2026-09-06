import {
    createDirectControlWorkshopMapData,
    DIRECT_CONTROL_WORKSHOP_NETWORK_ID,
    ALIGNMENT_APPROACH_ARRIVE_MOVE_ID,
    ALIGNMENT_CARRY_ARRIVE_MOVE_ID,
    ALIGNMENT_COARSE_ARRIVE_MOVE_ID,
    ALIGNMENT_RELEASE_LEFT_ARRIVE_MOVE_ID,
    ALIGNMENT_ADJUST_ARRIVE_MOVE_ID,
    DIRECT_CONTROL_WORKSHOP_PRESSURE,
} from '../src/content/seed/directControlWorkshopVignette.js?v=5';
import { DRAWPLAYER_CORE_ID, DRAWPLAYER_PART_TAG } from '../src/content/seed/drawplayerMarkIIIWorldVignette.js?v=9';
import {
    ALIGNMENT_BEAM_CORE_ID,
    ALIGNMENT_APPROACH_MOVE_ID,
    ALIGNMENT_ACQUIRE_RIGHT_MOVE_ID,
    ALIGNMENT_BRACE_LEFT_MOVE_ID,
    ALIGNMENT_CARRY_MOVE_ID,
    ALIGNMENT_COARSE_MOVE_ID,
    ALIGNMENT_RELEASE_LEFT_MOVE_ID,
    ALIGNMENT_ADJUST_MOVE_ID,
    ALIGNMENT_SEAT_MOVE_ID,
    ALIGNMENT_RELEASE_RIGHT_MOVE_ID,
} from '../src/content/seed/drawplayerTwoHandAlignmentVignette.js?v=direct-control-workshop-v1-1';
import {
    BEAM_MACHINE_ACTUATOR_ID,
    MACHINE_OPERATE_MOVE_ID,
    MACHINE_OPERATION_INTERRUPT_MOVE_ID,
    MACHINE_OPERATION_RESUME_MOVE_ID,
    MACHINE_OPERATION_ARRIVE_MOVE_ID,
    ALIGNMENT_REMOVE_MOVE_ID,
    ALIGNMENT_REMOVE_ARRIVE_MOVE_ID,
} from '../src/content/seed/installedBeamMachineConsequenceVignette.js?v=direct-control-workshop-v1-1';
import {
    DOWNSTREAM_PARTICIPANT_CORE_ID,
    DOWNSTREAM_TARGET_CORE_ID,
    DOWNSTREAM_CROSS_MOVE_ID,
    DOWNSTREAM_CROSS_INTERRUPT_MOVE_ID,
    DOWNSTREAM_CROSS_RESUME_MOVE_ID,
    DOWNSTREAM_CROSS_ARRIVE_MOVE_ID,
    DOWNSTREAM_APPROACH_MOVE_ID,
    DOWNSTREAM_APPROACH_ARRIVE_MOVE_ID,
    DOWNSTREAM_WORK_MOVE_ID,
    DOWNSTREAM_WORK_COMPLETE_MOVE_ID,
    DOWNSTREAM_TARGET_LIGHT_ID,
    DOWNSTREAM_TARGET_SURFACE_ID,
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
const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
const frame = (win) => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    win.requestAnimationFrame(finish);
    win.setTimeout(finish, 60);
});

async function bootMap() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?direct-control-workshop-validation=${Date.now()}`;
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

function pressEntity(play, entityId, button = 0) {
    play.camera.follow(play.player.position, 1 / 60);
    const entity = play.world.getEntity(entityId);
    const state = play.presentation.getState(entity, play.canvas.ownerDocument.defaultView.performance.now());
    const screen = play.camera.worldToScreen(
        entity.position.x + (state.offsetX ?? 0),
        entity.position.y + (state.offsetY ?? 0) - (state.elevation ?? 0),
    );
    const rect = play.canvas.getBoundingClientRect();
    play.canvas.dispatchEvent(new play.canvas.ownerDocument.defaultView.MouseEvent('mousedown', {
        clientX: rect.left + screen.x,
        clientY: rect.top + screen.y,
        button,
        bubbles: true,
        cancelable: true,
    }));
}

function tick(play, dt = 1 / 60) {
    const now = play.canvas.ownerDocument.defaultView.performance.now();
    play.engine.update(dt);
    play.spatial.update(now);
    play.presentation.update(now);
    play.moveNetwork.update(now);
    play.manaic.update(now);
    play.light.update(now);
    play.particles.update(now);
    play.reflection.update(now);
    play.scene.update(now);
}

function finishCurrentPerformance(play) {
    const win = play.canvas.ownerDocument.defaultView;
    const now = win.performance.now();
    for (const slots of play.presentation._motion.values()) {
        for (const entry of Object.values(slots)) {
            if (!entry?.clip?.loop && !Number.isFinite(entry.pausedAtMs)) {
                entry.startedAt = now - Math.max(2, entry.clip.duration + 2);
            }
        }
    }
    play.spatial.update(now);
    play.presentation.update(now);
    play.moveNetwork.update(now);
    play.manaic.update(now);
    play.light.update(now);
    play.particles.update(now);
    play.reflection.update(now);
    play.scene.update(now);
}

function left(play, entityId) {
    pressEntity(play, entityId, 0);
    tick(play);
    return play.moveNetwork.currentMoveId;
}

function expectMove(play, entityId, moveId, message) {
    const before = `${play.moveNetwork.currentMoveId}/${play.moveNetwork.currentPhase}`;
    const actual = left(play, entityId);
    check(actual === moveId, actual === moveId
        ? message
        : `${message} [${before} → ${actual}/${play.moveNetwork.currentPhase}]`);
}

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const markII = await fetch('../src/content/seed/drawplayer-mark-ii.map.json').then((response) => response.json());
    const map = createDirectControlWorkshopMapData(markII);
    const network = map.moveNetworkDefinition;
    const confirmationIds = [
        ALIGNMENT_APPROACH_ARRIVE_MOVE_ID, ALIGNMENT_CARRY_ARRIVE_MOVE_ID,
        ALIGNMENT_COARSE_ARRIVE_MOVE_ID, ALIGNMENT_RELEASE_LEFT_ARRIVE_MOVE_ID,
        ALIGNMENT_ADJUST_ARRIVE_MOVE_ID,
    ];

    check(network.id === DIRECT_CONTROL_WORKSHOP_NETWORK_ID && network.directControl.roles.length === 6,
        'one authored Move Network carries six ordinary direct-control roles');
    check(confirmationIds.every((id) => network.moves.some((move) => move.id === id)),
        'five existing Scene commit meanings are exposed as explicit human Moves');
    check(!network.links.some((link) => link.from === ALIGNMENT_APPROACH_MOVE_ID && link.to === ALIGNMENT_ACQUIRE_RIGHT_MOVE_ID)
        && network.links.some((link) => link.from === ALIGNMENT_APPROACH_MOVE_ID && link.to === ALIGNMENT_APPROACH_ARRIVE_MOVE_ID),
    'approach truth must be explicitly committed before acquisition becomes available');
    check(DIRECT_CONTROL_WORKSHOP_PRESSURE.characterController === 'NOT EARNED'
        && DIRECT_CONTROL_WORKSHOP_PRESSURE.routeAutomation === 'NOT EARNED',
    'the creation earns neither a character controller nor route automation');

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
        `direct-control roles and explicit Moves survive save/reload byte-identically [${authoredBytes.length} bytes]`);

    startPlay(doc);
    await frame(win);
    const play = api.playMode;
    play.loop.stop();
    const beforePlay = JSON.stringify(api.serializeCurrent());
    check(play.moveInteraction?.getInspection().active && play.moveNetwork.currentMoveId === 'idle',
        'real Map PLAY activates the thin interaction adapter over the ordinary idle Move');
    check(play.engine.interactionSystem.getDefinition('move-control:drawplayer')
        && ![...play.world.allEntities()].some((entity) => entity.components.directControl),
    'direct control is an Interaction definition, never a participant component or privileged entity type');
    check(play.moveInteraction.getInspection().availableIds.includes(DRAWPLAYER_CORE_ID)
        && !play.moveInteraction.getInspection().availableIds.includes(BEAM_MACHINE_ACTUATOR_ID),
    'world presentation distinguishes the currently actionable DrawPlayer from the unavailable machine');

    // Explicit wrong choice: a normal left click now follows the same
    // requestable-unavailable path as the context menu. It produces the
    // ordinary Action rejection instead of becoming a silent no-op.
    pressEntity(play, BEAM_MACHINE_ACTUATOR_ID, 0);
    tick(play);
    check(play.moveNetwork.currentMoveId === 'idle'
        && play.moveInteraction.history.some((entry) => entry.type === 'direct-control.rejected'),
    'left-clicking the unavailable machine is explicitly rejected without advancing the Move Network');
    check(play.presentation.getActiveResponseNames(BEAM_MACHINE_ACTUATOR_ID).includes('invalid'),
        'unavailable direct input produces restrained world-first rejection feedback');

    // Right-click remains the discovery surface and names unavailable state
    // visibly rather than hiding the reason exclusively in a tooltip.
    pressEntity(play, BEAM_MACHINE_ACTUATOR_ID, 2);
    const machineButton = [...play.contextMenu.el.querySelectorAll('button')]
        .find((button) => button.textContent.includes('Direct Workshop Machine'));
    check(machineButton && !machineButton.disabled && machineButton.dataset.unavailable === 'true'
        && machineButton.textContent.includes('UNAVAILABLE'),
        'context discovery visibly names the machine request as unavailable before seating');
    play.contextMenu.hide();
    check(play.moveInteraction.getInspection().focusedIds.includes(BEAM_MACHINE_ACTUATOR_ID)
        && play.presentation.getActiveResponseNames(BEAM_MACHINE_ACTUATOR_ID).includes('selected'),
    'physical input selects the ordinary machine through transient Presentation only');

    expectMove(play, DRAWPLAYER_CORE_ID, ALIGNMENT_APPROACH_MOVE_ID,
        'left-click DrawPlayer becomes Interaction → Intent → Action → Approach Move');
    check(play.observation.getRecent(24).some((entry) => entry.category === 'input' && entry.type === 'press')
        && play.observation.getRecent(24).some((entry) => entry.type === 'direct-control.accepted'),
    'physical press and accepted direct Move retain bounded provenance');
    finishCurrentPerformance(play);
    expectMove(play, DRAWPLAYER_CORE_ID, ALIGNMENT_APPROACH_ARRIVE_MOVE_ID,
        'a second intentional input explicitly commits the completed approach');
    finishCurrentPerformance(play);
    expectMove(play, ALIGNMENT_BEAM_CORE_ID, ALIGNMENT_ACQUIRE_RIGHT_MOVE_ID,
        'the same ordinary beam may be clicked to request right-hand acquisition');
    finishCurrentPerformance(play);
    expectMove(play, DRAWPLAYER_CORE_ID, ALIGNMENT_BRACE_LEFT_MOVE_ID,
        'DrawPlayer requests ordinary left-hand participation after acquisition');
    finishCurrentPerformance(play);
    expectMove(play, DRAWPLAYER_CORE_ID, ALIGNMENT_CARRY_MOVE_ID,
        'DrawPlayer requests the authored two-hand carry');
    finishCurrentPerformance(play);
    expectMove(play, ALIGNMENT_BEAM_CORE_ID, ALIGNMENT_CARRY_ARRIVE_MOVE_ID,
        'the carried beam is explicitly committed at the fixture');
    finishCurrentPerformance(play);
    expectMove(play, DRAWPLAYER_CORE_ID, ALIGNMENT_COARSE_MOVE_ID,
        'human input requests coarse alignment through the existing Move');
    finishCurrentPerformance(play);
    expectMove(play, ALIGNMENT_BEAM_CORE_ID, ALIGNMENT_COARSE_ARRIVE_MOVE_ID,
        'coarse alignment receives an explicit non-debug commit');
    finishCurrentPerformance(play);
    expectMove(play, DRAWPLAYER_CORE_ID, ALIGNMENT_RELEASE_LEFT_MOVE_ID,
        'left-hand release remains an intentional authored Move');
    finishCurrentPerformance(play);
    expectMove(play, DRAWPLAYER_CORE_ID, ALIGNMENT_RELEASE_LEFT_ARRIVE_MOVE_ID,
        'left-hand release is explicitly committed');
    finishCurrentPerformance(play);
    expectMove(play, DRAWPLAYER_CORE_ID, ALIGNMENT_ADJUST_MOVE_ID,
        'right-hand final adjustment remains ordinary Motion');
    finishCurrentPerformance(play);
    expectMove(play, ALIGNMENT_BEAM_CORE_ID, ALIGNMENT_ADJUST_ARRIVE_MOVE_ID,
        'final seat position is explicitly committed');
    finishCurrentPerformance(play);
    expectMove(play, ALIGNMENT_BEAM_CORE_ID, ALIGNMENT_SEAT_MOVE_ID,
        'beam seating remains a deliberate world cause');
    finishCurrentPerformance(play);
    expectMove(play, DRAWPLAYER_CORE_ID, ALIGNMENT_RELEASE_RIGHT_MOVE_ID,
        'right-hand release preserves the single carrier/follower truth');
    finishCurrentPerformance(play);
    play.moveInteraction.update(true);
    check(play.moveInteraction.getInspection().availableIds.includes(BEAM_MACHINE_ACTUATOR_ID),
        'machine world presentation becomes actionable only after legitimate seating and release');

    // Rapid replacement is expressed by the already-authored interrupt and
    // resume Moves, not an input queue or animation blend stack.
    expectMove(play, BEAM_MACHINE_ACTUATOR_ID, MACHINE_OPERATE_MOVE_ID,
        'the installed beam makes the ordinary machine operation legitimately available');
    expectMove(play, BEAM_MACHINE_ACTUATOR_ID, MACHINE_OPERATION_INTERRUPT_MOVE_ID,
        'rapid second input interrupts machine Motion through the authored Move');
    finishCurrentPerformance(play);
    expectMove(play, BEAM_MACHINE_ACTUATOR_ID, MACHINE_OPERATION_RESUME_MOVE_ID,
        'the next intentional input resumes the same machine performance');
    finishCurrentPerformance(play);
    expectMove(play, BEAM_MACHINE_ACTUATOR_ID, MACHINE_OPERATION_ARRIVE_MOVE_ID,
        'human confirmation commits useful open access');
    finishCurrentPerformance(play);

    expectMove(play, DOWNSTREAM_PARTICIPANT_CORE_ID, DOWNSTREAM_CROSS_MOVE_ID,
        'the unrelated ordinary trolley is directly controllable once access is legitimate');
    expectMove(play, DOWNSTREAM_PARTICIPANT_CORE_ID, DOWNSTREAM_CROSS_INTERRUPT_MOVE_ID,
        'rapid trolley input requests its existing interruption Move');
    finishCurrentPerformance(play);
    expectMove(play, DOWNSTREAM_PARTICIPANT_CORE_ID, DOWNSTREAM_CROSS_RESUME_MOVE_ID,
        'the trolley recovers through its existing resume Move');
    finishCurrentPerformance(play);
    expectMove(play, DOWNSTREAM_PARTICIPANT_CORE_ID, DOWNSTREAM_CROSS_ARRIVE_MOVE_ID,
        'a human explicitly commits the trolley on the far side');
    expectMove(play, ALIGNMENT_BEAM_CORE_ID, ALIGNMENT_REMOVE_MOVE_ID,
        'the same ordinary seated beam may be intentionally removed');
    finishCurrentPerformance(play);
    expectMove(play, ALIGNMENT_BEAM_CORE_ID, ALIGNMENT_REMOVE_ARRIVE_MOVE_ID,
        'beam removal explicitly commits the closed-access consequence');
    finishCurrentPerformance(play);
    expectMove(play, DOWNSTREAM_PARTICIPANT_CORE_ID, DOWNSTREAM_APPROACH_MOVE_ID,
        'the far-side trolley remains legitimately controllable after access closes');
    finishCurrentPerformance(play);
    expectMove(play, DOWNSTREAM_PARTICIPANT_CORE_ID, DOWNSTREAM_APPROACH_ARRIVE_MOVE_ID,
        'the trolley explicitly confirms arrival beside the relay');
    expectMove(play, DOWNSTREAM_TARGET_CORE_ID, DOWNSTREAM_WORK_MOVE_ID,
        'clicking the ordinary relay requests useful downstream work');
    const impulse = play.manaic.getLastImpulse();
    check(impulse?.receivers.some((entry) => entry.accepted && entry.receiverId === DOWNSTREAM_TARGET_LIGHT_ID)
        && impulse?.receivers.some((entry) => entry.accepted && entry.receiverId === DOWNSTREAM_TARGET_SURFACE_ID)
        && play.particles.getBudget().activeParticles > 0,
    'the direct request still delegates consequence to Manaic, Light, Surface/Reflection and Particles');
    finishCurrentPerformance(play);
    expectMove(play, DOWNSTREAM_TARGET_CORE_ID, DOWNSTREAM_WORK_COMPLETE_MOVE_ID,
        'the human explicitly commits completed useful work');
    check(play.moveInteraction.history.length <= 24 && play.moveNetwork.history.length <= 24
        && play.observation.getRecent(999).length <= 24,
    'direct-control, Move and Observation histories all remain bounded');
    check([...play.world.entitiesWithComponent('actor')].length === 1
        && [...play.world.allEntities()].filter((entity) => entity.tags.has(DRAWPLAYER_PART_TAG)).every((entity) => !entity.components.actor),
    'the ordinary DrawPlayer mechanism never acquires a privileged actor/controller component');
    check(JSON.stringify(api.serializeCurrent()) === beforePlay,
        'all direct-control selection, availability, provenance and performance remain outside authored MapData');

    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === beforePlay,
        'STOP discards the complete direct-control session byte-identically');
    startPlay(doc);
    await frame(win);
    const restarted = api.playMode;
    restarted.loop.stop();
    check(restarted.moveNetwork.currentMoveId === 'idle'
        && restarted.moveInteraction.history.every((entry) => entry.type === 'direct-control.started')
        && restarted.moveInteraction.getInspection().focusedIds.length === 0,
    'fresh PLAY contains no stale Move, selection, rejection or direct-control history');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'repeated PLAY/STOP keeps the saved direct-control workshop byte-identical');

    if (persist) api.saveToLocalStorage();
    else iframe.remove();
    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__directControlWorkshop = { map, frame: iframe };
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
