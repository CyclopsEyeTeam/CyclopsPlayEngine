// Play Engine's frame: a slim shell bar ("← Play Engine") above one unchanged
// page in a same-origin frame — a creation's own entry page
// (play.html?creation=<id>) or the Workshop editor (workshop.html → map.html).
// Going Home navigates this whole page away, which unloads the framed page; a
// creation's own pagehide handling then ends its play. Nothing here runs,
// steps or reaches into a game.

import { STATUS_LABELS, loadCatalogue, pageSrc } from './catalogue.js?v=home-1';

const stage = document.getElementById('frame-stage');
const titleEl = document.getElementById('frame-title');
const statusEl = document.getElementById('frame-status');
const homeLink = document.getElementById('home-link');

function mount(src, title) {
    const frame = document.createElement('iframe');
    frame.className = 'frame-page';
    frame.title = title;
    frame.allow = 'autoplay; fullscreen';
    // Keys belong to the page inside, not the bar.
    frame.addEventListener('load', () => frame.contentWindow?.focus());
    frame.src = src;
    stage.replaceChildren(frame);
    return frame;
}

function missing(heading, message) {
    document.title = 'Not found — Cyclops Play Engine';
    titleEl.textContent = heading;
    const box = document.createElement('div');
    box.className = 'frame-missing';
    const h1 = document.createElement('h1');
    h1.textContent = heading;
    const p = document.createElement('p');
    p.textContent = message;
    const back = document.createElement('a');
    back.href = 'home.html';
    back.textContent = 'Back to Play Engine';
    box.append(h1, p, back);
    stage.replaceChildren(box);
    document.body.dataset.state = 'missing';
}

// Leaving the Workshop with unsaved work asks first; the editor's own dirty flag decides.
function guardUnsavedWork(frame) {
    const check = document.getElementById('leave-check');
    homeLink.addEventListener('click', (event) => {
        if (!frame.contentWindow?.__cyclopsMap?.isDirty?.()) return;
        event.preventDefault();
        check.hidden = false;
        check.querySelector('button').focus();
    });
    check.querySelector('button').addEventListener('click', () => {
        check.hidden = true;
        frame.contentWindow?.focus();
    });
}

async function playCreation() {
    const id = new URLSearchParams(location.search).get('creation');
    const { creations } = await loadCatalogue();
    const creation = creations.find((entry) => entry.id === id);
    if (!creation) {
        missing('Creation not found', 'That creation is not in this Play Engine’s list.');
        return;
    }
    document.title = `${creation.title} — Cyclops Play Engine`;
    titleEl.textContent = creation.title;
    statusEl.textContent = STATUS_LABELS[creation.status];
    statusEl.className = `status status-${creation.status}`;
    statusEl.hidden = false;
    if (creation.accent) document.body.style.setProperty('--accent', creation.accent);
    const page = await fetch(creation.entry, { method: 'HEAD', cache: 'no-cache' }).catch(() => null);
    if (!page?.ok) {
        missing(creation.title, 'This creation’s page could not be opened.');
        return;
    }
    mount(pageSrc(creation), creation.title);
    document.body.dataset.creation = creation.id;
    document.body.dataset.state = 'ready';
    // Leaving ended this play; a page brought back from the browser's cache starts fresh.
    window.addEventListener('pageshow', (event) => { if (event.persisted) location.reload(); });
}

function openWorkshop() {
    document.title = 'Workshop — Cyclops Play Engine';
    titleEl.textContent = 'Workshop';
    guardUnsavedWork(mount('map.html', 'Workshop'));
    document.body.dataset.state = 'ready';
}

if (document.body.dataset.frame === 'workshop') openWorkshop();
else await playCreation();
