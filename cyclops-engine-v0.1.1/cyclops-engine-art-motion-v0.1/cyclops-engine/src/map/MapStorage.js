// MapStorage — practical, backend-free save/load (spec section 16).
//
// Two independent mechanisms, both just moving the same plain MapData JSON
// (see MapSerializer.js) in and out of the browser:
//   - download/upload a .json file, for a durable copy outside the browser
//   - localStorage, for "reload the page and keep working" without any
//     manual export step
//
// The localStorage key is namespaced like a real project layout would be
// (spec section 24: "structure map loading so future games can have
// games/<game>/maps/... without rewriting Cyclops Map") even though v0.1
// only ever has exactly one map open. Nothing here builds that multi-project
// structure yet — it's one constant string — but the shape of the key is
// chosen so it wouldn't need to change if that arrived later.

const STORAGE_KEY = 'cyclops:games/default/maps/main';

export function saveToLocalStorage(mapData) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mapData));
}

export function loadFromLocalStorage() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    try {
        return JSON.parse(raw);
    } catch (err) {
        console.warn('[MapStorage] localStorage map data was corrupt, ignoring:', err);
        return null;
    }
}

export function hasSavedLocalStorage() {
    return localStorage.getItem(STORAGE_KEY) !== null;
}

/** Trigger a normal browser file download of `mapData` as pretty-printed JSON. */
export function downloadJson(mapData, filename = 'cyclops-map.json') {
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

/** @param {File} file @returns {Promise<object>} parsed MapData */
export function readUploadedJson(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            try {
                resolve(JSON.parse(reader.result));
            } catch (err) {
                reject(err);
            }
        };
        reader.onerror = () => reject(reader.error);
        reader.readAsText(file);
    });
}
