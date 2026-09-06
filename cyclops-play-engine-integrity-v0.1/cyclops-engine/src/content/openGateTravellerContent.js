// Open Gate Traversal v1 — ordinary inspection-trolley geometry.
//
// These definitions own appearance only. They do not know about gates,
// traversal, collision, routes or availability. Scene, Motion, Spatial Commit
// and Move Network compose those meanings in authored content.

import { createEntity } from '../world/Entity.js';
import { registerEntityDefinition } from './ContentRegistry.js';

export const OPEN_GATE_TRAVELLER_TAG = 'open-gate-independent-traveller';

function createTravellerPart(position, id, spec) {
    return createEntity({
        id,
        type: spec.id,
        position,
        state: 'ON',
        tags: ['inspectable', OPEN_GATE_TRAVELLER_TAG],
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
                        visual: { scale: 1.02, brightness: 1.06, durationMs: 160 },
                        semantic: { meaning: 'inspection-trolley-part-state-changed' },
                    },
                },
            },
        },
    });
}

const PARTS = [
    { id: 'inspection-trolley-body', label: 'Inspection Trolley — Body', shape: 'rect', width: 58, height: 22, color: '#355d63', depth: 8 },
    { id: 'inspection-trolley-deck', label: 'Inspection Trolley — Upper Deck', shape: 'rect', width: 46, height: 9, color: '#739096', depth: 9 },
    { id: 'inspection-trolley-wheel', label: 'Inspection Trolley — Wheel', shape: 'circle', radius: 7, color: '#253238', depth: 9 },
    { id: 'inspection-trolley-mast', label: 'Inspection Trolley — Sensor Mast', shape: 'rect', width: 7, height: 27, color: '#77868a', depth: 9 },
    { id: 'inspection-trolley-lens', label: 'Inspection Trolley — Inspection Lens', shape: 'circle', radius: 6, color: { base: 'cyan', influence: { coolness: 0.14, saturation: -0.22, lightness: 0.04 } }, depth: 10 },
    { id: 'inspection-trolley-bumper', label: 'Inspection Trolley — Bumper', shape: 'rect', width: 8, height: 16, color: '#9d895c', depth: 9 },
];

for (const spec of PARTS) {
    registerEntityDefinition({
        id: spec.id,
        label: spec.label,
        category: 'entity',
        create: (position, id) => createTravellerPart(position, id, spec),
    });
}
