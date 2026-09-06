import {
    MOVE_COMPATIBILITIES,
    MOVE_PHASES,
    normalizeMoveNetworkDefinition,
    isValidMoveNetworkDefinition,
    compatibilityForPhase,
} from '../src/move-network/MoveNetworkDefinition.js?v=move-network-v1-1';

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
    iframe.src = `../map.html?move-network-v1-validation=${Date.now()}`;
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

function link(definition, from, to) {
    return definition.links.find((candidate) => candidate.from === from && candidate.to === to);
}

function setCoreMotionTime(play, elapsedMs) {
    const entry = play.presentation._motion.get('drawplayer-mark-i-core-1')?.transient;
    const active = play.presentation.getActiveMotion('drawplayer-mark-i-core-1', 'transient');
    if (entry && active) entry.startedAt -= elapsedMs - active.timeMs;
    play.moveNetwork.update();
}

function sceneEventCount(play) {
    return play.scene.getRecentEvents(99).length;
}

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    check(MOVE_COMPATIBILITIES.join(',') === 'clean,workable,rough,invalid'
        && MOVE_PHASES.join(',') === 'entering,active,exiting,complete',
    'v1 keeps compatibility qualitative and movement phase deliberately small');
    check(compatibilityForPhase({ compatibility: 'workable', phaseCompatibility: { active: 'rough' } }, 'active') === 'rough'
        && compatibilityForPhase({ compatibility: 'workable' }, 'complete') === 'workable',
    'phase compatibility overrides authored judgement without percentages or pose matching');

    const iframe = await bootMap();
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    const api = win.__cyclopsMap;
    const original = api.serializeCurrent();
    const markII = await fetch('../src/content/seed/drawplayer-mark-ii.map.json').then((response) => response.json());
    api.loadMap(structuredClone(markII));
    await frame(win);

    let definition = api.getWorld().moveNetworkDefinition;
    check(isValidMoveNetworkDefinition(definition),
        'checked-in Mark II MapData carries one structurally valid authored Move Network');
    check(definition.id === 'drawplayer-mark-ii-move-network'
        && definition.subject.compoundId === 'drawplayer-mark-i-1',
    'the network names the existing reusable mechanical body rather than creating a character runtime');
    check(definition.moves.length === 11 && definition.links.length === 61,
        'Mark II exposes eleven real moves through sixty-one explicit authored availability links');
    check(definition.moves.every((move) => move.performance.sceneEvent
        && move.phaseSource.entityId === 'drawplayer-mark-i-core-1'
        && move.phaseSource.motionClipId),
    'each Move references an existing Scene performance and one existing Motion phase source');
    check(definition.moves.every((move) => !('tracks' in move) && !('keyframes' in move)),
        'Move definitions contain no duplicate Motion tracks or keyframes');
    check(definition.moves.every((move) => markII.sceneDefinition.bindings.some((binding) => binding.event === move.performance.sceneEvent)
        && markII.motionClips.some((clip) => clip.id === move.phaseSource.motionClipId)),
    'all Move references resolve to the real Mark II Scene and portable Motion library');
    check(new Set(definition.moves.map((move) => move.entry)).size > 3
        && new Set(definition.moves.map((move) => move.exit)).size > 1,
    'authored semantic entry/exit descriptors distinguish real movement situations without full-body snapshots');
    check(link(definition, 'idle', 'walk-forward').compatibility === 'clean'
        && link(definition, 'walk-forward', 'stop').compatibility === 'workable'
        && link(definition, 'walk-forward', 'crouch').phaseCompatibility.active === 'rough',
    'the network preserves the observed IDLE/WALK/STOP/CROUCH compatibility evidence');
    check(link(definition, 'walk-forward', 'step-left').phaseCompatibility.active === 'invalid'
        && link(definition, 'turn-left', 'walk-backward').phaseCompatibility.active === 'invalid'
        && link(definition, 'crouch', 'step-right').phaseCompatibility.complete === 'clean',
    'phase-aware links encode why mid-gait stepping, mid-turn reversal and post-crouch stepping differ');

    const panel = () => doc.querySelector('.cyclops-map-move-network-panel');
    check(panel()?.textContent.includes('Links expose what may be requested next')
        && panel()?.querySelector('[data-move-network-label]')?.value === 'DrawPlayer Mark II Movement Vocabulary',
    'Choreography Web is a compact linked-availability surface, not a timeline or generic graph editor');

    api.select('drawplayer-mark-i-left-upper-leg-1');
    check(panel().querySelector('[data-move-network-selection="drawplayer-mark-i-left-upper-leg-1"]'),
        'selecting a real leg exposes its subject Move Network through the character-as-editor foothold');
    const moveSelect = panel().querySelector('[data-move-network-move-select]');
    change(moveSelect, 'walk-forward');
    check(panel().textContent.includes('Available after Walk Forward')
        && panel().querySelectorAll('[data-move-link]').length === 10,
    'selecting WALK FORWARD shows its authored outgoing choreography without opening source');

    // Recreate the brief's real authoring workflow through the panel:
    // remove Stop/Turn, add them back, and restore active-gait Crouch=ROUGH.
    panel().querySelector('[data-move-link="walk-forward:stop"] [data-move-link-remove]').click();
    panel().querySelector('[data-move-link="walk-forward:turn-left"] [data-move-link-remove]').click();
    change(panel().querySelector('[data-move-link="walk-forward:crouch"] [data-move-link-phase="active"]'), 'workable');
    check(!link(api.getWorld().moveNetworkDefinition, 'walk-forward', 'stop')
        && link(api.getWorld().moveNetworkDefinition, 'walk-forward', 'crouch').phaseCompatibility.active === 'workable',
    'links and phase judgement are genuinely editable Map state, not fixed seed presentation');

    change(panel().querySelector('[data-move-link-target]'), 'stop');
    change(panel().querySelector('[data-move-link-new-quality]'), 'workable');
    panel().querySelector('[data-move-network-action="add-link"]').click();
    check(link(api.getWorld().moveNetworkDefinition, 'walk-forward', 'stop')?.compatibility === 'workable',
        'the author adds WALK FORWARD → STOP without editing JSON');
    doc.querySelector('#map-header button').click();
    check(!link(api.getWorld().moveNetworkDefinition, 'walk-forward', 'stop'),
        'Move Network authoring participates in the existing Map undo stack');
    doc.querySelectorAll('#map-header button')[1].click();
    check(link(api.getWorld().moveNetworkDefinition, 'walk-forward', 'stop')?.compatibility === 'workable',
        'the same link edit redoes through the existing Map history');

    change(panel().querySelector('[data-move-link-target]'), 'turn-left');
    change(panel().querySelector('[data-move-link-new-quality]'), 'workable');
    panel().querySelector('[data-move-network-action="add-link"]').click();
    change(panel().querySelector('[data-move-link="walk-forward:crouch"] [data-move-link-phase="active"]'), 'rough');
    check(link(api.getWorld().moveNetworkDefinition, 'walk-forward', 'turn-left')
        && link(api.getWorld().moveNetworkDefinition, 'walk-forward', 'crouch').phaseCompatibility.active === 'rough',
    'the real panel restores TURN LEFT and records CROUCH as ROUGH during active gait');

    const authored = api.serializeCurrent();
    const authoredBytes = JSON.stringify(authored);
    api.loadMap(JSON.parse(authoredBytes));
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'Move definitions, links, compatibility and route survive save/reload byte-for-byte');
    definition = api.getWorld().moveNetworkDefinition;
    check(definition.routes?.length === 1
        && definition.routes[0].moveIds.join('>') === 'idle>walk-forward>turn-left>reach>stop',
    'the saved-route probe is a small reusable list of Move IDs, not a timeline sequencer');

    const beforePlay = JSON.stringify(api.serializeCurrent());
    doc.querySelector('#map-header .cyclops-map-btn--play').click();
    await frame(win);
    const play = api.playMode;
    const network = play.moveNetwork;
    check(network && network.currentMoveId === 'idle'
        && play.presentation.getActiveMotion('drawplayer-mark-i-core-1', 'transient')?.clip.id === 'drawplayer-mark-ii-idle',
    'PLAY starts the authored initial Move through the real Scene → Motion path');
    check(panel().querySelector('[data-move-current="idle"]')
        && panel().querySelector('[data-move-request="walk-forward"]'),
    'PLAY shows truthful current Move/phase and only authored outgoing choices');

    panel().querySelector('[data-move-request="walk-forward"]').click();
    check(network.currentMoveId === 'walk-forward'
        && play.presentation.getActiveMotion('drawplayer-mark-i-core-1', 'transient')?.clip.id === 'drawplayer-mark-ii-walk-forward-core',
    'manual traversal requests WALK FORWARD through its existing Scene event and Motion performance');
    const firstWalkStart = play.presentation._motion.get('drawplayer-mark-i-core-1').transient.startedAt;
    network.requestMove('walk-forward');
    const repeatedWalkStart = play.presentation._motion.get('drawplayer-mark-i-core-1').transient.startedAt;
    check(network.currentMoveId === 'walk-forward'
        && repeatedWalkStart >= firstWalkStart
        && network.getMove('walk-forward').kind === 'looping',
    'looping WALK remains the current Move when repeated while Motion replacement remains authoritative');

    setCoreMotionTime(play, 480);
    api.moveNetworkPanel.render();
    check(network.currentPhase === 'active'
        && panel().querySelector('[data-move-request="crouch"]').dataset.moveQuality === 'rough'
        && panel().querySelector('[data-move-request="step-left"]').disabled,
    'Motion’s live cycle phase makes active-gait CROUCH rough and STEP LEFT unavailable');
    const scenesBeforeReject = sceneEventCount(play);
    const rejected = network.requestMove('step-left');
    check(!rejected.accepted && rejected.reason === 'invalid-during-active'
        && sceneEventCount(play) === scenesBeforeReject,
    'an invalid active-phase request is rejected before Scene dispatch without hiding the authored relationship');

    const crouch = network.requestMove('crouch');
    check(crouch.accepted && crouch.quality === 'rough'
        && play.presentation.getActiveMotion('drawplayer-mark-i-core-1', 'transient')?.clip.id === 'drawplayer-mark-i-crouch-upper',
    'ROUGH remains a legitimate explicit interruption and is not cosmetically blended away');
    setCoreMotionTime(play, 1100);
    check(network.currentPhase === 'complete'
        && network.getOutgoingMoves().find((entry) => entry.link.to === 'step-right')?.quality === 'clean',
    'CROUCH completion promotes its authored STEP relationship from unavailable to CLEAN');

    network.requestMove('step-right');
    setCoreMotionTime(play, 400);
    check(network.currentPhase === 'active'
        && network.getOutgoingMoves().find((entry) => entry.link.to === 'walk-forward')?.quality === 'rough',
    'STEP → WALK exposes phase-dependent compatibility instead of pretending every replacement is equal');
    setCoreMotionTime(play, 900);
    check(network.getOutgoingMoves().find((entry) => entry.link.to === 'walk-forward')?.quality === 'clean',
        'the same STEP → WALK link becomes CLEAN after its authored exit');
    network.requestMove('walk-forward');
    const attention = network.requestMove('attention');
    check(attention.accepted
        && play.presentation.getActiveMotion('drawplayer-mark-i-core-1', 'transient')?.clip.id === 'drawplayer-mark-i-attention-body',
    'movement → ATTENTION stays deterministic latest-request-wins through existing Motion slots');

    setCoreMotionTime(play, 900);
    network.requestMove('walk-forward');
    network.requestMove('turn-left');
    setCoreMotionTime(play, 400);
    api.moveNetworkPanel.render();
    check(network.currentMoveId === 'turn-left'
        && panel().querySelector('[data-move-request="walk-backward"]').disabled,
    'mid-TURN reverse is visibly inspectable but unavailable under the authored relationship');
    setCoreMotionTime(play, 900);
    const reverseAfterExit = network.requestMove('walk-backward');
    check(reverseAfterExit.accepted && reverseAfterExit.quality === 'workable',
        'after TURN exits, reverse becomes an available WORKABLE request without an automatic path solver');

    play.scene.update(performance.now());
    play.scene.triggerEvent('drawplayer.attention');
    network.update();
    check(network.currentMoveId === 'attention'
        && network.getRecent().some((entry) => entry.type === 'move.observed' && entry.moveId === 'attention'),
    'a Scene-triggered performance outside the panel is recovered by observing authoritative Motion truth');

    setCoreMotionTime(play, 900);
    network.requestMove('idle');
    const routeBegin = network.beginRoute('mark-ii-station-to-reach');
    const routeWalk = network.requestNextRouteMove();
    const routeTurn = network.requestNextRouteMove();
    setCoreMotionTime(play, 400);
    const blockedRouteReach = network.requestNextRouteMove();
    check(routeBegin.accepted && routeWalk.accepted && routeTurn.accepted
        && !blockedRouteReach.accepted && network.routeState.nextIndex === 3,
    'saved route advances manually and waits when its next Move is unavailable mid-TURN');
    setCoreMotionTime(play, 900);
    const routeReach = network.requestNextRouteMove();
    const routeStop = network.requestNextRouteMove();
    check(routeReach.accepted && routeStop.accepted && network.routeState.complete,
        'the route completes only through explicit requests; it never autoplays or schedules itself');

    const acceptedTrace = network.getRecent().find((entry) => entry.type === 'move.accepted' && entry.moveId === 'stop');
    check(acceptedTrace?.sceneEvent === 'drawplayer.stop'
        && acceptedTrace.responsesDispatched > 0
        && play.scene.getRecentEvents().some((entry) => entry.event === 'drawplayer.stop'),
    'provenance preserves Move request → compatibility → Scene event → dispatched Motion');
    check(play.observation.getRecent(99).some((entry) => entry.category === 'move-network')
        && play.observation.getRecent(99).some((entry) => entry.category === 'scene'),
    'Move and Scene semantic observations coexist in the existing bounded inspection channel');
    for (let i = 0; i < 35; i++) network.requestMove(`unknown-${i}`);
    check(network.getRecent(99).length === 24 && play.observation.getRecent(99).length <= 24,
        'rapid invalid requests retain bounded network and shared observation histories');

    check(!beforePlay.includes('currentMoveId')
        && !beforePlay.includes('currentPhase')
        && !beforePlay.includes('routeState')
        && !beforePlay.includes('playheadMs'),
    'runtime Move, phase, route cursor and playhead never enter authored MapData');
    check(!('playheadMs' in network) && !('startedAt' in network),
        'Move Network observes Motion timing read-only and creates no second playhead');

    const oldNetwork = network;
    doc.querySelector('#map-header .cyclops-map-btn--stop').click();
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === beforePlay,
        'STOP discards the session and restores byte-identical authored Mark II plus Move Network truth');
    check(oldNetwork.getRecent().length === 0 && oldNetwork.currentMoveId === null,
        'retained diagnostics confirm STOP clears transient Move/phase/route provenance');
    doc.querySelector('#map-header .cyclops-map-btn--play').click();
    await frame(win);
    check(api.playMode.moveNetwork.currentMoveId === 'idle'
        && api.playMode.moveNetwork.routeState === null,
    'fresh PLAY restarts at authored IDLE with no stale traversal cursor or interruption state');
    doc.querySelector('#map-header .cyclops-map-btn--stop').click();
    await frame(win);

    if (persist) {
        api.loadMap(authored);
        api.saveToLocalStorage();
        api.select('drawplayer-mark-i-left-upper-leg-1');
        window.__moveNetworkV1 = { map: authored, frame: iframe };
    } else {
        api.loadMap(original);
        iframe.remove();
    }
}

run().catch((error) => {
    failures++;
    lines.push(`[FAIL] ${error.stack ?? error.message}`);
}).finally(() => {
    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
});
