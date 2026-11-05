// Ethereal game interactions — the one V0 consequence.
//
// 'attune': a DORMANT attunable within range becomes LIT. One genuine
// World mutation (state), one semantic observation (emitted by the
// Action system on completion). No inventory: the consequence IS the
// state change, observed through presentation.

export const attuneInteraction = {
    id: 'attune',
    label: 'Attune',
    targetTags: ['attunable'],
    requirements: [
        { kind: 'targetState', is: 'DORMANT' },
        { kind: 'inRange' },
    ],
    range: 2.5,
    effects: [{ op: 'setState', state: 'LIT' }],
};

export function registerGameInteractions(interactionSystem) {
    interactionSystem.register(attuneInteraction);
}
