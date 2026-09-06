// Real-page authoring proof for the existing ReflectionSystem seam.
// Hearth Stone remains an ordinary Surface Entity; Map authors instance
// state, ReflectionSystem interprets it, and CanvasRenderer only consumes
// the resulting descriptor. No reflected Entity or editor-side reflection
// calculation exists.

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
        const finish = () => {
            if (settled) return;
            settled = true;
            resolve();
        };
        win.requestAnimationFrame(finish);
        win.setTimeout(finish, 50);
    });
}

function change(control, value) {
    control.value = value;
    control.dispatchEvent(new Event('change', { bubbles: true }));
    control.blur();
}

function toggle(control, checked) {
    control.checked = checked;
    control.dispatchEvent(new Event('change', { bubbles: true }));
}

function place(win, api, canvas, definitionId, screenX, screenY) {
    api.setTool('place');
    api.setPlaceDefinitionId(definitionId);
    const rect = canvas.getBoundingClientRect();
    const event = { clientX: rect.left + screenX, clientY: rect.top + screenY, button: 0, bubbles: true };
    canvas.dispatchEvent(new win.MouseEvent('mousedown', event));
    win.dispatchEvent(new win.MouseEvent('mouseup', event));
}

async function run() {
    const frame = document.createElement('iframe');
    frame.src = '../map.html?validation=reflection-map-authoring-v1';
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
    const cleanMap = JSON.parse(JSON.stringify(original));
    cleanMap.tiles = cleanMap.tiles.map((row) => row.map(() => 'grass'));
    cleanMap.playerSpawn = { x: 48, y: 48 };
    cleanMap.entities = [];
    cleanMap.sceneId = null;
    cleanMap.sceneDefinition = null;
    api.loadMap(cleanMap);

    // A small spatial relation: the hearth receives an image from the
    // campfire mechanisms one snapped tile above it, rather than all four
    // occupying the exact same point.
    place(win, api, canvas, 'surface-hearth-stone', 336, 272);
    place(win, api, canvas, 'emitter-campfire', 336, 224);
    place(win, api, canvas, 'audio-source-campfire', 336, 224);
    place(win, api, canvas, 'light', 336, 224);
    await nextFrame(win);

    const world = api.getWorld();
    const surface = world.getEntity('surface-hearth-stone-1');
    const embers = world.getEntity('emitter-campfire-1');
    const audio = world.getEntity('audio-source-campfire-1');
    const light = world.getEntity('light-1');
    check(!!surface && !!embers && !!audio && !!light && surface.state === 'ON',
        'Map placement creates an enabled Hearth receiver plus the three independent campfire emitters');
    check(surface.position.y - embers.position.y === 32 && embers.position.x === surface.position.x,
        'ordinary entity positions author the source-to-receiver spatial relation');
    check(!!surface.components.surface && !!embers.components.emitter
        && !!audio.components.audioSource && !!light.components.light
        && !surface.components.light && !surface.components.emitter && !surface.components.audioSource,
        'Surface, Reflection source, Audio, Particles, and Light keep clean component tracks');

    api.select(surface.id);
    const inspector = doc.getElementById('map-inspector');
    const imageReflection = inspector.querySelector('[data-surface-field="imageReflection"]');
    const reflectivity = inspector.querySelector('[data-surface-field="reflectivity"]');
    const roughness = inspector.querySelector('[data-surface-field="roughness"]');
    const reflectionOpacity = inspector.querySelector('[data-surface-field="reflectionOpacity"]');
    check(!!imageReflection && !imageReflection.checked && !!reflectivity && !!roughness && !!reflectionOpacity,
        'Inspector exposes only existing ReflectionSystem instance semantics');

    change(reflectivity, '0.26');
    change(roughness, '0.68');
    change(reflectionOpacity, '0.18');
    toggle(imageReflection, true);
    check(surface.components.surface.imageReflection === true
        && surface.components.surface.reflectivity === 0.26
        && surface.components.surface.roughness === 0.68
        && surface.components.surface.reflectionOpacity === 0.18,
        'reflection-relevant Inspector edits write authored Surface state only');

    const undoWorked = api.history.undo() && surface.components.surface.imageReflection === null;
    check(undoWorked, 'undo restores the definition-default reflection eligibility');
    const redoWorked = api.history.redo() && surface.components.surface.imageReflection === true;
    check(redoWorked, 'redo restores the authored image-reflection choice');

    const saved = api.serializeCurrent();
    const savedSurface = saved.entities.find((entry) => entry.id === surface.id);
    check(savedSurface?.params?.definitionId === 'hearth-stone'
        && savedSurface.params.imageReflection === true
        && savedSurface.params.reflectivity === 0.26
        && savedSurface.params.roughness === 0.68
        && savedSurface.params.reflectionOpacity === 0.18,
        'serialization preserves reflection identity and non-default authored values');

    api.loadMap(JSON.parse(JSON.stringify(saved)));
    const reloadedSurface = api.getWorld().getEntity(surface.id);
    check(reloadedSurface?.components.surface.imageReflection === true
        && reloadedSurface.components.surface.reflectionOpacity === 0.18
        && typeof reloadedSurface.components.renderable.color === 'object',
        'JSON reload preserves reflection state and structured Infinite Colour identity');

    const beforePlay = JSON.stringify(api.serializeCurrent());
    doc.querySelector('#map-header .cyclops-map-btn--play').click();
    for (let i = 0; i < 20; i++) {
        await nextFrame(win);
        if (api.playMode.audio.getVoiceProvenance().some((voice) => voice.positionEntityId === audio.id)
            && api.playMode.particles.getBudget().activeParticles > 0) break;
    }
    check(api.playMode.active, 'PLAY activates the real runtime system stack');

    const nowMs = win.performance.now();
    // Hidden validation frames may be render-throttled. Advance the real
    // systems once in their normal dependency order; this is not alternate
    // reflection math and creates no editor preview implementation.
    for (let i = 0; i <= 4; i++) {
        const tickMs = nowMs + i * 50;
        api.playMode.light.update(tickMs);
        api.playMode.particles.update(tickMs);
    }
    const reflectionTimeMs = nowMs + 200;
    api.playMode.reflection.update(reflectionTimeMs);

    const runtimeWorld = api.playMode.world;
    const runtimeSurface = runtimeWorld.getEntity(surface.id);
    const descriptor = api.playMode.reflection.getRenderReflections()
        .find((entry) => entry.surfaceEntityId === surface.id);
    const reflectedEmbers = descriptor?.sources.find((source) => source.entity.id === embers.id);
    check(descriptor?.imageReflection === true && reflectedEmbers?.entity === runtimeWorld.getEntity(embers.id)
        && reflectedEmbers.dist === 32,
        'ReflectionSystem produces a genuine bounded source/receiver response from authored state');
    check(typeof runtimeSurface.components.renderable.color === 'object'
        && typeof descriptor?.baseFillColor === 'string' && descriptor.baseFillColor.startsWith('#'),
        'structured authored colour stays intact while ReflectionSystem emits a pixel-ready expression');
    check(descriptor.reflectionOpacity > 0.01 && descriptor.reflectionOpacity < 0.06
        && descriptor.sources.length <= 2,
        'Hearth reflection remains deliberately faint and source-budgeted rather than mirror-like');

    const runtimeLight = runtimeWorld.getEntity(light.id);
    const near = api.playMode.light.sampleAt(runtimeSurface.position, reflectionTimeMs);
    const far = api.playMode.light.sampleAt({ x: runtimeLight.position.x + 260, y: runtimeLight.position.y }, reflectionTimeMs);
    check(near.lightness > far.lightness && descriptor.tintOverlay,
        'Light and structured Surface colour continue to influence the reflected receiver');
    const authoredVoice = api.playMode.audio.getVoiceProvenance()
        .find((voice) => voice.positionEntityId === audio.id);
    const particleBudget = api.playMode.particles.getBudget();
    check(!!authoredVoice,
        'authored spatial Audio coexists with Lighting and Reflection in the same PLAY session');
    check(particleBudget.activeParticles > 0,
        'authored Embers coexist with Audio, Lighting, and Reflection in the same PLAY session');

    const runtimeEntityCount = runtimeWorld.allEntities().length;
    check(descriptor.entity === runtimeSurface
        && descriptor.sources.every((source) => runtimeWorld.getEntity(source.entity.id) === source.entity)
        && runtimeWorld.allEntities().length === runtimeEntityCount
        && !runtimeWorld.allEntities().some((entity) => entity.id.startsWith('reflection-')),
        'reflection descriptors reference real World entities without duplicated reflection ownership');

    doc.querySelector('#map-header .cyclops-map-btn--stop').click();
    await nextFrame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === beforePlay,
        'STOP ends ReflectionSystem runtime state and restores byte-identical authored composition');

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
