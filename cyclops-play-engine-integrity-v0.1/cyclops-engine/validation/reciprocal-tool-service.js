import {
    createReciprocalToolServiceMapData,
    RECIPROCAL_TOOL_SCENE_ID,
    RECIPROCAL_TOOL_NETWORK_ID,
    RECIPROCAL_TOOL_ID,
    RECIPROCAL_TOOL_DEFINITION_ID,
    RECIPROCAL_TOOL_CORE_ID,
    RECIPROCAL_TOOL_MOVE_IDS,
    RECIPROCAL_TOOL_EVENTS,
    RECIPROCAL_TOOL_CLIPS,
    RECIPROCAL_TOOL_PRESSURE,
    getReciprocalToolPartIds,
} from '../src/content/seed/reciprocalToolServiceVignette.js?v=reciprocal-tool-service-v1-1';
import {
    createReciprocalTwoZoneConsequenceMapData,
    RECIPROCAL_EVENTS,
} from '../src/content/seed/reciprocalTwoZoneConsequenceVignette.js?v=reciprocal-two-zone-v1-1';
import {
    FIELD_SERVICE_POSITIONS,
} from '../src/content/seed/twoZoneFieldServiceVignette.js?v=reciprocal-two-zone-v1-1';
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
import { CALIBRATED_SAMPLE_PART_TAG } from '../src/content/calibratedSampleContent.js?v=calibrated-sample-return-v1-1';

const resultEl = document.getElementById('result');
const lines = [];
let checks = 0;
let failures = 0;
const check = (condition, message) => {
    checks++;
    lines.push(`${condition ? '[PASS]' : '[FAIL]'} ${message}`);
    if (!condition) failures++;
};
const near = (actual, expected, epsilon = 0.04) => Math.abs(actual - expected) <= epsilon;
const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
const frame = (win) => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    win.requestAnimationFrame(finish);
    win.setTimeout(finish, 60);
});

async function bootMap() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?reciprocal-tool-service-validation=${Date.now()}`;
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

function moved(a, b, epsilon = 0.4) {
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

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const markII = await fetch('../src/content/seed/drawplayer-mark-ii.map.json').then((response) => response.json());
    const parent = createReciprocalTwoZoneConsequenceMapData(markII);
    const map = createReciprocalToolServiceMapData(markII);
    const network = map.moveNetworkDefinition;
    const id = RECIPROCAL_TOOL_MOVE_IDS;
    const toolIds = getReciprocalToolPartIds();

    check(map.sceneId === RECIPROCAL_TOOL_SCENE_ID && network.id === RECIPROCAL_TOOL_NETWORK_ID,
        'one Scene and finite Move Network identify the reciprocal physical creation');
    check(map.entities.length === parent.entities.length + 3 && map.compounds.length === parent.compounds.length + 1,
        'the exact two-zone place gains only one ordinary three-part reusable probe');
    check(map.compounds.find((entry) => entry.id === RECIPROCAL_TOOL_ID)?.definitionId === RECIPROCAL_TOOL_DEFINITION_ID
        && toolIds.every((entityId) => map.entities.filter((entry) => entry.id === entityId).length === 1),
    'one stable authored probe identity contains three ordinary Cyclops entities');
    check(network.moves.length === 27 && network.links.length === 32 && network.routes.length === 6,
        '27 Moves, 32 links and six routes keep reciprocal object handling finite and explicit');
    check(network.directControl.roles.length === 12,
        'direct interaction adds only probe and interruption roles to the existing participant/zone roles');
    check(map.motionClips.some((clip) => clip.id === RECIPROCAL_TOOL_CLIPS.releaseMarkAtA)
        && map.motionClips.some((clip) => clip.id === RECIPROCAL_TOOL_CLIPS.releaseTrolleyAtB)
        && map.motionClips.some((clip) => clip.id === RECIPROCAL_TOOL_CLIPS.use),
    'release, pickup and use remain ordinary authored Motion clips');
    check([RECIPROCAL_EVENTS.markAFirst, RECIPROCAL_EVENTS.trolleyAFirst,
        RECIPROCAL_EVENTS.markBFirst, RECIPROCAL_EVENTS.trolleyBFirst]
        .every((event) => map.sceneDefinition.bindings.find((binding) => binding.event === event)?.responses
            .some((response) => response.targetTag === CALIBRATED_SAMPLE_PART_TAG && response.slot === 'ambient')),
    'each exact successful first-service event visibly routes the same probe to its legitimate handler');
    check(network.links.some((link) => link.from === id.markAFirstService && link.to === id.markPickupAtA)
        && network.links.some((link) => link.from === id.trolleyBFirstService && link.to === id.trolleyPickupAtB),
    'A-first and B-first lead to materially different participant-specific pickup paths');
    check(!map.entities.some((entry) => entry.components?.inventory || entry.components?.ownership
        || entry.components?.tool || entry.components?.capability || entry.components?.condition
        || entry.components?.objective || entry.components?.navigation || entry.components?.socket),
    'no inventory, ownership, tool, capability, condition, objective, navigation or socket truth was added');
    check(RECIPROCAL_TOOL_PRESSURE.finiteReciprocalObjectHandling.startsWith('SUFFICIENT')
        && RECIPROCAL_TOOL_PRESSURE.worldConditionedAvailability.startsWith('NOT EARNED')
        && RECIPROCAL_TOOL_PRESSURE.localOffsetRelationship.startsWith('NOT EARNED'),
    'finite object handling is sufficient without condition or local-transform promotion');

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
        `reciprocal probe authoring survives save/reload byte-identically [${authoredBytes.length} bytes]`);

    // Run A: A-first releases the probe to Mark III; carry, use and release at B.
    let play = await freshPlay(api, doc, win);
    const authoredTool = position(play, RECIPROCAL_TOOL_CORE_ID);
    const docked = play.presentation.getState(play.world.getEntity(RECIPROCAL_TOOL_CORE_ID), win.performance.now());
    const beforeRelease = play.moveNetwork.currentMoveId;
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'reciprocal-tool-probe-mark');
    check(play.moveNetwork.currentMoveId === beforeRelease && docked.opacity < 0.6,
        'Run A: the visible docked probe is present but unavailable before a successful service');
    check(chooseRole(play, DRAWPLAYER_CORE_ID, 'reciprocal-mark-a') === id.markAFirstTravel,
        'Run A: Mark III begins the human-selected Zone A path');
    setProgress(play, 0.42);
    check(!play.presentation.getActiveMotion(RECIPROCAL_TOOL_CORE_ID, 'ambient')?.clip?.id.startsWith('reciprocal-tool-release'),
        'partial travel does not release or reroute the physical probe');
    finishCurrentPerformance(play);
    check(chooseRole(play, ALIGNMENT_FIXTURE_LIGHT_ID, 'reciprocal-zone-a-mark') === id.markAFirstService,
        'Run A: explicit successful Zone A service is the physical release cause');
    finishCurrentPerformance(play);
    check(play.presentation.getActiveMotion(RECIPROCAL_TOOL_CORE_ID, 'ambient')?.clip?.id === RECIPROCAL_TOOL_CLIPS.releaseMarkAtA,
        'A-first visibly routes the same probe from its dock to Mark III at A');
    const identityA = toolIds.map((entityId) => play.world.getEntity(entityId));
    check(chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'reciprocal-tool-probe-mark') === id.markPickupAtA,
        'Mark III explicitly picks up the released probe rather than gaining it automatically');
    check(relationships(play, toolIds).length === toolIds.length
        && relationships(play, toolIds).every((entry) => entry.carrierId === DRAWPLAYER_RIGHT_HAND_ID),
    'all three ordinary probe parts follow the genuine right hand through one existing relationship type');
    finishCurrentPerformance(play);
    const runACarry = chooseRole(play, DRAWPLAYER_CORE_ID, 'reciprocal-mark-b');
    check(runACarry === id.markAtoBTravel,
        `Run A: Mark III begins the newly legitimate cross-zone carry [${runACarry}; ${play.moveNetwork.currentPhase}]`);
    const toolBeforeCarry = position(play, RECIPROCAL_TOOL_CORE_ID);
    setProgress(play, 0.48);
    play.spatial.update(win.performance.now());
    check(moved(play.spatial.inspect(RECIPROCAL_TOOL_CORE_ID).presentedPosition, toolBeforeCarry),
        'the same probe moves physically with the hand during ordinary authored travel');
    const useBeforeArrival = play.moveNetwork.currentMoveId;
    chooseRole(play, DOWNSTREAM_TARGET_LENS_ID, 'reciprocal-zone-b-mark');
    check(play.moveNetwork.currentMoveId === useBeforeArrival,
        'probe use rejects before the carrier actually reaches Zone B');
    finishCurrentPerformance(play);
    check(chooseRole(play, DOWNSTREAM_TARGET_LENS_ID, 'reciprocal-zone-b-mark') === id.markBFinalService,
        'Run A: explicit probe use becomes legitimate only after carried arrival');
    check(relationships(play, toolIds).length === 0
        && play.presentation.getActiveMotion(RECIPROCAL_TOOL_CORE_ID, 'transient')?.clip?.id === RECIPROCAL_TOOL_CLIPS.use,
    'explicit use commits and releases the same probe while Zone B answers through existing owners');
    check(identityA.every((entity, index) => play.world.getEntity(toolIds[index]) === entity),
        'release, pickup, carry, use and release preserve one continuous probe identity');
    finishCurrentPerformance(play);

    // Run B: B-first releases the same authored probe to the trolley for A.
    play = await freshPlay(api, doc, win);
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'reciprocal-trolley-b') === id.trolleyBFirstTravel,
        'Run B: the trolley begins the human-selected Zone B path');
    finishCurrentPerformance(play);
    check(chooseRole(play, DOWNSTREAM_TARGET_LENS_ID, 'reciprocal-zone-b-trolley') === id.trolleyBFirstService,
        'Run B: explicit Zone B service succeeds before any object relationship exists');
    finishCurrentPerformance(play);
    check(play.presentation.getActiveMotion(RECIPROCAL_TOOL_CORE_ID, 'ambient')?.clip?.id === RECIPROCAL_TOOL_CLIPS.releaseTrolleyAtB,
        'B-first visibly routes the same authored probe to the trolley at B');
    const wrongHandler = play.moveNetwork.currentMoveId;
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'reciprocal-tool-probe-mark');
    check(play.moveNetwork.currentMoveId === wrongHandler,
        'the wrong participant pickup rejects without introducing capability semantics');
    check(chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'reciprocal-tool-probe-trolley') === id.trolleyPickupAtB,
        'the trolley explicitly picks up the B-first probe');
    check(relationships(play, toolIds).every((entry) => entry.carrierId === DOWNSTREAM_PARTICIPANT_CORE_ID)
        && relationships(play, toolIds).length === toolIds.length,
    'the same general translation-follow relation carries the probe on the ordinary trolley');
    finishCurrentPerformance(play);
    const runBCarry = chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'reciprocal-trolley-a');
    check(runBCarry === id.trolleyBtoATravel,
        `Run B: the trolley starts the released cross-zone sensor route [${runBCarry}; ${play.moveNetwork.currentPhase}]`);
    const earlyUse = play.moveNetwork.currentMoveId;
    chooseRole(play, ALIGNMENT_FIXTURE_LIGHT_ID, 'reciprocal-zone-a-trolley');
    check(play.moveNetwork.currentMoveId === earlyUse,
        'Zone A use rejects while the trolley and probe are still travelling');
    finishCurrentPerformance(play);
    check(chooseRole(play, ALIGNMENT_FIXTURE_LIGHT_ID, 'reciprocal-zone-a-trolley') === id.trolleyAFinalService,
        'Run B: the same probe becomes explicitly usable at Zone A after real arrival');
    check(relationships(play, toolIds).length === 0,
        'trolley use releases every probe part with no stale carrier relationship');
    finishCurrentPerformance(play);

    // Run C: interrupt pickup and carry, switch to the trolley, return and resume.
    play = await freshPlay(api, doc, win);
    chooseRole(play, DRAWPLAYER_CORE_ID, 'reciprocal-mark-a');
    finishCurrentPerformance(play);
    chooseRole(play, ALIGNMENT_FIXTURE_LIGHT_ID, 'reciprocal-zone-a-mark');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'reciprocal-tool-probe-mark');
    setProgress(play, 0.34);
    const pickupInterruptedAt = position(play, RECIPROCAL_TOOL_CORE_ID);
    const runCPickupInterrupt = chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'reciprocal-tool-probe-mark');
    check(runCPickupInterrupt === id.markPickupInterrupt,
        `Run C: the human interrupts the real pickup after release [${runCPickupInterrupt}; ${play.moveNetwork.currentPhase}]`);
    check(relationships(play, toolIds).length === 0 && moved(position(play, RECIPROCAL_TOOL_CORE_ID), pickupInterruptedAt),
        'pickup interruption commits the probe position and explicitly releases the partial relationship');
    finishCurrentPerformance(play);
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'reciprocal-tool-trolley-support') === id.trolleyWitnessPickup,
        'the player switches to the unrelated trolley while Mark III pickup remains paused');
    finishCurrentPerformance(play);
    check(chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'reciprocal-tool-probe-mark') === id.markPickupResume,
        'returning later resumes pickup with the same probe identity');
    check(relationships(play, toolIds).length === toolIds.length,
        'pickup resume re-establishes only the explicit right-hand relationship');
    finishCurrentPerformance(play);
    chooseRole(play, DRAWPLAYER_CORE_ID, 'reciprocal-mark-b');
    setProgress(play, 0.46);
    const carriedBeforeCommit = position(play, RECIPROCAL_TOOL_CORE_ID);
    check(chooseRole(play, DRAWPLAYER_CORE_ID, 'reciprocal-tool-mark-carry') === id.markCarryInterrupt,
        'Run C: carrying may be interrupted halfway through the physical route');
    check(moved(position(play, RECIPROCAL_TOOL_CORE_ID), carriedBeforeCommit)
        && relationships(play, toolIds).length === toolIds.length,
    'Spatial Commit advances participant and probe together while retaining the carrier relation');
    finishCurrentPerformance(play);
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'reciprocal-tool-trolley-support') === id.trolleyWitnessCarry,
        'the player switches participants again while the carried probe remains coherent');
    finishCurrentPerformance(play);
    check(chooseRole(play, DRAWPLAYER_CORE_ID, 'reciprocal-tool-mark-carry') === id.markCarryResume,
        'returning to Mark III resumes the same authored carry playhead');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_TARGET_LENS_ID, 'reciprocal-zone-b-mark');
    check(relationships(play, toolIds).length === 0,
        'resumed carry reaches explicit use/release without a stale moves-with relation');
    finishCurrentPerformance(play);

    // Run D: invalid attempts, first-zone interruption, reciprocal reroute and recovery.
    play = await freshPlay(api, doc, win);
    const initialMove = play.moveNetwork.currentMoveId;
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'reciprocal-tool-probe-trolley');
    check(play.moveNetwork.currentMoveId === initialMove,
        'Run D: deliberate pickup-before-release rejects truthfully on the visible docked probe');
    chooseRole(play, DRAWPLAYER_CORE_ID, 'reciprocal-mark-a');
    setProgress(play, 0.3);
    check(!play.presentation.getActiveMotion(RECIPROCAL_TOOL_CORE_ID, 'ambient')?.clip?.id.startsWith('reciprocal-tool-release'),
        'interrupting before first service leaves the probe docked and unavailable');
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'reciprocal-trolley-b') === id.trolleyBDetourTravel,
        'Run D: the player switches participant and begins legitimate work elsewhere');
    finishCurrentPerformance(play);
    check(chooseRole(play, DOWNSTREAM_TARGET_LENS_ID, 'reciprocal-zone-b-trolley') === id.trolleyBDetourService,
        'only explicit successful detour service releases the physical consequence');
    finishCurrentPerformance(play);
    const stale = play.moveNetwork.currentMoveId;
    chooseRole(play, DRAWPLAYER_CORE_ID, 'reciprocal-mark-a');
    check(play.moveNetwork.currentMoveId === stale,
        'the stale paused Mark III route visibly rejects after B changes A handling');
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'reciprocal-tool-probe-mark');
    check(play.moveNetwork.currentMoveId === stale,
        'wrong-participant probe handling also rejects after the reciprocal change');
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'reciprocal-tool-probe-trolley');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'reciprocal-trolley-a');
    finishCurrentPerformance(play);
    chooseRole(play, ALIGNMENT_FIXTURE_LIGHT_ID, 'reciprocal-zone-a-trolley');
    check(relationships(play, toolIds).length === 0,
        'Run D recovers through the newly legitimate trolley use/release path');
    finishCurrentPerformance(play);

    check(play.moveNetwork.history.some((entry) => entry.type === 'move.accepted'
        && entry.moveId === id.trolleyBDetourTravel && entry.quality === 'workable')
        && play.moveInteraction.history.some((entry) => entry.type === 'direct-control.rejected'),
    'bounded provenance records human switch, rejected stale choices and accepted recovery');
    check(play.scene.getRecentEvents(24).some((entry) => entry.event === RECIPROCAL_EVENTS.trolleyBDetour)
        && play.scene.getRecentEvents(24).some((entry) => entry.event === RECIPROCAL_TOOL_EVENTS.trolleyPickupAtB)
        && play.scene.getRecentEvents(24).some((entry) => entry.event === RECIPROCAL_TOOL_EVENTS.trolleyUseAtA),
    'Scene provenance preserves first service, object release/pickup and explicit second-zone use');
    check(play.moveInteraction.history.length <= 24 && play.moveNetwork.history.length <= 24
        && play.scene.getRecentEvents(99).length <= 24 && play.spatial.getRecent(99).length <= 24,
    'Interaction, Move, Scene and Spatial histories remain bounded');
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'object availability, relationships, positions and consequences never enter authored MapData');

    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'STOP restores the complete reciprocal physical creation byte-identically');
    play = await freshPlay(api, doc, win);
    check(play.moveNetwork.currentMoveId === 'idle'
        && relationships(play, toolIds).length === 0
        && play.spatial.getRecent(99).length === 0,
    'restart contains no stale current Move, carrier relation, commit or physical consequence');
    check(toolIds.every((entityId, index) => near(position(play, entityId).x, map.entities.find((entry) => entry.id === entityId).position.x)
        && near(position(play, entityId).y, map.entities.find((entry) => entry.id === entityId).position.y))
        && near(position(play, RECIPROCAL_TOOL_CORE_ID).x, authoredTool.x),
    'restart restores all three probe parts to their authored dock positions');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'repeated PLAY/STOP leaves the saved reciprocal probe creation exact');

    if (persist) api.saveToLocalStorage();
    else iframe.remove();
    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__reciprocalToolService = { map, frame: iframe };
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
