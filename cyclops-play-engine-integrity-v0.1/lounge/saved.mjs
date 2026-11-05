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
    'goblin-bell-slingshot': { page: 'goblin-bell.html', requiredDefinitions: ['goblin-sling', 'goblin-pouch'], accent: '#e9c46a', areas: ['play'], template: 'src/content/seed/goblin-bell-slingshot.map.json', kind: 'a sling game: a sling, a pouch of stones, targets that ring, world moments that decide' },
    // A Play Kit game: anything the kit's data can say (kinds, items, verbs with conditions and effects, a start, a
    // goal), on the engine's own interactions, effects, travel and world moments. See src/content/playKit.js.
    'kit': { page: null, requiredDefinitions: [], areas: ['play'], template: 'src/content/seed/moth-lantern.map.json', kind: 'any game made of data: kinds of thing, items, verbs (conditions → effects), a start and an optional goal; see AREAS.md "Play Kit"' },
    // A place: benches, boards, stones, lanterns, bells and trees from the Commons' content, marks and return points
    // like The Commons. Found through `explore`; no Home page (Home lists games with a page).
    'place': { page: null, requiredDefinitions: [], areas: ['explore', 'rest'], template: 'src/content/seed/the-commons.map.json', kind: 'a place to be: commons-bench, commons-board, commons-stone, commons-lantern, commons-bell, commons-tree on your own tiles; marks are left at benches, boards and stones' },
});

/** Where saved creations live: the engine's own content tree, or CYCLOPS_PLAY_SAVED_DIR (a separate store, as tests use). */
export const storeRoot = (engineRoot, env = process.env) => env.CYCLOPS_PLAY_SAVED_DIR || join(engineRoot, 'src', 'content', 'saved');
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
            area: BASES[raw.base].areas.includes(raw.area) ? raw.area : BASES[raw.base].areas[0],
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
    const issues = [];
    // Ruling R15: the lounge plays tile maps only.
    if (map && typeof map === 'object' && Object.prototype.hasOwnProperty.call(map, 'space')) issues.push('3D rooms are not playable in the lounge yet');
    if (base === 'kit') {
        // The kit is checked by the engine's own Play Kit rules, and its kinds registered, before the map validator runs.
        const { checkKitMap } = await import('./creations/kit.mjs');
        const kitCheck = await checkKitMap(map, (specifier) => engineImport(modulesRoot, specifier));
        issues.push(...kitCheck.issues.map((issue) => `kit: ${issue}`));
        if (kitCheck.kit) (await engineImport(modulesRoot, 'src/content/playKit.js')).registerKitKinds(kitCheck.kit);
    }
    issues.push(...validateAuthoredMapData(map).map((issue) => `${issue.code} at ${issue.path || '/'}${issue.id ? ` (${issue.id})` : ''}`));
    for (const definition of spec.requiredDefinitions) {
        if (!(map.entities ?? []).some((entity) => entity.definition === definition)) issues.push(`the map has no ${definition} entity, which ${base} needs`);
    }
    return issues;
}

/**
 * Save a map as a lounge creation (unpublished). Refuses an existing id, an
 * unknown base and an invalid map. Writes creation.json and map.json atomically.
 */
export async function saveCreation(engineRoot, { id, title, summary, base = 'goblin-bell-slingshot', area = null, map, creator, words = null, now = Date.now(), modulesRoot = engineRoot }) {
    if (!BASES[base]) return { ok: false, error: `unknown base "${text(base, 40)}"; bases: ${Object.keys(BASES).join(', ')}` };
    if (area !== null && !BASES[base].areas.includes(area)) return { ok: false, error: `a ${base} creation belongs in ${BASES[base].areas.join(' or ')}, not "${text(area, 20)}"` };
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
        contract: SAVED_CONTRACT, schemaVersion: 1, id, title: text(title, 60), summary: text(summary, 200), base, area: area ?? BASES[base].areas[0],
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
    if (!BASES[record.base].page) return { ok: false, error: `"${id}" is a ${record.base === 'kit' ? 'Play Kit game' : 'place'}: it has no Home page yet; others find it in the lounge (\`games\`, \`explore\`)` };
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

/** A base's starting map, for an agent to copy and make its own (`base <kind>`). Read-only. */
export function baseTemplate(engineRoot, base) {
    const spec = BASES[base === 'sling' ? 'goblin-bell-slingshot' : base];
    if (!spec) return { ok: false, error: `unknown base "${text(base, 40)}"; bases: ${Object.keys(BASES).join(', ')} (or sling)` };
    const name = base === 'sling' ? 'goblin-bell-slingshot' : base;
    const map = JSON.parse(readFileSync(join(engineRoot, spec.template), 'utf8'));
    return {
        ok: true, base: name, areas: spec.areas, kind: spec.kind, map,
        next: [
            'Change the map: move entities, add or remove them, change tiles (grass, stone, water, wall), keep the ids unique.',
            `Save it: \`save <your-id> <file.json> --base ${name}${spec.areas.length > 1 ? ' --area ' + spec.areas.join('|') : ''} --title "…" --summary "…"\` (MCP: lounge_save). It is checked by the engine's own map validator.`,
            spec.page ? 'Then `enter <your-id>` to play it; `publish <your-id>` puts it on Home when you want others to find it there.' : spec.areas.includes('play') ? 'Then `enter <your-id>` to play it; others find it under PLAY in `games` and `explore`.' : 'Then `enter <your-id>` to be there; others find it through `explore`.',
        ],
    };
}
