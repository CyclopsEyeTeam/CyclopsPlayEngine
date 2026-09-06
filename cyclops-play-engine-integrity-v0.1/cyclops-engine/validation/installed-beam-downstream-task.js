import {
    INSTALLED_BEAM_DOWNSTREAM_SCENE_ID,
    INSTALLED_BEAM_DOWNSTREAM_NETWORK_ID,
    INSTALLED_BEAM_DOWNSTREAM_ROUTE_ID,
    DOWNSTREAM_PARTICIPANT_ID,
    DOWNSTREAM_PARTICIPANT_DEFINITION_ID,
    DOWNSTREAM_PARTICIPANT_CORE_ID,
    DOWNSTREAM_PARTICIPANT_LENS_ID,
    DOWNSTREAM_TARGET_ID,
    DOWNSTREAM_TARGET_DEFINITION_ID,
    DOWNSTREAM_TARGET_CORE_ID,
    DOWNSTREAM_TARGET_LENS_ID,
    DOWNSTREAM_TARGET_SURFACE_ID,
    DOWNSTREAM_TARGET_LIGHT_ID,
    DOWNSTREAM_CROSS_EVENT,
    DOWNSTREAM_CROSS_INTERRUPT_EVENT,
    DOWNSTREAM_CROSS_RESUME_EVENT,
    DOWNSTREAM_CROSS_ARRIVE_EVENT,
    DOWNSTREAM_APPROACH_EVENT,
    DOWNSTREAM_APPROACH_ARRIVE_EVENT,
    DOWNSTREAM_WORK_EVENT,
    DOWNSTREAM_WORK_COMPLETE_EVENT,
    DOWNSTREAM_CROSS_MOVE_ID,
    DOWNSTREAM_CROSS_INTERRUPT_MOVE_ID,
    DOWNSTREAM_CROSS_RESUME_MOVE_ID,
    DOWNSTREAM_CROSS_ARRIVE_MOVE_ID,
    DOWNSTREAM_APPROACH_MOVE_ID,
    DOWNSTREAM_APPROACH_ARRIVE_MOVE_ID,
    DOWNSTREAM_WORK_MOVE_ID,
    DOWNSTREAM_WORK_COMPLETE_MOVE_ID,
    DOWNSTREAM_CROSS_CLIP,
    DOWNSTREAM_APPROACH_CLIP,
    DOWNSTREAM_WORK_CLIP,
    DOWNSTREAM_WORK_PROFILE_ID,
    DOWNSTREAM_WORK_KIND,
    DOWNSTREAM_START_POSITION,
    DOWNSTREAM_FAR_POSITION,
    DOWNSTREAM_WORK_POSITION,
    DOWNSTREAM_TARGET_ANCHOR,
    DOWNSTREAM_CROSS_TRAVEL,
    INSTALLED_BEAM_DOWNSTREAM_PRESSURE,
    createInstalledBeamDownstreamTaskMapData,
    getDownstreamParticipantPartIds,
    getDownstreamTargetPartIds,
    getDownstreamTargetActuatorPartIds,
} from '../src/content/seed/installedBeamDownstreamTaskVignette.js?v=1';
import {
    MACHINE_OPERATE_EVENT,
    MACHINE_OPERATION_INTERRUPT_EVENT,
    MACHINE_OPERATION_RESUME_EVENT,
    MACHINE_OPERATION_ARRIVE_EVENT,
    ALIGNMENT_REMOVE_EVENT,
    ALIGNMENT_REMOVE_ARRIVE_EVENT,
    MACHINE_OPERATE_MOVE_ID,
    MACHINE_OPERATION_INTERRUPT_MOVE_ID,
    MACHINE_OPERATION_RESUME_MOVE_ID,
    MACHINE_OPERATION_ARRIVE_MOVE_ID,
    ALIGNMENT_REMOVE_MOVE_ID,
    ALIGNMENT_REMOVE_ARRIVE_MOVE_ID,
    BEAM_MACHINE_ID,
    BEAM_MACHINE_ACTUATOR_ID,
    BEAM_MACHINE_BARRIER_ID,
    MACHINE_BARRIER_TRAVEL,
    createInstalledBeamMachineConsequenceMapData as createParentMap,
    getBeamMachinePartIds,
    getBeamBarrierPartIds,
    getBeamBarrierMovingPartIds,
} from '../src/content/seed/installedBeamMachineConsequenceVignette.js?v=installed-beam-downstream-task-v1-1';
import {
    ALIGNMENT_BEAM_ID,
    ALIGNMENT_BEAM_CORE_ID,
    ALIGNMENT_FIXTURE_ID,
    ALIGNMENT_SEAT_POSITION,
    ALIGNMENT_APPROACH_ARRIVE_EVENT,
    ALIGNMENT_CARRY_ARRIVE_EVENT,
    ALIGNMENT_COARSE_ARRIVE_EVENT,
    ALIGNMENT_RELEASE_LEFT_ARRIVE_EVENT,
    ALIGNMENT_ADJUST_ARRIVE_EVENT,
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
    getAlignmentBeamPartIds,
    getAlignmentFixturePartIds,
} from '../src/content/seed/drawplayerTwoHandAlignmentVignette.js?v=installed-beam-machine-v1-1';
import {
    DRAWPLAYER_COMPOUND_ID,
} from '../src/content/seed/drawplayerMarkIIIWorldVignette.js?v=9';
import { OPEN_GATE_TRAVELLER_TAG } from '../src/content/openGateTravellerContent.js?v=open-gate-traversal-v1-1';
import {
    FAR_SIDE_SERVICE_ACTUATOR_TAG,
    FAR_SIDE_SERVICE_TARGET_TAG,
} from '../src/content/farSideServiceContent.js?v=far-side-maintenance-v1-1';
import {
    BEAM_MACHINE_BARRIER_TAG,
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
    iframe.src = `../map.html?installed-beam-downstream-validation=${Date.now()}`;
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
    return play.scene.triggerEvent(event, { intensity: 1, cause: 'installed-beam-downstream-validation' });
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
const request = (play, moveId) => play.moveNetwork.requestMove(moveId, { cause: 'installed-beam-downstream-task' });
const position = (world, id) => ({ ...world.getEntity(id).position });

function completeAlignment(play, { bodyIds, leftArmIds, rightArmIds, beamIds }) {
    check(request(play, ALIGNMENT_APPROACH_MOVE_ID).accepted,
        'DrawPlayer begins the genuine inherited beam approach');
    setSlotTime(play, bodyIds, 1020);
    trigger(play, ALIGNMENT_APPROACH_ARRIVE_EVENT);
    check(request(play, ALIGNMENT_ACQUIRE_RIGHT_MOVE_ID).accepted,
        'the real right hand acquires the exact inherited beam');
    setSlotTime(play, rightArmIds, 900);
    check(request(play, ALIGNMENT_BRACE_LEFT_MOVE_ID).accepted,
        'the ordinary left hand participates through the existing authored brace');
    setSlotTime(play, leftArmIds, 900);
    check(request(play, ALIGNMENT_CARRY_MOVE_ID).accepted,
        'the established one-carrier relationship begins the real carry');
    setSlotTime(play, bodyIds, 1760);
    trigger(play, ALIGNMENT_CARRY_ARRIVE_EVENT);
    check(request(play, ALIGNMENT_COARSE_MOVE_ID).accepted,
        'final alignment remains an explicit authored request');
    setSlotTime(play, bodyIds, 310);
    check(request(play, ALIGNMENT_COARSE_INTERRUPT_MOVE_ID).accepted,
        'the inherited DrawPlayer alignment interruption remains valid');
    check(request(play, ALIGNMENT_COARSE_RESUME_MOVE_ID).accepted,
        'the inherited DrawPlayer alignment resumes deterministically');
    setSlotTime(play, bodyIds, 760);
    trigger(play, ALIGNMENT_COARSE_ARRIVE_EVENT);
    check(request(play, ALIGNMENT_RELEASE_LEFT_MOVE_ID).accepted,
        'left-hand release remains sequential');
    setSlotTime(play, leftArmIds, 790);
    trigger(play, ALIGNMENT_RELEASE_LEFT_ARRIVE_EVENT);
    check(request(play, ALIGNMENT_ADJUST_MOVE_ID).accepted,
        'right-hand final adjustment remains required');
    setSlotTime(play, bodyIds, 650);
    trigger(play, ALIGNMENT_ADJUST_ARRIVE_EVENT);
    check(closeEnough(position(play.world, ALIGNMENT_BEAM_CORE_ID).x, ALIGNMENT_SEAT_POSITION.x, 1.8),
        'the exact beam reaches the exact receiving fixture');
}

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const markII = await fetch('../src/content/seed/drawplayer-mark-ii.map.json').then((response) => response.json());
    const parent = createParentMap(markII);
    const parentBytes = JSON.stringify(parent);
    const map = createInstalledBeamDownstreamTaskMapData(markII);
    const beamIds = getAlignmentBeamPartIds();
    const fixtureIds = getAlignmentFixturePartIds();
    const machineIds = getBeamMachinePartIds();
    const barrierIds = getBeamBarrierPartIds();
    const movingBarrierIds = getBeamBarrierMovingPartIds();
    const participantIds = getDownstreamParticipantPartIds();
    const targetIds = getDownstreamTargetPartIds();
    const targetActuatorIds = getDownstreamTargetActuatorPartIds();
    const body = map.compounds.find((entry) => entry.id === DRAWPLAYER_COMPOUND_ID);
    const bodyIds = body.childIds.slice();
    const leftArmIds = bodyIds.filter((id) => /left-(?:upper-arm|lower-arm|hand)-1$/.test(id));
    const rightArmIds = bodyIds.filter((id) => /right-(?:upper-arm|lower-arm|hand)-1$/.test(id));
    const downstreamEvents = [
        DOWNSTREAM_CROSS_EVENT, DOWNSTREAM_CROSS_INTERRUPT_EVENT, DOWNSTREAM_CROSS_RESUME_EVENT,
        DOWNSTREAM_CROSS_ARRIVE_EVENT, DOWNSTREAM_APPROACH_EVENT, DOWNSTREAM_APPROACH_ARRIVE_EVENT,
        DOWNSTREAM_WORK_EVENT, DOWNSTREAM_WORK_COMPLETE_EVENT,
    ];
    const downstreamBindingsList = map.sceneDefinition.bindings
        .filter((binding) => downstreamEvents.includes(binding.event));
    const route = map.moveNetworkDefinition.routes
        .find((entry) => entry.id === INSTALLED_BEAM_DOWNSTREAM_ROUTE_ID);

    check(JSON.stringify(createParentMap(markII)) === parentBytes,
        'the remotely preserved Installed Beam → Machine Consequence MapData remains byte-identical');
    check(map !== parent && map.sceneId === INSTALLED_BEAM_DOWNSTREAM_SCENE_ID
        && map.moveNetworkDefinition.id === INSTALLED_BEAM_DOWNSTREAM_NETWORK_ID,
    'the downstream task is one new portable composition over the exact parent world');
    check(map.compounds.find((entry) => entry.id === ALIGNMENT_BEAM_ID)?.childIds.join('|') === beamIds.join('|')
        && beamIds.every((id) => map.entities.filter((entry) => entry.id === id).length === 1),
    'the exact inherited beam identities remain present exactly once');
    check(map.compounds.find((entry) => entry.id === ALIGNMENT_FIXTURE_ID)?.childIds.join('|') === fixtureIds.join('|'),
        'the exact inherited receiving fixture remains authoritative');
    check(map.compounds.find((entry) => entry.id === BEAM_MACHINE_ID)?.childIds.join('|') === machineIds.join('|')
        && map.compounds.find((entry) => entry.id === BEAM_MACHINE_BARRIER_ID)?.childIds.join('|') === barrierIds.join('|'),
    'the real calibration press and real access barrier are reused unchanged');
    check(map.compoundDefinitions.find((entry) => entry.id === DOWNSTREAM_PARTICIPANT_DEFINITION_ID)?.children.length === 7
        && map.compounds.find((entry) => entry.id === DOWNSTREAM_PARTICIPANT_ID)?.childIds.join('|') === participantIds.join('|'),
    'one independent ordinary seven-part inspection trolley is placed near-side');
    check(map.compoundDefinitions.find((entry) => entry.id === DOWNSTREAM_TARGET_DEFINITION_ID)?.children.length === 9
        && map.compounds.find((entry) => entry.id === DOWNSTREAM_TARGET_ID)?.childIds.join('|') === targetIds.join('|'),
    'one independent ordinary nine-part calibration relay is placed far-side');
    check(DOWNSTREAM_PARTICIPANT_ID !== DRAWPLAYER_COMPOUND_ID
        && !participantIds.some((id) => bodyIds.includes(id)),
    'the downstream participant is not DrawPlayer and shares no DrawPlayer part identity');
    check(map.entities.find((entry) => entry.id === DOWNSTREAM_PARTICIPANT_CORE_ID)?.position.x === DOWNSTREAM_START_POSITION.x
        && DOWNSTREAM_TARGET_ANCHOR.x > DOWNSTREAM_START_POSITION.x,
    'authored initial truth places participant near-side and target beyond the barrier');
    check(downstreamBindingsList.length === downstreamEvents.length
        && downstreamBindingsList.find((entry) => entry.event === DOWNSTREAM_CROSS_EVENT)?.responses.every((response) => response.system === 'motion'),
    'Scene conducts crossing through existing Motion only');
    check(downstreamBindingsList.find((entry) => entry.event === DOWNSTREAM_CROSS_INTERRUPT_EVENT)
        ?.responses.map((response) => response.system).join('|') === 'spatial|motion'
        && downstreamBindingsList.find((entry) => entry.event === DOWNSTREAM_CROSS_RESUME_EVENT)
            ?.responses.every((response) => response.system === 'motion'),
    'crossing interruption/resume uses existing Spatial Commit and Motion semantics');
    check(downstreamBindingsList.find((entry) => entry.event === DOWNSTREAM_WORK_EVENT)
        ?.responses.map((response) => response.system).join('|') === 'motion|manaic',
    'useful work uses existing target Motion plus one Manaic cause');
    check(map.entities.some((entry) => entry.id === DOWNSTREAM_TARGET_LIGHT_ID)
        && map.entities.some((entry) => entry.id === DOWNSTREAM_TARGET_SURFACE_ID)
        && map.manaicDefinition.impulseProfiles.some((entry) => entry.id === DOWNSTREAM_WORK_PROFILE_ID)
        && map.manaicDefinition.particleResponses.some((entry) => entry.kind === DOWNSTREAM_WORK_KIND),
    'Light, Surface/Reflection and Particles remain independent target receivers');
    check(!map.moveNetworkDefinition.links.some((link) => link.from === 'idle' && link.to === DOWNSTREAM_CROSS_MOVE_ID)
        && map.moveNetworkDefinition.links.some((link) => link.from === MACHINE_OPERATION_ARRIVE_MOVE_ID && link.to === DOWNSTREAM_CROSS_MOVE_ID),
    'crossing is authored only after the genuine machine-arrival/open-barrier cause');
    check(map.moveNetworkDefinition.links.some((link) => link.from === DOWNSTREAM_CROSS_ARRIVE_MOVE_ID && link.to === ALIGNMENT_REMOVE_MOVE_ID)
        && map.moveNetworkDefinition.links.some((link) => link.from === ALIGNMENT_REMOVE_ARRIVE_MOVE_ID && link.to === DOWNSTREAM_APPROACH_MOVE_ID),
    'the same beam may be removed after crossing while local far-side work remains available');
    check(map.moveNetworkDefinition.links.some((link) => link.from === DOWNSTREAM_APPROACH_ARRIVE_MOVE_ID && link.to === DOWNSTREAM_WORK_MOVE_ID)
        && !map.moveNetworkDefinition.links.some((link) => link.from === DOWNSTREAM_CROSS_MOVE_ID && link.to === DOWNSTREAM_WORK_MOVE_ID),
    'far-side arrival and explicit target approach remain distinct from useful-work intent');
    check(route?.moveIds.includes(MACHINE_OPERATION_ARRIVE_MOVE_ID)
        && route?.moveIds.includes(DOWNSTREAM_CROSS_MOVE_ID)
        && route?.moveIds.includes(ALIGNMENT_REMOVE_MOVE_ID)
        && route?.moveIds.at(-1) === DOWNSTREAM_WORK_COMPLETE_MOVE_ID,
    'one finite authored route proves install → open → cross → close → work');
    check(route?.moveIds.slice(1).every((to, index) => map.moveNetworkDefinition.links
        .some((link) => link.from === route.moveIds[index] && link.to === to)),
    'every step in the authored creation route is connected through explicit availability');
    check(Object.values(INSTALLED_BEAM_DOWNSTREAM_PRESSURE).every((decision) => decision === 'NOT EARNED'),
        'all requested architecture pressures remain explicitly not earned');
    check(!('installedState' in map) && !('requirements' in map) && !('predicates' in map)
        && !('navigation' in map) && !('tasks' in map) && !('objectives' in map)
        && !('capabilities' in map) && !('persistentWorldState' in map),
    'MapData contains no generalized condition, task, navigation, capability or persistent-state truth');
    const seedSource = await fetch('../src/content/seed/installedBeamDownstreamTaskVignette.js').then((response) => response.text());
    check(!/class\s+\w*(?:Installed|Condition|Predicate|Requirement|Collision|Navigation|Path|Capability|Task|Objective|Quest)System|new\s+\w*(?:Installed|Condition|Predicate|Requirement|Collision|Navigation|Path|Capability|Task|Objective|Quest)System/.test(seedSource),
        'source introduces no installed-state, condition, navigation, task or capability system');

    const iframe = await bootMap();
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    const api = win.__cyclopsMap;
    api.loadMap(structuredClone(map));
    await frame(win);
    let world = api.getWorld();
    check(beamIds.every((id) => world.getEntity(id)) && machineIds.every((id) => world.getEntity(id))
        && movingBarrierIds.every((id) => world.getEntity(id)?.tags.has(BEAM_MACHINE_BARRIER_TAG)),
    'real Map interchange reconstructs the inherited beam, machine and moving barrier');
    const targetGeometryIds = targetIds.filter((id) => ![DOWNSTREAM_TARGET_SURFACE_ID, DOWNSTREAM_TARGET_LIGHT_ID].includes(id));
    check(participantIds.every((id) => world.getEntity(id)?.tags.has(OPEN_GATE_TRAVELLER_TAG))
        && targetGeometryIds.every((id) => world.getEntity(id)?.tags.has(FAR_SIDE_SERVICE_TARGET_TAG))
        && world.getEntity(DOWNSTREAM_TARGET_SURFACE_ID)?.components.surface
        && world.getEntity(DOWNSTREAM_TARGET_LIGHT_ID)?.components.light,
    'the real World reconstructs participant and target as ordinary tagged entities');
    check(targetActuatorIds.every((id) => world.getEntity(id)?.tags.has(FAR_SIDE_SERVICE_ACTUATOR_TAG)),
        'target Motion addresses ordinary authored actuator tags');
    api.select(DOWNSTREAM_PARTICIPANT_CORE_ID);
    check(api.getSelectedCompound()?.id === DOWNSTREAM_PARTICIPANT_ID,
        'selecting the trolley body lets the author hold the ordinary participant as one Compound');
    const authoredParticipant = new Map(participantIds.map((id) => [id, position(world, id)]));
    let xControl = doc.querySelector('.cyclops-map-inspector input[type="number"]');
    change(xControl, world.getEntity(DOWNSTREAM_PARTICIPANT_CORE_ID).position.x + 5);
    check(participantIds.every((id) => closeEnough(world.getEntity(id).position.x, authoredParticipant.get(id).x + 5, 0.01))
        && api.history.undo(),
    'participant placement uses ordinary Compound translation and existing undo');
    check(api.history.redo() && api.history.undo()
        && participantIds.every((id) => closeEnough(world.getEntity(id).position.x, authoredParticipant.get(id).x, 0.01)),
    'participant placement redo returns deterministically to authored truth');
    api.select(DOWNSTREAM_TARGET_CORE_ID);
    check(api.getSelectedCompound()?.id === DOWNSTREAM_TARGET_ID,
        'selecting the relay core exposes the ordinary target Compound');
    const authoredTarget = new Map(targetIds.map((id) => [id, position(world, id)]));
    xControl = doc.querySelector('.cyclops-map-inspector input[type="number"]');
    change(xControl, world.getEntity(DOWNSTREAM_TARGET_CORE_ID).position.x - 4);
    check(targetIds.every((id) => closeEnough(world.getEntity(id).position.x, authoredTarget.get(id).x - 4, 0.01))
        && api.history.undo(),
    'target placement uses the same general Compound edit/undo path');
    check(api.history.redo() && api.history.undo()
        && targetIds.every((id) => closeEnough(world.getEntity(id).position.x, authoredTarget.get(id).x, 0.01)),
    'target placement redo is deterministic');
    const authoredBytes = JSON.stringify(api.serializeCurrent());
    api.loadMap(JSON.parse(authoredBytes));
    world = api.getWorld();
    const reloadedBytes = JSON.stringify(api.serializeCurrent());
    check(reloadedBytes === authoredBytes,
        `author → save → reload preserves the complete causal world byte-identically [saved=${authoredBytes.length} reloaded=${reloadedBytes.length}]`);
    const eventSelect = doc.querySelector('[data-scene-preview-control]');
    const authoredEvents = [...eventSelect.options].map((option) => option.value);
    check(downstreamEvents.every((event) => authoredEvents.includes(event)),
        'the real Scene authoring panel exposes crossing, interruption, arrival and work');
    check(doc.querySelector('#map-move-network-panel').textContent.includes('Cross Beam-Opened Access')
        && doc.querySelector('#map-move-network-panel').textContent.includes('Calibrate Far-Side Relay'),
    'the real Choreography Web exposes access and downstream work without a task editor');
    const creationRoute = world.moveNetworkDefinition.routes
        .find((entry) => entry.id === INSTALLED_BEAM_DOWNSTREAM_ROUTE_ID);
    check(creationRoute.moveIds.slice(1).every((to, index) => world.moveNetworkDefinition.links
        .some((link) => link.from === creationRoute.moveIds[index] && link.to === to)),
    'the reloaded World retains the full explicit creation route');
    change(eventSelect, DOWNSTREAM_CROSS_EVENT);
    const targetField = [...doc.querySelectorAll('.cyclops-map-scene-panel__field input')]
        .find((input) => input.value === OPEN_GATE_TRAVELLER_TAG);
    change(targetField, 'temporary-downstream-authoring-check');
    check(world.sceneDefinition.bindings.find((binding) => binding.event === DOWNSTREAM_CROSS_EVENT)
        .responses.some((response) => response.targetTag === 'temporary-downstream-authoring-check') && api.history.undo(),
    'crossing target edits through the existing Scene command and undo path');
    check(api.history.redo() && api.history.undo()
        && JSON.stringify(world.sceneDefinition) === JSON.stringify(map.sceneDefinition),
    'Scene authoring redo is deterministic without a special access panel');

    const beforePlay = JSON.stringify(api.serializeCurrent());
    startPlay(doc);
    await frame(win);
    let play = api.playMode;
    const participantEntityRefs = new Map(participantIds.map((id) => [id, play.world.getEntity(id)]));
    const targetEntityRefs = new Map(targetIds.map((id) => [id, play.world.getEntity(id)]));
    const authoredBarrierY = position(play.world, movingBarrierIds[0]).y;
    check(play.moveNetwork.currentMoveId === 'idle'
        && closeEnough(position(play.world, DOWNSTREAM_PARTICIPANT_CORE_ID).x, DOWNSTREAM_START_POSITION.x, 0.01)
        && closeEnough(position(play.world, movingBarrierIds[0]).y, authoredBarrierY, 0.01),
    'PLAY starts with beam unseated, barrier closed and ordinary participant near-side');
    const impulseBeforeBlocked = play.manaic.getLastImpulse()?.impulse.id;
    const prematureCross = request(play, DOWNSTREAM_CROSS_MOVE_ID);
    check(!prematureCross.accepted && prematureCross.reason === 'not-linked',
        'participant passage is explicitly rejected before the real beam seating chain');
    const prematureWork = request(play, DOWNSTREAM_WORK_MOVE_ID);
    check(!prematureWork.accepted && prematureWork.reason === 'not-linked',
        'downstream work is explicitly rejected while the target remains inaccessible');
    check(play.manaic.getLastImpulse()?.impulse.id === impulseBeforeBlocked
        && play.presentation.getActiveMotion(DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient') === null
        && play.presentation.getActiveMotion(DOWNSTREAM_TARGET_CORE_ID, 'ambient') === null,
    'blocked requests create no false traversal, work or receiver expression');

    completeAlignment(play, { bodyIds, leftArmIds, rightArmIds, beamIds });
    check(!request(play, MACHINE_OPERATE_MOVE_ID).accepted,
        'mere position still cannot bypass the canonical explicit seat and release');
    check(request(play, ALIGNMENT_SEAT_MOVE_ID).accepted,
        'the canonical explicit seat is the real installation cause');
    setSlotTime(play, beamIds, 550);
    check(request(play, ALIGNMENT_RELEASE_RIGHT_MOVE_ID).accepted,
        'DrawPlayer releases the same beam before the machine may act independently');
    setSlotTime(play, rightArmIds, 760);
    const operated = request(play, MACHINE_OPERATE_MOVE_ID);
    check(operated.accepted && operated.sceneEvent === MACHINE_OPERATE_EVENT,
        'the inherited calibration press becomes operable only after the genuine chain');
    setSlotTime(play, [BEAM_MACHINE_ACTUATOR_ID, ...movingBarrierIds], 470, 'ambient');
    check(request(play, MACHINE_OPERATION_INTERRUPT_MOVE_ID).accepted,
        'the inherited machine-operation interruption remains valid');
    setSlotTime(play, [ALIGNMENT_BEAM_CORE_ID], 2, 'transient');
    check(request(play, MACHINE_OPERATION_RESUME_MOVE_ID).accepted,
        'the inherited machine operation resumes through existing semantics');
    setSlotTime(play, [BEAM_MACHINE_ACTUATOR_ID, ...movingBarrierIds], 1200, 'ambient');
    check(request(play, MACHINE_OPERATION_ARRIVE_MOVE_ID).accepted,
        'machine arrival explicitly commits the real access consequence');
    const openBarrierY = position(play.world, movingBarrierIds[0]).y;
    check(closeEnough(openBarrierY, authoredBarrierY + MACHINE_BARRIER_TRAVEL, 1),
        'the same real barrier is physically open by its full authored travel');
    setSlotTime(play, [ALIGNMENT_BEAM_CORE_ID], 2, 'transient');

    const crossing = request(play, DOWNSTREAM_CROSS_MOVE_ID);
    check(crossing.accepted && crossing.sceneEvent === DOWNSTREAM_CROSS_EVENT,
        'only the genuine open-barrier state makes ordinary participant crossing available');
    check(participantIds.every((id) => play.presentation.getActiveMotion(id, 'transient')?.clip.id === DOWNSTREAM_CROSS_CLIP),
        'the participant crosses as ordinary entities through existing Motion');
    const crossingMidAt = setSlotTime(play, participantIds, 560);
    const crossingMid = play.spatial.inspect(DOWNSTREAM_PARTICIPANT_CORE_ID, { slot: 'transient', nowMs: crossingMidAt });
    check(crossingMid.presentedPosition.x > DOWNSTREAM_START_POSITION.x + 20
        && closeEnough(crossingMid.worldPosition.x, DOWNSTREAM_START_POSITION.x, 0.01),
    'crossing presentation moves while World waits for explicit Spatial Commit');
    check(!request(play, DOWNSTREAM_WORK_MOVE_ID).accepted,
        'premature work remains rejected while the trolley is still crossing');
    const interrupted = request(play, DOWNSTREAM_CROSS_INTERRUPT_MOVE_ID);
    const interruptedX = position(play.world, DOWNSTREAM_PARTICIPANT_CORE_ID).x;
    check(interrupted.accepted && interruptedX > DOWNSTREAM_START_POSITION.x + 20
        && interruptedX < DOWNSTREAM_FAR_POSITION.x - 20,
    'crossing interruption commits the ordinary trolley at its truthful intermediate position');
    check(play.presentation.getActiveMotion(DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient')?.paused,
        'interruption pauses the retained crossing playhead without an animation stack');
    setSlotTime(play, [DOWNSTREAM_PARTICIPANT_LENS_ID], 2, 'ambient');
    const resumedCrossing = request(play, DOWNSTREAM_CROSS_RESUME_MOVE_ID);
    check(resumedCrossing.accepted
        && !play.presentation.getActiveMotion(DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient')?.paused,
    'crossing resumes deterministically from the committed interruption');
    setSlotTime(play, participantIds, 1520, 'transient');
    check(request(play, DOWNSTREAM_CROSS_ARRIVE_MOVE_ID).accepted,
        'crossing reaches one explicit far-side arrival/commit semantic');
    check(closeEnough(position(play.world, DOWNSTREAM_PARTICIPANT_CORE_ID).x, DOWNSTREAM_FAR_POSITION.x, 1)
        && participantIds.every((id) => play.world.getEntity(id) === participantEntityRefs.get(id)),
    'the same ordinary participant identities finish at truthful far-side World coordinates');
    setSlotTime(play, [DOWNSTREAM_PARTICIPANT_LENS_ID], 2, 'ambient');

    const remove = request(play, ALIGNMENT_REMOVE_MOVE_ID);
    check(remove.accepted && remove.sceneEvent === ALIGNMENT_REMOVE_EVENT,
        'after access is used DrawPlayer explicitly removes the same beam');
    setSlotTime(play, rightArmIds, 920, 'transient');
    setSlotTime(play, [BEAM_MACHINE_ACTUATOR_ID, ...movingBarrierIds], 920, 'ambient');
    check(request(play, ALIGNMENT_REMOVE_ARRIVE_MOVE_ID).accepted,
        'beam removal reaches the inherited explicit commit/release semantic');
    check(closeEnough(position(play.world, movingBarrierIds[0]).y, authoredBarrierY, 1),
        'removing the beam closes the same access barrier');
    check(closeEnough(position(play.world, DOWNSTREAM_PARTICIPANT_CORE_ID).x, DOWNSTREAM_FAR_POSITION.x, 1),
        'barrier closure does not revoke the participant position it legitimately reached');
    check(!request(play, DOWNSTREAM_CROSS_MOVE_ID).accepted,
        'closed access no longer offers another crossing from the removal state');
    setSlotTime(play, [ALIGNMENT_BEAM_CORE_ID], 2, 'transient');

    const approach = request(play, DOWNSTREAM_APPROACH_MOVE_ID);
    check(approach.accepted && approach.sceneEvent === DOWNSTREAM_APPROACH_EVENT,
        'already-far-side local approach remains legitimate after the barrier closes');
    check(!request(play, DOWNSTREAM_WORK_MOVE_ID).accepted,
        'proximity intent cannot be skipped while the approach is still active');
    setSlotTime(play, participantIds, 1000, 'transient');
    check(request(play, DOWNSTREAM_APPROACH_ARRIVE_MOVE_ID).accepted,
        'the participant explicitly commits arrival beside the real target');
    check(closeEnough(position(play.world, DOWNSTREAM_PARTICIPANT_CORE_ID).x, DOWNSTREAM_WORK_POSITION.x, 1)
        && closeEnough(position(play.world, DOWNSTREAM_PARTICIPANT_CORE_ID).y, DOWNSTREAM_WORK_POSITION.y, 1),
    'the ordinary participant reaches truthful target-side World coordinates');
    check(targetActuatorIds.every((id) => play.presentation.getActiveMotion(id, 'ambient') === null),
        'arrival alone does not operate the downstream target');
    setSlotTime(play, [DOWNSTREAM_PARTICIPANT_LENS_ID], 2, 'ambient');

    const work = request(play, DOWNSTREAM_WORK_MOVE_ID);
    const workImpulseRecord = play.manaic.getLastImpulse();
    check(work.accepted && work.sceneEvent === DOWNSTREAM_WORK_EVENT,
        'one explicit useful-work intent operates the ordinary far-side relay');
    check(targetActuatorIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === DOWNSTREAM_WORK_CLIP),
        'the target performs through ordinary authored Motion');
    check(workImpulseRecord?.impulse?.sourceEvent?.event === DOWNSTREAM_WORK_EVENT
        && workImpulseRecord.receivers.some((receiver) => receiver.accepted && receiver.receiverId === DOWNSTREAM_TARGET_LIGHT_ID)
        && workImpulseRecord.receivers.some((receiver) => receiver.accepted && receiver.receiverId === DOWNSTREAM_TARGET_SURFACE_ID),
    'work provenance reaches independent Light and Surface/Reflection receivers through Manaic');
    check(play.particles.getBudget().activeParticles > 0,
        'the same work cause produces one restrained existing Particle response');
    setSlotTime(play, targetActuatorIds, 1240, 'ambient');
    check(request(play, DOWNSTREAM_WORK_COMPLETE_MOVE_ID).accepted,
        'useful downstream work reaches one explicit completion/commit semantic');
    check(targetActuatorIds.some((id) => position(play.world, id).y < map.entities.find((entry) => entry.id === id).position.y - 5),
        'the target retains the useful committed calibration consequence');
    check(participantIds.every((id) => play.world.getEntity(id) === participantEntityRefs.get(id))
        && targetIds.every((id) => play.world.getEntity(id) === targetEntityRefs.get(id)),
    'DrawPlayer never owns, replaces or receives privileged help from the downstream participants');
    check(play.scene.getRecentEvents(99).length <= 32 && play.spatial.getRecent().length <= 24
        && play.moveNetwork.getRecent().length <= 24,
    'alignment, access, crossing and work histories remain strictly bounded');
    const recentEvents = play.scene.getRecentEvents(32).map((entry) => entry.event);
    check(recentEvents.includes(MACHINE_OPERATE_EVENT)
        && recentEvents.includes(DOWNSTREAM_CROSS_EVENT)
        && recentEvents.includes(ALIGNMENT_REMOVE_EVENT)
        && recentEvents.includes(DOWNSTREAM_WORK_EVENT),
    'inspection preserves machine operate → barrier access → crossing → closure → downstream work provenance');

    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === beforePlay,
        'STOP discards crossing, closure, work and receiver expression with byte-identical MapData');
    startPlay(doc);
    await frame(win);
    play = api.playMode;
    check(play.spatial.getActiveTranslationFollows().length === 0
        && play.spatial.getRecent().length === 0
        && !play.scene.getRecentEvents(99).some((entry) => downstreamEvents.includes(entry.event)),
    'restart contains no stale relationship, downstream event or Spatial Commit history');
    check(closeEnough(position(play.world, DOWNSTREAM_PARTICIPANT_CORE_ID).x, DOWNSTREAM_START_POSITION.x, 0.01)
        && closeEnough(position(play.world, movingBarrierIds[0]).y, authoredBarrierY, 0.01)
        && closeEnough(position(play.world, DOWNSTREAM_TARGET_CORE_ID).x, DOWNSTREAM_TARGET_ANCHOR.x, 0.01),
    'fresh PLAY rebuilds near-side participant, closed barrier and dormant far-side target');
    check(!request(play, DOWNSTREAM_CROSS_MOVE_ID).accepted
        && !request(play, DOWNSTREAM_WORK_MOVE_ID).accepted,
    'fresh PLAY again rejects passage and work before the genuine installation chain');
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
    window.__installedBeamDownstreamTask = { map, frame: iframe };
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
