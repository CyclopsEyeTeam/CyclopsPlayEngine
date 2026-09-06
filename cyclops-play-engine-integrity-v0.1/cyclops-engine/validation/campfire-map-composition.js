// Real-page dogfood test: a campfire is independently authored Hearth
// Surface, Embers/world visual, Audio Source, and Point Light—not a
// CampfireSystem or a compound runtime object.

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
    frame.src = '../map.html?validation=campfire-map-composition-v4';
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

    place(win, api, canvas, 'surface-hearth-stone', 336, 240);
    place(win, api, canvas, 'emitter-campfire', 336, 240);
    place(win, api, canvas, 'audio-source-campfire', 336, 240);
    place(win, api, canvas, 'light', 336, 240);
    await nextFrame(win);

    const world = api.getWorld();
    const surface = world.getEntity('surface-hearth-stone-1');
    const embers = world.getEntity('emitter-campfire-1');
    const audio = world.getEntity('audio-source-campfire-1');
    const light = world.getEntity('light-1');
    check(!!surface && !!embers && !!audio && !!light,
        'generic Map placement creates the four independent campfire parts');
    check(surface.position.x === embers.position.x && embers.position.x === audio.position.x && audio.position.x === light.position.x
        && surface.position.y === embers.position.y && embers.position.y === audio.position.y && audio.position.y === light.position.y,
        'existing transform and snap ownership co-locates the composition');
    check(surface.components.surface.definitionId === 'hearth-stone'
        && !!embers.components.renderable && !!embers.components.emitter
        && !!audio.components.audioSource && !!light.components.light
        && !surface.components.light && !embers.components.audioSource && !audio.components.light && !light.components.emitter,
        'Surface, visual/embers, Audio, and Light remain clean independent tracks');
    check(typeof surface.components.renderable.color === 'object' && surface.components.renderable.color.base === 'gray',
        'Hearth Stone keeps a structured Infinite Colour identity instead of flattened RGB');

    api.select(surface.id);
    const inspector = doc.getElementById('map-inspector');
    const roughness = inspector.querySelector('[data-surface-field="roughness"]');
    const reflectivity = inspector.querySelector('[data-surface-field="reflectivity"]');
    change(roughness, '0.64');
    change(reflectivity, '0.28');
    const surfaceUndoWorked = api.history.undo() && surface.components.surface.reflectivity === null;
    const surfaceRedoWorked = api.history.redo() && surface.components.surface.reflectivity === 0.28;
    check(surfaceUndoWorked && surfaceRedoWorked && surface.components.surface.roughness === 0.64,
        'Surface overrides use the existing Inspector and undo/redo ownership');

    api.select(light.id);
    const colour = inspector.querySelector('[data-light-field="colorInfluence"]');
    const intensity = inspector.querySelector('[data-light-field="intensity"]');
    const range = inspector.querySelector('[data-light-field="range"]');
    check(colour?.value === 'ember' && [...colour.options].some((option) => option.value === 'daylight'),
        'Point Light colour choices come from existing Infinite Colour influences');

    change(colour, 'daylight');
    change(intensity, '1.75');
    change(range, '190');
    const undoWorked = api.history.undo() && light.components.light.range === 220;
    const redoWorked = api.history.redo() && light.components.light.range === 190;
    check(undoWorked && redoWorked && light.components.light.intensity === 1.75 && light.components.light.colorInfluence === 'daylight',
        'Light property edits use the existing undo/redo command history');

    const saved = api.serializeCurrent();
    const savedLight = saved.entities.find((entry) => entry.id === light.id);
    const savedSurface = saved.entities.find((entry) => entry.id === surface.id);
    check(savedLight?.params?.colorInfluence === 'daylight' && savedLight.params.intensity === 1.75 && savedLight.params.range === 190,
        'Point Light serializes only genuinely supported authored properties');
    check(savedSurface?.params?.definitionId === 'hearth-stone'
        && savedSurface.params.roughness === 0.64 && savedSurface.params.reflectivity === 0.28,
        'Hearth Surface identity and non-default response overrides serialize');

    api.loadMap(JSON.parse(JSON.stringify(saved)));
    const reloadedLight = api.getWorld().getEntity(light.id);
    const reloadedSurface = api.getWorld().getEntity(surface.id);
    check(reloadedLight?.components.light.colorInfluence === 'daylight'
        && reloadedLight.components.light.intensity === 1.75
        && reloadedLight.components.light.range === 190,
        'Point Light survives JSON reload with non-default authored values');
    check(reloadedSurface?.components.surface.definitionId === 'hearth-stone'
        && reloadedSurface.components.surface.roughness === 0.64
        && typeof reloadedSurface.components.renderable.color === 'object',
        'reload preserves authored Surface state and structured colour data');

    const beforePlay = JSON.stringify(api.serializeCurrent());
    doc.querySelector('#map-header .cyclops-map-btn--play').click();
    // Campfire embers are authored at a restrained continuous rate; wait
    // for their real cadence instead of assuming every emitter spawns in
    // the first two display frames.
    for (let i = 0; i < 8; i++) await nextFrame(win);
    const runtimeLight = api.playMode.world.getEntity(light.id);
    const runtimeSurface = api.playMode.world.getEntity(surface.id);
    // A hidden iframe may have its render loop fully throttled. Advance the
    // real systems through a few bounded render-clock ticks in their normal
    // dependency order; no alternate preview calculation is introduced.
    const nowMs = win.performance.now();
    for (let i = 0; i <= 4; i++) {
        const tickMs = nowMs + i * 50;
        api.playMode.light.update(tickMs);
        api.playMode.particles.update(tickMs);
    }
    const reflectionTimeMs = nowMs + 200;
    api.playMode.reflection.update(reflectionTimeMs);
    const near = api.playMode.light.sampleAt(runtimeLight.position, reflectionTimeMs);
    const far = api.playMode.light.sampleAt({ x: runtimeLight.position.x + 260, y: runtimeLight.position.y }, reflectionTimeMs);
    check(near.lightness > far.lightness && near.warmth > far.warmth,
        'PLAY uses the real Point Light spatial falloff and Infinite Colour calculation');
    const surfaceState = api.playMode.presentation.getState(runtimeSurface, reflectionTimeMs);
    const surfaceDescriptor = api.playMode.reflection.getRenderReflections().find((entry) => entry.surfaceEntityId === surface.id);
    check(surfaceState.colorInfluence.lightness > 0 && surfaceDescriptor?.entity === runtimeSurface && surfaceDescriptor.highlight?.amount > 0,
        'Point Light reaches Hearth Stone through existing Light and Surface ownership');
    check(api.playMode.audio.getVoiceProvenance().some((voice) => voice.positionEntityId === audio.id)
        && api.playMode.particles.getBudget().activeParticles > 0,
        'the same PLAY session performs independent campfire Audio and Embers');

    doc.querySelector('#map-header .cyclops-map-btn--stop').click();
    await nextFrame(win);
    check(JSON.stringify(api.serializeCurrent()) === beforePlay,
        'STOP restores byte-identical authored campfire composition state');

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
