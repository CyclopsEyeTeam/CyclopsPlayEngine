import {
    createPersistentWorldTransformationMapData,
    PERSISTENT_WORLD_TRANSFORMATION_SCENE_ID,
    PERSISTENT_WORLD_TRANSFORMATION_NETWORK_ID,
    PERSISTENT_WORLD_TRANSFORMATION_ROUTE_ID,
    PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS,
    PERSISTENT_WORLD_TRANSFORMATION_EVENTS,
    PERSISTENT_WORLD_TRANSFORMATION_PRESSURE,
    WALKWAY_PLANK_BODY_ID,
    WALKWAY_PLANK_ID,
    WALKWAY_STORAGE_POSITION,
    WALKWAY_INSTALLED_POSITION,
    WALKWAY_MARK_START_POSITION,
    WALKWAY_MARK_HOME_POSITION,
    WALKWAY_MARK_FAR_POSITION,
    getWalkwayPlankPartIds,
} from '../src/content/seed/persistentWorldTransformationVignette.js?v=1';
import { createMidTraversalRouteWithdrawalMapData } from '../src/content/seed/midTraversalRouteWithdrawalVignette.js?v=persistent-world-transformation-v1-1';
import { DRAWPLAYER_COMPOUND_ID, DRAWPLAYER_CORE_ID } from '../src/content/seed/drawplayerMarkIIIWorldVignette.js?v=persistent-world-transformation-v1-1';
// The focused page serializes the Map iframe's runtime World directly. Load
// the same definitions in this realm so extractParams has production parity.
import '../src/content/entities.js?v=persistent-world-transformation-v1-1';
import '../src/content/drawplayerMarkI.js?v=drawplayer-mark-i-1';
import { serializeWorld } from '../src/content/MapSerializer.js?v=persistent-world-transformation-v1-2';

const resultEl = document.getElementById('result');
const lines = [];
let checks = 0;
let failures = 0;
const check = (condition, message) => {
    checks++;
    lines.push(`${condition ? '[PASS]' : '[FAIL]'} ${message}`);
    if (!condition) failures++;
};
const near = (a, b, epsilon = 0.8) => Math.abs(a - b) <= epsilon;
const samePosition = (a, b, epsilon = 0.8) => near(a.x, b.x, epsilon) && near(a.y, b.y, epsilon);
const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
const frame = (win) => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    win.requestAnimationFrame(finish);
    win.setTimeout(finish, 60);
});

async function bootMap() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?persistent-world-transformation-v1=${Date.now()}`;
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
const position = (play, id) => ({ ...play.world.getEntity(id).position });
const compoundAnchor = (play, id) => ({ ...play.world.compounds.find((entry) => entry.id === id).anchor });
const request = (play, moveId) => {
    const result = play.moveNetwork.requestMove(moveId, { cause: 'persistent-world-validation' });
    tick(play);
    return result;
};
const outgoing = (play, moveId) => play.moveNetwork.getOutgoingMoves().find((entry) => entry.move?.id === moveId);
const available = (play, moveId) => outgoing(play, moveId)?.available === true;
const discoverRole = (play, entityId, roleId) => play.engine.interactionSystem
    .discover(play.player, play.world.getEntity(entityId), play.world)
    .find((entry) => entry.id === `move-control:${roleId}`);

function requestCachedInteraction(play, entityId, discovered) {
    const before = play.moveNetwork.currentMoveId;
    const rejected = play.moveInteraction.history.filter((entry) => entry.type === 'direct-control.rejected').length;
    play.engine.intentSystem.setIntent(play.player.id, {
        type: 'interact', targetId: entityId, interactionId: discovered.id,
    });
    tick(play);
    return {
        rejected: play.moveInteraction.history.filter((entry) => entry.type === 'direct-control.rejected').length === rejected + 1,
        stableMove: play.moveNetwork.currentMoveId === before,
        action: play.engine.actionSystem.getCurrentAction(play.player.id),
    };
}

function plankPositions(play) {
    return Object.fromEntries(getWalkwayPlankPartIds().map((id) => [id, position(play, id)]));
}
function positionsEqual(a, b) {
    return Object.keys(a).every((id) => samePosition(a[id], b[id]));
}

async function freshPlay(api, doc, win) {
    if (api.playMode.active) stopPlay(doc);
    await frame(win);
    startPlay(doc);
    await frame(win);
    tick(api.playMode);
    return api.playMode;
}

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const markII = await fetch('../src/content/seed/drawplayer-mark-ii.map.json').then((response) => response.json());
    const parent = createMidTraversalRouteWithdrawalMapData(markII);
    const map = createPersistentWorldTransformationMapData(markII);
    const id = PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS;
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
        `broken walkway authoring survives save/reload byte-identically [${authoredBytes.length} bytes]`);
    check(map.sceneId === PERSISTENT_WORLD_TRANSFORMATION_SCENE_ID
        && map.moveNetworkDefinition.id === PERSISTENT_WORLD_TRANSFORMATION_NETWORK_ID,
    'creation is one derived Scene and finite Move Network on the canonical parent');
    check(map.entities.length === parent.entities.length + 7 && map.compounds.length === parent.compounds.length + 1,
        'one real three-part plank and four readable world surfaces are the only entity/compound additions');
    check(map.motionClips.length === parent.motionClips.length + 10
        && map.sceneDefinition.bindings.length === parent.sceneDefinition.bindings.length + 28,
    'authored Motion and Scene additions remain creation-local');
    check(map.moveNetworkDefinition.moves.length === parent.moveNetworkDefinition.moves.length + 28
        && map.moveNetworkDefinition.routes.length === parent.moveNetworkDefinition.routes.length + 1
        && map.moveNetworkDefinition.directControl.roles.length === parent.moveNetworkDefinition.directControl.roles.length + 5,
    'finite authored graph delta is explicit and contains no hidden runtime task state');
    check(map.moveNetworkDefinition.routes.some((route) => route.id === PERSISTENT_WORLD_TRANSFORMATION_ROUTE_ID),
        'the full transformation, departure, return and reuse path is inspectable as authored guidance');
    check(!JSON.stringify(map).includes('bridgeInstalled') && !JSON.stringify(map).includes('walkwayRepaired'),
        'MapData contains no installed/repair progression flag');
    const spatialLinks = map.moveNetworkDefinition.links.filter((link) => link.requiresEntityPositions?.length);
    check(spatialLinks.length === 5 && spatialLinks.every((link) => link.requiresEntityPositions.length === 3),
        'only five finite links read the three plank-part World positions');

    let play = await freshPlay(api, doc, win);
    const initialPlank = plankPositions(play);
    check(samePosition(position(play, WALKWAY_PLANK_BODY_ID), WALKWAY_STORAGE_POSITION)
        && play.spatial.getActiveTranslationFollows().length === 0,
    'WORLD BEFORE contains one independent plank at its authored storage position');
    check(!available(play, id.crossOut)
        && outgoing(play, id.crossOut)?.reason?.startsWith('required-entity-not-at-position:'),
    'the unusable gap rejects traversal from current physical World truth');
    check(!request(play, id.crossOut).accepted && samePosition(position(play, WALKWAY_PLANK_BODY_ID), WALKWAY_STORAGE_POSITION),
        'direct traversal attempts before installation fail without moving or duplicating the plank');
    check(discoverRole(play, WALKWAY_PLANK_BODY_ID, 'broken-walkway-work')?.available === true
        && discoverRole(play, WALKWAY_PLANK_BODY_ID, 'broken-walkway-cross')?.available === false,
    'real Interaction exposes physical work while withholding crossing');

    check(request(play, id.approach).accepted, 'explicit work begins through the authored approach');
    setProgress(play, 'broken-walkway-approach-v1', 0.08);
    check(request(play, id.approachInterrupt).accepted, 'early approach interruption commits honest current position');
    check(play.spatial.getActiveTranslationFollows().length === 0
        && !samePosition(compoundAnchor(play, DRAWPLAYER_COMPOUND_ID), WALKWAY_MARK_START_POSITION),
    'pre-acquisition interruption creates no phantom plank relationship');
    check(request(play, id.approachResume).accepted, 'approach resumes the same paused playhead');
    finishCurrent(play);
    check(request(play, id.acquire).accepted
        && play.spatial.getActiveTranslationFollows().length === 3,
    'Mark acquires the existing three-part plank through ordinary translation-follow relationships');
    setProgress(play, 'broken-walkway-acquire-v1', 0.32);
    check(request(play, id.acquireInterrupt).accepted, 'acquisition is interruptible shortly after pickup begins');
    const acquiredCommitted = plankPositions(play);
    check(positionsEqual(initialPlank, acquiredCommitted)
        && play.spatial.getActiveTranslationFollows().every((entry) => entry.carrierId),
    'acquire interruption pauses the real hand performance while the same plank relationship remains live');
    check(request(play, id.acquireResume).accepted, 'acquisition resumes without duplicating the plank or relationship');
    finishCurrent(play);

    check(request(play, id.carry).accepted, 'the same world plank begins physical transport');
    setProgress(play, 'broken-walkway-carry-v1', 0.52);
    const presentedMid = play.spatial.inspect(WALKWAY_PLANK_BODY_ID, { nowMs: win.performance.now() });
    check(!samePosition(presentedMid.worldPosition, presentedMid.presentedPosition),
        'mid-transport Presentation advances while committed World truth remains inspectable');
    check(request(play, id.carryInterrupt).accepted, 'mid-transport interruption uses existing Spatial Commit');
    const carriedMid = plankPositions(play);
    check(!positionsEqual(acquiredCommitted, carriedMid)
        && samePosition(position(play, WALKWAY_PLANK_BODY_ID), play.spatial.inspect(WALKWAY_PLANK_BODY_ID).presentedPosition),
    'interruption commits the real plank position without a hidden teleport');
    const duringInstallSnapshot = serializeWorld(play.world);
    check(!('currentMoveId' in duringInstallSnapshot) && !('runtimeRelationships' in duringInstallSnapshot)
        && !('motionPlayheads' in duringInstallSnapshot),
    'live-state save is honestly unsupported: committed World truth serializes, in-flight Move/Motion/relationship state does not');
    check(request(play, id.carryResume).accepted, 'transport resumes the same real playhead after the committed midpoint');
    finishCurrent(play);

    check(request(play, id.align).accepted, 'plank enters the bounded final alignment performance');
    setProgress(play, 'broken-walkway-align-v1', 0.94);
    check(!available(play, id.crossOut) && !request(play, id.crossOut).accepted,
        'one playhead before the installation boundary cannot authorize traversal');
    check(request(play, id.alignInterrupt).accepted, 'near-install interruption commits almost-aligned truth without claiming installation');
    const nearInstalled = position(play, WALKWAY_PLANK_BODY_ID);
    check(!samePosition(nearInstalled, WALKWAY_INSTALLED_POSITION, 0.05)
        && !available(play, id.crossOut),
    'a nearly installed plank remains physically and semantically non-traversable');
    check(request(play, id.alignResume).accepted, 'near-boundary alignment resumes its actual playhead');
    finishCurrent(play);
    check(request(play, id.seat).accepted, 'explicit seating acknowledges the physical fit without committing World position');
    finishCurrent(play);
    check(!samePosition(position(play, WALKWAY_PLANK_BODY_ID), WALKWAY_INSTALLED_POSITION, 0.05)
        && play.spatial.getActiveTranslationFollows().length === 3,
    'completed seat pixels remain held by the real carrier until the explicit final commit/release');
    check(request(play, id.release).accepted, 'final release performs the installation Spatial Commit exactly once');
    const installedPlank = plankPositions(play);
    check(samePosition(position(play, WALKWAY_PLANK_BODY_ID), WALKWAY_INSTALLED_POSITION)
        && play.spatial.getActiveTranslationFollows().length === 0,
    'WORLD AFTER contains the released plank at its committed bridge position');
    const installCommits = play.spatial.getRecent(24).filter((entry) => entry.type === 'spatial.committed'
        && entry.entities?.some((entity) => entity.entityId === WALKWAY_PLANK_BODY_ID));
    check(installCommits.length >= 1
        && new Set(installCommits.at(-1).entities.filter((entry) => getWalkwayPlankPartIds().includes(entry.entityId)).map((entry) => entry.entityId)).size === 3,
    'one explicit carrier commit advances all three ordinary plank entities together');
    const afterRelease = request(play, id.release);
    check(!afterRelease.accepted && positionsEqual(installedPlank, plankPositions(play)),
        'rapid repeated installation input cannot duplicate Motion, relationship or Spatial Commit');
    finishCurrent(play);
    check(request(play, id.settle).accepted, 'Mark steps clear of the installed object');
    finishCurrent(play);
    check(request(play, id.settleArrive).accepted, 'settle arrival commits Mark independently of the plank');
    check(available(play, id.crossOut)
        && !available(play, id.approach),
    'traversal becomes available only after current physical plank truth is installed');

    const installedSnapshot = serializeWorld(play.world);
    const installedBytes = JSON.stringify(installedSnapshot);
    check(installedSnapshot.compounds.find((entry) => entry.id === WALKWAY_PLANK_ID)?.anchor.x === WALKWAY_INSTALLED_POSITION.x
        && installedSnapshot.entities.filter((entry) => getWalkwayPlankPartIds().includes(entry.id)).length === 3,
    `post-install save contains one transformed plank Compound and no hidden original [${installedBytes.length} bytes]`);
    check(request(play, id.crossOut).accepted, 'Mark legitimately begins traversal over the installed world object');
    setProgress(play, 'broken-walkway-cross-out-v1', 0.46);
    check(request(play, id.crossOutInterrupt).accepted, 'walkway traversal retains ordinary interruption semantics');
    check(request(play, id.crossOutResume).accepted, 'interrupted crossing resumes the same playhead');
    finishCurrent(play);
    check(request(play, id.crossOutArrive).accepted
        && samePosition(compoundAnchor(play, DRAWPLAYER_COMPOUND_ID), WALKWAY_MARK_FAR_POSITION)
        && positionsEqual(installedPlank, plankPositions(play)),
    'arrival commits Mark on the far platform while the plank remains unchanged');
    check(request(play, id.leave).accepted, 'Mark leaves the immediate transformed-place context');
    finishCurrent(play);
    check(request(play, id.leaveArrive).accepted && positionsEqual(installedPlank, plankPositions(play)),
        'the installed world remains true while Mark is elsewhere');
    check(request(play, id.return).accepted, 'Mark later returns without replaying installation');
    finishCurrent(play);
    check(request(play, id.returnArrive).accepted && available(play, id.crossHome),
        'return rediscovers the route from the still-installed physical plank');
    check(request(play, id.crossHome).accepted, 'the transformed world enables the new return possibility');
    finishCurrent(play);
    check(request(play, id.crossHomeArrive).accepted
        && samePosition(compoundAnchor(play, DRAWPLAYER_COMPOUND_ID), WALKWAY_MARK_HOME_POSITION)
        && positionsEqual(installedPlank, plankPositions(play)),
    'Mark reuses the same persistent plank and returns home with coherent World truth');
    const sceneEvents = play.scene.getRecentEvents(24);
    check(sceneEvents.some((entry) => entry.event === PERSISTENT_WORLD_TRANSFORMATION_EVENTS.release)
        && sceneEvents.some((entry) => entry.event === PERSISTENT_WORLD_TRANSFORMATION_EVENTS.crossHomeArrive),
    'bounded Scene provenance reconstructs installation, departure, return and reuse');
    check(play.moveNetwork.history.length <= 24 && play.moveInteraction.history.length <= 24
        && play.spatial.getRecent(99).length <= 24 && sceneEvents.length <= 24,
    'Move, Interaction, Spatial and Scene histories remain bounded');

    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'STOP discards transformed runtime truth and restores the authored broken walkway byte-identically');

    api.loadMap(JSON.parse(installedBytes));
    await frame(win);
    const reloadedInstalledBytes = JSON.stringify(api.serializeCurrent());
    check(reloadedInstalledBytes === installedBytes,
        'post-install MapData reload is byte-identical');
    play = await freshPlay(api, doc, win);
    check(play.moveNetwork.currentMoveId === 'idle'
        && samePosition(position(play, WALKWAY_PLANK_BODY_ID), WALKWAY_INSTALLED_POSITION)
        && available(play, id.crossOut) && !available(play, id.approach),
    'reload derives traversal from transformed World positions without replaying installation or restoring a progression flag');
    check(play.spatial.getActiveTranslationFollows().length === 0
        && !play.presentation.getActiveMotion(WALKWAY_PLANK_BODY_ID, 'ambient'),
    'reload contains no stale manipulation relationship or installation Motion');
    const cachedCross = discoverRole(play, WALKWAY_PLANK_BODY_ID, 'broken-walkway-cross');
    check(cachedCross?.available === true, 'a genuine cross interaction can be discovered from installed current truth');
    for (const partId of getWalkwayPlankPartIds()) play.world.getEntity(partId).position.x += 24;
    play.world.compounds.find((entry) => entry.id === WALKWAY_PLANK_ID).anchor.x += 24;
    play.moveInteraction.update(true);
    const stale = requestCachedInteraction(play, WALKWAY_PLANK_BODY_ID, cachedCross);
    check(stale.rejected && stale.stableMove && !stale.action && !available(play, id.crossOut),
        'a cached traversal interaction revalidates and rejects when current plank truth is physically withdrawn');
    for (const partId of getWalkwayPlankPartIds()) play.world.getEntity(partId).position.x -= 24;
    play.world.compounds.find((entry) => entry.id === WALKWAY_PLANK_ID).anchor.x -= 24;
    play.moveInteraction.update(true);
    check(available(play, id.crossOut),
        'restoring the physical plank position restores availability without changing historical provenance');
    stopPlay(doc);
    await frame(win);

    api.loadMap(JSON.parse(authoredBytes));
    await frame(win);
    play = await freshPlay(api, doc, win);
    check(samePosition(position(play, WALKWAY_PLANK_BODY_ID), WALKWAY_STORAGE_POSITION)
        && !available(play, id.crossOut) && available(play, id.approach),
    'fresh PLAY begins deterministically from the canonical broken-world truth');
    check(play.spatial.getActiveTranslationFollows().length === 0
        && !play.scene.getRecentEvents(99).some((entry) => Object.values(PERSISTENT_WORLD_TRANSFORMATION_EVENTS).includes(entry.event)),
    'restart contains no stale relationship, traversal, installation or provenance');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'repeated PLAY/STOP leaves authored MapData exact');
    check(PERSISTENT_WORLD_TRANSFORMATION_PRESSURE.spatialAvailabilityReceptor.startsWith('EARNED')
        && Object.entries(PERSISTENT_WORLD_TRANSFORMATION_PRESSURE)
            .filter(([key]) => key !== 'spatialAvailabilityReceptor' && key !== 'liveRuntimeSave')
            .every(([, value]) => value.startsWith('NOT EARNED')),
    'only the narrow current-position availability receptor is promoted; speculative systems remain unearned');

    lines.push(`[OBSERVATION] ${JSON.stringify({ authoredBytes: authoredBytes.length, installedBytes: installedBytes.length, initialPlank, installedPlank, graph: { moves: map.moveNetworkDefinition.moves.length, links: map.moveNetworkDefinition.links.length, routes: map.moveNetworkDefinition.routes.length, roles: map.moveNetworkDefinition.directControl.roles.length } })}`);

    if (persist) {
        api.loadMap(structuredClone(map));
        await frame(win);
        api.saveToLocalStorage();
    } else iframe.remove();

    resultEl.textContent = [...lines, `Checks: ${checks}`, `Failures: ${failures}`].join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__persistentWorldTransformation = { map, frame: iframe };
}

run().catch((error) => {
    failures++;
    resultEl.textContent = [...lines, `[ERROR] ${error.stack ?? error.message}`, `Checks: ${checks}`, `Failures: ${failures}`].join('\n');
    resultEl.className = 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
});
