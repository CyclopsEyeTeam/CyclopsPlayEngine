// PreviewPanel — Cyclops Motion's live preview (spec Part B: "Motion
// Preview... changing a keyframe updates preview immediately").
//
// Deliberately reuses the REAL pieces rather than reimplementing them
// (Part U: "do not duplicate the runtime renderer to build this preview"):
//   - sampleMotionClip()/sampledToVisual() — the actual Motion sampling code
//   - PresentationState.computeState() — the actual combine logic every
//     runtime entity's presentation goes through
//   - AssetRenderer.drawAssetAt() — the actual pixel-drawing routine
//     CanvasRenderer.js uses for an asset-based runtime entity (see that
//     file) — Motion's preview canvas is not a second renderer.
import { sampleMotionClip, sampledToVisual } from '../MotionClip.js';
import { computeState } from '../../presentation/PresentationState.js';
import { getAsset, getCompositedPixels } from '../../art/AssetRegistry.js';
import { drawAssetAt } from '../../rendering/AssetRenderer.js';

export class PreviewPanel {
    /** @param {{ getClip():object, getPlayheadMs():number }} options */
    constructor(canvas, options) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.options = options;
    }

    /** Renders one frame and returns the resolved PresentationState (for the debug overlay / status readouts — no separate resolution happens there). */
    render() {
        const clip = this.options.getClip();
        const t = this.options.getPlayheadMs();
        const ctx = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        for (let y = 0; y < h; y += 16) {
            for (let x = 0; x < w; x += 16) {
                ctx.fillStyle = ((x / 16 + y / 16) % 2 === 0) ? '#1c2128' : '#171b21';
                ctx.fillRect(x, y, 16, 16);
            }
        }

        const sampled = sampleMotionClip(clip, t);
        const visual = sampledToVisual(sampled);
        const state = computeState(undefined, [{ definition: { visual }, sustained: true }], 0);

        const asset = clip.previewAssetId ? getAsset(clip.previewAssetId) : null;
        const offsetScale = asset ? Math.max(2, Math.min(w, h) / Math.max(asset.width, asset.height) / 3) : 1;
        const originX = w / 2 + (state.offsetX ?? 0) * offsetScale;
        const originY = h / 2 + (state.offsetY ?? 0) * offsetScale - (state.elevation ?? 0) * offsetScale;

        if (asset) {
            const pixels = getCompositedPixels(asset.id);
            const pixelScale = Math.min(w, h) / Math.max(asset.width, asset.height) * 0.6;
            drawAssetAt(ctx, asset, pixels, {
                x: originX,
                y: originY,
                pixelScale,
                scale: state.scale,
                rotation: state.rotation,
                opacity: state.opacity,
                brightness: state.brightness,
                colorInfluence: state.colorInfluence,
            });
        } else {
            // No referenced asset yet — still show every sampled property
            // acting on a plain placeholder, so keyframing/scrubbing is
            // useful before an asset is picked (spec: never fake a missing
            // connection, but a placeholder is not a fake asset — it's
            // clearly just a box).
            ctx.save();
            ctx.translate(originX, originY);
            ctx.rotate(state.rotation ?? 0);
            ctx.scale(state.scale ?? 1, state.scale ?? 1);
            ctx.globalAlpha = state.opacity ?? 1;
            ctx.fillStyle = '#4ea3d8';
            ctx.fillRect(-16, -16, 32, 32);
            ctx.restore();
        }

        return state;
    }
}
