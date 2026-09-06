// The deliberately small "finished parts -> reusable composition" seam.
// It authors the existing CompoundDefinition/CompoundInstance data shapes;
// it is not a prefab editor and owns no child behaviour.

import { getEntityDefinition } from '../../content/ContentRegistry.js';
import { compoundForChild } from '../../content/CompoundRegistry.js?v=production-authoring-1';

function slug(text) {
    return String(text).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'composition';
}

function replaceAssemblyIdentity(value) {
    if (!value || typeof value !== 'object') return value;
    const copy = structuredClone(value);
    if (Object.prototype.hasOwnProperty.call(copy, 'assemblyId')) copy.assemblyId = '$instanceId';
    return copy;
}

export class CompoundPanel {
    constructor(hostElement, options) {
        this.el = document.createElement('section');
        this.el.className = 'cyclops-map-palette__section cyclops-map-compound-panel';
        hostElement.appendChild(this.el);
        this.options = options;
        this.collectedIds = [];
        this.collecting = false;
        this.enabled = true;
        this.render();
    }

    setEnabled(enabled) {
        this.enabled = enabled;
        this.el.querySelectorAll('button, input').forEach((control) => { control.disabled = !enabled; });
    }

    reset() {
        this.collectedIds = [];
        this.collecting = false;
        this.render();
    }

    selectionChanged(entity) {
        if (this.collecting && entity) this._add(entity.id);
        else this.render();
    }

    _add(entityId) {
        const world = this.options.getWorld();
        const entity = world?.getEntity(entityId);
        if (!entity || entity.type === 'player' || compoundForChild(world, entityId)) {
            this._message = entity && compoundForChild(world, entityId)
                ? 'Already grouped. Nested compositions stay deliberately unsupported.'
                : 'Select an ordinary placed entity.';
            this.render();
            return;
        }
        if (!this.collectedIds.includes(entityId)) this.collectedIds.push(entityId);
        this._message = `${this.collectedIds.length} ordinary part${this.collectedIds.length === 1 ? '' : 's'} collected.`;
        this.render();
    }

    render() {
        const previousLabel = this.el.querySelector('[data-compound-name]')?.value ?? this._labelDraft ?? '';
        this._labelDraft = previousLabel;
        this.el.innerHTML = '';
        const heading = document.createElement('strong');
        heading.textContent = 'Make reusable composition';
        this.el.appendChild(heading);

        const hint = document.createElement('p');
        hint.className = 'cyclops-map-particle-panel__status';
        hint.textContent = 'Collect ordinary placed parts, then name their arrangement. Shift/nesting/overrides are not implied.';
        this.el.appendChild(hint);

        const name = document.createElement('input');
        name.type = 'text';
        name.placeholder = 'e.g. Workshop Eye';
        name.value = this._labelDraft;
        name.dataset.compoundName = 'true';
        name.addEventListener('input', () => { this._labelDraft = name.value; this._syncCreateButton(); });
        this.el.appendChild(name);

        const collect = this._button(this.collecting ? 'Finish collecting' : 'Collect parts', () => {
            this.collecting = !this.collecting;
            this._message = this.collecting ? 'Click each ordinary part on the canvas.' : `${this.collectedIds.length} parts ready.`;
            this.render();
        });
        collect.dataset.compoundAction = 'collect';
        collect.classList.toggle('active', this.collecting);

        const add = this._button('Add selected', () => this._add(this.options.getSelectedId()));
        add.dataset.compoundAction = 'add-selected';

        const clear = this._button('Clear parts', () => this.reset());
        clear.dataset.compoundAction = 'clear';

        this._createButton = this._button('Create reusable', () => this._create());
        this._createButton.dataset.compoundAction = 'create';

        const status = document.createElement('p');
        status.className = 'cyclops-map-particle-panel__status';
        status.dataset.compoundStatus = 'true';
        const liveIds = this.collectedIds.filter((id) => this.options.getWorld()?.getEntity(id));
        this.collectedIds = liveIds;
        status.textContent = this._message ?? `${liveIds.length} parts collected.`;
        this.el.appendChild(status);
        this._syncCreateButton();
        this.setEnabled(this.enabled);
    }

    _button(label, action) {
        const button = document.createElement('button');
        button.className = 'cyclops-map-btn';
        button.textContent = label;
        button.addEventListener('click', action);
        this.el.appendChild(button);
        return button;
    }

    _syncCreateButton() {
        if (this._createButton) this._createButton.disabled = !this.enabled || this.collectedIds.length < 2 || !this._labelDraft.trim();
    }

    _create() {
        const world = this.options.getWorld();
        const entities = this.collectedIds.map((id) => world.getEntity(id)).filter(Boolean);
        if (entities.length < 2) return;
        const label = this._labelDraft.trim();
        const definitionId = this.options.nextDefinitionId(slug(label));
        const instanceId = this.options.nextCompoundId(definitionId);
        const anchor = {
            x: entities.reduce((sum, entity) => sum + entity.position.x, 0) / entities.length,
            y: entities.reduce((sum, entity) => sum + entity.position.y, 0) / entities.length,
        };
        const usedKeys = new Map();
        const children = entities.map((entity) => {
            const count = (usedKeys.get(entity.type) ?? 0) + 1;
            usedKeys.set(entity.type, count);
            const definition = getEntityDefinition(entity.type);
            return {
                key: `${slug(entity.type)}-${count}`,
                definition: entity.type,
                offset: { x: entity.position.x - anchor.x, y: entity.position.y - anchor.y },
                initialState: entity.state,
                params: replaceAssemblyIdentity(definition?.extractParams?.(entity) ?? {}),
            };
        });
        this.options.onCreate({
            definition: { id: definitionId, label, children },
            instance: { id: instanceId, definitionId, anchor, childIds: entities.map((entity) => entity.id) },
        });
        this._message = `Created “${label}” from ${entities.length} ordinary entities.`;
        this.collectedIds = [];
        this.collecting = false;
        this._labelDraft = '';
        this.render();
    }
}
