// R3 Gate B — ordinary Movement reference scenarios (DOM-free).
//
// Captured BEFORE MovementSystem was changed for Gate B and stored as
// r3-movement-reference.golden.json. The Gate B page re-runs exactly these
// scenarios and requires byte-identical traces: every body that does not opt
// in to outcome announcement — the player included — must move step for step
// as it did before Gate B.
//
// Callers pass the engine modules so the same code runs under Node (capture)
// and in the browser (regression check).

const DT = 1 / 60;

function wallKinds() {
    const kinds = Array.from({ length: 14 }, () => Array(24).fill('stone'));
    for (let ty = 2; ty <= 11; ty++) kinds[ty][12] = 'wall';     // vertical wall, x 384–416
    for (let tx = 4; tx <= 12; tx++) kinds[11][tx] = 'wall';     // horizontal wall, y 352–384
    return kinds;
}

export function runMovementReferenceScenarios({ World, Engine, createEntity, createPlayer }) {
    const scenario = ({ spawn, steps, script = {}, bodies = [], approachTarget = null }) => {
        const world = new World(24, 14, null, wallKinds());
        const player = createPlayer({ ...spawn });
        world.spawnEntity(player);
        for (const body of bodies) {
            world.spawnEntity(createEntity({
                id: body.id, type: 'r3-reference-body', position: { ...body.position },
                components: { movement: { speed: body.speed, target: { ...body.target }, arrivalRadius: 2 } },
            }));
        }
        if (approachTarget) {
            world.spawnEntity(createEntity({ id: 'reference-far', type: 'r3-reference-target', position: { ...approachTarget }, tags: ['r3-reference-target'] }));
        }
        const engine = new Engine(world);
        engine.interactionSystem.register({
            id: 'r3-reference-approach', label: 'Approach', targetTags: ['r3-reference-target'],
            requirements: [], range: 20, duration: 0, getEffects: () => [],
        });
        let step = 0;
        const events = [];
        engine.eventBus.on('movement:committed', (p) => events.push(['committed', step, p.sourceId, p.position.x, p.position.y]));
        engine.eventBus.on('action:failed', (p) => events.push(['failed', step, p.reason]));
        engine.eventBus.on('action:cancelled', (p) => events.push(['cancelled', step, p.reason]));
        engine.eventBus.on('action:started', (p) => events.push(['started', step, p.targetId, p.state]));
        const tracked = ['player', ...bodies.map((body) => body.id)];
        const trace = [];
        for (step = 0; step < steps; step++) {
            script[step]?.(engine);
            engine.update(DT);
            trace.push(tracked.map((id) => {
                const entity = world.getEntity(id);
                return [entity.position.x, entity.position.y, !!entity.components.movement.target];
            }));
        }
        return { trace, events };
    };
    const move = (x, y) => (engine) => engine.intentSystem.setIntent('player', { type: 'move', position: { x, y } });

    return {
        // Normal movement and both arrival branches.
        normalMove: scenario({ spawn: { x: 100, y: 100 }, steps: 140, script: { 0: move(300, 180) } }),
        arrivalWithinRadius: scenario({ spawn: { x: 100, y: 300 }, steps: 20, script: { 0: move(110.5, 300) } }),
        arrivalFinalStep: scenario({ spawn: { x: 100, y: 300 }, steps: 20, script: { 0: move(102.1, 300) } }),
        // Axis blocking and sliding along a wall.
        diagonalSlide: scenario({ spawn: { x: 300, y: 150 }, steps: 180, script: { 0: move(500, 250) } }),
        // Full stall: a single-axis push into a wall keeps its target forever.
        fullStall: scenario({ spawn: { x: 360, y: 200 }, steps: 180, script: { 0: move(600, 200) } }),
        // Existing give-up / timeout behaviour.
        approachTimeout: scenario({ spawn: { x: 300, y: 200 }, steps: 600, approachTarget: { x: 500, y: 200 },
            script: { 0: (engine) => engine.intentSystem.setIntent('player', { type: 'interact', targetId: 'reference-far', interactionId: 'r3-reference-approach' }) } }),
        finalStepBlocked: scenario({ spawn: { x: 382.9, y: 100 }, steps: 10, script: { 0: move(385, 100) } }),
        nowhereToSlide: scenario({ spawn: { x: 370, y: 340 }, steps: 120, script: { 0: move(420, 380) } }),
        // Ordinary (unflagged) non-actor bodies given a birth target.
        unflaggedBodies: scenario({ spawn: { x: 60, y: 60 }, steps: 180, bodies: [
            { id: 'reference-body-stall', position: { x: 360, y: 200 }, target: { x: 600, y: 200 }, speed: 100 },
            { id: 'reference-body-slide', position: { x: 300, y: 150 }, target: { x: 500, y: 250 }, speed: 100 },
        ] }),
        // Repeated and replaced Move requests.
        repeatedRequests: scenario({ spawn: { x: 100, y: 100 }, steps: 160, script: {
            0: move(300, 100), 20: move(100, 300), 40: move(250, 250), 60: move(250, 250),
            90: (engine) => engine.intentSystem.setIntent('player', { type: 'cancel' }), 100: move(50, 50),
        } }),
    };
}
