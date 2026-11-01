// Saved lounge creations as lounge adapters. A saved creation (lounge/saved.mjs)
// plays with its base creation's content; today the one base is the Goblin Bell
// sling. Published or not, it is playable here; Home lists it only once it is
// published, and then by reference to the same saved map.
import { aim, bearingFrom, glyphFor, labelFor, loadSling, release, status, view, viewHeader, WORDS } from './goblin-bell-slingshot.mjs';
import { join } from 'node:path';
import { listSaved, storeRoot } from '../saved.mjs';
import { makePlace } from './place.mjs';
import { makeKitGame } from './kit.mjs';

const SLING_HELP = [
    '`aim <bearing°> <pull px>` draws the sling: bearing is the throw direction (0° = +x, 90° = up the map, counter-clockwise), pull is how far back the pouch is drawn.',
    'The reply is THINK: strain %, throw distance, aiming angle and the landing point. Adjust and `aim` again, or `release`. `look` lists the targets with their bearing and distance from the sling.',
];

/** The lounge adapter for one saved creation record. */
export function savedAdapter(record, engineRoot) {
    const mapFile = join(storeRoot(engineRoot), record.id, 'map.json');
    if (record.base === 'kit') return { ...makeKitGame({ id: record.id, title: record.title, summary: record.summary, mapFile, saved: record }), saved: record, loungeOnly: true };
    if (record.base === 'place') {
        return { ...makePlace({ id: record.id, title: record.title, summary: record.summary, area: record.area, quiet: record.area === 'rest', mapFile, saved: record }), saved: record, loungeOnly: true };
    }
    if (record.base !== 'goblin-bell-slingshot') return null;
    const words = record.words ?? WORDS;
    return {
        id: record.id,
        title: record.title,
        summary: record.summary,
        saved: record,
        area: 'play',
        loungeOnly: !record.published,
        load: (context) => loadSling(context, { mapPath: mapFile, words }),
        afterStart: (play, loaded) => loaded.content.registerGoblinBellHeldRelease(play.engine.interactionSystem, play.engine.intentSystem),
        help: [record.summary, ...SLING_HELP],
        status,
        aim,
        release,
        bearingFrom,
        view,
        glyphFor,
        labelFor,
        viewHeader,
    };
}

/** Every saved creation the lounge can play, with the store's issues. */
export function savedAdapters(engineRoot) {
    const { saved, issues } = listSaved(engineRoot);
    return { adapters: saved.map((record) => savedAdapter(record, engineRoot)).filter(Boolean), issues };
}
