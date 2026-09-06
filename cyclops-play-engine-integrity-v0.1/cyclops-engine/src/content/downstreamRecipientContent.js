// Downstream Recipient v1 — ordinary docking-cradle geometry only.
//
// These parts know nothing about cargo, acceptance, capabilities or
// containment. Their shared authored tag lets Scene address the reusable
// mechanism while Motion and the existing environmental systems perform.

import { createEntity } from '../world/Entity.js';
import { registerEntityDefinition } from './ContentRegistry.js';

export const DOWNSTREAM_RECIPIENT_TAG = 'downstream-recipient-mechanism';

function createRecipientPart(position, id, spec) {
    return createEntity({
        id,
        type: spec.id,
        position,
        state: 'ON',
        tags: ['inspectable', DOWNSTREAM_RECIPIENT_TAG],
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
                        semantic: { meaning: 'downstream-recipient-state-changed' },
                    },
                },
            },
        },
    });
}

const PARTS = [
    { id: 'downstream-dock-base', label: 'Downstream Dock — Base', shape: 'rect', width: 126, height: 14, color: '#56646b', depth: 4 },
    { id: 'downstream-dock-post', label: 'Downstream Dock — Post', shape: 'rect', width: 10, height: 58, color: '#74858b', depth: 5 },
    { id: 'downstream-dock-arm', label: 'Downstream Dock — Receiving Arm', shape: 'rect', width: 38, height: 8, color: '#9aa9ad', depth: 6 },
    { id: 'downstream-dock-status', label: 'Downstream Dock — Status Lens', shape: 'circle', radius: 9, color: { base: 'cyan', influence: { saturation: -0.4, lightness: -0.08 } }, depth: 7 },
];

for (const spec of PARTS) {
    registerEntityDefinition({
        id: spec.id,
        label: spec.label,
        category: 'entity',
        create: (position, id) => createRecipientPart(position, id, spec),
    });
}
