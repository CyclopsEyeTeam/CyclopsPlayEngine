// DrawPlayer Mark II is intentionally authored through the existing Cyclops
// Motion and Map surfaces. The recipe below drives those real authoring
// commands; it is validation/dev tooling, never a runtime character system.

import { downloadJson } from '../src/map/MapStorage.js';

const resultEl = document.getElementById('result');
const downloadEl = document.getElementById('download');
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
    win.setTimeout(finish, 50);
});
const closeEnough = (a, b, epsilon = 0.0001) => Math.abs(a - b) < epsilon;

const k = (t, value, ease = 'easeInOut') => [t, value, ease];
const track = (property, keyframes) => ({ property, keyframes });
const gaitTimes = [0, 240, 480, 720, 960];
const gait = (values) => gaitTimes.map((time, index) => k(time, values[index]));
const action = (rest, entry, peak, exit = rest) => [k(0, rest), k(180, entry), k(520, peak), k(800, exit)];

// Eighteen ordinary, portable clips: one quiet loop, two five-part gait
// families, two three-part pivot families, and one bounded stop. Forward and
// backward duplication is deliberate evidence for the Mark II pressure audit.
const MARK_II_CLIPS = [
    {
        id: 'drawplayer-mark-ii-idle', duration: 1800, loop: true,
        tracks: [
            track('scale', [k(0, 1), k(900, 1.009), k(1800, 1)]),
            track('brightness', [k(0, 0.99), k(900, 1.035), k(1800, 0.99)]),
        ],
    },
    {
        id: 'drawplayer-mark-ii-walk-forward-core', duration: 960, loop: true,
        tracks: [
            track('offsetY', gait([0, -3, 0, -3, 0])),
            track('rotation', gait([0, -0.024, 0, 0.024, 0])),
            track('scale', gait([1, 1.008, 1, 1.008, 1])),
        ],
    },
    {
        id: 'drawplayer-mark-ii-walk-forward-left-leg', duration: 960, loop: true,
        tracks: [
            track('rotation', gait([0, 0.24, 0, -0.28, 0])),
            track('offsetY', gait([0, -6, 0, 0, 0])),
            track('offsetX', gait([0, -2, 0, 2, 0])),
        ],
    },
    {
        id: 'drawplayer-mark-ii-walk-forward-right-leg', duration: 960, loop: true,
        tracks: [
            track('rotation', gait([0, -0.28, 0, 0.24, 0])),
            track('offsetY', gait([0, 0, 0, -6, 0])),
            track('offsetX', gait([0, 2, 0, -2, 0])),
        ],
    },
    {
        id: 'drawplayer-mark-ii-walk-forward-left-arm', duration: 960, loop: true,
        tracks: [
            track('rotation', gait([0, -0.18, 0, 0.2, 0])),
            track('offsetY', gait([0, 1, 0, -1, 0])),
        ],
    },
    {
        id: 'drawplayer-mark-ii-walk-forward-right-arm', duration: 960, loop: true,
        tracks: [
            track('rotation', gait([0, 0.2, 0, -0.18, 0])),
            track('offsetY', gait([0, -1, 0, 1, 0])),
        ],
    },
    {
        id: 'drawplayer-mark-ii-walk-backward-core', duration: 960, loop: true,
        tracks: [
            track('offsetY', gait([0, 2, 0, 2, 0])),
            track('rotation', gait([0, 0.018, 0, -0.018, 0])),
            track('scale', gait([1, 0.994, 1, 0.994, 1])),
        ],
    },
    {
        id: 'drawplayer-mark-ii-walk-backward-left-leg', duration: 960, loop: true,
        tracks: [
            track('rotation', gait([0, -0.19, 0, 0.22, 0])),
            track('offsetY', gait([0, 0, 0, -4, 0])),
            track('offsetX', gait([0, 1, 0, -1, 0])),
        ],
    },
    {
        id: 'drawplayer-mark-ii-walk-backward-right-leg', duration: 960, loop: true,
        tracks: [
            track('rotation', gait([0, 0.22, 0, -0.19, 0])),
            track('offsetY', gait([0, -4, 0, 0, 0])),
            track('offsetX', gait([0, -1, 0, 1, 0])),
        ],
    },
    {
        id: 'drawplayer-mark-ii-walk-backward-left-arm', duration: 960, loop: true,
        tracks: [
            track('rotation', gait([0, 0.14, 0, -0.16, 0])),
            track('offsetY', gait([0, -1, 0, 1, 0])),
        ],
    },
    {
        id: 'drawplayer-mark-ii-walk-backward-right-arm', duration: 960, loop: true,
        tracks: [
            track('rotation', gait([0, -0.16, 0, 0.14, 0])),
            track('offsetY', gait([0, 1, 0, -1, 0])),
        ],
    },
    {
        id: 'drawplayer-mark-ii-turn-left-core', duration: 800, loop: false,
        tracks: [track('rotation', action(0, -0.05, -0.16)), track('offsetX', action(0, -3, -7))],
    },
    {
        id: 'drawplayer-mark-ii-turn-left-near', duration: 800, loop: false,
        tracks: [track('rotation', action(0, -0.08, -0.22)), track('offsetX', action(0, -2, -5))],
    },
    {
        id: 'drawplayer-mark-ii-turn-left-far', duration: 800, loop: false,
        tracks: [track('rotation', action(0, -0.025, -0.09)), track('offsetX', action(0, 2, 4))],
    },
    {
        id: 'drawplayer-mark-ii-turn-right-core', duration: 800, loop: false,
        tracks: [track('rotation', action(0, 0.05, 0.16)), track('offsetX', action(0, 3, 7))],
    },
    {
        id: 'drawplayer-mark-ii-turn-right-near', duration: 800, loop: false,
        tracks: [track('rotation', action(0, 0.08, 0.22)), track('offsetX', action(0, 2, 5))],
    },
    {
        id: 'drawplayer-mark-ii-turn-right-far', duration: 800, loop: false,
        tracks: [track('rotation', action(0, 0.025, 0.09)), track('offsetX', action(0, -2, -4))],
    },
    {
        id: 'drawplayer-mark-ii-stop', duration: 620, loop: false,
        tracks: [
            track('scale', [k(0, 1), k(150, 1.018), k(380, 0.995), k(620, 1)]),
            track('brightness', [k(0, 1), k(150, 1.065), k(380, 0.985), k(620, 1)]),
            track('offsetY', [k(0, 0), k(150, 2), k(380, -1), k(620, 0)]),
        ],
    },
];

const motion = (targetTag, motionClip) => ({ system: 'motion', targetTag, motionClip });
const MARK_II_BINDINGS = [
    { event: 'drawplayer.idle', responses: [motion('drawplayer-mark-i-part', 'drawplayer-mark-ii-idle')] },
    { event: 'drawplayer.walk-forward', responses: [
        motion('drawplayer-mark-i-core-line', 'drawplayer-mark-ii-walk-forward-core'),
        motion('drawplayer-mark-i-left-leg', 'drawplayer-mark-ii-walk-forward-left-leg'),
        motion('drawplayer-mark-i-right-leg', 'drawplayer-mark-ii-walk-forward-right-leg'),
        motion('drawplayer-mark-i-left-arm', 'drawplayer-mark-ii-walk-forward-left-arm'),
        motion('drawplayer-mark-i-right-arm', 'drawplayer-mark-ii-walk-forward-right-arm'),
    ] },
    { event: 'drawplayer.walk-backward', responses: [
        motion('drawplayer-mark-i-core-line', 'drawplayer-mark-ii-walk-backward-core'),
        motion('drawplayer-mark-i-left-leg', 'drawplayer-mark-ii-walk-backward-left-leg'),
        motion('drawplayer-mark-i-right-leg', 'drawplayer-mark-ii-walk-backward-right-leg'),
        motion('drawplayer-mark-i-left-arm', 'drawplayer-mark-ii-walk-backward-left-arm'),
        motion('drawplayer-mark-i-right-arm', 'drawplayer-mark-ii-walk-backward-right-arm'),
    ] },
    { event: 'drawplayer.turn-left', responses: [
        motion('drawplayer-mark-i-core-line', 'drawplayer-mark-ii-turn-left-core'),
        motion('drawplayer-mark-i-left-arm', 'drawplayer-mark-ii-turn-left-near'),
        motion('drawplayer-mark-i-left-leg', 'drawplayer-mark-ii-turn-left-near'),
        motion('drawplayer-mark-i-right-arm', 'drawplayer-mark-ii-turn-left-far'),
        motion('drawplayer-mark-i-right-leg', 'drawplayer-mark-ii-turn-left-far'),
    ] },
    { event: 'drawplayer.turn-right', responses: [
        motion('drawplayer-mark-i-core-line', 'drawplayer-mark-ii-turn-right-core'),
        motion('drawplayer-mark-i-right-arm', 'drawplayer-mark-ii-turn-right-near'),
        motion('drawplayer-mark-i-right-leg', 'drawplayer-mark-ii-turn-right-near'),
        motion('drawplayer-mark-i-left-arm', 'drawplayer-mark-ii-turn-right-far'),
        motion('drawplayer-mark-i-left-leg', 'drawplayer-mark-ii-turn-right-far'),
    ] },
    { event: 'drawplayer.stop', responses: [motion('drawplayer-mark-i-part', 'drawplayer-mark-ii-stop')] },
];

const createdMotionKeys = MARK_II_CLIPS.map((clip) => `cyclops:games/default/motion/${clip.id}`);

async function bootFrame(src, ready) {
    const iframe = document.createElement('iframe');
    iframe.src = src;
    document.body.appendChild(iframe);
    await new Promise((resolve, reject) => {
        iframe.addEventListener('load', resolve, { once: true });
        setTimeout(() => reject(new Error(`${src} did not load`)), 5000);
    });
    for (let i = 0; i < 100 && !ready(iframe.contentWindow); i++) await delay(iframe.contentWindow, 20);
    return iframe;
}

function authorClip(api, definition) {
    api.createNew({ id: definition.id, duration: definition.duration, loop: definition.loop, previewAssetId: null });
    for (const authoredTrack of definition.tracks) {
        api.addTrack(authoredTrack.property);
        for (const [t, value, ease] of authoredTrack.keyframes) api.addKeyframe(authoredTrack.property, t, value, ease);
    }
    api.saveToLocalStorage();
    return structuredClone(api.getClip());
}

function change(control, value, eventName = 'change') {
    control.value = String(value);
    control.dispatchEvent(new Event(eventName, { bubbles: true }));
    if (eventName === 'change') control.blur();
}

function buttonByText(doc, selector, text) {
    return [...doc.querySelectorAll(selector)].find((button) => button.textContent.trim() === text);
}

function selectEvent(doc, event) {
    const select = doc.querySelector('[data-scene-preview-control]');
    change(select, event);
}

function addSceneEventThroughPanel(doc, binding) {
    selectEvent(doc, '__new_event__');
    const draft = doc.querySelector('.cyclops-map-scene-panel input[type="text"]');
    change(draft, binding.event, 'input');
    buttonByText(doc, '.cyclops-map-scene-panel button', 'Create').click();
    for (const response of binding.responses) {
        buttonByText(doc, '.cyclops-map-scene-panel button', '+ Add Response').click();
        let rows = doc.querySelectorAll('.cyclops-map-scene-panel__response');
        let row = rows[rows.length - 1];
        change(row.querySelector('select'), 'motion');
        rows = doc.querySelectorAll('.cyclops-map-scene-panel__response');
        row = rows[rows.length - 1];
        change(row.querySelectorAll('select')[1], response.motionClip);
        rows = doc.querySelectorAll('.cyclops-map-scene-panel__response');
        row = rows[rows.length - 1];
        const targetFields = row.querySelectorAll('input[type="text"]');
        change(targetFields[1], response.targetTag);
    }
}

function normalizedAuthoringShape(map) {
    const clone = structuredClone(map);
    // Move Network v1 is a later authored layer over this unchanged Mark II
    // body/performance proof; exclude it from this milestone's exact
    // reconstruction comparison.
    delete clone.moveNetworkDefinition;
    for (const clip of clone.motionClips ?? []) {
        for (const authoredTrack of clip.tracks ?? []) {
            for (const keyframe of authoredTrack.keyframes ?? []) delete keyframe.id;
        }
    }
    return clone;
}

async function createMarkIIThroughAuthoring() {
    const motionFrame = await bootFrame(`../motion.html?drawplayer-mark-ii-authoring=${Date.now()}`, (win) => !!win.__cyclopsMotion);
    const motionApi = motionFrame.contentWindow.__cyclopsMotion;
    const authoredClips = MARK_II_CLIPS.map((definition) => authorClip(motionApi, definition));
    check(authoredClips.length === 18 && authoredClips.every((clip) => clip.tracks.length > 0),
        'eighteen Mark II clips are created and saved through the real Cyclops Motion authoring model');
    check(motionApi.history.canUndo && motionApi.observation.getRecent(99).length <= 24,
        'Motion authoring uses existing undo and bounded semantic inspection rather than a character editor');
    motionFrame.remove();

    const mapFrame = await bootFrame(`../map.html?drawplayer-mark-ii-authoring=${Date.now()}`, (win) => !!win.__cyclopsMap);
    const win = mapFrame.contentWindow;
    const doc = mapFrame.contentDocument;
    const api = win.__cyclopsMap;
    const original = api.serializeCurrent();
    const markI = await fetch('../src/content/seed/drawplayer-mark-i.map.json').then((response) => response.json());
    api.loadMap(structuredClone(markI));

    for (const definition of MARK_II_CLIPS) {
        api.motionLibraryPanel.render();
        const select = doc.querySelector('[data-motion-stored]');
        change(select, definition.id);
        doc.querySelector('[data-motion-action="adopt"]').click();
    }
    check(api.getWorld().motionClips.length === 40,
        'Map adopts all eighteen Motion-authored clips beside Mark I\'s twenty-two portable clips');
    check(api.history.canUndo && doc.querySelector('[data-motion-status]').textContent.includes('now travels with this Map'),
        'every adoption travels through existing Map history and the visible Motion library seam');

    for (const binding of MARK_II_BINDINGS) addSceneEventThroughPanel(doc, binding);
    const authored = api.serializeCurrent();
    const events = authored.sceneDefinition.bindings.map((binding) => binding.event);
    check(MARK_II_BINDINGS.every((binding) => events.includes(binding.event)) && authored.sceneDefinition.bindings.length === 14,
        'the real Map Scene form adds the six Mark II semantic movements to the existing performance set');
    check(authored.sceneDefinition.bindings.every((binding) => binding.responses.every((response) =>
        ['motion', 'manaic'].includes(response.system) && !('script' in response))),
    'Scene remains plain authored response data with no character controller or Move Network');

    api.saveToLocalStorage();
    window.__drawplayerMarkII = { map: authored, frame: mapFrame, original };
    downloadEl.hidden = false;
    downloadEl.addEventListener('click', () => downloadJson(authored, 'drawplayer-mark-ii.map.json'), { once: true });
    return { mapFrame, win, doc, api, authored, original };
}

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const originalMotion = new Map(createdMotionKeys.map((key) => [key, localStorage.getItem(key)]));
    const created = await createMarkIIThroughAuthoring();
    const { mapFrame, win, doc, api, authored, original } = created;

    let checkedIn = null;
    try {
        const response = await fetch('../src/content/seed/drawplayer-mark-ii.map.json');
        if (response.ok) checkedIn = await response.json();
    } catch (_) { /* bootstrap authoring run intentionally precedes the durable file */ }
    if (checkedIn) {
        check(JSON.stringify(normalizedAuthoringShape(authored)) === JSON.stringify(normalizedAuthoringShape(checkedIn)),
            'checked-in Mark II MapData is exactly reproducible through Motion authoring, Map adoption and Scene authoring');
        api.loadMap(structuredClone(checkedIn));
    }

    const world = api.getWorld();
    const scene = world.sceneDefinition;
    const instance = world.compounds.find((entry) => entry.id === 'drawplayer-mark-i-1');
    const markIIClips = world.motionClips.filter((clip) => clip.id.startsWith('drawplayer-mark-ii-'));
    check(instance?.childIds.length === 18 && instance.childIds.every((id) => world.getEntity(id)),
        'Mark II evolves the real reusable Mark I mechanical body instead of creating an unrelated humanoid');
    check(markIIClips.length === 18 && markIIClips.filter((clip) => clip.loop).length === 11,
        'Mark II carries eleven sustained locomotion/idle loops and seven bounded turn/stop clips');
    check(markIIClips.every((clip) => clip.tracks.every((authoredTrack) =>
        authoredTrack.keyframes[0].value === authoredTrack.keyframes.at(-1).value)),
    'every repeated gait loops continuously and every bounded move exits to its authored base value');
    check(markIIClips.every((clip) => !JSON.stringify(clip).includes('function')),
        'all Mark II performance remains portable Motion data rather than executable character logic');

    const expected = ['drawplayer.idle', 'drawplayer.walk-forward', 'drawplayer.walk-backward',
        'drawplayer.turn-left', 'drawplayer.turn-right', 'drawplayer.stop'];
    check(expected.every((event) => scene.bindings.some((binding) => binding.event === event)),
        'Scene exposes the complete new sustained locomotion and interruption vocabulary');
    check(MARK_II_BINDINGS.flatMap((binding) => binding.responses).every((response) =>
        world.entitiesWithTag(response.targetTag).length > 0 && world.motionClips.some((clip) => clip.id === response.motionClip)),
    'every Mark II response resolves to ordinary body parts and a real portable Motion clip');

    for (const id of ['drawplayer-mark-i-left-upper-leg-1', 'drawplayer-mark-i-core-1', 'drawplayer-mark-i-right-upper-arm-1']) {
        api.select(id);
        check(doc.querySelector('.cyclops-map-inspector').textContent.includes(id),
            `character-as-editor selects ${world.getEntity(id).components.drawplayer.role} as an ordinary authored part`);
    }
    api.select('drawplayer-mark-i-left-upper-leg-1');
    const selectedPart = world.getEntity('drawplayer-mark-i-left-upper-leg-1');
    const xControl = doc.querySelector('.cyclops-map-inspector input[type="number"]');
    const originalX = selectedPart.position.x;
    change(xControl, originalX + 3);
    check(api.history.undo() && closeEnough(selectedPart.position.x, originalX),
        'a real body-part authoring edit uses existing compound-aware Map undo');
    check(api.history.redo() && closeEnough(selectedPart.position.x, originalX + 3),
        'the same body-part authoring edit uses existing Map redo');
    api.history.undo();

    const saved = api.serializeCurrent();
    const savedBytes = JSON.stringify(saved);
    api.loadMap(JSON.parse(savedBytes));
    check(JSON.stringify(api.serializeCurrent()) === savedBytes,
        'save and reload preserve the complete Mark II creation byte-for-byte');

    const beforePlay = JSON.stringify(api.serializeCurrent());
    doc.querySelector('#map-header .cyclops-map-btn--play').click();
    await frame(win);
    const play = api.playMode;
    const fire = (event) => {
        play.scene.update(win.performance.now());
        return play.scene.triggerEvent(event);
    };
    const active = (id) => play.presentation.getActiveMotion(id, 'transient')?.clip.id;
    const coreId = 'drawplayer-mark-i-core-1';
    const leftLegId = 'drawplayer-mark-i-left-upper-leg-1';
    const rightLegId = 'drawplayer-mark-i-right-upper-leg-1';
    const rightHandId = 'drawplayer-mark-i-right-hand-1';

    check(fire('drawplayer.idle').fired && active(coreId) === 'drawplayer-mark-ii-idle',
        'IDLE starts one restrained repeated mechanical presence through Scene -> Motion');
    check(fire('drawplayer.walk-forward').fired
        && active(coreId) === 'drawplayer-mark-ii-walk-forward-core'
        && active(leftLegId) === 'drawplayer-mark-ii-walk-forward-left-leg'
        && active(rightLegId) === 'drawplayer-mark-ii-walk-forward-right-leg',
    'WALK FORWARD coordinates torso counter-motion, alternating legs and arm swing');
    const forwardStart = play.presentation._motion.get(leftLegId).transient.startedAt;
    const forwardClip = play.presentation._motion.get(leftLegId).transient.clip;
    const firstStride = play.presentation.getState(play.world.getEntity(leftLegId), forwardStart + 240);
    const oppositeStride = play.presentation.getState(play.world.getEntity(leftLegId), forwardStart + 720);
    check(forwardClip.loop && firstStride.rotation > 0.2 && oppositeStride.rotation < -0.24,
        'one gait remains active across alternating phases instead of resetting after one step');
    check(play.presentation.getActiveMotion(leftLegId, 'transient')?.clip.loop,
        'repeated locomotion stays bounded to one replaceable Motion slot per part');

    check(fire('drawplayer.stop').fired && active(coreId) === 'drawplayer-mark-ii-stop'
        && active(leftLegId) === 'drawplayer-mark-ii-stop',
    'WALK -> STOP replaces every live gait part with one bounded settle');
    check(fire('drawplayer.walk-backward').fired
        && active(coreId) === 'drawplayer-mark-ii-walk-backward-core'
        && active(rightLegId) === 'drawplayer-mark-ii-walk-backward-right-leg',
    'WALK BACKWARD uses a distinct restrained reverse-weight gait');
    check(fire('drawplayer.walk-forward').fired && fire('drawplayer.walk-backward').fired
        && active(leftLegId) === 'drawplayer-mark-ii-walk-backward-left-leg',
    'mid-gait reverse direction is deterministic latest-request-wins');

    check(fire('drawplayer.walk-forward').fired && fire('drawplayer.turn-left').fired
        && active(coreId) === 'drawplayer-mark-ii-turn-left-core'
        && active(leftLegId) === 'drawplayer-mark-ii-turn-left-near',
    'WALK FORWARD -> TURN LEFT replaces the whole body with a readable bounded pivot');
    check(fire('drawplayer.walk-forward').fired && active(coreId) === 'drawplayer-mark-ii-walk-forward-core',
        'continuing after a turn is an explicit existing Scene event, not hidden character state');
    check(fire('drawplayer.turn-right').fired && active(coreId) === 'drawplayer-mark-ii-turn-right-core'
        && active(rightLegId) === 'drawplayer-mark-ii-turn-right-near',
    'TURN RIGHT mirrors the pivot while preserving independent ordinary parts');

    check(fire('drawplayer.step-left').fired && active(leftLegId) === 'drawplayer-mark-i-step-left-left-leg',
        'STEP LEFT remains compatible with the evolved body through the existing Mark I move');
    check(fire('drawplayer.walk-forward').fired && active(leftLegId) === 'drawplayer-mark-ii-walk-forward-left-leg',
        'STEP LEFT -> WALK FORWARD is a clean explicit replacement');
    check(fire('drawplayer.crouch').fired && active(leftLegId) === 'drawplayer-mark-i-crouch-left-upper',
        'CROUCH interrupts locomotion without a character controller');
    check(fire('drawplayer.walk-forward').fired && active(leftLegId) === 'drawplayer-mark-ii-walk-forward-left-leg',
        'CROUCH -> STAND -> WALK is authored as the crouch exit followed by a genuine walk request');

    check(fire('drawplayer.reach').fired && active(rightHandId) === 'drawplayer-mark-i-reach-right-hand'
        && active(leftLegId) === 'drawplayer-mark-ii-walk-forward-left-leg',
    'WALK -> REACH keeps the walking legs while the existing upper-body reach takes authority');
    check(fire('drawplayer.crouch').fired && active(rightHandId) === 'drawplayer-mark-i-crouch-upper'
        && active(leftLegId) === 'drawplayer-mark-i-crouch-left-upper',
    'WALK -> CROUCH replaces upper and lower body deterministically as one mechanical action');
    check(fire('drawplayer.step-right').fired && active(leftLegId) === 'drawplayer-mark-i-step-right-left-leg',
        'CROUCH -> STEP replaces the moving groups without accumulating abandoned clips');
    check(fire('drawplayer.attention').fired && active(coreId) === 'drawplayer-mark-i-attention-body',
        'movement -> semantic ATTENTION remains a normal Scene-conducted interruption');

    const repeated = ['drawplayer.walk-forward', 'drawplayer.stop', 'drawplayer.walk-backward', 'drawplayer.stop',
        'drawplayer.walk-forward', 'drawplayer.reach', 'drawplayer.crouch', 'drawplayer.step-left',
        'drawplayer.turn-right', 'drawplayer.walk-forward', 'drawplayer.stop'];
    check(repeated.map(fire).every((result) => result.fired) && active(coreId) === 'drawplayer-mark-ii-stop',
        'aggressive mixed interruption resolves to the final requested STOP with no event queue');
    check([...play.presentation._motion.keys()].filter((id) => id.startsWith('drawplayer-mark-i-')).length <= instance.childIds.length,
        'rapid interruption retains at most one bounded transient slot per ordinary body part');
    check(play.scene.getRecentEvents(99).length <= 24 && play.observation.getRecent(99).length <= 24,
        'movement and interruption provenance histories remain bounded');

    const leftFall = fire('drawplayer.footfall-left');
    const leftImpulse = play.manaic.getLastImpulse();
    play.manaic.update(leftImpulse.impulse.createdAt + 1000);
    const rightFall = fire('drawplayer.footfall-right');
    const rightImpulse = play.manaic.getLastImpulse();
    play.manaic.update(rightImpulse.impulse.createdAt + 1000);
    check(leftFall.fired && rightFall.fired
        && leftImpulse.impulse.sourceEvent.sourceId === 'drawplayer-mark-i-left-foot-1'
        && rightImpulse.impulse.sourceEvent.sourceId === 'drawplayer-mark-i-right-foot-1',
    'repeated footfalls alternate genuine left/right source identity through Scene -> Manaic');
    check(leftImpulse.receivers.some((receiver) => receiver.accepted && receiver.domain === 'particles')
        && rightImpulse.receivers.some((receiver) => receiver.accepted && receiver.domain === 'surface'),
    'each footfall reaches the existing restrained Particle/Surface/Light environment independently');
    check(play.manaic.getResponseProvenance(rightImpulse.impulse.id).some((entry) =>
        entry.accepted && entry.path.includes('drawplayer.footfall-right')),
    'footfall inspection preserves semantic event -> impulse -> receiver provenance');

    check(!beforePlay.includes('playheadMs') && !beforePlay.includes('sourceEvent')
        && !beforePlay.includes('activePropagation') && !beforePlay.includes('currentPose'),
    'no gait playhead, interruption state, current pose or Manaic runtime enters authored MapData');
    const oldScene = play.scene;
    const oldManaic = play.manaic;
    doc.querySelector('#map-header .cyclops-map-btn--stop').click();
    await frame(win);
    check(!play.active && JSON.stringify(api.serializeCurrent()) === beforePlay,
        'STOP restores byte-identical authored Mark II truth after locomotion and interruption');
    check(oldScene.getRecentEvents().length === 0 && oldManaic.getRecentImpulses().length === 0,
        'STOP discards all transient movement and environmental-response history');
    doc.querySelector('#map-header .cyclops-map-btn--play').click();
    await frame(win);
    const freshBodyClips = [...api.playMode.presentation._motion.entries()]
        .filter(([id]) => id.startsWith('drawplayer-mark-i-'))
        .flatMap(([, slots]) => Object.values(slots).map((entry) => entry.clip.id));
    check(api.playMode.manaic.getRecentImpulses().length === 0
        && (api.playMode.moveNetwork
            ? api.playMode.moveNetwork.currentMoveId === 'idle'
                && api.playMode.moveNetwork.routeState === null
                && freshBodyClips.every((id) => id === 'drawplayer-mark-ii-idle')
            : api.playMode.scene.getRecentEvents().length === 0 && freshBodyClips.length === 0),
    'fresh PLAY begins at authored IDLE (when networked) with no stale gait, interruption, route or footfall state');
    doc.querySelector('#map-header .cyclops-map-btn--stop').click();
    await frame(win);

    // The pressure decision is evidence, not runtime architecture: 18 new
    // clips duplicate 113 keyframes, but current Scene still communicates
    // the complete useful vocabulary and every tested transition remains
    // deterministic. Visual review classifies interruption quality in the
    // handoff/ledger; this suite proves only what code can prove.
    const authoredKeyframes = markIIClips.reduce((sum, clip) => sum
        + clip.tracks.reduce((clipSum, authoredTrack) => clipSum + authoredTrack.keyframes.length, 0), 0);
    check(authoredKeyframes === 196,
        'Mark II measures 196 new authored keyframes instead of hiding its coordination cost');
    check(world.motionClips.length === 40 && scene.bindings.length === 14,
        'the final creation cost is explicit: 40 total clips and 14 semantic Scene bindings');

    if (!persist) {
        api.loadMap(original);
        for (const [key, value] of originalMotion) {
            if (value == null) localStorage.removeItem(key);
            else localStorage.setItem(key, value);
        }
        mapFrame.remove();
    } else {
        api.loadMap(structuredClone(checkedIn ?? authored));
        api.saveToLocalStorage();
        api.select('drawplayer-mark-i-left-upper-leg-1');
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
