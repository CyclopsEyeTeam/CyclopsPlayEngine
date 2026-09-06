// AssetRenderer — the ONE place that draws a composited Cyclops Art asset
// onto a 2D canvas context. Shared by CanvasRenderer.js (drawing a runtime
// entity whose `renderable.assetId` names an Art asset) AND by Cyclops
// Motion's own preview panel (spec Part U: "do not duplicate the runtime
// renderer to build this preview... use the real Cyclops presentation/
// rendering pipeline wherever practical"). Neither caller reimplements
// "how do Art's pixels become an on-screen picture" — they both call here.
//
// PERFORMANCE (Part P): this function only ever draws pixels that were
// ALREADY resolved to hex by AssetRegistry.getCompositedPixels (cached,
// recomputed only when the authored asset changes — see that file). The
// one thing it does per DRAW call is an approximation of a live
// Presentation `colorInfluence` via a cheap `ctx.filter` string — NOT a
// second per-pixel OKLCH resolution. This is a deliberate, documented
// simplification (see README "Known limitations"): a filter-based
// hue/saturation/brightness push reads close to the real Infinite Colour
// math for small, temporary nudges (a hover, a damage flash) but is not
// pixel-identical to resolving OKLCH again with that influence baked in.
// A future renderer milestone doing this on the GPU could resolve it
// exactly, cheaply, per pixel; plain 2D canvas cannot without walking
// every pixel by hand every frame, which is exactly the "continuous
// per-pixel CPU image processing" Part P says not to do.

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} asset a Cyclops Art asset (see AssetModel.js)
 * @param {({hex:string,alpha:number}|null)[]} compositedPixels from AssetRegistry.getCompositedPixels
 * @param {{x:number,y:number,pixelScale?:number,scale?:number,rotation?:number,opacity?:number,brightness?:number,colorInfluence?:object}} transform
 *   `x,y` is where the asset's AUTHORED ANCHOR (see AssetModel.js) should land in ctx's current
 *   coordinate space — the same shared pivot Map/Motion/Depth all agree on.
 */
export function drawAssetAt(ctx, asset, compositedPixels, transform) {
    const { x, y, pixelScale = 1, scale = 1, rotation = 0, opacity = 1, brightness = 1, colorInfluence = null } = transform;
    if (!compositedPixels) return;

    ctx.save();
    ctx.translate(x, y);
    if (rotation) ctx.rotate(rotation);
    if (scale !== 1) ctx.scale(scale, scale);

    const filter = buildFilter(brightness, colorInfluence);
    if (filter !== 'none') ctx.filter = filter;

    const originX = asset.anchor.x * pixelScale;
    const originY = asset.anchor.y * pixelScale;
    for (let i = 0; i < compositedPixels.length; i++) {
        const resolved = compositedPixels[i];
        if (!resolved) continue;
        const px = i % asset.width;
        const py = Math.floor(i / asset.width);
        ctx.globalAlpha = opacity * resolved.alpha;
        ctx.fillStyle = resolved.hex;
        ctx.fillRect(px * pixelScale - originX, py * pixelScale - originY, pixelScale, pixelScale);
    }
    ctx.restore();
}

/** Cheap CSS-filter approximation of brightness + a live Infinite Colour influence — see this file's header. */
function buildFilter(brightness, colorInfluence) {
    const parts = [];
    if (brightness && brightness !== 1) parts.push(`brightness(${brightness})`);
    if (colorInfluence) {
        const warmthPush = (colorInfluence.warmth ?? 0) - (colorInfluence.coolness ?? 0);
        if (warmthPush) parts.push(`hue-rotate(${(-warmthPush * 35).toFixed(1)}deg)`);
        if (colorInfluence.saturation) parts.push(`saturate(${Math.max(0, 1 + colorInfluence.saturation).toFixed(2)})`);
        if (colorInfluence.lightness) parts.push(`brightness(${Math.max(0, 1 + colorInfluence.lightness).toFixed(2)})`);
    }
    return parts.length ? parts.join(' ') : 'none';
}
