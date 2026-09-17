// ZiloDance V1 — focused validation.
//
// ZiloDance is an AUTHORING system, so this suite asserts properties of the
// authoring language, not the look of a particular dance. It runs against a
// real World built from the checked-in DrawPlayer Mark I MapData through the
// ordinary MapSerializer path, with the real PresentationSystem and the real
// SpatialCommitSystem — no fakes, no shims, no ZiloDance-only engine.
//
// The clock is injected so every timing, scrub and loop assertion is exact
// rather than tolerant. That is a TEST convenience only; nothing in
// src/dance/ holds a clock of its own.

import { buildWorldFromMapData } from '../src/content/MapSerializer.js';
import { PresentationSystem } from '../src/presentation/PresentationSystem.js';
import { SpatialCommitSystem } from '../src/spatial/SpatialCommitSystem.js';
import { ObservationSystem } from '../src/observation/ObservationSystem.js';
import { EventBus } from '../src/events/EventBus.js';
import '../src/content/entities.js';
import '../src/content/drawplayerMarkI.js';

import { DanceLibrary } from '../src/dance/DanceLibrary.js';
import { createSeedLibrary, SEED_MOVES } from '../src/dance/danceSeed.js';
import { compileDance, compileMove, compiledClipId, inspectCompiledDance } from '../src/dance/DanceCompiler.js';
import { DancePerformance } from '../src/dance/DancePerformance.js';
import { normalizeMove, normalizeDance, inspectMove, describeTarget, EXPRESSIVE_CHANNELS } from '../src/dance/DanceDefinition.js';
import { pulsesToMs, msToPulses, normalizeTempo } from '../src/dance/DanceTime.js';
import { resolvePerformer, resolveTarget } from '../src/dance/DancePerformer.js';
import { sampleMotionClip } from '../src/motion/MotionClip.js';

const resultEl = document.getElementById('result');
const lines = [];
let checks = 0;
let failures = 0;
const check = (condition, message) => {
    checks++;
    lines.push(`${condition ? '[PASS]' : '[FAIL]'} ${message}`);
    if (!condition) failures++;
};
const near = (a, b, tolerance = 0.0001) => Math.abs(a - b) <= tolerance;

// ---- a controllable clock ---------------------------------------------------
let clock = 10000;
const now = () => clock;
const advanceTo = (performance_, ms) => { clock = ms; performance_.update(clock); };

/** Build a fresh World + Presentation + SpatialCommit from the checked-in Mark I creation. */
async function buildStage() {
    const mapData = await fetch('../src/content/seed/drawplayer-mark-i.map.json').then((r) => r.json());
    const built = buildWorldFromMapData(JSON.parse(JSON.stringify(mapData)));
    const world = built.world ?? built;
    const observation = new ObservationSystem();
    const presentation = new PresentationSystem(new EventBus(), observation, world);
    const spatial = new SpatialCommitSystem({ world, presentationSystem: presentation, observationSystem: observation });
    return { world, presentation, spatial, observation };
}

const rootOf = (world) => [...world.allEntities()].find((e) => e.components.drawplayer?.role === 'core');

async function run() {
    // =====================================================================
    // 1. Authored data model — Move creation, normalization, determinism
    // =====================================================================
    const library = createSeedLibrary();
    check(library.listMoves().length === SEED_MOVES.length, `the seed vocabulary registers every authored Move (${library.listMoves().length})`);
    check(library.listDances().length === 2, 'two proof dances are authored');

    const created = library.putMove({
        id: 'zd-test-move', label: 'Test Move', durationPulses: 2,
        channels: [{ target: { group: 'drawplayer-mark-i-arms' }, states: [
            { atPulses: 0, values: { offsetX: 0 } },
            { atPulses: 2, values: { offsetX: 10 } },
        ] }],
    });
    check(!!created && created.kind === 'zilodance.move', 'a Move can be created from minimal authored input');
    check(created.travel === 'in-place', 'a Move with no authored travel intent defaults to in-place, never to world');
    check(created.channels[0].slot === 'transient', 'a channel with no authored slot defaults to the transient base slot');
    check(created.channels[0].id === 'ch-0' && created.channels[0].states[0].id === 'st-0',
        'generated ids are positional, so normalizing the same document twice is byte-identical');
    check(JSON.stringify(normalizeMove(created)) === JSON.stringify(created), 'normalizing an already-normal Move is a fixed point');

    const clipped = normalizeMove({ id: 'x', durationPulses: 1, channels: [{ target: { group: 'g' }, states: [{ atPulses: 4, values: { offsetX: 1 } }] }] });
    check(clipped.durationPulses === 4, 'an authored duration shorter than the last state is widened rather than silently clipping choreography');

    const junk = normalizeMove({ id: 'j', channels: [
        { target: null, states: [] },
        { target: { group: 'g' }, states: [{ atPulses: 0, values: { offsetX: 3, nonsense: 9, rotation: 'no' } }] },
    ] });
    check(junk.channels.length === 1, 'a channel with no resolvable target is dropped, never thrown');
    check(!('nonsense' in junk.channels[0].states[0].values) && !('rotation' in junk.channels[0].states[0].values),
        'a value outside the expressive-channel vocabulary is dropped so a typo cannot reach a compiled clip');
    check(junk.channels[0].states[0].values.offsetX === 3, 'valid values survive alongside dropped ones');
    check(EXPRESSIVE_CHANNELS.every((c) => typeof c.path === 'string'), 'the expressive vocabulary is declared as data');
    library.removeMove('zd-test-move');

    // =====================================================================
    // 2. Authored time — pulses, tempo, compile-time resolution
    // =====================================================================
    check(pulsesToMs(2, { pulseMs: 520 }) === 1040, 'authored pulses resolve to milliseconds through tempo');
    check(near(msToPulses(1040, { pulseMs: 520 }), 2), 'milliseconds resolve back to authored pulses');
    check(normalizeTempo({ pulseMs: -4 }).pulseMs === 500, 'a malformed tempo defaults rather than throwing');
    const lean = library.getMove('zd-lean');
    const slow = compileMove(lean, { pulseMs: 1000 });
    const fast = compileMove(lean, { pulseMs: 250 });
    check(slow.totalMs === 2000 && fast.totalMs === 500, 'the same authored Move resolves to different real durations under different tempos');
    check(JSON.stringify(slow.channels.map((c) => c.clip.tracks.map((t) => t.keyframes.map((k) => k.value))))
        === JSON.stringify(fast.channels.map((c) => c.clip.tracks.map((t) => t.keyframes.map((k) => k.value)))),
        'changing tempo changes timing only — the authored shape is identical');

    // =====================================================================
    // 3. The compiler — pose semantics, interpolation, MotionClip output
    // =====================================================================
    const stepRight = compileMove(library.getMove('zd-step-right'), { pulseMs: 500 });
    const rootClip = stepRight.channels.find((c) => c.channelId === 'ch-root').clip;
    check(rootClip.id === compiledClipId('zd-step-right', 'ch-root'), 'a compiled clip id is deterministic and namespaced to ZiloDance');
    check(rootClip.loop === false, 'a compiled Move clip never loops — only a Dance loops');
    check(Array.isArray(rootClip.tracks) && rootClip.tracks[0].property === 'offsetX' && rootClip.tracks[0].keyframes.length === 3,
        'a compiled Move is an ordinary MotionClip with ordinary property tracks');
    check(near(sampleMotionClip(rootClip, 0).offsetX, 0) && near(sampleMotionClip(rootClip, 1000).offsetX, 30),
        'the existing MotionClip sampler reads a compiled clip with no ZiloDance code involved');
    const quarter = sampleMotionClip(rootClip, 125).offsetX;
    check(quarter > 0 && quarter < 15, `interpolation runs between authored states (t=125 -> ${quarter.toFixed(2)})`);
    check(quarter < 3.75 - 0.5, `the authored easeInOut is applied rather than a straight linear ramp (${quarter.toFixed(2)} vs linear 3.75)`);

    const poseMove = normalizeMove({
        id: 'pose', durationPulses: 2,
        channels: [{ id: 'c', target: { group: 'g' }, states: [
            { id: 's0', atPulses: 0, values: { offsetX: 0 } },
            { id: 's1', atPulses: 1, values: { offsetX: 10, rotation: 0.5 } },
            { id: 's2', atPulses: 2, values: { offsetX: 0, rotation: 0 } },
        ] }],
    });
    const poseClip = compileMove(poseMove, { pulseMs: 500 }).channels[0].clip;
    const rotationTrack = poseClip.tracks.find((t) => t.property === 'rotation');
    check(rotationTrack.keyframes.length === 3, 'a property authored at only one state still receives a keyframe at every state (pose semantics)');
    check(rotationTrack.keyframes[0].value === 0, 'a state that predates a property holds that property at its rest value, so nothing starts pre-posed');
    const scaleMove = normalizeMove({ id: 'sc', durationPulses: 1, channels: [{ id: 'c', target: { group: 'g' }, states: [
        { id: 's0', atPulses: 0, values: { offsetX: 0 } }, { id: 's1', atPulses: 1, values: { scale: 1.2 } },
    ] }] });
    const scaleTrack = compileMove(scaleMove, { pulseMs: 500 }).channels[0].clip.tracks.find((t) => t.property === 'scale');
    check(scaleTrack.keyframes[0].value === 1, 'rest for scale is 1, not 0 — an unauthored form property never collapses the part');
    const carryTrack = compileMove(normalizeMove({ id: 'cy', durationPulses: 2, channels: [{ id: 'c', target: { group: 'g' }, states: [
        { id: 's0', atPulses: 0, values: { offsetX: 5 } }, { id: 's1', atPulses: 1, values: { rotation: 1 } }, { id: 's2', atPulses: 2, values: { offsetX: 0 } },
    ] }] }), { pulseMs: 500 }).channels[0].clip.tracks.find((t) => t.property === 'offsetX');
    check(carryTrack.keyframes[1].value === 5, 'a state that does not restate a property carries the previous authored value forward');

    // =====================================================================
    // 4. Travel intent and commit points are separate authored facts
    // =====================================================================
    const worldNoCommit = normalizeMove({ id: 'wnc', travel: 'world', durationPulses: 1, channels: [{ id: 'c', target: { group: 'g' }, states: [
        { id: 's0', atPulses: 0, values: { offsetX: 0 } }, { id: 's1', atPulses: 1, values: { offsetX: 20 } },
    ] }] });
    check(worldNoCommit.travel === 'world' && worldNoCommit.commits.length === 0,
        'a Move authored as world travel with no commit point is structurally valid — travel never implies a commit');
    check(compileMove(worldNoCommit, { pulseMs: 500 }).commits.length === 0,
        'the compiler adds no commit of its own at a Move boundary');
    check(inspectMove(worldNoCommit).notices.some((n) => n.level === 'intent'),
        'inspection reports the unrealised intent instead of silently inventing a commit');
    const inPlaceWithCommit = normalizeMove({ id: 'ipc', travel: 'in-place', durationPulses: 1,
        channels: [{ id: 'c', target: { group: 'g' }, states: [{ id: 's0', atPulses: 0, values: { offsetX: 0 } }] }],
        commits: [{ id: 'cm', atPulses: 1, target: { group: 'g' } }] });
    check(inPlaceWithCommit.commits.length === 1 && inspectMove(inPlaceWithCommit).notices.some((n) => n.level === 'intent'),
        'an in-place Move may still carry a commit, and inspection says so rather than removing it');
    check(library.getMove('zd-step-right').commits[0].atPulses === 2 && library.getMove('zd-step-right').commits[0].includeOrientation === false,
        'Step Right commits translation only, at its own authored pulse');
    check(library.getMove('zd-turn').commits[0].includeOrientation === true,
        'Turn commits authoritative orientation, because its commit data says so');

    // =====================================================================
    // 5. Composition — sequencing and simultaneity through one field
    // =====================================================================
    const figure = compileDance(library.getDance('zd-first-figure'), library);
    const pulse = compileDance(library.getDance('zd-mechanical-pulse'), library);
    check(figure.cues.length > 0 && pulse.cues.length > 0, 'both dances compile to cue lists');
    check(figure.missing.length === 0 && pulse.missing.length === 0, 'every Move a dance names is present in the library');
    check(figure.conflicts.length === 0 && pulse.conflicts.length === 0, 'neither proof dance contains a slot collision');
    const pulseStarts = library.getDance('zd-mechanical-pulse').steps.filter((s) => s.atPulses === 1);
    check(pulseStarts.length === 2, 'simultaneity is expressed as two steps sharing one start pulse — no second mechanism');
    const simultaneous = pulse.cues.filter((c) => c.kind === 'motion' && c.atMs === pulsesToMs(1, pulse.tempo));
    check(new Set(simultaneous.map((c) => `${c.targetLabel}|${c.slot}`)).size === simultaneous.length,
        'simultaneous Moves are compatible because they address different target/slot pairs');
    const collide = compileDance(normalizeDance({ id: 'cd', steps: [
        { id: 'a', moveId: 'zd-bounce', atPulses: 0 }, { id: 'b', moveId: 'zd-bounce', atPulses: 0 },
    ] }), library);
    check(collide.conflicts.length === 1 && collide.conflicts[0].resolution === 'later cue replaces the slot',
        'an incompatible simultaneous pair is reported as a conflict rather than silently blended');

    const orderAt = figure.cues.filter((c) => c.atMs === pulsesToMs(6, figure.tempo));
    check(orderAt.length >= 2 && orderAt[0].kind === 'commit',
        'when a commit and a new Move share an instant, the commit settles the outgoing pose first');
    const missingMove = compileDance(normalizeDance({ id: 'md', steps: [{ id: 'a', moveId: 'no-such-move', atPulses: 0 }] }), library);
    check(missingMove.missing.length === 1 && missingMove.cues.length === 0, 'a Dance naming an absent Move still compiles and reports what is missing');

    // =====================================================================
    // 6. Performance — against the real World, Presentation and SpatialCommit
    // =====================================================================
    const stage = await buildStage();
    const performer = resolvePerformer(stage.world, 'drawplayer-mark-i');
    check(performer.present && performer.parts.length === 18, `the performer is read back out of ordinary World entities (${performer.parts.length} parts)`);
    check(performer.roles.includes('head') && performer.roles.includes('right-hand'), 'roles come from the creation, not from ZiloDance');
    check(performer.groups.some((g) => g.tag === 'drawplayer-mark-i-arms'), 'group vocabulary comes from the tags the creation already declares');
    check(resolveTarget(performer, { role: 'head' }).length === 1, 'a role target resolves to one part');
    check(resolveTarget(performer, { group: 'drawplayer-mark-i-attention-body' }).length === 16,
        'a group target resolves to exactly the parts carrying that tag — attention-body is 16 of 18, excluding head and face');
    check(resolveTarget(performer, { all: true }).length === 18,
        'the whole-performer target resolves to every part, which is what root travel needs and no single Mark I tag provides');
    check(library.getMove('zd-step-right').channels.find((c) => c.id === 'ch-root').target.all === true,
        'root travel addresses the whole performer, so the head is never left behind by a step');
    check(resolveTarget(performer, { group: 'nothing-here' }).length === 0, 'a target naming nothing resolves to nothing rather than failing');

    const core = rootOf(stage.world);
    const baselineX = core.position.x;
    const baselineOrientation = core.orientation;

    const show = new DancePerformance({
        world: stage.world, presentationSystem: stage.presentation,
        spatialCommitSystem: stage.spatial, observationSystem: stage.observation, now,
    });
    show.load(figure);
    check(show.state === 'stopped' && show.playheadMs === 0, 'loading a compiled dance leaves the performance stopped at zero');

    clock = 10000;
    show.play();
    check(show.getState().state === 'playing', 'PLAY starts the performance');

    // Neutral is expressive form only — World must not move.
    advanceTo(show, 10000 + pulsesToMs(1, figure.tempo));
    check(core.position.x === baselineX, 'during an in-place Move the performer does not change its authoritative World position');
    const neutralSample = stage.presentation.getActiveMotion(core.id, 'transient');
    check(!!neutralSample && neutralSample.clip.id === compiledClipId('zd-neutral', 'ch-body'),
        'the authored Move is playing through the ordinary Presentation slot');

    // Step Right expresses root travel on ambient, then commits at pulse 6.
    advanceTo(show, 10000 + pulsesToMs(5, figure.tempo));
    const midStep = stage.spatial.inspect(core.id, { slot: 'ambient', nowMs: clock });
    check(midStep.worldPosition.x === baselineX, 'mid-step the World position is still the pre-step truth');
    check(Math.abs(midStep.presentationOffset.x) > 1, 'mid-step the PRESENTED position has visibly moved');
    check(Math.abs(midStep.presentedPosition.x - midStep.worldPosition.x) > 1,
        'expressive movement and World movement are observably different quantities at the same instant');

    // Sampled either side of the authored commit instant, not a pulse apart,
    // so continuity is measured across the commit rather than across a step.
    advanceTo(show, 10000 + pulsesToMs(6, figure.tempo) - 1);
    const beforeCommit = stage.spatial.inspect(core.id, { slot: 'ambient', nowMs: clock });
    advanceTo(show, 10000 + pulsesToMs(6, figure.tempo) + 1);
    const afterCommit = stage.spatial.inspect(core.id, { slot: 'ambient', nowMs: clock });
    check(afterCommit.worldPosition.x > baselineX, `the authored commit point turned expression into World truth (${baselineX} -> ${afterCommit.worldPosition.x.toFixed(2)})`);
    check(near(afterCommit.presentedPosition.x, beforeCommit.presentedPosition.x, 0.5),
        `the performer does not visibly jump when its expression is committed (${beforeCommit.presentedPosition.x.toFixed(3)} -> ${afterCommit.presentedPosition.x.toFixed(3)})`);
    const committedX = afterCommit.worldPosition.x;

    // Turn expresses rotation, and only its commit makes it authoritative.
    advanceTo(show, 10000 + pulsesToMs(7, figure.tempo));
    const midTurn = stage.spatial.inspect(core.id, { slot: 'ambient', nowMs: clock });
    check(near(midTurn.worldOrientation, baselineOrientation), 'mid-turn the authoritative orientation is unchanged');
    check(Math.abs(midTurn.motionOrientation) > 0.01, 'mid-turn the expressed orientation has visibly changed');
    advanceTo(show, 10000 + pulsesToMs(8, figure.tempo) + 1);
    check(Math.abs(stage.spatial.inspect(core.id, { slot: 'ambient', nowMs: clock }).worldOrientation - baselineOrientation) > 0.1,
        'the orientation commit makes the turn authoritative World orientation');
    check(core.position.x !== baselineX, 'position committed earlier is still authoritative after the orientation commit');

    // The Return move brings both back under one commit.
    advanceTo(show, 10000 + pulsesToMs(10, figure.tempo) + 1);
    check(near(core.position.x, baselineX, 1.5), `Return commits the performer back to its starting World position (${core.position.x.toFixed(2)})`);
    check(near(core.orientation, baselineOrientation, 0.02), 'Return commits the facing back under the same single commit point');

    // ---- pause ----------------------------------------------------------
    advanceTo(show, 10000 + pulsesToMs(11, figure.tempo));
    show.pause();
    const pausedAt = show.getState().playheadMs;
    const pausedX = core.position.x;
    clock += 5000;
    show.update(clock);
    check(show.getState().playheadMs === pausedAt, 'PAUSE freezes the playhead while real time passes');
    check(core.position.x === pausedX, 'PAUSE changes no World truth');
    show.play();
    check(show.getState().state === 'playing' && show.getState().playheadMs === pausedAt, 'resuming from PAUSE continues from the same authored moment');

    // ---- stop -----------------------------------------------------------
    const authoredBefore = JSON.stringify(library.toDocument());
    show.stop();
    check(show.getState().state === 'stopped' && show.getState().playheadMs === 0, 'STOP returns the transport to a well-defined zero');
    check(near(core.position.x, baselineX) && near(core.orientation, baselineOrientation),
        'STOP restores the authoritative World truth captured before the performance began');
    check(stage.presentation.getActiveMotion(core.id, 'transient') === null && stage.presentation.getActiveMotion(core.id, 'ambient') === null,
        'STOP clears every motion slot this performance started');
    check(JSON.stringify(library.toDocument()) === authoredBefore, 'STOP does not touch authored choreography');
    check(show.getState().history.length === 0 || show.getState().dispatchedCount === 0, 'STOP discards live dispatch state');

    // =====================================================================
    // 7. Scrub determinism — the same authored moment is the same truth
    // =====================================================================
    const scrubAt = pulsesToMs(7, figure.tempo);
    clock = 50000;
    show.seek(scrubAt);
    const firstScrub = {
        x: core.position.x, o: core.orientation,
        presented: stage.spatial.inspect(core.id, { slot: 'ambient', nowMs: clock }).presentedPosition.x,
    };
    clock = 60000;
    show.seek(0);
    show.seek(scrubAt);
    const secondScrub = {
        x: core.position.x, o: core.orientation,
        presented: stage.spatial.inspect(core.id, { slot: 'ambient', nowMs: clock }).presentedPosition.x,
    };
    check(near(firstScrub.x, secondScrub.x) && near(firstScrub.o, secondScrub.o),
        'scrubbing to the same authored moment twice produces identical World truth');
    check(near(firstScrub.presented, secondScrub.presented, 0.001), 'scrubbing to the same authored moment twice produces the identical presented frame');
    check(near(firstScrub.x, committedX, 0.001), 'a scrub replays authored commits, so World truth matches live playback at the same moment');
    clock = 70000;
    show.seek(0);
    check(near(core.position.x, baselineX) && near(core.orientation, baselineOrientation), 'scrubbing back to zero restores the baseline exactly');
    show.stop();

    // =====================================================================
    // 8. Loop
    // =====================================================================
    const looping = new DancePerformance({
        world: stage.world, presentationSystem: stage.presentation,
        spatialCommitSystem: stage.spatial, observationSystem: stage.observation, now,
    });
    looping.load(pulse);
    check(looping.loop === true, 'a Dance authored as looping loads with loop engaged');
    clock = 100000;
    looping.play();
    advanceTo(looping, 100000 + pulse.durationMs + 5);
    check(looping.getState().state === 'playing' && looping.getState().playheadMs < pulse.durationMs,
        'a looping dance wraps and keeps playing rather than completing');
    check(near(core.position.x, baselineX) && near(core.orientation, baselineOrientation),
        'a loop wrap returns to the authored starting World truth, so every cycle performs the same thing');
    looping.setLoop(false);
    clock = 200000;
    looping.seek(0);
    looping.play();
    advanceTo(looping, 200000 + pulse.durationMs + 5);
    check(looping.getState().state === 'paused' && near(looping.getState().playheadMs, pulse.durationMs),
        'with loop disengaged the same dance completes and holds at its authored end');
    looping.stop();

    // =====================================================================
    // 9. Two different dances, one runtime
    // =====================================================================
    const shared = new DancePerformance({
        world: stage.world, presentationSystem: stage.presentation,
        spatialCommitSystem: stage.spatial, observationSystem: stage.observation, now,
    });
    const traces = [];
    for (const compiled of [figure, pulse]) {
        shared.load(compiled);
        clock = 300000;
        shared.play();
        for (let p = 1; p <= 10; p++) advanceTo(shared, 300000 + pulsesToMs(p, compiled.tempo));
        traces.push({
            id: compiled.danceId,
            dispatched: shared.getState().dispatchedCount,
            x: core.position.x - baselineX,
            o: core.orientation - baselineOrientation,
        });
        shared.stop();
    }
    check(traces[0].dispatched > 0 && traces[1].dispatched > 0, 'one DancePerformance instance performed both dances');
    check(traces[0].id !== traces[1].id && JSON.stringify(traces[0]) !== JSON.stringify(traces[1]),
        'the two dances are observably different performances');
    check(figure.tempo.pulseMs !== pulse.tempo.pulseMs, 'the two dances differ in authored tempo');
    check(figure.loop !== pulse.loop, 'the two dances differ in authored playback');
    const figureCommits = figure.cues.filter((c) => c.kind === 'commit').length;
    const pulseCommits = pulse.cues.filter((c) => c.kind === 'commit').length;
    check(figureCommits === 3 && pulseCommits === 1, `the two dances differ in how much of their movement reaches World (${figureCommits} vs ${pulseCommits} commits)`);
    check(near(core.position.x, baselineX) && near(core.orientation, baselineOrientation),
        'after both performances the World is back at the baseline');

    // The abstraction claim, asserted directly.
    const danceSource = await fetch('../src/dance/DancePerformance.js').then((r) => r.text());
    const compilerSource = await fetch('../src/dance/DanceCompiler.js').then((r) => r.text());
    const moveIds = library.listMoves().map((m) => m.id);
    const danceIds = library.listDances().map((d) => d.id);
    const namesInRuntime = [...moveIds, ...danceIds].filter((id) => danceSource.includes(`'${id}'`) || compilerSource.includes(`'${id}'`));
    check(namesInRuntime.length === 0, 'neither the compiler nor the runtime names a single Move or Dance — a second dance needs data only');

    // =====================================================================
    // 10. Bounce — expressive movement that deliberately never reaches World
    // =====================================================================
    const bounceOnly = compileDance(normalizeDance({ id: 'bo', tempo: { pulseMs: 400 }, steps: [{ id: 's', moveId: 'zd-bounce', atPulses: 0 }] }), library);
    const bouncer = new DancePerformance({ world: stage.world, presentationSystem: stage.presentation, spatialCommitSystem: stage.spatial, now });
    bouncer.load(bounceOnly);
    clock = 400000;
    bouncer.play();
    advanceTo(bouncer, 400000 + 200);
    const bounceInspect = stage.spatial.inspect(core.id, { slot: 'ambient', nowMs: clock });
    check(Math.abs(bounceInspect.presentationOffset.y) > 1, 'Bounce visibly moves the whole body');
    check(bounceInspect.worldPosition.y === bounceInspect.authoredPosition.y, 'Bounce changes no authoritative World position, because it authors no commit');
    check(inspectCompiledDance(bounceOnly).expressive.every((e) => e.reachesWorld === false),
        'inspection reports that this expression cannot reach World');
    bouncer.stop();

    // =====================================================================
    // 11. Live state never contaminates authored data
    // =====================================================================
    const beforeAny = JSON.stringify(createSeedLibrary().toDocument());
    const working = createSeedLibrary();
    const contaminator = new DancePerformance({ world: stage.world, presentationSystem: stage.presentation, spatialCommitSystem: stage.spatial, now });
    contaminator.load(compileDance(working.getDance('zd-first-figure'), working));
    clock = 500000;
    contaminator.play();
    advanceTo(contaminator, 500000 + pulsesToMs(7, figure.tempo));
    check(JSON.stringify(working.toDocument()) === beforeAny, 'a running performance writes nothing back into the authored library');
    const document1 = working.toDocument();
    check(!JSON.stringify(document1).includes('playhead') && !JSON.stringify(document1).includes('startedAt') && !JSON.stringify(document1).includes('zilodance:'),
        'the authored document contains no playhead, no clip instance and no compiled artefact');
    contaminator.stop();

    // =====================================================================
    // 12. Deterministic save and reload
    // =====================================================================
    const saved = JSON.stringify(working.toDocument());
    const reloaded = new DanceLibrary().loadDocument(JSON.parse(saved));
    check(JSON.stringify(reloaded.toDocument()) === saved, 'saving and reloading the authored library is byte-identical');
    const beforeCompile = JSON.stringify(compileDance(working.getDance('zd-first-figure'), working));
    const afterCompile = JSON.stringify(compileDance(reloaded.getDance('zd-first-figure'), reloaded));
    check(beforeCompile === afterCompile, 'a reloaded library compiles to a byte-identical cue list');

    const throughStorage = new DanceLibrary().loadDocument(JSON.parse(JSON.stringify(working.toDocument())));
    const replay = new DancePerformance({ world: stage.world, presentationSystem: stage.presentation, spatialCommitSystem: stage.spatial, now });
    replay.load(compileDance(throughStorage.getDance('zd-first-figure'), throughStorage));
    clock = 600000;
    replay.seek(pulsesToMs(7, figure.tempo));
    const reloadedTruth = { x: core.position.x, o: core.orientation };
    check(near(reloadedTruth.x, committedX, 0.001), 'a reloaded Dance performs to the identical World truth at the identical authored moment');
    replay.stop();

    const corrupt = new DanceLibrary().loadDocument({ moves: [null, { id: 'ok', channels: [] }, 'nonsense', { label: 'no id' }], dances: [{ nothing: true }] });
    check(corrupt.listMoves().length === 1 && corrupt.listDances().length === 0, 'a corrupt saved document loads what it can and drops the rest, never throwing');

    // =====================================================================
    // 13. The authoring surface boots
    // =====================================================================
    const frame = document.createElement('iframe');
    frame.src = `../dance.html?validation=zilodance-v1-${Date.now()}`;
    document.body.appendChild(frame);
    await new Promise((resolve, reject) => {
        frame.addEventListener('load', resolve, { once: true });
        setTimeout(() => reject(new Error('dance.html did not load')), 8000);
    });
    const win = frame.contentWindow;
    for (let i = 0; i < 150 && !win.__zilodance; i++) await new Promise((r) => win.setTimeout(r, 20));
    const tool = win.__zilodance;
    check(!!tool, 'the ZiloDance authoring tool boots');
    check(tool.getLibrary().listMoves().length === SEED_MOVES.length, 'the tool opens with the authored Move vocabulary loaded');
    check(tool.getPerformer().present, 'the tool reads a live performer out of its own World');
    const toolInspect = tool.inspect();
    for (const field of ['dance', 'move', 'part', 'pulse', 'channels', 'travel', 'commits', 'performance']) {
        check(field in toolInspect, `the tool exposes "${field}" for inspection`);
    }
    tool.selectDance('zd-mechanical-pulse');
    check(tool.inspect().dance.id === 'zd-mechanical-pulse', 'the tool can switch to the second authored dance');
    tool.transport.play();
    await new Promise((r) => win.setTimeout(r, 120));
    check(tool.inspect().performance.state === 'playing' && tool.inspect().performance.playheadMs > 0, 'the tool performs from its own transport');
    tool.transport.stop();
    check(tool.inspect().performance.state === 'stopped' && tool.inspect().performance.playheadMs === 0, 'the tool STOP returns to a well-defined state');
    const toolDoc = JSON.stringify(tool.getLibrary().toDocument());
    tool.transport.play();
    await new Promise((r) => win.setTimeout(r, 120));
    tool.transport.stop();
    check(JSON.stringify(tool.getLibrary().toDocument()) === toolDoc, 'performing in the tool leaves the authored library unchanged');
    frame.remove();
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
