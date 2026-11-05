// An example game system (G1): runs every step, after the World updates. It only reads the World,
// and changes things only through ctx.effectSystem (here: one kit:say line every 10 s of game time).
// Determinism: use ctx.time and ctx.rng(stream), never Math.random, Date or performance.now.
// It keeps no state of its own, so a replay in the same process plays the same.
const EVERY_S = 10;

export default {
    id: 'waves-log',
    update(dt, ctx) {
        if (Math.floor(ctx.time / EVERY_S) === Math.floor((ctx.time - dt) / EVERY_S)) return;
        let walkers = 0;
        for (const e of ctx.world.allEntities()) if (e.tags.has('walker') && e.state === 'WALKING') walkers++;
        ctx.effectSystem.apply([{ type: 'emitEvent', eventName: 'kit:say', payload: { text: `${walkers} walkers alive at ${Math.round(ctx.time)} s` } }]);
    },
};
