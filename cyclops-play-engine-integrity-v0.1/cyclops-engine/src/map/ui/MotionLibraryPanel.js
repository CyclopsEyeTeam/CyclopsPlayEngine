// Connects the existing Cyclops Motion tool to portable Map content.
// Motion still owns clip authoring; Map only adopts a saved clip and makes
// it available to the existing Scene response dropdown/runtime registry.

import { listStoredClips } from '../../motion/MotionClipStorage.js?v=production-authoring-1';
import { isValidClip } from '../../motion/MotionClip.js';
import { SetMotionClipsCommand } from '../commands.js?v=production-authoring-1';

export class MotionLibraryPanel {
    constructor(hostElement, options) {
        this.el = document.createElement('section');
        this.el.className = 'cyclops-map-palette__section cyclops-map-motion-library';
        hostElement.appendChild(this.el);
        this.options = options;
        this.enabled = true;
        this.render();
    }

    setEnabled(enabled) {
        this.enabled = enabled;
        this.el.querySelectorAll('button, select').forEach((control) => {
            control.disabled = !enabled || (control.dataset.motionAction === 'adopt' && !this.el.querySelector('select')?.value);
        });
    }

    render() {
        const selected = this.el.querySelector('select')?.value;
        this.el.innerHTML = '';
        const heading = document.createElement('strong');
        heading.textContent = 'Motion assets';
        this.el.appendChild(heading);
        const hint = document.createElement('p');
        hint.className = 'cyclops-map-particle-panel__status';
        hint.textContent = 'Author in Cyclops Motion, Save, then adopt the clip into this Map.';
        this.el.appendChild(hint);

        const stored = listStoredClips().filter(isValidClip);
        const select = document.createElement('select');
        select.dataset.motionStored = 'true';
        for (const clip of stored) {
            const option = document.createElement('option');
            option.value = clip.id;
            option.textContent = `${clip.id} · ${clip.duration ?? 'auto'}ms · ${clip.tracks.length} track${clip.tracks.length === 1 ? '' : 's'}`;
            select.appendChild(option);
        }
        if (selected && stored.some((clip) => clip.id === selected)) select.value = selected;
        this.el.appendChild(select);

        const adopt = document.createElement('button');
        adopt.className = 'cyclops-map-btn';
        adopt.textContent = 'Adopt into Map';
        adopt.dataset.motionAction = 'adopt';
        adopt.disabled = stored.length === 0;
        adopt.addEventListener('click', () => {
            const clip = stored.find((candidate) => candidate.id === select.value);
            if (!clip) return;
            const world = this.options.getWorld();
            const from = world.motionClips ?? [];
            const to = [...from.filter((candidate) => candidate.id !== clip.id), structuredClone(clip)];
            this.options.history.execute(new SetMotionClipsCommand({ world, from, to }));
            this.options.onWorldChanged();
            this.options.onLibraryChanged?.();
            this._message = `“${clip.id}” now travels with this Map.`;
            this.render();
        });
        this.el.appendChild(adopt);

        const status = document.createElement('p');
        status.className = 'cyclops-map-particle-panel__status';
        status.dataset.motionStatus = 'true';
        status.textContent = this._message ?? `${this.options.getWorld()?.motionClips?.length ?? 0} Map clip(s) · ${stored.length} saved in Motion`;
        this.el.appendChild(status);
        this.setEnabled(this.enabled);
    }
}
