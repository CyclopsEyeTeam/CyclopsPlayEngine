// Save/load — moves the SAME plain MapData JSON the strict loader
// validates in and out of the browser. Two mechanisms, both thin:
// localStorage for "reload and keep working", file download for a
// durable copy outside the browser.

import { serializeWorld } from '../serializer.js';

const STORAGE_KEY = 'ethereal:v0:save';

export function snapshotLiveWorld(world, registry) {
    return serializeWorld(world, registry);
}

export function saveToLocalStorage(mapData) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mapData));
}

export function loadFromLocalStorage() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
}

export function downloadJson(mapData, filename = 'ethereal-room.json') {
    const blob = new Blob([JSON.stringify(mapData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}
