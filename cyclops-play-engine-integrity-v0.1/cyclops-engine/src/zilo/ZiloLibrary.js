// ZiloPlayer-owned local media intake. Files remain browser-local object URLs;
// Cyclops never owns the library or playback source.

const AUDIO_EXTENSION = /\.(mp3|wav|ogg|m4a|aac|flac)$/i;

export function localFileIdentity(file) {
    return `${file.webkitRelativePath || file.name}:${file.size}:${file.lastModified}`;
}

function trackFromFile(file) {
    const path = file.webkitRelativePath || file.name;
    const folder = path.includes('/') ? path.split('/').slice(0, -1).join(' / ') : '';
    const base = file.name.replace(/\.[^.]+$/, '');
    const parts = base.split(' - ');
    return {
        file,
        key: localFileIdentity(file),
        url: URL.createObjectURL(file),
        title: parts.length > 1 ? parts.slice(1).join(' - ') : base,
        artist: parts.length > 1 ? parts[0] : (folder || 'Local track'),
        folder,
        duration: 0,
    };
}

export class ZiloLibrary {
    constructor() {
        this.tracks = [];
        this.fileKeys = new Set();
    }

    add(files) {
        let duplicates = 0;
        const added = [];
        for (const file of [...(files ?? [])]) {
            if (!(file.type?.startsWith('audio/') || AUDIO_EXTENSION.test(file.name))) continue;
            const identity = localFileIdentity(file);
            if (this.fileKeys.has(identity)) { duplicates++; continue; }
            this.fileKeys.add(identity);
            const track = trackFromFile(file);
            this.tracks.push(track);
            added.push(track);
        }
        return { added, duplicates, total: this.tracks.length };
    }

    search(query = '') {
        const term = query.trim().toLowerCase();
        if (!term) return this.tracks.map((track, index) => ({ track, index }));
        return this.tracks
            .map((track, index) => ({ track, index }))
            .filter(({ track }) => `${track.title} ${track.artist} ${track.folder}`.toLowerCase().includes(term));
    }

    dispose() {
        for (const track of this.tracks) if (track.url?.startsWith('blob:')) URL.revokeObjectURL(track.url);
        this.tracks.length = 0;
        this.fileKeys.clear();
    }
}
