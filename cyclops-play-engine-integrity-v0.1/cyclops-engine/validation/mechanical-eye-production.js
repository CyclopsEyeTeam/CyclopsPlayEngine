// Production dogfood over the real Map page. The Eye is ordinary authored
// geometry + Surface + Light + Motion + Scene composition, never Eye-owned
// World truth or a renderer branch. Its later optional semantic performer
// delegates to this same Motion/Presentation path.

const resultEl = document.getElementById('result');
const lines = [];
let failures = 0;

function check(condition, message) {
    lines.push(`${condition ? '[PASS]' : '[FAIL]'} ${message}`);
    if (!condition) failures++;
}

function nextFrame(win) {
    return new Promise((resolve) => {
        let settled = false;
        const finish = () => { if (!settled) { settled = true; resolve(); } };
        win.requestAnimationFrame(finish);
        win.setTimeout(finish, 50);
    });
}

function place(win, api, canvas, definitionId, x, y) {
    api.setTool('place');
    api.setPlaceDefinitionId(definitionId);
    const rect = canvas.getBoundingClientRect();
    const event = { clientX: rect.left + x, clientY: rect.top + y, button: 0, bubbles: true };
    canvas.dispatchEvent(new win.MouseEvent('mousedown', event));
    win.dispatchEvent(new win.MouseEvent('mouseup', event));
}

function change(control, value) {
    control.value = value;
    control.dispatchEvent(new Event('change', { bubbles: true }));
    control.blur();
}

async function delay(win, ms) {
    await new Promise((resolve) => win.setTimeout(resolve, ms));
}

async function run() {
    const frame = document.createElement('iframe');
    frame.src = '../map.html?validation=mechanical-eye-production-v1';
    document.body.appendChild(frame);
    await new Promise((resolve, reject) => {
        frame.addEventListener('load', resolve, { once: true });
        setTimeout(() => reject(new Error('map.html did not load')), 5000);
    });

    const win = frame.contentWindow;
    const doc = frame.contentDocument;
    const api = win.__cyclopsMap;
    const canvas = doc.getElementById('map-canvas');
    const original = api.serializeCurrent();
    const clean = JSON.parse(JSON.stringify(original));
    clean.tiles = clean.tiles.map((row) => row.map(() => 'grass'));
    clean.playerSpawn = { x: 80, y: 240 };
    clean.entities = [];
    clean.sceneId = null;
    clean.sceneDefinition = null;
    api.loadMap(clean);
    api.setSnap(false);

    // Place back-to-front at one authored world anchor. The Point Light is
    // first so its tiny marker sits behind the housing while its LightSystem
    // influence remains fully independent.
    for (const [definitionId, y] of [
        ['light', 237], ['mechanical-eye-housing', 238], ['mechanical-eye-lens', 239],
        ['mechanical-eye-aperture-0', 240], ['mechanical-eye-aperture-45', 240],
        ['mechanical-eye-aperture-90', 240], ['mechanical-eye-aperture-135', 240],
        ['mechanical-eye-iris', 240], ['mechanical-eye-pupil', 240],
    ]) place(win, api, canvas, definitionId, 336, y);
    api.setSceneId('mechanical-eye-performance');
    await nextFrame(win);

    const world = api.getWorld();
    const ids = [
        'mechanical-eye-housing-1', 'mechanical-eye-lens-1',
        'mechanical-eye-aperture-0-1', 'mechanical-eye-aperture-45-1',
        'mechanical-eye-aperture-90-1', 'mechanical-eye-aperture-135-1',
        'mechanical-eye-iris-1',
        'mechanical-eye-pupil-1',
    ];
    const parts = ids.map((id) => world.getEntity(id));
    const lens = parts[1];
    const iris = parts[6];
    const pupil = parts[7];
    const light = world.getEntity('light-1');
    check(parts.every(Boolean) && !!light,
        'real Map placement constructs the Eye from eight authored parts plus an ordinary Point Light');
    check(parts.every((part) => part.components.mechanicalEye?.assetId === 'mechanical-eye-v1'
        && part.components.mechanicalEye.assemblyId === 'mechanical-eye-1'),
        'every part carries stable reusable asset and assembly identity');
    const yPositions = parts.map((part) => part.position.y);
    check(parts.every((part) => part.position.x === lens.position.x)
        && Math.max(...yPositions) - Math.min(...yPositions) <= 2,
        'ordinary Entity positions establish one coherent, tightly layered mechanical assembly');
    check(!!lens.components.surface && !!light.components.light
        && !!iris.components.renderable && !!pupil.components.renderable
        && !lens.components.light && !pupil.components.surface,
        'geometry, Surface, Light, iris, and pupil remain independent clean tracks');
    check(parts.every((part) => typeof part.components.renderable.color === 'object'),
        'all authored Eye colours remain structured Infinite Colour definitions');

    api.select(lens.id);
    const reflectivity = doc.querySelector('[data-surface-field="reflectivity"]');
    change(reflectivity, '0.34');
    check(lens.components.surface.reflectivity === 0.34,
        'the existing Surface Inspector edits the lens without Eye-specific UI');
    check(api.history.undo() && lens.components.surface.reflectivity === null,
        'Eye lens authoring uses the existing undo history');
    check(api.history.redo() && lens.components.surface.reflectivity === 0.34,
        'Eye lens authoring uses the existing redo history');

    const saved = api.serializeCurrent();
    const savedParts = saved.entities.filter((entry) => entry.definition.startsWith('mechanical-eye-'));
    check(saved.sceneId === 'mechanical-eye-performance' && savedParts.length === 8
        && savedParts.every((entry) => entry.params.assemblyId === 'mechanical-eye-1'),
        'serialization preserves the reusable Eye composition and performance identity');

    const reusable = await fetch('../src/content/seed/mechanical-eye-v1.map.json').then((response) => response.json());
    check(reusable.sceneId === saved.sceneId
        && reusable.entities.filter((entry) => entry.definition.startsWith('mechanical-eye-')).map((entry) => entry.definition).join('|')
            === savedParts.map((entry) => entry.definition).join('|'),
        'the checked-in Cyclops Map asset carries the same reusable part definitions');

    api.loadMap(JSON.parse(JSON.stringify(saved)));
    const reloadedParts = ids.map((id) => api.getWorld().getEntity(id));
    check(reloadedParts.every((part) => part?.components.mechanicalEye?.assetId === 'mechanical-eye-v1')
        && reloadedParts[1].components.surface.reflectivity === 0.34,
        'reload restores every part identity and the authored lens override');

    const beforePlay = JSON.stringify(api.serializeCurrent());
    doc.querySelector('#map-header .cyclops-map-btn--play').click();
    await nextFrame(win);
    const play = api.playMode;
    const runtimeIris = play.world.getEntity(iris.id);
    const runtimePupil = play.world.getEntity(pupil.id);
    const runtimeLens = play.world.getEntity(lens.id);
    check(play.active && play.scene?.instance?.definition.id === 'mechanical-eye-performance',
        'PLAY enters the real reusable Mechanical Eye performance Scene');
    check(play.presentation.getActiveMotion(runtimeIris.id, 'ambient')?.clip.id === 'mechanical-eye-neutral',
        'NEUTRAL uses the existing bounded ambient Motion slot');

    check(play.scene.triggerEvent('eye.open').fired
        && play.presentation.getActiveMotion(runtimeIris.id, 'transient')?.clip.id === 'mechanical-eye-open',
        'OPEN is a registered Motion performance conducted by Scene');
    check(play.scene.triggerEvent('eye.close').fired
        && play.presentation.getActiveMotion(runtimePupil.id, 'transient')?.clip.id === 'mechanical-eye-close',
        'CLOSE uses the same Motion/Presentation path without persistent runtime truth');

    check(play.scene.triggerEvent('eye.focus-left').fired, 'FOCUS LEFT is an authored performance');
    const leftMotion = play.presentation.getActiveMotion(runtimePupil.id, 'transient');
    const leftState = play.presentation.getState(runtimePupil, win.performance.now() + (280 - leftMotion.timeMs));
    check(leftState.offsetX < -5, 'FOCUS LEFT visibly moves the real pupil PresentationState');
    check(play.scene.triggerEvent('eye.focus-right').fired, 'FOCUS RIGHT is an authored performance');
    const rightMotion = play.presentation.getActiveMotion(runtimePupil.id, 'transient');
    const rightState = play.presentation.getState(runtimePupil, win.performance.now() + (280 - rightMotion.timeMs));
    check(rightState.offsetX > 5, 'FOCUS RIGHT visibly moves the real pupil PresentationState');
    check(play.scene.triggerEvent('eye.focus-centre').fired
        && play.presentation.getActiveMotion(runtimePupil.id, 'transient')?.clip.id === 'mechanical-eye-focus-centre',
        'FOCUS CENTRE is the sixth reusable Motion performance');

    const nowMs = win.performance.now();
    play.light.update(nowMs);
    play.reflection.update(nowMs);
    const lensDescriptor = play.reflection.getRenderReflections().find((entry) => entry.surfaceEntityId === runtimeLens.id);
    check(lensDescriptor?.highlight?.amount > 0 && lensDescriptor.entity === runtimeLens,
        'the lens receives restrained reflection through the real ReflectionSystem');
    check(play.light.sampleAt(runtimeLens.position, nowMs).lightness > 0,
        'the independent Point Light gives the Eye restrained internal illumination');
    check(typeof runtimeLens.components.renderable.color === 'object'
        && typeof lensDescriptor.baseFillColor === 'string',
        'runtime expression resolves pixels without flattening authored Infinite Colour identity');
    check(!play.world.allEntities().some((entity) => entity.type === 'eye-system' || entity.id.startsWith('reflection-'))
        && lensDescriptor.entity === play.world.getEntity(runtimeLens.id),
        'the production asset creates no Eye-owned World truth, reflected Entity, or duplicate renderer ownership');

    doc.querySelector('#map-header .cyclops-map-btn--stop').click();
    await nextFrame(win);
    check(!play.active && JSON.stringify(api.serializeCurrent()) === beforePlay,
        'STOP discards all Eye performance runtime state and restores byte-identical authored truth');

    api.loadMap(original);
}

run().catch((error) => {
    failures++;
    lines.push(`[FAIL] ${error.stack ?? error.message}`);
}).finally(() => {
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.failures = String(failures);
});
