import {
    createRotaryWorkshopDiverterMapData,
    ROTARY_DIVERTER_SCENE_ID,
    ROTARY_DIVERTER_NETWORK_ID,
    ROTARY_DIVERTER_ROUTE_A_ID,
    ROTARY_DIVERTER_ROUTE_B_ID,
    ROTARY_DIVERTER_ARM_ID,
    ROTARY_DIVERTER_RECEIVER_A_ID,
    ROTARY_DIVERTER_RECEIVER_B_ID,
    ROTARY_DIVERTER_CARRIER_ID,
    ROTARY_DIVERTER_ANGLE_A,
    ROTARY_DIVERTER_ANGLE_B,
    ROTARY_DIVERTER_TOLERANCE,
    ROTARY_DIVERTER_POSITIONS,
    ROTARY_DIVERTER_CLIPS,
    ROTARY_DIVERTER_MOVE_IDS,
    ROTARY_DIVERTER_PRESSURE,
    ROTARY_DIVERTER_AUTHORING_DELTA,
    DRAWPLAYER_COMPOUND_ID,
    DRAWPLAYER_CORE_ID,
} from '../src/content/seed/rotaryWorkshopDiverterVignette.js?v=1';
import '../src/content/entities.js?v=rotary-workshop-diverter-v1-1';
import '../src/content/drawplayerMarkI.js?v=drawplayer-mark-i-1';
import { serializeWorld } from '../src/content/MapSerializer.js?v=rotary-workshop-diverter-v1-1';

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
const sameAngle = (a, b, epsilon = ROTARY_DIVERTER_TOLERANCE) => Math.abs(a - b) <= epsilon;
const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
const frame = (win) => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    win.requestAnimationFrame(finish);
    win.setTimeout(finish, 60);
});

async function bootMap() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?rotary-workshop-diverter-v1=${Date.now()}`;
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
const orientation = (play) => entity(play, ROTARY_DIVERTER_ARM_ID).orientation ?? 0;
const presentedAngle = (play) => play.presentation.getState(
    entity(play, ROTARY_DIVERTER_ARM_ID),
    play.canvas.ownerDocument.defaultView.performance.now(),
).rotation ?? 0;
const presentedPosition = (play, id) => {
    const target = entity(play, id);
    const state = play.presentation.getState(target, play.canvas.ownerDocument.defaultView.performance.now());
    return { x: target.position.x + (state.offsetX ?? 0), y: target.position.y + (state.offsetY ?? 0) };
};
const request = (play, moveId) => {
    const result = play.moveNetwork.requestMove(moveId, { cause: 'rotary-diverter-validation' });
    tick(play);
    return result;
};
const outgoing = (play, moveId) => play.moveNetwork.getOutgoingMoves().find((entry) => entry.move?.id === moveId);
const available = (play, moveId) => outgoing(play, moveId)?.available === true;
const routePair = (play) => ({
    a: available(play, ROTARY_DIVERTER_MOVE_IDS.routeA),
    b: available(play, ROTARY_DIVERTER_MOVE_IDS.routeB),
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
        type: 'interact',
        targetId,
        interactionId: discovered.id,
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
    const map = createRotaryWorkshopDiverterMapData(markII);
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
        `rotary-diverter authoring survives save/reload byte-identically [${authoredBytes.length} bytes]`);
    check(map.sceneId === ROTARY_DIVERTER_SCENE_ID
        && map.sceneDefinition.id === ROTARY_DIVERTER_SCENE_ID
        && map.moveNetworkDefinition.id === ROTARY_DIVERTER_NETWORK_ID,
    'one Scene and Move Network conduct the ordinary diverter creation');
    check(map.moveNetworkDefinition.routes.length === 2
        && map.moveNetworkDefinition.routes.some((entry) => entry.id === ROTARY_DIVERTER_ROUTE_A_ID)
        && map.moveNetworkDefinition.routes.some((entry) => entry.id === ROTARY_DIVERTER_ROUTE_B_ID),
    'two finite inspectable authored routes describe the two physical consequences');
    check(map.entities.length === 23 && map.compounds.length === 1
        && map.compounds[0].id === DRAWPLAYER_COMPOUND_ID,
    'the world contains the exact Mark III body plus five ordinary diverter entities');
    check(map.motionClips.length === ROTARY_DIVERTER_AUTHORING_DELTA.clips
        && map.sceneDefinition.bindings.length === ROTARY_DIVERTER_AUTHORING_DELTA.sceneBindings,
    'authoring delta contains ten clips and twenty-three explicit Scene bindings/events');
    check(map.moveNetworkDefinition.moves.length === ROTARY_DIVERTER_AUTHORING_DELTA.moves
        && map.moveNetworkDefinition.links.length === ROTARY_DIVERTER_AUTHORING_DELTA.links
        && map.moveNetworkDefinition.directControl.roles.length === ROTARY_DIVERTER_AUTHORING_DELTA.roles,
    'authoring delta contains twenty-three Moves, seventy links and four direct roles');
    const authoredText = JSON.stringify(map);
    check(!/selectedReceiver|routeSelection|activeOutput|switchState|diverterMode|isAngleB/.test(authoredText),
        'MapData carries no duplicated mode, enum, selected output, switch or route-selection state');
    check(!/reservation|occupancy|transaction|dynamicRoute|routeOwner/.test(authoredText),
        'MapData carries no reservation, occupancy, transaction, dynamic-route or route-owner state');
    const armEntry = map.entities.find((entry) => entry.id === ROTARY_DIVERTER_ARM_ID);
    check(samePosition(armEntry.position, ROTARY_DIVERTER_POSITIONS.arm)
        && !Object.prototype.hasOwnProperty.call(armEntry, 'orientation'),
    'authored arm begins at its fixed position with implicit angle A');
    const routeLinks = map.moveNetworkDefinition.links.filter((link) => [
        ROTARY_DIVERTER_MOVE_IDS.routeA, ROTARY_DIVERTER_MOVE_IDS.routeB,
    ].includes(link.to));
    check(routeLinks.length > 0 && routeLinks.every((link) => link.requiresEntityOrientations?.length === 1),
        'every route-selection link reads the existing finite World orientation receptor');

    let play = await freshPlay(api, doc, win);
    const armStart = position(play, ROTARY_DIVERTER_ARM_ID);
    const carrierStart = position(play, ROTARY_DIVERTER_CARRIER_ID);
    check(samePosition(armStart, ROTARY_DIVERTER_POSITIONS.arm)
        && sameAngle(orientation(play), ROTARY_DIVERTER_ANGLE_A, 0.000001),
    'initial physical truth is fixed-position ANGLE A');
    check(routePair(play).a && !routePair(play).b,
        'ANGLE A exposes route A and withholds route B');
    const cachedA = discoverRole(play, ROTARY_DIVERTER_RECEIVER_A_ID, 'rotary-diverter-route-a');
    check(cachedA?.available === true, 'route A interaction is genuinely discoverable at ANGLE A');
    const wrongBStart = position(play, ROTARY_DIVERTER_CARRIER_ID);
    const wrongB = request(play, ROTARY_DIVERTER_MOVE_IDS.routeB);
    check(!wrongB.accepted && samePosition(position(play, ROTARY_DIVERTER_CARRIER_ID), wrongBStart)
        && !play.presentation.getActiveMotion(ROTARY_DIVERTER_CARRIER_ID, 'transient'),
    'wrong route B request at ANGLE A rejects with no carrier Motion or displacement');

    check(request(play, ROTARY_DIVERTER_MOVE_IDS.approach).accepted,
        'explicit human request begins Mark approach through ordinary Move semantics');
    finishCurrent(play);
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.approachCommit).accepted,
        'Mark approach commits through existing Spatial Commit');
    check(near(position(play, DRAWPLAYER_CORE_ID).x,
        map.entities.find((entry) => entry.id === DRAWPLAYER_CORE_ID).position.x + 180, 0.02)
        && samePosition(position(play, ROTARY_DIVERTER_ARM_ID), armStart),
    'Mark reaches the control while the diverter arm position remains unchanged');
    const angleABytes = JSON.stringify(serializeWorld(play.world));
    const cachedArmA = discoverRole(play, ROTARY_DIVERTER_ARM_ID, 'rotary-diverter-arm');
    check(cachedArmA?.available === true, 'Mark can genuinely discover arm operation at ANGLE A');

    check(request(play, ROTARY_DIVERTER_MOVE_IDS.rotateB).accepted,
        'Mark physically begins rotating the arm toward B');
    check(setProgress(play, ROTARY_DIVERTER_CLIPS.rotateB.id, 0.16) === 1,
        'rotation reaches a genuine early Motion playhead');
    const earlyPixels = presentedAngle(play);
    check(earlyPixels > 0.01 && sameAngle(orientation(play), ROTARY_DIVERTER_ANGLE_A, 0.000001),
        'early pixels rotate while World remains authoritatively at ANGLE A');
    const earlyWrongA = request(play, ROTARY_DIVERTER_MOVE_IDS.routeA);
    const earlyWrongB = request(play, ROTARY_DIVERTER_MOVE_IDS.routeB);
    check(!earlyWrongA.accepted && !earlyWrongB.accepted && samePosition(position(play, ROTARY_DIVERTER_CARRIER_ID), carrierStart),
        'accepted diverter rotation withholds both carrier requests while no carrier Motion begins');
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.rotateBInterrupt).accepted,
        'early diverter interruption uses the existing authored interruption link');
    const earlyAngle = orientation(play);
    check(earlyAngle > ROTARY_DIVERTER_ANGLE_A && earlyAngle < ROTARY_DIVERTER_ANGLE_B
        && play.presentation.getActiveMotion(ROTARY_DIVERTER_ARM_ID, 'transient')?.paused === true,
    'early interruption commits the sampled intermediate angle and pauses the real playhead');
    check(!routePair(play).a && !routePair(play).b,
        'committed intermediate orientation exposes neither route');
    const intermediateBytes = JSON.stringify(serializeWorld(play.world));

    check(request(play, ROTARY_DIVERTER_MOVE_IDS.rotateBResume).accepted,
        'rotation toward B resumes from the early playhead');
    check(setProgress(play, ROTARY_DIVERTER_CLIPS.rotateB.id, 0.52) === 1,
        'resumed rotation reaches an actual halfway playhead');
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.rotateBInterrupt).accepted,
        'halfway interruption remains deterministic');
    const halfwayAngle = orientation(play);
    check(halfwayAngle > earlyAngle && halfwayAngle < ROTARY_DIVERTER_ANGLE_B
        && !routePair(play).a && !routePair(play).b,
    'halfway World angle advances while mutual route withholding remains true');

    check(request(play, ROTARY_DIVERTER_MOVE_IDS.rotateBResume).accepted,
        'rotation resumes from the halfway playhead');
    check(setProgress(play, ROTARY_DIVERTER_CLIPS.rotateB.id, 0.9) === 1,
        'rotation reaches a genuine near-B playhead');
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.rotateBInterrupt).accepted,
        'near-B interruption commits only the sampled angle');
    const nearBAngle = orientation(play);
    check(nearBAngle > halfwayAngle && !sameAngle(nearBAngle, ROTARY_DIVERTER_ANGLE_B, 0.000001)
        && !routePair(play).a && !routePair(play).b,
    'visually near-B orientation grants neither route before final commit');
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.rotateBResume).accepted,
        'near-B Motion resumes from its real playhead');
    finishCurrent(play);
    check(sameAngle(presentedAngle(play), ROTARY_DIVERTER_ANGLE_B, 0.001)
        && !sameAngle(orientation(play), ROTARY_DIVERTER_ANGLE_B, 0.000001)
        && !routePair(play).a && !routePair(play).b,
    'finished B pixels remain non-authoritative immediately before Spatial Commit');
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.rotateBCommit).accepted,
        'explicit Spatial Commit makes ANGLE B authoritative');
    check(sameAngle(orientation(play), ROTARY_DIVERTER_ANGLE_B, 0.000001)
        && samePosition(position(play, ROTARY_DIVERTER_ARM_ID), armStart),
    'ANGLE B changes orientation with exact arm-position invariance');
    check(!routePair(play).a && routePair(play).b,
        'ANGLE B withholds route A and exposes route B');
    const angleBBytes = JSON.stringify(serializeWorld(play.world));
    const staleA = submitCached(play, ROTARY_DIVERTER_RECEIVER_A_ID, cachedA);
    check(staleA.rejected && staleA.stableMove && !staleA.action,
        'cached route A interaction revalidates ANGLE B and rejects before any Action');
    const cachedB = discoverRole(play, ROTARY_DIVERTER_RECEIVER_B_ID, 'rotary-diverter-route-b');
    check(cachedB?.available === true, 'route B interaction is genuinely discoverable at ANGLE B');
    const wrongA = request(play, ROTARY_DIVERTER_MOVE_IDS.routeA);
    check(!wrongA.accepted && samePosition(position(play, ROTARY_DIVERTER_CARRIER_ID), carrierStart),
        'wrong route A request at ANGLE B rejects without carrier displacement');

    check(request(play, ROTARY_DIVERTER_MOVE_IDS.rotateA).accepted,
        'Mark begins the reverse physical rotation toward A');
    check(setProgress(play, ROTARY_DIVERTER_CLIPS.rotateA.id, 0.5) === 1,
        'reverse rotation reaches a real halfway playhead');
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.rotateAInterrupt).accepted,
        'reverse interruption commits a physical intermediate angle');
    check(orientation(play) > ROTARY_DIVERTER_ANGLE_A && orientation(play) < ROTARY_DIVERTER_ANGLE_B
        && !routePair(play).a && !routePair(play).b,
    'reverse intermediate configuration also exposes neither route');
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.rotateAResume).accepted,
        'reverse rotation resumes from its real playhead');
    finishCurrent(play);
    check(!routePair(play).a && !routePair(play).b,
        'ANGLE A pixels carry no authority before the reverse commit');
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.rotateACommit).accepted
        && sameAngle(orientation(play), ROTARY_DIVERTER_ANGLE_A, 0.000001)
        && routePair(play).a && !routePair(play).b,
    'reverse commit restores exactly ANGLE A and its sole legitimate route');
    const staleB = submitCached(play, ROTARY_DIVERTER_RECEIVER_B_ID, cachedB);
    check(staleB.rejected && staleB.stableMove && !staleB.action,
        'cached route B interaction revalidates ANGLE A and rejects before any Action');

    const cachedArmDuringA = discoverRole(play, ROTARY_DIVERTER_ARM_ID, 'rotary-diverter-arm');
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.routeA).accepted,
        'ANGLE A begins a genuine carrier traversal toward receiver A');
    check(setProgress(play, ROTARY_DIVERTER_CLIPS.carrierToA.id, 0.4) === 1,
        'carrier A traversal reaches a genuine live playhead');
    const carrierAPixels = presentedPosition(play, ROTARY_DIVERTER_CARRIER_ID);
    check(!samePosition(carrierAPixels, carrierStart) && samePosition(position(play, ROTARY_DIVERTER_CARRIER_ID), carrierStart),
        'carrier A pixels move while World remains at the accepted departure position');
    const liveChangeA = submitCached(play, ROTARY_DIVERTER_ARM_ID, cachedArmDuringA);
    check(liveChangeA.rejected && liveChangeA.stableMove && !liveChangeA.action
        && sameAngle(orientation(play), ROTARY_DIVERTER_ANGLE_A, 0.000001),
    'mid-route A→B diverter change is withheld until accepted carrier movement commits');
    check(!request(play, ROTARY_DIVERTER_MOVE_IDS.rotateB).accepted,
        'direct mid-route rotate-B request also rejects through finite Move topology');
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.routeAInterrupt).accepted,
        'carrier A movement interrupts through existing Spatial Commit');
    const partialCarrierA = position(play, ROTARY_DIVERTER_CARRIER_ID);
    check(partialCarrierA.x > carrierStart.x && partialCarrierA.x < ROTARY_DIVERTER_POSITIONS.receiverA.x
        && play.presentation.getActiveMotion(ROTARY_DIVERTER_CARRIER_ID, 'transient')?.paused === true,
    'carrier A interruption commits only the sampled position and pauses the actual playhead');
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.routeAResume).accepted,
        'carrier A resumes from the interrupted playhead');
    finishCurrent(play);
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.routeACommit).accepted,
        'carrier A arrival receives one explicit Spatial Commit');
    check(samePosition(position(play, ROTARY_DIVERTER_CARRIER_ID), ROTARY_DIVERTER_POSITIONS.receiverA, 0.02)
        && sameAngle(orientation(play), ROTARY_DIVERTER_ANGLE_A, 0.000001),
    'route A produces the visible and authoritative receiver A consequence');
    const carrierABytes = JSON.stringify(serializeWorld(play.world));
    const aHistoryPresent = play.moveNetwork.history.some((entry) => entry.moveId === ROTARY_DIVERTER_MOVE_IDS.routeACommit);
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.returnA).accepted,
        'ordinary authored return begins from receiver A');
    finishCurrent(play);
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.returnACommit).accepted
        && samePosition(position(play, ROTARY_DIVERTER_CARRIER_ID), carrierStart, 0.02),
    'carrier returns from A to its exact start through existing Motion/Spatial ownership');

    check(request(play, ROTARY_DIVERTER_MOVE_IDS.rotateB).accepted,
        'arm can rotate toward B only after the accepted A traversal commits and returns');
    finishCurrent(play);
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.rotateBCommit).accepted
        && !routePair(play).a && routePair(play).b,
    'post-traversal rotation cleanly establishes ANGLE B authority');
    const cachedArmDuringB = discoverRole(play, ROTARY_DIVERTER_ARM_ID, 'rotary-diverter-arm');
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.routeB).accepted,
        'ANGLE B begins a genuine carrier traversal toward receiver B');
    check(setProgress(play, ROTARY_DIVERTER_CLIPS.carrierToB.id, 0.43) === 1,
        'carrier B traversal reaches a genuine live playhead');
    const liveChangeB = submitCached(play, ROTARY_DIVERTER_ARM_ID, cachedArmDuringB);
    check(liveChangeB.rejected && liveChangeB.stableMove && !liveChangeB.action
        && sameAngle(orientation(play), ROTARY_DIVERTER_ANGLE_B, 0.000001),
    'mid-route B→A diverter change is likewise withheld without a lock or reservation system');
    check(!request(play, ROTARY_DIVERTER_MOVE_IDS.rotateA).accepted,
        'direct mid-route rotate-A request rejects without disturbing carrier Motion');
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.routeBInterrupt).accepted,
        'carrier B movement interrupts through the same existing Spatial Commit');
    const partialCarrierB = position(play, ROTARY_DIVERTER_CARRIER_ID);
    check(partialCarrierB.y > carrierStart.y && partialCarrierB.y < ROTARY_DIVERTER_POSITIONS.receiverB.y,
        'carrier B interruption commits only its truthful sampled position');
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.routeBResume).accepted,
        'carrier B resumes from the real interrupted playhead');
    finishCurrent(play);
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.routeBCommit).accepted,
        'carrier B arrival receives one explicit Spatial Commit');
    check(samePosition(position(play, ROTARY_DIVERTER_CARRIER_ID), ROTARY_DIVERTER_POSITIONS.receiverB, 0.02)
        && sameAngle(orientation(play), ROTARY_DIVERTER_ANGLE_B, 0.000001),
    'route B produces the visible and authoritative receiver B consequence');
    const carrierBBytes = JSON.stringify(serializeWorld(play.world));
    const bHistoryPresent = play.moveNetwork.history.some((entry) => entry.moveId === ROTARY_DIVERTER_MOVE_IDS.routeBCommit);
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.returnB).accepted,
        'ordinary authored return begins from receiver B');
    finishCurrent(play);
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.returnBCommit).accepted
        && samePosition(position(play, ROTARY_DIVERTER_CARRIER_ID), carrierStart, 0.02),
    'carrier returns from B to its exact start through existing ownership');
    check(aHistoryPresent && bHistoryPresent,
        'bounded Move provenance records both real receiver consequences');

    check(request(play, ROTARY_DIVERTER_MOVE_IDS.rotateA).accepted,
        'selection-cycle setup returns B to A through ordinary Motion');
    finishCurrent(play);
    check(request(play, ROTARY_DIVERTER_MOVE_IDS.rotateACommit).accepted,
        'selection-cycle setup commits exact ANGLE A');
    const repeated = [];
    for (const [moveId, commitId, expected] of [
        [ROTARY_DIVERTER_MOVE_IDS.rotateB, ROTARY_DIVERTER_MOVE_IDS.rotateBCommit, ROTARY_DIVERTER_ANGLE_B],
        [ROTARY_DIVERTER_MOVE_IDS.rotateA, ROTARY_DIVERTER_MOVE_IDS.rotateACommit, ROTARY_DIVERTER_ANGLE_A],
        [ROTARY_DIVERTER_MOVE_IDS.rotateB, ROTARY_DIVERTER_MOVE_IDS.rotateBCommit, ROTARY_DIVERTER_ANGLE_B],
        [ROTARY_DIVERTER_MOVE_IDS.rotateA, ROTARY_DIVERTER_MOVE_IDS.rotateACommit, ROTARY_DIVERTER_ANGLE_A],
    ]) {
        const began = request(play, moveId).accepted;
        finishCurrent(play);
        const committed = request(play, commitId).accepted;
        repeated.push({ began, committed, expected, actual: orientation(play), pair: routePair(play), position: position(play, ROTARY_DIVERTER_ARM_ID) });
    }
    check(repeated.every((entry) => entry.began && entry.committed),
        'repeated A→B→A→B→A selection remains requestable and deterministic');
    check(repeated.every((entry) => sameAngle(entry.actual, entry.expected, 0.000001)
        && samePosition(entry.position, armStart, 0.000001)),
    'repeated selection accumulates no angular error or positional drift');
    check(repeated.every((entry) => entry.expected === ROTARY_DIVERTER_ANGLE_A
        ? entry.pair.a && !entry.pair.b
        : !entry.pair.a && entry.pair.b),
    'every repeated committed angle exposes exactly its one legitimate route');

    const spatialHistory = play.spatial.getRecent(99);
    const armCommits = spatialHistory.filter((record) => record.type === 'spatial.committed')
        .flatMap((record) => record.entities ?? [])
        .filter((entry) => entry.entityId === ROTARY_DIVERTER_ARM_ID && 'orientationDelta' in entry);
    check(armCommits.length >= 4 && armCommits.every((entry) => samePosition(entry.from, entry.to, 0.000001)),
        'bounded Spatial provenance records orientation commits with exactly zero position delta');
    check(armCommits.some((entry) => entry.toOrientation > entry.fromOrientation)
        && armCommits.some((entry) => entry.toOrientation < entry.fromOrientation),
    'provenance preserves both diverter rotation directions');
    check(play.moveNetwork.history.length <= 24
        && play.spatial.getRecent(99).length <= 24
        && play.moveInteraction.history.length <= 24,
    'Move, Spatial and Interaction provenance remain bounded and non-authoritative');

    stopPlay(doc); await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'STOP restores authored ANGLE A, carrier start and MapData byte-identically');

    const matrix = [];
    for (const [label, bytes, expectedAngle, expectedCarrier, expectedPair, expectedReturn] of [
        ['ANGLE_A', angleABytes, ROTARY_DIVERTER_ANGLE_A, carrierStart, { a: true, b: false }, null],
        ['INTERMEDIATE', intermediateBytes, earlyAngle, carrierStart, { a: false, b: false }, null],
        ['ANGLE_B', angleBBytes, ROTARY_DIVERTER_ANGLE_B, carrierStart, { a: false, b: true }, null],
        ['CARRIER_AT_A', carrierABytes, ROTARY_DIVERTER_ANGLE_A, ROTARY_DIVERTER_POSITIONS.receiverA, { a: false, b: false }, ROTARY_DIVERTER_MOVE_IDS.returnA],
        ['CARRIER_AT_B', carrierBBytes, ROTARY_DIVERTER_ANGLE_B, ROTARY_DIVERTER_POSITIONS.receiverB, { a: false, b: false }, ROTARY_DIVERTER_MOVE_IDS.returnB],
    ]) {
        const loaded = await loadSnapshot(api, doc, win, bytes);
        const pair = routePair(loaded.play);
        const valid = loaded.exact
            && samePosition(position(loaded.play, ROTARY_DIVERTER_ARM_ID), armStart)
            && sameAngle(orientation(loaded.play), expectedAngle, 0.000001)
            && samePosition(position(loaded.play, ROTARY_DIVERTER_CARRIER_ID), expectedCarrier, 0.02)
            && pair.a === expectedPair.a && pair.b === expectedPair.b
            && (expectedReturn ? available(loaded.play, expectedReturn) : true);
        matrix.push({ label, bytes: bytes.length, exact: loaded.exact, valid, angle: orientation(loaded.play), carrier: position(loaded.play, ROTARY_DIVERTER_CARRIER_ID), pair });
        check(valid, `${label} reload is byte-identical to itself and reconstructs current physical consequence [${bytes.length} bytes]`);
        stopPlay(doc); await frame(win);
    }

    api.loadMap(JSON.parse(authoredBytes));
    await frame(win);
    play = await freshPlay(api, doc, win);
    check(sameAngle(orientation(play), ROTARY_DIVERTER_ANGLE_A, 0.000001)
        && samePosition(position(play, ROTARY_DIVERTER_ARM_ID), armStart)
        && samePosition(position(play, ROTARY_DIVERTER_CARRIER_ID), carrierStart)
        && routePair(play).a && !routePair(play).b,
    'fresh restart restores canonical ANGLE A, carrier start and sole route A authority');
    check(play.spatial.getRecent(99).length === 0
        && play.moveInteraction.history.every((entry) => entry.type !== 'direct-control.rejected'),
    'fresh restart retains no stale spatial, interaction or destination provenance');
    const finalArmPosition = position(play, ROTARY_DIVERTER_ARM_ID);
    stopPlay(doc); await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'repeated PLAY/STOP remains byte-identical');

    check(ROTARY_DIVERTER_PRESSURE.orientationSelectedConsequence.startsWith('PROVEN')
        && ROTARY_DIVERTER_PRESSURE.multiBranchPhysicalRouting.startsWith('SUFFICIENT')
        && ROTARY_DIVERTER_PRESSURE.liveDiverterChange.startsWith('SUFFICIENT'),
    'verdict proves physical selection while finite routing and live-change sequencing remain sufficient');
    check(Object.entries(ROTARY_DIVERTER_PRESSURE)
        .filter(([key]) => !['orientationSelectedConsequence', 'multiBranchPhysicalRouting', 'liveDiverterChange'].includes(key))
        .every(([, value]) => value.startsWith('NOT EARNED')),
    'mode/enum state, predicates, reservations, occupancy, locking, transactions, dynamic routes, physics, collision and hierarchy remain unearned');

    lines.push(`[OBSERVATION] ${JSON.stringify({
        authoredBytes: authoredBytes.length,
        saveReloadMatrix: matrix,
        positionInvariant: { before: armStart, after: finalArmPosition },
        angles: { a: ROTARY_DIVERTER_ANGLE_A, b: ROTARY_DIVERTER_ANGLE_B },
        midRoute: 'accepted carrier Move withholds diverter rotation until explicit carrier commit',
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
        authoringDelta: ROTARY_DIVERTER_AUTHORING_DELTA,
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
    window.__rotaryDiverter = { map, frame: iframe };
}

run().catch((error) => {
    failures++;
    resultEl.textContent = [...lines, `[ERROR] ${error.stack ?? error.message}`, `Checks: ${checks}`, `Failures: ${failures}`].join('\n');
    resultEl.className = 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
});
