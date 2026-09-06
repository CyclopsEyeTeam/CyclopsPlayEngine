// Dependency-free end-to-end regression over the real Cyclops Map page.
// Proves that an Audio Source is registry-discovered, Inspector-authored,
// JSON-round-tripped, and performed by the real AudioSystem during PLAY.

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

async function run() {
    const frame = document.createElement('iframe');
    frame.src = '../map.html?validation=audio-map-authoring-v2';
    document.body.appendChild(frame);
    await new Promise((resolve, reject) => {
        frame.addEventListener('load', resolve, { once: true });
        setTimeout(() => reject(new Error('map.html did not load')), 5000);
    });

    const win = frame.contentWindow;
    const doc = frame.contentDocument;
    const api = win.__cyclopsMap;
    const original = api.serializeCurrent();
    const sourceId = 'audio-source-validation-1';
    const authored = JSON.parse(JSON.stringify(original));
    authored.entities.push({
        definition: 'audio-source-campfire',
        id: sourceId,
        position: { x: 176, y: 144 },
        initialState: 'ON',
        params: { definitionId: 'campfire-crackle', gain: 0.8 },
    });
    api.loadMap(authored);
    await nextFrame(win);

    check([...doc.querySelectorAll('#map-palette button')].some((button) => button.textContent === 'Campfire Audio Source'),
        'Audio Source is discovered by the existing ContentRegistry palette');

    api.select(sourceId);
    const inspector = doc.getElementById('map-inspector');
    const definitionSelect = inspector.querySelector('[data-audio-source-field="definitionId"]');
    const gainInput = inspector.querySelector('[data-audio-source-field="gain"]');
    check(definitionSelect?.value === 'campfire-crackle' && [...definitionSelect.options].some((option) => option.value === 'campfire-crackle'),
        'Inspector discovers a registered looping AudioDefinition');
    check(gainInput?.value === '0.8', 'Inspector shows the authored instance gain');

    gainInput.value = '0.63';
    gainInput.dispatchEvent(new Event('change', { bubbles: true }));
    gainInput.blur();
    const undoWorked = api.history.undo() && api.getWorld().getEntity(sourceId).components.audioSource.gain === 0.8;
    const redoWorked = api.history.redo() && api.getWorld().getEntity(sourceId).components.audioSource.gain === 0.63;
    const saved = api.serializeCurrent();
    const savedSource = saved.entities.find((entry) => entry.id === sourceId);
    check(undoWorked && redoWorked && savedSource?.params?.gain === 0.63 && savedSource.params.definitionId === 'campfire-crackle',
        'Inspector edit uses existing undo/redo and serializes the restored value');

    api.loadMap(JSON.parse(JSON.stringify(saved)));
    const reloadedSource = api.getWorld().getEntity(sourceId);
    check(reloadedSource?.components.audioSource.gain === 0.63 && reloadedSource.state === 'ON',
        'Audio Source survives JSON save and reload with non-default authored data');

    const beforePlay = JSON.stringify(api.serializeCurrent());
    doc.querySelector('#map-header .cyclops-map-btn--play').click();
    await nextFrame(win);
    await nextFrame(win);
    const voice = api.playMode.audio.getVoiceProvenance().find((record) => record.positionEntityId === sourceId);
    check(voice?.definitionId === 'campfire-crackle' && voice.positionEntity === api.playMode.world.getEntity(sourceId),
        'PLAY starts the authored loop against the real runtime Entity');
    check(voice?.gainScale === 0.63, 'PLAY uses the authored instance gain');

    doc.querySelector('#map-header .cyclops-map-btn--stop').click();
    await nextFrame(win);
    check(JSON.stringify(api.serializeCurrent()) === beforePlay,
        'STOP restores byte-identical authored Audio Source truth');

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
