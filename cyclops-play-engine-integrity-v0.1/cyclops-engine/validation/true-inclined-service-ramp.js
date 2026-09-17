import {
    createTrueInclinedServiceRampMapData,
    TRUE_INCLINED_RAMP_SCENE_ID,
    TRUE_INCLINED_RAMP_NETWORK_ID,
    TRUE_INCLINED_RAMP_ROUTE_ID,
    TRUE_INCLINED_RAMP_ANGLE,
    TRUE_INCLINED_RAMP_POSITIONS,
    TRUE_INCLINED_RAMP_CLIPS,
    TRUE_INCLINED_RAMP_PRESSURE,
    ORIENTATION_TOLERANCE,
    inclinedRampPositionRequirements,
    inclinedRampOrientationRequirements,
    walkwayOrientationRequirements,
} from '../src/content/seed/trueInclinedServiceRampVignette.js?v=1';
import {
    createBrokenWalkwayRemovalReuseMapData,
    BROKEN_WALKWAY_REUSE_ROUTE_ID,
    BROKEN_WALKWAY_REUSE_MOVE_IDS,
    BROKEN_WALKWAY_REUSE_CLIPS,
} from '../src/content/seed/brokenWalkwayRemovalReuseVignette.js?v=true-inclined-service-ramp-v1-1';
import {
    PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS,
    WALKWAY_STORAGE_POSITION,
    WALKWAY_INSTALLED_POSITION,
    getWalkwayPlankPartIds,
    walkwayInstalledRequirements,
} from '../src/content/seed/persistentWorldTransformationVignette.js?v=true-inclined-service-ramp-v1-1';
import {
    DOWNSTREAM_PARTICIPANT_CORE_ID,
    DOWNSTREAM_PARTICIPANT_LENS_ID,
} from '../src/content/seed/installedBeamDownstreamTaskVignette.js?v=true-inclined-service-ramp-v1-1';
import { FIELD_SERVICE_POSITIONS } from '../src/content/seed/twoZoneFieldServiceVignette.js?v=true-inclined-service-ramp-v1-1';
import '../src/content/entities.js?v=true-inclined-service-ramp-v1-1';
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
const near = (a, b, epsilon = 0.8) => Math.abs(a - b) <= epsilon;
const samePosition = (a, b, epsilon = 0.8) => near(a.x, b.x, epsilon) && near(a.y, b.y, epsilon);
const sameAngle = (a, b, epsilon = ORIENTATION_TOLERANCE) => Math.abs(a - b) <= epsilon;
const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
const frame = (win) => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    win.requestAnimationFrame(finish);
    win.setTimeout(finish, 60);
});

async function bootMap() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?true-inclined-service-ramp-v1=${Date.now()}`;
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
function setProgress(play, clipIds, fraction) {
    const wanted = new Set(clipIds);
    const now = play.canvas.ownerDocument.defaultView.performance.now();
    let found = 0;
    for (const slots of play.presentation._motion.values()) {
        for (const entry of Object.values(slots)) {
            if (!entry?.clip || !wanted.has(entry.clip.id) || entry.clip.loop || Number.isFinite(entry.pausedAtMs)) continue;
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
const request = (play, moveId) => {
    const result = play.moveNetwork.requestMove(moveId, { cause: 'true-inclined-service-ramp-validation' });
    tick(play);
    return result;
};
const outgoing = (play, moveId) => play.moveNetwork.getOutgoingMoves().find((entry) => entry.move?.id === moveId);
const available = (play, moveId) => outgoing(play, moveId)?.available === true;
const allAtAngle = (play, expected, epsilon = ORIENTATION_TOLERANCE) => getWalkwayPlankPartIds()
    .every((id) => sameAngle(orientation(play, id), expected, epsilon));
const positionsMet = (play, requirements) => requirements.every((requirement) => (
    samePosition(position(play, requirement.entityId), requirement.position, requirement.tolerance)
));
const noFunction = (play) => !available(play, PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS.crossOut)
    && !available(play, BROKEN_WALKWAY_REUSE_MOVE_IDS.trolleyAscend);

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

function completePrimaryWalkway(play) {
    const id = PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS;
    const sequence = [
        id.approach, id.acquire, id.carry, id.align, id.seat, id.release,
        id.settle, id.settleArrive, id.crossOut, id.crossOutArrive,
        id.leave, id.leaveArrive, id.return, id.returnArrive,
        id.crossHome, id.crossHomeArrive,
    ];
    for (const moveId of sequence) {
        if (!request(play, moveId).accepted) return { accepted: false, failedAt: moveId };
        if (![id.settleArrive, id.crossOutArrive, id.leaveArrive, id.returnArrive, id.crossHomeArrive].includes(moveId)) finishCurrent(play);
    }
    return { accepted: true };
}

const discoverRampUse = (play) => play.engine.interactionSystem
    .discover(play.player, entity(play, getWalkwayPlankPartIds()[0]), play.world)
    .find((entry) => entry.id === 'move-control:broken-walkway-ramp-use');
function requestCachedRampUse(play, discovered) {
    const before = play.moveNetwork.currentMoveId;
    const rejected = play.moveInteraction.history.filter((entry) => entry.type === 'direct-control.rejected').length;
    play.engine.intentSystem.setIntent(play.player.id, {
        type: 'interact', targetId: getWalkwayPlankPartIds()[0], interactionId: discovered.id,
    });
    tick(play);
    return {
        rejected: play.moveInteraction.history.filter((entry) => entry.type === 'direct-control.rejected').length === rejected + 1,
        stableMove: play.moveNetwork.currentMoveId === before,
        action: play.engine.actionSystem.getCurrentAction(play.player.id),
    };
}

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const markII = await fetch('../src/content/seed/drawplayer-mark-ii.map.json').then((response) => response.json());
    const parent = createBrokenWalkwayRemovalReuseMapData(markII);
    const map = createTrueInclinedServiceRampMapData(markII);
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
        `inclined-ramp authoring survives save/reload byte-identically [${authoredBytes.length} bytes]`);
    check(map.sceneId === TRUE_INCLINED_RAMP_SCENE_ID
        && map.sceneDefinition.id === TRUE_INCLINED_RAMP_SCENE_ID
        && map.moveNetworkDefinition.id === TRUE_INCLINED_RAMP_NETWORK_ID,
    'one evolved Scene and Move Network conduct the true incline');
    check(map.entities.length + 1 === 73 && map.entities.length === parent.entities.length,
        'the creation retains the canonical 73 World entities including Player');
    check(map.compounds.length === parent.compounds.length
        && getWalkwayPlankPartIds().every((id) => map.entities.some((entry) => entry.id === id)),
    'the exact three plank entities and existing arrangement metadata are reused');
    check(map.motionClips.length === parent.motionClips.length + 4
        && map.sceneDefinition.bindings.length === parent.sceneDefinition.bindings.length,
    'authoring delta is four Motion clips and zero Scene bindings/events');
    check(map.moveNetworkDefinition.moves.length === parent.moveNetworkDefinition.moves.length
        && map.moveNetworkDefinition.links.length === parent.moveNetworkDefinition.links.length
        && map.moveNetworkDefinition.routes.length === parent.moveNetworkDefinition.routes.length
        && map.moveNetworkDefinition.directControl.roles.length === parent.moveNetworkDefinition.directControl.roles.length,
    'no Moves, links, routes, roles, entities or Compounds were added');
    check(map.moveNetworkDefinition.routes.some((route) => route.id === TRUE_INCLINED_RAMP_ROUTE_ID)
        && !map.moveNetworkDefinition.routes.some((route) => route.id === BROKEN_WALKWAY_REUSE_ROUTE_ID),
    'the existing contextual route is renamed as the inspectable incline proof');
    const orientationLinks = map.moveNetworkDefinition.links.filter((link) => link.requiresEntityOrientations?.length);
    check(orientationLinks.length > 0 && orientationLinks.every((link) => link.requiresEntityOrientations.length === 3),
        'finite links declare three explicit ordinary-entity orientation requirements');
    check(orientationLinks.some((link) => link.requiresEntityOrientations.every((entry) => entry.orientation === TRUE_INCLINED_RAMP_ANGLE))
        && orientationLinks.some((link) => link.requiresEntityOrientations.every((entry) => entry.orientation === 0)),
    'ramp and walkway physical uses require their distinct authored angles');
    check(map.entities.filter((entry) => getWalkwayPlankPartIds().includes(entry.id)).every((entry) => !('orientation' in entry)),
        'stored authored plank uses the backward-compatible implicit zero angle');
    const plankEntries = map.entities.filter((entry) => getWalkwayPlankPartIds().includes(entry.id));
    check(plankEntries.every((entry) => !('transform' in entry) && !('mode' in entry) && !('capabilities' in entry))
        && orientationLinks.every((link) => !('predicate' in link) && !('conditions' in link)),
    'the plank and links contain no Transform, mode, capability or predicate fiction');

    let play = await freshPlay(api, doc, win);
    const ids = getWalkwayPlankPartIds();
    check(samePosition(position(play, ids[0]), WALKWAY_STORAGE_POSITION) && allAtAngle(play, 0) && noFunction(play),
        'STORED begins with authoritative zero angles and neither physical function');
    check(ids.every((id) => sameAngle(play.presentation.getState(entity(play, id), performance.now()).rotation, 0)),
        'renderer-facing Presentation agrees with stored World orientation');

    const primary = completePrimaryWalkway(play);
    check(primary.accepted, `the established stored → walkway → cross → return path remains honest${primary.failedAt ? ` (${primary.failedAt})` : ''}`);
    check(positionsMet(play, walkwayInstalledRequirements()) && allAtAngle(play, 0)
        && available(play, PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS.crossOut),
    'WALKWAY requires correct positions and horizontal World orientation');
    entity(play, ids[0]).orientation = ORIENTATION_TOLERANCE * 1.5;
    check(!available(play, PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS.crossOut)
        && outgoing(play, PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS.crossOut)?.reason?.startsWith('required-entity-not-at-orientation'),
    'walkway coordinates with a physically wrong body angle reject');
    entity(play, ids[0]).orientation = ORIENTATION_TOLERANCE * 0.5;
    check(available(play, PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS.crossOut),
        'an explicitly authored near-angle tolerance remains deterministic');
    entity(play, ids[0]).orientation = 0;
    const walkwayBytes = JSON.stringify(serializeWorld(play.world));

    const id = BROKEN_WALKWAY_REUSE_MOVE_IDS;
    check(request(play, id.removeAcquire).accepted, 'the same installed plank is acquired through translation follow');
    finishCurrent(play);
    check(request(play, id.removeLift).accepted
        && setProgress(play, [BROKEN_WALKWAY_REUSE_CLIPS.removeLift.id], 0.16) > 0,
    'removal from the walkway begins at a meaningful playhead');
    check(request(play, id.removeLiftInterrupt).accepted && allAtAngle(play, 0) && noFunction(play),
        'removal interruption commits position without inventing orientation');
    check(request(play, id.removeLiftResume).accepted, 'walkway removal resumes its actual playhead');
    finishCurrent(play);
    check(request(play, id.removeCommit).accepted && allAtAngle(play, 0),
        'explicit removal commit retains the real level carried plank');
    finishCurrent(play);
    check(request(play, id.carryToRamp).accepted
        && setProgress(play, [BROKEN_WALKWAY_REUSE_CLIPS.carryToRamp.id], 0.52) > 0,
    'TRANSIT carries the same level plank toward the ramp bay');
    check(request(play, id.carryToRampInterrupt).accepted && noFunction(play) && allAtAngle(play, 0),
        'mid-transit commit authorizes neither contextual function');
    const transitBytes = JSON.stringify(serializeWorld(play.world));
    check(!transitBytes.includes('motionPlayhead') && !transitBytes.includes('translationFollow'),
        'in-transit save contains current World truth and no transient carrier/playhead');
    check(request(play, id.carryToRampResume).accepted, 'transport resumes the same real playhead');
    finishCurrent(play);

    const inclineClips = [
        BROKEN_WALKWAY_REUSE_CLIPS.rampAlign.id,
        BROKEN_WALKWAY_REUSE_CLIPS.braceRaise.id,
        TRUE_INCLINED_RAMP_CLIPS.rightIncline.id,
        TRUE_INCLINED_RAMP_CLIPS.bodyIncline.id,
    ];
    check(request(play, id.rampAlign).accepted && setProgress(play, inclineClips, 0.08) >= 4,
        'genuine inclination begins through concurrent authored Motion');
    const beginning = play.spatial.inspect(ids[0]);
    check(sameAngle(beginning.worldOrientation, 0, 0.0001)
        && Math.abs(beginning.motionOrientation) > 0.0001
        && Math.abs(beginning.presentedOrientation) > 0.0001,
    'beginning rotation is visibly presented while World remains unchanged before commit');
    check(request(play, id.rampAlignInterrupt).accepted
        && orientation(play, ids[0]) < 0
        && orientation(play, ids[0]) > TRUE_INCLINED_RAMP_ANGLE
        && noFunction(play),
    'early interruption commits the sampled partial angle as World truth without authorizing the ramp');
    const beginningAngle = orientation(play, ids[0]);
    check(request(play, id.rampAlignResume).accepted && setProgress(play, inclineClips, 0.5) >= 4
        && request(play, id.rampAlignInterrupt).accepted,
    'mid-rotation interruption uses the existing resume/replacement language');
    const midAngle = orientation(play, ids[0]);
    check(midAngle < beginningAngle && midAngle > TRUE_INCLINED_RAMP_ANGLE
        && sameAngle(play.spatial.inspect(ids[0]).presentedOrientation, midAngle, 0.001),
    'mid-rotation World and pixels remain continuous at the commit boundary');
    const partialBytes = JSON.stringify(serializeWorld(play.world));
    check(partialBytes.includes('"orientation"') && noFunction(play),
        'partially rotated committed World state serializes authoritatively while remaining functionless');
    check(request(play, id.rampAlignResume).accepted && setProgress(play, inclineClips, 0.88) >= 4
        && request(play, id.rampAlignInterrupt).accepted,
    'near-final interruption commits the actual later playhead without snapping');
    const nearFinalAngle = orientation(play, ids[0]);
    check(Math.abs(nearFinalAngle - TRUE_INCLINED_RAMP_ANGLE) > ORIENTATION_TOLERANCE
        && !available(play, id.trolleyAscend),
    'near-final inclination remains physically insufficient before exact commit');
    check(request(play, id.rampAlignResume).accepted, 'final incline resumes from the same paused playhead');
    finishCurrent(play);
    check(!allAtAngle(play, TRUE_INCLINED_RAMP_ANGLE, 0.0001)
        && sameAngle(play.spatial.inspect(ids[0]).presentedOrientation, TRUE_INCLINED_RAMP_ANGLE, 0.001),
    'finished Motion pixels reach the incline while World still awaits Spatial Commit');
    check(request(play, id.rampSeat).accepted, 'seating expression runs in a separate bounded Motion slot');
    finishCurrent(play);
    check(!allAtAngle(play, TRUE_INCLINED_RAMP_ANGLE, 0.0001),
        'seat expression does not secretly become orientation authority');
    check(request(play, id.rampRelease).accepted
        && positionsMet(play, inclinedRampPositionRequirements())
        && allAtAngle(play, TRUE_INCLINED_RAMP_ANGLE, 0.0001),
    'one explicit Spatial Commit establishes exact ramp position and orientation');
    const spatialRecord = play.spatial.getRecent(8).find((entry) => entry.type === 'spatial.committed'
        && entry.entities?.some((item) => Math.abs(item.orientationDelta ?? 0) > 0));
    check(spatialRecord?.entities.filter((item) => ids.includes(item.entityId)).length === 3
        && spatialRecord.entities.every((item) => 'fromOrientation' in item && 'toOrientation' in item),
    'bounded Spatial provenance records the three authoritative angle changes');
    finishCurrent(play);
    check(request(play, id.rampSettle).accepted, 'Mark clears the true incline');
    finishCurrent(play);
    check(request(play, id.rampSettleArrive).accepted && available(play, id.trolleyAscend),
        'correct positions plus correct angles legitimately expose trolley ascent');
    const rampBytes = JSON.stringify(serializeWorld(play.world));
    check(ids.every((entityId) => rampBytes.includes(`"id":"${entityId}"`))
        && (rampBytes.match(/"orientation":/g) ?? []).length >= 3,
    'installed-ramp save preserves authoritative orientation for each ordinary plank part');

    const rampUse = discoverRampUse(play);
    check(rampUse?.available === true, 'a valid trolley-use interaction is cached from current ramp truth');
    entity(play, ids[0]).orientation = 0;
    check(!available(play, id.trolleyAscend)
        && outgoing(play, id.trolleyAscend)?.reason === `required-entity-not-at-orientation:${ids[0]}`,
    'RIGHT POSITION + WRONG ORIENTATION rejects with narrow inspectable reason');
    const stale = requestCachedRampUse(play, rampUse);
    check(stale.rejected && stale.stableMove && !stale.action,
        'cached valid action revalidates changed World orientation and rejects');
    entity(play, ids[0]).orientation = TRUE_INCLINED_RAMP_ANGLE + ORIENTATION_TOLERANCE * 0.5;
    check(available(play, id.trolleyAscend), 'nearly correct angle inside the authored tolerance accepts');
    entity(play, ids[0]).orientation = TRUE_INCLINED_RAMP_ANGLE + ORIENTATION_TOLERANCE * 1.5;
    check(!available(play, id.trolleyAscend), 'nearly correct angle outside the authored tolerance rejects');
    entity(play, ids[0]).orientation = TRUE_INCLINED_RAMP_ANGLE;
    entity(play, ids[1]).orientation = 0;
    check(!available(play, id.trolleyAscend), 'one incorrectly oriented plank part invalidates the three-part physical ramp');
    entity(play, ids[1]).orientation = TRUE_INCLINED_RAMP_ANGLE;
    entity(play, ids[2]).position.x += 2;
    check(!available(play, id.trolleyAscend), 'CORRECT ANGLE + WRONG POSITION rejects');
    entity(play, ids[2]).position.x -= 2;
    check(available(play, id.trolleyAscend), 'RIGHT POSITION + RIGHT ORIENTATION accepts');

    check(request(play, id.trolleyAscend).accepted
        && setProgress(play, [BROKEN_WALKWAY_REUSE_CLIPS.trolleyAscend.id], 0.4) > 0,
    'ordinary trolley begins real ascent over the inclined configuration');
    check(request(play, id.trolleyAscendInterrupt).accepted
        && !samePosition(position(play, DOWNSTREAM_PARTICIPANT_CORE_ID), FIELD_SERVICE_POSITIONS.trolleyStart),
    'trolley ascent interruption commits honest partial progress');
    check(request(play, id.trolleyAscendResume).accepted, 'trolley ascent resumes its actual playhead');
    finishCurrent(play);
    check(request(play, id.trolleyArrive).accepted, 'trolley reaches the raised service level');
    check(request(play, id.trolleyService).accepted, 'explicit raised work remains independent of ramp semantics');
    finishCurrent(play);
    check(request(play, id.trolleyServiceComplete).accepted
        && entity(play, DOWNSTREAM_PARTICIPANT_LENS_ID),
    'the true incline supports the established ordinary service consequence');

    check(request(play, id.returnAcquire).accepted, 'same physical plank is reacquired from the inclined use');
    finishCurrent(play);
    check(request(play, id.returnRemove).accepted, 'inclined access removal remains ordinary translation Motion');
    finishCurrent(play);
    check(request(play, id.returnRemoveCommit).accepted && noFunction(play),
        'position withdrawal removes ramp function while the carried plank remains inclined');
    finishCurrent(play);
    check(request(play, id.returnCarry).accepted, 'same inclined plank travels back toward the walkway');
    finishCurrent(play);
    check(request(play, id.returnAlign).accepted, 'return alignment visibly levels the same three entities');
    finishCurrent(play);
    check(allAtAngle(play, TRUE_INCLINED_RAMP_ANGLE)
        && sameAngle(play.spatial.inspect(ids[0]).presentedOrientation, 0, 0.001),
    'return Motion presents level pixels while World retains incline until commit');
    check(request(play, id.returnSeat).accepted, 'fresh level seating remains presentation, not hidden truth');
    finishCurrent(play);
    check(request(play, id.returnRelease).accepted
        && positionsMet(play, walkwayInstalledRequirements()) && allAtAngle(play, 0, 0.0001),
    'return Spatial Commit restores exact walkway positions and horizontal orientation');
    finishCurrent(play);
    check(request(play, id.returnSettle).accepted, 'Mark clears the restored walkway');
    finishCurrent(play);
    check(request(play, id.returnSettleArrive).accepted
        && available(play, PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS.crossOut)
        && !available(play, id.trolleyAscend),
    'full contextual round trip restores only walkway function');
    const returnedSnapshot = serializeWorld(play.world);
    const returnedBytes = JSON.stringify(returnedSnapshot);
    check(ids.every((entityId) => sameAngle(orientation(play, entityId), 0, 0.0001))
        && returnedSnapshot.entities.filter((entry) => ids.includes(entry.id)).every((entry) => !('orientation' in entry)),
    'returned horizontal defaults serialize without stale incline state');
    check(play.moveNetwork.history.length <= 24 && play.spatial.getRecent(99).length <= 24,
        'Move and Spatial provenance remain bounded');

    stopPlay(doc); await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'STOP restores canonical stored MapData byte-identically including orientation');

    const matrix = [];
    for (const [label, bytes, verify] of [
        ['WALKWAY', walkwayBytes, (candidate) => allAtAngle(candidate, 0) && available(candidate, PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS.crossOut)],
        ['TRANSIT', transitBytes, (candidate) => allAtAngle(candidate, 0) && noFunction(candidate)],
        ['PARTIAL', partialBytes, (candidate) => !allAtAngle(candidate, 0) && !allAtAngle(candidate, TRUE_INCLINED_RAMP_ANGLE) && noFunction(candidate)],
        ['INCLINED', rampBytes, (candidate) => allAtAngle(candidate, TRUE_INCLINED_RAMP_ANGLE) && available(candidate, id.trolleyAscend)],
        ['RETURNED', returnedBytes, (candidate) => allAtAngle(candidate, 0) && available(candidate, PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS.crossOut)],
    ]) {
        const loaded = await loadSnapshot(api, doc, win, bytes);
        const valid = loaded.exact && verify(loaded.play);
        matrix.push({ label, bytes: bytes.length, exact: loaded.exact, valid });
        check(valid, `${label} reload is byte-identical to itself and pixels/World/function agree [${bytes.length} bytes]`);
        stopPlay(doc); await frame(win);
    }

    api.loadMap(JSON.parse(authoredBytes));
    await frame(win);
    play = await freshPlay(api, doc, win);
    check(allAtAngle(play, 0) && noFunction(play) && play.spatial.getRecent(99).length === 0,
        'fresh PLAY has no stale incline, Motion, spatial requirement result or provenance');
    stopPlay(doc); await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'repeated PLAY/STOP remains exact');
    check(TRUE_INCLINED_RAMP_PRESSURE.authoritativePlanarOrientation.startsWith('EARNED')
        && TRUE_INCLINED_RAMP_PRESSURE.orientationAvailability.startsWith('EARNED'),
    'verdict separates earned World orientation and earned availability receptor');
    check(Object.entries(TRUE_INCLINED_RAMP_PRESSURE)
        .filter(([key]) => !['authoritativePlanarOrientation', 'orientationAvailability', 'compoundLocalTransforms', 'authoringRepetition'].includes(key))
        .every(([, value]) => value.startsWith('NOT EARNED')),
    'Transform, hierarchy, matrices, quaternions, rigid body, predicates, physics, collision and capabilities remain unearned');
    check(walkwayOrientationRequirements().length === 3
        && inclinedRampOrientationRequirements().length === 3
        && inclinedRampPositionRequirements().length === 3,
    'three explicit angles are sufficient; compound-local rotation remains authoring pressure only');

    lines.push(`[OBSERVATION] ${JSON.stringify({
        authoredBytes: authoredBytes.length,
        saveReloadMatrix: matrix,
        angleRadians: TRUE_INCLINED_RAMP_ANGLE,
        angleDegrees: TRUE_INCLINED_RAMP_ANGLE * 180 / Math.PI,
        rampPositions: TRUE_INCLINED_RAMP_POSITIONS,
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
        delta: { entities: 0, compounds: 0, clips: 4, bindings: 0, moves: 0, links: 0, routes: 0, roles: 0, systems: 0 },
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
    window.__trueInclinedServiceRamp = { map, frame: iframe };
}

run().catch((error) => {
    failures++;
    resultEl.textContent = [...lines, `[ERROR] ${error.stack ?? error.message}`, `Checks: ${checks}`, `Failures: ${failures}`].join('\n');
    resultEl.className = 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
});
