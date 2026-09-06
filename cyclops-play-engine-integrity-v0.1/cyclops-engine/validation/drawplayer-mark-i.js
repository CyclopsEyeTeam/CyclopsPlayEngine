// DrawPlayer Mark I is a creation proof, not a character framework. This
// suite exercises the checked-in creation through the real Map -> PLAY path
// and focuses only on the two small general seams the character actually
// earned: Scene -> Manaic dispatch and live multi-event performance preview.

const resultEl = document.getElementById('result');
const lines = [];
let checks = 0;
let failures = 0;
const check = (condition, message) => {
    checks++;
    lines.push(`${condition ? '[PASS]' : '[FAIL]'} ${message}`);
    if (!condition) failures++;
};
const frame = (win) => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    win.requestAnimationFrame(finish);
    win.setTimeout(finish, 50);
});
const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
const closeEnough = (a, b) => Math.abs(a - b) < 0.0001;

function pointer(win, target, type, point) {
    const rect = target.getBoundingClientRect();
    target.dispatchEvent(new win.MouseEvent(type, {
        clientX: rect.left + point.x,
        clientY: rect.top + point.y,
        button: 0,
        bubbles: true,
    }));
}

function change(control, value) {
    control.value = String(value);
    control.dispatchEvent(new Event('change', { bubbles: true }));
    control.blur();
}

async function run() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?validation=drawplayer-mark-i-v1-${Date.now()}`;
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
    const authored = await fetch('../src/content/seed/drawplayer-mark-i.map.json').then((response) => response.json());
    api.loadMap(JSON.parse(JSON.stringify(authored)));
    api.setSnap(false);

    const world = api.getWorld();
    const instance = world.compounds.find((entry) => entry.id === 'drawplayer-mark-i-1');
    const definition = world.compoundDefinitions.find((entry) => entry.id === 'drawplayer-mark-i');
    const parts = instance.childIds.map((id) => world.getEntity(id));
    const roles = parts.map((entity) => entity.components.drawplayer?.role);
    const expectedRoles = [
        'core', 'chest', 'pelvis', 'head', 'face',
        'left-upper-arm', 'left-lower-arm', 'left-hand',
        'right-upper-arm', 'right-lower-arm', 'right-hand',
        'left-upper-leg', 'left-lower-leg', 'left-foot',
        'right-upper-leg', 'right-lower-leg', 'right-foot', 'heart-light',
    ];

    check(authored.formatVersion === 1 && authored.sceneId === 'drawplayer-mark-i-performance',
        'Mark I is checked-in ordinary MapData with one authored performance Scene');
    check(definition?.children.length === 18 && instance?.childIds.length === 18 && parts.every(Boolean),
        'one disciplined reusable composition arranges 18 ordinary body-part entities');
    check(expectedRoles.every((role) => roles.includes(role)) && new Set(roles).size === expectedRoles.length,
        'torso, head, paired articulated limbs, hands, feet and heart each retain explicit identity');
    check(parts.every((entity) => entity.components.drawplayer?.assetId === 'drawplayer-mark-i'
        && entity.components.drawplayer?.assemblyId === instance.id),
        'every part remains an inspectable ordinary entity associated with one assembly');
    check(definition.children.every((child, index) => closeEnough(parts[index].position.x - instance.anchor.x, child.offset.x)
        && closeEnough(parts[index].position.y - instance.anchor.y, child.offset.y)),
        'authored local offsets exactly reproduce the connected mechanical silhouette');
    check(definition.children.every((child) => child.definition.startsWith('drawplayer-mark-i-')),
        'the reusable arrangement contains no nested compound or opaque character blob');
    check(api.getCompoundDefinitions().some((entry) => entry.id === definition.id)
        && [...doc.querySelectorAll('[data-definition-id]')].some((button) => button.dataset.definitionId === definition.id),
        'the saved Mark I composition is reusable through the existing Map palette');

    const core = world.getEntity('drawplayer-mark-i-core-1');
    const heart = world.getEntity('drawplayer-mark-i-heart-light-1');
    check(typeof core.components.renderable.color === 'object' && core.components.renderable.color.base === 'gray'
        && core.components.renderable.color.influence,
        'machined construction preserves structured Infinite Colour instead of flattened RGB');
    check(core.components.surface?.definitionId === 'drawplayer-mark-i-core-surface'
        && core.components.surface.reflectivity === 0.36 && core.components.surface.roughness === 0.48,
        'the core carries restrained authored Surface/Reflection identity');
    check(heart.components.light?.type === 'point' && heart.components.light.intensity === 0.48,
        'the local heart remains an ordinary restrained Point Light owned by LightSystem');

    const environment = {
        surface: world.getEntity('surface-hearth-stone-1'),
        light: world.getEntity('light-1'),
        particles: world.getEntity('emitter-campfire-1'),
    };
    check(Object.values(environment).every(Boolean) && Object.values(environment).every((entity) => !instance.childIds.includes(entity.id)),
        'stage Surface, Light and Particles remain independent world entities outside the character');
    check(environment.surface.components.manaicSurfaceResponse?.enabled
        && environment.light.components.manaicLightResponse?.enabled,
        'the two restrained environmental receivers opt in through their existing domain components');

    const clips = new Map(world.motionClips.map((clip) => [clip.id, clip]));
    check(clips.size === 22 && world.motionClips.every((clip) => clip.duration > 0 && clip.tracks.length > 0),
        'Mark I carries 22 portable existing-format Motion clips in MapData');
    const actionClips = world.motionClips.filter((clip) => clip.id !== 'drawplayer-mark-i-neutral');
    check(actionClips.every((clip) => clip.tracks.every((track) => track.keyframes.map((keyframe) => keyframe.t).join(',') === '0,220,610,1050')),
        'every authored move exposes a consistent ENTRY / ACTION / EXIT cadence');
    check(actionClips.every((clip) => clip.tracks.every((track) => track.keyframes[0].value === track.keyframes.at(-1).value)),
        'each move exits to authored neutral values without destructive World mutation');
    check(world.motionClips.every((clip) => !JSON.stringify(clip).includes('function')),
        'all movement is plain portable authoring data rather than character code');

    const scene = world.sceneDefinition;
    const expectedEvents = [
        'drawplayer.neutral', 'drawplayer.attention', 'drawplayer.step-left', 'drawplayer.step-right',
        'drawplayer.reach', 'drawplayer.crouch', 'drawplayer.footfall-left', 'drawplayer.footfall-right',
    ];
    check(scene?.bindings.length === 8 && expectedEvents.every((event) => scene.bindings.some((binding) => binding.event === event)),
        'Scene authors the complete pose/move/footfall semantic vocabulary');
    check(scene.bindings.slice(0, 6).every((binding) => binding.responses.every((response) => response.system === 'motion' && response.slot === 'transient')),
        'Scene conducts while existing Motion remains the sole body-performance owner');
    check(scene.bindings.slice(0, 6).flatMap((binding) => binding.responses).every((response) =>
        world.entitiesWithTag(response.targetTag).length > 0 && clips.has(response.motionClip)),
    'every authored target tag resolves to real body parts and a real portable clip');
    check(scene.bindings.slice(6).every((binding) => binding.responses.length === 1
        && binding.responses[0].system === 'manaic' && binding.responses[0].effect === 'drawplayer-footfall-v1'),
    'both feet share exactly one restrained Scene -> Manaic environmental interaction');
    check([...doc.querySelectorAll('.cyclops-map-scene-panel option')].some((option) => option.textContent === 'Manaic Impulse'),
        'the real Scene authoring UI exposes the earned general Manaic response seam');

    api.select('drawplayer-mark-i-right-upper-arm-1');
    check(doc.querySelector('.cyclops-map-inspector').textContent.includes('drawplayer-mark-i (18 children)')
        && doc.querySelector('.cyclops-map-inspector').textContent.includes('drawplayer'),
        'selecting a limb exposes genuine child identity inside the whole composition');
    const beforeMove = instance.childIds.map((id) => ({ ...world.getEntity(id).position }));
    const beforeAnchor = { ...instance.anchor };
    const hand = world.getEntity('drawplayer-mark-i-left-hand-1');
    const handScreen = api.camera.worldToScreen(hand.position.x, hand.position.y);
    const canvas = doc.getElementById('map-canvas');
    api.setTool('select');
    pointer(win, canvas, 'mousedown', handScreen);
    pointer(win, canvas, 'mousemove', { x: handScreen.x + 14, y: handScreen.y + 9 });
    win.dispatchEvent(new win.MouseEvent('mouseup', {
        clientX: canvas.getBoundingClientRect().left + handScreen.x + 14,
        clientY: canvas.getBoundingClientRect().top + handScreen.y + 9,
        button: 0,
        bubbles: true,
    }));
    check(closeEnough(instance.anchor.x, beforeAnchor.x + 14) && closeEnough(instance.anchor.y, beforeAnchor.y + 9)
        && instance.childIds.every((id, index) => closeEnough(world.getEntity(id).position.x, beforeMove[index].x + 14)
            && closeEnough(world.getEntity(id).position.y, beforeMove[index].y + 9)),
    'dragging one selected part translates the complete authored character as one mechanism');
    check(api.history.undo() && closeEnough(instance.anchor.x, beforeAnchor.x)
        && instance.childIds.every((id, index) => closeEnough(world.getEntity(id).position.x, beforeMove[index].x)),
    'whole-character movement participates in existing undo');
    check(api.history.redo() && closeEnough(instance.anchor.x, beforeAnchor.x + 14),
        'whole-character movement participates in existing redo');

    api.select(core.id);
    const reflectivity = doc.querySelector('[data-surface-field="reflectivity"]');
    change(reflectivity, 0.41);
    check(core.components.surface.reflectivity === 0.41,
        'a genuine body part remains directly editable through the existing generic Inspector');
    check(api.history.undo() && core.components.surface.reflectivity === 0.36,
        'body-part property authoring participates in existing undo');
    check(api.history.redo() && core.components.surface.reflectivity === 0.41,
        'body-part property authoring participates in existing redo');

    const saved = api.serializeCurrent();
    const savedBytes = JSON.stringify(saved);
    api.loadMap(JSON.parse(savedBytes));
    check(JSON.stringify(api.serializeCurrent()) === savedBytes,
        'save -> reload preserves the complete reusable character, movements, Scene and environment byte-for-byte');
    api.select('drawplayer-mark-i-right-lower-arm-1');
    check(doc.querySelector('.cyclops-map-inspector').textContent.includes('drawplayer-mark-i-right-lower-arm'),
        'character-as-editor probe reaches a chosen moving part without a character-specific selection mode');

    const beforePlay = JSON.stringify(api.serializeCurrent());
    doc.querySelector('#map-header .cyclops-map-btn--play').click();
    await frame(win);
    const play = api.playMode;
    check(play.active && play.world !== api.getWorld() && play.scene?.instance?.definition.id === scene.id,
        'PLAY builds an independent real runtime World and enters the authored Mark I Scene');
    check(!doc.querySelector('[data-scene-preview-control]').disabled
        && [...doc.querySelectorAll('.cyclops-map-scene-panel select')].some((control) => control.disabled),
    'PLAY keeps only the event preview chooser live while authored Scene controls stay locked');

    const fire = (event) => {
        play.scene.update(win.performance.now());
        return play.scene.triggerEvent(event);
    };
    const active = (id) => play.presentation.getActiveMotion(id, 'transient')?.clip.id;
    check(fire('drawplayer.neutral').fired && active('drawplayer-mark-i-core-1') === 'drawplayer-mark-i-neutral',
        'NEUTRAL performs through Scene -> Motion');
    check(fire('drawplayer.attention').fired && active('drawplayer-mark-i-head-1') === 'drawplayer-mark-i-attention-head',
        'ATTENTION performs through Scene -> Motion');
    check(fire('drawplayer.step-left').fired && active('drawplayer-mark-i-left-foot-1') === 'drawplayer-mark-i-step-left-left-leg',
        'STEP LEFT coordinates multiple ordinary limb entities');
    check(fire('drawplayer.step-right').fired && active('drawplayer-mark-i-right-foot-1') === 'drawplayer-mark-i-step-right-right-leg',
        'STEP RIGHT coordinates multiple ordinary limb entities');
    check(fire('drawplayer.reach').fired && active('drawplayer-mark-i-right-hand-1') === 'drawplayer-mark-i-reach-right-hand',
        'REACH keeps upper arm, lower arm and hand meaningfully coordinated');
    check(fire('drawplayer.crouch').fired && active('drawplayer-mark-i-left-lower-leg-1') === 'drawplayer-mark-i-crouch-left-lower',
        'CROUCH coordinates torso, paired legs and feet');

    const firstSequence = ['drawplayer.neutral', 'drawplayer.step-left', 'drawplayer.reach', 'drawplayer.neutral'].map(fire);
    check(firstSequence.every((result) => result.fired)
        && ['drawplayer-mark-i-core-1', 'drawplayer-mark-i-right-hand-1', 'drawplayer-mark-i-left-foot-1']
            .every((id) => active(id) === 'drawplayer-mark-i-neutral'),
    'Neutral -> Step Left -> Reach -> Neutral replaces bounded transient slots cleanly');
    const secondSequence = ['drawplayer.neutral', 'drawplayer.crouch', 'drawplayer.step-right', 'drawplayer.neutral'].map(fire);
    check(secondSequence.every((result) => result.fired)
        && ['drawplayer-mark-i-core-1', 'drawplayer-mark-i-right-foot-1', 'drawplayer-mark-i-left-lower-leg-1']
            .every((id) => active(id) === 'drawplayer-mark-i-neutral'),
    'Neutral -> Crouch -> Step Right -> Neutral resolves to one coherent final pose');
    check(play.scene.getRecentEvents(99).length <= 24,
        'choreography inspection history remains bounded under repeated performance');

    const footfall = fire('drawplayer.footfall-left');
    const impulse = play.manaic.getLastImpulse();
    play.manaic.update(impulse.impulse.createdAt + 1000);
    const acceptedDomains = new Set(impulse.receivers.filter((receiver) => receiver.accepted).map((receiver) => receiver.domain));
    check(footfall.fired && footfall.dispatched[0]?.system === 'manaic' && footfall.dispatched[0]?.ok,
        'one genuine footfall semantic event dispatches through the general Scene -> Manaic boundary');
    check(impulse.impulse.preview === false && impulse.impulse.sourceEvent.event === 'drawplayer.footfall-left'
        && impulse.impulse.sourceEvent.sourceId === 'drawplayer-mark-i-left-foot-1',
    'Manaic preserves event and source-foot provenance instead of fabricating a preview cause');
    check(acceptedDomains.has('particles') && acceptedDomains.has('surface') && acceptedDomains.has('light'),
        'the restrained footfall reaches existing Particle, Surface and Light owners independently');
    const provenance = play.manaic.getResponseProvenance(impulse.impulse.id);
    check(provenance.some((entry) => entry.accepted && entry.path.includes('drawplayer.footfall-left'))
        && play.scene.inspectBinding('drawplayer.footfall-left')[0]?.responses[0]?.system === 'manaic',
    'inspection answers event -> Scene response -> impulse -> winning environmental receivers');
    check(play.observation.getRecent(99).length <= 24
        && play.observation.getRecent(99).some((entry) => entry.type === 'scene.event' && entry.event === 'drawplayer.footfall-left'),
    'semantic observation remains event-driven, attributable and bounded');
    check(play.light && play.particles && play.reflection && play.manaic
        && play.reflection.getRenderReflections().some((entry) => entry.surfaceEntityId === 'drawplayer-mark-i-core-1'),
    'Light, Particles, Surface/Reflection and Manaic coexist while their existing owners keep rendering authority');
    check(!beforePlay.includes('playheadMs') && !beforePlay.includes('sourceEvent') && !beforePlay.includes('activePropagation'),
        'no playhead, impulse, provenance or live response state enters authored MapData');

    const oldScene = play.scene;
    const oldManaic = play.manaic;
    doc.querySelector('#map-header .cyclops-map-btn--stop').click();
    await frame(win);
    check(!play.active && JSON.stringify(api.serializeCurrent()) === beforePlay,
        'STOP restores byte-identical authored Mark I truth after both performances and footfall');
    check(oldScene.getRecentEvents().length === 0 && oldManaic.getRecentImpulses().length === 0,
        'STOP discards all transient choreography and environmental-response history');

    doc.querySelector('#map-header .cyclops-map-btn--play').click();
    await frame(win);
    check(api.playMode.scene.getRecentEvents().length === 0 && api.playMode.manaic.getRecentImpulses().length === 0,
        'a fresh PLAY begins with no stale Mark I performance state');
    doc.querySelector('#map-header .cyclops-map-btn--stop').click();
    await frame(win);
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
