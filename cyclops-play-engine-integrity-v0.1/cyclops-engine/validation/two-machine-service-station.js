import {
    createTwoMachineServiceStationMapData,
    TWO_MACHINE_SCENE_ID,
    TWO_MACHINE_NETWORK_ID,
    SERVICE_MACHINE_A_FRAME_ID,
    SERVICE_MACHINE_A_LIFT_ID,
    SERVICE_MACHINE_B_FRAME_ID,
    SERVICE_MACHINE_B_FIXTURE_ID,
    TWO_MACHINE_POSITIONS,
    TWO_MACHINE_CLIPS,
    TWO_MACHINE_MOVE_IDS,
    TWO_MACHINE_PRESSURE,
    TWO_MACHINE_AUTHORING_DELTA,
} from '../src/content/seed/twoMachineServiceStationVignette.js?v=two-machine-service-station-v1-1';
import {
    ROTARY_DIVERTER_ARM_ID,
    ROTARY_DIVERTER_CARRIER_ID,
    ROTARY_DIVERTER_ANGLE_A,
    ROTARY_DIVERTER_ANGLE_B,
    ROTARY_DIVERTER_POSITIONS,
    ROTARY_DIVERTER_CLIPS,
    ROTARY_DIVERTER_MOVE_IDS,
    DRAWPLAYER_COMPOUND_ID,
} from '../src/content/seed/rotaryWorkshopDiverterVignette.js?v=rotary-workshop-diverter-v1-1';
import '../src/content/entities.js?v=two-machine-service-station-v1-1';
import '../src/content/drawplayerMarkI.js?v=drawplayer-mark-i-1';
import { serializeWorld } from '../src/content/MapSerializer.js?v=two-machine-service-station-v1-1';

const resultEl = document.getElementById('result');
const lines = [];
let checks = 0;
let failures = 0;
const check = (condition, message) => {
    checks++;
    lines.push(`${condition ? '[PASS]' : '[FAIL]'} ${message}`);
    if (!condition) failures++;
};
const near = (a, b, epsilon = 0.001) => Math.abs(a - b) <= epsilon;
const samePosition = (a, b, epsilon = 0.001) => near(a.x, b.x, epsilon) && near(a.y, b.y, epsilon);
const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
const frame = (win) => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    win.requestAnimationFrame(finish);
    win.setTimeout(finish, 60);
});

async function bootMap() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?two-machine-service-station-v1=${Date.now()}`;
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
function tick(play) {
    const now = play.canvas.ownerDocument.defaultView.performance.now();
    play.engine.update(1 / 60);
    play.spatial.update(now);
    play.presentation.update(now);
    play.moveNetwork.update(now);
    play.moveInteraction.update(true);
    play.manaic.update(now);
    play.light.update(now);
    play.particles.update(now);
    play.reflection.update(now);
    play.scene.update(now);
}
function finishCurrent(play) {
    const now = play.canvas.ownerDocument.defaultView.performance.now();
    for (const slots of play.presentation._motion.values()) {
        for (const entry of Object.values(slots)) {
            if (!entry?.clip?.loop && !Number.isFinite(entry.pausedAtMs)) entry.startedAt = now - entry.clip.duration - 4;
        }
    }
    tick(play);
}
function setProgress(play, clipId, fraction) {
    const now = play.canvas.ownerDocument.defaultView.performance.now();
    let found = 0;
    for (const slots of play.presentation._motion.values()) {
        for (const entry of Object.values(slots)) {
            if (entry?.clip?.id !== clipId || entry.clip.loop || Number.isFinite(entry.pausedAtMs)) continue;
            entry.startedAt = now - entry.clip.duration * fraction;
            found++;
        }
    }
    tick(play);
    return found;
}
const entity = (play, id) => play.world.getEntity(id);
const position = (play, id) => ({ ...entity(play, id).position });
const orientation = (play, id) => entity(play, id).orientation ?? 0;
const presented = (play, id) => {
    const target = entity(play, id);
    return play.presentation.getState(target, play.canvas.ownerDocument.defaultView.performance.now());
};
const presentedPosition = (play, id) => {
    const target = entity(play, id);
    const state = presented(play, id);
    return { x: target.position.x + (state.offsetX ?? 0), y: target.position.y + (state.offsetY ?? 0) };
};
const request = (play, moveId) => {
    const response = play.moveNetwork.requestMove(moveId, { cause: 'two-machine-service-station-validation' });
    tick(play);
    return response;
};
const outgoing = (play, moveId) => play.moveNetwork.getOutgoingMoves().find((entry) => entry.move?.id === moveId);
const available = (play, moveId) => outgoing(play, moveId)?.available === true;
const servicePair = (play) => ({
    a: available(play, TWO_MACHINE_MOVE_IDS.serviceA),
    b: available(play, TWO_MACHINE_MOVE_IDS.serviceB),
});

async function freshPlay(api, doc, win) {
    if (api.playMode.active) stopPlay(doc);
    await frame(win);
    startPlay(doc);
    await frame(win);
    tick(api.playMode);
    return api.playMode;
}
async function loadSnapshot(api, doc, win, bytes) {
    if (api.playMode.active) stopPlay(doc);
    await frame(win);
    api.loadMap(JSON.parse(bytes));
    await frame(win);
    const exact = JSON.stringify(api.serializeCurrent()) === bytes;
    const play = await freshPlay(api, doc, win);
    return { play, exact };
}
const discoverRole = (play, targetId, roleId) => play.engine.interactionSystem
    .discover(play.player, entity(play, targetId), play.world)
    .find((entry) => entry.id === `move-control:${roleId}`);
function submitCached(play, targetId, discovered) {
    const beforeMove = play.moveNetwork.currentMoveId;
    const beforeRejected = play.moveInteraction.history.filter((entry) => entry.type === 'direct-control.rejected').length;
    play.engine.intentSystem.setIntent(play.player.id, {
        type: 'interact', targetId, interactionId: discovered.id,
    });
    tick(play);
    return {
        rejected: play.moveInteraction.history.filter((entry) => entry.type === 'direct-control.rejected').length > beforeRejected,
        stableMove: play.moveNetwork.currentMoveId === beforeMove,
        action: play.engine.actionSystem.getCurrentAction(play.player.id),
    };
}

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const markII = await fetch('../src/content/seed/drawplayer-mark-ii.map.json').then((response) => response.json());
    const map = createTwoMachineServiceStationMapData(markII);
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
        `two-machine station survives author → save → reload byte-identically [${authoredBytes.length} bytes]`);
    check(map.sceneId === TWO_MACHINE_SCENE_ID && map.sceneDefinition.id === TWO_MACHINE_SCENE_ID
        && map.moveNetworkDefinition.id === TWO_MACHINE_NETWORK_ID,
    'one authored Scene and Move Network conduct the complete causal chain');
    check(map.entities.length === 27 && map.compounds.length === 1
        && map.compounds[0].id === DRAWPLAYER_COMPOUND_ID,
    'the station contains Mark III, the proven five-part diverter and four ordinary machine parts');
    check([SERVICE_MACHINE_A_FRAME_ID, SERVICE_MACHINE_A_LIFT_ID, SERVICE_MACHINE_B_FRAME_ID, SERVICE_MACHINE_B_FIXTURE_ID]
        .every((id) => map.entities.some((entry) => entry.id === id)),
    'both service machines are ordinary inspectable authored entities');
    check(map.motionClips.length === 12 && map.sceneDefinition.bindings.length === 31,
        'the creation reuses ten diverter clips/bindings and adds only two physical performances with eight bindings');
    check(map.moveNetworkDefinition.moves.length === 31 && map.moveNetworkDefinition.links.length === 92
        && map.moveNetworkDefinition.routes.length === 2 && map.moveNetworkDefinition.directControl.roles.length === 6,
    'finite authoring extends the proven graph to 31 Moves, 92 links, two routes and six roles');
    check(Object.entries(TWO_MACHINE_AUTHORING_DELTA).every(([key, value]) => ({
        entities: 4, compounds: 0, clips: 2, sceneBindings: 8, sceneEvents: 8,
        moves: 8, links: 22, routes: 0, roles: 2,
    })[key] === value),
    'reported authoring delta exactly matches the small downstream composition');
    const text = JSON.stringify(map);
    check(!/currentStation|serviceStage|workflowStep|carrierAtA|carrierAtB|selectedMachine|completionFlag/.test(text),
        'MapData contains no workflow, station, arrival, selection or completion state');
    check(!/reservation|occupancy|transaction|capabilitySystem|dependencyGraph|dynamicRouting/.test(text),
        'MapData contains no reservation, occupancy, transaction, capability, dependency or dynamic-route layer');
    const serviceALinks = map.moveNetworkDefinition.links.filter((link) => link.to === TWO_MACHINE_MOVE_IDS.serviceA);
    const serviceBLinks = map.moveNetworkDefinition.links.filter((link) => link.to === TWO_MACHINE_MOVE_IDS.serviceB);
    check(serviceALinks.length === 3 && serviceALinks.every((link) => link.requiresEntityPositions
        ?.some((entry) => entry.entityId === ROTARY_DIVERTER_CARRIER_ID
            && samePosition(entry.position, ROTARY_DIVERTER_POSITIONS.receiverA))),
    'every Machine A service link reads current carrier arrival at A');
    check(serviceBLinks.length === 3 && serviceBLinks.every((link) => link.requiresEntityPositions
        ?.some((entry) => entry.entityId === ROTARY_DIVERTER_CARRIER_ID
            && samePosition(entry.position, ROTARY_DIVERTER_POSITIONS.receiverB))),
    'every Machine B service link reads current carrier arrival at B');
    check(serviceALinks.every((link) => !link.requiresEntityOrientations)
        && serviceBLinks.every((link) => link.requiresEntityOrientations?.every((entry) => entry.entityId === SERVICE_MACHINE_B_FIXTURE_ID)),
    'downstream service authority never reads upstream diverter orientation');
    check(TWO_MACHINE_CLIPS.serviceA.tracks.some((entry) => entry.property === 'offsetY')
        && !TWO_MACHINE_CLIPS.serviceA.tracks.some((entry) => entry.property === 'rotation')
        && TWO_MACHINE_CLIPS.serviceB.tracks.some((entry) => entry.property === 'rotation')
        && !TWO_MACHINE_CLIPS.serviceB.tracks.some((entry) => entry.property === 'offsetY'),
    'Machine A translation and Machine B orientation are materially different physical functions');

    let play = await freshPlay(api, doc, win);
    const authoredBeginningBytes = authoredBytes;
    const carrierStart = position(play, ROTARY_DIVERTER_CARRIER_ID);
    const liftStart = position(play, SERVICE_MACHINE_A_LIFT_ID);
    const fixtureStart = orientation(play, SERVICE_MACHINE_B_FIXTURE_ID);
    check(samePosition(carrierStart, ROTARY_DIVERTER_POSITIONS.carrierStart)
        && samePosition(liftStart, TWO_MACHINE_POSITIONS.machineALift) && near(fixtureStart, 0),
    'authored beginning contains carrier start, lowered lift and unrotated fixture');
    check(!servicePair(play).a && !servicePair(play).b,
        'neither local service exists before physical arrival');
    check(!request(play, TWO_MACHINE_MOVE_IDS.serviceA).accepted
        && !request(play, TWO_MACHINE_MOVE_IDS.serviceB).accepted,
    'direct pre-arrival A and B requests both reject before Action/Motion');
    const angleASelectedBytes = JSON.stringify(serializeWorld(play.world));

    check(request(play, ROTARY_DIVERTER_MOVE_IDS.routeA).accepted,
        'ANGLE A selects and begins only the proven physical route A');
    check(setProgress(play, ROTARY_DIVERTER_CLIPS.carrierToA.id, 0.46) === 1,
        'carrier reaches a genuine mid-route A playhead');
    check(samePosition(position(play, ROTARY_DIVERTER_CARRIER_ID), carrierStart)
        && !samePosition(presentedPosition(play, ROTARY_DIVERTER_CARRIER_ID), carrierStart),
    'mid-route A pixels move while authoritative carrier World position remains departure');
    check(!servicePair(play).a && !servicePair(play).b
        && !request(play, TWO_MACHINE_MOVE_IDS.serviceA).accepted,
    'mid-route A cannot skip physical arrival to authorize service');
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.routeAInterrupt).accepted,
        'route A interrupts through the established Spatial Commit path');
    const midCarrierA = position(play, ROTARY_DIVERTER_CARRIER_ID);
    const midRouteABytes = JSON.stringify(serializeWorld(play.world));
    check(midCarrierA.x > carrierStart.x && midCarrierA.x < ROTARY_DIVERTER_POSITIONS.receiverA.x
        && play.presentation.getActiveMotion(ROTARY_DIVERTER_CARRIER_ID, 'transient')?.paused === true,
    'route A interruption commits only its sampled carrier position and real paused playhead');
    check(!servicePair(play).a && !servicePair(play).b,
        'committed mid-route carrier position still authorizes neither machine');
    const routeAPausedAt = play.presentation.getActiveMotion(ROTARY_DIVERTER_CARRIER_ID, 'transient').timeMs;
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.routeAResume).accepted
        && near(play.presentation.getActiveMotion(ROTARY_DIVERTER_CARRIER_ID, 'transient').timeMs, routeAPausedAt, 24),
    'route A resumes its real interrupted playhead');
    finishCurrent(play);
    check(samePosition(presentedPosition(play, ROTARY_DIVERTER_CARRIER_ID), ROTARY_DIVERTER_POSITIONS.receiverA, 0.02)
        && samePosition(position(play, ROTARY_DIVERTER_CARRIER_ID), midCarrierA, 0.02)
        && !servicePair(play).a,
    'receiver-A pixels remain non-authoritative immediately before arrival commit');
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.routeACommit).accepted,
        'one explicit Spatial Commit establishes genuine receiver-A arrival');
    check(samePosition(position(play, ROTARY_DIVERTER_CARRIER_ID), ROTARY_DIVERTER_POSITIONS.receiverA, 0.02)
        && servicePair(play).a && !servicePair(play).b,
    'committed arrival A exposes only local Machine A service');
    const arrivedABytes = JSON.stringify(serializeWorld(play.world));
    check(!request(play, TWO_MACHINE_MOVE_IDS.serviceB).accepted,
        'wrong-station Machine B service rejects while carrier is physically at A');
    const cachedA = discoverRole(play, SERVICE_MACHINE_A_FRAME_ID, 'two-machine-service-a');
    check(cachedA?.available === true, 'Machine A service interaction is genuinely discoverable after arrival A');

    check(request(play, ROTARY_DIVERTER_MOVE_IDS.rotateB).accepted,
        'upstream diverter may change after arrival A through ordinary Motion');
    finishCurrent(play);
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.rotateBCommit).accepted
        && near(orientation(play, ROTARY_DIVERTER_ARM_ID), ROTARY_DIVERTER_ANGLE_B, 0.000001),
    'upstream angle B becomes current World truth while carrier stays at A');
    check(servicePair(play).a && !servicePair(play).b,
        'Machine A service remains authorized by arrival A despite changed upstream selection');

    check(request(play, TWO_MACHINE_MOVE_IDS.serviceA).accepted,
        'explicit Machine A operation begins the ordinary lift performance');
    const serviceAMotion = play.presentation.getActiveMotion(SERVICE_MACHINE_A_LIFT_ID, 'transient');
    const serviceAClipId = serviceAMotion?.clip?.id;
    const rejectedUpstreamA = request(play, ROTARY_DIVERTER_MOVE_IDS.rotateA);
    check(!rejectedUpstreamA.accepted
        && play.moveNetwork.currentMoveId === TWO_MACHINE_MOVE_IDS.serviceA
        && play.presentation.getActiveMotion(SERVICE_MACHINE_A_LIFT_ID, 'transient')?.clip?.id === serviceAClipId
        && !play.presentation.getActiveMotion(SERVICE_MACHINE_A_LIFT_ID, 'transient')?.paused,
        'upstream change during accepted A service rejects without disturbing its Motion');
    check(setProgress(play, TWO_MACHINE_CLIPS.serviceA.id, 0.44) === 1,
        'Machine A reaches a meaningful partial lift playhead');
    check(position(play, SERVICE_MACHINE_A_LIFT_ID).y === liftStart.y
        && presentedPosition(play, SERVICE_MACHINE_A_LIFT_ID).y < liftStart.y,
    'partial lift pixels do not mutate World before explicit commit');
    check(request(play, TWO_MACHINE_MOVE_IDS.serviceAInterrupt).accepted,
        'Machine A operation interrupts through ordinary Spatial Commit');
    const partialLift = position(play, SERVICE_MACHINE_A_LIFT_ID);
    const serviceAPartialBytes = JSON.stringify(serializeWorld(play.world));
    const serviceAPausedAt = play.presentation.getActiveMotion(SERVICE_MACHINE_A_LIFT_ID, 'transient').timeMs;
    check(partialLift.y < liftStart.y && partialLift.y > TWO_MACHINE_POSITIONS.machineALiftRaised.y
        && play.presentation.getActiveMotion(SERVICE_MACHINE_A_LIFT_ID, 'transient')?.paused === true,
    'A interruption commits truthful partial lift position and pauses the real playhead');
    check(request(play, TWO_MACHINE_MOVE_IDS.serviceAResume).accepted
        && near(play.presentation.getActiveMotion(SERVICE_MACHINE_A_LIFT_ID, 'transient').timeMs, serviceAPausedAt, 24),
    'Machine A resumes its existing service playhead');
    finishCurrent(play);
    check(samePosition(presentedPosition(play, SERVICE_MACHINE_A_LIFT_ID), TWO_MACHINE_POSITIONS.machineALiftRaised, 0.02)
        && !samePosition(position(play, SERVICE_MACHINE_A_LIFT_ID), TWO_MACHINE_POSITIONS.machineALiftRaised, 0.02),
    'raised lift pixels remain presentation until final service commit');
    check(request(play, TWO_MACHINE_MOVE_IDS.serviceACommit).accepted
        && samePosition(position(play, SERVICE_MACHINE_A_LIFT_ID), TWO_MACHINE_POSITIONS.machineALiftRaised, 0.02),
    'Machine A commits a genuine raised World position consequence');
    const serviceACompletedBytes = JSON.stringify(serializeWorld(play.world));
    check(!servicePair(play).a && !servicePair(play).b,
        'completed physical lift configuration does not expose repeat or wrong-station service');
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.returnA).accepted,
        'carrier departure from A begins through the existing ordinary return Move');
    finishCurrent(play);
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.returnACommit).accepted
        && samePosition(position(play, ROTARY_DIVERTER_CARRIER_ID), carrierStart, 0.02),
    'carrier leaves A and commits exact workshop-start position');
    check(!servicePair(play).a && !servicePair(play).b,
        'departure withdraws local service authority with no historical station state');
    const staleA = submitCached(play, SERVICE_MACHINE_A_FRAME_ID, cachedA);
    check(staleA.rejected && staleA.stableMove && !staleA.action,
        'cached Machine A service revalidates current carrier position and rejects before Action');
    const aProvenancePresent = play.moveNetwork.history.some((entry) => entry.moveId === ROTARY_DIVERTER_MOVE_IDS.routeACommit)
        && play.moveNetwork.history.some((entry) => entry.moveId === TWO_MACHINE_MOVE_IDS.serviceACommit);
    const angleBSelectedBytes = JSON.stringify(serializeWorld(play.world));

    check(request(play, ROTARY_DIVERTER_MOVE_IDS.routeB).accepted,
        'current physical ANGLE B begins the distinct carrier route B');
    check(setProgress(play, ROTARY_DIVERTER_CLIPS.carrierToB.id, 0.48) === 1,
        'carrier reaches a genuine mid-route B playhead');
    check(!servicePair(play).a && !servicePair(play).b
        && !request(play, TWO_MACHINE_MOVE_IDS.serviceB).accepted,
    'mid-route B cannot prematurely authorize local service');
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.routeBInterrupt).accepted,
        'route B interruption uses the same established Spatial Commit semantics');
    const routeBPausedAt = play.presentation.getActiveMotion(ROTARY_DIVERTER_CARRIER_ID, 'transient').timeMs;
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.routeBResume).accepted
        && near(play.presentation.getActiveMotion(ROTARY_DIVERTER_CARRIER_ID, 'transient').timeMs, routeBPausedAt, 24),
    'route B resumes its real interrupted playhead');
    finishCurrent(play);
    check(!servicePair(play).b, 'receiver-B pixels are insufficient before Spatial Commit');
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.routeBCommit).accepted
        && samePosition(position(play, ROTARY_DIVERTER_CARRIER_ID), ROTARY_DIVERTER_POSITIONS.receiverB, 0.02),
    'route B commits physical carrier arrival at Machine B');
    check(!servicePair(play).a && servicePair(play).b,
        'committed arrival B exposes only Machine B service');
    const arrivedBBytes = JSON.stringify(serializeWorld(play.world));
    check(!request(play, TWO_MACHINE_MOVE_IDS.serviceA).accepted,
        'wrong-station Machine A service rejects while carrier is physically at B');
    const cachedB = discoverRole(play, SERVICE_MACHINE_B_FRAME_ID, 'two-machine-service-b');
    check(cachedB?.available === true, 'Machine B service interaction is genuinely discoverable after arrival B');

    check(request(play, ROTARY_DIVERTER_MOVE_IDS.rotateA).accepted,
        'upstream diverter may change after arrival B');
    finishCurrent(play);
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.rotateACommit).accepted
        && near(orientation(play, ROTARY_DIVERTER_ARM_ID), ROTARY_DIVERTER_ANGLE_A, 0.000001),
    'upstream angle A commits while carrier remains physically at B');
    check(!servicePair(play).a && servicePair(play).b,
        'Machine B remains authorized by arrival B independently of upstream selection');

    check(request(play, TWO_MACHINE_MOVE_IDS.serviceB).accepted,
        'explicit Machine B operation begins its different rotary performance');
    const serviceBMotion = play.presentation.getActiveMotion(SERVICE_MACHINE_B_FIXTURE_ID, 'transient');
    const serviceBClipId = serviceBMotion?.clip?.id;
    const rejectedUpstreamB = request(play, ROTARY_DIVERTER_MOVE_IDS.rotateB);
    check(!rejectedUpstreamB.accepted
        && play.moveNetwork.currentMoveId === TWO_MACHINE_MOVE_IDS.serviceB
        && play.presentation.getActiveMotion(SERVICE_MACHINE_B_FIXTURE_ID, 'transient')?.clip?.id === serviceBClipId
        && !play.presentation.getActiveMotion(SERVICE_MACHINE_B_FIXTURE_ID, 'transient')?.paused,
        'upstream change during accepted B service rejects without disturbing its Motion');
    check(setProgress(play, TWO_MACHINE_CLIPS.serviceB.id, 0.51) === 1,
        'Machine B reaches a meaningful partial rotary playhead');
    check(near(orientation(play, SERVICE_MACHINE_B_FIXTURE_ID), 0, 0.000001)
        && presented(play, SERVICE_MACHINE_B_FIXTURE_ID).rotation > 0.2,
    'partial fixture pixels rotate while World orientation remains unchanged');
    check(request(play, TWO_MACHINE_MOVE_IDS.serviceBInterrupt).accepted,
        'Machine B operation interrupts through orientation-aware Spatial Commit');
    const partialFixture = orientation(play, SERVICE_MACHINE_B_FIXTURE_ID);
    const serviceBPartialBytes = JSON.stringify(serializeWorld(play.world));
    const serviceBPausedAt = play.presentation.getActiveMotion(SERVICE_MACHINE_B_FIXTURE_ID, 'transient').timeMs;
    check(partialFixture > 0 && partialFixture < Math.PI / 2
        && play.presentation.getActiveMotion(SERVICE_MACHINE_B_FIXTURE_ID, 'transient')?.paused === true,
    'B interruption commits truthful partial orientation and pauses the real playhead');
    check(request(play, TWO_MACHINE_MOVE_IDS.serviceBResume).accepted
        && near(play.presentation.getActiveMotion(SERVICE_MACHINE_B_FIXTURE_ID, 'transient').timeMs, serviceBPausedAt, 24),
    'Machine B resumes its existing rotary playhead');
    finishCurrent(play);
    check(near(presented(play, SERVICE_MACHINE_B_FIXTURE_ID).rotation ?? 0, Math.PI / 2, 0.02)
        && !near(orientation(play, SERVICE_MACHINE_B_FIXTURE_ID), Math.PI / 2, 0.02),
    'rotated fixture pixels remain non-authoritative before final commit');
    check(request(play, TWO_MACHINE_MOVE_IDS.serviceBCommit).accepted
        && near(orientation(play, SERVICE_MACHINE_B_FIXTURE_ID), Math.PI / 2, 0.02),
    'Machine B commits a genuine authoritative orientation consequence');
    const serviceBCompletedBytes = JSON.stringify(serializeWorld(play.world));
    check(!servicePair(play).a && !servicePair(play).b,
        'completed rotated configuration exposes neither repeat nor wrong service');
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.returnB).accepted,
        'carrier departure from B begins through ordinary return Motion');
    finishCurrent(play);
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.returnBCommit).accepted
        && samePosition(position(play, ROTARY_DIVERTER_CARRIER_ID), carrierStart, 0.02),
    'carrier leaves B and commits exact workshop-start position');
    check(!servicePair(play).a && !servicePair(play).b,
        'departure B withdraws service with no historical authority');
    const staleB = submitCached(play, SERVICE_MACHINE_B_FRAME_ID, cachedB);
    check(staleB.rejected && staleB.stableMove && !staleB.action,
        'cached Machine B service revalidates current carrier position and rejects before Action');

    const spatialHistory = play.spatial.getRecent(99);
    const moveHistory = play.moveNetwork.history;
    const bProvenancePresent = moveHistory.some((entry) => entry.moveId === ROTARY_DIVERTER_MOVE_IDS.routeBCommit)
        && moveHistory.some((entry) => entry.moveId === TWO_MACHINE_MOVE_IDS.serviceBCommit);
    check(aProvenancePresent
        && bProvenancePresent,
    'bounded Move provenance reconstructs route A → service A → route B → service B');
    check(spatialHistory.some((entry) => entry.entities?.some((item) => item.entityId === SERVICE_MACHINE_A_LIFT_ID))
        && spatialHistory.some((entry) => entry.entities?.some((item) => item.entityId === SERVICE_MACHINE_B_FIXTURE_ID)),
    'bounded Spatial provenance contains both materially different physical consequences');
    check(moveHistory.length <= 24 && spatialHistory.length <= 24 && play.moveInteraction.history.length <= 24,
        'Move, Spatial and Interaction histories remain bounded and non-authoritative');

    stopPlay(doc); await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'STOP restores authored angle, carrier, both machines and MapData byte-identically');

    const matrix = [];
    const states = [
        ['AUTHORED_BEGINNING', authoredBeginningBytes, carrierStart, liftStart, 0, { a: false, b: false }],
        ['ANGLE_A_SELECTED', angleASelectedBytes, carrierStart, liftStart, 0, { a: false, b: false }],
        ['CARRIER_MID_A', midRouteABytes, midCarrierA, liftStart, 0, { a: false, b: false }],
        ['CARRIER_ARRIVED_A', arrivedABytes, ROTARY_DIVERTER_POSITIONS.receiverA, liftStart, 0, { a: true, b: false }],
        ['SERVICE_A_PARTIAL', serviceAPartialBytes, ROTARY_DIVERTER_POSITIONS.receiverA, partialLift, 0, { a: false, b: false }],
        ['SERVICE_A_COMPLETE', serviceACompletedBytes, ROTARY_DIVERTER_POSITIONS.receiverA, TWO_MACHINE_POSITIONS.machineALiftRaised, 0, { a: false, b: false }],
        ['ANGLE_B_SELECTED', angleBSelectedBytes, carrierStart, TWO_MACHINE_POSITIONS.machineALiftRaised, 0, { a: false, b: false }],
        ['CARRIER_ARRIVED_B', arrivedBBytes, ROTARY_DIVERTER_POSITIONS.receiverB, TWO_MACHINE_POSITIONS.machineALiftRaised, 0, { a: false, b: true }],
        ['SERVICE_B_PARTIAL', serviceBPartialBytes, ROTARY_DIVERTER_POSITIONS.receiverB, TWO_MACHINE_POSITIONS.machineALiftRaised, partialFixture, { a: false, b: false }],
        ['SERVICE_B_COMPLETE', serviceBCompletedBytes, ROTARY_DIVERTER_POSITIONS.receiverB, TWO_MACHINE_POSITIONS.machineALiftRaised, Math.PI / 2, { a: false, b: false }],
    ];
    for (const [label, bytes, expectedCarrier, expectedLift, expectedFixture, expectedServices] of states) {
        const loaded = await loadSnapshot(api, doc, win, bytes);
        const pair = servicePair(loaded.play);
        const valid = loaded.exact
            && samePosition(position(loaded.play, ROTARY_DIVERTER_CARRIER_ID), expectedCarrier, 0.02)
            && samePosition(position(loaded.play, SERVICE_MACHINE_A_LIFT_ID), expectedLift, 0.02)
            && near(orientation(loaded.play, SERVICE_MACHINE_B_FIXTURE_ID), expectedFixture, 0.02)
            && pair.a === expectedServices.a && pair.b === expectedServices.b;
        matrix.push({ label, bytes: bytes.length, exact: loaded.exact, valid, pair });
        check(valid, `${label} reload is byte-identical and re-derives service from current physical truth [${bytes.length} bytes]`);
        stopPlay(doc); await frame(win);
    }

    api.loadMap(JSON.parse(authoredBytes));
    await frame(win);
    play = await freshPlay(api, doc, win);
    check(near(orientation(play, ROTARY_DIVERTER_ARM_ID), ROTARY_DIVERTER_ANGLE_A, 0.000001)
        && samePosition(position(play, ROTARY_DIVERTER_CARRIER_ID), carrierStart)
        && samePosition(position(play, SERVICE_MACHINE_A_LIFT_ID), liftStart)
        && near(orientation(play, SERVICE_MACHINE_B_FIXTURE_ID), 0)
        && !servicePair(play).a && !servicePair(play).b,
    'fresh restart restores canonical physical beginning with no station authority');
    check(play.spatial.getRecent(99).length === 0
        && play.moveInteraction.history.every((entry) => entry.type !== 'direct-control.rejected'),
    'fresh restart retains no stale Motion, interaction, destination or spatial provenance');
    stopPlay(doc); await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'repeated PLAY/STOP restoration remains byte-identical');

    check(TWO_MACHINE_PRESSURE.physicalConsequenceChaining.startsWith('PROVEN')
        && TWO_MACHINE_PRESSURE.physicalArrivalAuthority.startsWith('PROVEN')
        && TWO_MACHINE_PRESSURE.upstreamIndependence.startsWith('PROVEN')
        && TWO_MACHINE_PRESSURE.finiteCausalDepth.startsWith('SUFFICIENT'),
    'chaining, arrival and upstream independence are proven while finite causal depth remains sufficient');
    check(Object.entries(TWO_MACHINE_PRESSURE)
        .filter(([key]) => !['physicalConsequenceChaining', 'physicalArrivalAuthority', 'upstreamIndependence', 'finiteCausalDepth'].includes(key))
        .every(([, value]) => value === 'NOT EARNED'),
    'workflow/station state, predicates, triggers, dependencies, routing, reservations, locks, transactions, occupancy and capabilities remain unearned');

    lines.push(`[OBSERVATION] ${JSON.stringify({
        authoredBytes: authoredBytes.length,
        saveReloadMatrix: matrix,
        causalAuthority: {
            routeSelection: 'diverter World orientation',
            serviceA: 'carrier World position at receiver A',
            serviceB: 'carrier World position at receiver B',
            consequenceA: 'lift World position',
            consequenceB: 'fixture World orientation',
        },
        graph: {
            entities: map.entities.length,
            compounds: map.compounds.length,
            clips: map.motionClips.length,
            bindings: map.sceneDefinition.bindings.length,
            moves: map.moveNetworkDefinition.moves.length,
            links: map.moveNetworkDefinition.links.length,
            routes: map.moveNetworkDefinition.routes.length,
            roles: map.moveNetworkDefinition.directControl.roles.length,
        },
        authoringDelta: TWO_MACHINE_AUTHORING_DELTA,
        runtimeDelta: ['src/content/entities.js (content registration only)'],
    })}`);

    if (persist) {
        api.loadMap(structuredClone(map));
        await frame(win);
        api.saveToLocalStorage();
    } else iframe.remove();

    resultEl.textContent = [...lines, `Checks: ${checks}`, `Failures: ${failures}`].join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__twoMachineStation = { map, frame: iframe };
}

run().catch((error) => {
    failures++;
    resultEl.textContent = [...lines, `[ERROR] ${error.stack ?? error.message}`, `Checks: ${checks}`, `Failures: ${failures}`].join('\n');
    resultEl.className = 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
});
