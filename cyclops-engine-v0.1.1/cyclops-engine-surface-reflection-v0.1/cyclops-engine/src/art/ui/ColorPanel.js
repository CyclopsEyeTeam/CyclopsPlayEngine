// ColorPanel — the Cyclops Infinite Colour authoring UI (spec Part B's
// "Cyclops Infinite Colour" section): BASE, INFLUENCE, EXPRESSION, all
// updating a live preview swatch with no Apply button (Rule One / "Live
// Preview" — Part N: "Infinite Colour must remain live").
//
// Responsiveness discipline (spec Part H, extended to a slider the same
// way it already applies to a keyframe drag): dragging a slider previews
// LIVE via `onLiveColorDraft` (no history entry, and the resolved artwork
// updates immediately — see main.js), and only the slider's `change`
// event (fired once, on release) commits ONE undoable edit via
// `onColorCommitted`. A relationship/recipe button is a single discrete
// click, so it commits directly — there's no drag to batch.
import { BASE_COLORS, NAMED_INFLUENCES, relationships, COLOR_RECIPES, resolveInfiniteColor, withRecipe } from '../../color/InfiniteColor.js';

const RELATIONSHIP_BUTTONS = [
    { key: 'lighter', label: 'Lighter' },
    { key: 'darker', label: 'Darker' },
    { key: 'warmer', label: 'Warmer' },
    { key: 'cooler', label: 'Cooler' },
    { key: 'muted', label: 'Muted' },
    { key: 'vivid', label: 'Vivid' },
];

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

export class ColorPanel {
    /**
     * @param {HTMLElement} host
     * @param {{
     *   getAsset():object, getActivePaletteKey():string|null,
     *   onSelectPaletteKey(key:string):void,
     *   onAddPaletteEntry(name:string):void,
     *   onRemovePaletteEntry(key:string):void,
     *   onLiveColorDraft(key:string, draftDef:object):void,
     *   onColorCommitted(key:string, beforeDef:object, afterDef:object):void,
     * }} options
     */
    constructor(host, options) {
        this.host = host;
        this.options = options;
        this.host.className = 'cyclops-art-colorpanel';
        this._beforeDraft = null; // captured once per drag, at the first 'input' after a 'change'
    }

    render() {
        const asset = this.options.getAsset();
        const activeKey = this.options.getActivePaletteKey();
        this.host.innerHTML = '';

        const heading = document.createElement('strong');
        heading.textContent = 'Infinite Colour';
        this.host.appendChild(heading);

        // ---- palette list ----
        const list = document.createElement('div');
        list.className = 'cyclops-art-palette-list';
        for (const key of Object.keys(asset.palette)) {
            const def = asset.palette[key];
            const row = document.createElement('div');
            row.className = 'cyclops-art-palette-row' + (key === activeKey ? ' active' : '');
            row.addEventListener('click', () => this.options.onSelectPaletteKey(key));

            const swatch = document.createElement('span');
            swatch.className = 'cyclops-art-swatch';
            try { swatch.style.background = resolveInfiniteColor(def).hex; } catch { swatch.style.background = '#888'; }
            row.appendChild(swatch);

            const label = document.createElement('span');
            label.textContent = key;
            label.className = 'cyclops-art-palette-name';
            row.appendChild(label);

            const removeBtn = document.createElement('button');
            removeBtn.className = 'cyclops-art-btn cyclops-art-btn--tiny';
            removeBtn.textContent = '✕';
            removeBtn.addEventListener('click', (e) => { e.stopPropagation(); this.options.onRemovePaletteEntry(key); });
            row.appendChild(removeBtn);

            list.appendChild(row);
        }
        this.host.appendChild(list);

        const addRow = document.createElement('div');
        addRow.className = 'cyclops-art-palette-add';
        const nameInput = document.createElement('input');
        nameInput.type = 'text';
        nameInput.placeholder = 'new colour name';
        addRow.appendChild(nameInput);
        const addBtn = document.createElement('button');
        addBtn.className = 'cyclops-art-btn';
        addBtn.textContent = '+ Add';
        addBtn.addEventListener('click', () => {
            const name = nameInput.value.trim();
            if (name) { this.options.onAddPaletteEntry(name); nameInput.value = ''; }
        });
        addRow.appendChild(addBtn);
        this.host.appendChild(addRow);

        if (!activeKey || !asset.palette[activeKey]) return;
        this._renderEditor(asset.palette[activeKey], activeKey);
    }

    _renderEditor(def, key) {
        const section = document.createElement('div');
        section.className = 'cyclops-art-color-editor';

        const previewRow = document.createElement('div');
        previewRow.className = 'cyclops-art-color-preview-row';
        const preview = document.createElement('span');
        preview.className = 'cyclops-art-swatch cyclops-art-swatch--big';
        previewRow.appendChild(preview);
        const previewLabel = document.createElement('span');
        previewRow.appendChild(previewLabel);
        section.appendChild(previewRow);

        const updatePreview = (d) => {
            const resolved = resolveInfiniteColor(d);
            preview.style.background = resolved.hex;
            previewLabel.textContent = `${resolved.hex}  (l=${resolved.oklch.l.toFixed(2)} c=${resolved.oklch.c.toFixed(2)} h=${Math.round(resolved.oklch.h)}°)`;
        };
        updatePreview(def);

        // Working DRAFT — sliders mutate this locally for the live preview
        // and the live canvas repaint; only 'change' (drag release) turns
        // it into one committed edit.
        let draft = JSON.parse(JSON.stringify(def));
        const applyDraft = (mutate) => {
            draft = mutate(draft);
            updatePreview(draft);
            this.options.onLiveColorDraft(key, draft);
        };
        const commit = () => {
            this.options.onColorCommitted(key, def, JSON.parse(JSON.stringify(draft)));
        };

        // ---- BASE ----
        section.appendChild(this._label('Base'));
        const baseSelect = document.createElement('select');
        for (const name of Object.keys(BASE_COLORS)) {
            const opt = document.createElement('option');
            opt.value = name;
            opt.textContent = name;
            if (typeof def.base === 'string' && def.base === name) opt.selected = true;
            baseSelect.appendChild(opt);
        }
        baseSelect.addEventListener('change', () => {
            applyDraft((d) => ({ ...d, base: baseSelect.value }));
            commit();
        });
        section.appendChild(baseSelect);

        // ---- INFLUENCE ----
        section.appendChild(this._label('Influence'));
        const influence = def.influence && typeof def.influence === 'object' ? def.influence : {};
        for (const field of ['warmth', 'coolness', 'lightness', 'saturation']) {
            section.appendChild(this._slider(field, influence[field] ?? 0, -1, 1, (value) => {
                applyDraft((d) => ({ ...d, influence: { ...(d.influence ?? {}), [field]: value } }));
            }, commit));
        }

        const envSelect = document.createElement('select');
        const noneOpt = document.createElement('option');
        noneOpt.value = '';
        noneOpt.textContent = '(no environment)';
        envSelect.appendChild(noneOpt);
        for (const name of Object.keys(NAMED_INFLUENCES)) {
            const opt = document.createElement('option');
            opt.value = name;
            opt.textContent = name;
            if (influence.environment === name) opt.selected = true;
            envSelect.appendChild(opt);
        }
        envSelect.addEventListener('change', () => {
            applyDraft((d) => {
                const nextInfluence = { ...(d.influence ?? {}) };
                if (envSelect.value) nextInfluence.environment = envSelect.value;
                else delete nextInfluence.environment;
                return { ...d, influence: nextInfluence };
            });
            commit();
        });
        section.appendChild(envSelect);

        const relRow = document.createElement('div');
        relRow.className = 'cyclops-art-relationship-row';
        for (const { key: relKey, label } of RELATIONSHIP_BUTTONS) {
            const btn = document.createElement('button');
            btn.className = 'cyclops-art-btn cyclops-art-btn--tiny';
            btn.textContent = label;
            btn.addEventListener('click', () => {
                const fragment = relationships[relKey]();
                applyDraft((d) => {
                    const nextInfluence = { ...(d.influence ?? {}) };
                    for (const [field, amount] of Object.entries(fragment)) {
                        if (typeof amount === 'number') nextInfluence[field] = clamp((nextInfluence[field] ?? 0) + amount, -1, 1);
                    }
                    return { ...d, influence: nextInfluence };
                });
                commit();
            });
            relRow.appendChild(btn);
        }
        section.appendChild(relRow);

        // ---- EXPRESSION ----
        section.appendChild(this._label('Expression'));
        const expression = def.expression && typeof def.expression === 'object' ? def.expression : {};
        section.appendChild(this._slider('lightness ×', expression.lightness ?? 1, 0, 2, (value) => {
            applyDraft((d) => ({ ...d, expression: { ...(d.expression ?? {}), lightness: value } }));
        }, commit));
        section.appendChild(this._slider('saturation ×', expression.saturation ?? 1, 0, 2, (value) => {
            applyDraft((d) => ({ ...d, expression: { ...(d.expression ?? {}), saturation: value } }));
        }, commit));
        section.appendChild(this._slider('opacity', expression.opacity ?? 1, 0, 1, (value) => {
            applyDraft((d) => ({ ...d, expression: { ...(d.expression ?? {}), opacity: value } }));
        }, commit));

        // ---- recipes ----
        section.appendChild(this._label('Recipes'));
        const recipeRow = document.createElement('div');
        recipeRow.className = 'cyclops-art-relationship-row';
        for (const name of Object.keys(COLOR_RECIPES)) {
            const btn = document.createElement('button');
            btn.className = 'cyclops-art-btn cyclops-art-btn--tiny';
            btn.textContent = name;
            btn.addEventListener('click', () => {
                applyDraft((d) => withRecipe(d.base, name));
                commit();
            });
            recipeRow.appendChild(btn);
        }
        section.appendChild(recipeRow);

        this.host.appendChild(section);
    }

    _label(text) {
        const el = document.createElement('div');
        el.className = 'cyclops-art-color-label';
        el.textContent = text;
        return el;
    }

    _slider(labelText, value, min, max, onInput, onCommit) {
        const row = document.createElement('div');
        row.className = 'cyclops-art-slider-row';
        const label = document.createElement('span');
        label.className = 'cyclops-art-slider-label';
        label.textContent = labelText;
        row.appendChild(label);

        const input = document.createElement('input');
        input.type = 'range';
        input.min = String(min);
        input.max = String(max);
        input.step = '0.01';
        input.value = String(value);
        row.appendChild(input);

        const valueEl = document.createElement('span');
        valueEl.className = 'cyclops-art-slider-value';
        valueEl.textContent = Number(value).toFixed(2);
        row.appendChild(valueEl);

        input.addEventListener('input', () => {
            valueEl.textContent = Number(input.value).toFixed(2);
            onInput(Number(input.value));
        });
        input.addEventListener('change', () => onCommit());

        return row;
    }
}
