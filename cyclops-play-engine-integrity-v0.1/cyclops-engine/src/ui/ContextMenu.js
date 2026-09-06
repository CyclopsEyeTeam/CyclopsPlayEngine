// ContextMenu — a DOM popup built ENTIRELY from InteractionSystem.discover()
// output. There is no per-entity-type menu template anywhere in this file;
// it just renders whatever list of {id,label,available} it's handed.

export class ContextMenu {
    constructor(hostElement) {
        this.hostElement = hostElement;
        this.el = document.createElement('div');
        this.el.className = 'cyclops-context-menu';
        this.el.hidden = true;
        this.hostElement.appendChild(this.el);
        this._onChoose = null;

        // Prevent a click on the menu from also being treated as a
        // world click (which would otherwise immediately dismiss it).
        this.el.addEventListener('mousedown', (e) => e.stopPropagation());
    }

    /**
     * @param {{ screen: {x:number,y:number}, title: string, items: {id:string,label:string,available:boolean,requestable?:boolean,reasons?:string[]}[] }} options
     * @param {(id: string) => void} onChoose
     */
    show({ screen, title, items }, onChoose) {
        this._onChoose = onChoose;
        this.el.innerHTML = '';

        const heading = document.createElement('div');
        heading.className = 'cyclops-context-menu__title';
        heading.textContent = title;
        this.el.appendChild(heading);

        for (const item of items) {
            const button = document.createElement('button');
            button.className = 'cyclops-context-menu__item';
            button.textContent = item.available ? item.label : `${item.label} · UNAVAILABLE`;
            button.disabled = !item.available && !item.requestable;
            if (!item.available && item.reasons?.length) {
                button.title = item.reasons.join(', ');
                button.dataset.unavailable = 'true';
            }
            button.addEventListener('click', () => {
                this.hide();
                this._onChoose?.(item.id);
            });
            this.el.appendChild(button);
        }

        this.el.style.left = `${screen.x}px`;
        this.el.style.top = `${screen.y}px`;
        this.el.hidden = false;
    }

    hide() {
        this.el.hidden = true;
    }

    get isVisible() {
        return !this.el.hidden;
    }
}
