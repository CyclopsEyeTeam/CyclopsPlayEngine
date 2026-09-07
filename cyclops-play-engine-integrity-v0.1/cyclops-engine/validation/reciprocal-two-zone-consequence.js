import {
    createReciprocalTwoZoneConsequenceMapData,
    RECIPROCAL_TWO_ZONE_SCENE_ID,
    RECIPROCAL_TWO_ZONE_NETWORK_ID,
    RECIPROCAL_MOVE_IDS,
    RECIPROCAL_EVENTS,
    ZONE_B_MANUAL_GUIDE_CLIP_ID,
    ZONE_A_SENSOR_CRADLE_CLIP_ID,
    RECIPROCAL_TWO_ZONE_PRESSURE,
} from '../src/content/seed/reciprocalTwoZoneConsequenceVignette.js?v=1';
import {
    createTwoZoneFieldServiceMapData,
    FIELD_SERVICE_POSITIONS,
} from '../src/content/seed/twoZoneFieldServiceVignette.js?v=reciprocal-two-zone-v1-1';
import {
    DRAWPLAYER_CORE_ID,
} from '../src/content/seed/drawplayerMarkIIIWorldVignette.js?v=9';
import {
    ALIGNMENT_FIXTURE_ID,
    ALIGNMENT_FIXTURE_LIGHT_ID,
} from '../src/content/seed/drawplayerTwoHandAlignmentVignette.js?v=direct-control-workshop-v1-1';
import {
    DOWNSTREAM_PARTICIPANT_CORE_ID,
    DOWNSTREAM_TARGET_CORE_ID,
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
const near = (actual, expected, epsilon = 0.03) => Math.abs(actual - expected) <= epsilon;
const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
const frame = (win) => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    win.requestAnimationFrame(finish);
    win.setTimeout(finish, 60);
});

async function bootMap() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?reciprocal-two-zone-validation=${Date.now()}`;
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

function atPosition(play, entityId, expected) {
    const actual = position(play, entityId);
    return near(actual.x, expected.x) && near(actual.y, expected.y);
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

function outgoingIds(play, availableOnly = false) {
    return play.moveNetwork.getOutgoingMoves()
        .filter((entry) => !availableOnly || entry.available)
        .map((entry) => entry.move?.id)
        .filter(Boolean);
}

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const markII = await fetch('../src/content/seed/drawplayer-mark-ii.map.json').then((response) => response.json());
    const parent = createTwoZoneFieldServiceMapData(markII);
    const map = createReciprocalTwoZoneConsequenceMapData(markII);
    const network = map.moveNetworkDefinition;
    const id = RECIPROCAL_MOVE_IDS;
    const authoredMark = { ...map.entities.find((entry) => entry.id === DRAWPLAYER_CORE_ID).position };
    const authoredTrolley = { ...map.entities.find((entry) => entry.id === DOWNSTREAM_PARTICIPANT_CORE_ID).position };
    const expectedMarkA = {
        x: authoredMark.x + FIELD_SERVICE_POSITIONS.markA.x - FIELD_SERVICE_POSITIONS.markStart.x,
        y: authoredMark.y + FIELD_SERVICE_POSITIONS.markA.y - FIELD_SERVICE_POSITIONS.markStart.y,
    };
    const expectedMarkB = {
        x: authoredMark.x + FIELD_SERVICE_POSITIONS.markB.x - FIELD_SERVICE_POSITIONS.markStart.x,
        y: authoredMark.y + FIELD_SERVICE_POSITIONS.markB.y - FIELD_SERVICE_POSITIONS.markStart.y,
    };
    const expectedTrolleyA = {
        x: authoredTrolley.x + FIELD_SERVICE_POSITIONS.trolleyA.x - FIELD_SERVICE_POSITIONS.trolleyStart.x,
        y: authoredTrolley.y + FIELD_SERVICE_POSITIONS.trolleyA.y - FIELD_SERVICE_POSITIONS.trolleyStart.y,
    };
    const expectedTrolleyB = {
        x: authoredTrolley.x + FIELD_SERVICE_POSITIONS.trolleyB.x - FIELD_SERVICE_POSITIONS.trolleyStart.x,
        y: authoredTrolley.y + FIELD_SERVICE_POSITIONS.trolleyB.y - FIELD_SERVICE_POSITIONS.trolleyStart.y,
    };

    check(map.sceneId === RECIPROCAL_TWO_ZONE_SCENE_ID && network.id === RECIPROCAL_TWO_ZONE_NETWORK_ID,
        'one Scene and Move Network identify the reciprocal creation');
    check(map.entities.length === parent.entities.length && map.compounds.length === parent.compounds.length,
        'the exact two-zone place, 61 ordinary entities and existing compounds are reused');
    check(network.moves.length === 17 && network.links.length === 20 && network.routes.length === 6,
        '17 Moves, 20 links and six explicit routes contain the bounded reciprocal alternatives');
    check(network.directControl.roles.length === 8,
        'the same actor-side and target-side direct interaction shape remains');
    check(network.links.filter((link) => link.from === 'idle').length === 4,
        'both zones and both participants remain genuinely available at PLAY start');
    check(map.motionClips.some((clip) => clip.id === ZONE_B_MANUAL_GUIDE_CLIP_ID)
        && map.motionClips.some((clip) => clip.id === ZONE_A_SENSOR_CRADLE_CLIP_ID),
    'both reciprocal consequences are ordinary authored Motion clips');
    check(network.moves.find((move) => move.id === id.markAFirstService)?.performance.sceneEvent === RECIPROCAL_EVENTS.markAFirst
        && network.moves.find((move) => move.id === id.trolleyBFirstService)?.performance.sceneEvent === RECIPROCAL_EVENTS.trolleyBFirst,
    'first-zone services have exact reciprocal semantic events distinct from arrival');
    check(network.links.some((link) => link.from === id.markAFirstService && link.to === id.markAtoBTravel)
        && network.links.some((link) => link.from === id.trolleyAFirstService && link.to === id.markBSecondTravel),
    'either Zone A service exposes only the authored Mark III handling path at Zone B');
    check(network.links.some((link) => link.from === id.trolleyBFirstService && link.to === id.trolleyBtoATravel)
        && network.links.some((link) => link.from === id.markBFirstService && link.to === id.trolleyASecondTravel),
    'either Zone B service exposes only the authored trolley handling path at Zone A');
    check(network.links.some((link) => link.from === id.markAFirstTravel && link.to === id.trolleyBDetourTravel)
        && network.links.some((link) => link.from === id.trolleyBFirstTravel && link.to === id.markAFirstTravel),
    'both directional interruption opportunities remain finite explicit links');
    check(!map.entities.some((entry) => entry.components?.objective || entry.components?.task
        || entry.components?.capability || entry.components?.condition || entry.components?.navigation),
    'no predicate, objective, capability, condition or navigation state enters authored entities');
    check(RECIPROCAL_TWO_ZONE_PRESSURE.finiteReciprocalAvailability.startsWith('SUFFICIENT')
        && RECIPROCAL_TWO_ZONE_PRESSURE.worldConditionedAvailability.startsWith('NOT EARNED')
        && RECIPROCAL_TWO_ZONE_PRESSURE.generalizedPredicates === 'NOT EARNED',
    'the creation records finite reciprocal availability as sufficient without promoting predicates');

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
        `reciprocal authoring survives save/reload byte-identically [${authoredBytes.length} bytes]`);

    // Run A: Mark III services A first, visibly deploys B, then continues to B.
    let play = await freshPlay(api, doc, win);
    const beforePlay = JSON.stringify(api.serializeCurrent());
    check(chooseRole(play, DRAWPLAYER_CORE_ID, 'reciprocal-mark-a') === id.markAFirstTravel,
        'Run A: the human sends Mark III to Zone A first');
    setProgress(play, 0.55);
    check(!play.presentation.getActiveMotion(DOWNSTREAM_TARGET_LENS_ID, 'ambient')
        && atPosition(play, DRAWPLAYER_CORE_ID, authoredMark),
    'partial travel changes neither World truth nor the remote Zone B guide');
    finishCurrentPerformance(play);
    check(!play.presentation.getActiveMotion(DOWNSTREAM_TARGET_LENS_ID, 'ambient'),
        'arrival at Zone A is not the successful service semantic');
    check(chooseRole(play, ALIGNMENT_FIXTURE_LIGHT_ID, 'reciprocal-zone-a-mark') === id.markAFirstService,
        'Run A: explicit Zone A service succeeds through direct Interaction');
    check(atPosition(play, DRAWPLAYER_CORE_ID, expectedMarkA)
        && play.presentation.getActiveMotion(DOWNSTREAM_TARGET_LENS_ID, 'ambient')?.clip?.id === ZONE_B_MANUAL_GUIDE_CLIP_ID,
    'successful Zone A service commits Mark III and visibly deploys the remote Zone B manual guide');
    check(outgoingIds(play, true).length === 0,
        'the altered Zone B path does not become usable until the service performance completes');
    finishCurrentPerformance(play);
    check(outgoingIds(play, true).join('|') === id.markAtoBTravel,
        'A-first exposes exactly the newly legitimate Mark III cross-zone path');
    const beforeInvalidTrolleyB = play.moveNetwork.currentMoveId;
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'reciprocal-trolley-b');
    check(play.moveNetwork.currentMoveId === beforeInvalidTrolleyB
        && play.moveInteraction.history.some((entry) => entry.type === 'direct-control.rejected'),
    'the now-invalid trolley handling path at Zone B rejects truthfully');
    check(chooseRole(play, DRAWPLAYER_CORE_ID, 'reciprocal-mark-b') === id.markAtoBTravel,
        'Run A: Mark III takes the deployed guide from its committed Zone A position');
    finishCurrentPerformance(play);
    check(chooseRole(play, DOWNSTREAM_TARGET_CORE_ID, 'reciprocal-zone-b-mark') === id.markBFinalService,
        'Run A: Zone B accepts the released manual service method');
    check(atPosition(play, DRAWPLAYER_CORE_ID, expectedMarkB),
        'Mark III finishes at truthful Zone B World position after cumulative travel');
    finishCurrentPerformance(play);
    check(outgoingIds(play).length === 0,
        'A-first reaches a coherent bounded end without objective state');

    // Run B: trolley services B first, visibly releases A, then continues to A.
    play = await freshPlay(api, doc, win);
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'reciprocal-trolley-b') === id.trolleyBFirstTravel,
        'Run B: the human sends the trolley to Zone B first');
    finishCurrentPerformance(play);
    check(!play.presentation.getActiveMotion(ALIGNMENT_FIXTURE_LIGHT_ID, 'ambient'),
        'Zone B arrival alone does not release the Zone A sensor cradle');
    check(chooseRole(play, DOWNSTREAM_TARGET_LENS_ID, 'reciprocal-zone-b-trolley') === id.trolleyBFirstService,
        'Run B: explicit trolley service succeeds at Zone B');
    check(atPosition(play, DOWNSTREAM_PARTICIPANT_CORE_ID, expectedTrolleyB)
        && play.presentation.getActiveMotion(ALIGNMENT_FIXTURE_LIGHT_ID, 'ambient')?.clip?.id === ZONE_A_SENSOR_CRADLE_CLIP_ID,
    'successful Zone B service commits the trolley and visibly releases the remote Zone A sensor cradle');
    finishCurrentPerformance(play);
    check(outgoingIds(play, true).join('|') === id.trolleyBtoATravel,
        'B-first exposes exactly the newly legitimate trolley cross-zone path');
    const beforeInvalidMarkA = play.moveNetwork.currentMoveId;
    chooseRole(play, DRAWPLAYER_CORE_ID, 'reciprocal-mark-a');
    check(play.moveNetwork.currentMoveId === beforeInvalidMarkA,
        'the now-invalid Mark III handling path at Zone A cannot silently advance');
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'reciprocal-trolley-a') === id.trolleyBtoATravel,
        'Run B: the trolley takes the released path from its committed Zone B position');
    finishCurrentPerformance(play);
    check(chooseRole(play, `${ALIGNMENT_FIXTURE_ID}--left-jaw`, 'reciprocal-zone-a-trolley') === id.trolleyAFinalService,
        'Run B: Zone A accepts the released sensor service method');
    check(atPosition(play, DOWNSTREAM_PARTICIPANT_CORE_ID, expectedTrolleyA),
        'the trolley finishes at truthful Zone A World position after cumulative travel');
    finishCurrentPerformance(play);
    check(outgoingIds(play).length === 0,
        'B-first reaches a coherent bounded end without objective state');

    // Run C: alternate pairing starts with trolley at A and switches to Mark at B.
    play = await freshPlay(api, doc, win);
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'reciprocal-trolley-a') === id.trolleyAFirstTravel,
        'Run C: the alternate trolley/Zone A pairing remains legitimate first');
    finishCurrentPerformance(play);
    check(chooseRole(play, ALIGNMENT_FIXTURE_LIGHT_ID, 'reciprocal-zone-a-trolley') === id.trolleyAFirstService,
        'the trolley performs its distinct Zone A sensor service');
    finishCurrentPerformance(play);
    check(outgoingIds(play, true).join('|') === id.markBSecondTravel,
        'the same A-first consequence exposes Mark III at B regardless of who serviced A');
    check(chooseRole(play, DRAWPLAYER_CORE_ID, 'reciprocal-mark-b') === id.markBSecondTravel,
        'Run C: direct control switches from trolley to Mark III for the altered Zone B path');
    finishCurrentPerformance(play);
    check(chooseRole(play, DOWNSTREAM_TARGET_CORE_ID, 'reciprocal-zone-b-mark') === id.markBFinalService,
        'the alternate pairing completes through the same ordinary Zone B service owner');
    check(atPosition(play, DOWNSTREAM_PARTICIPANT_CORE_ID, expectedTrolleyA)
        && atPosition(play, DRAWPLAYER_CORE_ID, expectedMarkB),
    'alternate participants retain independent truthful World positions');
    finishCurrentPerformance(play);

    // Run D: interrupt A before success, work B, reject stale return, finish A.
    play = await freshPlay(api, doc, win);
    check(chooseRole(play, DRAWPLAYER_CORE_ID, 'reciprocal-mark-a') === id.markAFirstTravel,
        'Run D: Mark III begins Zone A work without completing it');
    setProgress(play, 0.44);
    check(!play.presentation.getActiveMotion(DOWNSTREAM_TARGET_LENS_ID, 'ambient')
        && !play.presentation.getActiveMotion(ALIGNMENT_FIXTURE_LIGHT_ID, 'ambient'),
    'interrupted pre-service Motion produces no reciprocal world consequence');
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'reciprocal-trolley-b') === id.trolleyBDetourTravel,
        'Run D: the human interrupts Mark III and switches to the trolley elsewhere');
    const interruptedMark = position(play, DRAWPLAYER_CORE_ID);
    check(interruptedMark.x > authoredMark.x && interruptedMark.x < expectedMarkA.x,
        'participant switching commits truthful partial Mark III position without teleporting');
    finishCurrentPerformance(play);
    check(!play.presentation.getActiveMotion(ALIGNMENT_FIXTURE_LIGHT_ID, 'ambient'),
        'even completed travel at Zone B does not count as successful service');
    check(chooseRole(play, DOWNSTREAM_TARGET_LENS_ID, 'reciprocal-zone-b-trolley') === id.trolleyBDetourService,
        'Run D: the trolley explicitly completes Zone B service after the interruption');
    check(play.presentation.getActiveMotion(ALIGNMENT_FIXTURE_LIGHT_ID, 'ambient')?.clip?.id === ZONE_A_SENSOR_CRADLE_CLIP_ID,
        'only the successful Zone B Scene event releases the Zone A cradle');
    finishCurrentPerformance(play);
    const beforeStaleReturn = play.moveNetwork.currentMoveId;
    chooseRole(play, DRAWPLAYER_CORE_ID, 'reciprocal-mark-a');
    check(play.moveNetwork.currentMoveId === beforeStaleReturn,
        'the old paused Mark III return is now invalid after B changed Zone A handling');
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'reciprocal-trolley-a') === id.trolleyBtoATravel,
        'Run D recovers through the newly legitimate trolley path to Zone A');
    finishCurrentPerformance(play);
    check(chooseRole(play, ALIGNMENT_FIXTURE_LIGHT_ID, 'reciprocal-zone-a-trolley') === id.trolleyAFinalService,
        'the trolley completes useful work at Zone A after the abandoned Mark attempt');
    check(atPosition(play, DOWNSTREAM_PARTICIPANT_CORE_ID, expectedTrolleyA)
        && near(position(play, DRAWPLAYER_CORE_ID).x, interruptedMark.x),
    'completion preserves both the trolley destination and Mark III interrupted World truth');
    finishCurrentPerformance(play);
    check(play.moveNetwork.history.some((entry) => entry.type === 'move.accepted'
        && entry.moveId === id.trolleyBDetourTravel && entry.quality === 'workable')
        && play.moveInteraction.history.some((entry) => entry.type === 'direct-control.rejected'),
    'bounded provenance records the interruption, consequence path and invalid stale choice');
    check(play.scene.getRecentEvents(24).some((entry) => entry.event === RECIPROCAL_EVENTS.trolleyBDetour)
        && play.scene.getRecentEvents(24).some((entry) => entry.event === 'field-service.trolley.a.service'),
    'Scene provenance preserves exact first-zone cause and second-zone service meaning');
    check(play.moveInteraction.history.length <= 24 && play.moveNetwork.history.length <= 24
        && play.scene.getRecentEvents(99).length <= 24 && play.spatial.getRecent(99).length <= 24,
    'input, Move, Scene and Spatial Commit inspection histories remain bounded');
    check(JSON.stringify(api.serializeCurrent()) === beforePlay,
        'all reciprocal consequences, availability and positions remain outside authored MapData');

    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'STOP restores the complete authored reciprocal place byte-identically');
    play = await freshPlay(api, doc, win);
    check(play.moveNetwork.currentMoveId === 'idle'
        && play.moveInteraction.history.every((entry) => entry.type === 'direct-control.started')
        && play.spatial.getRecent(99).length === 0,
    'restart contains no stale consequence, participant, service, playhead or current position');
    check(atPosition(play, DRAWPLAYER_CORE_ID, authoredMark)
        && atPosition(play, DOWNSTREAM_PARTICIPANT_CORE_ID, authoredTrolley)
        && !play.presentation.getActiveMotion(DOWNSTREAM_TARGET_LENS_ID, 'ambient')
        && !play.presentation.getActiveMotion(ALIGNMENT_FIXTURE_LIGHT_ID, 'ambient'),
    'restart restores authored positions and withholds both reciprocal mechanisms');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'repeated PLAY/STOP preserves the saved reciprocal creation exactly');

    if (persist) api.saveToLocalStorage();
    else iframe.remove();
    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__reciprocalTwoZone = { map, frame: iframe };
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
