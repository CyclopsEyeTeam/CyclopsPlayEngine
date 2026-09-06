// ArtCanvas — the pixel-editing surface itself (spec Part B: "input must
// feel immediate, not tied to a gameplay tick").
//
// Two different responsiveness strategies, deliberately:
//   - pencil/eraser/fill mutate the live asset (via `onLivePaint`)
//     PIXEL BY PIXEL as the pointer moves — so what you see IS the data,
//     with zero lag — while only recording enough to build ONE undoable
//     command when the stroke finishes (Part H: never one history entry
//     per pixel).
//   - line/rect/circle instead draw a translucent PREVIEW directly on this
//     canvas, touching no asset data at all until the drag ends — dragging
//     a shape around must feel just as immediate, but nothing should be
//     "half-committed" to the actual asset if you never release.
//
// This file never touches CommandHistory or the asset STORE directly — it
// only calls back into main.js (`onLivePaint`, `onStrokeCommitted`,
// `onAnchorSet`), which owns exactly how those become undoable edits. This
// keeps ArtCanvas reusable later by the Motion tool's own asset preview
// (read-only there) without dragging any undo/editing concepts along.
import { compositeAsset } from './AssetModel.js';

const DRAW_TOOLS = new Set(['pencil', 'eraser']);
const SHAPE_TOOLS = new Set(['line', 'rect', 'circle']);

export class ArtCanvas {
    /**
     * @param {HTMLCanvasElement} canvas
     * @param {{
     *   getAsset():object, getActiveLayerId():string, getTool():string,
     *   getPaletteKey():string|null, getPixelSize():number, getShowAnchor():boolean,
     *   onLivePaint(layerId:string,x:number,y:number,value:string|null):void,
     *   onStrokeCommitted(layerId:string, writes:{x:number,y:number,from:string|null,to:string|null}[]):void,
     *   onAnchorSet(x:number,y:number):void,
     *   onHover(coords:{x:number,y:number}|null):void,
     * }} options
     */
    constructor(canvas, options) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.options = options;
        this._stroke = null;
        this._shapeStart = null;
        this._shapeEnd = null;
        this._pointerDown = false;

        canvas.addEventListener('pointerdown', (e) => this._onPointerDown(e));
        canvas.addEventListener('pointermove', (e) => this._onPointerMove(e));
        window.addEventListener('pointerup', (e) => this._onPointerUp(e));
        canvas.addEventListener('pointerleave', () => this.options.onHover?.(null));
        canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    _toPixel(evt) {
        const rect = this.canvas.getBoundingClientRect();
        const pixelSize = this.options.getPixelSize();
        const x = Math.floor((evt.clientX - rect.left) / pixelSize);
        const y = Math.floor((evt.clientY - rect.top) / pixelSize);
        return { x, y };
    }

    _inBounds(asset, x, y) {
        return x >= 0 && y >= 0 && x < asset.width && y < asset.height;
    }

    _onPointerDown(evt) {
        if (evt.button !== 0) return;
        this._pointerDown = true;
        const { x, y } = this._toPixel(evt);
        const tool = this.options.getTool();
        const asset = this.options.getAsset();
        if (!this._inBounds(asset, x, y)) return;

        if (tool === 'anchor') {
            this.options.onAnchorSet(x, y);
            return;
        }
        if (tool === 'fill') {
            this._floodFill(x, y);
            return;
        }
        if (DRAW_TOOLS.has(tool)) {
            this._stroke = new Map();
            this._paintAt(x, y);
            this.render();
        } else if (SHAPE_TOOLS.has(tool)) {
            this._shapeStart = { x, y };
            this._shapeEnd = { x, y };
            this.render();
        }
    }

    _onPointerMove(evt) {
        const { x, y } = this._toPixel(evt);
        const asset = this.options.getAsset();
        this.options.onHover?.(this._inBounds(asset, x, y) ? { x, y } : null);
        if (!this._pointerDown) return;
        const tool = this.options.getTool();
        if (DRAW_TOOLS.has(tool) && this._stroke) {
            this._paintAt(x, y);
            this.render();
        } else if (SHAPE_TOOLS.has(tool) && this._shapeStart) {
            this._shapeEnd = { x, y };
            this.render();
        }
    }

    _onPointerUp() {
        if (!this._pointerDown) return;
        this._pointerDown = false;
        const tool = this.options.getTool();
        if (DRAW_TOOLS.has(tool) && this._stroke) {
            this._commitStroke();
            this._stroke = null;
        } else if (SHAPE_TOOLS.has(tool) && this._shapeStart) {
            this._commitShape(tool);
            this._shapeStart = null;
            this._shapeEnd = null;
        }
        this.render();
    }

    _paintAt(x, y) {
        const asset = this.options.getAsset();
        if (!this._inBounds(asset, x, y)) return;
        const layerId = this.options.getActiveLayerId();
        const layer = asset.layers.find((l) => l.id === layerId);
        if (!layer) return;
        const key = `${x},${y}`;
        if (!this._stroke.has(key)) {
            this._stroke.set(key, { x, y, from: layer.pixels[y * asset.width + x] });
        }
        const value = this.options.getTool() === 'eraser' ? null : this.options.getPaletteKey();
        this._stroke.get(key).to = value;
        this.options.onLivePaint(layerId, x, y, value);
    }

    _commitStroke() {
        if (this._stroke.size === 0) return;
        const writes = [...this._stroke.values()].filter((w) => w.from !== w.to);
        if (writes.length === 0) return;
        this.options.onStrokeCommitted(this.options.getActiveLayerId(), writes);
    }

    _floodFill(startX, startY) {
        const asset = this.options.getAsset();
        const layerId = this.options.getActiveLayerId();
        const layer = asset.layers.find((l) => l.id === layerId);
        if (!layer) return;
        const target = layer.pixels[startY * asset.width + startX];
        const replacement = this.options.getPaletteKey();
        if (target === replacement) return;

        const writes = [];
        const seen = new Set();
        const stack = [[startX, startY]];
        while (stack.length) {
            const [x, y] = stack.pop();
            if (!this._inBounds(asset, x, y)) continue;
            const key = `${x},${y}`;
            if (seen.has(key)) continue;
            seen.add(key);
            const idx = y * asset.width + x;
            if (layer.pixels[idx] !== target) continue;
            writes.push({ x, y, from: target, to: replacement });
            this.options.onLivePaint(layerId, x, y, replacement);
            stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
        }
        this.render();
        if (writes.length) this.options.onStrokeCommitted(layerId, writes);
    }

    _shapePixels(tool, start, end) {
        const pixels = [];
        if (tool === 'line') {
            // Bresenham
            let x0 = start.x, y0 = start.y;
            const x1 = end.x, y1 = end.y;
            const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
            const dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
            let err = dx + dy;
            for (;;) {
                pixels.push({ x: x0, y: y0 });
                if (x0 === x1 && y0 === y1) break;
                const e2 = 2 * err;
                if (e2 >= dy) { err += dy; x0 += sx; }
                if (e2 <= dx) { err += dx; y0 += sy; }
            }
        } else if (tool === 'rect') {
            const minX = Math.min(start.x, end.x), maxX = Math.max(start.x, end.x);
            const minY = Math.min(start.y, end.y), maxY = Math.max(start.y, end.y);
            for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) pixels.push({ x, y });
        } else if (tool === 'circle') {
            const cx = start.x, cy = start.y;
            const r = Math.round(Math.hypot(end.x - start.x, end.y - start.y));
            for (let y = cy - r; y <= cy + r; y++) {
                for (let x = cx - r; x <= cx + r; x++) {
                    if (Math.hypot(x - cx, y - cy) <= r + 0.5) pixels.push({ x, y });
                }
            }
        }
        return pixels;
    }

    _commitShape(tool) {
        const asset = this.options.getAsset();
        const layerId = this.options.getActiveLayerId();
        const layer = asset.layers.find((l) => l.id === layerId);
        if (!layer) return;
        const value = this.options.getPaletteKey();
        const seen = new Set();
        const writes = [];
        for (const { x, y } of this._shapePixels(tool, this._shapeStart, this._shapeEnd)) {
            if (!this._inBounds(asset, x, y)) continue;
            const key = `${x},${y}`;
            if (seen.has(key)) continue;
            seen.add(key);
            const from = layer.pixels[y * asset.width + x];
            if (from === value) continue;
            writes.push({ x, y, from, to: value });
        }
        if (writes.length) {
            for (const w of writes) this.options.onLivePaint(layerId, w.x, w.y, w.to);
            this.options.onStrokeCommitted(layerId, writes);
        }
    }

    /** Full redraw. Cheap enough to call on every edit for a canvas this small (Part P is about avoiding PER-FRAME recompute of unchanged data — this only runs when something actually changed). */
    render() {
        const asset = this.options.getAsset();
        const pixelSize = this.options.getPixelSize();
        this.canvas.width = asset.width * pixelSize;
        this.canvas.height = asset.height * pixelSize;
        const ctx = this.ctx;

        // Checkerboard so transparent pixels read as "empty," not "black."
        for (let y = 0; y < asset.height; y++) {
            for (let x = 0; x < asset.width; x++) {
                ctx.fillStyle = (x + y) % 2 === 0 ? '#2a2f36' : '#23272d';
                ctx.fillRect(x * pixelSize, y * pixelSize, pixelSize, pixelSize);
            }
        }

        const composited = compositeAsset(asset);
        for (let i = 0; i < composited.length; i++) {
            const resolved = composited[i];
            if (!resolved) continue;
            const x = i % asset.width;
            const y = Math.floor(i / asset.width);
            ctx.globalAlpha = resolved.alpha;
            ctx.fillStyle = resolved.hex;
            ctx.fillRect(x * pixelSize, y * pixelSize, pixelSize, pixelSize);
        }
        ctx.globalAlpha = 1;

        // Uncommitted shape preview — never touches asset data.
        if (this._shapeStart && this._shapeEnd) {
            const tool = this.options.getTool();
            const resolved = this._previewColor();
            ctx.fillStyle = resolved?.hex ?? '#ffffff';
            ctx.globalAlpha = 0.55;
            for (const { x, y } of this._shapePixels(tool, this._shapeStart, this._shapeEnd)) {
                if (!this._inBounds(asset, x, y)) continue;
                ctx.fillRect(x * pixelSize, y * pixelSize, pixelSize, pixelSize);
            }
            ctx.globalAlpha = 1;
        }

        if (this.options.getShowAnchor()) {
            const { x, y } = asset.anchor;
            const cx = (x + 0.5) * pixelSize, cy = (y + 0.5) * pixelSize;
            ctx.strokeStyle = '#29b6f6';
            ctx.lineWidth = Math.max(1, pixelSize / 8);
            ctx.beginPath();
            ctx.moveTo(cx - pixelSize / 2, cy);
            ctx.lineTo(cx + pixelSize / 2, cy);
            ctx.moveTo(cx, cy - pixelSize / 2);
            ctx.lineTo(cx, cy + pixelSize / 2);
            ctx.stroke();
        }
    }

    _previewColor() {
        const asset = this.options.getAsset();
        const key = this.options.getPaletteKey();
        if (key == null || !asset.palette[key]) return null;
        try {
            // Cheap, resolved fresh — this is a preview swatch, not a
            // per-pixel image-processing loop.
            return compositeAsset({ ...asset, layers: [{ id: '_preview', visible: true, pixels: [key] }] })[0];
        } catch {
            return null;
        }
    }
}
