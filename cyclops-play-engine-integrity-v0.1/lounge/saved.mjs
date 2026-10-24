// Saved lounge creations and the smallest publication path.
//
// A saved creation is data in Play Engine's own content tree,
// `cyclops-engine/src/content/saved/<id>/`: `creation.json` (title, short
// description, creator attribution, base, published or not) beside `map.json`
// (the authored map). It is lounge-only until someone explicitly publishes it,
// which adds one entry to Home's catalogue (`src/content/creations.json`) that
// references the saved map by path. Nothing is duplicated or rewritten: Home
// opens the base creation's page over that map. Unpublishing removes the entry.
//
// The lounge authenticates nobody: creator and publisher are recorded as
// claims (`authenticated: false`). Publishing is allowed to the creator's own
// label, or to an explicit `--owner` claim, and the record says which.
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { engineImport } from './headless.mjs';
import { isId, sanitizeText, writeJsonAtomic } from './records.mjs';

export const SAVED_CONTRACT = 'cyclops-play-engine.saved-creation';
export const CATALOGUE_CONTRACT = 'cyclops-play-engine.creations';
/** Which existing creation a saved map plays with: its page, content and the lounge adapter. */
export const BASES = Object.freeze({
    'goblin-bell-slingshot': { page: 'goblin-bell.html', requiredDefinitions: ['goblin-sling', 'goblin-pouch'], accent: '#e9c46a' },
});

export const storeRoot = (engineRoot) => join(engineRoot, 'src', 'content', 'saved');
export const cataloguePath = (engineRoot) => join(engineRoot, 'src', 'content', 'creations.json');
/** The map path Home and the page reference: relative to cyclops-engine/, forward slashes, never duplicated. */
export const savedMapPath = (id) => `src/content/saved/${id}/map.json`;

const text = (value, max) => sanitizeText(value, max);
const isIso = (value) => typeof value === 'string' && Number.isFinite(Date.parse(value));

export function normalizeSaved(raw) {
    if (!raw || typeof raw !== 'object' || raw.contract !== SAVED_CONTRACT || raw.schemaVersion !== 1) return { record: null, issue: 'not a saved creation' };
    if (!isId(raw.id) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(raw.id)) return { record: null, issue: 'no usable id' };
    if (!BASES[raw.base]) return { record: null, issue: `${raw.id}: unknown base` };
    const creator = raw.creator && typeof raw.creator === 'object' ? raw.creator : {};
    const words = raw.words && typeof raw.words === 'object' ? raw.words : null;
    const published = raw.published && typeof raw.published === 'object' && isIso(raw.published.at)
        ? { at: raw.published.at, by: { label: text(raw.published.by?.label ?? 'unknown', 40) || 'unknown', role: raw.published.by?.role === 'owner' ? 'owner' : 'creator', authenticated: false }, statusNote: text(raw.published.statusNote ?? '', 140) || null }
        : null;
    return {
        issue: null,
        record: {
            id: raw.id,
            title: text(raw.title ?? raw.id, 60) || raw.id,
            summary: text(raw.summary ?? '', 200),
            base: raw.base,
            creator: { label: text(creator.label ?? 'unknown', 40) || 'unknown', host: text(creator.host ?? '', 24) || null, participantId: isId(creator.participantId) ? creator.participantId : null, authenticated: false },
            savedAt: isIso(raw.savedAt) ? raw.savedAt : null,
            words: words ? { target: text(words.target ?? 'bell', 20) || 'bell', targets: text(words.targets ?? 'bells', 20) || 'bells', fallen: text(words.fallen ?? '', 80) || 'All rung!' } : null,
            published,
        },
    };
}

/** Every readable saved creation, oldest save first, plus what could not be read. */
export function listSaved(engineRoot) {
    const root = storeRoot(engineRoot);
    if (!existsSync(root)) return { saved: [], issues: [] };
    const saved = [];
    const issues = [];
    for (const name of readdirSync(root, { withFileTypes: true })) {
        if (!name.isDirectory()) continue;
        const file = join(root, name.name, 'creation.json');
        if (!existsSync(file)) { issues.push(`${name.name}: no creation.json`); continue; }
        let raw;
        try { raw = JSON.parse(readFileSync(file, 'utf8')); } catch { issues.push(`${name.name}/creation.json is unreadable (kept as is)`); continue; }
        const { record, issue } = normalizeSaved(raw);
        if (!record) { issues.push(`${name.name}: ${issue}`); continue; }
        if (record.id !== name.name) { issues.push(`${name.name}: creation.json names a different id (${record.id})`); continue; }
        if (!existsSync(join(root, name.name, 'map.json'))) { issues.push(`${name.name}: no map.json`); continue; }
        saved.push(record);
    }
    saved.sort((a, b) => Date.parse(a.savedAt ?? 0) - Date.parse(b.savedAt ?? 0));
    return { saved, issues };
}

export function readSaved(engineRoot, id) {
    return listSaved(engineRoot).saved.find((record) => record.id === id) ?? null;
}

/** Validate a map for a base with the engine's own authoring validator and the base's required definitions. */
export async function validateMapFor(engineRoot, map, base, { modulesRoot = engineRoot } = {}) {
    const spec = BASES[base];
    if (!spec) return [`unknown base "${text(base, 40)}"`];
    await engineImport(modulesRoot, 'src/content/entities.js');
    const { validateAuthoredMapData } = await engineImport(modulesRoot, 'src/content/AuthoringReferenceValidator.js');
    const issues = validateAuthoredMapData(map).map((issue) => `${issue.code} at ${issue.path || '/'}${issue.id ? ` (${issue.id})` : ''}`);
    for (const definition of spec.requiredDefinitions) {
        if (!(map.entities ?? []).some((entity) => entity.definition === definition)) issues.push(`the map has no ${definition} entity, which ${base} needs`);
    }
    return issues;
}

/**
 * Save a map as a lounge creation (unpublished). Refuses an existing id, an
 * unknown base and an invalid map. Writes creation.json and map.json atomically.
 */
export async function saveCreation(engineRoot, { id, title, summary, base = 'goblin-bell-slingshot', map, creator, words = null, now = Date.now(), modulesRoot = engineRoot }) {
    if (!isId(id) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || id.length > 64) return { ok: false, error: 'id must be lower-case words joined by hyphens' };
    if (!text(title, 60)) return { ok: false, error: 'a title is required (at most 60 characters)' };
    if (!text(summary, 200)) return { ok: false, error: 'a short description is required (at most 200 characters)' };
    const folder = join(storeRoot(engineRoot), id);
    if (existsSync(folder)) return { ok: false, error: `"${id}" is already saved; choose another id` };
    if (existsSync(cataloguePath(engineRoot))) {
        const raw = JSON.parse(readFileSync(cataloguePath(engineRoot), 'utf8'));
        if ((raw.creations ?? []).some((entry) => entry?.id === id)) return { ok: false, error: `"${id}" is already a Home creation; choose another id` };
    }
    const issues = await validateMapFor(engineRoot, map, base, { modulesRoot });
    if (issues.length) return { ok: false, error: 'the map is not valid for this base', issues };
    mkdirSync(folder, { recursive: true });
    const record = {
        contract: SAVED_CONTRACT, schemaVersion: 1, id, title: text(title, 60), summary: text(summary, 200), base,
        creator: { label: text(creator?.label ?? 'agent', 40) || 'agent', host: text(creator?.host ?? '', 24) || null, participantId: isId(creator?.participantId) ? creator.participantId : null, authenticated: false },
        savedAt: new Date(now).toISOString(),
        ...(words ? { words } : {}),
        published: null,
    };
    writeJsonAtomic(join(folder, 'map.json'), map);
    writeJsonAtomic(join(folder, 'creation.json'), record);
    return { ok: true, saved: normalizeSaved(record).record, mapPath: savedMapPath(id), folder };
}

function readCatalogue(engineRoot) {
    const path = cataloguePath(engineRoot);
    const raw = JSON.parse(readFileSync(path, 'utf8'));
    if (!raw || raw.contract !== CATALOGUE_CONTRACT || raw.schemaVersion !== 1 || !Array.isArray(raw.creations)) throw Error('creations.json is not Play Engine\'s catalogue; nothing was changed');
    return { path, raw };
}

/** The catalogue entry a published saved creation gets: a reference to its saved map, a truthful status. */
export function catalogueEntryFor(record, published) {
    const base = BASES[record.base];
    return {
        id: record.id,
        title: record.title,
        summary: record.summary,
        entry: base.page,
        status: 'preview',
        statusNote: published.statusNote,
        map: savedMapPath(record.id),
        creator: record.creator.label,
        accent: base.accent,
    };
}

/**
 * Publish a saved creation to Home: one catalogue entry referencing the saved
 * map. `by` must be the creator's own label, or `owner: true` claims the owner's
 * authority; both are recorded unauthenticated. Refuses when already published.
 */
export function publishCreation(engineRoot, id, { by, owner = false, note = null, now = Date.now() }) {
    const record = readSaved(engineRoot, id);
    if (!record) return { ok: false, error: `no saved creation "${text(id, 64)}"` };
    if (record.published) return { ok: false, error: `"${id}" is already published (${record.published.at} by ${record.published.by.label})` };
    const label = text(by ?? '', 40);
    if (!owner && label !== record.creator.label) return { ok: false, error: `only the creator (${record.creator.label}) or the owner (--owner) may publish "${id}"; you said "${label || 'nobody'}"` };
    const { path, raw } = readCatalogue(engineRoot);
    if (raw.creations.some((entry) => entry?.id === id)) return { ok: false, error: `Home already lists "${id}"` };
    const at = new Date(now).toISOString();
    // Creator and publisher are claims until Cyclops CLI provides authenticated identity; Home says so in as many words.
    const statusNote = `By ${record.creator.label} (unverified claim); published ${at.slice(0, 10)} by ${owner ? 'the owner' : 'its creator'} (unverified claim). Agent-tested headless.${note ? ` ${text(note, 140)}` : ''}`;
    if (statusNote.length > 140) return { ok: false, error: `the status note would be ${statusNote.length} characters; Home allows 140. Shorten --note (${140 - (statusNote.length - (note ? text(note, 140).length + 1 : 0))} characters are free).` };
    const published = { at, by: { label: label || (owner ? 'owner' : record.creator.label), role: owner ? 'owner' : 'creator', authenticated: false }, statusNote };
    const entry = catalogueEntryFor(record, published);
    writeJsonAtomic(path, { ...raw, creations: [...raw.creations, entry] });
    const file = join(storeRoot(engineRoot), id, 'creation.json');
    writeJsonAtomic(file, { ...JSON.parse(readFileSync(file, 'utf8')), published });
    return { ok: true, entry, published };
}

/** Remove a saved creation from Home. The saved files stay. */
export function unpublishCreation(engineRoot, id, { by, owner = false } = {}) {
    const record = readSaved(engineRoot, id);
    if (!record) return { ok: false, error: `no saved creation "${text(id, 64)}"` };
    const label = text(by ?? '', 40);
    if (!owner && label !== record.creator.label) return { ok: false, error: `only the creator (${record.creator.label}) or the owner (--owner) may unpublish "${id}"` };
    const { path, raw } = readCatalogue(engineRoot);
    const remaining = raw.creations.filter((entry) => entry?.id !== id);
    if (remaining.length === raw.creations.length && !record.published) return { ok: false, error: `"${id}" is not published` };
    writeJsonAtomic(path, { ...raw, creations: remaining });
    const file = join(storeRoot(engineRoot), id, 'creation.json');
    writeJsonAtomic(file, { ...JSON.parse(readFileSync(file, 'utf8')), published: null });
    return { ok: true, id };
}
