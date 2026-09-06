// MotionDebugOverlay — Cyclops Motion's own F3 panel (spec Part G: expose
// "preview update time, active clip, playhead time, active tracks").
// Reuses the same `.cyclops-debug-overlay` styling as the runtime's and
// Cyclops Art's own F3 panels.
export class MotionDebugOverlay {
    constructor(hostElement) {
        this.el = document.createElement('div');
        this.el.className = 'cyclops-debug-overlay';
        this.el.hidden = true;
        hostElement.appendChild(this.el);

        this.el.innerHTML = `
            <div class="cyclops-debug-overlay__section">
                <strong>Cyclops Motion Debug (F3)</strong>
                <div>Preview update time: <span data-field="previewUpdateMs"></span> ms</div>
                <div>Active clip: <span data-field="clipId"></span></div>
                <div>Playhead: <span data-field="playheadMs"></span> ms / <span data-field="duration"></span> ms</div>
                <div>Active tracks: <span data-field="trackCount"></span></div>
                <div>Playing: <span data-field="playing"></span></div>
                <div>Undo/redo depth: <span data-field="historyDepth"></span></div>
            </div>
            <div class="cyclops-debug-overlay__section">
                <strong>Resolved PresentationState at playhead</strong>
                <pre data-field="state"></pre>
            </div>
            <div class="cyclops-debug-overlay__section">
                <strong>Recent motion.* observations</strong>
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
        this._fields.previewUpdateMs.textContent = data.previewUpdateMs.toFixed(3);
        this._fields.clipId.textContent = data.clipId;
        this._fields.playheadMs.textContent = Math.round(data.playheadMs);
        this._fields.duration.textContent = data.duration;
        this._fields.trackCount.textContent = data.trackCount;
        this._fields.playing.textContent = data.playing ? 'yes' : 'no';
        this._fields.historyDepth.textContent = `${data.undoCount} undo / ${data.redoCount} redo`;
        this._fields.state.textContent = JSON.stringify(data.resolvedState, null, 2);
        this._fields.observations.textContent = data.recentObservations.length
            ? data.recentObservations.map((o) => `${o.type} | ${JSON.stringify(o.detail ?? {})}`).reverse().join('\n')
            : '(none yet)';
    }
}
