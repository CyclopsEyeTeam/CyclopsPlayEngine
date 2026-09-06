import {
    createWorkshopReadabilityCompositionMapData,
    WORKSHOP_READABILITY_POSITIONS,
    WORKSHOP_READABILITY_SURFACE,
} from '../src/content/seed/workshopReadabilityCompositionVignette.js?v=1';
import {
    createInstalledBeamDownstreamTaskMapData,
    DOWNSTREAM_PARTICIPANT_ID,
    DOWNSTREAM_PARTICIPANT_CORE_ID,
    DOWNSTREAM_TARGET_ID,
    DOWNSTREAM_TARGET_CORE_ID,
    DOWNSTREAM_TARGET_LIGHT_ID,
    DOWNSTREAM_TARGET_SURFACE_ID,
    DOWNSTREAM_CROSS_EVENT,
    DOWNSTREAM_CROSS_ARRIVE_EVENT,
    DOWNSTREAM_APPROACH_EVENT,
    DOWNSTREAM_APPROACH_ARRIVE_EVENT,
    DOWNSTREAM_WORK_EVENT,
    DOWNSTREAM_CROSS_CLIP,
    DOWNSTREAM_APPROACH_CLIP,
    getDownstreamParticipantPartIds,
    getDownstreamTargetActuatorPartIds,
} from '../src/content/seed/installedBeamDownstreamTaskVignette.js?v=workshop-readability-v1-1';
import { DRAWPLAYER_COMPOUND_ID } from '../src/content/seed/drawplayerMarkIIIWorldVignette.js?v=9';
import {
    ALIGNMENT_BEAM_ID,
    ALIGNMENT_FIXTURE_ID,
} from '../src/content/seed/drawplayerTwoHandAlignmentVignette.js?v=installed-beam-machine-v1-1';
import {
    BEAM_MACHINE_ID,
    BEAM_MACHINE_BARRIER_ID,
    BEAM_MACHINE_LIGHT_ID,
    BEAM_MACHINE_SURFACE_ID,
} from '../src/content/seed/installedBeamMachineConsequenceVignette.js?v=installed-beam-downstream-task-v1-1';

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
    iframe.src = `../map.html?workshop-readability-validation=${Date.now()}`;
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
function trigger(play, event) {
    play.scene.update(play.canvas.ownerDocument.defaultView.performance.now());
    return play.scene.triggerEvent(event, { intensity: 1, cause: 'workshop-readability-validation' });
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
    return now;
}
const position = (world, id) => ({ ...world.getEntity(id).position });
const anchor = (map, id) => map.compounds.find((entry) => entry.id === id)?.anchor;
const item = (map, id) => map.entities.find((entry) => entry.id === id);
const clip = (map, id) => map.motionClips.find((entry) => entry.id === id);
const track = (map, clipId, property) => clip(map, clipId)?.tracks.find((entry) => entry.property === property);

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const markII = await fetch('../src/content/seed/drawplayer-mark-ii.map.json').then((response) => response.json());
    const parent = createInstalledBeamDownstreamTaskMapData(markII);
    const parentBytes = JSON.stringify(parent);
    const map = createWorkshopReadabilityCompositionMapData(markII);
    const p = WORKSHOP_READABILITY_POSITIONS;
    const parentIds = parent.entities.map((entry) => entry.id).sort();
    const mapIds = map.entities.map((entry) => entry.id).sort();
    const compoundOrder = [
        DRAWPLAYER_COMPOUND_ID, ALIGNMENT_BEAM_ID, ALIGNMENT_FIXTURE_ID,
        BEAM_MACHINE_ID, DOWNSTREAM_PARTICIPANT_ID, BEAM_MACHINE_BARRIER_ID,
        DOWNSTREAM_TARGET_ID,
    ].map((id) => anchor(map, id).x);

    check(JSON.stringify(createInstalledBeamDownstreamTaskMapData(markII)) === parentBytes,
        'the preserved 1886/1886 downstream-task MapData remains byte-identical');
    check(map !== parent && map.entities.length === parent.entities.length
        && JSON.stringify(mapIds) === JSON.stringify(parentIds),
    'readability restages every existing authored entity identity without adding decoration');
    check(JSON.stringify(map.sceneDefinition) === JSON.stringify(parent.sceneDefinition)
        && map.sceneId === parent.sceneId,
    'all causal Scene events and responses remain exactly unchanged');
    check(JSON.stringify(map.moveNetworkDefinition) === JSON.stringify(parent.moveNetworkDefinition),
        'Move Network availability, interruption and route semantics remain exactly unchanged');
    check(JSON.stringify(map.manaicDefinition) === JSON.stringify(parent.manaicDefinition)
        && JSON.stringify(map.compoundDefinitions) === JSON.stringify(parent.compoundDefinitions),
    'Manaic meaning and every ordinary compound definition remain exactly unchanged');
    check(JSON.stringify(map.particleDefinitions) === JSON.stringify(parent.particleDefinitions),
        'Particle definitions and bounded response counts remain unchanged');
    check(map.motionClips.length === parent.motionClips.length
        && map.motionClips.every((entry) => parent.motionClips.some((candidate) => candidate.id === entry.id)),
    'Motion keeps the exact established clip inventory and ownership');
    check(compoundOrder.every((x, index) => index === 0 || x > compoundOrder[index - 1]),
        'authored anchors now read left-to-right: actor, beam, fixture, press, trolley, barrier, relay');
    check(anchor(map, DRAWPLAYER_COMPOUND_ID).x === p.drawplayer.x
        && anchor(map, ALIGNMENT_FIXTURE_ID).x === p.fixture.x
        && anchor(map, BEAM_MACHINE_ID).x === p.machine.x,
    'DrawPlayer, beam fixture and press have separate readable silhouettes');
    check(anchor(map, DOWNSTREAM_PARTICIPANT_ID).x === p.trolleyStart.x
        && anchor(map, BEAM_MACHINE_BARRIER_ID).x === p.barrier.x
        && anchor(map, DOWNSTREAM_TARGET_ID).x === p.relay.x,
    'near-side trolley, closed access and far-side relay remain spatially truthful');
    check(p.trolleyStart.x < p.barrier.x && p.trolleyFar.x > p.barrier.x
        && p.trolleyWork.x < p.relay.x,
    'the authored finite route visibly crosses access before approaching its destination');
    check(track(map, DOWNSTREAM_CROSS_CLIP, 'offsetX').keyframes.at(-1).value === p.trolleyFar.x - p.trolleyStart.x
        && track(map, DOWNSTREAM_APPROACH_CLIP, 'offsetX').keyframes.at(-1).value === p.trolleyWork.x - p.trolleyFar.x
        && track(map, DOWNSTREAM_APPROACH_CLIP, 'offsetY').keyframes.at(-1).value === p.trolleyWork.y - p.trolleyFar.y,
    'existing Motion expresses the restaged crossing and relay approach exactly');
    const floor = item(map, BEAM_MACHINE_SURFACE_ID);
    check(floor.position.x === WORKSHOP_READABILITY_SURFACE.position.x
        && floor.params.width === WORKSHOP_READABILITY_SURFACE.width
        && floor.params.height === WORKSHOP_READABILITY_SURFACE.height
        && floor.params.reflectivity <= 0.16 && floor.params.roughness >= 0.78,
    'the existing restrained Surface/Reflection receiver now describes the traversal lane');
    const machineLight = item(map, BEAM_MACHINE_LIGHT_ID);
    const relayLight = item(map, DOWNSTREAM_TARGET_LIGHT_ID);
    check(machineLight.params.intensity < 0.06 && machineLight.params.range <= 185
        && machineLight.params.manaicLightResponse.intensityScale > 0.8,
    'machine illumination is dormant locally and becomes clear only from its genuine cause');
    check(relayLight.params.intensity < 0.05 && relayLight.params.range < 110
        && relayLight.params.manaicLightResponse.intensityScale > 1,
    'the far-side destination remains visible but withholds its strongest response until work');
    check(typeof machineLight.params.colorInfluence === 'object'
        && typeof relayLight.params.colorInfluence === 'object'
        && typeof item(map, 'light-1').params.colorInfluence === 'object',
    'fixture, machine and relay retain structured Infinite Colour influences');
    check(item(map, DOWNSTREAM_TARGET_SURFACE_ID).params.reflectivity < 0.2
        && item(map, DOWNSTREAM_TARGET_SURFACE_ID).params.roughness > 0.7,
    'relay reflection remains controlled rather than mirror-like');
    const source = await fetch('../src/content/seed/workshopReadabilityCompositionVignette.js').then((response) => response.text());
    check(!/class\s+\w*System|new\s+\w*System|TransitionSystem|DirectorSystem/.test(source),
        'the authored composition adds no runtime system or cinematic director');

    const iframe = await bootMap();
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    const api = win.__cyclopsMap;
    api.loadMap(structuredClone(map));
    await frame(win);
    check(mapIds.every((id) => api.getWorld().getEntity(id)),
        'the real Map interchange reconstructs the same restaged ordinary entities');
    const authoredBytes = JSON.stringify(api.serializeCurrent());
    api.loadMap(JSON.parse(authoredBytes));
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        `save/reload preserves readability authoring byte-identically [${authoredBytes.length} bytes]`);

    startPlay(doc);
    await frame(win);
    let play = api.playMode;
    const beforePlay = JSON.stringify(api.serializeCurrent());
    const participantIds = getDownstreamParticipantPartIds();
    const targetActuatorIds = getDownstreamTargetActuatorPartIds();
    trigger(play, DOWNSTREAM_CROSS_EVENT);
    check(participantIds.every((id) => play.presentation.getActiveMotion(id, 'transient')?.clip.id === DOWNSTREAM_CROSS_CLIP),
        'the unchanged Scene conducts the visible trolley crossing');
    const crossingAt = setSlotTime(play, participantIds, 1520);
    play.spatial.update(crossingAt);
    trigger(play, DOWNSTREAM_CROSS_ARRIVE_EVENT);
    check(closeEnough(position(play.world, DOWNSTREAM_PARTICIPANT_CORE_ID).x, p.trolleyFar.x, 1),
        'Spatial Commit lands the same trolley truthfully beyond the restaged barrier');
    trigger(play, DOWNSTREAM_APPROACH_EVENT);
    setSlotTime(play, participantIds, 1000);
    trigger(play, DOWNSTREAM_APPROACH_ARRIVE_EVENT);
    check(closeEnough(position(play.world, DOWNSTREAM_PARTICIPANT_CORE_ID).x, p.trolleyWork.x, 1)
        && closeEnough(position(play.world, DOWNSTREAM_PARTICIPANT_CORE_ID).y, p.trolleyWork.y, 1),
    'the trolley visibly approaches the far-side relay through existing Motion');
    trigger(play, DOWNSTREAM_WORK_EVENT);
    const impulse = play.manaic.getLastImpulse();
    check(targetActuatorIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === 'installed-beam-relay-useful-calibration'),
    'explicit downstream work still animates the ordinary relay actuators');
    check(impulse?.receivers.some((entry) => entry.accepted && entry.receiverId === DOWNSTREAM_TARGET_LIGHT_ID)
        && impulse?.receivers.some((entry) => entry.accepted && entry.receiverId === DOWNSTREAM_TARGET_SURFACE_ID)
        && play.particles.getBudget().activeParticles > 0,
    'the genuine work cause still reaches Light, Surface/Reflection and restrained Particles');
    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === beforePlay,
        'STOP restores the restaged authored MapData byte-identically');
    startPlay(doc);
    await frame(win);
    play = api.playMode;
    check(closeEnough(position(play.world, DOWNSTREAM_PARTICIPANT_CORE_ID).x, p.trolleyStart.x, 0.01)
        && closeEnough(position(play.world, DOWNSTREAM_TARGET_CORE_ID).x, p.relay.x, 0.01)
        && !play.scene.getRecentEvents(99).some((entry) => [DOWNSTREAM_CROSS_EVENT, DOWNSTREAM_WORK_EVENT].includes(entry.event)),
    'fresh PLAY restores dormant positions with no stale readability performance');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === beforePlay,
        'repeated PLAY/STOP preserves the same authored truth');

    if (persist) api.saveToLocalStorage();
    else iframe.remove();
    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__workshopReadabilityComposition = { map, frame: iframe };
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
