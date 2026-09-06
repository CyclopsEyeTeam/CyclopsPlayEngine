// InventoryPanel — the tiny "Logs: 3 / Ore: 2" readout (spec section 15).
// Listens for the engine's `inventory:changed` event rather than being
// polled every frame — a deliberate low-DOM-churn choice.

import { ITEMS } from '../content/items.js';

export class InventoryPanel {
    constructor(hostElement, inventory, eventBus) {
        this.el = document.createElement('div');
        this.el.className = 'cyclops-inventory';
        hostElement.appendChild(this.el);
        this.inventory = inventory;
        this.render();
        eventBus.on('inventory:changed', () => this.render());
    }

    render() {
        this.el.innerHTML = '';
        const entries = this.inventory.entries();
        if (entries.length === 0) {
            this.el.textContent = 'Inventory: (empty)';
            return;
        }
        for (const [itemId, count] of entries) {
            const label = ITEMS[itemId]?.label ?? itemId;
            const row = document.createElement('div');
            row.textContent = `${label}: ${count}`;
            this.el.appendChild(row);
        }
    }
}
