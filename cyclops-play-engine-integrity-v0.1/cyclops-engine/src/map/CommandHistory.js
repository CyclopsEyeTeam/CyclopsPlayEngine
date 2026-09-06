// CommandHistory — Cyclops Map's undo/redo stack (spec section 22).
//
// Deliberately tiny: a command is just `{ do(), undo(), label? }`. Nothing
// here knows about entities, tiles, or the World — that's what
// src/map/commands.js is for. This file only knows how to run one, remember
// it, and reverse it later.
//
// The important discipline lives in HOW callers use this, not in this
// class: one committed command per finished user action (a placement, a
// completed drag, a whole paint stroke, one Inspector edit) — never a
// snapshot of the entire world per pointer-move frame. See EditorInput.js
// for where drags/strokes are accumulated and committed exactly once.

export class CommandHistory {
    constructor() {
        this._undoStack = [];
        this._redoStack = [];
    }

    /** Run a command immediately and push it onto the undo stack. */
    execute(command) {
        command.do();
        this._undoStack.push(command);
        this._redoStack.length = 0; // a fresh action invalidates any redo branch
    }

    undo() {
        const command = this._undoStack.pop();
        if (!command) return false;
        command.undo();
        this._redoStack.push(command);
        return true;
    }

    redo() {
        const command = this._redoStack.pop();
        if (!command) return false;
        command.do();
        this._undoStack.push(command);
        return true;
    }

    get canUndo() {
        return this._undoStack.length > 0;
    }

    get canRedo() {
        return this._redoStack.length > 0;
    }

    /** Forget all history — used when a whole new map is loaded, not for ordinary editing. */
    clear() {
        this._undoStack.length = 0;
        this._redoStack.length = 0;
    }
}
