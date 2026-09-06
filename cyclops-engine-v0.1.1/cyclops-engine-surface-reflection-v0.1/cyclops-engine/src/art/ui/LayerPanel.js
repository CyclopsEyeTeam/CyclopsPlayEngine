// LayerPanel — layer create/rename/reorder/hide-show/delete/select (spec
// Part B). Pure DOM wiring, same spirit as Cyclops Map's ui/Palette.js:
// all actual state lives in main.js and is handed in as callbacks.

export class LayerPanel {
    /**
     * @param {HTMLElement} host
     * @param {{ onSelect(layerId:string):void, onAdd():void, onRemove(layerId:string):void,
     *           onRename(layerId:string,name:string):void, onToggleVisible(layerId:string):void,
     *           onMoveUp(layerId:string):void, onMoveDown(layerId:string):void }} options
     */
    constructor(host, options) {
        this.host = host;
        this.options = options;
        this.host.className = 'cyclops-art-layers';
    }

    /** @param {{id,name,visible}[]} layers drawn top-to-bottom (reverse of the asset's bottom-to-top array) @param {string} activeLayerId */
    render(layers, activeLayerId) {
        this.host.innerHTML = '';

        const heading = document.createElement('strong');
        heading.textContent = 'Layers';
        this.host.appendChild(heading);

        const addButton = document.createElement('button');
        addButton.className = 'cyclops-art-btn';
        addButton.textContent = '+ Add Layer';
        addButton.addEventListener('click', () => this.options.onAdd());
        this.host.appendChild(addButton);

        const list = document.createElement('div');
        list.className = 'cyclops-art-layer-list';
        this.host.appendChild(list);

        [...layers].reverse().forEach((layer, indexFromTop) => {
            const row = document.createElement('div');
            row.className = 'cyclops-art-layer-row' + (layer.id === activeLayerId ? ' active' : '');
            row.addEventListener('click', () => this.options.onSelect(layer.id));

            const visBtn = document.createElement('button');
            visBtn.className = 'cyclops-art-layer-vis';
            visBtn.textContent = layer.visible ? '\u{1F441}' : '–';
            visBtn.title = layer.visible ? 'Hide layer' : 'Show layer';
            visBtn.addEventListener('click', (e) => { e.stopPropagation(); this.options.onToggleVisible(layer.id); });
            row.appendChild(visBtn);

            const nameInput = document.createElement('input');
            nameInput.type = 'text';
            nameInput.value = layer.name;
            nameInput.className = 'cyclops-art-layer-name';
            nameInput.addEventListener('click', (e) => e.stopPropagation());
            nameInput.addEventListener('change', () => this.options.onRename(layer.id, nameInput.value));
            row.appendChild(nameInput);

            const upBtn = document.createElement('button');
            upBtn.className = 'cyclops-art-btn cyclops-art-btn--tiny';
            upBtn.textContent = '↑';
            upBtn.disabled = indexFromTop === 0;
            upBtn.addEventListener('click', (e) => { e.stopPropagation(); this.options.onMoveUp(layer.id); });
            row.appendChild(upBtn);

            const downBtn = document.createElement('button');
            downBtn.className = 'cyclops-art-btn cyclops-art-btn--tiny';
            downBtn.textContent = '↓';
            downBtn.disabled = indexFromTop === layers.length - 1;
            downBtn.addEventListener('click', (e) => { e.stopPropagation(); this.options.onMoveDown(layer.id); });
            row.appendChild(downBtn);

            const removeBtn = document.createElement('button');
            removeBtn.className = 'cyclops-art-btn cyclops-art-btn--tiny';
            removeBtn.textContent = '✕';
            removeBtn.disabled = layers.length <= 1;
            removeBtn.title = layers.length <= 1 ? 'An asset needs at least one layer' : 'Delete layer';
            removeBtn.addEventListener('click', (e) => { e.stopPropagation(); this.options.onRemove(layer.id); });
            row.appendChild(removeBtn);

            list.appendChild(row);
        });
    }
}
