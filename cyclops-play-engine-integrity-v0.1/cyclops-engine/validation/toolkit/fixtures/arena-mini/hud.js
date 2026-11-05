// HUD items for the arena-mini fixture (G9): the beacon's health as a bar.
export default [
    { id: 'beacon', label: 'Beacon', value: (ctx) => ctx.world.getEntity('beacon')?.components.health?.current ?? 0, max: 20 },
];
