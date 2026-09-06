// Palette — the left "WORLD" panel: tool selection, ground kinds, and the
// entity placement palette (spec sections 2, 5, 6, 13).
//
// The entity list is never hard-coded here — it's whatever
// `listEntityDefinitions('entity')` currently returns from the content
// registry (src/content/ContentRegistry.js), so a future game with
// hundreds of definitions changes nothing about this file (spec section 6).

import { TILE_KINDS } from '../../world/World.js';

export class Palette {
    /**
     * @param {HTMLElement} hostElement
     * @param {{ entityDefinitions: {id:string,label:string}[],
     *           onToolChange(tool:string): void,
     *           onPaintKindChange(kind:string): void,
     *           onPlaceDefinitionChange(id:string): void,
     *           onToggleGrid(on:boolean): void,
     *           onToggleSnap(on:boolean): void,
     *           onToggleCollision(on:boolean): void }} options
     */
    constructor(hostElement, options) {
        this.options = options;
        this.el = hostElement;
        this.el.className = 'cyclops-map-palette';

        this.tool = 'select';
        this.paintKind = 'grass';
        this.placeDefinitionId = options.entityDefinitions[0]?.id ?? null;

        this._buildToolSection();
        this._buildPaintSection();
        this._buildPlaceSection(options.entityDefinitions, options.compoundDefinitions ?? []);
        this._buildViewSection();

        this._syncVisibility();
    }

    _section(title) {
        const section = document.createElement('div');
        section.className = 'cyclops-map-palette__section';
        const heading = document.createElement('strong');
        heading.textContent = title;
        section.appendChild(heading);
        this.el.appendChild(section);
        return section;
    }

    _buildToolSection() {
        const section = this._section('Tool');
        this._toolButtons = {};
        for (const [tool, label] of [['select', 'Select / Move'], ['paint', 'Paint Ground'], ['place', 'Place Entity']]) {
            const button = document.createElement('button');
            button.className = 'cyclops-map-btn';
            button.textContent = label;
            button.addEventListener('click', () => this.setTool(tool));
            section.appendChild(button);
            this._toolButtons[tool] = button;
        }
    }

    _buildPaintSection() {
        const section = this._section('Ground (left = paint, right = erase)');
        section.dataset.section = 'paint';
        this._paintButtons = {};
        for (const kind of Object.values(TILE_KINDS)) {
            const button = document.createElement('button');
            button.className = 'cyclops-map-swatch';
            button.style.background = kind.color;
            button.title = kind.label + (kind.blocks ? ' (blocks movement)' : '');
            button.textContent = kind.label;
            button.addEventListener('click', () => this.setPaintKind(kind.id));
            section.appendChild(button);
            this._paintButtons[kind.id] = button;
        }
        this._paintSection = section;
    }

    _buildPlaceSection(entityDefinitions, compoundDefinitions) {
        const section = this._section('Entities');
        section.dataset.section = 'place';
        this._placeButtons = {};
        for (const def of entityDefinitions) {
            const button = document.createElement('button');
            button.className = 'cyclops-map-btn';
            button.textContent = def.label;
            button.addEventListener('click', () => this.setPlaceDefinition(def.id));
            section.appendChild(button);
            this._placeButtons[def.id] = button;
        }
        this._placeSection = section;

        const compounds = this._section('Reusable compositions');
        compounds.dataset.section = 'place';
        for (const def of compoundDefinitions) {
            const button = document.createElement('button');
            button.className = 'cyclops-map-btn';
            button.textContent = def.label;
            button.dataset.definitionId = def.id;
            button.addEventListener('click', () => this.setPlaceDefinition(def.id));
            compounds.appendChild(button);
            this._placeButtons[def.id] = button;
        }
        this._compoundSection = compounds;
        this.setCompoundDefinitions(compoundDefinitions);
    }

    setCompoundDefinitions(compoundDefinitions) {
        if (!this._compoundSection) return;
        this._compoundSection.querySelectorAll('button').forEach((button) => {
            delete this._placeButtons[button.dataset.definitionId];
            button.remove();
        });
        for (const def of compoundDefinitions) {
            const button = document.createElement('button');
            button.className = 'cyclops-map-btn';
            button.textContent = def.label;
            button.dataset.definitionId = def.id;
            button.addEventListener('click', () => this.setPlaceDefinition(def.id));
            this._compoundSection.appendChild(button);
            this._placeButtons[def.id] = button;
        }
        this._syncVisibility();
    }

    _buildViewSection() {
        const section = this._section('View');
        section.appendChild(this._checkbox('Grid', true, (on) => this.options.onToggleGrid(on)));
        section.appendChild(this._checkbox('Snap to grid', true, (on) => this.options.onToggleSnap(on)));
        section.appendChild(this._checkbox('Collision', false, (on) => this.options.onToggleCollision(on)));
    }

    _checkbox(label, defaultChecked, onChange) {
        const row = document.createElement('label');
        row.className = 'cyclops-map-checkbox-row';
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = defaultChecked;
        input.addEventListener('change', () => onChange(input.checked));
        row.appendChild(input);
        row.appendChild(document.createTextNode(label));
        return row;
    }

    setTool(tool) {
        this.tool = tool;
        this._syncVisibility();
        this.options.onToolChange(tool);
    }

    setPaintKind(kind) {
        this.paintKind = kind;
        this._syncVisibility();
        this.options.onPaintKindChange(kind);
    }

    setPlaceDefinition(id) {
        this.placeDefinitionId = id;
        this._syncVisibility();
        this.options.onPlaceDefinitionChange(id);
    }

    _syncVisibility() {
        this._paintSection.hidden = this.tool !== 'paint';
        this._placeSection.hidden = this.tool !== 'place';
        this._compoundSection.hidden = this.tool !== 'place';
        for (const [tool, button] of Object.entries(this._toolButtons)) button.classList.toggle('active', tool === this.tool);
        for (const [kind, button] of Object.entries(this._paintButtons)) button.classList.toggle('active', kind === this.paintKind);
        for (const [id, button] of Object.entries(this._placeButtons)) button.classList.toggle('active', id === this.placeDefinitionId);
    }

    /** Disable every editor control while Play mode owns input (spec section 28). */
    setEnabled(enabled) {
        this.el.querySelectorAll('button, input').forEach((el) => (el.disabled = !enabled));
    }
}
