// Rotary Workshop Diverter v1 — ordinary workshop geometry only.
//
// These definitions own appearance and inspectable identity, never routing,
// selection, history or mechanism state. Current World orientation and
// position remain the only physical authority used by the authored creation.

import { createEntity } from '../world/Entity.js';
import { registerEntityDefinition } from './ContentRegistry.js';

export const ROTARY_DIVERTER_BODY_TAG = 'rotary-diverter-body';
export const ROTARY_DIVERTER_ARM_TAG = 'rotary-diverter-arm';
export const ROTARY_DIVERTER_RECEIVER_A_TAG = 'rotary-diverter-receiver-a';
export const ROTARY_DIVERTER_RECEIVER_B_TAG = 'rotary-diverter-receiver-b';
export const ROTARY_DIVERTER_CARRIER_TAG = 'rotary-diverter-carrier';

const presentation = (depth, meaning) => ({
    responses: {
        depthPlacement: { visual: { depth } },
        stateChanged: {
            visual: { brightness: 1.08, scale: 1.025, durationMs: 160 },
            semantic: { meaning },
        },
    },
});

function registerPart({ id, label, tag, shape, width, height, radius, color, depth }) {
    registerEntityDefinition({
        id,
        label,
        category: 'entity',
        create: (position, entityId) => createEntity({
            id: entityId,
            type: id,
            position,
            state: 'ON',
            tags: ['inspectable', tag],
            components: {
                renderable: {
                    shape,
                    ...(shape === 'circle' ? { radius } : { width, height }),
                    color,
                    castsShadow: true,
                    occludes: false,
                },
                presentation: presentation(depth, `${id}-state-changed`),
            },
        }),
    });
}

registerPart({
    id: 'rotary-diverter-body',
    label: 'Rotary Diverter — Fixed Body',
    tag: ROTARY_DIVERTER_BODY_TAG,
    shape: 'circle',
    radius: 38,
    color: { base: 'gray', influence: { coolness: 0.06, lightness: -0.22, saturation: -0.2 } },
    depth: 3,
});

registerPart({
    id: 'rotary-diverter-arm',
    label: 'Rotary Diverter — Orientation Arm',
    tag: ROTARY_DIVERTER_ARM_TAG,
    shape: 'rect',
    width: 112,
    height: 14,
    color: { base: 'orange', influence: { warmth: 0.12, lightness: -0.08, saturation: -0.12 } },
    depth: 8,
});

registerPart({
    id: 'rotary-diverter-receiver-a',
    label: 'Rotary Diverter — Receiver A',
    tag: ROTARY_DIVERTER_RECEIVER_A_TAG,
    shape: 'rect',
    width: 54,
    height: 70,
    color: { base: 'cyan', influence: { coolness: 0.15, lightness: -0.18, saturation: -0.2 } },
    depth: 5,
});

registerPart({
    id: 'rotary-diverter-receiver-b',
    label: 'Rotary Diverter — Receiver B',
    tag: ROTARY_DIVERTER_RECEIVER_B_TAG,
    shape: 'rect',
    width: 54,
    height: 70,
    color: { base: 'magenta', influence: { warmth: 0.08, lightness: -0.2, saturation: -0.22 } },
    depth: 5,
});

registerPart({
    id: 'rotary-diverter-carrier',
    label: 'Rotary Diverter — Test Carrier',
    tag: ROTARY_DIVERTER_CARRIER_TAG,
    shape: 'circle',
    radius: 16,
    color: { base: 'yellow', influence: { warmth: 0.08, lightness: -0.02, saturation: -0.14 } },
    depth: 9,
});
