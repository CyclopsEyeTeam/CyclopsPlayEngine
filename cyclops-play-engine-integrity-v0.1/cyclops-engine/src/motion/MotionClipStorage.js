// MotionClipStorage — practical, backend-free save/load for Cyclops
// Motion, mirroring src/map/MapStorage.js and src/art/AssetStorage.js
// exactly. The save format IS the clip object itself (see MotionClip.js).

const STORAGE_KEY_PREFIX = 'cyclops:games/default/motion/';

export function saveToLocalStorage(clip) {
    localStorage.setItem(STORAGE_KEY_PREFIX + clip.id, JSON.stringify(clip));
}

export function loadFromLocalStorage(clipId) {
    const raw = localStorage.getItem(STORAGE_KEY_PREFIX + clipId);
    if (!raw) return null;
    try {
        return JSON.parse(raw);
    } catch (err) {
        console.warn('[MotionClipStorage] localStorage clip data was corrupt, ignoring:', err);
        return null;
    }
}

/** Discover clips saved by the existing Cyclops Motion tool. */
export function listStoredClips() {
    const result = [];
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key?.startsWith(STORAGE_KEY_PREFIX)) continue;
        const clip = loadFromLocalStorage(key.slice(STORAGE_KEY_PREFIX.length));
        if (clip) result.push(clip);
    }
    return result.sort((a, b) => String(a.id).localeCompare(String(b.id)));
}

export function downloadJson(clip, filename = `${clip.id}.cyclops-motion.json`) {
    const blob = new Blob([JSON.stringify(clip, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}

/** @param {File} file @returns {Promise<object>} parsed clip */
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
