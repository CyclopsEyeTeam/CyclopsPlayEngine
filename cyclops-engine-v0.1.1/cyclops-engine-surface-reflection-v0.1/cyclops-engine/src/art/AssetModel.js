// AssetModel — Cyclops's shared creative asset representation (spec Part A:
// "Art and Motion must be built on ONE coherent asset model. NEVER
// duplicate artwork in order to animate it.").
//
// This is DATA plus pure functions over that data — no canvas, no DOM, no
// tool UI (Cyclops Art, src/art/, is the editor that authors this data;
// this file is what it authors). That split is what lets this module be
// unit-tested with plain Node and reused unchanged by three very different
// consumers: the Art tool (editing), the Motion tool (previewing an asset
// while scrubbing a clip), and the runtime renderer (drawing it).
//
// ---- SHAPE -----------------------------------------------------------
//
//   {
//     id, name,
//     width, height,            // pixel resolution — configurable (16/32/64/128,
//                                // see spec), never hardcoded to one size
//     layers: [
//       { id, name, visible, pixels: [w*h entries, each a palette key
//         string or null (transparent)] },
//       ...                     // draw order: index 0 first (bottom)
//     ],
//     palette: { [key]: InfiniteColorDefinition },   // see src/color/InfiniteColor.js
//     anchor: { x, y },         // THE pivot/anchor point, in pixel space —
//                                // shared by Map placement, Motion's offset
//                                // tracks, Depth's ground reference, and the
//                                // Renderer's draw origin. Never a second,
//                                // per-tool pivot (spec: "never maintained
//                                // as separate incompatible pivots").
//     depth: null | {           // OPTIONAL — a flat image with no `depth`
//                                // block is still a completely valid asset
//                                // (spec: "Depth optional, never forced").
//       groundAnchor: { x, y }, // where entity.position lands within this
//                                // asset — defaults to `anchor` when a
//                                // depth block exists but omits it.
//       occludes: boolean,      // maps 1:1 onto the ACTUAL, already-shipped
//                                // DepthSystem.js flag `renderable.occludes`
//                                // (see that file) — this is deliberately
//                                // NOT a richer "visual layers / relative
//                                // depth / occlusion classification" model,
//                                // because the real DepthSystem doesn't
//                                // have one yet either (see its own header:
//                                // "depth layers / internal parallax...
//                                // deliberately does NOT build"). Inventing
//                                // a second, fancier depth model here that
//                                // the renderer can't actually act on would
//                                // be exactly the "fake missing systems"
//                                // Part E forbids.
//     },
//   }
//
// An Art Layer is explicitly NOT automatically a Depth Layer (spec Part B)
// — `depth` above is one flat block per ASSET, not per layer. Ordinary
// layer order (bottom-to-top in the `layers` array) only ever affects how
// pixels composite within this one asset; it says nothing about the
// entity's draw order relative to other entities (that's still
// DepthSystem's `sortEntitiesForDrawOrder`, driven by `entity.position`).
//
// Deliberately absent from this shape, by design (spec "Art Save Format":
// "must NOT serialize editor-only state"): selected tool, zoom/pan,
// hover/temporary selection. There is simply no field for any of that —
// the Art tool keeps it in its own in-memory UI state, never here.

import { resolveInfiniteColor } from '../color/InfiniteColor.js';

export const MIN_RESOLUTION = 8;
export const MAX_RESOLUTION = 256;

function emptyPixels(width, height) {
    return new Array(width * height).fill(null);
}

/** A new, blank asset: one empty layer, no palette entries yet, anchor at bottom-center (a sensible default ground point for a standing object). */
export function createAsset({ id, name = id, width = 32, height = 32 } = {}) {
    return {
        id,
        name,
        width,
        height,
        layers: [createLayer({ id: 'layer-1', name: 'Layer 1' }, width, height)],
        palette: {},
        anchor: { x: Math.floor(width / 2), y: height - 1 },
        depth: null,
    };
}

export function createLayer({ id, name = id } = {}, width, height) {
    return { id, name, visible: true, pixels: emptyPixels(width, height) };
}

// ---- layer operations (pure: return a NEW asset, never mutate the input) ----
//
// Each of these corresponds to exactly one undoable, semantically-named
// Cyclops Art operation (spec Part H/K: "a full stroke = one undoable
// command"; "art.layerCreated / art.layerMoved / ..."). The Art tool's
// CommandHistory (reusing src/map/CommandHistory.js — see that file) wraps
// these in `{do, undo}` commands; this module itself has no undo concept.

export function addLayer(asset, layer) {
    return { ...asset, layers: [...asset.layers, layer] };
}

export function removeLayer(asset, layerId) {
    return { ...asset, layers: asset.layers.filter((l) => l.id !== layerId) };
}

export function renameLayer(asset, layerId, name) {
    return { ...asset, layers: asset.layers.map((l) => (l.id === layerId ? { ...l, name } : l)) };
}

export function setLayerVisible(asset, layerId, visible) {
    return { ...asset, layers: asset.layers.map((l) => (l.id === layerId ? { ...l, visible } : l)) };
}

/** Move a layer to `toIndex` in the draw-order array (0 = bottom). */
export function reorderLayer(asset, layerId, toIndex) {
    const layers = [...asset.layers];
    const fromIndex = layers.findIndex((l) => l.id === layerId);
    if (fromIndex === -1) return asset;
    const [layer] = layers.splice(fromIndex, 1);
    layers.splice(Math.max(0, Math.min(layers.length, toIndex)), 0, layer);
    return { ...asset, layers };
}

// ---- pixel operations --------------------------------------------------

function pixelIndex(asset, x, y) {
    if (x < 0 || y < 0 || x >= asset.width || y >= asset.height) return -1;
    return y * asset.width + x;
}

/** The raw palette-key (or null) stored at (x,y) on one layer — not a resolved colour. */
export function getPixel(asset, layerId, x, y) {
    const layer = asset.layers.find((l) => l.id === layerId);
    const i = pixelIndex(asset, x, y);
    if (!layer || i < 0) return null;
    return layer.pixels[i];
}

/**
 * Set one pixel to a palette key (or null to erase). Pure — returns a new
 * asset. A single pointer stroke touches many pixels; the Art tool is
 * responsible for batching a whole stroke into ONE CommandHistory entry
 * (spec Part H), not calling this once per undo step.
 */
export function setPixel(asset, layerId, x, y, paletteKey) {
    const i = pixelIndex(asset, x, y);
    if (i < 0) return asset;
    return {
        ...asset,
        layers: asset.layers.map((l) => {
            if (l.id !== layerId) return l;
            const pixels = l.pixels.slice();
            pixels[i] = paletteKey;
            return { ...l, pixels };
        }),
    };
}

// ---- palette (Infinite Colour identities, not flat hex — "COLOUR IS DATA") ----

export function setPaletteEntry(asset, key, colorDef) {
    return { ...asset, palette: { ...asset.palette, [key]: colorDef } };
}

export function removePaletteEntry(asset, key) {
    const palette = { ...asset.palette };
    delete palette[key];
    return { ...asset, palette };
}

// ---- anchor / depth -----------------------------------------------------

export function setAnchor(asset, x, y) {
    return { ...asset, anchor: { x, y } };
}

/** Attach (or update) optional Depth metadata. Passing `null` removes it — a flat image is always a valid asset without one. */
export function setDepthMeta(asset, depth) {
    return { ...asset, depth };
}

// ---- resolution / composition -------------------------------------------
//
// PERFORMANCE (spec Part P): this composites the STRUCTURED palette
// definitions into concrete display colours. It is meant to be called
// ONCE whenever the authored asset actually changes (a stroke committed, a
// palette entry edited) — never per rendered frame. The runtime/Art-tool
// caller is responsible for caching the result and only recomputing it on
// a real edit; see AssetRegistry.js for that caching. `extraInfluence` lets
// a caller (a live Art-tool preview showing a temporary Presentation
// effect) preview a transient influence without that ever reaching this
// function's OWN palette data — resolveInfiniteColor() never mutates its
// colorDef argument (see that file).
export function resolvePixelColor(asset, paletteKey, ...extraInfluence) {
    if (paletteKey == null) return null;
    const colorDef = asset.palette[paletteKey];
    if (!colorDef) return null;
    return resolveInfiniteColor(colorDef, ...extraInfluence);
}

/**
 * Flatten every visible layer (bottom to top) into one resolved pixel
 * buffer: an array of `{hex, alpha}|null` of length width*height. This is
 * the "compositing" Part P describes as acceptable to do once per change —
 * still no actual image/canvas object, just plain resolved colour data, so
 * it stays trivially testable without a DOM.
 */
export function compositeAsset(asset, ...extraInfluence) {
    const buffer = new Array(asset.width * asset.height).fill(null);
    for (const layer of asset.layers) {
        if (!layer.visible) continue;
        for (let i = 0; i < layer.pixels.length; i++) {
            const key = layer.pixels[i];
            if (key == null) continue; // transparent — layer below (already composited) shows through
            const resolved = resolvePixelColor(asset, key, ...extraInfluence);
            if (resolved) buffer[i] = resolved;
        }
    }
    return buffer;
}

// ---- validation / (de)serialization --------------------------------------
//
// The asset object above IS the save format — `JSON.stringify(asset)` is
// already a complete, clean save file (no editor-only fields ever entered
// it in the first place). `toJSON`/`fromJSON` exist mainly as a documented,
// validated entry point rather than because any transformation is needed.

export function isValidAsset(asset) {
    if (!asset || typeof asset !== 'object') return false;
    if (typeof asset.id !== 'string' || !asset.id) return false;
    if (!Number.isInteger(asset.width) || !Number.isInteger(asset.height)) return false;
    if (asset.width < MIN_RESOLUTION || asset.height < MIN_RESOLUTION) return false;
    if (!Array.isArray(asset.layers) || asset.layers.length === 0) return false;
    return asset.layers.every((l) => Array.isArray(l.pixels) && l.pixels.length === asset.width * asset.height);
}

export function toJSON(asset) {
    return JSON.stringify(asset);
}

export function fromJSON(json) {
    const asset = JSON.parse(json);
    if (!isValidAsset(asset)) throw new Error('AssetModel.fromJSON: invalid or corrupt asset data');
    return asset;
}
