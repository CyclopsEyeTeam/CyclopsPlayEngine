// Chrome — the header bar (title/dirty-state/Undo/Redo/Save/Load/Play) and
// the footer status bar (spec section 2's conceptual layout). Pure DOM
// wiring; all the actual behavior lives in main.js/EditorInput.js and is
// handed in as callbacks.

export class Chrome {
    /**
     * @param {{ header: HTMLElement, status: HTMLElement }} hosts
     * @param {{ onPlay():void, onStop():void, onSaveLocal():void,
     *           onDownload():void, onUploadFile(file:File):void,
     *           onUndo():void, onRedo():void }} options
     */
    constructor({ header, status }, options) {
        this.options = options;
        this._buildHeader(header);
        this.statusEl = status;
        this.statusEl.className = 'cyclops-map-status';
        this._renderStatus();
    }

    _buildHeader(header) {
        header.className = 'cyclops-map-header';

        this.titleEl = document.createElement('div');
        this.titleEl.className = 'cyclops-map-header__title';
        header.appendChild(this.titleEl);
        this._setTitle(false);

        const actions = document.createElement('div');
        actions.className = 'cyclops-map-header__actions';
        header.appendChild(actions);

        this.undoButton = this._button(actions, 'Undo', () => this.options.onUndo());
        this.redoButton = this._button(actions, 'Redo', () => this.options.onRedo());
        this._button(actions, 'Save', () => this.options.onSaveLocal());
        this._button(actions, 'Download JSON', () => this.options.onDownload());

        const uploadLabel = document.createElement('label');
        uploadLabel.className = 'cyclops-map-btn cyclops-map-upload-label';
        uploadLabel.textContent = 'Load JSON';
        const uploadInput = document.createElement('input');
        uploadInput.type = 'file';
        uploadInput.accept = 'application/json';
        uploadInput.hidden = true;
        uploadInput.addEventListener('change', () => {
            if (uploadInput.files[0]) this.options.onUploadFile(uploadInput.files[0]);
            uploadInput.value = '';
        });
        uploadLabel.appendChild(uploadInput);
        actions.appendChild(uploadLabel);

        this.playButton = this._button(actions, 'PLAY', () => this._togglePlay(), 'cyclops-map-btn--play');
        this._editorOnlyButtons = [this.undoButton, this.redoButton];
    }

    _button(host, label, onClick, extraClass) {
        const button = document.createElement('button');
        button.className = 'cyclops-map-btn' + (extraClass ? ` ${extraClass}` : '');
        button.textContent = label;
        button.addEventListener('click', onClick);
        host.appendChild(button);
        return button;
    }

    _togglePlay() {
        if (this._playing) this.options.onStop();
        else this.options.onPlay();
    }

    /** Called by main.js once Play mode actually starts/stops (not directly by the button, so Stop can also be triggered elsewhere consistently). */
    setPlaying(playing) {
        this._playing = playing;
        this.playButton.textContent = playing ? 'STOP' : 'PLAY';
        this.playButton.classList.toggle('cyclops-map-btn--stop', playing);
    }

    setDirty(dirty) {
        this._setTitle(dirty);
    }

    _setTitle(dirty) {
        this.titleEl.textContent = `CYCLOPS MAP${dirty ? ' *' : ''}`;
    }

    setUndoRedoEnabled(canUndo, canRedo) {
        this.undoButton.disabled = !canUndo;
        this.redoButton.disabled = !canRedo;
    }

    setStatus({ tool, coords, entityCount, playing }) {
        this._status = { tool, coords, entityCount, playing };
        this._renderStatus();
    }

    _renderStatus() {
        const s = this._status ?? { tool: 'select', coords: null, entityCount: 0, playing: false };
        const coordText = s.coords ? `(${Math.round(s.coords.x)}, ${Math.round(s.coords.y)})` : '—';
        this.statusEl.textContent = s.playing
            ? 'PLAYING — press STOP to return to editing'
            : `Tool: ${s.tool}  |  Cursor: ${coordText}  |  Entities: ${s.entityCount}`;
    }
}
