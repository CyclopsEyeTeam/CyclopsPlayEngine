// Play Engine Home: the player's way in. It lists the playable creations in
// Play Engine's catalogue and opens each through play.html. It shows no
// authoring tools; the Workshop is one quiet link away.

import { STATUS_LABELS, loadCatalogue, normalizeCatalogue, playHref } from './catalogue.js?v=home-1';

const list = document.getElementById('creations');
const empty = document.getElementById('creations-empty');
const notice = document.getElementById('catalogue-notice');
const issueList = document.getElementById('catalogue-issues');

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function poster(creation) {
    const frame = el('span', 'poster');
    frame.append(el('span', 'poster-fallback', creation.title.charAt(0)));
    frame.firstChild.setAttribute('aria-hidden', 'true');
    if (creation.poster) {
        const art = new Image();
        art.alt = '';
        art.decoding = 'async';
        art.addEventListener('load', () => frame.classList.add('has-art'));
        art.addEventListener('error', () => art.remove());   // the fallback stays
        art.src = creation.poster;
        frame.append(art);
    }
    return frame;
}

function card(creation) {
    const item = el('li', 'creation');
    if (creation.accent) item.style.setProperty('--accent', creation.accent);
    const link = el('a', 'creation-link');
    link.href = playHref(creation);
    link.dataset.creation = creation.id;
    const body = el('span', 'creation-body');
    body.append(el('span', `status status-${creation.status}`, STATUS_LABELS[creation.status]),
        el('span', 'creation-title', creation.title),
        el('span', 'creation-summary', creation.summary));
    if (creation.creator) body.append(el('span', 'creation-creator', `by ${creation.creator} (unverified)`));
    if (creation.statusNote) body.append(el('span', 'status-note', creation.statusNote));
    body.append(el('span', 'play-cue', 'Play'));
    link.append(poster(creation), body);
    item.append(link);
    return item;
}

function show({ creations, issues }) {
    list.replaceChildren(...creations.map(card));
    empty.hidden = creations.length > 0;
    issueList.replaceChildren(...issues.map((issue) => el('li', null, issue)));
    notice.hidden = issues.length === 0;
    document.body.dataset.state = 'ready';
    return { creations, issues };
}

const catalogue = show(await loadCatalogue());

// Read-only handle for validation, like the creation pages' own.
window.__playEngineHome = Object.freeze({ catalogue, show: (raw) => show(normalizeCatalogue(raw)) });
