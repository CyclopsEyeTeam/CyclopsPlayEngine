# Engine requests

What this game needs that the engine cannot do yet. One entry each; do not edit `engine/`.

<!-- Template:
## <short name>
- Need: what the game must do.
- Tried: the kit fields or system code you tried, and the refusal reason or wrong behaviour.
- Smallest engine change that would do it (a guess is fine).
-->

## Per-unit verbs (open in the starter)
- Need: a verb that only some unit kinds have (the ranger shoots from 6 m, the guard strikes up close).
- Tried: `verbs[].on` takes only the clicked thing's tags, and no condition tests the actor's kind. The starter's two
  foe verbs both match every unit, and the first listed (`strike`) always wins, so `shoot` is never offered.
- Smallest engine change that would do it: an optional `by` on a verb (a kind or tag list), checked against the acting unit.
