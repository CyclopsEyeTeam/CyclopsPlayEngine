// items.js — content-level item registry.
//
// Items are pure data. The engine's Inventory (src/inventory/Inventory.js)
// doesn't know or care what "log" or "ore" mean — it just counts item ids.
// This registry exists so UI code has a human-readable label to show.

export const ITEMS = {
    log: { id: 'log', label: 'Logs' },
    ore: { id: 'ore', label: 'Ore' },
};
