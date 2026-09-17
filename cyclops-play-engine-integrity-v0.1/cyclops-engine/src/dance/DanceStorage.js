// DanceStorage — practical, backend-free save/load for ZiloDance, mirroring
// src/motion/MotionClipStorage.js, src/map/MapStorage.js and
// src/art/AssetStorage.js exactly.
//
// THE SAVE FORMAT IS THE AUTHORED DOCUMENT ITSELF (see
// DanceLibrary.toDocument()). There is no export step, no lossy projection
// and no second schema, so a reloaded library is comparable to the saved one
// byte for byte — which is the only way "deterministic save/reload" can be
// tested rather than asserted.
//
// WHAT NEVER GETS SAVED: a playhead, a transport state, a compiled clip, a
// cue list, a resolved performer, a committed World position, or anything
// else a performance produced. Those all live on DancePerformance and are
// rebuilt from authored data on demand. Live playback state cannot
// contaminate authored data here because it is never in the document that
// reaches this file.

const STORAGE_KEY = 'cyclops:games/default/dance/library';

export function saveLibraryToLocalStorage(library, key = STORAGE_KEY) {
    localStorage.setItem(key, JSON.stringify(library.toDocument()));
}

export function loadLibraryDocumentFromLocalStorage(key = STORAGE_KEY) {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    try {
        return JSON.parse(raw);
    } catch (err) {
        console.warn('[DanceStorage] stored ZiloDance library was corrupt, ignoring:', err);
        return null;
    }
}

export function clearLibraryFromLocalStorage(key = STORAGE_KEY) {
    localStorage.removeItem(key);
}

export function downloadLibraryJson(library, filename = 'library.zilodance.json') {
    const blob = new Blob([JSON.stringify(library.toDocument(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}

/** @param {File} file @returns {Promise<object>} the parsed library document */
export function readUploadedLibraryJson(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            try { resolve(JSON.parse(reader.result)); } catch (err) { reject(err); }
        };
        reader.onerror = () => reject(reader.error);
        reader.readAsText(file);
    });
}

export { STORAGE_KEY as DANCE_LIBRARY_STORAGE_KEY };
