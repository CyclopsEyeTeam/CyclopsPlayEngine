import {
    INSTALLED_BEAM_MACHINE_SCENE_ID,
    INSTALLED_BEAM_MACHINE_NETWORK_ID,
    INSTALLED_BEAM_MACHINE_ROUTE_ID,
    MACHINE_OPERATE_EVENT,
    MACHINE_OPERATION_INTERRUPT_EVENT,
    MACHINE_OPERATION_RESUME_EVENT,
    MACHINE_OPERATION_ARRIVE_EVENT,
    ALIGNMENT_REMOVE_EVENT,
    ALIGNMENT_REMOVE_ARRIVE_EVENT,
    ALIGNMENT_RESEAT_EVENT,
    ALIGNMENT_RESEAT_ARRIVE_EVENT,
    MACHINE_OPERATE_MOVE_ID,
    MACHINE_OPERATION_INTERRUPT_MOVE_ID,
    MACHINE_OPERATION_RESUME_MOVE_ID,
    MACHINE_OPERATION_ARRIVE_MOVE_ID,
    ALIGNMENT_REMOVE_MOVE_ID,
    ALIGNMENT_REMOVE_ARRIVE_MOVE_ID,
    ALIGNMENT_RESEAT_MOVE_ID,
    ALIGNMENT_RESEAT_ARRIVE_MOVE_ID,
    BEAM_MACHINE_ID,
    BEAM_MACHINE_DEFINITION_ID,
    BEAM_MACHINE_ACTUATOR_ID,
    BEAM_MACHINE_BARRIER_ID,
    BEAM_MACHINE_BARRIER_DEFINITION_ID,
    BEAM_MACHINE_LIGHT_ID,
    BEAM_MACHINE_SURFACE_ID,
    MACHINE_OPERATION_PROFILE_ID,
    MACHINE_OPERATION_KIND,
    BEAM_MACHINE_ANCHOR,
    BEAM_BARRIER_ANCHOR,
    MACHINE_RAM_TRAVEL,
    MACHINE_BARRIER_TRAVEL,
    BEAM_UNSEAT_TRAVEL,
    INSTALLED_BEAM_MACHINE_PRESSURE,
    createInstalledBeamMachineConsequenceMapData,
    getBeamMachinePartIds,
    getBeamBarrierPartIds,
    getBeamBarrierMovingPartIds,
} from '../src/content/seed/installedBeamMachineConsequenceVignette.js?v=2';
import {
    ALIGNMENT_BEAM_ID,
    ALIGNMENT_BEAM_CORE_ID,
    ALIGNMENT_FIXTURE_ID,
    ALIGNMENT_START_ANCHOR,
    ALIGNMENT_SEAT_POSITION,
    ALIGNMENT_APPROACH_ARRIVE_EVENT,
    ALIGNMENT_CARRY_ARRIVE_EVENT,
    ALIGNMENT_COARSE_ARRIVE_EVENT,
    ALIGNMENT_RELEASE_LEFT_ARRIVE_EVENT,
    ALIGNMENT_ADJUST_ARRIVE_EVENT,
    ALIGNMENT_SEAT_EVENT,
    ALIGNMENT_APPROACH_MOVE_ID,
    ALIGNMENT_ACQUIRE_RIGHT_MOVE_ID,
    ALIGNMENT_BRACE_LEFT_MOVE_ID,
    ALIGNMENT_CARRY_MOVE_ID,
    ALIGNMENT_COARSE_MOVE_ID,
    ALIGNMENT_COARSE_INTERRUPT_MOVE_ID,
    ALIGNMENT_COARSE_RESUME_MOVE_ID,
    ALIGNMENT_RELEASE_LEFT_MOVE_ID,
    ALIGNMENT_ADJUST_MOVE_ID,
    ALIGNMENT_SEAT_MOVE_ID,
    ALIGNMENT_RELEASE_RIGHT_MOVE_ID,
    createDrawPlayerTwoHandAlignmentMapData,
    getAlignmentBeamPartIds,
    getAlignmentFixturePartIds,
} from '../src/content/seed/drawplayerTwoHandAlignmentVignette.js?v=installed-beam-machine-v1-1';
import {
    DRAWPLAYER_COMPOUND_ID,
    DRAWPLAYER_RIGHT_HAND_ID,
} from '../src/content/seed/drawplayerMarkIIIWorldVignette.js?v=9';
import {
    BEAM_MACHINE_ACTUATOR_TAG,
    BEAM_MACHINE_BARRIER_TAG,
    BEAM_MACHINE_PART_TAG,
} from '../src/content/installedBeamMachineContent.js?v=installed-beam-machine-v1-1';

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
    iframe.src = `../map.html?installed-beam-machine-validation=${Date.now()}`;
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
    return play.scene.triggerEvent(event, { intensity: 1, cause: 'installed-beam-machine-validation' });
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
const request = (play, moveId) => play.moveNetwork.requestMove(moveId, { cause: 'installed-beam-machine-task' });
const position = (world, id) => ({ ...world.getEntity(id).position });

function completeAlignment(play, { bodyIds, leftArmIds, rightArmIds, beamIds }) {
    check(request(play, ALIGNMENT_APPROACH_MOVE_ID).accepted,
        'the existing two-hand creation begins through its unchanged authored approach');
    setSlotTime(play, bodyIds, 1020);
    trigger(play, ALIGNMENT_APPROACH_ARRIVE_EVENT);
    check(request(play, ALIGNMENT_ACQUIRE_RIGHT_MOVE_ID).accepted,
        'the genuine right hand acquires the exact existing beam');
    setSlotTime(play, rightArmIds, 900);
    check(request(play, ALIGNMENT_BRACE_LEFT_MOVE_ID).accepted,
        'the genuine left hand remains an ordinary authored participant');
    setSlotTime(play, leftArmIds, 900);
    check(request(play, ALIGNMENT_CARRY_MOVE_ID).accepted,
        'the existing one-carrier relationship begins the same beam carry');
    setSlotTime(play, bodyIds, 1760);
    trigger(play, ALIGNMENT_CARRY_ARRIVE_EVENT);
    check(request(play, ALIGNMENT_COARSE_MOVE_ID).accepted,
        'final alignment remains explicit rather than inferred from position');
    setSlotTime(play, bodyIds, 310);
    check(request(play, ALIGNMENT_COARSE_INTERRUPT_MOVE_ID).accepted,
        'final alignment still supports the proven interruption path');
    check(request(play, ALIGNMENT_COARSE_RESUME_MOVE_ID).accepted,
        'interrupted final alignment resumes through the same retained playhead');
    setSlotTime(play, bodyIds, 760);
    trigger(play, ALIGNMENT_COARSE_ARRIVE_EVENT);
    check(request(play, ALIGNMENT_RELEASE_LEFT_MOVE_ID).accepted,
        'left-hand release remains sequential and independent');
    setSlotTime(play, leftArmIds, 790);
    trigger(play, ALIGNMENT_RELEASE_LEFT_ARRIVE_EVENT);
    check(request(play, ALIGNMENT_ADJUST_MOVE_ID).accepted,
        'the existing right-hand final adjustment remains required');
    setSlotTime(play, bodyIds, 650);
    trigger(play, ALIGNMENT_ADJUST_ARRIVE_EVENT);
    return position(play.world, ALIGNMENT_BEAM_CORE_ID);
}

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const markII = await fetch('../src/content/seed/drawplayer-mark-ii.map.json').then((response) => response.json());
    const prior = createDrawPlayerTwoHandAlignmentMapData(markII);
    const priorBytes = JSON.stringify(prior);
    const map = createInstalledBeamMachineConsequenceMapData(markII);
    const beamIds = getAlignmentBeamPartIds();
    const fixtureIds = getAlignmentFixturePartIds();
    const machineIds = getBeamMachinePartIds();
    const barrierIds = getBeamBarrierPartIds();
    const movingBarrierIds = getBeamBarrierMovingPartIds();
    const body = map.compounds.find((entry) => entry.id === DRAWPLAYER_COMPOUND_ID);
    const bodyIds = body.childIds.slice();
    const leftArmIds = bodyIds.filter((id) => /left-(?:upper-arm|lower-arm|hand)-1$/.test(id));
    const rightArmIds = bodyIds.filter((id) => /right-(?:upper-arm|lower-arm|hand)-1$/.test(id));
    const route = map.moveNetworkDefinition.routes.find((entry) => entry.id === INSTALLED_BEAM_MACHINE_ROUTE_ID);
    const machineEvents = [MACHINE_OPERATE_EVENT, MACHINE_OPERATION_INTERRUPT_EVENT, MACHINE_OPERATION_RESUME_EVENT,
        MACHINE_OPERATION_ARRIVE_EVENT, ALIGNMENT_REMOVE_EVENT, ALIGNMENT_REMOVE_ARRIVE_EVENT,
        ALIGNMENT_RESEAT_EVENT, ALIGNMENT_RESEAT_ARRIVE_EVENT];
    const machineBindings = map.sceneDefinition.bindings.filter((binding) => machineEvents.includes(binding.event));

    check(JSON.stringify(createDrawPlayerTwoHandAlignmentMapData(markII)) === priorBytes,
        'the remotely preserved Two-Hand Alignment MapData remains byte-identical');
    check(map !== prior && map.sceneId === INSTALLED_BEAM_MACHINE_SCENE_ID
        && map.moveNetworkDefinition.id === INSTALLED_BEAM_MACHINE_NETWORK_ID,
    'the downstream creation is one new portable MapData composition over the preserved milestone');
    check(map.compounds.find((entry) => entry.id === ALIGNMENT_BEAM_ID)?.childIds.join('|') === beamIds.join('|')
        && beamIds.every((id) => map.entities.filter((entry) => entry.id === id).length === 1),
    'the exact Calibration Alignment Beam identities survive exactly once—no installed clone exists');
    check(map.compounds.find((entry) => entry.id === ALIGNMENT_FIXTURE_ID)?.childIds.join('|') === fixtureIds.join('|'),
        'the exact receiving fixture remains the same installation target');
    check(map.compoundDefinitions.find((entry) => entry.id === BEAM_MACHINE_DEFINITION_ID)?.children.length === 8
        && map.compounds.find((entry) => entry.id === BEAM_MACHINE_ID)?.childIds.join('|') === machineIds.join('|'),
    'the downstream calibration press is one ordinary eight-part reusable composition');
    check(map.compoundDefinitions.find((entry) => entry.id === BEAM_MACHINE_BARRIER_DEFINITION_ID)?.children.length === 6
        && map.compounds.find((entry) => entry.id === BEAM_MACHINE_BARRIER_ID)?.childIds.join('|') === barrierIds.join('|'),
    'the useful access barrier is one ordinary six-part composition');
    check(movingBarrierIds.length === 3 && machineBindings.length === machineEvents.length,
        'one explicit operation addresses ordinary ram/barrier targets through authored Scene bindings');
    check(machineBindings.find((entry) => entry.event === MACHINE_OPERATE_EVENT)?.responses.map((entry) => entry.system).join('|') === 'motion|motion|manaic',
        'machine operation conducts existing Motion and one restrained Manaic consequence only');
    check(machineBindings.find((entry) => entry.event === MACHINE_OPERATION_INTERRUPT_EVENT)?.responses.map((entry) => entry.system).join('|') === 'spatial|spatial|motion'
        && machineBindings.find((entry) => entry.event === MACHINE_OPERATION_RESUME_EVENT)?.responses.every((entry) => entry.system === 'motion'),
    'operation interruption/resume uses the existing Motion and Spatial Commit contract');
    check(machineBindings.find((entry) => entry.event === ALIGNMENT_REMOVE_EVENT)?.responses.some((entry) => entry.effect === 'establish-translation-follow')
        && machineBindings.find((entry) => entry.event === ALIGNMENT_REMOVE_ARRIVE_EVENT)?.responses.some((entry) => entry.effect === 'release-translation-follow'),
    'removal reuses the one truthful right-hand carrier and explicitly releases it');
    check(route?.moveIds.filter((id) => id === MACHINE_OPERATE_MOVE_ID).length === 2
        && route?.moveIds.includes(ALIGNMENT_REMOVE_MOVE_ID) && route?.moveIds.includes(ALIGNMENT_RESEAT_MOVE_ID),
    'the finite authored route proves operate → remove → reseat → reoperate without hidden reset state');
    check(!route?.moveIds.some((id) => id.includes('-interrupt') || id.includes('-resume')),
    'optional interruption branches stay independently requestable rather than becoming mandatory complete-route steps');
    check(!map.moveNetworkDefinition.links.some((link) => link.from === 'idle' && link.to === MACHINE_OPERATE_MOVE_ID)
        && map.moveNetworkDefinition.links.some((link) => link.from === ALIGNMENT_RELEASE_RIGHT_MOVE_ID && link.to === MACHINE_OPERATE_MOVE_ID),
    'operation is unavailable at start and becomes requestable only through the explicit seated/released path');
    check(map.entities.some((entry) => entry.id === BEAM_MACHINE_LIGHT_ID)
        && map.entities.some((entry) => entry.id === BEAM_MACHINE_SURFACE_ID)
        && map.manaicDefinition.impulseProfiles.some((entry) => entry.id === MACHINE_OPERATION_PROFILE_ID)
        && map.manaicDefinition.particleResponses.some((entry) => entry.kind === MACHINE_OPERATION_KIND),
    'Light, Surface/Reflection and Particles remain independent authored receivers of operation');
    check(MACHINE_RAM_TRAVEL === 34 && MACHINE_BARRIER_TRAVEL === -78 && BEAM_UNSEAT_TRAVEL === -36,
        'ram, useful barrier and beam removal use small deliberate authored travel');
    check(Object.values(INSTALLED_BEAM_MACHINE_PRESSURE).every((decision) => decision === 'NOT EARNED'),
        'the creation records no speculative component, predicate, socket, state, capability, power or ownership seam');
    check(!('installedComponent' in map) && !('requirements' in map) && !('capabilities' in map)
        && !('socket' in map) && !('power' in map) && !('owner' in map) && !('containment' in map),
    'MapData contains no generalized installed-component or machine-capability truth');
    const [seedSource, contentSource] = await Promise.all([
        fetch('../src/content/seed/installedBeamMachineConsequenceVignette.js').then((response) => response.text()),
        fetch('../src/content/installedBeamMachineContent.js').then((response) => response.text()),
    ]);
    check(!/class\s+\w*(?:Installed|Requirement|Capability|Socket|Power|Machine|Constraint|Inventory|Equipment)System|new\s+\w*(?:Installed|Requirement|Capability|Socket|Power|Machine)System/.test(seedSource + contentSource),
        'source introduces no installed-component, requirement, capability, socket, power or machine system');

    const iframe = await bootMap();
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    const api = win.__cyclopsMap;
    api.loadMap(structuredClone(map));
    await frame(win);
    let world = api.getWorld();
    check(beamIds.every((id) => world.getEntity(id)) && fixtureIds.every((id) => world.getEntity(id))
        && machineIds.every((id) => world.getEntity(id)?.tags.has(BEAM_MACHINE_PART_TAG))
        && barrierIds.every((id) => world.getEntity(id)?.tags.has(BEAM_MACHINE_PART_TAG)),
    'real Map interchange reconstructs the same beam/fixture beside ordinary press and barrier identities');
    check(world.getEntity(BEAM_MACHINE_ACTUATOR_ID)?.tags.has(BEAM_MACHINE_ACTUATOR_TAG)
        && movingBarrierIds.every((id) => world.getEntity(id)?.tags.has(BEAM_MACHINE_BARRIER_TAG)),
    'Motion targets ordinary authored actuator and barrier tags rather than machine-owned objects');
    api.select(BEAM_MACHINE_ACTUATOR_ID);
    check(api.getSelectedCompound()?.id === BEAM_MACHINE_ID,
        'selecting the ram lets the author hold the press as one existing Compound');
    const authoredMachine = new Map(machineIds.map((id) => [id, position(world, id)]));
    const xControl = doc.querySelector('.cyclops-map-inspector input[type="number"]');
    change(xControl, world.getEntity(BEAM_MACHINE_ACTUATOR_ID).position.x + 5);
    check(machineIds.every((id) => closeEnough(world.getEntity(id).position.x, authoredMachine.get(id).x + 5, 0.01))
        && api.history.undo(),
    'press placement uses ordinary Compound translation and existing undo');
    check(api.history.redo() && api.history.undo()
        && machineIds.every((id) => closeEnough(world.getEntity(id).position.x, authoredMachine.get(id).x, 0.01)),
    'press placement redo returns deterministically to canonical authored position');
    const authoredBytes = JSON.stringify(api.serializeCurrent());
    api.loadMap(JSON.parse(authoredBytes));
    world = api.getWorld();
    const reloadedBytes = JSON.stringify(api.serializeCurrent());
    check(reloadedBytes === authoredBytes,
        `author → save → reload preserves beam, fixture, machine and causal composition byte-identically [saved=${authoredBytes.length} reloaded=${reloadedBytes.length}]`);
    const eventSelect = doc.querySelector('[data-scene-preview-control]');
    const authoredEvents = [...eventSelect.options].map((option) => option.value);
    check(machineEvents.every((event) => authoredEvents.includes(event)),
        'the real Scene authoring panel exposes operation, interruption, removal and reseat semantics');
    check(doc.querySelector('#map-move-network-panel').textContent.includes('Operate Beam-Calibrated Machine')
        && doc.querySelector('#map-move-network-panel').textContent.includes('Remove Seated Alignment Beam'),
    'the real Choreography Web exposes finite operation availability without a machine editor');
    const creationRoute = world.moveNetworkDefinition.routes
        .find((route) => route.id === INSTALLED_BEAM_MACHINE_ROUTE_ID);
    check(creationRoute.moveIds.slice(1).every((to, index) => world.moveNetworkDefinition.links
        .some((link) => link.from === creationRoute.moveIds[index] && link.to === to)),
    'authored creation route is a continuous chain from installation through operation, removal, reseat and restored operation');
    change(eventSelect, MACHINE_OPERATE_EVENT);
    const targetField = [...doc.querySelectorAll('.cyclops-map-scene-panel__field input')]
        .find((input) => input.value === BEAM_MACHINE_ACTUATOR_TAG);
    change(targetField, 'temporary-machine-authoring-check');
    check(world.sceneDefinition.bindings.find((binding) => binding.event === MACHINE_OPERATE_EVENT)
        .responses.some((response) => response.targetTag === 'temporary-machine-authoring-check') && api.history.undo(),
    'operation targeting edits through the existing Scene command and undo path');
    check(api.history.redo() && api.history.undo()
        && JSON.stringify(world.sceneDefinition) === JSON.stringify(map.sceneDefinition),
    'operation authoring redo is deterministic without introducing a special panel');

    const beforePlay = JSON.stringify(api.serializeCurrent());
    startPlay(doc);
    await frame(win);
    let play = api.playMode;
    const beamEntityRefs = new Map(beamIds.map((id) => [id, play.world.getEntity(id)]));
    const authoredBarrierY = position(play.world, movingBarrierIds[0]).y;
    const authoredRamY = position(play.world, BEAM_MACHINE_ACTUATOR_ID).y;
    check(play.moveNetwork.currentMoveId === 'idle'
        && closeEnough(position(play.world, ALIGNMENT_BEAM_CORE_ID).x, 300, 0.01)
        && closeEnough(position(play.world, movingBarrierIds[0]).y, authoredBarrierY, 0.01),
    'PLAY starts with the same beam unseated and the useful barrier physically closed');
    const beforePrematureImpulse = play.manaic.getLastImpulse()?.impulse.id;
    const premature = request(play, MACHINE_OPERATE_MOVE_ID);
    check(!premature.accepted && premature.reason === 'not-linked',
        'machine operation is semantically rejected before seating');
    check(play.manaic.getLastImpulse()?.impulse.id === beforePrematureImpulse
        && play.presentation.getActiveMotion(BEAM_MACHINE_ACTUATOR_ID, 'ambient') === null,
    'pre-seat rejection creates no false machine Motion or Manaic consequence');

    const alignedPosition = completeAlignment(play, { bodyIds, leftArmIds, rightArmIds, beamIds });
    check(closeEnough(alignedPosition.x, ALIGNMENT_SEAT_POSITION.x, 1.8)
        && play.spatial.getActiveTranslationFollows().length === beamIds.length,
    'the exact beam reaches the existing fixture with the one proven right-hand relationship intact');
    check(!request(play, MACHINE_OPERATE_MOVE_ID).accepted,
        'correct position alone remains insufficient to operate the machine');
    const seat = request(play, ALIGNMENT_SEAT_MOVE_ID);
    check(seat.accepted && seat.sceneEvent === ALIGNMENT_SEAT_EVENT,
        'the canonical explicit workshop.alignment.seat remains the real installation cause');
    setSlotTime(play, beamIds, 550);
    check(request(play, ALIGNMENT_RELEASE_RIGHT_MOVE_ID).accepted,
        'the same beam is released before the downstream machine acts independently');
    setSlotTime(play, rightArmIds, 760);
    check(play.spatial.getActiveTranslationFollows().length === 0
        && beamIds.every((id) => play.world.getEntity(id) === beamEntityRefs.get(id)),
    'release leaves the same ordinary beam identities seated with no stale hand relationship');

    const operated = request(play, MACHINE_OPERATE_MOVE_ID);
    const operationImpulseRecord = play.manaic.getLastImpulse();
    check(operated.accepted && operated.sceneEvent === MACHINE_OPERATE_EVENT,
        'explicit operation becomes legitimate only after the seated/released sequence');
    check(play.presentation.getActiveMotion(BEAM_MACHINE_ACTUATOR_ID, 'ambient')?.clip.id === 'installed-beam-machine-ram-operate'
        && movingBarrierIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === 'installed-beam-machine-barrier-open'),
    'the operation visibly couples the press ram to one useful ordinary barrier consequence');
    check(operationImpulseRecord?.impulse?.sourceEvent?.event === MACHINE_OPERATE_EVENT
        && operationImpulseRecord.receivers.some((receiver) => receiver.accepted && receiver.receiverId === BEAM_MACHINE_LIGHT_ID)
        && operationImpulseRecord.receivers.some((receiver) => receiver.accepted && receiver.receiverId === BEAM_MACHINE_SURFACE_ID),
    'operation provenance reaches independent Light and Surface/Reflection receivers through Manaic');
    check(play.particles.getBudget().activeParticles > 0,
        'the same explicit operation produces one restrained existing Particle response');
    const midAt = setSlotTime(play, [BEAM_MACHINE_ACTUATOR_ID, ...movingBarrierIds], 470, 'ambient');
    const barrierMid = play.spatial.inspect(movingBarrierIds[0], { slot: 'ambient', nowMs: midAt });
    check(barrierMid.presentedPosition.y < authoredBarrierY - 5
        && closeEnough(barrierMid.worldPosition.y, authoredBarrierY, 0.01),
    'during operation, useful barrier motion is visible while World waits for explicit commit');
    const interrupted = request(play, MACHINE_OPERATION_INTERRUPT_MOVE_ID);
    const interruptedBarrierY = position(play.world, movingBarrierIds[0]).y;
    check(interrupted.accepted && interruptedBarrierY < authoredBarrierY - 5,
        'machine interruption commits the current visible useful consequence without snapping');
    check(play.presentation.getActiveMotion(BEAM_MACHINE_ACTUATOR_ID, 'ambient').paused
        && play.presentation.getActiveMotion(movingBarrierIds[0], 'ambient').paused,
    'operation interruption pauses existing playheads without adding an animation stack');
    setSlotTime(play, [ALIGNMENT_BEAM_CORE_ID], 2, 'transient');
    const resumedOperation = request(play, MACHINE_OPERATION_RESUME_MOVE_ID);
    check(resumedOperation.accepted,
        'machine operation resumes through existing deterministic replacement semantics');
    setSlotTime(play, [BEAM_MACHINE_ACTUATOR_ID, ...movingBarrierIds], 1200, 'ambient');
    check(request(play, MACHINE_OPERATION_ARRIVE_MOVE_ID).accepted,
        'completed operation reaches one explicit arrival/commit semantic');
    const openBarrierY = position(play.world, movingBarrierIds[0]).y;
    check(closeEnough(position(play.world, BEAM_MACHINE_ACTUATOR_ID).y, authoredRamY + MACHINE_RAM_TRAVEL, 1)
        && closeEnough(openBarrierY, authoredBarrierY + MACHINE_BARRIER_TRAVEL, 1),
    'completed operation commits the ram and opens real access by the full authored travel');
    check(beamIds.every((id) => play.world.getEntity(id) === beamEntityRefs.get(id))
        && play.spatial.getActiveTranslationFollows().length === 0,
    'machine consequence remains independent of DrawPlayer and never replaces or owns the seated beam');

    setSlotTime(play, [ALIGNMENT_BEAM_CORE_ID], 2, 'transient');
    const remove = request(play, ALIGNMENT_REMOVE_MOVE_ID);
    check(remove.accepted && remove.sceneEvent === ALIGNMENT_REMOVE_EVENT
        && play.spatial.getActiveTranslationFollows().length === beamIds.length,
    'after completed operation DrawPlayer explicitly reacquires the same beam for removal');
    setSlotTime(play, rightArmIds, 920, 'transient');
    setSlotTime(play, [BEAM_MACHINE_ACTUATOR_ID, ...movingBarrierIds], 920, 'ambient');
    check(request(play, ALIGNMENT_REMOVE_ARRIVE_MOVE_ID).accepted,
        'completed removal reaches one explicit commit/release semantic');
    const removedBeamX = position(play.world, ALIGNMENT_BEAM_CORE_ID).x;
    check(closeEnough(removedBeamX, ALIGNMENT_SEAT_POSITION.x + BEAM_UNSEAT_TRAVEL, 1.5)
        && play.spatial.getActiveTranslationFollows().length === 0,
    'removal moves the same beam identity out of its seat and explicitly releases the carrier');
    check(closeEnough(position(play.world, BEAM_MACHINE_ACTUATOR_ID).y, authoredRamY, 1)
        && closeEnough(position(play.world, movingBarrierIds[0]).y, authoredBarrierY, 1),
    'beam removal returns the ordinary machine and barrier to truthful inactive positions');
    const impulseBeforeRemovedAttempt = play.manaic.getLastImpulse()?.impulse.id;
    const removedAttempt = request(play, MACHINE_OPERATE_MOVE_ID);
    check(!removedAttempt.accepted && play.manaic.getLastImpulse()?.impulse.id === impulseBeforeRemovedAttempt,
        'operation is rejected again after removal with no stale operational response');

    setSlotTime(play, [ALIGNMENT_BEAM_CORE_ID], 2, 'transient');
    const reseat = request(play, ALIGNMENT_RESEAT_MOVE_ID);
    check(reseat.accepted && reseat.sceneEvent === ALIGNMENT_RESEAT_EVENT
        && play.spatial.getActiveTranslationFollows().length === beamIds.length,
    'the same beam can be returned using the same one-carrier truth');
    setSlotTime(play, rightArmIds, 920, 'transient');
    check(request(play, ALIGNMENT_RESEAT_ARRIVE_MOVE_ID).accepted,
        'completed return reaches one explicit arrival while seating remains separate');
    check(closeEnough(position(play.world, ALIGNMENT_BEAM_CORE_ID).x, ALIGNMENT_SEAT_POSITION.x, 1.5)
        && play.spatial.getActiveTranslationFollows().length === beamIds.length,
    'reseat positioning returns the beam but still retains explicit seat as a separate cause');
    setSlotTime(play, [ALIGNMENT_BEAM_CORE_ID], 2, 'transient');
    check(request(play, ALIGNMENT_SEAT_MOVE_ID).accepted,
        'the canonical explicit seat must be requested again rather than inferred from return position');
    setSlotTime(play, beamIds, 550);
    check(request(play, ALIGNMENT_RELEASE_RIGHT_MOVE_ID).accepted,
        'second seating again releases DrawPlayer before machine operation');
    setSlotTime(play, rightArmIds, 760);
    const secondOperate = request(play, MACHINE_OPERATE_MOVE_ID);
    check(secondOperate.accepted && play.manaic.getLastImpulse()?.impulse?.id !== operationImpulseRecord?.impulse?.id,
        'reoperation is legitimately available after reseating without a hidden one-shot reset');
    check(play.scene.getRecentEvents(99).length <= 32 && play.spatial.getRecent().length <= 24
        && play.moveNetwork.getRecent().length <= 24,
    'operation, removal and reseat provenance remain strictly bounded');
    check(play.scene.getRecentEvents(32).some((entry) => entry.event === MACHINE_OPERATE_EVENT)
        && play.scene.getRecentEvents(32).some((entry) => entry.event === ALIGNMENT_REMOVE_EVENT)
        && play.scene.getRecentEvents(32).some((entry) => entry.event === ALIGNMENT_RESEAT_EVENT),
    'inspection preserves seat → operation → removal → reseat causal events');

    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === beforePlay,
        'STOP discards operation, open barrier, removal, reseat and receivers with byte-identical MapData');
    startPlay(doc);
    await frame(win);
    play = api.playMode;
    check(play.spatial.getActiveTranslationFollows().length === 0
        && play.spatial.getRecent().length === 0
        && !play.scene.getRecentEvents(99).some((entry) => machineEvents.includes(entry.event)),
    'restart contains no stale hand relationship, operation, removal or provenance history');
    check(closeEnough(position(play.world, ALIGNMENT_BEAM_CORE_ID).x, 300, 0.01)
        && closeEnough(position(play.world, BEAM_MACHINE_ACTUATOR_ID).y, authoredRamY, 0.01)
        && closeEnough(position(play.world, movingBarrierIds[0]).y, authoredBarrierY, 0.01),
    'restart rebuilds authored unseated beam and inactive machine truth');
    check(!request(play, MACHINE_OPERATE_MOVE_ID).accepted,
        'fresh PLAY again rejects operation before explicit seating');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === beforePlay,
        'author → save/reload → PLAY cycles → STOP/restart remains authoring-boundary clean');

    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__installedBeamMachineConsequence = { map, frame: iframe };
    if (persist) api.saveToLocalStorage();
    else iframe.remove();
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
