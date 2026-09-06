// Dependency-free regression for the real Cyclops Map page.
//
// This deliberately drives map.html's visible controls in a same-origin
// iframe. It does not instantiate ScenePanel in isolation or mock the DOM:
// the actual composition root, PlayMode, and SceneSystem all run.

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

function change(select, value) {
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
}

async function run() {
    const frame = document.createElement('iframe');
    frame.src = '../map.html?validation=integrity-scene-panel-v3';
    document.body.appendChild(frame);
    await new Promise((resolve, reject) => {
        frame.addEventListener('load', resolve, { once: true });
        setTimeout(() => reject(new Error('map.html did not load')), 5000);
    });

    const win = frame.contentWindow;
    const doc = frame.contentDocument;
    const panel = doc.getElementById('map-scene-panel');
    const sceneSelect = panel.querySelector('select');
    const originalSceneId = sceneSelect.value;

    if (sceneSelect.value !== 'living-scene-01') {
        change(sceneSelect, 'living-scene-01');
        await nextFrame(win);
    }

    const referenceWarnings = [...panel.querySelectorAll('.cyclops-map-scene-panel__reference-warnings li')]
        .map((item) => item.textContent);
    check(referenceWarnings.length === 4,
        'the Scene panel reports every unresolved Living Scene map reference before PLAY');
    check(referenceWarnings.some((warning) => warning.includes('reactsToWind')),
        'an unresolved response target tag is visible to the author');

    doc.querySelector('#map-header .cyclops-map-btn--play').click();
    await nextFrame(win);

    const trigger = panel.querySelector('[data-scene-trigger]');
    const authoringControls = [...panel.querySelectorAll('input, select, button')]
        .filter((control) => !control.dataset.sceneTrigger && !control.dataset.scenePreviewControl);
    const eventPreviewControl = panel.querySelector('[data-scene-preview-control]');

    check(doc.querySelector('#map-header .cyclops-map-btn--stop') !== null,
        'PLAY starts the real PlayMode');
    check(authoringControls.length > 0 && authoringControls.every((control) => control.disabled)
        && eventPreviewControl && !eventPreviewControl.disabled,
    'authored Scene controls stay disabled while the transient event preview chooser remains live during PLAY');
    check(trigger !== null && !trigger.disabled,
        'the live Scene trigger remains enabled during PLAY');

    trigger?.click();
    await nextFrame(win);
    check(panel.querySelector('.cyclops-map-scene-panel__result')?.textContent.includes('"fired":true'),
        'the enabled trigger fires the real running Scene');

    doc.querySelector('#map-header .cyclops-map-btn--stop').click();
    await nextFrame(win);

    const stoppedAuthoringControls = [...panel.querySelectorAll('input, select, button')]
        .filter((control) => !control.dataset.sceneTrigger);
    check(stoppedAuthoringControls.length > 0 && stoppedAuthoringControls.every((control) => !control.disabled),
        'Scene authoring controls are restored after STOP');
    check(panel.querySelector('[data-scene-trigger]')?.disabled === true,
        'the live trigger is disabled again after STOP');

    // Restore this iframe's unsaved editor state before discarding it.
    const restoredSceneSelect = panel.querySelector('select');
    if (restoredSceneSelect.value !== originalSceneId) change(restoredSceneSelect, originalSceneId);
    // Leave the hidden iframe in place until this short-lived validation
    // page closes. Removing a live app frame here creates observer noise in
    // browser tooling even though Cyclops itself has stopped cleanly.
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
