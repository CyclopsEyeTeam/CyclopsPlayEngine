// Focused proof for the two creation-earned authoring seams: finished
// ordinary entities -> portable reusable arrangement, and Cyclops Motion
// saved clip -> portable Map-owned asset -> Scene -> real PLAY response.

const resultEl = document.getElementById('result');
const lines = [];
let failures = 0;
let checks = 0;
const check = (condition, message) => {
    checks++;
    lines.push(`${condition ? '[PASS]' : '[FAIL]'} ${message}`);
    if (!condition) failures++;
};
const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
const nextFrame = (win) => new Promise((resolve) => win.requestAnimationFrame(() => resolve()));
function pointer(win, target, type, x, y) {
    const rect = target.getBoundingClientRect();
    target.dispatchEvent(new win.MouseEvent(type, { clientX: rect.left + x, clientY: rect.top + y, button: 0, bubbles: true }));
}
function input(control, value) {
    control.value = value;
    control.dispatchEvent(new Event('input', { bubbles: true }));
}
function change(control, value) {
    if (value !== undefined) control.value = value;
    control.dispatchEvent(new Event('change', { bubbles: true }));
    control.blur();
}

async function run() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?validation=production-authoring-v1-${Date.now()}`;
    document.body.appendChild(iframe);
    await new Promise((resolve, reject) => {
        iframe.addEventListener('load', resolve, { once: true });
        setTimeout(() => reject(new Error('map.html did not load')), 5000);
    });
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    for (let i = 0; i < 100 && !win.__cyclopsMap; i++) await delay(win, 20);
    const api = win.__cyclopsMap;
    check(!!api, 'the real Play Engine authoring surface boots');
    const original = api.serializeCurrent();
    const clean = structuredClone(original);
    clean.tiles = clean.tiles.map((row) => row.map(() => 'grass'));
    clean.entities = [];
    clean.compounds = [];
    clean.compoundDefinitions = [];
    clean.motionClips = [];
    clean.particleDefinitions = [];
    clean.manaicDefinition = null;
    clean.sceneId = null;
    clean.sceneDefinition = null;
    clean.playerSpawn = { x: 80, y: 400 };
    api.loadMap(clean);
    api.setSnap(false);
    const canvas = doc.getElementById('map-canvas');

    const place = async (definitionId, x, y) => {
        api.setTool('place');
        api.setPlaceDefinitionId(definitionId);
        pointer(win, canvas, 'mousedown', x, y);
        win.dispatchEvent(new win.MouseEvent('mouseup', { clientX: x, clientY: y, button: 0, bubbles: true }));
        await nextFrame(win);
        return api.selectedId;
    };

    const partIds = [];
    partIds.push(await place('mechanical-eye-housing', 250, 170));
    partIds.push(await place('mechanical-eye-lens', 250, 172));
    partIds.push(await place('mechanical-eye-iris', 250, 174));
    partIds.push(await place('mechanical-eye-pupil', 250, 176));
    partIds.push(await place('light', 250, 166));
    check(partIds.every((id) => api.getWorld().getEntity(id)), 'ordinary Eye/Light parts are placed through the real Map tool');
    check(doc.querySelectorAll('.cyclops-map-palette [data-compound-action]').length === 4,
        'Map exposes one small composition workflow instead of a prefab framework');

    doc.querySelector('[data-compound-action="collect"]').click();
    for (const id of partIds) api.select(id);
    check(api.compoundPanel.collectedIds.length === partIds.length,
        'collect mode gathers successive real selections without creating editor-only children');
    input(doc.querySelector('[data-compound-name]'), 'Workshop Eye');
    doc.querySelector('[data-compound-action="create"]').click();
    const world = api.getWorld();
    const definition = world.compoundDefinitions[0];
    const instance = world.compounds[0];
    check(definition?.id === 'workshop-eye' && definition.children.length === partIds.length,
        'selection becomes one named Map-authored CompoundDefinition');
    check(instance?.definitionId === definition.id && instance.childIds.join('|') === partIds.join('|'),
        'the existing ordinary entities become the first arrangement instance without flattening');
    check(definition.children.every((child, index) => child.offset.x === world.getEntity(partIds[index]).position.x - instance.anchor.x
        && child.offset.y === world.getEntity(partIds[index]).position.y - instance.anchor.y),
        'local offsets are derived exactly from the authored arrangement');
    check(partIds.every((id) => world.getEntity(id)?.components.renderable),
        'constituents retain their existing renderer/system components');
    check(api.getCompoundDefinitions().some((candidate) => candidate.id === definition.id)
        && [...doc.querySelectorAll('[data-definition-id]')].some((button) => button.dataset.definitionId === definition.id),
        'the new composition immediately joins the existing reusable placement catalog');

    check(api.history.undo() && world.compoundDefinitions.length === 0 && world.compounds.length === 0 && partIds.every((id) => world.getEntity(id)),
        'one undo removes only arrangement/definition metadata and preserves ordinary children');
    check(api.history.redo() && world.compoundDefinitions.length === 1 && world.compounds.length === 1,
        'one redo restores the authored reusable composition');

    const afterDefinition = api.serializeCurrent();
    check(afterDefinition.compoundDefinitions.length === 1 && afterDefinition.compounds.length === 1,
        'save carries both reusable definition and placed instance');
    api.loadMap(structuredClone(afterDefinition));
    check(api.getWorld().compoundDefinitions[0].children.length === partIds.length
        && api.getWorld().compounds[0].childIds.every((id) => api.getWorld().getEntity(id)),
        'reload restores the definition, instance and ordinary child references');

    const beforeSecond = [...api.getWorld().allEntities()].length;
    await place('workshop-eye', 480, 170);
    const second = api.getWorld().compounds.find((candidate) => candidate.id === 'workshop-eye-2');
    check(second?.childIds.length === partIds.length && [...api.getWorld().allEntities()].length === beforeSecond + partIds.length,
        'the author-created composition can be placed again as ordinary entities');
    check(second.childIds.map((id) => api.getWorld().getEntity(id)).filter((entity) => entity.components.mechanicalEye)
        .every((entity) => entity.components.mechanicalEye.assemblyId === second.id),
        'reused mechanism identity resolves per placed instance rather than leaking the source assembly');

    const moveChild = api.getWorld().getEntity(second.childIds.at(-1));
    api.select(moveChild.id);
    const priorAnchor = { ...second.anchor };
    const priorPositions = second.childIds.map((id) => ({ ...api.getWorld().getEntity(id).position }));
    api.setTool('select');
    pointer(win, canvas, 'mousedown', moveChild.position.x, moveChild.position.y);
    pointer(win, canvas, 'mousemove', moveChild.position.x + 17, moveChild.position.y + 11);
    win.dispatchEvent(new win.MouseEvent('mouseup', { clientX: moveChild.position.x + 17, clientY: moveChild.position.y + 11, button: 0, bubbles: true }));
    check(second.anchor.x === priorAnchor.x + 17 && second.childIds.every((id, index) => api.getWorld().getEntity(id).position.x === priorPositions[index].x + 17),
        'a reused authored mechanism selects/moves as one through the existing compound path');

    api.select(second.childIds[0]);
    doc.querySelector('[data-compound-action="add-selected"]').click();
    check(api.compoundPanel.collectedIds.length === 0 && /Nested compositions/.test(doc.querySelector('[data-compound-status]').textContent),
        'one-level composition law is explicit and nested composition is refused');

    const clip = {
        id: 'authoring-eye-breathe', duration: 900, loop: false,
        tracks: [
            { property: 'scale', keyframes: [{ t: 0, value: 1 }, { t: 420, value: 1.12, ease: 'easeInOut' }, { t: 900, value: 1, ease: 'easeInOut' }] },
            { property: 'brightness', keyframes: [{ t: 0, value: 0.94 }, { t: 420, value: 1.18 }, { t: 900, value: 1 }] },
        ],
    };
    win.localStorage.setItem(`cyclops:games/default/motion/${clip.id}`, JSON.stringify(clip));
    api.motionLibraryPanel.render();
    check([...doc.querySelector('[data-motion-stored]').options].some((option) => option.value === clip.id),
        'Map discovers a clip saved by the existing Cyclops Motion tool');
    doc.querySelector('[data-motion-stored]').value = clip.id;
    doc.querySelector('[data-motion-action="adopt"]').click();
    check(api.getWorld().motionClips.length === 1 && api.getWorld().motionClips[0].tracks.length === 2,
        'Adopt into Map carries the exact authored clip, not a second animation format');
    check(api.history.undo() && api.getWorld().motionClips.length === 0,
        'Motion adoption participates in Map undo');
    check(api.history.redo() && api.getWorld().motionClips[0].id === clip.id,
        'Motion adoption participates in Map redo');

    const environmentIds = {
        surface: await place('surface-hearth-stone', 360, 300),
        light: await place('light', 360, 235),
        particles: await place('emitter-campfire', 360, 265),
        audio: await place('audio-source-campfire', 380, 265),
    };
    check(Object.values(environmentIds).every((id) => api.getWorld().getEntity(id)),
        'one living environment is authorable through ordinary Surface/Light/Particle/Audio placement');
    api.select(environmentIds.surface);
    const surfaceEnabled = doc.querySelector('[data-manaic-surface-field="enabled"]');
    surfaceEnabled.checked = true; change(surfaceEnabled);
    api.select(environmentIds.light);
    const lightEnabled = doc.querySelector('[data-manaic-light-field="enabled"]');
    lightEnabled.checked = true; change(lightEnabled);
    doc.querySelector('[data-manaic-action="enable-impact"]').click();
    const preview = api.manaicPanel.preview();
    check(preview?.receivers?.filter((receiver) => receiver.accepted).length >= 2,
        'one UI-authored Manaic impulse reaches multiple opted-in existing receivers without bespoke wiring');
    check(api.manaic.getRecentImpulses(49).length <= 48
        && api.manaic.getResponseProvenance(preview.impulse.id).some((receiver) => receiver.accepted),
        'Manaic event → impulse → eligible receiver → accepted response provenance remains available and bounded');

    const authored = api.serializeCurrent();
    authored.sceneId = 'production-authoring-scene';
    authored.sceneDefinition = {
        id: 'production-authoring-scene', label: 'Production Authoring Scene',
        bindings: [{ event: 'mechanism.breathe', cooldownMs: 0, responses: [{ system: 'motion', targetTag: 'mechanical-eye-focus', motionClip: clip.id, slot: 'transient' }] }],
    };
    api.loadMap(structuredClone(authored));
    check(api.getWorld().motionClips[0].id === clip.id
        && [...doc.querySelectorAll('.cyclops-map-scene-panel option')].some((option) => option.value === clip.id),
        'save/reload keeps the adopted clip discoverable by the real Scene authoring dropdown');

    const beforePlay = JSON.stringify(api.serializeCurrent());
    doc.querySelector('#map-header .cyclops-map-btn--play').click();
    await nextFrame(win);
    const fired = api.playMode.scene.triggerEvent('mechanism.breathe');
    await delay(win, 30);
    const runtimeFocus = [...api.playMode.world.allEntities()].find((entity) => entity.tags?.has?.('mechanical-eye-focus'));
    check(fired.fired && api.playMode.presentation.getActiveMotion(runtimeFocus.id, 'transient')?.clip.id === clip.id,
        'the authored Scene runs the adopted Motion clip through the real PLAY presentation owner');
    check(api.playMode.audio && api.playMode.particles && api.playMode.light && api.playMode.reflection && api.playMode.manaic,
        'Audio, Particles, Light, Reflection and Manaic coexist in the production creation');
    check(!JSON.stringify(api.playMode.world).includes('playheadMs') && !beforePlay.includes('playheadMs'),
        'motion playheads and runtime response instances never enter authored MapData');
    doc.querySelector('#map-header .cyclops-map-btn--stop').click();
    await nextFrame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === beforePlay,
        'STOP returns to byte-identical authored composition/environment truth');

    win.localStorage.removeItem(`cyclops:games/default/motion/${clip.id}`);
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
