import {
    DRAWPLAYER_TWO_STATION_ID,
    DRAWPLAYER_TWO_STATION_ROUTE_ID,
    DRAWPLAYER_STATION_A_ID,
    DRAWPLAYER_STATION_B_ID,
    DRAWPLAYER_OPERATE_A_EVENT,
    DRAWPLAYER_OPERATE_B_EVENT,
    ORIGIN_TO_A_DISTANCE,
    A_TO_B_DISTANCE,
    createDrawPlayerTwoStationVignetteMapData,
    getDrawPlayerTwoStationBodyIds,
} from '../src/content/seed/drawplayerTwoStationVignette.js?v=two-station-v1-3';
import { isValidMoveNetworkDefinition } from '../src/move-network/MoveNetworkDefinition.js?v=move-network-v1-1';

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
const closeEnough = (a, b, epsilon = 0.9) => Math.abs(a - b) <= epsilon;

async function bootMap() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?two-station-validation=${Date.now()}`;
    document.body.appendChild(iframe);
    await new Promise((resolve, reject) => {
        iframe.addEventListener('load', resolve, { once: true });
        setTimeout(() => reject(new Error('Cyclops Map did not load')), 6000);
    });
    for (let i = 0; i < 120 && !iframe.contentWindow.__cyclopsMap; i++) await delay(iframe.contentWindow, 20);
    return iframe;
}

function change(control, value) {
    control.value = String(value);
    control.dispatchEvent(new Event('change', { bubbles: true }));
    control.blur();
}

function setSlotTime(play, entityIds, slot, elapsedMs) {
    // The Play session runs inside the Map iframe, which owns a different
    // performance time origin from this parent validation page.
    const now = play.canvas.ownerDocument.defaultView.performance.now();
    for (const id of entityIds) {
        const entry = play.presentation._motion.get(id)?.[slot];
        if (entry) entry.startedAt = now - elapsedMs;
    }
    play.presentation.update(now);
    play.moveNetwork?.update(now);
    play.manaic.update(now);
    play.light.update(now);
    play.reflection.update(now);
    play.scene.update(now);
    return now;
}

function startPlay(doc) {
    doc.querySelector('#map-header .cyclops-map-btn--play').click();
}

function stopPlay(doc) {
    doc.querySelector('#map-header .cyclops-map-btn--stop').click();
}

function sceneCount(play, event) {
    return play.scene.getRecentEvents(99).filter((entry) => entry.event === event).length;
}

function stationReceivers(impulse, stationId) {
    return impulse?.receivers.filter((receiver) => receiver.accepted && receiver.receiverId.startsWith(`${stationId}--`)) ?? [];
}

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const markII = await fetch('../src/content/seed/drawplayer-mark-ii.map.json').then((response) => response.json());
    const sourceBytes = JSON.stringify(markII);
    const map = createDrawPlayerTwoStationVignetteMapData(markII);
    const bodyIds = getDrawPlayerTwoStationBodyIds();
    const route = map.moveNetworkDefinition.routes.find((candidate) => candidate.id === DRAWPLAYER_TWO_STATION_ROUTE_ID);
    const a = map.compounds.find((candidate) => candidate.id === DRAWPLAYER_STATION_A_ID);
    const b = map.compounds.find((candidate) => candidate.id === DRAWPLAYER_STATION_B_ID);

    check(JSON.stringify(markII) === sourceBytes && map !== markII,
        'the creation evolves canonical Mark II without mutating its authoritative MapData');
    check(map.sceneId === DRAWPLAYER_TWO_STATION_ID && a?.childIds.length === 3 && b?.childIds.length === 3,
        'one portable authored world contains two named three-part station compositions');
    check(Math.abs(a.anchor.x - b.anchor.x) >= 300 && a.anchor.y === b.anchor.y,
        'Station A and B occupy materially different real World positions on opposite sides');
    check(a.childIds.concat(b.childIds).every((id) => map.entities.some((entity) => entity.id === id)),
        'both stations retain ordinary Light and Surface child entity identity');
    check(map.entities.find((entity) => entity.id === `${DRAWPLAYER_STATION_A_ID}--status`)?.params.colorInfluence === 'daylight'
        && map.entities.find((entity) => entity.id === `${DRAWPLAYER_STATION_B_ID}--status`)?.params.colorInfluence === 'ember',
    'the stations have distinct restrained authored material/light identities rather than duplicated scenery');
    check(map.motionClips.filter((clip) => clip.id.startsWith('drawplayer-two-station-')).length === 9
        && map.motionClips.filter((clip) => clip.id.startsWith('drawplayer-two-station-') && clip.id !== 'drawplayer-two-station-travel-rhythm').every((clip) => !clip.loop),
    'three travel carriers and five left-reach clips are bounded; one ordinary loop provides gait rhythm');
    check(isValidMoveNetworkDefinition(map.moveNetworkDefinition)
        && map.moveNetworkDefinition.moves.length === 15,
    'Move Network v1 gains only four task-required movement identities and remains structurally valid');
    check(route?.moveIds.join('>') === 'idle>travel-origin-a>stop>turn-right>reach>stop>turn-left>travel-a-b>stop>turn-left>reach-left>stop>travel-b-settle>stop>idle',
        'the saved route remains only an explicit sequence of Move IDs with no coordinates, destinations or autoplay');
    const networkText = JSON.stringify(map.moveNetworkDefinition);
    check(!/\"(?:x|y|destination|travelDistance|facing|position|velocity|navigation)\"\s*:/.test(networkText),
        'Move Network authors availability only and owns no spatial, facing, distance or navigation truth');
    check(map.sceneDefinition.bindings.find((binding) => binding.event === 'drawplayer.stop')?.responses[0]?.system === 'spatial'
        && map.sceneDefinition.bindings.find((binding) => binding.event === 'drawplayer.travel-a-b')?.responses.some((response) => response.resume === true),
    'Scene explicitly conducts commit-on-STOP and same-playhead resume without owning either calculation');
    check([DRAWPLAYER_OPERATE_A_EVENT, DRAWPLAYER_OPERATE_B_EVENT].every((event) =>
        map.sceneDefinition.bindings.find((binding) => binding.event === event)?.responses.length === 1
        && map.sceneDefinition.bindings.find((binding) => binding.event === event)?.responses[0].system === 'manaic'),
    'each station operation remains one explicit semantic cause with one Manaic response');
    check(!JSON.stringify(map).match(/MaintenanceSystem|characterController|navmesh|pathfind|blendStack|orientationState/i),
        'the authored creation contains no maintenance controller, navigation, blending or orientation subsystem');

    const iframe = await bootMap();
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    const api = win.__cyclopsMap;
    api.loadMap(structuredClone(map));
    await frame(win);
    let world = api.getWorld();
    check(world.getEntity(`${DRAWPLAYER_STATION_A_ID}--status`)?.components.light
        && world.getEntity(`${DRAWPLAYER_STATION_B_ID}--body`)?.components.surface,
    'real Map load reconstructs both stations through existing Light, Surface and Compound ownership');

    api.select(`${DRAWPLAYER_STATION_B_ID}--status`);
    check(api.getSelectedCompound()?.id === DRAWPLAYER_STATION_B_ID
        && doc.querySelector('.cyclops-map-inspector').textContent.includes('Point Light'),
    'Station B selects as a composition while its status remains an ordinary inspectable Point Light');
    const bX = world.getEntity(`${DRAWPLAYER_STATION_B_ID}--status`).position.x;
    const positionControl = doc.querySelector('.cyclops-map-inspector input[type="number"]');
    change(positionControl, bX - 4);
    check(b.childIds.every((id) => closeEnough(world.getEntity(id).position.x,
        map.entities.find((entity) => entity.id === id).position.x - 4, 0.01)) && api.history.undo(),
    'one station edit moves the ordinary children together and participates in undo');
    check(api.history.redo() && api.history.undo()
        && closeEnough(world.getEntity(`${DRAWPLAYER_STATION_B_ID}--status`).position.x, bX, 0.01),
    'the same whole-station edit redoes and returns to the canonical interaction position');

    const authoredBytes = JSON.stringify(api.serializeCurrent());
    api.loadMap(JSON.parse(authoredBytes));
    world = api.getWorld();
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'stations, spatial Scene response, Motion, Manaic, Move Network and route reload byte-identically');
    check(doc.querySelector(`[data-move-route-sequence="${DRAWPLAYER_TWO_STATION_ROUTE_ID}"]`)?.value.includes('travel-a-b'),
        'the actual Choreography Web exposes the two-station saved route as guidance only');

    const eventSelect = doc.querySelector('[data-scene-preview-control]');
    change(eventSelect, 'drawplayer.travel-a-b');
    const resumeControl = doc.querySelector('[data-motion-resume]');
    check(resumeControl?.checked === true,
        'the real Scene authoring form exposes the earned resume instruction on Motion responses');
    resumeControl.click();
    const resumeRemoved = !world.sceneDefinition.bindings.find((binding) => binding.event === 'drawplayer.travel-a-b')
        .responses.find((response) => response.motionClip === 'drawplayer-two-station-a-b').resume;
    check(resumeRemoved && api.history.undo() && api.history.redo() && api.history.undo(),
        'resume authoring uses the existing command history for edit, undo and redo');
    change(eventSelect, 'drawplayer.stop');
    check(doc.querySelector('[data-spatial-slot]')?.value === 'ambient'
        && [...doc.querySelectorAll('[data-scene-response-effect] option')].some((option) => option.value === 'commit-motion-translation'),
    'the Scene form exposes exactly the small authored spatial commit and its existing Motion slot');

    const beforePlay = JSON.stringify(api.serializeCurrent());
    startPlay(doc);
    await frame(win);
    let play = api.playMode;
    let network = play.moveNetwork;
    const coreId = 'drawplayer-mark-i-core-1';
    const authoredCoreX = map.entities.find((entity) => entity.id === coreId).position.x;
    check(network.currentMoveId === 'idle' && play.spatial
        && play.spatial.inspect(coreId).authoredPosition.x === authoredCoreX,
    'PLAY starts at IDLE with the new inspector explicitly retaining authored starting position');

    network.beginRoute(DRAWPLAYER_TWO_STATION_ROUTE_ID);
    const beginA = network.requestNextRouteMove();
    const midAAt = setSlotTime(play, bodyIds, 'ambient', 520);
    const midA = play.spatial.inspect(coreId, { nowMs: midAAt });
    check(beginA.accepted && midA.worldPosition.x === authoredCoreX
        && midA.presentedPosition.x > authoredCoreX + 5
        && midA.presentedPosition.x < authoredCoreX + ORIGIN_TO_A_DISTANCE,
    'during origin → A, authored/current World position stays distinct from current presented position');
    const prematureA = network.requestMove('reach');
    check(!prematureA.accepted && sceneCount(play, 'drawplayer.reach') === 0,
        'premature Station A operation choreography is rejected before Scene receives REACH');

    const beforeEarlyStopA = play.spatial.inspect(coreId);
    const earlyStopA = network.requestMove('stop');
    const afterEarlyStopA = play.spatial.inspect(coreId);
    check(earlyStopA.accepted && afterEarlyStopA.paused
        && afterEarlyStopA.worldPosition.x > authoredCoreX
        && closeEnough(afterEarlyStopA.presentedPosition.x, beforeEarlyStopA.presentedPosition.x, 1.2),
    'STOP halfway to A commits current presentation into World and pauses without a visual reset');
    check(play.spatial.getRecent().at(-1)?.cause === 'drawplayer.stop'
        && play.observation.getRecent(24).some((entry) => entry.type === 'spatial.committed'),
    'the spatial commit has bounded semantic provenance rather than hidden coordinate mutation');
    setSlotTime(play, bodyIds, 'transient', 700);
    const resumeA = network.requestMove('travel-origin-a');
    check(resumeA.accepted && play.presentation.getActiveMotion(coreId, 'ambient')?.paused === false,
        'explicit resume to A continues the same paused Motion playhead from current World location');
    const arriveAAt = setSlotTime(play, bodyIds, 'ambient', 1320);
    const arriveA = play.spatial.inspect(coreId, { nowMs: arriveAAt });
    check(closeEnough(arriveA.presentedPosition.x, authoredCoreX + ORIGIN_TO_A_DISTANCE),
        'the resumed carrier arrives at A from the interrupted position rather than restarting at origin');
    const stopAtA = network.requestNextRouteMove();
    const atA = play.spatial.inspect(coreId);
    check(stopAtA.accepted && closeEnough(atA.worldPosition.x, authoredCoreX + ORIGIN_TO_A_DISTANCE)
        && closeEnough(atA.presentationOffset.x, 0),
    'Station A boundary promotes completed travel to current World truth with no double displacement');

    setSlotTime(play, bodyIds, 'transient', 700);
    const faceA = network.requestNextRouteMove();
    setSlotTime(play, bodyIds, 'transient', 840);
    const reachA = network.requestNextRouteMove();
    const reachAAt = setSlotTime(play, bodyIds, 'transient', 610);
    const rightHand = play.world.getEntity('drawplayer-mark-i-right-hand-1');
    const rightState = play.presentation.getState(rightHand, reachAAt);
    const stationAStatus = play.world.getEntity(`${DRAWPLAYER_STATION_A_ID}--status`);
    check(faceA.accepted && reachA.accepted
        && closeEnough(rightHand.position.x + rightState.offsetX, stationAStatus.position.x, 1.6)
        && closeEnough(rightHand.position.y + rightState.offsetY, stationAStatus.position.y, 1.6),
    'a right-facing turn cue and right-hand reach visibly establish the Station A interaction relationship');
    play.scene.update(performance.now());
    const operateA = play.scene.triggerEvent(DRAWPLAYER_OPERATE_A_EVENT, { cause: 'two-station-route' });
    const impulseA = play.manaic.getLastImpulse();
    check(operateA.fired && impulseA?.impulse.origin.x === stationAStatus.position.x
        && stationReceivers(impulseA, DRAWPLAYER_STATION_A_ID).length >= 2
        && stationReceivers(impulseA, DRAWPLAYER_STATION_B_ID).length === 0,
    'explicit operation A produces one spatially attributable response through Station A owners only');
    const leaveAEarly = network.requestMove('travel-a-b');
    check(!leaveAEarly.accepted,
        'leaving A before withdrawal is rejected by authored movement availability, not automatic routing');
    const interruptA = network.requestNextRouteMove();
    check(interruptA.accepted && network.currentMoveId === 'stop',
        'STOP deterministically interrupts the reach after the instantaneous explicit operation');

    setSlotTime(play, bodyIds, 'transient', 700);
    const turnTowardB = network.requestNextRouteMove();
    setSlotTime(play, bodyIds, 'transient', 840);
    const beginB = network.requestNextRouteMove();
    const earlyBAt = setSlotTime(play, bodyIds, 'ambient', 680);
    const earlyB = play.spatial.inspect(coreId, { nowMs: earlyBAt });
    check(turnTowardB.accepted && beginB.accepted
        && closeEnough(earlyB.worldPosition.x, authoredCoreX + ORIGIN_TO_A_DISTANCE)
        && earlyB.presentedPosition.x < earlyB.worldPosition.x,
    'A → B begins from committed Station A position and travels left in current space');
    const beforePrematureB = sceneCount(play, DRAWPLAYER_OPERATE_B_EVENT);
    const prematureB = network.requestMove('reach-left');
    check(!prematureB.accepted && sceneCount(play, DRAWPLAYER_OPERATE_B_EVENT) === beforePrematureB,
        'premature Station B operation choreography is rejected while travel is active');
    const reverseDuringB = network.requestMove('travel-origin-a');
    check(!reverseDuringB.accepted && reverseDuringB.reason === 'invalid-during-active',
        'a reverse request during A → B is deterministically rejected by current phase availability');

    const beforeAttention = play.spatial.inspect(coreId);
    const attention = network.requestMove('attention');
    const afterAttention = play.spatial.inspect(coreId);
    check(attention.accepted && afterAttention.paused
        && afterAttention.worldPosition.x < atA.worldPosition.x
        && closeEnough(afterAttention.presentedPosition.x, beforeAttention.presentedPosition.x, 1.2),
    'ATTENTION during A → B settles current travel into World without snapping back to A');
    setSlotTime(play, bodyIds, 'transient', 1100);
    const resumeAfterAttention = network.requestMove('travel-a-b');
    setSlotTime(play, bodyIds, 'ambient', 1380);
    const beforeStopB = play.spatial.inspect(coreId);
    const stopMidB = network.requestMove('stop');
    const stoppedMidB = play.spatial.inspect(coreId);
    check(resumeAfterAttention.accepted && stopMidB.accepted && stoppedMidB.paused
        && stoppedMidB.worldPosition.x < afterAttention.worldPosition.x
        && closeEnough(stoppedMidB.presentedPosition.x, beforeStopB.presentedPosition.x, 1.2),
    'a second early STOP commits further A → B progress from the latest meaningful location');
    setSlotTime(play, bodyIds, 'transient', 700);
    const resumeB = network.requestMove('travel-a-b');
    const arriveBAt = setSlotTime(play, bodyIds, 'ambient', 2250);
    const arriveB = play.spatial.inspect(coreId, { nowMs: arriveBAt });
    check(resumeB.accepted && closeEnough(arriveB.presentedPosition.x,
        authoredCoreX + ORIGIN_TO_A_DISTANCE + A_TO_B_DISTANCE),
    'B resume continues the original Motion playhead and reaches the cumulative A → B destination');
    const stopAtB = network.requestNextRouteMove();
    const atB = play.spatial.inspect(coreId);
    check(stopAtB.accepted && closeEnough(atB.worldPosition.x, authoredCoreX + ORIGIN_TO_A_DISTANCE + A_TO_B_DISTANCE)
        && closeEnough(atB.presentationOffset.x, 0),
    'Station B becomes current World position while authored starting position remains unchanged');

    setSlotTime(play, bodyIds, 'transient', 700);
    const faceB = network.requestNextRouteMove();
    setSlotTime(play, bodyIds, 'transient', 300);
    const interruptedTurn = network.requestMove('turn-right');
    setSlotTime(play, bodyIds, 'transient', 840);
    const reachB = network.requestNextRouteMove();
    const reachBAt = setSlotTime(play, bodyIds, 'transient', 610);
    const leftHand = play.world.getEntity('drawplayer-mark-i-left-hand-1');
    const leftState = play.presentation.getState(leftHand, reachBAt);
    const stationBStatus = play.world.getEntity(`${DRAWPLAYER_STATION_B_ID}--status`);
    check(faceB.accepted && !interruptedTurn.accepted && reachB.accepted
        && closeEnough(leftHand.position.x + leftState.offsetX, stationBStatus.position.x, 1.6)
        && closeEnough(leftHand.position.y + leftState.offsetY, stationBStatus.position.y, 1.6),
    'B requires a left-facing cue; opposite turn interruption is rejected and left reach meets B');
    play.scene.update(performance.now());
    const operateB = play.scene.triggerEvent(DRAWPLAYER_OPERATE_B_EVENT, { cause: 'two-station-route' });
    const impulseB = play.manaic.getLastImpulse();
    check(operateB.fired && impulseB?.impulse.origin.x === stationBStatus.position.x
        && stationReceivers(impulseB, DRAWPLAYER_STATION_B_ID).length >= 2
        && stationReceivers(impulseB, DRAWPLAYER_STATION_A_ID).length === 0,
    'successful explicit operation B reaches only B Light/Surface receivers through Manaic');
    check(play.light.getManaicResponseProvenance(`${DRAWPLAYER_STATION_B_ID}--status`)?.sourceEvent?.event === DRAWPLAYER_OPERATE_B_EVENT
        && play.reflection.getSurfaceResponseProvenance(`${DRAWPLAYER_STATION_B_ID}--body`)?.sourceEvent?.event === DRAWPLAYER_OPERATE_B_EVENT,
    'provenance retains operation B → Impulse → local Light/Surface winning responses');

    setSlotTime(play, bodyIds, 'transient', 1080);
    const withdrawB = network.requestNextRouteMove();
    setSlotTime(play, bodyIds, 'transient', 700);
    const leaveB = network.requestNextRouteMove();
    const settleAt = setSlotTime(play, bodyIds, 'ambient', 1320);
    const presentedSettle = play.spatial.inspect(coreId, { nowMs: settleAt });
    check(withdrawB.accepted && leaveB.accepted && closeEnough(presentedSettle.presentedPosition.x, authoredCoreX),
        'after B withdrawal, a third relative travel composes from B back to centre settle');
    const settleStop = network.requestNextRouteMove();
    setSlotTime(play, bodyIds, 'transient', 700);
    const settleIdle = network.requestNextRouteMove();
    const settled = play.spatial.inspect(coreId);
    check(settleStop.accepted && settleIdle.accepted && network.routeState.complete
        && closeEnough(settled.worldPosition.x, authoredCoreX)
        && settled.authoredPosition.x === authoredCoreX,
    'the manual Move-ID route completes at centre with current and authored positions explicitly distinguishable');
    check(!('facing' in play.world.getEntity(coreId)) && !('orientation' in play.world.getEntity(coreId)),
        'facing remains a visible Motion/Scene relationship; this creation adds no persistent orientation truth');
    check(play.spatial.getRecent().length <= 24 && network.getRecent().length <= 24,
        'spatial and movement provenance histories remain bounded under the full task');

    // Generality proof: the bridge operates on another ordinary entity with
    // an inline ordinary Motion clip; no DrawPlayer id or Compound behavior
    // exists in SpatialCommitSystem itself.
    const testSurfaceId = `${DRAWPLAYER_STATION_A_ID}--plinth`;
    const surfaceStartX = play.world.getEntity(testSurfaceId).position.x;
    play.presentation.playMotion(testSurfaceId, {
        id: 'ordinary-surface-spatial-proof', duration: 100, loop: false,
        tracks: [{ property: 'offsetX', keyframes: [{ t: 0, value: 0 }, { t: 100, value: 7 }] }],
    }, { slot: 'ambient', hold: true });
    setSlotTime(play, [testSurfaceId], 'ambient', 100);
    const ordinaryCommit = play.spatial.commitPresentedTranslation([testSurfaceId], { slot: 'ambient', cause: 'ordinary-entity-proof' });
    check(ordinaryCommit?.entities[0]?.entityId === testSurfaceId
        && closeEnough(play.world.getEntity(testSurfaceId).position.x, surfaceStartX + 7, 0.01),
    'the promoted commit seam works unchanged on another ordinary movable Cyclops entity');

    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === beforePlay,
        'STOP discards every committed runtime position and restores byte-identical authored MapData');
    startPlay(doc);
    await frame(win);
    play = api.playMode;
    check(play.spatial.getRecent().length === 0
        && play.moveNetwork.currentMoveId === 'idle'
        && play.world.getEntity(coreId).position.x === authoredCoreX,
    'fresh PLAY restarts at authored origin with empty spatial history and no stale paused carrier');
    stopPlay(doc);
    await frame(win);

    check(JSON.stringify(api.serializeCurrent()) === beforePlay,
        'PLAY → task → STOP → PLAY → STOP remains byte-identical at the authoring boundary');

    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__drawplayerTwoStationVignette = { map, frame: iframe };
    if (persist) api.saveToLocalStorage();
    else iframe.remove();
}

run().catch((error) => {
    failures++;
    lines.push(`[FAIL] Uncaught error: ${error.stack ?? error.message}`);
    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
});
