import {
    createPlayableWorldMapData,
    PLAYABLE_WORLD_SCENE_ID,
    PLAYABLE_WORLD_NETWORK_ID,
    FIXTURE_OBSERVE_MOVE_ID,
    TROLLEY_EXERCISE_MOVE_ID,
    RELAY_PING_MOVE_ID,
    PLAYER_SURVEY_CLIP_ID,
    FIXTURE_RESPONSE_CLIP_ID,
    TROLLEY_RESPONSE_CLIP_ID,
    RELAY_RESPONSE_CLIP_ID,
    CHOICE_SETTLE_CLIP_ID,
    PLAYABLE_WORLD_PRESSURE,
} from '../src/content/seed/playableWorldVignette.js?v=2';
import { createDirectControlWorkshopMapData } from '../src/content/seed/directControlWorkshopVignette.js?v=playable-world-v1-1';
import { DRAWPLAYER_CORE_ID } from '../src/content/seed/drawplayerMarkIIIWorldVignette.js?v=9';
import {
    ALIGNMENT_APPROACH_MOVE_ID,
    ALIGNMENT_FIXTURE_ID,
    ALIGNMENT_FIXTURE_LIGHT_ID,
} from '../src/content/seed/drawplayerTwoHandAlignmentVignette.js?v=direct-control-workshop-v1-1';
import { BEAM_MACHINE_ACTUATOR_ID } from '../src/content/seed/installedBeamMachineConsequenceVignette.js?v=direct-control-workshop-v1-1';
import {
    DOWNSTREAM_PARTICIPANT_CORE_ID,
    DOWNSTREAM_TARGET_CORE_ID,
} from '../src/content/seed/installedBeamDownstreamTaskVignette.js?v=direct-control-workshop-v1-1';

const resultEl = document.getElementById('result');
const lines = [];
let checks = 0;
let failures = 0;
const check = (condition, message) => {
    checks++;
    lines.push(`${condition ? '[PASS]' : '[FAIL]'} ${message}`);
    if (!condition) failures++;
};
const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
const frame = (win) => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    win.requestAnimationFrame(finish);
    win.setTimeout(finish, 60);
});

async function bootMap() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?playable-world-validation=${Date.now()}`;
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

function pressEntity(play, entityId, button = 0) {
    play.camera.follow(play.player.position, 1 / 60);
    const entity = play.world.getEntity(entityId);
    const state = play.presentation.getState(entity, play.canvas.ownerDocument.defaultView.performance.now());
    const screen = play.camera.worldToScreen(
        entity.position.x + (state.offsetX ?? 0),
        entity.position.y + (state.offsetY ?? 0) - (state.elevation ?? 0),
    );
    const rect = play.canvas.getBoundingClientRect();
    play.canvas.dispatchEvent(new play.canvas.ownerDocument.defaultView.MouseEvent('mousedown', {
        clientX: rect.left + screen.x,
        clientY: rect.top + screen.y,
        button,
        bubbles: true,
        cancelable: true,
    }));
}

function tick(play, dt = 1 / 60) {
    const now = play.canvas.ownerDocument.defaultView.performance.now();
    play.engine.update(dt);
    play.spatial.update(now);
    play.presentation.update(now);
    play.moveNetwork.update(now);
    play.moveInteraction.update();
    play.manaic.update(now);
    play.light.update(now);
    play.particles.update(now);
    play.reflection.update(now);
    play.scene.update(now);
}

function finishCurrentPerformance(play) {
    const now = play.canvas.ownerDocument.defaultView.performance.now();
    for (const slots of play.presentation._motion.values()) {
        for (const entry of Object.values(slots)) {
            if (!entry?.clip?.loop && !Number.isFinite(entry.pausedAtMs)) {
                entry.startedAt = now - Math.max(2, entry.clip.duration + 2);
            }
        }
    }
    tick(play);
    play.moveInteraction.update(true);
}

function request(play, entityId) {
    pressEntity(play, entityId);
    tick(play);
    return play.moveNetwork.currentMoveId;
}

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const markII = await fetch('../src/content/seed/drawplayer-mark-ii.map.json').then((response) => response.json());
    const directMap = createDirectControlWorkshopMapData(markII);
    const map = createPlayableWorldMapData(markII);
    const network = map.moveNetworkDefinition;
    const choices = [FIXTURE_OBSERVE_MOVE_ID, TROLLEY_EXERCISE_MOVE_ID, RELAY_PING_MOVE_ID];

    check(map.sceneId === PLAYABLE_WORLD_SCENE_ID && network.id === PLAYABLE_WORLD_NETWORK_ID,
        'one Map and Move Network identify the bounded Playable World creation');
    check(map.entities.length === directMap.entities.length
        && map.compounds.length === directMap.compounds.length,
        'the exact 61-entry readable workshop is reused without a simplified duplicate');
    check(choices.every((id) => network.moves.some((move) => move.id === id)),
        'three independent authored opportunities are ordinary bounded Moves');
    check(choices.every((id) => network.links.some((link) => link.from === 'idle' && link.to === id)),
        'all three opportunities are genuinely legitimate at the same idle moment');
    check(choices.every((from) => choices.every((to) => network.links.some((link) => link.from === from && link.to === to))),
        'every opportunity may follow every other without a prescribed ordering');
    check(choices.every((from) => network.links.some((link) => link.from === from && link.to === ALIGNMENT_APPROACH_MOVE_ID)),
        'free choice can still hand back to the original workshop task after completion');
    check(network.directControl.roles.length === 9,
        'three new target roles reuse the same direct Interaction adapter');
    check(map.motionClips.some((clip) => clip.id === PLAYER_SURVEY_CLIP_ID)
        && map.motionClips.some((clip) => clip.id === FIXTURE_RESPONSE_CLIP_ID)
        && map.motionClips.some((clip) => clip.id === TROLLEY_RESPONSE_CLIP_ID)
        && map.motionClips.some((clip) => clip.id === RELAY_RESPONSE_CLIP_ID),
    'character, fixture, trolley and relay expression are existing Motion clips');
    check(PLAYABLE_WORLD_PRESSURE.moveNetworkV2 === 'NOT EARNED'
        && PLAYABLE_WORLD_PRESSURE.actionScoring === 'NOT EARNED'
        && PLAYABLE_WORLD_PRESSURE.objectiveSystem === 'NOT EARNED',
    'the creation earns no Move Network v2, action scoring or objective system');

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
        `three-choice authoring survives save/reload byte-identically [${authoredBytes.length} bytes]`);

    startPlay(doc);
    await frame(win);
    const play = api.playMode;
    play.loop.stop();
    const beforePlay = JSON.stringify(api.serializeCurrent());
    const initialMove = play.moveNetwork.currentMoveId;
    tick(play);
    tick(play);
    check(initialMove === 'idle' && play.moveNetwork.currentMoveId === 'idle',
        'nothing chooses for the player when PLAY begins');
    const outgoing = play.moveNetwork.getOutgoingMoves().filter((entry) => entry.available).map((entry) => entry.move.id);
    check(choices.every((id) => outgoing.includes(id)) && outgoing.includes(ALIGNMENT_APPROACH_MOVE_ID),
        'idle exposes multiple legitimate free choices plus the original task');
    const availableIds = play.moveInteraction.getInspection().availableIds;
    check(availableIds.includes(ALIGNMENT_FIXTURE_LIGHT_ID)
        && availableIds.includes(DOWNSTREAM_PARTICIPANT_CORE_ID)
        && availableIds.includes(DOWNSTREAM_TARGET_CORE_ID),
    'world-first cues make all three ordinary opportunities discoverable');

    const authoredPositions = new Map([
        [DRAWPLAYER_CORE_ID, { ...play.world.getEntity(DRAWPLAYER_CORE_ID).position }],
        [DOWNSTREAM_PARTICIPANT_CORE_ID, { ...play.world.getEntity(DOWNSTREAM_PARTICIPANT_CORE_ID).position }],
        [DOWNSTREAM_TARGET_CORE_ID, { ...play.world.getEntity(DOWNSTREAM_TARGET_CORE_ID).position }],
    ]);
    const fixtureJawId = `${ALIGNMENT_FIXTURE_ID}--left-jaw`;
    const fixtureTarget = play.world.getEntity(fixtureJawId);
    const fixtureOptions = play.engine.interactionSystem.discover(play.player, fixtureTarget, play.world);
    const fixtureDefault = play.engine.interactionSystem.getDefaultInteraction(play.player, fixtureTarget, play.world);
    check(fixtureOptions.some((entry) => entry.id === 'move-control:free-fixture-observation' && entry.available),
        'the ordinary fixture truthfully discovers its free observation action');
    check(fixtureDefault?.id === 'move-control:free-fixture-observation',
        'available authored choice wins over the fixture role that is currently unavailable');
    const fixtureActual = request(play, fixtureJawId);
    const fixturePress = play.observation.getRecent(24).filter((entry) => entry.category === 'input' && entry.type === 'press').at(-1);
    check(fixtureActual === FIXTURE_OBSERVE_MOVE_ID,
        fixtureActual === FIXTURE_OBSERVE_MOVE_ID
            ? 'choosing the fixture requests observation through physical Interaction → Intent → Action'
            : `fixture physical request hit ${fixturePress?.entityId ?? 'nothing'} and remained ${fixtureActual}; ${JSON.stringify(play.moveInteraction.history.slice(-3))}`);
    check(play.presentation.getActiveMotion(DRAWPLAYER_CORE_ID, 'transient')?.clip?.id === PLAYER_SURVEY_CLIP_ID
        && play.presentation.getActiveMotion(ALIGNMENT_FIXTURE_LIGHT_ID, 'transient')?.clip?.id === FIXTURE_RESPONSE_CLIP_ID,
    'fixture choice composes restrained Mark III movement with an ordinary fixture response');
    const now = win.performance.now();
    play.presentation._motion.get(DRAWPLAYER_CORE_ID).transient.startedAt = now - 420;
    play.presentation._motion.get(ALIGNMENT_FIXTURE_LIGHT_ID).transient.startedAt = now - 420;
    const playerState = play.presentation.getState(play.world.getEntity(DRAWPLAYER_CORE_ID), now);
    const fixtureState = play.presentation.getState(play.world.getEntity(ALIGNMENT_FIXTURE_LIGHT_ID), now);
    check(playerState.offsetX > 5 && fixtureState.brightness > 1.05,
        'the first choice produces visible character movement and world acknowledgement');

    check(request(play, DOWNSTREAM_PARTICIPANT_CORE_ID) === TROLLEY_EXERCISE_MOVE_ID,
        'a different ordinary participant may replace the active fixture choice');
    check(play.presentation.getActiveMotion(ALIGNMENT_FIXTURE_LIGHT_ID, 'transient')?.clip?.id === CHOICE_SETTLE_CLIP_ID
        && play.presentation.getActiveMotion(DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient')?.clip?.id === TROLLEY_RESPONSE_CLIP_ID,
    'choice replacement settles the abandoned fixture performance through the existing named Motion slot');
    check(play.moveNetwork.history.some((entry) => entry.type === 'move.accepted'
        && entry.moveId === TROLLEY_EXERCISE_MOVE_ID && entry.quality === 'workable'),
    'interruption/abandonment retains a truthful workable Move provenance record');
    finishCurrentPerformance(play);
    check(request(play, DOWNSTREAM_TARGET_CORE_ID) === RELAY_PING_MOVE_ID,
        'the relay remains a third independent human choice after trolley completion');
    check(play.presentation.getActiveMotion(DOWNSTREAM_TARGET_CORE_ID, 'transient')?.clip?.id === RELAY_RESPONSE_CLIP_ID,
        'the relay answers through its own ordinary Motion ownership');
    finishCurrentPerformance(play);
    check(request(play, fixtureJawId) === FIXTURE_OBSERVE_MOVE_ID,
        'a different legitimate ordering remains available after relay-first state');
    finishCurrentPerformance(play);
    check(request(play, DOWNSTREAM_PARTICIPANT_CORE_ID) === TROLLEY_EXERCISE_MOVE_ID,
        'the third opportunity remains coherent when chosen last');
    finishCurrentPerformance(play);

    check([...authoredPositions].every(([id, position]) => {
        const current = play.world.getEntity(id).position;
        return current.x === position.x && current.y === position.y;
    }), 'temporary free-choice performances never mutate authored/current World position');
    check(![...play.world.allEntities()].some((entity) => entity.components.objective
        || entity.components.controller || entity.components.aiIntent),
    'no objective, controller or AI component is introduced');
    check(play.observation.getRecent(24).some((entry) => entry.category === 'input' && entry.type === 'press')
        && play.moveInteraction.history.some((entry) => entry.type === 'direct-control.accepted')
        && play.moveNetwork.history.some((entry) => entry.type === 'move.accepted'),
    'input, interaction and Move acceptance remain inspectable through bounded provenance');
    check(play.moveInteraction.history.length <= 24 && play.moveNetwork.history.length <= 24
        && play.observation.getRecent(999).length <= 24,
    'all direct-play histories remain bounded under repeated choice');
    check(JSON.stringify(api.serializeCurrent()) === beforePlay,
        'choice, ordering, focus, playheads and provenance remain outside authored MapData');

    // Fresh PLAY proves closed-world rejection and the original causal task
    // remain intact beside the free-choice vocabulary.
    stopPlay(doc);
    await frame(win);
    startPlay(doc);
    await frame(win);
    const restarted = api.playMode;
    restarted.loop.stop();
    pressEntity(restarted, BEAM_MACHINE_ACTUATOR_ID);
    tick(restarted);
    check(restarted.moveNetwork.currentMoveId === 'idle'
        && restarted.moveInteraction.history.some((entry) => entry.type === 'direct-control.rejected'),
    'free choice does not bypass the closed machine truth');
    check(request(restarted, DRAWPLAYER_CORE_ID) === ALIGNMENT_APPROACH_MOVE_ID,
        'the original directly controlled workshop remains a legitimate player choice');
    check(JSON.stringify(api.serializeCurrent()) === beforePlay,
        'the original task request is runtime-only too');
    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'STOP restores the complete Playable World byte-identically');
    startPlay(doc);
    await frame(win);
    const clean = api.playMode;
    clean.loop.stop();
    check(clean.moveNetwork.currentMoveId === 'idle'
        && clean.moveInteraction.history.every((entry) => entry.type === 'direct-control.started')
        && clean.moveInteraction.getInspection().focusedIds.length === 0,
    'clean restart contains no stale choice, focus, interruption or history');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'repeated PLAY/STOP preserves the saved free-choice world exactly');

    if (persist) api.saveToLocalStorage();
    else iframe.remove();
    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__playableWorld = { map, frame: iframe };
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
