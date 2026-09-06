// AssetRegistry — a runtime catalog of saved Cyclops Art assets, the same
// pattern as ContentRegistry (placeable entity definitions) and
// MotionClipRegistry (saved MotionClips). An entity's `renderable.assetId`
// (see CanvasRenderer.js) is resolved through here at draw time — content
// never imports a specific asset's JSON directly.
//
// This is also where Part P's performance rule actually gets enforced at
// the data layer: `getCompositedPixels` resolves every pixel's Infinite
// Colour definition into a concrete {hex, alpha} ONCE per registration
// (i.e. once whenever the authored asset actually changes) and caches the
// result, rather than doing that per-pixel resolution again on every
// rendered frame. CanvasRenderer.js takes this cached buffer and is the
// one place that turns it into an actual offscreen bitmap (a DOM/Canvas
// concern this file deliberately has no part of, so it stays plain-Node
// testable).
import { isValidAsset, compositeAsset } from './AssetModel.js';

const assets = new Map();
/** @type {Map<string, ({hex:string,alpha:number}|null)[]>} */
const compositedCache = new Map();

/** Register (or overwrite) an asset by its own `id`. Invalidates any cached composited pixels for that id — Part P: recompute on real change, not every frame. */
export function registerAsset(asset) {
    if (!isValidAsset(asset)) {
        console.warn('AssetRegistry: refusing to register an invalid asset', asset);
        return;
    }
    assets.set(asset.id, asset);
    compositedCache.delete(asset.id);
}

export function getAsset(id) {
    return assets.get(id) ?? null;
}

export function listAssets() {
    return [...assets.values()];
}

export function clearAssets() {
    assets.clear();
    compositedCache.clear();
}

/** The cached, fully-resolved pixel buffer for an asset — computed once per registration/edit, reused across every frame it's drawn. */
export function getCompositedPixels(id) {
    if (compositedCache.has(id)) return compositedCache.get(id);
    const asset = assets.get(id);
    if (!asset) return null;
    const buffer = compositeAsset(asset);
    compositedCache.set(id, buffer);
    return buffer;
}
