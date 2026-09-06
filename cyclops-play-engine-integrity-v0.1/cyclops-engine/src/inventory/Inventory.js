// Inventory — a tiny data-level item bag.
//
// Exists in v0.1 only to prove interactions can modify actor state through
// the Effect boundary. No slots, no stacking rules, no UI beyond a simple
// item:count readout — a full RPG inventory is explicitly out of scope.

export class Inventory {
    constructor() {
        /** @type {Map<string, number>} */
        this._counts = new Map();
    }

    add(itemId, amount = 1) {
        this._counts.set(itemId, (this._counts.get(itemId) ?? 0) + amount);
    }

    /** Returns true if removal succeeded (enough was held). */
    remove(itemId, amount = 1) {
        const current = this._counts.get(itemId) ?? 0;
        if (current < amount) return false;
        const next = current - amount;
        if (next === 0) this._counts.delete(itemId);
        else this._counts.set(itemId, next);
        return true;
    }

    count(itemId) {
        return this._counts.get(itemId) ?? 0;
    }

    has(itemId, amount = 1) {
        return this.count(itemId) >= amount;
    }

    entries() {
        return [...this._counts.entries()];
    }
}
