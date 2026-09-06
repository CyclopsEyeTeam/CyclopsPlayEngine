// Outflow Transfer Sled v1 — ordinary mechanical geometry only.
//
// The sled has no knowledge of cargo, pickup, ownership, routes or prior
// lifecycle. One shared authored tag lets Scene target its parts while Motion
// and Spatial Commit remain the only performers.

import { createEntity } from '../world/Entity.js';
import { registerEntityDefinition } from './ContentRegistry.js';

export const OUTFLOW_TRANSFER_SLED_TAG = 'outflow-transfer-sled-moving';
export const OUTFLOW_TRANSFER_SLED_CARRIER_PART_TAG = 'outflow-transfer-sled-carrier';

function createSledPart(position, id, spec) {
    return createEntity({
        id,
        type: spec.id,
        position,
        state: 'ON',
        tags: ['inspectable', OUTFLOW_TRANSFER_SLED_TAG, ...(spec.tags ?? [])],
        components: {
            renderable: {
                shape: spec.shape,
                ...(spec.shape === 'circle'
                    ? { radius: spec.radius }
                    : { width: spec.width, height: spec.height }),
                color: spec.color,
                castsShadow: true,
                occludes: false,
            },
            presentation: {
                responses: {
                    depthPlacement: { visual: { depth: spec.depth } },
                    stateChanged: {
                        visual: { scale: 1.025, brightness: 1.06, durationMs: 160 },
                        semantic: { meaning: 'outflow-transfer-sled-state-changed' },
                    },
                },
            },
        },
    });
}

const PARTS = [
    { id: 'outflow-sled-deck', label: 'Outflow Sled — Carrier Deck', tags: [OUTFLOW_TRANSFER_SLED_CARRIER_PART_TAG], shape: 'rect', width: 104, height: 18, color: '#426b68', depth: 5 },
    { id: 'outflow-sled-spine', label: 'Outflow Sled — Low Spine', shape: 'rect', width: 78, height: 7, color: '#78928d', depth: 6 },
    { id: 'outflow-sled-wheel', label: 'Outflow Sled — Wheel', shape: 'circle', radius: 10, color: '#25383a', depth: 6 },
    { id: 'outflow-sled-clamp', label: 'Outflow Sled — Pickup Clamp', shape: 'rect', width: 8, height: 42, color: '#91aaa2', depth: 7 },
    { id: 'outflow-sled-status', label: 'Outflow Sled — Status Lens', shape: 'circle', radius: 6, color: { base: 'green', influence: { coolness: 0.1, saturation: -0.28, lightness: 0.02 } }, depth: 7 },
];

for (const spec of PARTS) {
    registerEntityDefinition({
        id: spec.id,
        label: spec.label,
        category: 'entity',
        create: (position, id) => createSledPart(position, id, spec),
    });
}
