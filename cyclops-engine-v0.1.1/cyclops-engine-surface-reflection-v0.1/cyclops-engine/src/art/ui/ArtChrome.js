// ArtChrome — Cyclops Art's header (New/Save/Load/Undo/Redo/zoom) and
// toolbar (draw tools + the Depth "occludes" toggle) + footer status bar.
// Pure DOM wiring, same spirit as Cyclops Map's ui/Chrome.js.

const TOOLS = [
    { key: 'pencil', label: 'Pencil' },
    { key: 'eraser', label: 'Eraser' },
    { key: 'fill', label: 'Fill' },
    { key: 'line', label: 'Line' },
    { key: 'rect', label: 'Rect' },
    { key: 'circle', label: 'Circle' },
    { key: 'anchor', label: 'Set Anchor' },
];

const ZOOM_LEVELS = [4, 8, 16, 24, 32];

export class ArtChrome {
    /**
     * @param {{ header: HTMLElement, toolbar: HTMLElement, status: HTMLElement }} hosts
     * @param {{ onNew():void, onSaveLocal():void, onDownload():void, onUploadFile(file:File):void,
     *           onUndo():void, onRedo():void, onToolChange(tool:string):void,
     *           onZoomChange(pixelSize:number):void, onToggleAnchor(visible:boolean):void,
     *           onToggleOccludes(on:boolean):void }} options
     */
    constructor({ header, toolbar, status }, options) {
        this.options = options;
        this._buildHeader(header);
        this._buildNewForm(header);
        this._buildToolbar(toolbar);
        this.statusEl = status;
        this.statusEl.className = 'cyclops-art-status';
        this._renderStatus();
    }

    _buildHeader(header) {
        header.className = 'cyclops-art-header';

        this.titleEl = document.createElement('div');
        this.titleEl.className = 'cyclops-art-header__title';
        header.appendChild(this.titleEl);
        this._setTitle('untitled', false);

        const actions = document.createElement('div');
        actions.className = 'cyclops-art-header__actions';
        header.appendChild(actions);

        this._button(actions, 'New', () => { this.newForm.hidden = !this.newForm.hidden; });
        this.undoButton = this._button(actions, 'Undo', () => this.options.onUndo());
        this.redoButton = this._button(actions, 'Redo', () => this.options.onRedo());
        this._button(actions, 'Save', () => this.options.onSaveLocal());
        this._button(actions, 'Download JSON', () => this.options.onDownload());

        const uploadLabel = document.createElement('label');
        uploadLabel.className = 'cyclops-art-btn cyclops-art-upload-label';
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
    }

    /** A small inline "New Asset" form (id/width/height) — deliberately not a window.prompt()/alert() dialog, so this stays automatable and doesn't block the page. */
    _buildNewForm(header) {
        this.newForm = document.createElement('div');
        this.newForm.className = 'cyclops-art-newform';
        this.newForm.hidden = true;

        const idInput = document.createElement('input');
        idInput.type = 'text';
        idInput.placeholder = 'asset id';
        idInput.className = 'cyclops-art-newform__id';
        this.newForm.appendChild(idInput);

        const widthSelect = document.createElement('select');
        const heightSelect = document.createElement('select');
        for (const size of [16, 32, 64, 128]) {
            for (const select of [widthSelect, heightSelect]) {
                const opt = document.createElement('option');
                opt.value = String(size);
                opt.textContent = `${size}px`;
                if (size === 32) opt.selected = true;
                select.appendChild(opt);
            }
        }
        this.newForm.appendChild(widthSelect);
        this.newForm.appendChild(document.createTextNode('×'));
        this.newForm.appendChild(heightSelect);

        const createBtn = this._button(this.newForm, 'Create', () => {
            const id = idInput.value.trim();
            if (!id) return;
            this.options.onCreateNew({ id, name: id, width: Number(widthSelect.value), height: Number(heightSelect.value) });
            this.newForm.hidden = true;
            idInput.value = '';
        });
        createBtn.className = 'cyclops-art-btn cyclops-art-btn--play';

        header.appendChild(this.newForm);
    }

    _buildToolbar(toolbar) {
        toolbar.className = 'cyclops-art-toolbar';

        const toolRow = document.createElement('div');
        toolRow.className = 'cyclops-art-toolbar__row';
        this._toolButtons = {};
        for (const { key, label } of TOOLS) {
            const btn = this._button(toolRow, label, () => this.options.onToolChange(key));
            this._toolButtons[key] = btn;
        }
        toolbar.appendChild(toolRow);
        this.setTool('pencil');

        const zoomRow = document.createElement('div');
        zoomRow.className = 'cyclops-art-toolbar__row';
        const zoomLabel = document.createElement('span');
        zoomLabel.className = 'cyclops-art-toolbar__label';
        zoomLabel.textContent = 'Zoom:';
        zoomRow.appendChild(zoomLabel);
        this._zoomButtons = {};
        for (const size of ZOOM_LEVELS) {
            const btn = this._button(zoomRow, `${size}px`, () => this.options.onZoomChange(size));
            this._zoomButtons[size] = btn;
        }
        toolbar.appendChild(zoomRow);
        this.setZoom(ZOOM_LEVELS[1]);

        const toggleRow = document.createElement('div');
        toggleRow.className = 'cyclops-art-toolbar__row';

        const anchorLabel = document.createElement('label');
        anchorLabel.className = 'cyclops-art-checkbox-row';
        const anchorCheckbox = document.createElement('input');
        anchorCheckbox.type = 'checkbox';
        anchorCheckbox.checked = true;
        anchorCheckbox.addEventListener('change', () => this.options.onToggleAnchor(anchorCheckbox.checked));
        anchorLabel.appendChild(anchorCheckbox);
        anchorLabel.appendChild(document.createTextNode('Show anchor'));
        toggleRow.appendChild(anchorLabel);

        const occludesLabel = document.createElement('label');
        occludesLabel.className = 'cyclops-art-checkbox-row';
        this.occludesCheckbox = document.createElement('input');
        this.occludesCheckbox.type = 'checkbox';
        this.occludesCheckbox.addEventListener('change', () => this.options.onToggleOccludes(this.occludesCheckbox.checked));
        occludesLabel.appendChild(this.occludesCheckbox);
        occludesLabel.appendChild(document.createTextNode('Occludes (Depth)'));
        toggleRow.appendChild(occludesLabel);

        toolbar.appendChild(toggleRow);
    }

    _button(host, label, onClick) {
        const button = document.createElement('button');
        button.className = 'cyclops-art-btn';
        button.textContent = label;
        button.addEventListener('click', onClick);
        host.appendChild(button);
        return button;
    }

    setTool(tool) {
        for (const [key, btn] of Object.entries(this._toolButtons)) btn.classList.toggle('active', key === tool);
    }

    setZoom(size) {
        for (const [key, btn] of Object.entries(this._zoomButtons)) btn.classList.toggle('active', Number(key) === size);
    }

    setOccludes(on) {
        this.occludesCheckbox.checked = !!on;
    }

    setTitle(name, dirty) {
        this._setTitle(name, dirty);
    }

    _setTitle(name, dirty) {
        this.titleEl.textContent = `CYCLOPS ART — ${name}${dirty ? ' *' : ''}`;
    }

    setUndoRedoEnabled(canUndo, canRedo) {
        this.undoButton.disabled = !canUndo;
        this.redoButton.disabled = !canRedo;
    }

    setStatus({ tool, coords, width, height, layerCount }) {
        this._status = { tool, coords, width, height, layerCount };
        this._renderStatus();
    }

    _renderStatus() {
        const s = this._status ?? { tool: 'pencil', coords: null, width: 0, height: 0, layerCount: 0 };
        const coordText = s.coords ? `(${s.coords.x}, ${s.coords.y})` : '—';
        this.statusEl.textContent = `Tool: ${s.tool}  |  Pixel: ${coordText}  |  ${s.width}x${s.height}  |  Layers: ${s.layerCount}`;
    }
}
