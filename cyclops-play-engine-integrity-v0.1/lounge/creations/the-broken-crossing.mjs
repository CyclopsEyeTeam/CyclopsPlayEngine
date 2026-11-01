// The Broken Crossing, as the lounge opens it: the same authored map the page
// builds (workshopRepairScene.js), the same PlayMode. Every repair step is an
// ordinary Interaction on a part (`do repair-timber-1`), exactly what a click
// requests; the Move Network decides what is available, and Spatial Commit
// makes each result World truth. This adapter only reads.
export const id = 'the-broken-crossing';
export const title = 'The Broken Crossing';
export const area = 'play';

export async function load({ engineImport }) {
    await engineImport('src/content/entities.js');
    const [{ createWorkshopRepairMapData, WORKSHOP_REPAIR_IDS, WORKSHOP_REPAIR_POSITIONS }, { buildWorldFromMapData, serializeWorld }] = await Promise.all([
        engineImport('src/content/seed/workshopRepairScene.js'),
        engineImport('src/content/MapSerializer.js'),
    ]);
    const authoredMap = createWorkshopRepairMapData();
    const { world: authoredWorld } = buildWorldFromMapData(authoredMap);
    return {
        authoredMap,
        authoredWorld,
        authoredBytes: () => JSON.stringify(serializeWorld(authoredWorld)),
        ids: WORKSHOP_REPAIR_IDS,
        positions: WORKSHOP_REPAIR_POSITIONS,
    };
}

export function afterStart() {}

export const help = [
    'The lantern is across the channel. Seat the loose timber, turn it across the gap, latch the deck, and cross.',
    'Use `look` to see the parts and what each offers now; `do <part>` requests its available step; `wait <seconds>` lets a motion finish.',
    'Each step is a motion followed by a commit: place the beam, then seat it; turn it, then align it; latch, then raise the deck; cross, then arrive.',
];

/** What the creation says about the session now. Read-only. */
export function status(play, loaded) {
    const inspection = play.moveNetwork?.getInspection();
    const destination = loaded.positions.destination;
    const player = play.player;
    const arrived = Math.hypot(player.position.x - destination.x, player.position.y - destination.y) < 2;
    const available = (inspection?.outgoing ?? []).filter((entry) => entry.available).map((entry) => entry.move.label);
    const line = arrived
        ? 'Lantern reached. Crossing repaired.'
        : `${inspection?.currentMoveLabel ?? 'Preparing'} · ${inspection?.currentPhase ?? ''}${available.length ? ` · available: ${available.join(' / ')}` : ' · the current motion is settling'}`;
    return {
        line,
        complete: arrived,
        outcome: {
            complete: arrived,
            currentMove: inspection?.currentMoveId ?? null,
            phase: inspection?.currentPhase ?? null,
            movesAccepted: play.moveNetwork?.history.filter((entry) => entry.type === 'move.accepted').length ?? 0,
            movesRejected: play.moveNetwork?.history.filter((entry) => entry.type === 'move.rejected').length ?? 0,
        },
    };
}

export const view = { cellW: 16, cellH: 32, showPlayer: true };

export function drawView(grid, _loaded, session) {
    const world = session?.play?.world;
    if (!world) return;
    for (let row = 0; row < grid.rows; row++) {
        for (let col = 0; col < grid.cols; col++) {
            const tx = Math.floor(((col + 0.5) * grid.cellW) / 32);
            const ty = Math.floor(((row + 0.5) * grid.cellH) / 32);
            const tile = world.tileKinds?.[ty]?.[tx];
            if (tile === 'water') grid.put(col, row, '~', '#3a6ea5');
            else if (tile === 'stone') grid.put(col, row, '.', '#5a5e66');
        }
    }
}

export function glyphFor(entity) {
    switch (entity.type) {
        case 'workshop-repair-beam': return Math.abs(entity.orientation ?? 0) > 0.4 ? '|' : '=';
        case 'workshop-repair-deck': return '#';
        case 'workshop-repair-near-pier': return '[';
        case 'workshop-repair-far-pier': return ']';
        case 'workshop-repair-beacon': return '*';
        default: return null;
    }
}

export function labelFor(entity) {
    return String(entity.type).replace(/^workshop-repair-/, '').replace(/-/g, ' ');
}

export function viewHeader(_loaded, session) {
    const play = session?.play;
    if (!play) return [];
    const offers = [];
    for (const entity of play.world.allEntities()) {
        if (entity.id === play.player.id) continue;
        const ready = play.engine.interactionSystem.discover(play.player, entity, play.world).filter((a) => a.available && a.id !== 'inspect');
        for (const act of ready) offers.push(`\`do ${entity.id}\` (${act.label})`);
    }
    return [offers.length ? `ready now: ${offers.join(' · ')}` : 'motion settling — `wait 2` to let the step finish'];
}
