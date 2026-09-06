// commands.js — Cyclops Art's undoable authoring actions.
//
// Unlike Cyclops Map (whose commands mutate a live, mutable World directly
// — see src/map/commands.js), AssetModel.js is pure/immutable: every edit
// function takes an asset and returns a NEW one. So Art needs only ONE
// generic command shape — "replace the store's current asset with the
// result of a pure transform, remember how to reverse it" — rather than a
// separate class per operation. This is still exactly Cyclops Map's
// undo/redo discipline (spec Part H): one committed command per finished
// user action (a whole stroke, a completed layer reorder, a slider
// released), never one per pointer-move — see ArtCanvas.js and
// ui/ColorPanel.js for where input is batched before a command is built.
//
// `store` is the tiny mutable box main.js hands every command
// (`{ get current(), set current(asset) }`), since CommandHistory itself
// only knows `{do(), undo()}` and has no idea "the current asset" exists.

export class AssetEditCommand {
    /**
     * @param {{current:object}} store
     * @param {(asset:object) => object} forward
     * @param {(asset:object) => object} backward
     * @param {string} label a short, semantic label (e.g. 'layerCreated') —
     *   used for the art.* observation this command's caller emits, not by
     *   CommandHistory itself.
     */
    constructor(store, forward, backward, label) {
        this.store = store;
        this._forward = forward;
        this._backward = backward;
        this.label = label;
    }

    do() {
        this.store.current = this._forward(this.store.current);
    }

    undo() {
        this.store.current = this._backward(this.store.current);
    }
}
