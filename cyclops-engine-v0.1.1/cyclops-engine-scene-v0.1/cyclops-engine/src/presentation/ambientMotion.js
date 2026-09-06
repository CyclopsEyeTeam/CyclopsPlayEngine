// ambientMotion.js — a small, generic bridge between content and Cyclops
// Motion's AMBIENT slot (see PresentationSystem.js's MOTION_SLOTS).
//
// PresentationSystem.playMotion() is deliberately a plain public method,
// not something that starts itself — nothing in Presentation/World knows
// when "an entity worth swaying" comes into existence. Content opts in
// generically by setting one field, `renderable.ambientMotion` (a
// MotionClipRegistry id) — this function is the ONE place that field is
// ever read, and it never mentions any specific entity type (not "willow",
// not any future ambient-motion content). A composition root calls this
// once, right after building its PresentationSystem, so every entity that
// already exists in the world when the scene starts gets its authored
// ambient clip running before the first frame renders.
//
// This intentionally does NOT run every frame or watch for entities added
// later — spawning-with-ambient-motion is a "call playMotion yourself at
// spawn time" case (see src/content/ContentRegistry.js's `create()`
// factories), the same way Cyclops Map/Engine don't auto-detect newly
// placed entities for anything else presentation-related either.
export function startAmbientMotion(world, presentationSystem) {
    for (const entity of world.allEntities()) {
        const clipId = entity.components.renderable?.ambientMotion;
        if (clipId) presentationSystem.playMotion(entity.id, clipId, { slot: 'ambient' });
    }
}
