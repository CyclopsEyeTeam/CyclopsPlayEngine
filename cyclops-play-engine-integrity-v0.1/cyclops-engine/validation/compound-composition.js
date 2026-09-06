// Real Map dogfood for the deliberately small CompoundDefinition seam.
const resultEl = document.getElementById('result');
const lines = [];
let failures = 0;
let checks = 0;
const check = (condition, message) => {
    checks++;
    lines.push(`${condition ? '[PASS]' : '[FAIL]'} ${message}`);
    if (!condition) failures++;
};
const nextFrame = (win) => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    win.requestAnimationFrame(finish);
    win.setTimeout(finish, 50);
});
const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
function pointer(win, target, type, x, y) {
    const rect = target.getBoundingClientRect();
    target.dispatchEvent(new win.MouseEvent(type, { clientX: rect.left + x, clientY: rect.top + y, button: 0, bubbles: true }));
}
function change(control, value) {
    control.value = value;
    control.dispatchEvent(new Event('change', { bubbles: true }));
    control.blur();
}

const configs = [
    { id: 'mechanical-eye-v1', label: 'Eye', children: 9, scene: 'mechanical-eye-performance', coreKey: 'lens', event: 'eye.open', clip: 'mechanical-eye-open', partComponent: 'mechanicalEye' },
    { id: 'fair-infinity-v1', label: 'FAIR', children: 26, scene: 'fair-infinity-performance', coreKey: 'core', event: 'fair.flow', clip: 'fair-infinity-flow-0', partComponent: 'cyclopsSymbol' },
    { id: 'random-spiral-v1', label: 'RANDOM', children: 30, scene: 'random-spiral-performance', coreKey: 'core', event: 'random.turn', clip: 'random-spiral-turn-0', partComponent: 'cyclopsSymbol' },
];

async function run() {
    const iframe = document.createElement('iframe');
    iframe.src = '../map.html?validation=compound-composition-v1';
    document.body.appendChild(iframe);
    await new Promise((resolve, reject) => {
        iframe.addEventListener('load', resolve, { once: true });
        setTimeout(() => reject(new Error('map.html did not load')), 5000);
    });
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    const api = win.__cyclopsMap;
    const canvas = doc.getElementById('map-canvas');
    const original = api.serializeCurrent();
    const clean = structuredClone(original);
    clean.tiles = clean.tiles.map((row) => row.map(() => 'grass'));
    clean.entities = [];
    clean.compounds = [];
    clean.compoundDefinitions = [];
    clean.motionClips = [];
    clean.sceneId = null;
    clean.sceneDefinition = null;
    clean.playerSpawn = { x: 80, y: 240 };

    // Isolate this checked-in definition proof from any real author-created
    // compositions currently saved in Cyclops Map's local project state.
    api.loadMap(structuredClone(clean));
    const definitions = api.getCompoundDefinitions();
    const definitionIds = definitions.map((definition) => definition.id).join(', ');
    check(definitions.length === 3 && configs.every((config) => definitions.some((definition) => definition.id === config.id)),
        `the palette discovers exactly the three earned production compositions from one registry (${definitionIds})`);
    check(definitions.every((definition) => definition.children.every((child) => !definitions.some((candidate) => candidate.id === child.definition))),
        'V1 definitions contain only ordinary entities and cannot nest compounds');

    for (const config of configs) {
        api.loadMap(structuredClone(clean));
        api.setSnap(false);
        api.setTool('place');
        api.setPlaceDefinitionId(config.id);
        pointer(win, canvas, 'mousedown', 336, 240);
        win.dispatchEvent(new win.MouseEvent('mouseup', { clientX: 336, clientY: 240, button: 0, bubbles: true }));
        await nextFrame(win);

        const world = api.getWorld();
        const instance = world.compounds[0];
        const definition = definitions.find((entry) => entry.id === config.id);
        const children = instance?.childIds.map((id) => world.getEntity(id));
        check(instance?.definitionId === config.id && children.length === config.children && children.every(Boolean),
            `${config.label}: one placement creates one named composition with ${config.children} ordinary children`);
        check(children.every((entity) => world.getEntity(entity.id) === entity && entity.components[config.partComponent] || entity.components.light),
            `${config.label}: children retain their normal entity identity and existing subsystem components`);
        check(definition.children.every((child, index) => children[index].position.x - instance.anchor.x === child.offset.x
            && children[index].position.y - instance.anchor.y === child.offset.y),
            `${config.label}: registered local offsets reproduce the authored arrangement`);
        check(api.getSelectedCompound()?.id === instance.id,
            `${config.label}: placement selects the whole mechanism through one child`);

        const beforePositions = children.map((entity) => ({ x: entity.position.x, y: entity.position.y }));
        const picked = children.at(-1);
        api.setTool('select');
        pointer(win, canvas, 'mousedown', picked.position.x, picked.position.y);
        pointer(win, canvas, 'mousemove', picked.position.x + 19, picked.position.y + 13);
        win.dispatchEvent(new win.MouseEvent('mouseup', { clientX: picked.position.x + 19, clientY: picked.position.y + 13, button: 0, bubbles: true }));
        check(instance.anchor.x === 355 && instance.anchor.y === 253
            && children.every((entity, index) => entity.position.x === beforePositions[index].x + 19 && entity.position.y === beforePositions[index].y + 13),
            `${config.label}: dragging any child translates anchor and every child as one object`);
        check(api.history.undo() && instance.anchor.x === 336 && children.every((entity, index) => entity.position.x === beforePositions[index].x && entity.position.y === beforePositions[index].y),
            `${config.label}: one undo restores the whole translation`);
        check(api.history.redo() && instance.anchor.x === 355 && children.every((entity, index) => entity.position.x === beforePositions[index].x + 19),
            `${config.label}: one redo reapplies the whole translation`);

        const coreId = instance.childIds[definition.children.findIndex((child) => child.key === config.coreKey)];
        const core = world.getEntity(coreId);
        api.select(coreId);
        const field = doc.querySelector('[data-surface-field="reflectivity"]');
        const priorReflectivity = core.components.surface.reflectivity;
        change(field, '0.39');
        check(core.components.surface.reflectivity === 0.39,
            `${config.label}: an ordinary child remains editable through its existing Surface Inspector`);
        check(api.history.undo() && core.components.surface.reflectivity === priorReflectivity,
            `${config.label}: child property edit uses existing undo ownership`);
        check(api.history.redo() && core.components.surface.reflectivity === 0.39,
            `${config.label}: child property edit uses existing redo ownership`);

        const saved = api.serializeCurrent();
        check(saved.compounds.length === 1 && saved.compounds[0].childIds.length === config.children
            && saved.entities.length === config.children,
            `${config.label}: save preserves arrangement metadata plus independently serialized entities`);
        api.loadMap(structuredClone(saved));
        const reloaded = api.getWorld().compounds[0];
        check(reloaded.definitionId === config.id && reloaded.anchor.x === 355
            && reloaded.childIds.every((id) => api.getWorld().getEntity(id)),
            `${config.label}: reload restores the reusable group and every child reference`);

        api.setSceneId(config.scene);
        const beforePlay = JSON.stringify(api.serializeCurrent());
        doc.querySelector('#map-header .cyclops-map-btn--play').click();
        await nextFrame(win);
        const play = api.playMode;
        const runtimeInstance = play.world.compounds[0];
        const runtimeCore = play.world.getEntity(coreId);
        const phaseZero = runtimeInstance.childIds.map((id) => play.world.getEntity(id)).find((entity) => entity.tags?.has?.(`${config.id.startsWith('fair') ? 'fair-infinity' : config.id.startsWith('random') ? 'random-spiral' : 'mechanical-eye'}-phase-0`))
            ?? runtimeInstance.childIds.map((id) => play.world.getEntity(id)).find((entity) => entity.tags?.has?.('mechanical-eye-aperture'));
        const fired = play.scene.triggerEvent(config.event);
        await delay(win, 40);
        play.light.update(win.performance.now());
        play.reflection.update(win.performance.now());
        check(play.active && runtimeInstance !== reloaded && runtimeInstance.definitionId === config.id,
            `${config.label}: PLAY receives an independent runtime clone of the same arrangement metadata`);
        check(fired.fired && play.presentation.getActiveMotion(phaseZero.id, 'transient')?.clip.id === config.clip,
            `${config.label}: Scene and Motion still perform through ordinary child identity`);
        const lightSample = play.light.sampleAt(runtimeCore.position, win.performance.now());
        check((Object.values(lightSample).some((value) => typeof value === 'number' && Math.abs(value) > 0.001) || !!lightSample.hueShift)
            && play.reflection.getRenderReflections().some((entry) => entry.surfaceEntityId === runtimeCore.id),
            `${config.label}: existing LightSystem and ReflectionSystem still own child behaviour`);

        doc.querySelector('#map-header .cyclops-map-btn--stop').click();
        await nextFrame(win);
        check(!play.active && JSON.stringify(api.serializeCurrent()) === beforePlay,
            `${config.label}: STOP restores byte-identical authored composition truth`);
    }
    api.loadMap(original);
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
