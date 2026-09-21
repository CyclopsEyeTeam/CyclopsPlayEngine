import {
    createServiceResultHandoffMapData,
    SERVICE_RESULT_SCENE_ID,
    SERVICE_RESULT_NETWORK_ID,
    SERVICE_RESULT_COUPLER_ID,
    SERVICE_RESULT_RAW_ORIENTATION,
    SERVICE_RESULT_QUALIFIED_ORIENTATION,
    SERVICE_RESULT_POSITIONS,
    SERVICE_RESULT_CLIPS,
    SERVICE_RESULT_MOVE_IDS,
    SERVICE_RESULT_PRESSURE,
    SERVICE_RESULT_AUTHORING_DELTA,
} from '../src/content/seed/serviceResultHandoffVignette.js?v=service-result-handoff-v1-1';
import {
    SERVICE_MACHINE_A_FRAME_ID,
    SERVICE_MACHINE_B_FRAME_ID,
    SERVICE_MACHINE_B_FIXTURE_ID,
} from '../src/content/seed/twoMachineServiceStationVignette.js?v=two-machine-service-station-v1-1';
import {
    DRAWPLAYER_CORE_ID,
    DRAWPLAYER_RIGHT_HAND_ID,
    ROTARY_DIVERTER_MOVE_IDS,
} from '../src/content/seed/rotaryWorkshopDiverterVignette.js?v=rotary-workshop-diverter-v1-1';
import '../src/content/entities.js?v=service-result-handoff-v1-1';
import '../src/content/drawplayerMarkI.js?v=drawplayer-mark-i-1';
import { serializeWorld } from '../src/content/MapSerializer.js?v=service-result-handoff-v1-1';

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
    iframe.src = `../map.html?service-result-handoff-v1=${Date.now()}`;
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
const presented = (play, id) => play.presentation.getState(
    entity(play, id), play.canvas.ownerDocument.defaultView.performance.now(),
);
const presentedPosition = (play, id) => {
    const world = position(play, id);
    const state = presented(play, id);
    return { x: world.x + (state.offsetX ?? 0), y: world.y + (state.offsetY ?? 0) };
};
const request = (play, moveId) => {
    const response = play.moveNetwork.requestMove(moveId, { cause: 'service-result-handoff-validation' });
    tick(play);
    return response;
};
const outgoing = (play, moveId) => play.moveNetwork.getOutgoingMoves().find((entry) => entry.move?.id === moveId);
const available = (play, moveId) => outgoing(play, moveId)?.available === true;
const follows = (play) => play.spatial.getActiveTranslationFollows()
    .filter((entry) => entry.followerId === SERVICE_RESULT_COUPLER_ID);
const setCoupler = (play, at, angle) => {
    const coupler = entity(play, SERVICE_RESULT_COUPLER_ID);
    coupler.position.x = at.x;
    coupler.position.y = at.y;
    coupler.orientation = angle;
    tick(play);
};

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
    const map = createServiceResultHandoffMapData(markII);
    const id = SERVICE_RESULT_MOVE_IDS;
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
        `service-result creation survives author → save → reload byte-identically [${authoredBytes.length} bytes]`);
    check(map.sceneId === SERVICE_RESULT_SCENE_ID && map.moveNetworkDefinition.id === SERVICE_RESULT_NETWORK_ID,
        'one Scene and one finite Move Network conduct the portable physical consequence');
    check(map.entities.length === 28 && map.compounds.length === 1
        && map.entities.filter((entry) => entry.id === SERVICE_RESULT_COUPLER_ID).length === 1,
    'the parent place gains exactly one ordinary, stable-identity rotary coupler');
    check(map.motionClips.length === 18 && map.sceneDefinition.bindings.length === 56
        && map.moveNetworkDefinition.moves.length === 56 && map.moveNetworkDefinition.links.length === 133
        && map.moveNetworkDefinition.routes.length === 3 && map.moveNetworkDefinition.directControl.roles.length === 9,
    'finite authoring extends the parent graph without replacing its systems');
    check(Object.entries(SERVICE_RESULT_AUTHORING_DELTA).every(([key, value]) => ({
        entities: 1, compounds: 0, clips: 6, sceneBindings: 25, sceneEvents: 25,
        moves: 25, links: 41, routes: 1, roles: 3,
    })[key] === value),
    'reported authoring delta matches the exact composition');
    const mapText = JSON.stringify(map);
    check(!/processedItem|processedState|qualityState|craftingState|workflowState|completionFlag|productionStage/.test(mapText),
        'MapData contains no processed, quality, crafting, workflow, completion or production-stage state');
    check(!/inventorySocket|attachmentHierarchy|parentTransform|transactionSystem|dependencyGraph/.test(mapText),
        'MapData contains no inventory socket, attachment hierarchy, parent transform, transaction or dependency runtime');

    const bLinks = map.moveNetworkDefinition.links.filter((link) => link.to === id.serviceB);
    check(bLinks.length === 3 && bLinks.every((link) => link.requiresEntityPositions?.some((entry) =>
        entry.entityId === SERVICE_RESULT_COUPLER_ID && samePosition(entry.position, SERVICE_RESULT_POSITIONS.machineBInput))),
    'every Machine B service path requires current coupler World position at its exact input');
    check(bLinks.every((link) => link.requiresEntityOrientations?.some((entry) =>
        entry.entityId === SERVICE_RESULT_COUPLER_ID && near(entry.orientation, SERVICE_RESULT_QUALIFIED_ORIENTATION))),
    'every Machine B service path also requires current coupler World orientation');
    check(bLinks.every((link) => link.requiresEntityOrientations?.some((entry) =>
        entry.entityId === SERVICE_MACHINE_B_FIXTURE_ID && near(entry.orientation, 0))),
    'Machine B consequence additionally requires its own ordinary fixture to be ready');
    check(!bLinks.some((link) => /process|history|completed/.test(JSON.stringify({
        positions: link.requiresEntityPositions, orientations: link.requiresEntityOrientations,
    }))), 'Machine B qualification contains physical receptors only, never historical process authority');

    // Machine A interruption pressure: early, middle, near completion and
    // immediately before commit all leave truthful partial World angles.
    for (const [label, fraction] of [['early', 0.08], ['middle', 0.46], ['near', 0.82], ['pre-commit', 0.98]]) {
        let interrupted = await freshPlay(api, doc, win);
        check(request(interrupted, id.processA).accepted
            && setProgress(interrupted, SERVICE_RESULT_CLIPS.processA.id, fraction) === 1
            && request(interrupted, id.processAInterrupt).accepted,
        `Machine A ${label} interruption follows the existing Motion → Spatial Commit path`);
        check(orientation(interrupted, SERVICE_RESULT_COUPLER_ID) >= 0
            && orientation(interrupted, SERVICE_RESULT_COUPLER_ID) < SERVICE_RESULT_QUALIFIED_ORIENTATION
            && !available(interrupted, id.serviceB),
        `Machine A ${label} partial configuration cannot qualify Machine B`);
    }

    let play = await freshPlay(api, doc, win);
    const originalIdentity = entity(play, SERVICE_RESULT_COUPLER_ID);
    const markAuthoredStart = position(play, DRAWPLAYER_CORE_ID);
    const snapshots = [];
    const capture = (label) => {
        const bytes = JSON.stringify(serializeWorld(play.world));
        snapshots.push({ label, bytes });
        return bytes;
    };
    const rawBytes = capture('AUTHORED_RAW_BEGINNING');
    check(samePosition(position(play, SERVICE_RESULT_COUPLER_ID), SERVICE_RESULT_POSITIONS.machineAInput)
        && near(orientation(play, SERVICE_RESULT_COUPLER_ID), SERVICE_RESULT_RAW_ORIENTATION),
    'coupler begins physically at Machine A in the authored raw orientation');
    check(!available(play, id.serviceB) && !request(play, id.serviceB).accepted,
        'raw coupler cannot authorize Machine B');

    check(request(play, id.approachA).accepted, 'Mark III explicitly approaches Machine A');
    finishCurrent(play);
    check(request(play, id.approachACommit).accepted, 'Mark arrival at Machine A becomes World truth through Spatial Commit');
    const atABytes = capture('COMPONENT_AT_MACHINE_A');
    check(near(position(play, DRAWPLAYER_CORE_ID).x - markAuthoredStart.x,
        SERVICE_RESULT_POSITIONS.markAtA.x - 190, 0.02)
        && near(position(play, DRAWPLAYER_CORE_ID).y - markAuthoredStart.y,
            SERVICE_RESULT_POSITIONS.markAtA.y - 309.5989583333333, 0.02),
        'Mark is physically beside the same raw coupler at Machine A');

    check(request(play, id.processA).accepted, 'Machine A begins physically rotating the ordinary coupler');
    check(setProgress(play, SERVICE_RESULT_CLIPS.processA.id, 0.43) === 1
        && near(orientation(play, SERVICE_RESULT_COUPLER_ID), 0)
        && presented(play, SERVICE_RESULT_COUPLER_ID).rotation > 0,
    'partial Machine A pixels do not mutate authoritative orientation');
    check(request(play, id.processAInterrupt).accepted, 'Machine A processing interrupts through orientation-aware Spatial Commit');
    const partialA = orientation(play, SERVICE_RESULT_COUPLER_ID);
    const partialBytes = capture('COMPONENT_PARTIALLY_PROCESSED');
    const processPausedAt = play.presentation.getActiveMotion(SERVICE_RESULT_COUPLER_ID, 'transient')?.timeMs;
    check(partialA > 0 && partialA < SERVICE_RESULT_QUALIFIED_ORIENTATION
        && play.presentation.getActiveMotion(SERVICE_RESULT_COUPLER_ID, 'transient')?.paused === true,
    'interruption commits only the truthful partial physical result and pauses the playhead');
    check(!available(play, id.serviceB), 'partial processed orientation remains insufficient at Machine B');
    check(request(play, id.processAResume).accepted
        && near(play.presentation.getActiveMotion(SERVICE_RESULT_COUPLER_ID, 'transient')?.timeMs, processPausedAt, 24),
    'Machine A resumes the real interrupted processing playhead');
    finishCurrent(play);
    check(orientation(play, SERVICE_RESULT_COUPLER_ID) < SERVICE_RESULT_QUALIFIED_ORIENTATION,
        'completed pixels remain non-authoritative immediately before the final process commit');
    check(request(play, id.processACommit).accepted
        && near(orientation(play, SERVICE_RESULT_COUPLER_ID), SERVICE_RESULT_QUALIFIED_ORIENTATION, 0.02),
    'Machine A commits the qualified planar orientation as the only physical result');
    const processedBytes = capture('COMPONENT_FULLY_PROCESSED');
    check(entity(play, SERVICE_RESULT_COUPLER_ID) === originalIdentity,
        'RAW → Machine A → qualified result preserves the exact same runtime entity identity');
    check(!available(play, id.serviceB), 'qualified orientation alone does not authorize distant Machine B');
    const processProvenance = play.moveNetwork.history.some((entry) => entry.moveId === id.processACommit)
        && play.spatial.getRecent(99).some((entry) => entry.entities?.some((item) => item.entityId === SERVICE_RESULT_COUPLER_ID));

    check(request(play, id.pickupA).accepted, 'Mark explicitly acquires/removes the processed coupler from Machine A');
    check(follows(play).length === 1 && follows(play)[0].carrierId === DRAWPLAYER_RIGHT_HAND_ID,
        'one existing translation-follow relationship carries the same coupler on the real right hand');
    setProgress(play, SERVICE_RESULT_CLIPS.handAcknowledge.id, 0.37);
    check(request(play, id.pickupAInterrupt).accepted
        && follows(play).length === 1
        && play.presentation.getActiveMotion(DRAWPLAYER_RIGHT_HAND_ID, 'transient')?.paused === true,
    'acquisition interruption pauses the real playhead without losing or duplicating the relationship');
    const pickupPausedAt = play.presentation.getActiveMotion(DRAWPLAYER_RIGHT_HAND_ID, 'transient')?.timeMs;
    const pickupResume = request(play, id.pickupAResume);
    check(pickupResume.accepted,
        `acquisition resume request is accepted [${pickupResume.reason ?? 'accepted'}]`);
    check(near(play.presentation.getActiveMotion(DRAWPLAYER_RIGHT_HAND_ID, 'transient')?.timeMs, pickupPausedAt, 24),
        'acquisition resumes the same hand playhead and same physical coupler');
    finishCurrent(play);
    const acquiredBytes = capture('COMPONENT_ACQUIRED_REMOVED');
    check(entity(play, SERVICE_RESULT_COUPLER_ID) === originalIdentity
        && near(orientation(play, SERVICE_RESULT_COUPLER_ID), SERVICE_RESULT_QUALIFIED_ORIENTATION),
    'processed orientation survives acquisition on the same entity');

    const carryStart = request(play, id.carryB);
    check(carryStart.accepted, `Mark begins carrying the processed coupler toward Machine B [${carryStart.reason ?? 'accepted'}]`);
    check(setProgress(play, SERVICE_RESULT_CLIPS.carryB.id, 0.47) >= 1,
        'carry reaches a genuine mid-route playhead');
    play.spatial.update(win.performance.now());
    check(!samePosition(presentedPosition(play, SERVICE_RESULT_COUPLER_ID), SERVICE_RESULT_POSITIONS.machineAInput, 0.5)
        && samePosition(position(play, SERVICE_RESULT_COUPLER_ID), SERVICE_RESULT_POSITIONS.machineAInput),
    'translation-follow moves presented position while World waits for explicit commit');
    check(near(orientation(play, SERVICE_RESULT_COUPLER_ID), SERVICE_RESULT_QUALIFIED_ORIENTATION),
        'translation-follow preserves the authoritative processed orientation during transport');
    check(request(play, id.carryBInterrupt).accepted, 'mid-carry interruption uses existing Spatial Commit');
    const midCarryPosition = position(play, SERVICE_RESULT_COUPLER_ID);
    const midCarryBytes = capture('COMPONENT_MID_CARRY');
    const carryPausedAt = play.presentation.getActiveMotion(DRAWPLAYER_CORE_ID, 'transient')?.timeMs;
    check(midCarryPosition.y > SERVICE_RESULT_POSITIONS.machineAInput.y
        && midCarryPosition.y < SERVICE_RESULT_POSITIONS.machineBInput.y
        && follows(play).length === 1,
    'carry interruption commits participant and coupler together while retaining one relationship');
    check(request(play, id.carryBResume).accepted
        && near(play.presentation.getActiveMotion(DRAWPLAYER_CORE_ID, 'transient')?.timeMs, carryPausedAt, 24),
    'carry resumes the same playhead from the committed midpoint');
    finishCurrent(play);
    check(request(play, id.carryBCommit).accepted
        && samePosition(position(play, SERVICE_RESULT_COUPLER_ID), SERVICE_RESULT_POSITIONS.machineBInput, 0.02),
    'explicit arrival commit establishes the coupler at Machine B');

    check(request(play, id.placeB).accepted, 'Mark begins explicit placement at Machine B');
    setProgress(play, SERVICE_RESULT_CLIPS.handAcknowledge.id, 0.41);
    check(request(play, id.placeBInterrupt).accepted && follows(play).length === 1,
        'placement interruption pauses without prematurely releasing the coupler');
    const placePausedAt = play.presentation.getActiveMotion(DRAWPLAYER_RIGHT_HAND_ID, 'transient')?.timeMs;
    check(request(play, id.placeBResume).accepted
        && near(play.presentation.getActiveMotion(DRAWPLAYER_RIGHT_HAND_ID, 'transient')?.timeMs, placePausedAt, 24),
    'placement resumes the same real playhead');
    finishCurrent(play);
    check(request(play, id.placeBCommit).accepted && follows(play).length === 0,
        'placement commit releases the relationship at the current World position');
    finishCurrent(play);
    const validBBytes = capture('MACHINE_B_FULLY_VALID');
    check(entity(play, SERVICE_RESULT_COUPLER_ID) === originalIdentity
        && samePosition(position(play, SERVICE_RESULT_COUPLER_ID), SERVICE_RESULT_POSITIONS.machineBInput)
        && near(orientation(play, SERVICE_RESULT_COUPLER_ID), SERVICE_RESULT_QUALIFIED_ORIENTATION),
    'the same processed entity arrives with both qualifying physical facts intact');

    // Four-case conjunction matrix at the genuine Machine B boundary.
    const wrongPosition = { x: SERVICE_RESULT_POSITIONS.machineBInput.x - 32, y: SERVICE_RESULT_POSITIONS.machineBInput.y };
    setCoupler(play, wrongPosition, SERVICE_RESULT_RAW_ORIENTATION);
    check(!available(play, id.serviceB), 'wrong position + wrong orientation: Machine B unavailable');
    setCoupler(play, SERVICE_RESULT_POSITIONS.machineBInput, SERVICE_RESULT_RAW_ORIENTATION);
    const bWrongOrientationBytes = capture('MACHINE_B_CORRECT_POSITION_WRONG_ORIENTATION');
    check(!available(play, id.serviceB), 'correct position + wrong orientation: Machine B unavailable');
    setCoupler(play, wrongPosition, SERVICE_RESULT_QUALIFIED_ORIENTATION);
    const bWrongPositionBytes = capture('MACHINE_B_CORRECT_ORIENTATION_WRONG_POSITION');
    check(!available(play, id.serviceB), 'wrong position + correct orientation: Machine B unavailable');
    setCoupler(play, SERVICE_RESULT_POSITIONS.machineBInput, SERVICE_RESULT_QUALIFIED_ORIENTATION);
    check(available(play, id.serviceB), 'correct position + correct orientation: Machine B available');

    const cachedByPosition = discoverRole(play, SERVICE_MACHINE_B_FRAME_ID, 'service-result-machine-b');
    check(cachedByPosition?.available === true, 'valid Machine B interaction is genuinely discoverable');
    setCoupler(play, wrongPosition, SERVICE_RESULT_QUALIFIED_ORIENTATION);
    const stalePosition = submitCached(play, SERVICE_MACHINE_B_FRAME_ID, cachedByPosition);
    check(stalePosition.rejected && stalePosition.stableMove && !stalePosition.action,
        'cached Machine B interaction revalidates changed position and rejects before Action');
    setCoupler(play, SERVICE_RESULT_POSITIONS.machineBInput, SERVICE_RESULT_QUALIFIED_ORIENTATION);
    const cachedByOrientation = discoverRole(play, SERVICE_MACHINE_B_FRAME_ID, 'service-result-machine-b');
    setCoupler(play, SERVICE_RESULT_POSITIONS.machineBInput, SERVICE_RESULT_RAW_ORIENTATION);
    const staleOrientation = submitCached(play, SERVICE_MACHINE_B_FRAME_ID, cachedByOrientation);
    check(staleOrientation.rejected && staleOrientation.stableMove && !staleOrientation.action,
        'cached Machine B interaction revalidates changed orientation and rejects before Action');
    setCoupler(play, SERVICE_RESULT_POSITIONS.machineBInput, SERVICE_RESULT_QUALIFIED_ORIENTATION);

    check(request(play, id.serviceB).accepted, 'current qualifying physical truth starts Machine B operation');
    check(setProgress(play, SERVICE_RESULT_CLIPS.serviceB.id, 0.52) === 1
        && near(orientation(play, SERVICE_MACHINE_B_FIXTURE_ID), 0)
        && presented(play, SERVICE_MACHINE_B_FIXTURE_ID).rotation > 0.2,
    'Machine B second consequence progresses visibly before becoming World truth');
    check(request(play, id.serviceBInterrupt).accepted, 'Machine B consequence interrupts through existing orientation commit');
    const partialFixture = orientation(play, SERVICE_MACHINE_B_FIXTURE_ID);
    const bPartialBytes = capture('MACHINE_B_CONSEQUENCE_PARTIAL');
    const servicePausedAt = play.presentation.getActiveMotion(SERVICE_MACHINE_B_FIXTURE_ID, 'transient')?.timeMs;
    check(partialFixture > 0 && partialFixture < SERVICE_RESULT_QUALIFIED_ORIENTATION,
        'Machine B interruption commits a truthful partial physical consequence');
    check(request(play, id.serviceBResume).accepted
        && near(play.presentation.getActiveMotion(SERVICE_MACHINE_B_FIXTURE_ID, 'transient')?.timeMs, servicePausedAt, 24),
    'Machine B resumes the same physical-operation playhead');
    finishCurrent(play);
    check(request(play, id.serviceBCommit).accepted
        && near(orientation(play, SERVICE_MACHINE_B_FIXTURE_ID), SERVICE_RESULT_QUALIFIED_ORIENTATION, 0.02),
    'Machine B commits its genuine second World-orientation consequence');
    const bCompleteBytes = capture('MACHINE_B_CONSEQUENCE_COMPLETE');
    check(entity(play, SERVICE_RESULT_COUPLER_ID) === originalIdentity,
        'Machine B use neither replaces nor consumes the qualifying coupler');

    check(request(play, id.removeB).accepted && follows(play).length === 1,
        'post-use removal explicitly reacquires the same coupler');
    finishCurrent(play);
    check(request(play, id.returnA).accepted, 'the same post-use object begins an ordinary return carry');
    finishCurrent(play);
    check(request(play, id.returnACommit).accepted
        && samePosition(position(play, SERVICE_RESULT_COUPLER_ID), SERVICE_RESULT_POSITIONS.machineAInput, 0.02),
    'return commit carries the physical result back to Machine A');
    check(request(play, id.releaseA).accepted && follows(play).length === 0,
        'post-use release leaves the same ordinary object spatially present and independent');
    finishCurrent(play);
    const returnedBytes = capture('COMPONENT_REMOVED_AND_RETURNED');
    check(!available(play, id.serviceB), 'Machine B authority disappears when the qualifying physical input leaves');
    check(request(play, id.pickupA).accepted && follows(play).length === 1
        && entity(play, SERVICE_RESULT_COUPLER_ID) === originalIdentity,
    'the returned post-use coupler is reusable through the same ordinary pickup relationship');

    // Historical Machine A success is irrelevant when current angle is raw.
    play = await freshPlay(api, doc, win);
    request(play, id.processA); finishCurrent(play); request(play, id.processACommit); finishCurrent(play);
    setCoupler(play, SERVICE_RESULT_POSITIONS.machineBInput, SERVICE_RESULT_RAW_ORIENTATION);
    check(!available(play, id.serviceB) && !request(play, id.serviceB).accepted,
        'historically processed coupler at B rejects after current orientation is physically invalidated');

    // Inverse pressure: current qualifying facts work without process history.
    play = await freshPlay(api, doc, win);
    setCoupler(play, SERVICE_RESULT_POSITIONS.machineBInput, SERVICE_RESULT_QUALIFIED_ORIENTATION);
    check(available(play, id.serviceB) && request(play, id.serviceB).accepted,
        'correct current position/orientation qualifies without historical Machine A completion');
    check(entity(play, SERVICE_RESULT_COUPLER_ID).id === SERVICE_RESULT_COUPLER_ID,
        'inverse physical-truth case still uses the one authored coupler identity');

    // Reload every meaningful committed physical state. Translation-follow
    // is intentionally transient: no relationship enters saved MapData.
    const matrixStates = [
        ['AUTHORED_RAW_BEGINNING', rawBytes, SERVICE_RESULT_POSITIONS.machineAInput, SERVICE_RESULT_RAW_ORIENTATION, 0, false],
        ['COMPONENT_AT_MACHINE_A', atABytes, SERVICE_RESULT_POSITIONS.machineAInput, SERVICE_RESULT_RAW_ORIENTATION, 0, false],
        ['COMPONENT_PARTIALLY_PROCESSED', partialBytes, SERVICE_RESULT_POSITIONS.machineAInput, partialA, 0, false],
        ['COMPONENT_FULLY_PROCESSED', processedBytes, SERVICE_RESULT_POSITIONS.machineAInput, SERVICE_RESULT_QUALIFIED_ORIENTATION, 0, false],
        ['COMPONENT_ACQUIRED_REMOVED', acquiredBytes, SERVICE_RESULT_POSITIONS.machineAInput, SERVICE_RESULT_QUALIFIED_ORIENTATION, 0, false],
        ['COMPONENT_MID_CARRY', midCarryBytes, midCarryPosition, SERVICE_RESULT_QUALIFIED_ORIENTATION, 0, false],
        ['MACHINE_B_CORRECT_POSITION_WRONG_ORIENTATION', bWrongOrientationBytes, SERVICE_RESULT_POSITIONS.machineBInput, SERVICE_RESULT_RAW_ORIENTATION, 0, false],
        ['MACHINE_B_CORRECT_ORIENTATION_WRONG_POSITION', bWrongPositionBytes, wrongPosition, SERVICE_RESULT_QUALIFIED_ORIENTATION, 0, false],
        ['MACHINE_B_FULLY_VALID', validBBytes, SERVICE_RESULT_POSITIONS.machineBInput, SERVICE_RESULT_QUALIFIED_ORIENTATION, 0, true],
        ['MACHINE_B_CONSEQUENCE_PARTIAL', bPartialBytes, SERVICE_RESULT_POSITIONS.machineBInput, SERVICE_RESULT_QUALIFIED_ORIENTATION, partialFixture, false],
        ['MACHINE_B_CONSEQUENCE_COMPLETE', bCompleteBytes, SERVICE_RESULT_POSITIONS.machineBInput, SERVICE_RESULT_QUALIFIED_ORIENTATION, SERVICE_RESULT_QUALIFIED_ORIENTATION, false],
        ['COMPONENT_REMOVED_AND_RETURNED', returnedBytes, SERVICE_RESULT_POSITIONS.machineAInput, SERVICE_RESULT_QUALIFIED_ORIENTATION, SERVICE_RESULT_QUALIFIED_ORIENTATION, false],
    ];
    const reloadMatrix = [];
    for (const [label, bytes, expectedPosition, expectedAngle, expectedFixture, expectedB] of matrixStates) {
        const loaded = await loadSnapshot(api, doc, win, bytes);
        const sameIdentity = [...loaded.play.world.allEntities()]
            .filter((entry) => entry.id === SERVICE_RESULT_COUPLER_ID).length === 1;
        const actualPosition = position(loaded.play, SERVICE_RESULT_COUPLER_ID);
        const actualAngle = orientation(loaded.play, SERVICE_RESULT_COUPLER_ID);
        const actualFixture = orientation(loaded.play, SERVICE_MACHINE_B_FIXTURE_ID);
        const actualB = available(loaded.play, id.serviceB);
        const relationCount = follows(loaded.play).length;
        const valid = loaded.exact && sameIdentity
            && samePosition(actualPosition, expectedPosition, 0.02)
            && near(actualAngle, expectedAngle, 0.02)
            && near(actualFixture, expectedFixture, 0.02)
            && actualB === expectedB
            && relationCount === 0;
        reloadMatrix.push({ label, bytes: bytes.length, exact: loaded.exact, valid,
            sameIdentity, actualPosition, expectedPosition, actualAngle, expectedAngle,
            actualFixture, expectedFixture, actualB, expectedB, relationCount });
        check(valid, `${label} reload is byte-identical and re-derives only current physical authority [${bytes.length} bytes]`);
        stopPlay(doc); await frame(win);
    }

    api.loadMap(JSON.parse(authoredBytes));
    await frame(win);
    play = await freshPlay(api, doc, win);
    check(samePosition(position(play, SERVICE_RESULT_COUPLER_ID), SERVICE_RESULT_POSITIONS.machineAInput)
        && near(orientation(play, SERVICE_RESULT_COUPLER_ID), SERVICE_RESULT_RAW_ORIENTATION)
        && near(orientation(play, SERVICE_MACHINE_B_FIXTURE_ID), 0)
        && follows(play).length === 0,
    'fresh restart restores raw coupler, both authored machines and no carrier relationship');
    check(play.spatial.getRecent(99).length === 0
        && play.moveInteraction.history.every((entry) => entry.type !== 'direct-control.rejected'),
    'restart contains no stale Motion, interaction, qualification or provenance');
    stopPlay(doc); await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'STOP and repeated restart restore authored MapData byte-identically');

    check(processProvenance,
        'bounded Move + Spatial provenance records Machine A physical processing');
    check(SERVICE_RESULT_PRESSURE.portablePhysicalConsequence.startsWith('PROVEN')
        && SERVICE_RESULT_PRESSURE.identity.startsWith('PROVEN')
        && SERVICE_RESULT_PRESSURE.finiteConjunction.startsWith('SUFFICIENT')
        && SERVICE_RESULT_PRESSURE.historyIndependence.startsWith('PROVEN')
        && SERVICE_RESULT_PRESSURE.transport.startsWith('SUFFICIENT')
        && SERVICE_RESULT_PRESSURE.reuse.startsWith('PROVEN'),
    'portable consequence, identity, conjunction, history independence, transport and reuse receive separate evidence-based verdicts');
    check(Object.entries(SERVICE_RESULT_PRESSURE)
        .filter(([key]) => !['portablePhysicalConsequence', 'identity', 'finiteConjunction', 'historyIndependence', 'transport', 'reuse'].includes(key))
        .every(([, value]) => value === 'NOT EARNED'),
    'processed/crafting/quality state, predicates, inventory, ownership, hierarchy, sockets, workflow and transactions remain unearned');

    lines.push(`[OBSERVATION] ${JSON.stringify({
        authoredBytes: authoredBytes.length,
        snapshots: reloadMatrix,
        identity: SERVICE_RESULT_COUPLER_ID,
        causalAuthority: {
            machineAResult: 'coupler World orientation',
            transport: 'coupler World position + retained World orientation',
            machineBQualification: 'coupler World position AND World orientation',
            machineBConsequence: 'fixture World orientation',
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
        authoringDelta: SERVICE_RESULT_AUTHORING_DELTA,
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
    window.__serviceResultHandoff = { map, frame: iframe };
}

run().catch((error) => {
    failures++;
    resultEl.textContent = [...lines, `[ERROR] ${error.stack ?? error.message}`, `Checks: ${checks}`, `Failures: ${failures}`].join('\n');
    resultEl.className = 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
});
