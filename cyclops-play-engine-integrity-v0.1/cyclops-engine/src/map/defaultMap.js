// defaultMap.js — the map Cyclops Map opens when there's nothing saved yet.
//
// Per spec section 29 ("Cyclops Map should be capable of loading the
// existing v0.1/v0.1.1 test world into editable form"), this is NOT a
// hand-typed duplicate of testWorld.js's layout — it builds the real test
// World via `createTestWorld()` (the exact function main.js/Cyclops Engine
// itself uses) and serializes THAT. If testWorld.js ever changes, this
// default stays in sync automatically; there is no second copy of the
// test map's positions anywhere to drift out of date.

import { createTestWorld } from '../content/testWorld.js?v=surface-response-v0-1';
import { serializeWorld } from '../content/MapSerializer.js?v=production-authoring-2';

export function getDefaultMapData() {
    const { world } = createTestWorld();
    return serializeWorld(world);
}
