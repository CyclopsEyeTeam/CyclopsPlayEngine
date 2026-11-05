// Play Engine's creation catalogue: the playable creations Play Engine owns,
// as data (src/content/creations.json). Home lists them; a creation is
// launched by its own existing entry page. Nothing here runs a game.
//
// The catalogue is validated whole: an invalid entry is dropped and reported,
// never half-shown, and a malformed catalogue lists nothing but still leaves
// Home (and the Workshop) usable.

export const CATALOGUE_URL = 'src/content/creations.json';
// What each status tells a player. "preserved" is a tagged, accepted release;
// "preview" is playable but still in development.
export const STATUS_LABELS = Object.freeze({ preserved: 'Preserved release', preview: 'Development preview' });
export const CREATION_STATUSES = Object.freeze(Object.keys(STATUS_LABELS));
// Play Engine's own shell pages are never a creation's entry.
const SHELL_PAGES = new Set(['home.html', 'play.html', 'workshop.html']);
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// A creation's entry is a page in Play Engine's own root: same origin, no path.
const ENTRY = /^[a-z0-9]+(?:-[a-z0-9]+)*\.html$/;
const POSTER = /^src\/content\/posters\/[a-z0-9]+(?:-[a-z0-9]+)*\.(?:png|webp|jpe?g)$/;
// A published lounge creation references its saved map (never a copy) and names its creator.
const SAVED_MAP = /^src\/content\/saved\/[a-z0-9]+(?:-[a-z0-9]+)*\/map\.json$/;
const ACCENT = /^#[0-9a-f]{6}$/i;

const UNREADABLE = 'The list of creations could not be read.';
const text = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;

function entryIssues(entry) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return ['is not a creation'];
    const issues = [];
    if (typeof entry.id !== 'string' || !ID.test(entry.id) || entry.id.length > 64) issues.push('has no usable id');
    if (!text(entry.title, 60)) issues.push('has no title');
    if (!text(entry.summary, 200)) issues.push('has no short description');
    if (typeof entry.entry !== 'string' || !ENTRY.test(entry.entry) || SHELL_PAGES.has(entry.entry)) issues.push('has no page to open');
    if (!CREATION_STATUSES.includes(entry.status)) issues.push('has an unknown status');
    if (entry.statusNote !== undefined && !text(entry.statusNote, 140)) issues.push('has an empty or overlong status note');
    if (entry.poster !== undefined && (typeof entry.poster !== 'string' || !POSTER.test(entry.poster))) issues.push('has a picture outside the posters folder');
    if (entry.accent !== undefined && (typeof entry.accent !== 'string' || !ACCENT.test(entry.accent))) issues.push('has an unreadable accent colour');
    if (entry.map !== undefined && (typeof entry.map !== 'string' || !SAVED_MAP.test(entry.map))) issues.push('has a saved map outside the saved folder');
    if (entry.creator !== undefined && !text(entry.creator, 60)) issues.push('has an empty or overlong creator');
    return issues;
}

/** Validated creations plus readable issues; never throws. */
export function normalizeCatalogue(raw) {
    if (!raw || typeof raw !== 'object' || raw.contract !== 'cyclops-play-engine.creations' || raw.schemaVersion !== 1 || !Array.isArray(raw.creations)) {
        return { creations: [], issues: [UNREADABLE] };
    }
    const creations = [];
    const issues = [];
    const seen = new Set();
    raw.creations.forEach((entry, index) => {
        const label = typeof entry?.title === 'string' && entry.title.trim() ? `“${entry.title.trim()}”` : `Entry ${index + 1}`;
        const problems = entryIssues(entry);
        if (!problems.length && seen.has(entry.id)) problems.push('repeats another creation’s id');
        if (problems.length) {
            issues.push(`${label} is not listed: it ${problems.join(', ')}.`);
            return;
        }
        seen.add(entry.id);
        creations.push(Object.freeze({
            id: entry.id,
            title: entry.title.trim(),
            summary: entry.summary.trim(),
            entry: entry.entry,
            status: entry.status,
            ...(entry.statusNote ? { statusNote: entry.statusNote.trim() } : {}),
            ...(entry.poster ? { poster: entry.poster } : {}),
            ...(entry.accent ? { accent: entry.accent } : {}),
            ...(entry.map ? { map: entry.map } : {}),
            ...(entry.creator ? { creator: entry.creator.trim() } : {}),
        }));
    });
    return { creations: Object.freeze(creations), issues: Object.freeze(issues) };
}

/** Fetch and validate the catalogue. A failed fetch is an issue, not an exception. */
export async function loadCatalogue(url = CATALOGUE_URL) {
    try {
        const response = await fetch(url, { cache: 'no-cache' });
        if (!response.ok) return { creations: [], issues: [UNREADABLE] };
        return normalizeCatalogue(await response.json());
    } catch {
        return { creations: [], issues: [UNREADABLE] };
    }
}

export const playHref = (creation) => `play.html?creation=${encodeURIComponent(creation.id)}`;
/** The page the frame opens: a creation's own page, told which map to load when it has a saved one (or is a world3d.html room). */
export const pageSrc = (creation) => (creation.map || creation.entry === 'world3d.html' ? `${creation.entry}?creation=${encodeURIComponent(creation.id)}` : creation.entry);
