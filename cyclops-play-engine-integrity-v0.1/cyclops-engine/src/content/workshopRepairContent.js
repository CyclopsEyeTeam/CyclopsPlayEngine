// Ordinary geometry for the independent workshop repair creation. The beam's
// position and orientation are World truth; these definitions grant no repair
// state, socket authority, route permission or scripted consequence.
import { createEntity } from '../world/Entity.js';
import { registerEntityDefinition } from './ContentRegistry.js';

const parts = [
    ['workshop-repair-beam', 'Repair beam', 'workshop-beam', 'rect', 160, 18, '#d49b58'],
    ['workshop-repair-deck', 'Lift deck', 'workshop-deck', 'rect', 146, 39, '#647b8c'],
    ['workshop-repair-near-pier', 'Latch station', 'workshop-latch', 'circle', 16, 16, '#e0b869'],
    ['workshop-repair-far-pier', 'Far pier', 'workshop-far-pier', 'circle', 17, 17, '#94a8ae'],
    ['workshop-repair-beacon', 'Destination lantern', 'workshop-beacon', 'circle', 23, 23, '#f0d27b'],
];

for (const [type, label, tag, shape, width, height, color] of parts) {
    registerEntityDefinition({
        id: type,
        label,
        category: 'entity',
        create: (position, id) => createEntity({
            id,
            type,
            position,
            state: 'ON',
            tags: ['inspectable', tag],
            components: {
                renderable: {
                    shape,
                    ...(shape === 'circle' ? { radius: width } : { width, height }),
                    color,
                    castsShadow: shape === 'circle',
                    occludes: false,
                },
                presentation: {
                    responses: {
                        depthPlacement: { visual: { depth: shape === 'rect' ? 2 : 4 } },
                    },
                },
            },
        }),
    });
}
