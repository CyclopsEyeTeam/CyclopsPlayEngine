import {
    createMechanicalValveMapData,
    MECHANICAL_VALVE_SCENE_ID,
    MECHANICAL_VALVE_NETWORK_ID,
    MECHANICAL_VALVE_ROUTE_ID,
    MECHANICAL_VALVE_BODY_ID,
    MECHANICAL_VALVE_HANDLE_ID,
    MECHANICAL_VALVE_DOWNSTREAM_ID,
    MECHANICAL_VALVE_CLOSED_ANGLE,
    MECHANICAL_VALVE_OPEN_ANGLE,
    MECHANICAL_VALVE_TOLERANCE,
    MECHANICAL_VALVE_POSITIONS,
    MECHANICAL_VALVE_CLIPS,
    MECHANICAL_VALVE_MOVE_IDS,
    MECHANICAL_VALVE_EVENTS,
    MECHANICAL_VALVE_PRESSURE,
    MECHANICAL_VALVE_AUTHORING_DELTA,
    DRAWPLAYER_COMPOUND_ID,
    DRAWPLAYER_CORE_ID,
} from '../src/content/seed/mechanicalValveVignette.js?v=1';
import '../src/content/entities.js?v=mechanical-valve-v1-1';
import '../src/content/drawplayerMarkI.js?v=drawplayer-mark-i-1';
import { serializeWorld } from '../src/content/MapSerializer.js?v=true-inclined-service-ramp-v1-1';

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
const sameAngle = (a, b, epsilon = MECHANICAL_VALVE_TOLERANCE) => Math.abs(a - b) <= epsilon;
const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
const frame = (win) => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    win.requestAnimationFrame(finish);
    win.setTimeout(finish, 60);
});

async function bootMap() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?mechanical-valve-v1=${Date.now()}`;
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
const orientation = (play, id = MECHANICAL_VALVE_HANDLE_ID) => entity(play, id).orientation ?? 0;
const presentedAngle = (play) => play.presentation.getState(
    entity(play, MECHANICAL_VALVE_HANDLE_ID),
    play.canvas.ownerDocument.defaultView.performance.now(),
).rotation ?? 0;
const request = (play, moveId) => {
    const result = play.moveNetwork.requestMove(moveId, { cause: 'mechanical-valve-validation' });
    tick(play);
    return result;
};
const outgoing = (play, moveId) => play.moveNetwork.getOutgoingMoves().find((entry) => entry.move?.id === moveId);
const available = (play, moveId) => outgoing(play, moveId)?.available === true;
const outputAvailable = (play) => available(play, MECHANICAL_VALVE_MOVE_IDS.downstream);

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

const discoverOutputUse = (play) => play.engine.interactionSystem
    .discover(play.player, entity(play, MECHANICAL_VALVE_DOWNSTREAM_ID), play.world)
    .find((entry) => entry.id === 'move-control:mechanical-valve-output');
function requestCachedOutputUse(play, discovered) {
    const beforeMove = play.moveNetwork.currentMoveId;
    const beforeRejected = play.moveInteraction.history.filter((entry) => entry.type === 'direct-control.rejected').length;
    play.engine.intentSystem.setIntent(play.player.id, {
        type: 'interact',
        targetId: MECHANICAL_VALVE_DOWNSTREAM_ID,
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
    const map = createMechanicalValveMapData(markII);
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
        `mechanical-valve authoring survives save/reload byte-identically [${authoredBytes.length} bytes]`);
    check(map.sceneId === MECHANICAL_VALVE_SCENE_ID
        && map.sceneDefinition.id === MECHANICAL_VALVE_SCENE_ID
        && map.moveNetworkDefinition.id === MECHANICAL_VALVE_NETWORK_ID,
    'one Scene and Move Network conduct the independent valve creation');
    check(map.moveNetworkDefinition.routes.length === 1
        && map.moveNetworkDefinition.routes[0].id === MECHANICAL_VALVE_ROUTE_ID,
    'one finite inspectable route describes approach, orientation change and downstream use');
    check(map.entities.length === 21 && map.compounds.length === 1
        && map.compounds[0].id === DRAWPLAYER_COMPOUND_ID,
    'the world contains the exact Mark III body plus three ordinary valve entities');
    check(map.motionClips.length === MECHANICAL_VALVE_AUTHORING_DELTA.clips
        && map.sceneDefinition.bindings.length === MECHANICAL_VALVE_AUTHORING_DELTA.sceneBindings,
    'authoring delta is seven clips and twelve explicit Scene bindings/events');
    check(map.moveNetworkDefinition.moves.length === MECHANICAL_VALVE_AUTHORING_DELTA.moves
        && map.moveNetworkDefinition.links.length === MECHANICAL_VALVE_AUTHORING_DELTA.links
        && map.moveNetworkDefinition.directControl.roles.length === MECHANICAL_VALVE_AUTHORING_DELTA.roles,
    'authoring delta is twelve Moves, twenty links, one route and three direct roles');
    const authoredText = JSON.stringify(map);
    check(!/broken-walkway|plank|carrier|construction|install/i.test(authoredText),
        'the valve MapData contains no plank, carrier, construction or installation dependency');
    check(!/valveOpen|isOpen|ValveState|capabilit|predicate|switchState/.test(authoredText),
        'the valve carries no duplicated boolean, mechanism state, capability or predicate');
    const handleEntry = map.entities.find((entry) => entry.id === MECHANICAL_VALVE_HANDLE_ID);
    check(samePosition(handleEntry.position, MECHANICAL_VALVE_POSITIONS.handle)
        && !Object.prototype.hasOwnProperty.call(handleEntry, 'orientation'),
    'authored handle begins at its fixed position with implicit zero orientation');

    let play = await freshPlay(api, doc, win);
    const handleStart = position(play, MECHANICAL_VALVE_HANDLE_ID);
    check(sameAngle(orientation(play), MECHANICAL_VALVE_CLOSED_ANGLE, 0.000001)
        && samePosition(handleStart, MECHANICAL_VALVE_POSITIONS.handle),
    'initial World truth is same-position CLOSED orientation');
    const initiallyBlocked = outgoing(play, MECHANICAL_VALVE_MOVE_IDS.downstream);
    check(initiallyBlocked && !initiallyBlocked.available
        && initiallyBlocked.reason === `required-entity-not-at-orientation:${MECHANICAL_VALVE_HANDLE_ID}`,
    'closed orientation alone rejects downstream use with narrow inspectable reason');
    check(request(play, MECHANICAL_VALVE_MOVE_IDS.approach).accepted,
        'explicit human request begins Mark approach through the ordinary Move path');
    finishCurrent(play);
    const markAuthoredPosition = map.entities.find((entry) => entry.id === DRAWPLAYER_CORE_ID).position;
    const markPresentedState = play.presentation.getState(entity(play, DRAWPLAYER_CORE_ID), win.performance.now());
    const markPresentedPosition = {
        x: position(play, DRAWPLAYER_CORE_ID).x + (markPresentedState.offsetX ?? 0),
        y: position(play, DRAWPLAYER_CORE_ID).y + (markPresentedState.offsetY ?? 0),
    };
    check(samePosition(markPresentedPosition, {
        x: markAuthoredPosition.x + 170,
        y: markAuthoredPosition.y,
    }, 0.02) && samePosition(position(play, DRAWPLAYER_CORE_ID), markAuthoredPosition)
        && samePosition(position(play, MECHANICAL_VALVE_HANDLE_ID), handleStart),
    'Presentation brings Mark to the valve while both World positions remain unchanged before commit');
    check(request(play, MECHANICAL_VALVE_MOVE_IDS.approachCommit).accepted,
        'explicit Spatial Commit establishes Mark beside the valve');
    const markCommitted = position(play, DRAWPLAYER_CORE_ID);
    check(near(markCommitted.x, map.entities.find((entry) => entry.id === DRAWPLAYER_CORE_ID).position.x + 170, 0.02)
        && samePosition(position(play, MECHANICAL_VALVE_HANDLE_ID), handleStart),
    'Mark World position commits without translating the handle');
    const closedBytes = JSON.stringify(serializeWorld(play.world));
    check(!outputAvailable(play) && sameAngle(orientation(play), MECHANICAL_VALVE_CLOSED_ANGLE, 0.000001),
        'SAME POSITION + CLOSED ORIENTATION keeps downstream operation unavailable');

    check(request(play, MECHANICAL_VALVE_MOVE_IDS.open).accepted,
        'Mark explicitly begins the ordinary handle-opening performance');
    check(setProgress(play, MECHANICAL_VALVE_CLIPS.open.id, 0.18) === 1,
        'opening reaches a genuine early Motion playhead');
    const earlyPresented = presentedAngle(play);
    check(earlyPresented > 0.01 && sameAngle(orientation(play), MECHANICAL_VALVE_CLOSED_ANGLE, 0.000001),
        'early rotation is visible in Presentation while World remains closed');
    check(request(play, MECHANICAL_VALVE_MOVE_IDS.openInterrupt).accepted,
        'early operation interruption uses the existing authored interruption link');
    const earlyCommitted = orientation(play);
    const earlyMotion = play.presentation.getActiveMotion(MECHANICAL_VALVE_HANDLE_ID, 'transient');
    check(earlyCommitted > 0 && earlyCommitted < MECHANICAL_VALVE_OPEN_ANGLE
        && earlyMotion?.paused === true,
    'early interruption commits only the sampled angle and pauses the actual playhead');
    check(samePosition(position(play, MECHANICAL_VALVE_HANDLE_ID), handleStart) && !outputAvailable(play),
        'partial orientation changes no position and authorizes no downstream function');
    const partialBytes = JSON.stringify(serializeWorld(play.world));
    check(partialBytes.includes('"orientation"')
        && !partialBytes.includes('pausedAtMs') && !partialBytes.includes('playhead'),
    'partial save preserves committed World angle while transient Motion/playhead remains runtime-only');

    check(request(play, MECHANICAL_VALVE_MOVE_IDS.openResume).accepted,
        'opening resumes from the early paused playhead');
    check(setProgress(play, MECHANICAL_VALVE_CLIPS.open.id, 0.52) === 1,
        'resumed operation reaches an actual halfway playhead');
    check(request(play, MECHANICAL_VALVE_MOVE_IDS.openInterrupt).accepted,
        'halfway interruption is accepted through the same narrow composition');
    const halfwayCommitted = orientation(play);
    check(halfwayCommitted > earlyCommitted && halfwayCommitted < MECHANICAL_VALVE_OPEN_ANGLE
        && samePosition(position(play, MECHANICAL_VALVE_HANDLE_ID), handleStart),
    'halfway commit advances orientation only with no positional drift');

    check(request(play, MECHANICAL_VALVE_MOVE_IDS.openResume).accepted,
        'opening resumes again from the halfway playhead');
    check(setProgress(play, MECHANICAL_VALVE_CLIPS.open.id, 0.9) === 1,
        'operation reaches a genuine near-final playhead');
    check(request(play, MECHANICAL_VALVE_MOVE_IDS.openInterrupt).accepted,
        'near-final interruption remains deterministic');
    const nearFinalCommitted = orientation(play);
    check(nearFinalCommitted > halfwayCommitted
        && !sameAngle(nearFinalCommitted, MECHANICAL_VALVE_OPEN_ANGLE, 0.000001)
        && !outputAvailable(play),
    'near-final pixels do not gain authority before the exact commit boundary');
    check(request(play, MECHANICAL_VALVE_MOVE_IDS.openResume).accepted,
        'near-final operation resumes from its real Motion playhead');
    finishCurrent(play);
    check(sameAngle(presentedAngle(play), MECHANICAL_VALVE_OPEN_ANGLE, 0.001)
        && !sameAngle(orientation(play), MECHANICAL_VALVE_OPEN_ANGLE, 0.000001),
    'finished open pixels remain distinct from authoritative World angle immediately before commit');
    check(request(play, MECHANICAL_VALVE_MOVE_IDS.openCommit).accepted,
        'one explicit Spatial Commit makes the finished angle authoritative');
    check(sameAngle(orientation(play), MECHANICAL_VALVE_OPEN_ANGLE, 0.000001)
        && samePosition(position(play, MECHANICAL_VALVE_HANDLE_ID), handleStart),
    'SAME POSITION + OPEN ORIENTATION is authoritative with exact position invariance');
    check(outputAvailable(play),
        'open World orientation alone makes downstream operation available');
    const openBytes = JSON.stringify(serializeWorld(play.world));
    const cachedOutput = discoverOutputUse(play);
    check(cachedOutput?.available === true,
        'a valid downstream interaction is discovered and cached from current open truth');

    check(request(play, MECHANICAL_VALVE_MOVE_IDS.close).accepted,
        'the same ordinary handle begins closing without a valve-state transition');
    finishCurrent(play);
    check(sameAngle(presentedAngle(play), MECHANICAL_VALVE_CLOSED_ANGLE, 0.001)
        && sameAngle(orientation(play), MECHANICAL_VALVE_OPEN_ANGLE, 0.000001),
    'closed pixels remain presentation-only until the closing Spatial Commit');
    check(request(play, MECHANICAL_VALVE_MOVE_IDS.closeCommit).accepted,
        'closing commits the opposite finite orientation delta');
    check(sameAngle(orientation(play), MECHANICAL_VALVE_CLOSED_ANGLE, 0.000001)
        && samePosition(position(play, MECHANICAL_VALVE_HANDLE_ID), handleStart),
    'reclosed World truth returns to exact zero angle without positional drift');
    const closedOutput = outgoing(play, MECHANICAL_VALVE_MOVE_IDS.downstream);
    check(closedOutput && !closedOutput.available
        && closedOutput.reason === `required-entity-not-at-orientation:${MECHANICAL_VALVE_HANDLE_ID}`,
    'current closed orientation removes downstream availability despite historical opening');
    const stale = requestCachedOutputUse(play, cachedOutput);
    check(stale.rejected && stale.stableMove && !stale.action,
        'cached open interaction revalidates current World angle and rejects without an Action');
    const reclosedBytes = JSON.stringify(serializeWorld(play.world));

    const repeated = [];
    for (let cycle = 0; cycle < 3; cycle++) {
        const opened = request(play, MECHANICAL_VALVE_MOVE_IDS.open).accepted;
        finishCurrent(play);
        const preOpenCommit = orientation(play);
        const openCommitted = request(play, MECHANICAL_VALVE_MOVE_IDS.openCommit).accepted;
        const openAngle = orientation(play);
        let downstreamWorked = true;
        if (cycle === 0) {
            downstreamWorked = request(play, MECHANICAL_VALVE_MOVE_IDS.downstream).accepted;
            setProgress(play, MECHANICAL_VALVE_CLIPS.downstream.id, 0.55);
            const outputState = play.presentation.getState(
                entity(play, MECHANICAL_VALVE_DOWNSTREAM_ID),
                win.performance.now(),
            );
            downstreamWorked = downstreamWorked && (outputState.offsetY ?? 0) < -4;
            finishCurrent(play);
        }
        const closing = request(play, MECHANICAL_VALVE_MOVE_IDS.close).accepted;
        finishCurrent(play);
        const closeCommitted = request(play, MECHANICAL_VALVE_MOVE_IDS.closeCommit).accepted;
        const closedAngle = orientation(play);
        repeated.push({ opened, preOpenCommit, openCommitted, openAngle, downstreamWorked, closing, closeCommitted, closedAngle });
    }
    check(repeated[0].downstreamWorked,
        'the orientation-authorized downstream device performs through ordinary Motion');
    check(repeated.every((cycle) => cycle.opened && cycle.openCommitted && cycle.closing && cycle.closeCommitted),
        'three repeated open/close cycles remain requestable and deterministic');
    check(repeated.every((cycle) => sameAngle(cycle.preOpenCommit, MECHANICAL_VALVE_CLOSED_ANGLE, 0.000001)
        && sameAngle(cycle.openAngle, MECHANICAL_VALVE_OPEN_ANGLE, 0.000001)
        && sameAngle(cycle.closedAngle, MECHANICAL_VALVE_CLOSED_ANGLE, 0.000001)),
    'repeated Motion/Spatial Commit cycles accumulate no angular error or stale authority');
    check(samePosition(position(play, MECHANICAL_VALVE_HANDLE_ID), handleStart),
        'normal valve operation records zero authoritative handle translation across every cycle');
    check(!outputAvailable(play),
        'the final reclosed configuration withholds downstream function again');

    const spatialHistory = play.spatial.getRecent(99);
    const handleCommits = spatialHistory.filter((record) => record.type === 'spatial.committed')
        .flatMap((record) => record.entities ?? [])
        .filter((entry) => entry.entityId === MECHANICAL_VALVE_HANDLE_ID && 'orientationDelta' in entry);
    check(handleCommits.length >= 8
        && handleCommits.every((entry) => samePosition(entry.from, entry.to, 0.000001)),
    'bounded Spatial provenance records orientation commits whose position delta is exactly zero');
    check(handleCommits.some((entry) => entry.toOrientation > entry.fromOrientation)
        && handleCommits.some((entry) => entry.toOrientation < entry.fromOrientation),
    'provenance preserves both opening and closing angle direction');
    check(play.moveNetwork.history.length <= 24
        && play.spatial.getRecent(99).length <= 24
        && play.moveInteraction.history.length <= 24,
    'Move, Spatial and Interaction provenance remain bounded');

    stopPlay(doc); await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'STOP restores original handle position, closed angle and authored MapData byte-identically');

    const matrix = [];
    for (const [label, bytes, expectedAngle, expectedAvailable] of [
        ['CLOSED', closedBytes, MECHANICAL_VALVE_CLOSED_ANGLE, false],
        ['PARTIAL', partialBytes, earlyCommitted, false],
        ['OPEN', openBytes, MECHANICAL_VALVE_OPEN_ANGLE, true],
        ['RECLOSED', reclosedBytes, MECHANICAL_VALVE_CLOSED_ANGLE, false],
    ]) {
        const loaded = await loadSnapshot(api, doc, win, bytes);
        const valid = loaded.exact
            && samePosition(position(loaded.play, MECHANICAL_VALVE_HANDLE_ID), handleStart)
            && sameAngle(orientation(loaded.play), expectedAngle, 0.000001)
            && outputAvailable(loaded.play) === expectedAvailable;
        matrix.push({ label, bytes: bytes.length, exact: loaded.exact, valid, angle: orientation(loaded.play) });
        check(valid, `${label} reload is byte-identical to itself and current orientation alone restores function [${bytes.length} bytes]`);
        stopPlay(doc); await frame(win);
    }

    api.loadMap(JSON.parse(authoredBytes));
    await frame(win);
    play = await freshPlay(api, doc, win);
    check(sameAngle(orientation(play), MECHANICAL_VALVE_CLOSED_ANGLE, 0.000001)
        && samePosition(position(play, MECHANICAL_VALVE_HANDLE_ID), handleStart)
        && !outputAvailable(play),
    'fresh restart restores closed physical truth with no stale Move or availability');
    check(play.spatial.getRecent(99).length === 0
        && play.moveInteraction.history.every((entry) => entry.type !== 'direct-control.rejected'),
    'fresh restart retains no stale spatial or rejected-interaction provenance');

    // A Scene-driven Spatial Commit can change World angle without accepting
    // a new Move. The ordinary PLAY update must then refresh its highlight.
    const feedbackMove = play.moveNetwork.currentMoveId;
    const feedbackPhase = play.moveNetwork.currentPhase;
    check(!play.moveInteraction.getInspection().availableIds.includes(MECHANICAL_VALVE_DOWNSTREAM_ID),
        'closed World angle begins with no downstream direct-control highlight');
    play.scene.triggerEvent(MECHANICAL_VALVE_EVENTS.open);
    const feedbackMotion = play.presentation._motion.get(MECHANICAL_VALVE_HANDLE_ID)?.transient;
    feedbackMotion.startedAt = win.performance.now() - feedbackMotion.clip.duration - 4;
    const feedbackCommit = play.scene.triggerEvent(MECHANICAL_VALVE_EVENTS.openCommit);
    play.moveInteraction.update();
    const feedbackDiscovery = discoverOutputUse(play);
    check(feedbackCommit.fired && sameAngle(orientation(play), MECHANICAL_VALVE_OPEN_ANGLE, 0.000001)
        && play.moveNetwork.currentMoveId === feedbackMove && play.moveNetwork.currentPhase === feedbackPhase
        && outputAvailable(play) && feedbackDiscovery?.available === true,
        'Spatial Commit changes orientation while Move and phase stay fixed; discovery reads current World');
    check(play.moveInteraction.getInspection().availableIds.includes(MECHANICAL_VALVE_DOWNSTREAM_ID)
        && play.presentation.getActiveResponseNames(MECHANICAL_VALVE_DOWNSTREAM_ID).includes('availableAction'),
        'direct-control highlight follows committed orientation without a Move or phase change');
    check(play.moveNetwork.requestMove(MECHANICAL_VALVE_MOVE_IDS.downstream, { cause: 'availability-feedback-validation' }).accepted,
        'request-time authority accepts the current committed orientation independently of highlight');
    const finalHandlePosition = position(play, MECHANICAL_VALVE_HANDLE_ID);
    stopPlay(doc); await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'repeated PLAY/STOP remains byte-identical');

    check(MECHANICAL_VALVE_PRESSURE.authoritativePlanarOrientation.startsWith('GENERALITY PROVEN')
        && MECHANICAL_VALVE_PRESSURE.orientationAvailability.startsWith('GENERALITY PROVEN'),
    'verdict promotes orientation and its finite receptor through independent creation evidence');
    check(Object.entries(MECHANICAL_VALVE_PRESSURE)
        .filter(([key]) => !['authoritativePlanarOrientation', 'orientationAvailability'].includes(key))
        .every(([, value]) => value.startsWith('NOT EARNED')),
    'mechanism state, predicates, tolerance abstraction, snapping, Transform, hierarchy, RotationSystem, physics and collision remain unearned');

    lines.push(`[OBSERVATION] ${JSON.stringify({
        authoredBytes: authoredBytes.length,
        saveReloadMatrix: matrix,
        positionInvariant: { before: handleStart, after: finalHandlePosition },
        angles: { closed: MECHANICAL_VALVE_CLOSED_ANGLE, open: MECHANICAL_VALVE_OPEN_ANGLE },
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
        authoringDelta: MECHANICAL_VALVE_AUTHORING_DELTA,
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
    window.__mechanicalValve = { map, frame: iframe };
}

run().catch((error) => {
    failures++;
    resultEl.textContent = [...lines, `[ERROR] ${error.stack ?? error.message}`, `Checks: ${checks}`, `Failures: ${failures}`].join('\n');
    resultEl.className = 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
});
