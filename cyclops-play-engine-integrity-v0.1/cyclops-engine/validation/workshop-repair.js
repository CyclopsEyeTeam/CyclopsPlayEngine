import { validateAuthoredMapData } from '../src/content/AuthoringReferenceValidator.js';
import '../src/content/entities.js';
import { buildWorldFromMapData, serializeWorld } from '../src/content/MapSerializer.js';
import { CanvasRenderer } from '../src/rendering/CanvasRenderer.js';
import { ObservationSystem } from '../src/observation/ObservationSystem.js';
import { PlayMode } from '../src/map/PlayMode.js';

const resultEl = document.getElementById('result');
const lines = [];
let checks = 0;
let failures = 0;
function check(ok, label) {
    checks++;
    if (!ok) failures++;
    lines.push(`${ok ? '[PASS]' : '[FAIL]'} ${label}`);
}
const near = (a, b, tolerance = 0.01) => Math.abs(a - b) <= tolerance;
function tick(play) {
    const now = performance.now();
    play.engine.update(1 / 60);
    play.spatial.update(now);
    play.presentation.update(now);
    play.moveNetwork.update(now);
    play.moveInteraction.update();
    play.scene.update(now);
}
function setProgress(play, clipId, fraction) {
    const now = performance.now();
    for (const slots of play.presentation._motion.values()) {
        for (const entry of Object.values(slots)) {
            if (entry?.clip?.id === clipId && !entry.paused) entry.startedAt = now - entry.clip.duration * fraction;
        }
    }
    tick(play);
}
function request(play, id) {
    const answer = play.moveNetwork.requestMove(id, { cause: 'workshop-repair-validation' });
    tick(play);
    return answer;
}
function outgoing(play, id) {
    return play.moveNetwork.getOutgoingMoves().find((entry) => entry.move?.id === id);
}

try {
    const scene = await import('../src/content/seed/workshopRepairScene.js');
    const { createWorkshopRepairMapData, WORKSHOP_REPAIR_IDS: id, WORKSHOP_REPAIR_CLIPS: clip, WORKSHOP_REPAIR_POSITIONS: at } = scene;
    const map = createWorkshopRepairMapData();
    const sourceBytes = JSON.stringify(map);
    check(validateAuthoredMapData(map).length === 0 && JSON.stringify(map) === sourceBytes,
        'independent authored Scene and Move references validate without mutation');
    check(map.entities.length <= 7 && !map.compounds?.length && map.motionClips.length > 0,
        'bounded scene has its own ordinary entities and no historical vignette chain');

    const { world: authoredWorld } = buildWorldFromMapData(map);
    const saved = serializeWorld(authoredWorld);
    const { world: reloaded } = buildWorldFromMapData(saved);
    check(JSON.stringify(serializeWorld(reloaded)) === JSON.stringify(saved), 'authored map survives save/reload');

    const host = document.createElement('div');
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 480;
    host.append(canvas);
    document.body.append(host);
    const play = new PlayMode({ canvas, renderer: new CanvasRenderer(canvas), hostElement: host,
        getEditorWorld: () => authoredWorld, editorObservation: new ObservationSystem() });
    play.start();
    tick(play);
    setProgress(play, clip.ready, 1);
    const beam = () => play.world.getEntity(id.beam);
    const deck = () => play.world.getEntity(id.deck);
    const player = () => play.world.getEntity('player');
    check(near(beam().position.x, at.beamStart.x) && near(beam().orientation, Math.PI / 2)
        && near(deck().position.y, at.deckStart.y), 'fresh PLAY starts from authored beam and unusable deck truth');
    check(!outgoing(play, id.cross)?.available, 'destination crossing is unavailable before repair');

    const discovered = play.engine.interactionSystem.discover(player(), beam(), play.world)
        .find((entry) => entry.id === 'move-control:workshop-beam');
    check(discovered?.available === true, 'ordinary input discovery offers placement on the beam');
    play.engine.intentSystem.setIntent('player', { type: 'interact', targetId: id.beam, interactionId: discovered.id });
    tick(play);
    check(play.moveNetwork.currentMoveId === id.place
        && play.moveInteraction.history.some((entry) => entry.type === 'direct-control.accepted' && entry.moveId === id.place),
    'Input → Intent → Interaction → Action requests the first Move');

    setProgress(play, clip.place, 0.4);
    check(request(play, id.placeInterrupt).accepted && beam().position.x > at.beamStart.x
        && beam().position.x < at.socket.x, 'active placement can be interrupted into partial World truth');
    setProgress(play, clip.placeCommit, 1);
    check(request(play, id.placeResume).accepted, 'paused placement resumes');
    setProgress(play, clip.place, 1);
    check(request(play, id.placeCommit).accepted && near(beam().position.x, at.socket.x),
        'placement commit makes socket position authoritative');
    setProgress(play, clip.placeCommit, 1);
    check(request(play, id.turn).accepted, 'position receptor admits beam rotation at socket');
    setProgress(play, clip.turn, 1);
    check(request(play, id.turnCommit).accepted && near(beam().orientation, 0),
        'orientation commit makes horizontal alignment World truth');
    setProgress(play, clip.turnCommit, 1);
    check(request(play, id.secure).accepted, 'current position and orientation admit the latch action');
    setProgress(play, clip.secure, 1);
    check(request(play, id.secureCommit).accepted && near(deck().position.y, at.deckReady.y),
        'latch raises and commits a visible deck');
    setProgress(play, clip.secureCommit, 1);
    check(outgoing(play, id.cross)?.available === true, 'repaired World exposes the crossing Move');

    const deckTruth = { ...deck().position };
    beam().orientation = Math.PI / 2;
    check(!outgoing(play, id.cross)?.available
        && request(play, id.cross).reason === `required-entity-not-at-orientation:${id.beam}`,
    'discovery and request both reject current-world misalignment');
    beam().orientation = 0;
    deck().position.y = at.deckStart.y;
    check(!outgoing(play, id.cross)?.available
        && request(play, id.cross).reason === `required-entity-not-at-position:${id.deck}`,
    'discovery and request both reject withdrawn deck World truth');
    deck().position = deckTruth;
    check(request(play, id.cross).accepted, 'restored current World truth admits crossing');
    setProgress(play, clip.cross, 1);
    check(request(play, id.crossCommit).accepted && near(player().position.x, at.destination.x),
        'actual player crosses and arrives through Spatial Commit');
    check(play.moveNetwork.history.some((entry) => entry.type === 'move.rejected')
        && play.spatial.getRecent().some((entry) => entry.entities?.some((entity) => entity.entityId === id.beam))
        && play.observation.getRecent().some((entry) => entry.category === 'scene'),
    'bounded Move, Spatial Commit and Scene evidence explain acceptance, rejection and consequence');
    check(play.audio.getRecentEvents().some((entry) => entry.type === 'triggered')
        && play.scene.inspectBinding('workshop.secureCommit').some((entry) => entry.responses.some((response) => response.system === 'audio')),
    'repair and arrival use existing authored Audio responses');

    const oldLoop = play.loop;
    const oldAudio = play.audio;
    const oldAdapter = play.moveInteraction;
    play.stop();
    check(!play.active && !play.world && !play.audio && !play.contextMenu && host.querySelectorAll('.context-menu').length === 0,
        'STOP releases session-owned World, Audio and direct controls');
    await new Promise((resolve) => setTimeout(resolve, 50));
    check(oldLoop._rafId === null && !oldAudio.available && oldAudio.context?.state === 'closed'
        && oldAdapter.history.length === 0,
    'STOP cancels animation, closes Audio and clears bounded direct-control evidence');
    check(JSON.stringify(serializeWorld(authoredWorld)) === JSON.stringify(saved),
        'completed repair never mutates authored truth');
    play.start();
    tick(play);
    check(near(play.world.getEntity(id.beam).position.x, at.beamStart.x)
        && near(play.world.getEntity(id.deck).position.y, at.deckStart.y)
        && near(play.player.position.x, at.player.x),
    'restart reconstructs beam, deck and player from authored truth');
    play.stop();
    host.remove();
} catch (error) {
    check(false, `workshop creation could not complete: ${error.stack ?? error}`);
}

resultEl.textContent = [...lines, `Checks: ${checks}`, `Failures: ${failures}`].join('\n');
resultEl.className = failures ? 'fail' : 'pass';
document.documentElement.dataset.checks = String(checks);
document.documentElement.dataset.failures = String(failures);
