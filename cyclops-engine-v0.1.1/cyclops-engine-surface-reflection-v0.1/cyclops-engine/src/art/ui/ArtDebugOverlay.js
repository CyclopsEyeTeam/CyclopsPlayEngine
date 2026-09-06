// ArtDebugOverlay — Cyclops Art's own F3 panel (spec Part G: "expose
// editor diagnostics... don't bury normal UI in performance numbers;
// detailed metrics can stay behind F3/debug mode"). Reuses the exact same
// `.cyclops-debug-overlay` styling the runtime's DebugOverlay.js already
// established (see style.css) — Art loads style.css alongside its own
// art-style.css for exactly this, rather than inventing a second look.
export class ArtDebugOverlay {
    constructor(hostElement) {
        this.el = document.createElement('div');
        this.el.className = 'cyclops-debug-overlay';
        this.el.hidden = true;
        hostElement.appendChild(this.el);

        this.el.innerHTML = `
            <div class="cyclops-debug-overlay__section">
                <strong>Cyclops Art Debug (F3)</strong>
                <div>Canvas update time: <span data-field="canvasUpdateMs"></span> ms</div>
                <div>Asset: <span data-field="assetId"></span> (<span data-field="dimensions"></span>)</div>
                <div>Active layer: <span data-field="activeLayer"></span></div>
                <div>Active tool: <span data-field="tool"></span></div>
                <div>Palette entries: <span data-field="paletteCount"></span></div>
                <div>Undo/redo depth: <span data-field="historyDepth"></span></div>
            </div>
            <div class="cyclops-debug-overlay__section">
                <strong>Recent art.* observations</strong>
                <pre data-field="observations"></pre>
            </div>
        `;
        this._fields = {};
        for (const node of this.el.querySelectorAll('[data-field]')) this._fields[node.getAttribute('data-field')] = node;
    }

    toggle() {
        this.el.hidden = !this.el.hidden;
        return !this.el.hidden;
    }

    get isVisible() { return !this.el.hidden; }

    update(data) {
        if (this.el.hidden) return;
        this._fields.canvasUpdateMs.textContent = data.canvasUpdateMs.toFixed(3);
        this._fields.assetId.textContent = data.assetId;
        this._fields.dimensions.textContent = `${data.width}x${data.height}`;
        this._fields.activeLayer.textContent = data.activeLayer ?? 'none';
        this._fields.tool.textContent = data.tool;
        this._fields.paletteCount.textContent = data.paletteCount;
        this._fields.historyDepth.textContent = `${data.undoCount} undo / ${data.redoCount} redo`;
        this._fields.observations.textContent = data.recentObservations.length
            ? data.recentObservations.map((o) => `${o.type} | ${JSON.stringify(o.detail ?? {})}`).reverse().join('\n')
            : '(none yet)';
    }
}
