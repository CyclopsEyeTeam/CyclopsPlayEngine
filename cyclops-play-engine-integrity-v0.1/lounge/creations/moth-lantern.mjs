// Moth Lantern: the first Play Kit game, made only of data
// (cyclops-engine/src/content/seed/moth-lantern.map.json, its `kit` section).
// Light the lamp; moths leave the hedges and fly to it; catch them in the jar and
// let three go by the stand. Area: Play. It is also `base kit`, the template an
// agent copies to make any game of its own.
import { makeKitGame } from './kit.mjs';

const game = makeKitGame({
    id: 'moth-lantern',
    title: 'Moth Lantern',
    summary: 'Light the lamp at dusk, catch the moths that fly to it, and let three go by the jar stand. Made only of data (Play Kit).',
    mapPath: 'src/content/seed/moth-lantern.map.json',
});

export const { id, title, summary, area, help, load, afterStart, welcome, status } = game;
export const kit = true;
export const loungeOnly = true;
