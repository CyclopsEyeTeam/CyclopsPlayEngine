// Service-Result Handoff / Reuse v1 — one ordinary rotary service coupler.
//
// This definition owns appearance only. The coupler has no processed/item/
// quality/workflow state: World position and planar orientation are the whole
// portable physical fact consumed by the authored Move Network.

import { createEntity } from '../world/Entity.js';
import { registerEntityDefinition } from './ContentRegistry.js';

export const SERVICE_RESULT_COUPLER_TAG = 'service-result-rotary-coupler';

registerEntityDefinition({
    id: 'service-result-rotary-coupler',
    label: 'Rotary Service Coupler',
    category: 'entity',
    create: (position, entityId) => createEntity({
        id: entityId,
        type: 'service-result-rotary-coupler',
        position,
        state: 'ON',
        tags: ['inspectable', SERVICE_RESULT_COUPLER_TAG],
        components: {
            renderable: {
                shape: 'rect',
                width: 38,
                height: 12,
                color: {
                    base: 'yellow',
                    influence: { warmth: 0.16, lightness: -0.06, saturation: -0.18 },
                },
                castsShadow: true,
                occludes: false,
            },
            presentation: {
                responses: {
                    depthPlacement: { visual: { depth: 12 } },
                    stateChanged: {
                        visual: { brightness: 1.12, scale: 1.04, durationMs: 170 },
                        semantic: { meaning: 'service-result-coupler-state-changed' },
                    },
                },
            },
        },
    }),
});
