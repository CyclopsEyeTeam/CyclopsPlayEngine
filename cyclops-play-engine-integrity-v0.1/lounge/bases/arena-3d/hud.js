// HUD items (G9): what every seat's look() and the browser view show besides the counters.
// Each item is { id, label, value(ctx), max? }; with max it draws as a bar. ctx is { world, time, score, counters }.
export default [
    { id: 'beacon', label: 'beacon', value: (ctx) => ctx.world.getEntity('beacon')?.components.health?.current ?? 0, max: 20 },
];
