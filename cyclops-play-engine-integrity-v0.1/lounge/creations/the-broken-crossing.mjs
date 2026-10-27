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
