import {
    createTwoZoneFieldServiceMapData,
    TWO_ZONE_FIELD_SERVICE_SCENE_ID,
    TWO_ZONE_FIELD_SERVICE_NETWORK_ID,
    FIELD_SERVICE_POSITIONS,
    FIELD_SERVICE_ZONE_A_KIND,
    FIELD_SERVICE_ZONE_B_KIND,
    FIELD_SERVICE_ZONE_A_PROFILE,
    FIELD_SERVICE_ZONE_B_PROFILE,
    FIELD_SERVICE_MOVE_IDS,
    TWO_ZONE_FIELD_SERVICE_PRESSURE,
} from '../src/content/seed/twoZoneFieldServiceVignette.js?v=1';
import { createPlayableWorldMapData } from '../src/content/seed/playableWorldVignette.js?v=two-zone-field-service-v1-1';
import {
    DRAWPLAYER_CORE_ID,
    DRAWPLAYER_PART_TAG,
} from '../src/content/seed/drawplayerMarkIIIWorldVignette.js?v=9';
import {
    ALIGNMENT_FIXTURE_ID,
    ALIGNMENT_FIXTURE_LIGHT_ID,
    ALIGNMENT_FIXTURE_SURFACE_ID,
} from '../src/content/seed/drawplayerTwoHandAlignmentVignette.js?v=direct-control-workshop-v1-1';
import {
    DOWNSTREAM_PARTICIPANT_CORE_ID,
    DOWNSTREAM_TARGET_CORE_ID,
    DOWNSTREAM_TARGET_LENS_ID,
    DOWNSTREAM_TARGET_LIGHT_ID,
    DOWNSTREAM_TARGET_SURFACE_ID,
} from '../src/content/seed/installedBeamDownstreamTaskVignette.js?v=direct-control-workshop-v1-1';
import { ALIGNMENT_FIXTURE_PART_TAG } from '../src/content/drawplayerAlignmentContent.js?v=two-hand-alignment-v1-1';
import { OPEN_GATE_TRAVELLER_TAG } from '../src/content/openGateTravellerContent.js?v=open-gate-traversal-v1-1';
import { FAR_SIDE_SERVICE_TARGET_TAG } from '../src/content/farSideServiceContent.js?v=far-side-maintenance-v1-1';

const resultEl = document.getElementById('result');
const lines = [];
let checks = 0;
let failures = 0;
const check = (condition, message) => {
    checks++;
    lines.push(`${condition ? '[PASS]' : '[FAIL]'} ${message}`);
    if (!condition) failures++;
};
const near = (actual, expected, epsilon = 0.02) => Math.abs(actual - expected) <= epsilon;
const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
const frame = (win) => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    win.requestAnimationFrame(finish);
    win.setTimeout(finish, 60);
});

async function bootMap() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?two-zone-field-service-validation=${Date.now()}`;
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

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const markII = await fetch('../src/content/seed/drawplayer-mark-ii.map.json').then((response) => response.json());
    const parent = createPlayableWorldMapData(markII);
    const map = createTwoZoneFieldServiceMapData(markII);
    const network = map.moveNetworkDefinition;
    const id = FIELD_SERVICE_MOVE_IDS;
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

    check(map.sceneId === TWO_ZONE_FIELD_SERVICE_SCENE_ID && network.id === TWO_ZONE_FIELD_SERVICE_NETWORK_ID,
        'one Scene and Move Network identify the bounded two-zone creation');
    check(map.entities.length === parent.entities.length && map.compounds.length === parent.compounds.length,
        'the exact 61-entry Playable World is reused without adding or replacing entities');
    check(network.moves.length === 20 && network.links.length === 20 && network.routes.length === 5,
        'one explicit finite graph owns four orderings plus the earned abandonment/return path');
    check(network.directControl.roles.length === 8,
        'actor-side and target-side roles expose the same four participant/destination choices');
    check(network.links.filter((link) => link.from === 'idle').length === 4,
        'PLAY begins with four genuine Mark III/trolley and Zone A/Zone B choices');
    check(network.routes.some((route) => route.moveIds.join('|') === [
        id.markAFirstTravel, id.trolleyBDetourTravel, id.trolleyBDetourService, id.markAResume, id.markAFinalService,
    ].join('|')), 'the explicit abandonment route leaves Zone A, performs Zone B, then resumes Zone A');
    check(network.links.some((link) => link.from === id.markAFirstTravel
        && link.to === id.trolleyBDetourTravel
        && link.phaseCompatibility.active === 'workable'),
    'active Mark III travel may be truthfully replaced by the one authored trolley detour');
    check(network.links.filter((link) => [
        id.markAFinalService, id.markBFinalService, id.trolleyAFinalService, id.trolleyBFinalService,
    ].includes(link.from)).length === 0, 'each completed two-zone ordering terminates instead of becoming an objective loop');
    check(Object.values(FIELD_SERVICE_MOVE_IDS).every((moveId) => network.moves.some((move) => move.id === moveId)),
        'every field-service step remains an ordinary bounded Move');
    check(!map.entities.some((entry) => entry.components?.objective || entry.components?.controller
        || entry.components?.capability || entry.components?.navigation),
    'no objective, controller, capability or navigation state enters authored content');
    check(map.manaicDefinition.impulseProfiles.some((profile) => profile.id === FIELD_SERVICE_ZONE_A_PROFILE
        && profile.kind === FIELD_SERVICE_ZONE_A_KIND)
        && map.manaicDefinition.impulseProfiles.some((profile) => profile.id === FIELD_SERVICE_ZONE_B_PROFILE
            && profile.kind === FIELD_SERVICE_ZONE_B_KIND),
    'two authored Manaic profiles express the two real service meanings without a new system');
    check(map.entities.find((entry) => entry.id === ALIGNMENT_FIXTURE_LIGHT_ID)
        .params.manaicLightResponse.kinds.includes(FIELD_SERVICE_ZONE_A_KIND)
        && map.entities.find((entry) => entry.id === ALIGNMENT_FIXTURE_SURFACE_ID)
            .params.manaicSurfaceResponse.kinds.includes(FIELD_SERVICE_ZONE_A_KIND),
    'Zone A ordinary Light and Surface opt into its authored service impulse');
    check(map.entities.find((entry) => entry.id === DOWNSTREAM_TARGET_LIGHT_ID)
        .params.manaicLightResponse.kinds.includes(FIELD_SERVICE_ZONE_B_KIND)
        && map.entities.find((entry) => entry.id === DOWNSTREAM_TARGET_SURFACE_ID)
            .params.manaicSurfaceResponse.kinds.includes(FIELD_SERVICE_ZONE_B_KIND),
    'Zone B ordinary Light and Surface opt into its authored service impulse');
    check(TWO_ZONE_FIELD_SERVICE_PRESSURE.navigation === 'NOT EARNED'
        && TWO_ZONE_FIELD_SERVICE_PRESSURE.objectiveSystem === 'NOT EARNED'
        && TWO_ZONE_FIELD_SERVICE_PRESSURE.generalizedWorldPredicates === 'NOT EARNED',
    'creation pressure explicitly earns no navigation, objectives or generalized predicates');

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
        `two-zone authoring survives save/reload byte-identically [${authoredBytes.length} bytes]`);

    // Run 1: Mark III → A → trolley → B.
    let play = await freshPlay(api, doc, win);
    const beforePlay = JSON.stringify(api.serializeCurrent());
    const initialAvailable = play.moveNetwork.getOutgoingMoves().filter((entry) => entry.available).map((entry) => entry.move.id);
    check([id.markAFirstTravel, id.markBFirstTravel, id.trolleyAFirstTravel, id.trolleyBFirstTravel]
            .every((moveId) => initialAvailable.includes(moveId)),
    'Run 1 begins with all four authored participant/destination choices and no automatic selection');
    check(chooseRole(play, DRAWPLAYER_CORE_ID, 'field-mark-a') === id.markAFirstTravel,
        'Run 1: physical Mark III interaction begins the Zone A journey');
    setProgress(play, 0.52);
    const movingMark = play.presentation.getState(play.world.getEntity(DRAWPLAYER_CORE_ID), win.performance.now());
    check(movingMark.offsetX > 55 && atPosition(play, DRAWPLAYER_CORE_ID, authoredMark),
        'Mark III visibly travels while World truth remains at its committed start');
    finishCurrentPerformance(play);
    check(chooseRole(play, ALIGNMENT_FIXTURE_LIGHT_ID, 'field-zone-a-mark') === id.markAFirstService,
        'Run 1: arrival alone is insufficient; explicit Zone A service is requested through the target');
    check(atPosition(play, DRAWPLAYER_CORE_ID, expectedMarkA),
        'Zone A service commits Mark III at the accumulated travel position');
    check(play.presentation.getActiveMotion(ALIGNMENT_FIXTURE_LIGHT_ID, 'ambient')?.clip?.id
        === SERVICES_CLIP('mark-a'), 'Zone A answers Mark III through its ordinary authored Motion');
    check(play.manaic.getLastImpulse()?.impulse?.kind === FIELD_SERVICE_ZONE_A_KIND,
        'Zone A service produces its restrained Manaic Light/Surface cause');
    finishCurrentPerformance(play);
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'field-trolley-b') === id.trolleyBSecondTravel,
        'Run 1: participant control switches to the trolley for Zone B');
    finishCurrentPerformance(play);
    check(chooseRole(play, DOWNSTREAM_TARGET_CORE_ID, 'field-zone-b-trolley') === id.trolleyBFinalService,
        'Run 1: the unrelated trolley explicitly services the second target');
    check(atPosition(play, DOWNSTREAM_PARTICIPANT_CORE_ID, expectedTrolleyB),
        'the trolley commits at Zone B without resetting Mark III position');
    check(atPosition(play, DRAWPLAYER_CORE_ID, expectedMarkA),
        'switching participant preserves Mark III World position at Zone A');
    check(play.manaic.getLastImpulse()?.impulse?.kind === FIELD_SERVICE_ZONE_B_KIND,
        'Zone B service reaches ordinary Manaic receivers with its own meaning');
    finishCurrentPerformance(play);
    check(play.moveNetwork.getOutgoingMoves().length === 0,
        'Run 1 finishes as a bounded two-zone playthrough');
    check(play.presentation.getActiveMotion(ALIGNMENT_FIXTURE_LIGHT_ID, 'ambient')?.clip?.id
        === 'field-service-zone-a-remote-ack',
    'later Zone B service leaves a restrained visible acknowledgement in Zone A');
    check(JSON.stringify(api.serializeCurrent()) === beforePlay,
        'Run 1 positions, playheads, selection and service responses remain runtime-only');

    // Run 2: trolley → B → Mark III → A.
    play = await freshPlay(api, doc, win);
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'field-trolley-b') === id.trolleyBFirstTravel,
        'Run 2: the trolley may legitimately be chosen first for Zone B');
    finishCurrentPerformance(play);
    check(chooseRole(play, DOWNSTREAM_TARGET_LENS_ID, 'field-zone-b-trolley') === id.trolleyBFirstService,
        'Run 2: Zone B accepts the trolley sensor service as an explicit action');
    finishCurrentPerformance(play);
    check(chooseRole(play, DRAWPLAYER_CORE_ID, 'field-mark-a') === id.markASecondTravel,
        'Run 2: control switches from the serviced trolley to Mark III');
    finishCurrentPerformance(play);
    check(chooseRole(play, `${ALIGNMENT_FIXTURE_ID}--left-jaw`, 'field-zone-a-mark') === id.markAFinalService,
        'Run 2: Mark III completes the independent Zone A work second');
    check(atPosition(play, DOWNSTREAM_PARTICIPANT_CORE_ID, expectedTrolleyB)
        && atPosition(play, DRAWPLAYER_CORE_ID, expectedMarkA),
    'Run 2 preserves both participants at their accumulated spatial truths');
    finishCurrentPerformance(play);
    check(play.moveNetwork.getOutgoingMoves().length === 0,
        'the reverse service ordering reaches the same clean bounded end');

    // Alternate participant/destination pairing: Mark III → B → trolley → A.
    play = await freshPlay(api, doc, win);
    check(chooseRole(play, DRAWPLAYER_CORE_ID, 'field-mark-b') === id.markBFirstTravel,
        'alternate pairing: Mark III may be explicitly chosen for the remote Zone B role');
    finishCurrentPerformance(play);
    check(chooseRole(play, DOWNSTREAM_TARGET_CORE_ID, 'field-zone-b-mark') === id.markBFirstService,
        'Mark III performs the relay\'s distinct manual trim rather than the trolley sensor action');
    check(play.presentation.getActiveMotion(DOWNSTREAM_TARGET_CORE_ID, 'ambient')?.clip?.id
        === SERVICES_CLIP('mark-b'),
    'Zone B uses the Mark-specific restrained mechanical response');
    finishCurrentPerformance(play);
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'field-trolley-a') === id.trolleyASecondTravel,
        'the ordinary trolley may then be explicitly chosen for Zone A');
    finishCurrentPerformance(play);
    check(chooseRole(play, ALIGNMENT_FIXTURE_LIGHT_ID, 'field-zone-a-trolley') === id.trolleyAFinalService,
        'the trolley performs Zone A\'s distinct sensor calibration role');
    check(play.presentation.getActiveMotion(ALIGNMENT_FIXTURE_LIGHT_ID, 'ambient')?.clip?.id
        === SERVICES_CLIP('trolley-a'),
    'Zone A uses the trolley-specific sensor response through ordinary Motion');
    check(atPosition(play, DRAWPLAYER_CORE_ID, expectedMarkB)
        && atPosition(play, DOWNSTREAM_PARTICIPANT_CORE_ID, expectedTrolleyA),
    'alternate roles accumulate both participants at their independently authored destinations');
    finishCurrentPerformance(play);
    check(play.moveNetwork.getOutgoingMoves().length === 0,
        'the alternate participant/destination pairing is bounded and deterministic');

    // Run 3: start A → interrupt → switch → B → return A.
    play = await freshPlay(api, doc, win);
    check(chooseRole(play, DRAWPLAYER_CORE_ID, 'field-mark-a') === id.markAFirstTravel,
        'Run 3: Mark III begins the Zone A journey');
    setProgress(play, 0.46);
    const markBeforeSwitch = play.presentation.getState(play.world.getEntity(DRAWPLAYER_CORE_ID), win.performance.now()).offsetX;
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'field-trolley-b') === id.trolleyBDetourTravel,
        'Run 3: an active journey is replaced by the authored Zone B trolley detour');
    const interruptedMark = position(play, DRAWPLAYER_CORE_ID);
    const pausedMark = play.presentation.getActiveMotion(DRAWPLAYER_CORE_ID, 'transient');
    check(interruptedMark.x > authoredMark.x + 25
        && interruptedMark.x < expectedMarkA.x - 25,
    'switching commits truthful partial Mark III translation instead of resetting or teleporting');
    check(pausedMark?.paused === true,
        'the exact Mark III travel playhead remains paused per entity while the trolley acts');
    finishCurrentPerformance(play);
    check(chooseRole(play, DOWNSTREAM_TARGET_CORE_ID, 'field-zone-b-trolley') === id.trolleyBDetourService,
        'Run 3: the trolley performs genuine Zone B work while Mark III waits');
    finishCurrentPerformance(play);
    check(chooseRole(play, DRAWPLAYER_CORE_ID, 'field-mark-a') === id.markAResume,
        'Run 3: returning to Mark III resumes the original journey rather than restarting it');
    const resumedMark = play.presentation.getActiveMotion(DRAWPLAYER_CORE_ID, 'transient');
    check(resumedMark?.clip?.id === pausedMark?.clip?.id && resumedMark?.paused === false,
        'return uses the same authored Motion clip and releases the preserved paused playhead');
    finishCurrentPerformance(play);
    check(chooseRole(play, ALIGNMENT_FIXTURE_LIGHT_ID, 'field-zone-a-mark') === id.markAFinalService,
        'Run 3: Mark III can finish the originally chosen Zone A service after abandonment');
    check(atPosition(play, DRAWPLAYER_CORE_ID, expectedMarkA)
        && atPosition(play, DOWNSTREAM_PARTICIPANT_CORE_ID, expectedTrolleyB),
    'partial commit plus resume accumulates to the exact final positions for both participants');
    finishCurrentPerformance(play);
    check(play.moveNetwork.history.some((entry) => entry.type === 'move.accepted'
        && entry.moveId === id.trolleyBDetourTravel && entry.quality === 'workable'),
    'Move provenance records the participant switch as a truthful workable replacement');
    check(play.spatial.getRecent(24).some((entry) => entry.type === 'spatial.committed'
        && entry.entities?.some((item) => item.entityId === DRAWPLAYER_CORE_ID)),
    'Spatial Commit provenance records the interrupted Mark III truth');

    // Run 4: invalid requests, repeated switching, recovery and completion.
    play = await freshPlay(api, doc, win);
    check(chooseRole(play, DRAWPLAYER_CORE_ID, 'field-mark-a') === id.markAFirstTravel,
        'Run 4 starts from a clean deterministic idle state');
    const beforeInvalid = play.moveNetwork.currentMoveId;
    chooseRole(play, DRAWPLAYER_CORE_ID, 'field-mark-b');
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'field-trolley-a');
    check(play.moveNetwork.currentMoveId === beforeInvalid,
        'invalid destination and participant switches cannot corrupt the active Move');
    check(play.moveInteraction.history.filter((entry) => entry.type === 'direct-control.rejected').length >= 2,
        'invalid direct choices are explicitly rejected and inspectable');
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'field-trolley-b') === id.trolleyBDetourTravel,
        'the valid bounded switch remains responsive after repeated invalid input');
    chooseRole(play, DRAWPLAYER_CORE_ID, 'field-mark-a');
    check(play.moveNetwork.currentMoveId === id.trolleyBDetourTravel,
        'premature return is rejected without moving or restarting either participant');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_TARGET_CORE_ID, 'field-zone-b-trolley');
    finishCurrentPerformance(play);
    chooseRole(play, DRAWPLAYER_CORE_ID, 'field-mark-a');
    finishCurrentPerformance(play);
    chooseRole(play, ALIGNMENT_FIXTURE_LIGHT_ID, 'field-zone-a-mark');
    finishCurrentPerformance(play);
    check(play.moveNetwork.currentMoveId === id.markAFinalService
        && play.moveNetwork.getOutgoingMoves().length === 0,
    'Run 4 recovers from invalid and rapid switching to the same deterministic finish');
    check(play.moveInteraction.history.length <= 24 && play.moveNetwork.history.length <= 24
        && play.scene.getRecentEvents(99).length <= 24 && play.spatial.getRecent(99).length <= 24,
    'input, Move, Scene and spatial inspection histories remain bounded');
    check(play.observation.getRecent(24).some((entry) => entry.category === 'input' && entry.type === 'press')
        && play.moveInteraction.history.some((entry) => entry.type === 'direct-control.accepted')
        && play.scene.getRecentEvents(24).some((entry) => entry.event === SERVICES_EVENT('mark-a')),
    'physical input → direct Interaction → Move → Scene service provenance remains inspectable');
    check(JSON.stringify(api.serializeCurrent()) === beforePlay,
        'all four playthroughs leave authored MapData byte-identical during PLAY');

    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'STOP restores the complete authored two-zone world byte-identically');
    play = await freshPlay(api, doc, win);
    check(play.moveNetwork.currentMoveId === 'idle'
        && play.moveInteraction.history.every((entry) => entry.type === 'direct-control.started')
        && play.spatial.getRecent(99).length === 0,
    'restart contains no stale participant, service, interrupted playhead or committed runtime position');
    check(atPosition(play, DRAWPLAYER_CORE_ID, authoredMark)
        && atPosition(play, DOWNSTREAM_PARTICIPANT_CORE_ID, authoredTrolley),
    'restart restores both ordinary participants to authored starting positions');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'repeated PLAY/STOP preserves the saved field-service creation exactly');

    if (persist) api.saveToLocalStorage();
    else iframe.remove();
    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__twoZoneFieldService = { map, frame: iframe };
}

// Kept as tiny lookups so assertions name the authored semantic identities
// rather than duplicating private implementation objects from the seed.
function SERVICES_CLIP(key) {
    return {
        'mark-a': 'field-service-zone-a-manual-alignment',
        'trolley-a': 'field-service-zone-a-sensor-calibration',
        'mark-b': 'field-service-zone-b-manual-trim',
        'trolley-b': 'field-service-zone-b-sensor-calibration',
    }[key];
}
function SERVICES_EVENT(key) { return `field-service.${key.replace('-', '.')}.service`; }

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
