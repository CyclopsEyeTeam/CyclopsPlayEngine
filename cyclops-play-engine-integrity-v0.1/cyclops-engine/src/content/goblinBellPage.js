import './entities.js';
import { registerGoblinBellHeldRelease, stonesIn } from './goblinBellContent.js';
import { createGoblinBellHold } from './goblinBellHold.js';
import { GOBLIN_BELL_BUILD } from './goblinBellSling.js';
import { considerRelease, createGoblinBellThink } from './goblinBellThink.js';
import { buildWorldFromMapData } from './MapSerializer.js?v=geometry-maps-1';
import { CanvasRenderer } from '../rendering/CanvasRenderer.js';
import { ObservationSystem } from '../observation/ObservationSystem.js';
import { PlayMode } from '../map/PlayMode.js?v=space-seam-2';

import { loadCatalogue } from '../home/catalogue.js?v=home-1';

const canvas = document.getElementById('range-canvas');
const hostElement = document.getElementById('range-host');
const ui = Object.fromEntries(['current', 'aim', 'last', 'stones', 'bells', 'restart', 'build'].map((id) => [id, document.getElementById(id)]));

// Opened from Home as a published lounge creation (?creation=<id>), this page plays that
// creation's saved map by reference and says whose it is. Otherwise it is Goblin Bell, unchanged.
const savedId = new URLSearchParams(location.search).get('creation');
const saved = savedId ? (await loadCatalogue(new URL('../content/creations.json', import.meta.url))).creations.find((entry) => entry.id === savedId && entry.map) ?? null : null;
if (savedId && !saved) throw new Error(`"${savedId}" is not a published lounge creation`);
const MAP_URL = saved ? new URL(`../../${saved.map}`, import.meta.url) : new URL('./seed/goblin-bell-slingshot.map.json', import.meta.url);
if (saved) {
    document.title = `${saved.title} — Cyclops Play Engine`;
    document.querySelector('.eyebrow').textContent = `Cyclops Play Engine · A lounge creation${saved.creator ? ` by ${saved.creator} (unverified)` : ''}`;
    document.querySelector('h1').textContent = saved.title;
    document.querySelector('.lede').textContent = saved.summary;
    for (const node of document.querySelectorAll('.goblin-only')) node.remove();
    if (saved.statusNote) document.querySelector('.status').insertAdjacentHTML('beforebegin', '<p class="status-note"></p>'), document.querySelector('.status-note').textContent = saved.statusNote;
}

const authoredMap = await (await fetch(MAP_URL, { cache: 'no-store' })).json();
const { world: authoredWorld } = buildWorldFromMapData(authoredMap);
const authoredStones = stonesIn({ state: authoredMap.entities.find((entry) => entry.definition === 'goblin-pouch')?.initialState });
const play = new PlayMode({
    canvas,
    renderer: new CanvasRenderer(canvas),
    hostElement,
    getEditorWorld: () => authoredWorld,
    editorObservation: new ObservationSystem(),
});
// The mouse as the player's hand: press on the sling, drag back, let go.
let note = { text: '', until: 0 };
const hold = createGoblinBellHold({ canvas, play, onMessage: (text) => { note = { text, until: text ? performance.now() + 2600 : 0 }; } });
hold.attach();
// THINK: the drawn aiming guide, on its own overlay. Expression only.
const think = createGoblinBellThink({ overlay: document.getElementById('think-canvas'), play, hold });

const SAYING = {
    'stone-blocked': (record) => (record.outcome === 'met' ? 'Bonk! You stepped into your own stone.' : 'The stone thudded into something.'),
    'ring-bell-1': (record) => (record.outcome === 'met' ? 'CLANG! A bell rings.' : 'That bell has already rung.'),
    'ring-bell-2': (record) => (record.outcome === 'met' ? 'CLANG! A bell rings.' : 'That bell has already rung.'),
    'ring-bell-3': (record) => (record.outcome === 'met' ? 'CLANG! Straight through the open pit!' : 'Clonk — the lid was shut.'),
    'ring-bell-4': (record) => (record.outcome === 'met' ? 'CLANG! Straight through the open pit!' : 'Clonk — the lid was shut.'),
    'range-wake': () => 'BOOM — the first stone woke the goblin camp. The pit lids start moving.',
};
// A saved map names its own moments; any `ring-…` moment is a bell (or chime) ringing.
const sayingFor = (record) => SAYING[record.momentId]?.(record)
    ?? (record.momentId.startsWith('ring-') ? (record.outcome === 'met' ? 'CLANG! It rings.' : 'That one has already rung.') : undefined);
let lastLine = '';
let unsubscribe = null;
let statusFrame = 0;

function restart() {
    hold.abandon();
    if (play.active) play.stop();
    unsubscribe?.();
    play.start();
    // This run's release for a mouse hold (its pull travels in the release Intent).
    registerGoblinBellHeldRelease(play.engine.interactionSystem, play.engine.intentSystem);
    // Draw the sling after the World in every frame: schedule the page's frame
    // after this run's GameLoop frame, so both read the same camera.
    cancelAnimationFrame(statusFrame);
    statusFrame = requestAnimationFrame(statusLoop);
    lastLine = [...play.world.allEntities()].some((entity) => entity.type === 'goblin-drum') ? 'Your first stone will wake the goblins.' : 'The sling is ready.';
    // Read-only listening: the page narrates resolutions; it never decides them.
    unsubscribe = play.observation.subscribe('world', (record) => {
        if (record.type !== 'world.moment.resolved') return;
        const say = sayingFor(record);
        if (say) lastLine = say;
        else if (record.momentId.startsWith('stone-') && record.outcome === 'unmet' && !play.world.getEntity(record.entityId)) lastLine = 'Thud. Nothing there but grass.';
    });
}

function renderStatus() {
    if (!play.active) return;
    const world = play.world;
    const sling = world.getEntity('sling-1');
    const pouch = [...world.allEntities()].find((entity) => entity.tags.has('goblin-pouch'));
    const banner = [...world.allEntities()].find((entity) => entity.tags.has('goblin-banner'));
    const bells = [...world.allEntities()].filter((entity) => entity.type === 'goblin-bell');
    const rung = bells.filter((bell) => bell.state === 'RUNG').length;
    const stones = stonesIn(pouch);
    ui.stones.textContent = `${stones}`;
    ui.bells.textContent = `${rung} / ${bells.length}`;
    if (banner?.state === 'FALLEN') {
        const used = authoredStones - stones;
        ui.current.textContent = `The goblin banner falls! All ${bells.length} bells rung with ${used} stone${used === 1 ? '' : 's'}${used <= bells.length ? ' — perfect.' : '.'}`;
    } else if (sling?.state === 'FIRING') {
        ui.current.textContent = 'Stone in the air…';
    } else if (stones === 0) {
        ui.current.textContent = `Out of stones — ${bells.length - rung} bell${bells.length - rung === 1 ? '' : 's'} still hanging. Try a new round.`;
    } else if (hold.holding) {
        ui.current.textContent = 'Holding the sling. Pull further to draw it: the more it is drawn and the further your arm reaches, the less it gives, and the slower it turns. Let go to shoot.';
    } else {
        ui.current.textContent = 'The sling is ready. Press on it, drag back, let go.';
    }
    // Numbers only while a release is possible, by the same rule as the THINK guide.
    const held = hold.resolvedPouch();
    const thought = considerRelease({ world, player: play.player, interactionSystem: play.engine.interactionSystem, held, hand: hold.reachableHand(), body: hold.body(), request: hold.pointerRequest() });
    const direction = thought?.solution.direction;
    const numbers = thought && `Strain ${Math.round(thought.strain * 100)}% · throw ${Math.round(thought.solution.distance)} px · aiming ${Math.round((-Math.atan2(direction.y, direction.x) * 180) / Math.PI)}°`;
    ui.aim.textContent = held ? numbers || 'Drag further back from the sling to draw it.'
        : performance.now() < note.until ? note.text : numbers || '';
    ui.last.textContent = lastLine;
}

function statusLoop() {
    hold.update();          // the hand follows the pointer as far as the arm lets it; the pouch yields to the hand, up to now
    think.draw();
    renderStatus();
    statusFrame = requestAnimationFrame(statusLoop);
}

ui.restart.addEventListener('click', () => { restart(); ui.restart.blur(); });
window.addEventListener('pagehide', () => {
    cancelAnimationFrame(statusFrame);
    hold.detach();
    think.clear();
    if (play.active) play.stop();
}, { once: true });

restart();

// Development build identity: which build this tab is running, and whether the server now holds the same.
(async () => {
    try {
        const served = await (await fetch(new URL('./goblinBellSling.js', import.meta.url), { cache: 'no-store' })).text();
        const current = /GOBLIN_BELL_BUILD = '([^']+)'/.exec(served)?.[1] ?? '?';
        ui.build.textContent = current === GOBLIN_BELL_BUILD
            ? `build ${GOBLIN_BELL_BUILD} · current`
            : `build ${GOBLIN_BELL_BUILD} · STALE — the server has ${current}; reload this page`;
        ui.build.dataset.state = current === GOBLIN_BELL_BUILD ? 'current' : 'stale';
    } catch {
        ui.build.textContent = `build ${GOBLIN_BELL_BUILD}`;
    }
})();

// Read-only inspection handle for the project-local playtest. It is never
// consulted for gameplay authority; all requests go through PlayMode input.
window.__goblinBell = { play, authoredMap, restart, think, hold, saved };
