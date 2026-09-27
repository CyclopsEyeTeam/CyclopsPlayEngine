import './entities.js';
import { createWorkshopRepairMapData, WORKSHOP_REPAIR_IDS, WORKSHOP_REPAIR_POSITIONS } from './seed/workshopRepairScene.js';
import { buildWorldFromMapData } from './MapSerializer.js';
import { CanvasRenderer } from '../rendering/CanvasRenderer.js';
import { ObservationSystem } from '../observation/ObservationSystem.js';
import { PlayMode } from '../map/PlayMode.js';

const canvas = document.getElementById('workshop-canvas');
const hostElement = document.getElementById('workshop-host');
const currentEl = document.getElementById('current');
const nextEl = document.getElementById('next');
const evidenceEl = document.getElementById('evidence');
const restartButton = document.getElementById('restart');
const authoredMap = createWorkshopRepairMapData();
const { world: authoredWorld } = buildWorldFromMapData(authoredMap);
const play = new PlayMode({
    canvas,
    renderer: new CanvasRenderer(canvas),
    hostElement,
    getEditorWorld: () => authoredWorld,
    editorObservation: new ObservationSystem(),
});

function restart() {
    if (play.active) play.stop();
    play.start();
    renderStatus();
}

function renderStatus() {
    if (!play.active) return;
    const inspection = play.moveNetwork.getInspection();
    const destination = WORKSHOP_REPAIR_POSITIONS.destination;
    const arrived = Math.hypot(play.player.position.x - destination.x, play.player.position.y - destination.y) < 2;
    currentEl.textContent = arrived ? 'Lantern reached. Crossing repaired.' : `${inspection.currentMoveLabel} · ${inspection.currentPhase}`;
    const available = inspection.outgoing.filter((entry) => entry.available).map((entry) => entry.move.label);
    nextEl.textContent = arrived ? 'The repaired route now connects both banks.'
        : available.length ? `Available: ${available.join(' / ')}` : 'The current motion is settling.';
    const moves = play.moveNetwork.history.slice(-5).map((entry) => {
        const reason = entry.reason ? ` — ${entry.reason}` : '';
        return `${entry.type}: ${entry.moveId ?? ''}${reason}`;
    });
    const commits = play.spatial.getRecent(3).map((entry) =>
        `${entry.type}: ${(entry.entities ?? []).map((entity) => entity.entityId).join(', ')}`);
    evidenceEl.textContent = [...moves, ...commits].join('\n') || 'No actions yet.';
}

let statusFrame = 0;
function statusLoop() {
    renderStatus();
    statusFrame = requestAnimationFrame(statusLoop);
}

restartButton.addEventListener('click', restart);
window.addEventListener('pagehide', () => {
    cancelAnimationFrame(statusFrame);
    if (play.active) play.stop();
}, { once: true });

restart();
statusLoop();

// Read-only inspection handle for the project-local playtest. It is never
// consulted for gameplay authority; all requests go through PlayMode input.
window.__workshopRepair = { play, authoredMap, restart, ids: WORKSHOP_REPAIR_IDS };
