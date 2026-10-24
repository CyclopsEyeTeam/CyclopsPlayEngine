// Play Engine Home — the player's entry, validated through the real pages.
//
// Home lists the creations in Play Engine's catalogue (data, not code) and
// opens each one through play.html: a slim "← Play Engine" bar over the
// creation's own, unchanged page in a same-origin frame. The Workshop is the
// unchanged Cyclops Map editor under the same bar. Every check here drives the
// real pages by their own links and controls; no engine file is involved.

import { STATUS_LABELS, normalizeCatalogue, playHref } from '../src/home/catalogue.js?v=home-1';

const resultEl = document.getElementById('result');
const lines = [];
const evidence = {};
let checks = 0;
let failures = 0;
function check(ok, label, detail = '') {
    checks++;
    if (!ok) failures++;
    lines.push(`${ok ? '[PASS]' : '[FAIL]'} ${label}${!ok && detail ? ` — ${detail}` : ''}`);
}
const json = (value) => JSON.stringify(value);
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(test, timeoutMs = 8000) {
    const started = performance.now();
    while (performance.now() - started < timeoutMs) {
        try { if (test()) return true; } catch { /* the frame is between documents */ }
        await delay(20);
    }
    return false;
}

const RAW = await (await fetch('../src/content/creations.json', { cache: 'no-store' })).json();
const CATALOGUE = normalizeCatalogue(RAW);
const SEED = await (await fetch('../src/content/seed/goblin-bell-slingshot.map.json', { cache: 'no-store' })).json();

// One shell frame, rendered (barely visible) so the creation's own frame loop keeps running.
const shell = document.createElement('iframe');
shell.style.cssText = 'position:fixed;left:0;top:0;width:1280px;height:860px;border:0;opacity:0.01;pointer-events:none;z-index:-1';
document.body.appendChild(shell);
const win = () => shell.contentWindow;
const doc = () => shell.contentDocument;
const at = (path) => win().location.pathname.endsWith(path) && doc().readyState === 'complete' && doc().body?.dataset.state;
const gameFrame = () => doc().querySelector('iframe.frame-page');
const gameWin = () => gameFrame()?.contentWindow;
const visibleText = (d) => d.body.innerText;

async function openHome() {
    shell.src = `../home.html?home-validation=${Date.now()}`;
    return until(() => at('/home.html') === 'ready');
}
async function follow(link, path, state = 'ready') {
    link.click();
    return until(() => at(path) === state);
}

try {
    // H01 — Home renders from the catalogue.
    {
        const ready = await openHome();
        const cards = [...doc().querySelectorAll('#creations > li.creation a.creation-link')];
        const shown = cards.map((a) => ({
            id: a.dataset.creation,
            href: a.getAttribute('href'),
            title: a.querySelector('.creation-title').textContent,
            summary: a.querySelector('.creation-summary').textContent,
            status: a.querySelector('.status').textContent,
        }));
        const expected = CATALOGUE.creations.map((c) => ({ id: c.id, href: playHref(c), title: c.title, summary: c.summary, status: STATUS_LABELS[c.status] }));
        const files = await Promise.all(CATALOGUE.creations.flatMap((c) => [c.entry, c.poster, c.map].filter(Boolean))
            .map(async (path) => [path, (await fetch(`../${path}`, { method: 'HEAD', cache: 'no-store' })).status]));
        // Art is expected exactly where the catalogue names a poster; a creation without one keeps the shared fallback (H04).
        const wantsArt = CATALOGUE.creations.map((c) => Boolean(c.poster));
        await until(() => [...doc().querySelectorAll('.poster')].every((p, i) => p.classList.contains('has-art') === wantsArt[i]), 3000);
        const art = [...doc().querySelectorAll('.poster')].map((p, i) => p.classList.contains('has-art') === wantsArt[i]);
        evidence.home = { shown, files };
        check(ready && doc().title === 'Cyclops Play Engine' && CATALOGUE.issues.length === 0 && CATALOGUE.creations.length === RAW.creations.length
            && json(shown) === json(expected) && files.every(([, status]) => status === 200) && art.every(Boolean)
            && doc().getElementById('catalogue-notice').hidden && doc().getElementById('creations-empty').hidden,
            `H01 Home ("Cyclops Play Engine") lists exactly the ${CATALOGUE.creations.length} catalogued creations, in catalogue order, with their titles, descriptions and truthful status labels; every entry page, poster and saved map is served; no catalogue issue`,
            json({ shown, files, art, issues: CATALOGUE.issues }));
        const preview = CATALOGUE.creations.find((c) => c.id === 'goblin-bell-slingshot');
        const preserved = CATALOGUE.creations.find((c) => c.id === 'the-broken-crossing');
        check(preview?.status === 'preview' && preview.entry === 'goblin-bell.html' && preserved?.status === 'preserved' && preserved.entry === 'workshop-repair.html'
            && CATALOGUE.creations.every((c) => ['goblin-bell.html', 'workshop-repair.html'].includes(c.entry)),
            'H01b statuses are truthful: Goblin Bell Slingshot is a development preview; The Broken Crossing (tagged cyclops-broken-crossing-v1) is a preserved release; nothing else is listed',
            json(CATALOGUE.creations));
    }

    // H02 — no architecture vocabulary, and no authoring controls, on Home.
    {
        const text = visibleText(doc());
        const banned = [/\bJSON\b/i, /Move Network/i, /Manaic/i, /particle/i, /\bScene\b/i, /\bentit(?:y|ies)\b/i, /\bObservation\b/,
            /\bWorld\b/, /\bR[0-9]\b/, /composition/i, /reference/i, /\bschema\b/i, /catalogue/i, /\.html\b/i, /\bPLAY\/STOP\b/, /editor/i, /\bIntent\b/];
        const found = banned.filter((pattern) => pattern.test(text)).map(String);
        const controls = doc().querySelectorAll('input, select, textarea, button, canvas, iframe').length;
        const list = doc().getElementById('creations').getBoundingClientRect();
        const workshop = doc().getElementById('workshop-link');
        const quiet = parseFloat(win().getComputedStyle(workshop).fontSize) < parseFloat(win().getComputedStyle(doc().querySelector('.creation-title')).fontSize)
            && workshop.getBoundingClientRect().top >= list.bottom;
        check(found.length === 0 && controls === 0 && quiet && workshop.getAttribute('href') === 'workshop.html',
            'H02 Home shows no architecture vocabulary (no JSON, Move Network, Manaic, particles, Scene, entities, World, R-routes, composition, references, editor) and no authoring control; the Workshop is one quiet link below the creations',
            json({ found, controls, quiet, text: text.slice(0, 400) }));
    }

    // H03 — invalid catalogue data fails visibly; Home stays usable.
    {
        const api = win().__playEngineHome;
        const valid = RAW.creations[0];
        const malformed = [null, 7, 'creations', [], {}, { contract: 'cyclops-play-engine.creations', schemaVersion: 2, creations: [] },
            { contract: 'someone-else', schemaVersion: 1, creations: [valid] }, { contract: 'cyclops-play-engine.creations', schemaVersion: 1, creations: {} }];
        const malformedSeen = malformed.map((raw) => {
            api.show(raw);
            return {
                cards: doc().querySelectorAll('#creations > li').length,
                notice: !doc().getElementById('catalogue-notice').hidden && /could not be read/.test(doc().getElementById('catalogue-notice').textContent),
                empty: !doc().getElementById('creations-empty').hidden,
                workshop: !!doc().getElementById('workshop-link'),
            };
        });
        const bad = [
            { ...valid, id: 'untitled', title: '' },
            { ...valid, id: 'climbs-out', title: 'Climbs out', entry: '../secrets.html' },
            { ...valid, id: 'elsewhere', title: 'Elsewhere', entry: 'https://example.com/game.html' },
            { ...valid, id: 'shell', title: 'The shell itself', entry: 'home.html' },
            { ...valid, id: 'boasting', title: 'Boasting', status: 'released' },
            { ...valid, id: 'remote-art', title: 'Remote art', poster: 'https://example.com/p.png' },
            { ...valid, title: 'Twin' },
            'not a creation',
            { ...valid, id: 'Bad Id', title: 'Bad id' },
        ];
        api.show({ ...RAW, creations: [valid, ...bad] });
        const issues = [...doc().querySelectorAll('#catalogue-issues li')].map((li) => li.textContent);
        const mixed = { cards: [...doc().querySelectorAll('#creations a.creation-link')].map((a) => a.dataset.creation), notice: !doc().getElementById('catalogue-notice').hidden, issues };
        let threw = null;
        try { for (const raw of [undefined, NaN, { creations: [undefined, null, 1] }, { contract: 'cyclops-play-engine.creations', schemaVersion: 1, creations: [null, [], 1, { id: {} }] }]) normalizeCatalogue(raw); } catch (error) { threw = String(error); }
        api.show(RAW);
        const restored = doc().querySelectorAll('#creations > li').length === CATALOGUE.creations.length && doc().getElementById('catalogue-notice').hidden;
        evidence.invalid = { malformedSeen, mixed };
        check(malformedSeen.every((s) => s.cards === 0 && s.notice && s.empty && s.workshop)
            && json(mixed.cards) === json([valid.id]) && mixed.notice && issues.length === bad.length
            && /“Climbs out” is not listed: it has no page to open/.test(issues.join('\n')) && /“Twin” is not listed: it repeats another creation’s id/.test(issues.join('\n'))
            && /“Boasting” is not listed: it has an unknown status/.test(issues.join('\n')) && /Entry 2 is not listed: it has no title/.test(issues.join('\n'))
            && /Entry 9 is not listed: it is not a creation/.test(issues.join('\n'))
            && threw === null && restored,
            `H03 a malformed catalogue (${malformed.length} shapes) lists nothing and says so, keeping the Workshop; ${bad.length} invalid entries (no title, a path outside Play Engine, another origin, the shell page, an unknown status, remote art, a repeated id, a non-object, a bad id) are each dropped and named in a visible notice while the valid one stays playable; normalizing never throws`,
            json({ malformedSeen, mixed, threw }));
    }

    // H04 — a new catalogue entry needs no layout change.
    {
        const api = win().__playEngineHome;
        api.show({ ...RAW, creations: [...RAW.creations, { id: 'test-entry', title: 'A Test Entry', summary: 'Only data: no poster, no code, no layout change.', entry: 'goblin-bell.html', status: 'preview' }] });
        const items = [...doc().querySelectorAll('#creations > li')];
        const widths = items.map((li) => Math.round(li.getBoundingClientRect().width));
        const listEl = doc().getElementById('creations');
        const added = items.at(-1);
        const ok = items.length === RAW.creations.length + 1 && new Set(widths).size === 1 && listEl.scrollWidth <= listEl.clientWidth
            && doc().documentElement.scrollWidth <= doc().documentElement.clientWidth
            && added?.querySelector('a').getAttribute('href') === 'play.html?creation=test-entry'
            && !added.querySelector('img') && added.querySelector('.poster-fallback').textContent === 'A'
            && win().getComputedStyle(added.querySelector('.poster-fallback')).visibility === 'visible';
        api.show(RAW);
        check(ok, `H04 adding a ${RAW.creations.length + 1}th creation to the data renders another card at the same width, with the shared poster fallback, without horizontal overflow — no markup, style or code change`,
            json({ widths, overflow: listEl.scrollWidth - listEl.clientWidth }));
    }

    // H05 — Goblin Bell launches from Home, plays its real saved Map, and returns Home.
    const launches = [];
    async function launchGoblinBell() {
        if (!at('/home.html')) await openHome();
        const started = performance.now();
        const navigated = await follow(doc().querySelector('a[data-creation="goblin-bell-slingshot"]'), '/play.html');
        const booted = navigated && await until(() => gameWin()?.__goblinBell?.play?.active && gameWin().document.getElementById('stones').textContent === '7');
        return { navigated, booted, ms: Math.round(performance.now() - started) };
    }
    // The player's own gesture: walk up to the sling, press on it, drag back, let go. Pointer
    // events are delivered as a browser does: the page claims the press, so no
    // compatibility mousedown reaches the ordinary click input.
    async function releaseFromThePage() {
        const page = gameWin();
        const { play } = page.__goblinBell;
        const canvas = page.document.getElementById('range-canvas');
        const sling = play.world.getEntity('sling-1');
        const client = (x, y) => {
            const screen = play.camera.worldToScreen(x, y);
            const rect = canvas.getBoundingClientRect();
            return { clientX: rect.left + screen.x * rect.width / canvas.width, clientY: rect.top + screen.y * rect.height / canvas.height };
        };
        const pointer = (type, at) => {
            const init = { pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, bubbles: true, cancelable: true, ...at };
            const passed = canvas.dispatchEvent(new page.PointerEvent(type, init));
            if (type === 'pointerdown' && passed) canvas.dispatchEvent(new page.MouseEvent('mousedown', init));
            return passed;
        };
        // The little player walks up within reach of the sling first (their own move Intent).
        play.engine.intentSystem.setIntent(play.player.id, { type: 'move', position: { x: sling.position.x - 30, y: sling.position.y } });
        await until(() => !play.player.components.movement.target && Math.hypot(play.player.position.x - (sling.position.x - 30), play.player.position.y - sling.position.y) < 1, 4000);
        const claimed = !pointer('pointerdown', client(sling.position.x, sling.position.y));
        pointer('pointermove', client(sling.position.x - 36, sling.position.y));
        pointer('pointermove', client(sling.position.x - 72, sling.position.y));
        await delay(400);                                 // keep pulling: the sling resists, the pouch yields over the page's own frames
        pointer('pointerup', client(sling.position.x - 72, sling.position.y));
        const released = claimed && await until(() => play.world.getEntity('pouch-1').state === 'STONES-6', 4000);
        return { released, pending: play.engine.worldMoments.inspectPending().map((record) => record.momentId) };
    }
    async function returnHome() {
        return follow(doc().getElementById('home-link'), '/home.html');
    }
    {
        const launch = await launchGoblinBell();
        const page = gameWin();
        const { play, authoredMap } = page.__goblinBell;
        const frame = gameFrame();
        const bar = doc().querySelector('.frame-bar');
        const seen = {
            url: win().location.pathname + win().location.search,
            title: doc().title,
            status: doc().getElementById('frame-status').textContent,
            src: frame.getAttribute('src'),
            sameMap: json(authoredMap.entities) === json(SEED.entities) && json(authoredMap.worldMomentDefinitions) === json(SEED.worldMomentDefinitions),
            barControls: [...bar.querySelectorAll('a, button, input, select, textarea')].map((el) => el.id || el.textContent.trim()),
        };
        const shot = await releaseFromThePage();
        const home = await returnHome();
        evidence.goblinBell = { launch, seen, shot };
        check(launch.navigated && launch.booted && seen.url === '/play.html?creation=goblin-bell-slingshot' && seen.title === 'Goblin Bell Slingshot — Cyclops Play Engine'
            && seen.status === 'Development preview' && seen.src === 'goblin-bell.html' && seen.sameMap
            && shot.released && shot.pending.includes('stone-lands') && home && !play.active,
            'H05 Home → Goblin Bell Slingshot opens its own page (no file, no Scene, no editor) on the real saved Map, marked "Development preview"; walking up to the sling, holding it, dragging back and letting go through the page\'s own input releases a stone; "← Play Engine" returns Home and that play has ended',
            json({ launch, seen, shot, home, stillActive: play.active }));
        check(json(seen.barControls) === json(['home-link']),
            'H05b the shell bar holds one control, "← Play Engine"; every other control on screen belongs to the creation',
            json(seen.barControls));
    }

    // H06 — repeated launch and return: every launch is fresh, nothing leaks.
    {
        const runs = [];
        const plays = [];
        for (let i = 0; i < 3; i++) {
            const launch = await launchGoblinBell();
            const { play } = gameWin().__goblinBell;
            const world = play.world;
            const fresh = {
                newRun: plays.every((earlier) => earlier !== play),
                pouch: world.getEntity('pouch-1').state,
                drum: world.getEntity('drum-1').state,
                stones: [...world.allEntities()].filter((e) => e.id.startsWith('stone-')).length,
                pending: play.engine.worldMoments.inspectPending().length,
                hud: gameWin().document.getElementById('stones').textContent,
                earlierActive: plays.filter((earlier) => earlier.active).length,
            };
            const shot = await releaseFromThePage();     // leave a stone in the air every time
            const home = await returnHome();
            plays.push(play);
            runs.push({ ...launch, fresh, released: shot.released, pendingAtExit: shot.pending.length, home, endedOnExit: !play.active });
        }
        evidence.repeated = runs;
        check(runs.every((r) => r.navigated && r.booted && r.home && r.released && r.endedOnExit && r.pendingAtExit > 0
            && r.fresh.newRun && r.fresh.pouch === 'STONES-7' && r.fresh.drum === 'SILENT' && r.fresh.stones === 0 && r.fresh.pending === 0 && r.fresh.hud === '7' && r.fresh.earlierActive === 0),
            'H06 three launch → release → return cycles, each leaving a stone in flight: every launch is a new run of the authored range (7 stones, silent drum, no stone, nothing pending), every return ends that run, and no earlier run is still active',
            json(runs));
    }

    // H07 — The Broken Crossing launches and returns.
    {
        if (!at('/home.html')) await openHome();
        const navigated = await follow(doc().querySelector('a[data-creation="the-broken-crossing"]'), '/play.html');
        const booted = navigated && await until(() => gameWin()?.__workshopRepair?.play?.active);
        const play = gameWin()?.__workshopRepair?.play;
        const seen = { title: doc().title, status: doc().getElementById('frame-status').textContent, src: gameFrame()?.getAttribute('src') };
        const home = await returnHome();
        check(booted && seen.title === 'The Broken Crossing — Cyclops Play Engine' && seen.status === 'Preserved release' && seen.src === 'workshop-repair.html' && home && play && !play.active,
            'H07 Home → The Broken Crossing opens its own page, marked "Preserved release"; "← Play Engine" returns Home and its play has ended',
            json({ navigated, booted, seen, home, stillActive: play?.active }));
    }

    // H08 — the Workshop: reachable from Home, the real editor, back to Home.
    {
        if (!at('/home.html')) await openHome();
        const navigated = await follow(doc().getElementById('workshop-link'), '/workshop.html');
        const editorReady = navigated && await until(() => gameWin()?.__cyclopsMap);
        const editorWin = gameWin();
        const api = editorWin.__cyclopsMap;
        const editorDoc = gameFrame().contentDocument;
        const before = json(api.serializeCurrent());
        editorDoc.querySelector('#map-header .cyclops-map-btn--play').click();
        const playing = api.playMode.active === true;
        editorDoc.querySelector('#map-header .cyclops-map-btn--stop').click();
        const stopped = api.playMode.active === false && json(api.serializeCurrent()) === before;
        const tools = ['Select / Move', 'Paint Ground', 'Place Entity'].every((label) => [...editorDoc.querySelectorAll('button')].some((b) => b.textContent.trim() === label))
            && !!editorDoc.querySelector('.cyclops-map-upload-label input[type=file]') && !!editorDoc.getElementById('map-move-network-panel');
        // Unsaved work: the shell asks before leaving; "Stay" keeps the editor.
        const cleanLeaveFirst = !api.isDirty();
        api.setSceneId(api.getSceneId());            // marks the editor dirty without changing its content
        const leaveCheck = doc().getElementById('leave-check');
        doc().getElementById('home-link').click();
        await delay(150);
        const asked = !leaveCheck.hidden && win().location.pathname.endsWith('/workshop.html');
        leaveCheck.querySelector('button').click();
        await delay(50);
        const stayed = leaveCheck.hidden && win().location.pathname.endsWith('/workshop.html') && gameWin() === editorWin && api.isDirty();
        doc().getElementById('home-link').click();
        await delay(50);
        const home = await follow(leaveCheck.querySelector('a'), '/home.html');
        check(editorReady && doc() && playing && stopped && tools && cleanLeaveFirst && asked && stayed && home,
            'H08 Home → Workshop opens the full, unchanged Cyclops Map editor (tools, Load JSON, Move Network) under the bar; editor PLAY/STOP works inside it and restores the authored bytes; with unsaved work "← Play Engine" asks first, "Stay" keeps the editor, "Leave anyway" returns Home',
            json({ navigated, editorReady, playing, stopped, tools, cleanLeaveFirst, asked, stayed, home }));
    }

    // H09 — an unknown creation is reported, not guessed.
    {
        const seen = [];
        for (const query of ['?creation=no-such-creation', '', '?creation=../map', '?creation=test-entry']) {
            shell.src = `../play.html${query}`;
            const missing = await until(() => at('/play.html') === 'missing');
            seen.push({ query, missing, frames: doc().querySelectorAll('iframe').length, heading: doc().querySelector('.frame-missing h1')?.textContent,
                back: doc().querySelector('.frame-missing a')?.getAttribute('href') });
        }
        check(seen.every((s) => s.missing && s.frames === 0 && s.heading === 'Creation not found' && s.back === 'home.html'),
            'H09 an unknown, missing, path-like or uncatalogued creation id opens nothing and says "Creation not found" with a way back to Play Engine',
            json(seen));
    }

    // H10 — the bar never covers the creation, and keys go to the creation.
    {
        await openHome();
        await launchGoblinBell();
        const bar = doc().querySelector('.frame-bar').getBoundingClientRect();
        const frame = gameFrame().getBoundingClientRect();
        const focus = await until(() => doc().activeElement === gameFrame(), 2000);
        const view = { width: win().innerWidth, height: win().innerHeight };
        const pathBefore = win().location.href;
        const shellWin = win();
        for (const key of ['Escape', 'Backspace', 'h', 'ArrowLeft']) doc().dispatchEvent(new shellWin.KeyboardEvent('keydown', { key, bubbles: true }));
        await delay(150);
        const keysIgnored = win().location.href === pathBefore;
        const geometry = { bar: [bar.top, bar.bottom], frame: [frame.top, frame.bottom, frame.width], view };
        await returnHome();
        check(bar.top === 0 && bar.bottom <= frame.top && Math.abs(frame.bottom - view.height) <= 1 && Math.abs(frame.width - view.width) <= 1 && focus && keysIgnored,
            'H10 the bar sits above the creation and never overlaps it (the creation fills the rest of the window); focus goes into the creation on launch; the shell binds no keys, so game keys never navigate',
            json({ geometry, focus, keysIgnored }));
    }
    // H11 — a published lounge creation: listed with its creator, opened on its base page over the saved map by reference.
    {
        // Re-opening Home while already there would race the click below with the pending navigation (the guard the other checks use).
        if (!at('/home.html')) await openHome();
        const card = doc().querySelector('a[data-creation="chime-meadow"]');
        const listed = {
            creator: card?.querySelector('.creation-creator')?.textContent,
            note: card?.querySelector('.status-note')?.textContent,
            status: card?.querySelector('.status')?.textContent,
            href: card?.getAttribute('href'),
        };
        const savedMap = await (await fetch('../src/content/saved/chime-meadow/map.json', { cache: 'no-store' })).json();
        const navigated = card && await follow(card, '/play.html');
        const booted = navigated && await until(() => gameWin()?.__goblinBell?.play?.active && gameWin().document.getElementById('stones').textContent === '12');
        const page = gameWin();
        const { play, authoredMap, saved } = page?.__goblinBell ?? {};
        const seen = booted ? {
            src: gameFrame().getAttribute('src'),
            shellTitle: doc().title,
            pageTitle: page.document.title,
            h1: page.document.querySelector('h1').textContent,
            eyebrow: page.document.querySelector('.eyebrow').textContent,
            note: page.document.querySelector('.status-note')?.textContent,
            goblinOnly: page.document.querySelectorAll('.goblin-only').length,
            savedId: saved?.id,
            sameMap: json(authoredMap.entities) === json(savedMap.entities) && json(authoredMap.worldMomentDefinitions) === json(savedMap.worldMomentDefinitions),
            lids: [...play.world.allEntities()].filter((e) => e.type === 'goblin-lid' || e.type === 'goblin-drum').length,
            chimes: [...play.world.allEntities()].filter((e) => e.type === 'goblin-bell').map((e) => e.id).sort(),
            last: page.document.getElementById('last').textContent,
        } : null;
        const home = booted && await returnHome();
        evidence.chimeMeadow = { listed, seen };
        check(listed.creator === 'by Fable (unverified)' && /^By Fable \(unverified claim\); published \d{4}-\d{2}-\d{2} by its creator \(unverified claim\)\. Agent-tested headless\./.test(listed.note ?? '')
            && listed.status === 'Development preview' && listed.href === 'play.html?creation=chime-meadow'
            && booted && seen.src === 'goblin-bell.html?creation=chime-meadow' && seen.shellTitle === 'Chime Meadow — Cyclops Play Engine' && seen.pageTitle === 'Chime Meadow — Cyclops Play Engine'
            && seen.h1 === 'Chime Meadow' && seen.eyebrow === 'Cyclops Play Engine · A lounge creation by Fable (unverified)' && seen.note === listed.note && seen.goblinOnly === 0
            && seen.savedId === 'chime-meadow' && seen.sameMap && seen.lids === 0 && json(seen.chimes) === json(['chime-1', 'chime-2', 'chime-3', 'chime-4'])
            && seen.last === 'The sling is ready.' && home && !play.active,
            'H11 a published lounge creation (Chime Meadow) is listed on Home with its creator and a truthful status note, opens on its base page (Goblin Bell\'s) over the saved map by reference (no copy, no lids, no drum, no goblin instructions), says whose it is, and "← Play Engine" ends its play',
            json({ listed, seen, home }));
        // The default Goblin Bell page is unchanged by this: no saved creation, the authored seed, the goblin lines.
        const plain = await launchGoblinBell();   // it opens Home itself when the shell is elsewhere
        const goblin = gameWin()?.__goblinBell;
        const unchanged = plain.booted && goblin.saved === null && json(goblin.authoredMap.entities) === json(SEED.entities)
            && gameWin().document.querySelectorAll('.goblin-only').length === 2 && gameWin().document.getElementById('last').textContent === 'Your first stone will wake the goblins.'
            && gameWin().document.querySelector('h1').textContent === 'Goblin Bell Slingshot';
        await returnHome();
        check(unchanged, 'H11b Goblin Bell Slingshot itself is unchanged: no saved creation, its own seed map, its goblin instructions and opening line', json({ plain, saved: goblin?.saved, lines: gameWin()?.document.querySelectorAll('.goblin-only').length }));
    }
} catch (error) {
    check(false, 'Play Engine Home validation completed without an exception', String(error?.stack ?? error));
} finally {
    shell.remove();
}

lines.push(`Checks: ${checks}`);
lines.push(`Failures: ${failures}`);
resultEl.textContent = lines.join('\n');
resultEl.className = failures === 0 ? 'pass' : 'fail';
window.__playEngineHomeValidation = evidence;
document.documentElement.dataset.checks = String(checks);
document.documentElement.dataset.failures = String(failures);
