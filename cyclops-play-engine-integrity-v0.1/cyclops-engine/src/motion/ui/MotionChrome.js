// MotionChrome — Cyclops Motion's header (New/Save/Load/Undo/Redo), track
// controls (Add/Remove Track), and transport (Play/Pause/Stop/Loop +
// timeline zoom). Pure DOM wiring, same spirit as Cyclops Map/Art's chrome.

const SUGGESTED_PROPERTIES = [
    'rotation', 'scale', 'offsetX', 'offsetY', 'opacity', 'brightness', 'elevation', 'depth',
    'colorInfluence.warmth', 'colorInfluence.coolness', 'colorInfluence.lightness', 'colorInfluence.saturation',
];

export class MotionChrome {
    /**
     * @param {{ header:HTMLElement, transport:HTMLElement, status:HTMLElement }} hosts
     * @param {{
     *   onSaveLocal():void, onDownload():void, onUploadFile(file:File):void,
     *   onUndo():void, onRedo():void,
     *   onCreateNew({id,duration,loop,previewAssetId}):void,
     *   onAddTrack(property:string):void,
     *   onPlay():void, onPause():void, onStop():void, onToggleLoop(on:boolean):void,
     *   onZoomChange(pixelsPerMs:number):void,
     *   onSetPreviewAsset(assetId:string):void,
     * }} options
     */
    constructor({ header, transport, status }, options) {
        this.options = options;
        this._buildHeader(header);
        this._buildTransport(transport);
        this.statusEl = status;
        this.statusEl.className = 'cyclops-motion-status';
        this._renderStatus();
    }

    _buildHeader(header) {
        header.className = 'cyclops-motion-header';

        this.titleEl = document.createElement('div');
        this.titleEl.className = 'cyclops-motion-header__title';
        header.appendChild(this.titleEl);
        this._setTitle('untitled', false);

        const actions = document.createElement('div');
        actions.className = 'cyclops-motion-header__actions';
        header.appendChild(actions);

        this._button(actions, 'New', () => { this.newForm.hidden = !this.newForm.hidden; });
        this.undoButton = this._button(actions, 'Undo', () => this.options.onUndo());
        this.redoButton = this._button(actions, 'Redo', () => this.options.onRedo());
        this._button(actions, 'Save', () => this.options.onSaveLocal());
        this._button(actions, 'Download JSON', () => this.options.onDownload());

        const uploadLabel = document.createElement('label');
        uploadLabel.className = 'cyclops-motion-btn cyclops-motion-upload-label';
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

        this.newForm = document.createElement('div');
        this.newForm.className = 'cyclops-motion-newform';
        this.newForm.hidden = true;
        const idInput = document.createElement('input');
        idInput.type = 'text';
        idInput.placeholder = 'clip id';
        this.newForm.appendChild(idInput);
        const durationInput = document.createElement('input');
        durationInput.type = 'number';
        durationInput.value = '1000';
        durationInput.min = '10';
        durationInput.title = 'duration (ms)';
        this.newForm.appendChild(durationInput);
        const loopLabel = document.createElement('label');
        loopLabel.className = 'cyclops-motion-checkbox-row';
        const loopCheckbox = document.createElement('input');
        loopCheckbox.type = 'checkbox';
        loopLabel.appendChild(loopCheckbox);
        loopLabel.appendChild(document.createTextNode('loop'));
        this.newForm.appendChild(loopLabel);
        const createBtn = this._button(this.newForm, 'Create', () => {
            const id = idInput.value.trim();
            if (!id) return;
            this.options.onCreateNew({ id, duration: Number(durationInput.value) || 1000, loop: loopCheckbox.checked, previewAssetId: null });
            this.newForm.hidden = true;
            idInput.value = '';
        });
        createBtn.className = 'cyclops-motion-btn cyclops-motion-btn--play';
        header.appendChild(this.newForm);
    }

    _buildTransport(transport) {
        transport.className = 'cyclops-motion-transport';

        const row1 = document.createElement('div');
        row1.className = 'cyclops-motion-transport__row';

        this.playButton = this._button(row1, 'Play', () => this.options.onPlay());
        this._button(row1, 'Pause', () => this.options.onPause());
        this._button(row1, 'Stop', () => this.options.onStop());

        const loopLabel = document.createElement('label');
        loopLabel.className = 'cyclops-motion-checkbox-row';
        this.loopCheckbox = document.createElement('input');
        this.loopCheckbox.type = 'checkbox';
        this.loopCheckbox.addEventListener('change', () => this.options.onToggleLoop(this.loopCheckbox.checked));
        loopLabel.appendChild(this.loopCheckbox);
        loopLabel.appendChild(document.createTextNode('Loop playback'));
        row1.appendChild(loopLabel);

        const zoomLabel = document.createElement('span');
        zoomLabel.className = 'cyclops-motion-transport__label';
        zoomLabel.textContent = 'Timeline zoom:';
        row1.appendChild(zoomLabel);
        for (const pxPerMs of [0.2, 0.4, 0.8]) {
            this._button(row1, `${pxPerMs}px/ms`, () => this.options.onZoomChange(pxPerMs));
        }
        transport.appendChild(row1);

        const row2 = document.createElement('div');
        row2.className = 'cyclops-motion-transport__row';

        const trackLabel = document.createElement('span');
        trackLabel.className = 'cyclops-motion-transport__label';
        trackLabel.textContent = 'Add track:';
        row2.appendChild(trackLabel);

        this.propertySelect = document.createElement('select');
        for (const prop of SUGGESTED_PROPERTIES) {
            const opt = document.createElement('option');
            opt.value = prop;
            opt.textContent = prop;
            this.propertySelect.appendChild(opt);
        }
        row2.appendChild(this.propertySelect);
        const customInput = document.createElement('input');
        customInput.type = 'text';
        customInput.placeholder = 'or a custom property path';
        row2.appendChild(customInput);
        this._button(row2, '+ Add Track', () => {
            const property = customInput.value.trim() || this.propertySelect.value;
            this.options.onAddTrack(property);
            customInput.value = '';
        });

        const previewLabel = document.createElement('span');
        previewLabel.className = 'cyclops-motion-transport__label';
        previewLabel.textContent = 'Preview asset id:';
        row2.appendChild(previewLabel);
        const previewInput = document.createElement('input');
        previewInput.type = 'text';
        previewInput.placeholder = 'e.g. willow';
        previewInput.addEventListener('change', () => this.options.onSetPreviewAsset(previewInput.value.trim() || null));
        this.previewAssetInput = previewInput;
        row2.appendChild(previewInput);

        transport.appendChild(row2);
    }

    _button(host, label, onClick) {
        const button = document.createElement('button');
        button.className = 'cyclops-motion-btn';
        button.textContent = label;
        button.addEventListener('click', onClick);
        host.appendChild(button);
        return button;
    }

    setPreviewAssetId(id) {
        this.previewAssetInput.value = id ?? '';
    }

    setPlaying(playing) {
        this.playButton.classList.toggle('active', playing);
    }

    setLoop(on) {
        this.loopCheckbox.checked = !!on;
    }

    setTitle(id, dirty) {
        this._setTitle(id, dirty);
    }

    _setTitle(id, dirty) {
        this.titleEl.textContent = `CYCLOPS MOTION — ${id}${dirty ? ' *' : ''}`;
    }

    setUndoRedoEnabled(canUndo, canRedo) {
        this.undoButton.disabled = !canUndo;
        this.redoButton.disabled = !canRedo;
    }

    setStatus({ playheadMs, duration, trackCount, selected }) {
        this._status = { playheadMs, duration, trackCount, selected };
        this._renderStatus();
    }

    _renderStatus() {
        const s = this._status ?? { playheadMs: 0, duration: 0, trackCount: 0, selected: null };
        const selText = s.selected ? `${s.selected.property} @ ${s.selected.t}ms = ${s.selected.value}` : 'none';
        this.statusEl.textContent = `Playhead: ${Math.round(s.playheadMs)}ms / ${s.duration}ms  |  Tracks: ${s.trackCount}  |  Selected keyframe: ${selText}`;
    }
}
