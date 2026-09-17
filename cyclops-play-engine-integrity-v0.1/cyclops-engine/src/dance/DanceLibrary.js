// DanceLibrary — the authored catalog of Moves and Dances.
//
// Same role ContentRegistry plays for placeable entities, AssetRegistry for
// Art assets and MotionClipRegistry for hand-authored clips: a plain lookup
// so a Dance can name a Move by id instead of embedding it, and so the
// compiler can resolve that id without knowing where Moves come from (the
// seed vocabulary, localStorage, an imported file, or an edit made a second
// ago in the editor).
//
// Unlike MotionClipRegistry this is an INSTANCE rather than module state.
// An authoring tool needs more than one catalog to exist at once — a live
// editing library, a freshly reloaded one to compare it against, an
// isolated one inside a validation page — and module-level state would make
// "save, reload, prove it matches" impossible to test honestly.
//
// Everything stored here is authored data, normalized on the way in. The
// library never holds a compiled clip, a cue list, a playhead or any other
// runtime artefact.

import { normalizeMove, normalizeDance, isValidMove, isValidDance } from './DanceDefinition.js';

export class DanceLibrary {
    constructor() {
        this._moves = new Map();
        this._dances = new Map();
    }

    // ---- moves -------------------------------------------------------------

    putMove(move) {
        // An entry that is not an object with its own id is not a Move with a
        // missing field — it is not a Move. Defaulting one into existence
        // would quietly resurrect corrupt saved data under an invented id.
        if (!move || typeof move !== 'object' || typeof move.id !== 'string' || !move.id) return null;
        const normalized = normalizeMove(move);
        if (!isValidMove(normalized)) return null;
        this._moves.set(normalized.id, normalized);
        return normalized;
    }

    getMove(id) { return this._moves.get(id) ?? null; }
    hasMove(id) { return this._moves.has(id); }
    removeMove(id) { return this._moves.delete(id); }
    listMoves() { return [...this._moves.values()].sort((a, b) => a.id.localeCompare(b.id)); }

    // ---- dances ------------------------------------------------------------

    putDance(dance) {
        if (!dance || typeof dance !== 'object' || typeof dance.id !== 'string' || !dance.id) return null;
        const normalized = normalizeDance(dance);
        if (!isValidDance(normalized)) return null;
        this._dances.set(normalized.id, normalized);
        return normalized;
    }

    getDance(id) { return this._dances.get(id) ?? null; }
    hasDance(id) { return this._dances.has(id); }
    removeDance(id) { return this._dances.delete(id); }
    listDances() { return [...this._dances.values()].sort((a, b) => a.id.localeCompare(b.id)); }

    // ---- whole-library document -------------------------------------------

    /**
     * The complete authored library as one plain, JSON-safe document. This
     * IS the save format — there is no second serialization and nothing is
     * computed here, so a saved library and a reloaded one are comparable
     * byte for byte.
     */
    toDocument() {
        return {
            kind: 'zilodance.library',
            version: 1,
            moves: this.listMoves(),
            dances: this.listDances(),
        };
    }

    /** Replace this library's contents wholesale from a document. Malformed entries are skipped, never thrown. */
    loadDocument(document) {
        this._moves.clear();
        this._dances.clear();
        for (const move of Array.isArray(document?.moves) ? document.moves : []) this.putMove(move);
        for (const dance of Array.isArray(document?.dances) ? document.dances : []) this.putDance(dance);
        return this;
    }

    /** A detached copy — useful for "reload into a second library and compare". */
    clone() {
        return new DanceLibrary().loadDocument(this.toDocument());
    }

    /** Which Moves a Dance names that this library does not hold. */
    missingMovesFor(danceId) {
        const dance = this.getDance(danceId);
        if (!dance) return [];
        return [...new Set(dance.steps.map((s) => s.moveId).filter((id) => !this.hasMove(id)))];
    }
}
