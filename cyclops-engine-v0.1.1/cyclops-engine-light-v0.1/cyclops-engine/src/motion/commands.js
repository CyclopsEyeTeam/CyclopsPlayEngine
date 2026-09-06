// commands.js — Cyclops Motion's undoable authoring actions.
//
// Exactly the same shape as Cyclops Art's src/art/commands.js, for exactly
// the same reason: a MotionClip (see MotionClip.js) is plain, pure data,
// so every edit is "replace the store's current clip with a new one,
// remember how to reverse it" rather than a bespoke class per operation.
// One committed command per finished user action (Part H: a keyframe drag
// = one committed history operation on release, never one per pointer-move).

export class ClipEditCommand {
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
