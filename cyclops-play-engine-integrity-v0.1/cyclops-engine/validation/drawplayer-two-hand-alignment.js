import {
    TWO_HAND_ALIGNMENT_SCENE_ID,
    TWO_HAND_ALIGNMENT_NETWORK_ID,
    TWO_HAND_ALIGNMENT_ROUTE_ID,
    DRAWPLAYER_LEFT_HAND_ID,
    ALIGNMENT_BEAM_ID,
    ALIGNMENT_BEAM_CORE_ID,
    ALIGNMENT_FIXTURE_ID,
    ALIGNMENT_FIXTURE_LIGHT_ID,
    ALIGNMENT_FIXTURE_SURFACE_ID,
    ALIGNMENT_START_ANCHOR,
    ALIGNMENT_ACQUIRE_ANCHOR,
    ALIGNMENT_CARRY_ANCHOR,
    ALIGNMENT_COARSE_ANCHOR,
    ALIGNMENT_SEAT_POSITION,
    ALIGNMENT_SETTLE_ANCHOR,
    ALIGNMENT_APPROACH_ARRIVE_EVENT,
    ALIGNMENT_CARRY_ARRIVE_EVENT,
    ALIGNMENT_COARSE_ARRIVE_EVENT,
    ALIGNMENT_RELEASE_LEFT_ARRIVE_EVENT,
    ALIGNMENT_ADJUST_ARRIVE_EVENT,
    ALIGNMENT_WALK_AWAY_ARRIVE_EVENT,
    ALIGNMENT_ACQUIRE_RIGHT_EVENT,
    ALIGNMENT_BRACE_LEFT_EVENT,
    ALIGNMENT_CARRY_EVENT,
    ALIGNMENT_APPROACH_MOVE_ID,
    ALIGNMENT_APPROACH_INTERRUPT_MOVE_ID,
    ALIGNMENT_APPROACH_RESUME_MOVE_ID,
    ALIGNMENT_ACQUIRE_RIGHT_MOVE_ID,
    ALIGNMENT_ACQUIRE_INTERRUPT_MOVE_ID,
    ALIGNMENT_ACQUIRE_RESUME_MOVE_ID,
    ALIGNMENT_BRACE_LEFT_MOVE_ID,
    ALIGNMENT_BRACE_INTERRUPT_MOVE_ID,
    ALIGNMENT_BRACE_RESUME_MOVE_ID,
    ALIGNMENT_CARRY_MOVE_ID,
    ALIGNMENT_CARRY_INTERRUPT_MOVE_ID,
    ALIGNMENT_CARRY_RESUME_MOVE_ID,
    ALIGNMENT_COARSE_MOVE_ID,
    ALIGNMENT_COARSE_INTERRUPT_MOVE_ID,
    ALIGNMENT_COARSE_RESUME_MOVE_ID,
    ALIGNMENT_RELEASE_LEFT_MOVE_ID,
    ALIGNMENT_ADJUST_MOVE_ID,
    ALIGNMENT_SEAT_MOVE_ID,
    ALIGNMENT_RELEASE_RIGHT_MOVE_ID,
    ALIGNMENT_WALK_AWAY_MOVE_ID,
    TWO_HAND_ALIGNMENT_PRESSURE,
    createDrawPlayerTwoHandAlignmentMapData,
    getAlignmentBeamPartIds,
    getAlignmentFixturePartIds,
    getAlignmentTravelClipIds,
} from '../src/content/seed/drawplayerTwoHandAlignmentVignette.js?v=4';
import {
    DRAWPLAYER_COMPOUND_ID,
    DRAWPLAYER_CORE_ID,
    DRAWPLAYER_RIGHT_HAND_ID,
} from '../src/content/seed/drawplayerMarkIIIWorldVignette.js?v=9';

const resultEl = document.getElementById('result');
const lines = [];
let checks = 0;
let failures = 0;
const check = (condition, message) => {
    checks++;
    lines.push(`${condition ? '[PASS]' : '[FAIL]'} ${message}`);
    if (!condition) failures++;
};
const closeEnough = (a, b, epsilon = 1) => Math.abs(a - b) <= epsilon;
const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
const frame = (win) => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    win.requestAnimationFrame(finish);
    win.setTimeout(finish, 60);
});

async function bootMap() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?two-hand-alignment-validation=${Date.now()}`;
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
function startPlay(doc) { doc.querySelector('#map-header .cyclops-map-btn--play').click(); }
function stopPlay(doc) { doc.querySelector('#map-header .cyclops-map-btn--stop').click(); }
function trigger(play, event) {
    play.scene.update(play.canvas.ownerDocument.defaultView.performance.now());
    return play.scene.triggerEvent(event, { intensity: 1, cause: 'two-hand-alignment-validation' });
}
function setSlotTime(play, entityIds, elapsedMs, slot = 'transient') {
    const now = play.canvas.ownerDocument.defaultView.performance.now();
    for (const id of entityIds) {
        const entry = play.presentation._motion.get(id)?.[slot];
        if (entry) {
            entry.startedAt = now - elapsedMs;
            entry.pausedAtMs = null;
        }
    }
    play.spatial.update(now);
    play.presentation.update(now);
    play.manaic.update(now);
    play.light.update(now);
    play.reflection.update(now);
    play.scene.update(now);
    play.moveNetwork?.update();
    return now;
}
const request = (play, moveId) => play.moveNetwork.requestMove(moveId, { cause: 'two-hand-alignment-task' });
const position = (world, id) => ({ ...world.getEntity(id).position });

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const markII = await fetch('../src/content/seed/drawplayer-mark-ii.map.json').then((response) => response.json());
    const sourceBytes = JSON.stringify(markII);
    const map = createDrawPlayerTwoHandAlignmentMapData(markII);
    const body = map.compounds.find((entry) => entry.id === DRAWPLAYER_COMPOUND_ID);
    const bodyIds = body.childIds.slice();
    const leftArmIds = bodyIds.filter((id) => /left-(?:upper-arm|lower-arm|hand)-1$/.test(id));
    const rightArmIds = bodyIds.filter((id) => /right-(?:upper-arm|lower-arm|hand)-1$/.test(id));
    const beamIds = getAlignmentBeamPartIds();
    const fixtureIds = getAlignmentFixturePartIds();
    const route = map.moveNetworkDefinition.routes.find((entry) => entry.id === TWO_HAND_ALIGNMENT_ROUTE_ID);

    check(JSON.stringify(markII) === sourceBytes && map !== markII,
        'the pressure test reuses canonical Mark II/III source without mutating its MapData');
    check(body.childIds.length === 18 && body.anchor.x === ALIGNMENT_START_ANCHOR.x,
        'the exact existing 18-part DrawPlayer body is reused and only authored placement changes');
    check(map.sceneId === TWO_HAND_ALIGNMENT_SCENE_ID
        && map.moveNetworkDefinition.id === TWO_HAND_ALIGNMENT_NETWORK_ID,
    'one portable MapData document owns the finite workshop Scene and Move Network');
    check(map.compounds.find((entry) => entry.id === ALIGNMENT_BEAM_ID)?.childIds.length === 3,
        'the calibration beam is one ordinary three-entity Compound rather than a TwoHandedObject');
    check(map.compounds.find((entry) => entry.id === ALIGNMENT_FIXTURE_ID)?.childIds.length === 4,
        'the receiving station is one ordinary four-entity Compound with no alignment subsystem');
    check(getAlignmentTravelClipIds().length === 25
        && getAlignmentTravelClipIds().every((id) => map.motionClips.some((clip) => clip.id === id)),
    'approach, carry, coarse alignment, adjustment and walk-away are ordinary grouped Motion clips');
    check(route?.moveIds.includes(ALIGNMENT_SEAT_MOVE_ID)
        && route?.moveIds.indexOf(ALIGNMENT_RELEASE_LEFT_MOVE_ID) < route?.moveIds.indexOf(ALIGNMENT_RELEASE_RIGHT_MOVE_ID),
    'the saved manual route expresses explicit seat and sequential release without autoplay');
    check(map.sceneDefinition.bindings.find((entry) => entry.event === ALIGNMENT_ACQUIRE_RIGHT_EVENT)?.responses.some((response) =>
        response.system === 'spatial' && response.effect === 'establish-translation-follow'
        && response.carrierId === DRAWPLAYER_RIGHT_HAND_ID),
    'the genuine right hand is the sole authored translation carrier');
    check(map.sceneDefinition.bindings.find((entry) => entry.event === ALIGNMENT_BRACE_LEFT_EVENT)?.responses.some((response) =>
        response.system === 'motion' && response.targetTag === 'drawplayer-mark-i-left-arm'),
    'the genuine left arm/hand is the second ordinary authored participant');
    check(Object.values(TWO_HAND_ALIGNMENT_PRESSURE).every((decision) => decision === 'NOT EARNED'),
        'the creation records no speculative system promotion');
    const sourceText = await fetch('../src/content/seed/drawplayerTwoHandAlignmentVignette.js').then((response) => response.text());
    check(!/class\s+(?:TwoHand|Grip|Socket|Constraint|IK|Equipment|Alignment)|TwoHandSystem|GripSystem|SocketSystem|ConstraintSystem|IKSystem|MoveNetworkV2/.test(sourceText),
        'source adds no two-hand, grip, socket, constraint, IK, equipment, alignment or Move Network v2 system');

    const iframe = await bootMap();
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    const api = win.__cyclopsMap;
    api.loadMap(structuredClone(map));
    await frame(win);
    let world = api.getWorld();
    check(bodyIds.every((id) => world.getEntity(id)) && beamIds.every((id) => world.getEntity(id))
        && fixtureIds.every((id) => world.getEntity(id)),
    'real Map load rebuilds the unchanged body, ordinary beam and ordinary target identities');

    api.select(ALIGNMENT_BEAM_CORE_ID);
    check(api.getSelectedCompound()?.id === ALIGNMENT_BEAM_ID,
        'selecting a beam child selects the reusable beam as one authored object');
    const authoredBeamX = world.getEntity(ALIGNMENT_BEAM_CORE_ID).position.x;
    const positionControl = doc.querySelector('.cyclops-map-inspector input[type="number"]');
    change(positionControl, authoredBeamX + 5);
    check(beamIds.every((id) => closeEnough(world.getEntity(id).position.x,
        map.entities.find((entity) => entity.id === id).position.x + 5, 0.01)) && api.history.undo(),
    'the beam moves as one ordinary composition through the existing Map command and undo');
    check(api.history.redo() && api.history.undo()
        && closeEnough(world.getEntity(ALIGNMENT_BEAM_CORE_ID).position.x, authoredBeamX, 0.01),
    'beam translation redoes and returns to canonical workshop placement');
    api.select(DRAWPLAYER_LEFT_HAND_ID);
    const leftSelected = api.selectedId === DRAWPLAYER_LEFT_HAND_ID;
    api.select(DRAWPLAYER_RIGHT_HAND_ID);
    const rightSelected = api.selectedId === DRAWPLAYER_RIGHT_HAND_ID;
    api.select(ALIGNMENT_FIXTURE_LIGHT_ID);
    check(leftSelected && rightSelected && api.getSelectedCompound()?.id === ALIGNMENT_FIXTURE_ID,
        'both genuine hands and the target remain directly selectable ordinary entities');

    const authoredBytes = JSON.stringify(api.serializeCurrent());
    api.loadMap(JSON.parse(authoredBytes));
    world = api.getWorld();
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'body, beam, fixture, Scene, Motion, Move Network and Manaic authoring reload byte-identically');
    check(doc.querySelector(`[data-move-route-sequence="${TWO_HAND_ALIGNMENT_ROUTE_ID}"]`)?.value.includes(ALIGNMENT_SEAT_MOVE_ID),
        'the real Choreography Web exposes the bounded task as saved Move-ID guidance');

    const beforePlay = JSON.stringify(api.serializeCurrent());
    startPlay(doc);
    await frame(win);
    let play = api.playMode;
    check(play.moveNetwork.currentMoveId === 'idle' && play.spatial.getActiveTranslationFollows().length === 0,
        'PLAY begins in IDLE with no stale hand/object relationship');
    check(!request(play, ALIGNMENT_ACQUIRE_RIGHT_MOVE_ID).accepted,
        'acquire is unavailable before the explicit approach rather than inferred from proximity');

    check(request(play, ALIGNMENT_APPROACH_MOVE_ID).accepted,
        'the finite workshop task begins only through the authored approach Move');
    const midApproachAt = setSlotTime(play, bodyIds, 360);
    const midApproach = play.spatial.inspect(DRAWPLAYER_CORE_ID, { slot: 'transient', nowMs: midApproachAt });
    check(midApproach.worldPosition.x === ALIGNMENT_START_ANCHOR.x
        && midApproach.presentedPosition.x > ALIGNMENT_START_ANCHOR.x,
    'before the first hand participates, approach Motion keeps World and Presentation truth distinct');
    check(request(play, ALIGNMENT_APPROACH_INTERRUPT_MOVE_ID).accepted,
        'interruption before the first relationship commits the current ordinary body position');
    const approachCommittedX = position(play.world, DRAWPLAYER_CORE_ID).x;
    check(approachCommittedX > ALIGNMENT_START_ANCHOR.x
        && play.spatial.getActiveTranslationFollows().length === 0,
    'pre-acquire interruption creates no phantom object relationship');
    check(request(play, ALIGNMENT_APPROACH_RESUME_MOVE_ID).accepted,
        'approach resumes the same paused playhead');
    setSlotTime(play, bodyIds, 1000);
    trigger(play, ALIGNMENT_APPROACH_ARRIVE_EVENT);
    check(closeEnough(position(play.world, DRAWPLAYER_CORE_ID).x, ALIGNMENT_ACQUIRE_ANCHOR.x)
        && closeEnough(play.world.compounds.find((entry) => entry.id === DRAWPLAYER_COMPOUND_ID).anchor.x, ALIGNMENT_ACQUIRE_ANCHOR.x),
    'Spatial Commit advances the whole body and Compound anchor into a deliberate two-hand position');

    const acquire = request(play, ALIGNMENT_ACQUIRE_RIGHT_MOVE_ID);
    let relationships = play.spatial.getActiveTranslationFollows();
    check(acquire.accepted && relationships.length === beamIds.length
        && relationships.every((entry) => entry.carrierId === DRAWPLAYER_RIGHT_HAND_ID),
    'first-hand acquire establishes one ordinary right-hand relationship for every beam entity');
    const rejectedSecondCarrier = play.spatial.establishTranslationFollow(beamIds, {
        carrierId: DRAWPLAYER_LEFT_HAND_ID, slot: 'transient', cause: 'pressure-probe-second-carrier',
    });
    relationships = play.spatial.getActiveTranslationFollows();
    check(rejectedSecondCarrier === null && relationships.length === beamIds.length
        && relationships.every((entry) => entry.carrierId === DRAWPLAYER_RIGHT_HAND_ID),
    'a second mathematical carrier is rejected deterministically instead of double-translating the beam');
    // Only advance the currently performing limb. Advancing every retained
    // body slot would deliberately unpause the completed approach clips and
    // would make the test, rather than the creation, change Move ownership.
    const acquireAt = setSlotTime(play, rightArmIds, 290);
    play.spatial.update(acquireAt);
    const beamBeforeAcquireInterrupt = position(play.world, ALIGNMENT_BEAM_CORE_ID);
    const acquireInterrupt = request(play, ALIGNMENT_ACQUIRE_INTERRUPT_MOVE_ID);
    check(acquireInterrupt.accepted,
        `interruption after the first hand uses existing Spatial Commit [${acquireInterrupt.reason ?? acquireInterrupt.phase}; from=${acquireInterrupt.fromMoveId ?? 'none'}; phase=${acquireInterrupt.fromPhase ?? acquireInterrupt.phase}]`);
    const beamAfterAcquireInterrupt = position(play.world, ALIGNMENT_BEAM_CORE_ID);
    check((beamAfterAcquireInterrupt.x !== beamBeforeAcquireInterrupt.x || beamAfterAcquireInterrupt.y !== beamBeforeAcquireInterrupt.y)
        && play.spatial.getActiveTranslationFollows().length === beamIds.length,
    'first-hand interruption commits carrier and beam once while preserving the relationship');
    const acquireResume = request(play, ALIGNMENT_ACQUIRE_RESUME_MOVE_ID);
    check(acquireResume.accepted,
        `right-hand acquire resumes without recreating or duplicating the relationship [${acquireResume.reason ?? acquireResume.phase}; from=${acquireResume.fromMoveId ?? 'none'}]`);
    setSlotTime(play, rightArmIds, 1080);

    const brace = request(play, ALIGNMENT_BRACE_LEFT_MOVE_ID);
    check(brace.accepted
        && play.presentation.getActiveMotion(DRAWPLAYER_LEFT_HAND_ID, 'transient')?.clip.id === 'drawplayer-alignment-brace-left-arm',
    'second-hand participation is genuine left-arm/hand Motion around the same ordinary beam');
    check(play.spatial.getActiveTranslationFollows().every((entry) => entry.carrierId === DRAWPLAYER_RIGHT_HAND_ID),
        'stationary two-hand hold still has exactly one truthful transform owner');
    setSlotTime(play, leftArmIds, 310);
    check(!request(play, ALIGNMENT_RELEASE_LEFT_MOVE_ID).accepted,
        'early left release is rejected while brace is still active by the finite authored Move link');
    const braceInterrupt = request(play, ALIGNMENT_BRACE_INTERRUPT_MOVE_ID);
    check(braceInterrupt.accepted,
        `interruption after second-hand participation resolves through existing body commit semantics [${braceInterrupt.reason ?? braceInterrupt.phase}]`);
    const braceResume = request(play, ALIGNMENT_BRACE_RESUME_MOVE_ID);
    check(play.spatial.getActiveTranslationFollows().length === beamIds.length && braceResume.accepted,
        `brace resume preserves one beam identity and the original right-hand relationship [${braceResume.reason ?? braceResume.phase}]`);
    setSlotTime(play, leftArmIds, 1080);

    check(!request(play, ALIGNMENT_SEAT_MOVE_ID).accepted,
        'explicit placement is unavailable before carry/alignment even though a relationship exists');
    check(request(play, ALIGNMENT_CARRY_MOVE_ID).accepted,
        'body translation while both hands participate begins as ordinary grouped Motion');
    const carryAt = setSlotTime(play, bodyIds, 690);
    play.spatial.update(carryAt);
    const bodyBeforeCarryInterrupt = position(play.world, DRAWPLAYER_CORE_ID);
    const beamBeforeCarryInterrupt = position(play.world, ALIGNMENT_BEAM_CORE_ID);
    check(request(play, ALIGNMENT_CARRY_INTERRUPT_MOVE_ID).accepted,
        'carry interruption commits the current body/object pose without releasing either participant');
    const bodyAfterCarryInterrupt = position(play.world, DRAWPLAYER_CORE_ID);
    const beamAfterCarryInterrupt = position(play.world, ALIGNMENT_BEAM_CORE_ID);
    const bodyDelta = bodyAfterCarryInterrupt.x - bodyBeforeCarryInterrupt.x;
    const beamDelta = beamAfterCarryInterrupt.x - beamBeforeCarryInterrupt.x;
    check(closeEnough(bodyDelta, beamDelta, 0.75) && Math.abs(bodyDelta) > 2,
        'carrier and beam receive one matching displacement with no double translation');
    check(play.spatial.getRecent().at(-1)?.entities?.some((entry) => entry.entityId === DRAWPLAYER_RIGHT_HAND_ID)
        && play.spatial.getRecent().at(-1)?.entities?.some((entry) => entry.entityId === ALIGNMENT_BEAM_CORE_ID),
    'one Spatial Commit provenance record contains ordinary hand carrier and beam follower');
    check(request(play, ALIGNMENT_CARRY_RESUME_MOVE_ID).accepted,
        'carry resumes the same playhead from current World truth');
    setSlotTime(play, bodyIds, 1740);
    trigger(play, ALIGNMENT_CARRY_ARRIVE_EVENT);
    const carryArrivalBodyX = position(play.world, DRAWPLAYER_CORE_ID).x;
    const carryArrivalBeamX = position(play.world, ALIGNMENT_BEAM_CORE_ID).x;
    check(closeEnough(carryArrivalBodyX, ALIGNMENT_CARRY_ANCHOR.x, 1.5)
        && closeEnough(carryArrivalBeamX, ALIGNMENT_CARRY_ANCHOR.x, 2.2),
    `body and beam arrive together at the fixture approach with their authored local arrangement intact [body=${carryArrivalBodyX.toFixed(2)} beam=${carryArrivalBeamX.toFixed(2)}]`);

    check(!request(play, ALIGNMENT_SEAT_MOVE_ID).accepted,
        'reaching the fixture approach is explicitly not completion');
    check(request(play, ALIGNMENT_COARSE_MOVE_ID).accepted,
        'alignment is a deliberate authored Move rather than automatic snapping');
    setSlotTime(play, bodyIds, 310);
    const coarseBefore = position(play.world, ALIGNMENT_BEAM_CORE_ID).x;
    check(request(play, ALIGNMENT_COARSE_INTERRUPT_MOVE_ID).accepted,
        'interruption during alignment uses the same general Spatial Commit path');
    check(position(play.world, ALIGNMENT_BEAM_CORE_ID).x > coarseBefore
        && request(play, ALIGNMENT_COARSE_RESUME_MOVE_ID).accepted,
    'alignment resumes from current beam World truth without a socket or constraint');
    setSlotTime(play, bodyIds, 740);
    trigger(play, ALIGNMENT_COARSE_ARRIVE_EVENT);
    check(closeEnough(position(play.world, DRAWPLAYER_CORE_ID).x, ALIGNMENT_COARSE_ANCHOR.x, 1.3),
        'coarse alignment produces truthful runtime position while right-hand carry remains active');

    check(request(play, ALIGNMENT_RELEASE_LEFT_MOVE_ID).accepted,
        'the left hand releases first through ordinary authored Motion');
    setSlotTime(play, leftArmIds, 780);
    trigger(play, ALIGNMENT_RELEASE_LEFT_ARRIVE_EVENT);
    check(play.spatial.getActiveTranslationFollows().length === beamIds.length
        && position(play.world, DRAWPLAYER_LEFT_HAND_ID).x < ALIGNMENT_COARSE_ANCHOR.x - 44,
    'after first release the left hand is withdrawn while the right hand still truthfully carries the beam');
    check(request(play, ALIGNMENT_ADJUST_MOVE_ID).accepted,
        'one small right-hand-led final adjustment remains possible after the left releases');
    setSlotTime(play, bodyIds, 640);
    trigger(play, ALIGNMENT_ADJUST_ARRIVE_EVENT);
    const adjustedBeamX = position(play.world, ALIGNMENT_BEAM_CORE_ID).x;
    check(closeEnough(adjustedBeamX, ALIGNMENT_SEAT_POSITION.x, 2)
        && play.spatial.getActiveTranslationFollows().length === beamIds.length,
    `the beam reaches its deliberate seat position without becoming automatically placed [beam=${adjustedBeamX.toFixed(2)} target=${ALIGNMENT_SEAT_POSITION.x}]`);

    const seat = request(play, ALIGNMENT_SEAT_MOVE_ID);
    const seatImpulse = play.manaic.getLastImpulse();
    check(seat.accepted && play.spatial.getActiveTranslationFollows().length === beamIds.length,
        'explicit seat fires as intent while the final hand relationship remains until release');
    check(seatImpulse?.impulse?.sourceEvent?.event === 'workshop.alignment.seat'
        && seatImpulse.receivers.some((receiver) => receiver.accepted && receiver.receiverId === ALIGNMENT_FIXTURE_LIGHT_ID)
        && seatImpulse.receivers.some((receiver) => receiver.accepted && receiver.receiverId === ALIGNMENT_FIXTURE_SURFACE_ID),
    'seat preserves Scene → Manaic → independent target Light/Surface receiver provenance');
    check(play.particles.getBudget().activeParticles > 0,
        'the same ordinary seat impulse creates one restrained target particle response');
    setSlotTime(play, beamIds, 540);
    const seatedBeam = position(play.world, ALIGNMENT_BEAM_CORE_ID);
    check(request(play, ALIGNMENT_RELEASE_RIGHT_MOVE_ID).accepted
        && play.spatial.getActiveTranslationFollows().length === 0,
    'the right hand releases second and no stale temporary relationship remains');
    setSlotTime(play, rightArmIds, 740);
    const beamAfterRelease = position(play.world, ALIGNMENT_BEAM_CORE_ID);
    check(closeEnough(beamAfterRelease.x, seatedBeam.x, 0.1) && closeEnough(beamAfterRelease.y, seatedBeam.y, 0.1),
        'sequential second release leaves the beam at one truthful runtime World position');

    check(request(play, ALIGNMENT_WALK_AWAY_MOVE_ID).accepted,
        'the character may move away only after explicit seat and second release');
    setSlotTime(play, bodyIds, 1200);
    trigger(play, ALIGNMENT_WALK_AWAY_ARRIVE_EVENT);
    check(closeEnough(position(play.world, DRAWPLAYER_CORE_ID).x, ALIGNMENT_SETTLE_ANCHOR.x, 1.5)
        && closeEnough(position(play.world, ALIGNMENT_BEAM_CORE_ID).x, seatedBeam.x, 0.1),
    'character settles independently while the installed beam remains in the fixture');
    check(request(play, 'idle').accepted,
        'the bounded creation returns to the established Mark II IDLE performance');
    check(play.spatial.getRecent().length <= 24 && play.moveNetwork.getRecent().length <= 24
        && play.scene.getRecentEvents(99).length <= 32,
    'Spatial, Move and Scene histories remain bounded after the full workshop task');
    check(play.spatial.getRecent().some((entry) => entry.type === 'spatial.translationFollowReleased')
        && play.manaic.getLastImpulse()?.impulse?.sourceEvent?.event === 'workshop.alignment.seat',
    'inspection retains release and world-response provenance without persistent authored state');

    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === beforePlay,
        'STOP discards moves, commits, relationship, seat response and positions with byte-identical MapData');

    // Real product STOP during an active carry, independent of the authored
    // interruption Move exercised above.
    startPlay(doc);
    await frame(win);
    play = api.playMode;
    trigger(play, ALIGNMENT_ACQUIRE_RIGHT_EVENT);
    trigger(play, ALIGNMENT_BRACE_LEFT_EVENT);
    trigger(play, ALIGNMENT_CARRY_EVENT);
    setSlotTime(play, bodyIds, 440);
    check(play.spatial.getActiveTranslationFollows().length === beamIds.length,
        'fresh PLAY reaches a genuine two-participant in-flight carry with no stale prior state');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === beforePlay,
        'pressing the real editor STOP during carry restores byte-identical authored truth');
    startPlay(doc);
    await frame(win);
    check(api.playMode.spatial.getActiveTranslationFollows().length === 0
        && api.playMode.spatial.getRecent().length === 0
        && api.playMode.world.getEntity(DRAWPLAYER_CORE_ID).position.x === ALIGNMENT_START_ANCHOR.x
        && api.playMode.world.getEntity(ALIGNMENT_BEAM_CORE_ID).position.x === authoredBeamX,
    'restart has no stale hand state, relationship, placement, playhead or spatial provenance');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === beforePlay,
        'author → save/reload → PLAY task → STOP/restart remains authoring-boundary clean');

    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__drawplayerTwoHandAlignment = { map, frame: iframe };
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
