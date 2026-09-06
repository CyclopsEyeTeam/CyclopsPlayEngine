import { ZiloCyclopsDisplay } from '../src/zilo/ZiloCyclopsDisplay.js?v=eye-semantic-v0-1';

const resultEl = document.getElementById('result');
const lines = [];
let checks = 0;
let failures = 0;
const check = (condition, message) => {
    checks++;
    lines.push(`${condition ? '[PASS]' : '[FAIL]'} ${message}`);
    if (!condition) failures++;
};

const STORAGE_KEY = 'cyclops:games/default/maps/main';
const nextFrame = (win) => new Promise((resolve) => {
    let settled = false;
    const finish = () => { if (!settled) { settled = true; resolve(); } };
    win.requestAnimationFrame(finish);
    // Background validation tabs may throttle requestAnimationFrame to one
    // second. Do not let a 520 ms semantic event expire while the harness is
    // merely waiting for browser scheduling.
    win.setTimeout(finish, 50);
});
const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
const waitForLoad = (frame) => new Promise((resolve, reject) => {
    frame.addEventListener('load', resolve, { once: true });
    setTimeout(() => reject(new Error('Map did not load')), 5000);
});

function pointer(win, target, type, x, y) {
    const rect = target.getBoundingClientRect();
    target.dispatchEvent(new win.MouseEvent(type, { clientX: rect.left + x, clientY: rect.top + y, button: 0, bubbles: true }));
}

function change(win, control, value) {
    control.value = String(value);
    control.dispatchEvent(new win.Event('change', { bubbles: true }));
    control.blur();
}

function place(win, doc, api, definitionId, position) {
    api.setTool('place');
    api.setPlaceDefinitionId(definitionId);
    const canvas = doc.getElementById('map-canvas');
    const screen = api.camera.worldToScreen(position.x, position.y);
    pointer(win, canvas, 'mousedown', screen.x, screen.y);
    win.dispatchEvent(new win.MouseEvent('mouseup', { clientX: screen.x, clientY: screen.y, button: 0, bubbles: true }));
}

function triggerMine(runtime) {
    const rock = runtime.world.getEntity('rock-1');
    rock.state = 'AVAILABLE';
    runtime.player.position.x = rock.position.x - 30;
    runtime.player.position.y = rock.position.y;
    runtime.engine.intentSystem.setIntent(runtime.player.id, { type: 'interact', targetId: rock.id, interactionId: 'mine' });
    runtime.engine.update(3);
}

function channel(inspection, name) {
    return inspection.channels.find((entry) => entry.channel === name);
}

async function run() {
    const priorStorage = localStorage.getItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_KEY);
    const frame = document.createElement('iframe');
    frame.src = '../map.html?validation=eye-semantic-performance-v0';
    document.body.appendChild(frame);
    await waitForLoad(frame);

    let win = frame.contentWindow;
    let doc = frame.contentDocument;
    let api = win.__cyclopsMap;
    const original = api.serializeCurrent();
    const clean = structuredClone(original);
    clean.tiles = clean.tiles.map((row) => row.map(() => 'stone'));
    clean.entities = [];
    clean.compounds = [];
    clean.sceneId = null;
    clean.sceneDefinition = null;
    clean.particleDefinitions = [];
    clean.manaicDefinition = null;
    clean.eyePerformanceDefinition = null;
    clean.playerSpawn = { x: 80, y: 240 };
    api.loadMap(clean);
    api.setSnap(false);

    place(win, doc, api, 'mechanical-eye-v1', { x: 336, y: 240 });
    place(win, doc, api, 'rock', { x: 160, y: 240 });
    await nextFrame(win);
    const eyeCompound = api.getWorld().compounds[0];
    const pupilId = eyeCompound.childIds.find((id) => id.endsWith('--pupil'));
    const irisId = eyeCompound.childIds.find((id) => id.endsWith('--iris'));
    api.select(pupilId);
    check(!api.getWorld().eyePerformanceDefinition && !api.eye.getInspection().enabled,
        'legacy Eye content remains valid without semantic performance data');
    api.setSceneId('mechanical-eye-performance');
    doc.querySelector('.cyclops-map-btn--play').click();
    await nextFrame(win);
    const legacyPlay = api.playMode;
    check(legacyPlay.scene.triggerEvent('eye.open').fired
        && legacyPlay.presentation.getActiveMotion(irisId, 'transient')?.clip.id === 'mechanical-eye-open'
        && !legacyPlay.eye.getInspection().enabled,
    'the proven Scene → Motion Eye path plays unchanged when semantic capability is absent');
    doc.querySelector('.cyclops-map-btn--stop').click();
    await nextFrame(win);

    api.select(pupilId);
    const enable = doc.querySelector('[data-eye-action="enable"]');
    check(!!enable && !doc.querySelector('[data-eye-field]'),
        'selecting an Eye exposes a small optional authoring seam rather than a second animation editor');
    enable.click();
    const authored = api.getWorld().eyePerformanceDefinition;
    check(authored?.bindings.some((binding) => binding.input === 'action:completed')
        && authored.performances.find((entry) => entry.id === 'eye-success')?.contributions.map((entry) => entry.channel).join('|') === 'pupil|blink',
    'Enable authors meaning → performance → sparse PUPIL/BLINK channel rules');
    check(doc.querySelectorAll('[data-eye-field="motionClip"]').length === 3
        && [...doc.querySelectorAll('[data-eye-field="motionClip"] option')].some((option) => option.value === 'mechanical-eye-open'),
    'channel contributions select registered existing MotionClips');

    const priority = doc.querySelector('[data-eye-performance-id="eye-success"][data-eye-contribution-index="0"][data-eye-field="priority"]');
    change(win, priority, 86);
    check(api.getWorld().eyePerformanceDefinition.performances[0].contributions[0].priority === 86,
        'priority is authored as channel-local data');
    check(api.history.undo() && api.getWorld().eyePerformanceDefinition.performances[0].contributions[0].priority === 80,
        'Eye definition edits use normal Map undo');
    check(api.history.redo() && api.getWorld().eyePerformanceDefinition.performances[0].contributions[0].priority === 86,
        'Eye definition edits use normal Map redo');

    api.select(pupilId);
    doc.querySelector('[data-eye-preview="eye-focus-binding"]').click();
    doc.querySelector('[data-eye-preview="eye-success-binding"]').click();
    await nextFrame(win);
    let previewInspection = api.eye.getInspection(win.performance.now());
    check(channel(previewInspection, 'look').winner?.performanceId === 'eye-focus-right'
        && channel(previewInspection, 'pupil').winner?.performanceId === 'eye-success'
        && channel(previewInspection, 'blink').winner?.performanceId === 'eye-success',
    `author preview injects semantic inputs at the top of the real chain and composes simultaneous performances (${JSON.stringify(previewInspection.channels)})`);
    check(api.presentation.getActiveMotion(pupilId, 'eye:look')?.clip.id === 'mechanical-eye-focus-right'
        && api.presentation.getActiveMotion(pupilId, 'eye:pupil')?.clip.id === 'mechanical-eye-open',
    `LOOK and PUPIL coexist on one ordinary Eye entity through bounded channel slots (${api.presentation.getActiveMotion(pupilId, 'eye:look')?.clip.id ?? 'no-look'} / ${api.presentation.getActiveMotion(pupilId, 'eye:pupil')?.clip.id ?? 'no-pupil'})`);
    check(doc.querySelector('[data-eye-trace="summary"]')?.textContent.includes('LOOK ← eye-focus-right')
        && doc.querySelector('[data-eye-trace="summary"]')?.textContent.includes('PUPIL ← eye-success'),
    `authoring trace makes meaning → performance → channel → Motion visible (${doc.querySelector('[data-eye-trace="summary"]')?.textContent ?? 'missing'})`);

    const authoredBeforeSave = api.serializeCurrent();
    const authoredJson = JSON.stringify(authoredBeforeSave);
    check(authoredBeforeSave.eyePerformanceDefinition?.performances.length === 2
        && !authoredJson.includes('eye-performance-instance-'),
    'serialization saves Eye rules and excludes live instances/playheads');
    api.saveToLocalStorage();
    frame.contentWindow.location.reload();
    await waitForLoad(frame);
    win = frame.contentWindow;
    doc = frame.contentDocument;
    api = win.__cyclopsMap;
    check(JSON.stringify(api.serializeCurrent()) === authoredJson
        && api.eye.getInspection().instances.length === 0,
    'save → reload preserves authored bindings/priorities/motions but starts with no past response');

    api.select(pupilId);
    doc.querySelector('.cyclops-map-btn--play').click();
    await nextFrame(win);
    const play = api.playMode;
    play.loop.stop();
    triggerMine(play);
    play.eye.update(win.performance.now());
    let playInspection = play.eye.getInspection(win.performance.now());
    check(playInspection.instances.some((instance) => instance.performanceId === 'eye-success'
        && instance.source.kind === 'runtime-event'
        && instance.source.input === 'action:completed'),
    'a real ActionSystem completion creates Eye.Success through the normal EventBus path');
    check(channel(playInspection, 'pupil').winner?.motionClip === 'mechanical-eye-open'
        && channel(playInspection, 'blink').winner?.motionClip === 'mechanical-eye-open',
    'Eye.Success reuses the existing Motion representation for PUPIL and BLINK');

    const conflictDefinition = structuredClone(play.world.eyePerformanceDefinition);
    conflictDefinition.performances.push(
        { id: 'eye-blink-low', label: 'Low Blink', durationMs: 900, contributions: [{ channel: 'blink', priority: 20, motionClip: 'mechanical-eye-neutral', targetTag: 'mechanical-eye-aperture' }] },
        { id: 'eye-blink-high', label: 'High Blink', durationMs: 210, contributions: [{ channel: 'blink', priority: 95, motionClip: 'mechanical-eye-close', targetTag: 'mechanical-eye-aperture' }] },
        { id: 'eye-tie-a', label: 'Tie A', durationMs: 400, contributions: [{ channel: 'blink', priority: 60, motionClip: 'mechanical-eye-open', targetTag: 'mechanical-eye-aperture' }] },
        { id: 'eye-tie-b', label: 'Tie B', durationMs: 400, contributions: [{ channel: 'blink', priority: 60, motionClip: 'mechanical-eye-close', targetTag: 'mechanical-eye-aperture' }] },
    );
    conflictDefinition.bindings.push(
        { id: 'blink-low-binding', input: 'test.blink-low', kind: 'event', performanceId: 'eye-blink-low', enabled: true },
        { id: 'blink-high-binding', input: 'test.blink-high', kind: 'event', performanceId: 'eye-blink-high', enabled: true },
        { id: 'tie-a-binding', input: 'test.tie-a', kind: 'event', performanceId: 'eye-tie-a', enabled: true },
        { id: 'tie-b-binding', input: 'test.tie-b', kind: 'event', performanceId: 'eye-tie-b', enabled: true },
    );
    play.eye.setDefinition(conflictDefinition);
    const conflictStart = win.performance.now();
    play.eye.setSemanticState('eye.focus-right', true, { id: 'focus-state-1' }, { nowMs: conflictStart });
    play.eye.triggerSemantic('test.blink-low', { id: 'low-1' }, { nowMs: conflictStart });
    play.eye.triggerSemantic('test.blink-high', { id: 'high-1' }, { nowMs: conflictStart + 1 });
    playInspection = play.eye.getInspection(conflictStart + 2);
    check(channel(playInspection, 'look').winner?.performanceId === 'eye-focus-right'
        && channel(playInspection, 'blink').winner?.performanceId === 'eye-blink-high',
    'independent LOOK remains expressed while higher-priority BLINK wins its own channel');
    check(channel(playInspection, 'blink').suppressed.some((entry) => entry.performanceId === 'eye-blink-low'),
        'suppressed contributors remain inspectable without interrupting unrelated channels');
    await delay(win, 230);
    const afterHigh = win.performance.now();
    play.eye.update(afterHigh);
    playInspection = play.eye.getInspection(afterHigh);
    const resumed = play.presentation.getActiveMotion(irisId, 'eye:blink');
    check(channel(playInspection, 'blink').winner?.performanceId === 'eye-blink-low'
        && resumed?.clip.id === 'mechanical-eye-neutral'
        && resumed.timeMs > 180,
    'winner completion falls through at the suppressed performance’s current playhead, creating no expression debt');

    const tieAt = win.performance.now();
    play.eye.triggerSemantic('test.tie-b', { id: 'tie-b-1' }, { nowMs: tieAt });
    play.eye.triggerSemantic('test.tie-a', { id: 'tie-a-1' }, { nowMs: tieAt });
    playInspection = play.eye.getInspection(tieAt);
    check(channel(playInspection, 'blink').winner?.performanceId === 'eye-tie-a',
        'equal priority/time resolves deterministically by stable performance identity');

    const firstSuccess = play.eye.triggerSemantic('action:completed', { id: 'retrigger-1' }, { nowMs: tieAt + 1 });
    const secondSuccess = play.eye.triggerSemantic('action:completed', { id: 'retrigger-2' }, { nowMs: tieAt + 2 });
    playInspection = play.eye.getInspection(tieAt + 2);
    check(firstSuccess.instanceIds[0] !== secondSuccess.instanceIds[0]
        && playInspection.instances.filter((instance) => instance.performanceId === 'eye-success').length === 1,
    'retrigger restarts the same V0 performance instead of queueing or duplicating it');

    const invalidDefinition = structuredClone(conflictDefinition);
    invalidDefinition.performances.push({ id: 'eye-invalid', label: 'Invalid', durationMs: 400, contributions: [{ channel: 'blink', priority: 999, motionClip: 'missing-eye-motion', targetTag: 'mechanical-eye-aperture' }] });
    invalidDefinition.performances.push({ id: 'eye-invalid-lifetime', label: 'Invalid Lifetime', durationMs: null, contributions: [{ channel: 'pupil', priority: 999, motionClip: 'mechanical-eye-open', targetTag: 'mechanical-eye-pupil' }] });
    invalidDefinition.bindings.push({ id: 'invalid-binding', input: 'test.invalid', kind: 'event', performanceId: 'eye-invalid', enabled: true });
    invalidDefinition.bindings.push({ id: 'invalid-lifetime-binding', input: 'test.invalid-lifetime', kind: 'event', performanceId: 'eye-invalid-lifetime', enabled: true });
    play.eye.setDefinition(invalidDefinition);
    play.eye.triggerSemantic('test.invalid', { id: 'invalid-1' });
    play.eye.triggerSemantic('test.invalid-lifetime', { id: 'invalid-lifetime-1' });
    playInspection = play.eye.getInspection();
    check(playInspection.validation.some((entry) => entry.code === 'missing-motion')
        && playInspection.validation.some((entry) => entry.code === 'missing-event-duration')
        && playInspection.diagnostics.some((entry) => entry.code === 'invalid-contribution')
        && playInspection.diagnostics.some((entry) => entry.code === 'invalid-performance-lifetime')
        && !channel(playInspection, 'blink').winner && !channel(playInspection, 'pupil').winner,
    'invalid authored motion/lifetime is reported and safely skipped without corrupting base Eye state');

    play.eye.setDefinition(play.world.eyePerformanceDefinition);
    play.eye.triggerSemantic('action:completed', { id: 'parity-input' });
    const playResolution = play.eye.getInspection().channels.map((entry) => [entry.channel, entry.winner?.performanceId ?? null, entry.winner?.motionClip ?? null]);
    const zilo = new ZiloCyclopsDisplay(document.getElementById('zilo-canvas'));
    zilo.loadAuthoredMapData(authoredBeforeSave);
    zilo.previewEyeSemantic('action:completed', { id: 'parity-input' });
    const ziloResolution = zilo.eye.getInspection().channels.map((entry) => [entry.channel, entry.winner?.performanceId ?? null, entry.winner?.motionClip ?? null]);
    check(JSON.stringify(ziloResolution) === JSON.stringify(playResolution),
        'the same authored MapData and semantic input resolve identically in Play Engine and ZiloPlayer');
    check(zilo.presentation.getActiveMotion(pupilId, 'eye:pupil')?.clip.id === 'mechanical-eye-open',
        'ZiloPlayer consumes the same ordinary Eye children and existing Motion playback');
    zilo.start();
    zilo.stop();
    check(zilo.eye.getInspection().instances.length === 0
        && JSON.stringify(zilo._authoredMapData) === JSON.stringify(authoredBeforeSave),
    'Zilo STOP destroys semantic instances while preserving authored interchange');

    const oldPlay = play;
    doc.querySelector('.cyclops-map-btn--stop').click();
    await nextFrame(win);
    check(oldPlay.eye.getInspection().instances.length === 0
        && oldPlay.eye.getInspection().channels.every((entry) => !entry.winner),
    'Play STOP explicitly clears all Eye instances and channel owners');
    check(JSON.stringify(api.serializeCurrent()) === authoredJson,
        'Play STOP returns to byte-identical authored Eye rules and base World truth');

    api.loadMap(original);
    if (priorStorage == null) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, priorStorage);
}

run().catch((error) => {
    failures++;
    lines.push(`[FAIL] ${error.stack ?? error.message}`);
}).finally(() => {
    resultEl.textContent = `${lines.join('\n')}\nChecks: ${checks}\nFailures: ${failures}`;
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
});
