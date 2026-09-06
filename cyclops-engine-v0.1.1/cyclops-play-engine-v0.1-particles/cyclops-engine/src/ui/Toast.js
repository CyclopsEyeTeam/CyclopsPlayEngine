// Toast — a tiny transient message readout, used for things like Inspect
// results. Generic and reusable; not tied to any particular entity type.

export class Toast {
    constructor(hostElement) {
        this.el = document.createElement('div');
        this.el.className = 'cyclops-toast';
        this.el.hidden = true;
        hostElement.appendChild(this.el);
        this._hideTimer = null;
    }

    show(message, durationMs = 2200) {
        this.el.textContent = message;
        this.el.hidden = false;
        clearTimeout(this._hideTimer);
        this._hideTimer = setTimeout(() => {
            this.el.hidden = true;
        }, durationMs);
    }
}
