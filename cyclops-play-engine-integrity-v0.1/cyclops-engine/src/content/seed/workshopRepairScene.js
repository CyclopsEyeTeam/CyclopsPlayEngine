// First bounded independent game creation. Every physical change is an
// authored Motion followed by explicit Spatial Commit. No historical
// vignette is imported, and no additional gameplay state is introduced.

export const WORKSHOP_REPAIR_IDS = Object.freeze({
    beam: 'repair-timber-1',
    deck: 'repair-deck-1',
    nearPier: 'repair-near-pier-1',
    farPier: 'repair-far-pier-1',
    beacon: 'repair-beacon-1',
    ready: 'workshop-ready',
    place: 'workshop-place-beam',
    placeInterrupt: 'workshop-pause-placement',
    placeResume: 'workshop-resume-placement',
    placeCommit: 'workshop-seat-beam',
    turn: 'workshop-turn-beam',
    turnCommit: 'workshop-align-beam',
    secure: 'workshop-latch-crossing',
    secureCommit: 'workshop-raise-deck',
    cross: 'workshop-cross',
    crossCommit: 'workshop-arrive',
});

export const WORKSHOP_REPAIR_POSITIONS = Object.freeze({
    player: Object.freeze({ x: 280, y: 240 }),
    beamStart: Object.freeze({ x: 205, y: 305 }),
    socket: Object.freeze({ x: 384, y: 240 }),
    deckStart: Object.freeze({ x: 384, y: 370 }),
    deckReady: Object.freeze({ x: 384, y: 240 }),
    nearPier: Object.freeze({ x: 299, y: 240 }),
    farPier: Object.freeze({ x: 470, y: 240 }),
    destination: Object.freeze({ x: 620, y: 240 }),
});

const id = WORKSHOP_REPAIR_IDS;
const at = WORKSHOP_REPAIR_POSITIONS;
const key = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const clip = (clipId, label, duration, tracks) => ({ id: clipId, label, duration, loop: false, tracks });
const flash = (clipId, label) => clip(clipId, label, 180, [track('brightness', [key(0, 1), key(90, 1.5), key(180, 1.08)])]);

export const WORKSHOP_REPAIR_CLIPS = Object.freeze({
    ready: 'workshop-repair-ready-clip',
    place: 'workshop-repair-place-clip',
    placeCommit: 'workshop-repair-place-confirm',
    turn: 'workshop-repair-turn-clip',
    turnCommit: 'workshop-repair-turn-confirm',
    secure: 'workshop-repair-deck-rise',
    secureCommit: 'workshop-repair-secure-confirm',
    cross: 'workshop-repair-player-cross',
    crossCommit: 'workshop-repair-arrival',
});
const c = WORKSHOP_REPAIR_CLIPS;
const motionClips = [
    flash(c.ready, 'Workshop ready'),
    clip(c.place, 'Carry beam into socket', 1100, [
        track('offsetX', [key(0, 0), key(300, 32), key(760, 132), key(1100, at.socket.x - at.beamStart.x)]),
        track('offsetY', [key(0, 0), key(1100, at.socket.y - at.beamStart.y)]),
    ]),
    flash(c.placeCommit, 'Beam seated'),
    clip(c.turn, 'Rotate seated beam', 800, [track('rotation', [key(0, 0), key(800, -Math.PI / 2)])]),
    flash(c.turnCommit, 'Beam aligned'),
    clip(c.secure, 'Lift deck into crossing', 850, [
        track('offsetY', [key(0, 0), key(220, -18), key(600, -97), key(850, at.deckReady.y - at.deckStart.y)]),
        track('brightness', [key(0, 0.85), key(850, 1.12)]),
    ]),
    flash(c.secureCommit, 'Crossing latched'),
    clip(c.cross, 'Player crosses repaired span', 1250, [track('offsetX', [
        key(0, 0), key(250, 40), key(650, 170), key(1000, 300), key(1250, at.destination.x - at.player.x),
    ])]),
    clip(c.crossCommit, 'Destination reached', 1300, [track('brightness', [
        key(0, 1), key(220, 1.7), key(550, 1.15), key(950, 1.55), key(1300, 1.2),
    ])]),
];

const motion = (targetId, motionClip, options = {}) => ({
    system: 'motion', targetId, motionClip, slot: 'transient', hold: true, resume: false, ...options,
});
const commit = (targetId, includeOrientation = false) => ({
    system: 'spatial', effect: includeOrientation ? 'commit-motion-spatial' : 'commit-motion-translation',
    targetId, slot: 'transient',
});
const sound = (effect, positionEntity) => ({ system: 'audio', effect, positionEntity });
const binding = (name, responses) => ({ event: `workshop.${name}`, cooldownMs: 0, responses });
const sceneBindings = [
    binding('ready', [motion(id.nearPier, c.ready, { hold: false })]),
    binding('place', [motion(id.beam, c.place), sound('door-toggle', id.beam)]),
    binding('placeInterrupt', [commit(id.beam), motion(id.nearPier, c.placeCommit, { hold: false })]),
    binding('placeResume', [motion(id.beam, c.place, { resume: true })]),
    binding('placeCommit', [commit(id.beam), motion(id.nearPier, c.placeCommit, { hold: false }), sound('tree-impact', id.beam)]),
    binding('turn', [motion(id.beam, c.turn), sound('door-toggle', id.beam)]),
    binding('turnCommit', [commit(id.beam, true), motion(id.nearPier, c.turnCommit, { hold: false }), sound('tree-impact', id.beam)]),
    binding('secure', [motion(id.deck, c.secure), sound('door-toggle', id.nearPier)]),
    binding('secureCommit', [commit(id.deck), motion(id.nearPier, c.secureCommit, { hold: false }), sound('tree-impact', id.deck)]),
    binding('cross', [motion('player', c.cross), sound('water-splash', id.deck)]),
    binding('crossCommit', [commit('player'), motion(id.beacon, c.crossCommit, { hold: true }), sound('door-toggle', id.beacon)]),
];

const move = (moveId, label, event, entityId, motionClipId, entry, exit) => ({
    id: moveId, label, kind: 'bounded', performance: { sceneEvent: `workshop.${event}` }, entry, exit,
    phaseSource: { entityId, slot: 'transient', motionClipId },
    phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
});
const moves = [
    move(id.ready, 'Survey damaged crossing', 'ready', id.nearPier, c.ready, 'authored workshop', 'beam available'),
    move(id.place, 'Place repair beam', 'place', id.beam, c.place, 'beam on near bank', 'beam presented at socket'),
    move(id.placeInterrupt, 'Pause beam placement', 'placeInterrupt', id.nearPier, c.placeCommit, 'placement underway', 'partial beam position committed'),
    move(id.placeResume, 'Resume beam placement', 'placeResume', id.beam, c.place, 'placement paused', 'same beam journey resumed'),
    move(id.placeCommit, 'Seat beam in socket', 'placeCommit', id.nearPier, c.placeCommit, 'beam presented at socket', 'beam World position committed'),
    move(id.turn, 'Turn beam across gap', 'turn', id.beam, c.turn, 'beam at socket', 'beam presented horizontal'),
    move(id.turnCommit, 'Align beam', 'turnCommit', id.nearPier, c.turnCommit, 'beam presented horizontal', 'beam World angle committed'),
    move(id.secure, 'Latch crossing', 'secure', id.deck, c.secure, 'aligned beam at socket', 'deck presented in gap'),
    move(id.secureCommit, 'Raise and secure deck', 'secureCommit', id.nearPier, c.secureCommit, 'deck presented in gap', 'deck World position committed'),
    move(id.cross, 'Cross repaired span', 'cross', 'player', c.cross, 'physical crossing complete', 'player presented at destination'),
    move(id.crossCommit, 'Reach destination', 'crossCommit', id.beacon, c.crossCommit, 'player presented at far bank', 'player World position committed'),
];

const complete = { entering: 'invalid', active: 'invalid', exiting: 'invalid', complete: 'clean' };
const link = (from, to, conditions = {}) => ({ from, to, compatibility: 'clean', phaseCompatibility: { ...complete }, ...conditions });
const position = (entityId, point, tolerance = 0.8) => ({ entityId, position: { ...point }, tolerance });
const beamSeated = { requiresEntityPositions: [position(id.beam, at.socket)] };
const beamAligned = {
    requiresEntityPositions: [position(id.beam, at.socket)],
    requiresEntityOrientations: [{ entityId: id.beam, orientation: 0, tolerance: 0.015 }],
};
const crossingReady = {
    ...beamAligned,
    requiresEntityPositions: [...beamAligned.requiresEntityPositions, position(id.deck, at.deckReady)],
};
const interrupt = (from) => ({ from, to: id.placeInterrupt, compatibility: 'workable',
    phaseCompatibility: { entering: 'workable', active: 'workable', exiting: 'workable', complete: 'invalid' } });
const links = [
    link(id.ready, id.place, {
        requiresEntityPositions: [position(id.beam, at.beamStart)],
        requiresEntityOrientations: [{ entityId: id.beam, orientation: Math.PI / 2, tolerance: 0.015 }],
    }),
    interrupt(id.place),
    interrupt(id.placeResume),
    link(id.placeInterrupt, id.placeResume),
    link(id.place, id.placeCommit),
    link(id.placeResume, id.placeCommit),
    link(id.placeCommit, id.turn, beamSeated),
    link(id.turn, id.turnCommit),
    link(id.turnCommit, id.secure, beamAligned),
    link(id.secure, id.secureCommit),
    link(id.secureCommit, id.cross, crossingReady),
    link(id.cross, id.crossCommit),
];

export function createWorkshopRepairMapData() {
    const tiles = Array.from({ length: 15 }, (_, y) => Array.from({ length: 24 }, (_, x) => {
        if (x >= 10 && x <= 13) return 'water';
        if (y === 0 || y === 14) return 'stone';
        return (x === 9 || x === 14 || y === 7) ? 'stone' : 'grass';
    }));
    const entity = (definition, entityId, point, orientation = 0) => ({
        definition, id: entityId, position: { ...point }, initialState: 'ON',
        ...(orientation ? { orientation } : {}),
    });
    return {
        formatVersion: 1,
        size: { width: 24, height: 15 },
        tiles,
        playerSpawn: { ...at.player },
        entities: [
            entity('workshop-repair-deck', id.deck, at.deckStart),
            entity('workshop-repair-beam', id.beam, at.beamStart, Math.PI / 2),
            entity('workshop-repair-near-pier', id.nearPier, at.nearPier),
            entity('workshop-repair-far-pier', id.farPier, at.farPier),
            entity('workshop-repair-beacon', id.beacon, at.destination),
        ],
        sceneId: 'cyclops-workshop-repair',
        sceneDefinition: {
            id: 'cyclops-workshop-repair', label: 'The Broken Crossing', map: 'cyclops-workshop-repair',
            environment: {}, bindings: structuredClone(sceneBindings), entry: [],
        },
        particleDefinitions: [], manaicDefinition: null, eyePerformanceDefinition: null,
        motionClips: structuredClone(motionClips),
        moveNetworkDefinition: {
            id: 'cyclops-workshop-repair', label: 'The Broken Crossing', subject: { compoundId: '' },
            initialMoveId: id.ready, moves: structuredClone(moves), links: structuredClone(links),
            routes: [{ id: 'repair-crossing', label: 'Repair the span and reach the lantern',
                moveIds: [id.ready, id.place, id.placeInterrupt, id.placeResume, id.placeCommit,
                    id.turn, id.turnCommit, id.secure, id.secureCommit, id.cross, id.crossCommit] }],
            directControl: { roles: [
                { id: 'workshop-beam', label: 'Work with beam', targetTags: ['workshop-beam'],
                    moveIds: [id.place, id.placeInterrupt, id.placeResume, id.placeCommit, id.turn, id.turnCommit] },
                { id: 'workshop-latch', label: 'Work at latch', targetTags: ['workshop-latch'],
                    moveIds: [id.secure, id.secureCommit] },
                { id: 'workshop-beacon', label: 'Reach lantern', targetTags: ['workshop-beacon'],
                    moveIds: [id.cross, id.crossCommit] },
            ] },
        },
        compounds: [],
    };
}
