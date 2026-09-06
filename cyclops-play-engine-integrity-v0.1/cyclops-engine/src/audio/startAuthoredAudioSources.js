import { getAudioDefinition } from './AudioRegistry.js';

/**
 * Start every enabled, placed Audio Source in one freshly-built runtime
 * World. This is the audio equivalent of `startAmbientMotion`: a tiny
 * composition bridge over AudioSystem's public API, not a second playback
 * system. Authored truth stays on the Entity; Voice lifetime stays in Audio.
 */
export function startAuthoredAudioSources(world, audioSystem, owner = null) {
    const started = [];
    if (!world || !audioSystem) return started;

    for (const entity of world.allEntities()) {
        const source = entity.components.audioSource;
        if (!source || entity.state === 'OFF') continue;

        const definition = getAudioDefinition(source.definitionId);
        if (!definition?.loop) {
            console.warn(`[startAuthoredAudioSources] Audio Source "${entity.id}" requires a registered loop definition; skipping "${source.definitionId}"`);
            continue;
        }

        const loopKey = `authored-audio-source:${entity.id}`;
        const voiceId = audioSystem.startLoop(source.definitionId, {
            positionEntityId: entity.id,
            owner,
            loopKey,
            gainScale: Number.isFinite(source.gain) ? Math.min(2, Math.max(0, source.gain)) : 1,
        });
        if (voiceId) started.push({ entityId: entity.id, definitionId: source.definitionId, voiceId, loopKey });
    }
    return started;
}
