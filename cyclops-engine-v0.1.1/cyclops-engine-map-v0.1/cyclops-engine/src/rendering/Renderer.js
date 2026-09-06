// Renderer — the rendering boundary.
//
// This is the ONLY contract gameplay/simulation code depends on. World,
// Interaction, Action, Effect, Movement — none of them import Canvas
// anything. They produce/consume plain data. A renderer's job is to take
// a `FrameState` snapshot and put pixels on a screen however it likes.
//
// v0.1 ships exactly one implementation, CanvasRenderer (Canvas 2D). A
// future WebGL/WebGPU renderer would implement this same `renderFrame`
// contract and nothing outside src/rendering/ would need to change.
//
// FrameState shape (read-only from the renderer's side — nothing here
// mutates simulation or presentation state):
//   {
//     world,               // authoritative World (simulation truth)
//     camera,              // Camera (position + viewport size)
//     activeTarget: { targetId, interactionId, state, progress, duration } | null
//     presentationSystem,  // src/presentation/PresentationSystem — resolves WHAT
//                          // an entity's current look is (scale, rotation,
//                          // opacity, brightness, shake offset, tint,
//                          // outlines — see PresentationState.js); the
//                          // renderer only asks "what does this look like
//                          // right now" via getState(entity, nowMs) and
//                          // draws exactly that. It never decides what
//                          // hover/press/impact/etc. mean.
//     nowMs,               // render-clock timestamp, for response progress
//   }
//
// Notably absent: a `hoveredEntityId`. Hover is just another presentation
// response (see PresentationSystem) — the renderer doesn't need to know
// an entity is hovered, only that its resolved state currently includes
// a brighter scale and an outline.

export class Renderer {
    /** @param {object} frameState */
    renderFrame(frameState) {
        throw new Error('Renderer.renderFrame() must be implemented by a subclass');
    }
}
