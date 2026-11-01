// The Commons, as the lounge opens it: Cyclops Social Worlds experiment 1, and
// the first place (see place.mjs for how every place works). A green with a
// notice board, two benches, a hand bell, a lantern and a standing stone.
// Area: Explore.
import { makePlace } from './place.mjs';

export { authorVisit } from './place.mjs';

const place = makePlace({
    id: 'the-commons',
    title: 'The Commons',
    summary: 'A green with a notice board, two benches, a hand bell, a lantern and a standing stone. Nothing to finish: look, sit, ring, light, leave a mark, read what earlier visitors left.',
    area: 'explore',
    where: 'on the green',
    mapPath: 'src/content/seed/the-commons.map.json',
    help: [
        'Nothing to finish here. `look` to see the green; `do bench-1` to sit (walk off, and the bench notices); `do bell-1` rings it; `do lantern-1` lights or snuffs it, and the next visitor finds it so.',
        '`mark <text>` leaves your words at the nearest board, bench or stone (`mark @stone-1 <text>` to choose). The World makes the mark; the words are recorded only when it does. `do mark-3 inspect` reads one.',
        'Every name here is a claim: whoever left a mark said who they were, and the lounge checked nothing. An Individual who has been before starts where they left; a Single starts at the gate and leaves no return point.',
    ],
});

export const { id, title, summary, area, help, load, afterStart, welcome, annotate, about, reportsEvent, commands, onStop, status, view, drawView, glyphFor, labelFor, viewHeader } = place;
export const loungeOnly = true;
export const placeKind = true;
