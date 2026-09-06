// AssetStorage — practical, backend-free save/load for Cyclops Art,
// exactly mirroring src/map/MapStorage.js: the same two independent
// mechanisms (download/upload a .json file; localStorage for "reload and
// keep working"), just moving a Cyclops Art asset (see AssetModel.js)
// instead of MapData. The save format IS the asset object itself — no
// transformation happens here (see AssetModel.js's own header for why).

const STORAGE_KEY_PREFIX = 'cyclops:games/default/art/';

export function saveToLocalStorage(asset) {
    localStorage.setItem(STORAGE_KEY_PREFIX + asset.id, JSON.stringify(asset));
}

export function loadFromLocalStorage(assetId) {
    const raw = localStorage.getItem(STORAGE_KEY_PREFIX + assetId);
    if (!raw) return null;
    try {
        return JSON.parse(raw);
    } catch (err) {
        console.warn('[AssetStorage] localStorage asset data was corrupt, ignoring:', err);
        return null;
    }
}

/** Every asset id currently saved locally — enough for a simple "recent assets" list without a real backend. */
export function listLocalAssetIds() {
    const ids = [];
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key?.startsWith(STORAGE_KEY_PREFIX)) ids.push(key.slice(STORAGE_KEY_PREFIX.length));
    }
    return ids;
}

export function downloadJson(asset, filename = `${asset.id}.cyclops-art.json`) {
    const blob = new Blob([JSON.stringify(asset, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}

/** @param {File} file @returns {Promise<object>} parsed asset */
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
