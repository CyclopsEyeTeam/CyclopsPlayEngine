// Renderer — the rendering boundary.
//
// The ONLY contract the simulation depends on. World, Interaction,
// Action, Effects, Movement produce/consume plain data; a renderer takes
// a read-only FrameState snapshot and presents it however it likes.
// V0 ships one implementation (minimal WebGL1). A future backend
// implements the same `renderFrame` contract.
//
// FrameState (read-only — never mutated by the renderer):
//   { world, camera, cameraTarget, presentation, nowMs }
// where `presentation.appearanceFor(entity)` resolves WHAT an entity
// currently looks like from World truth, and `cameraTarget` is the
// position the camera frames this frame.

export class Renderer {
    /** @param {object} frameState */
    renderFrame(frameState) {
        throw new Error('Renderer.renderFrame() must be implemented by a subclass');
    }
}
