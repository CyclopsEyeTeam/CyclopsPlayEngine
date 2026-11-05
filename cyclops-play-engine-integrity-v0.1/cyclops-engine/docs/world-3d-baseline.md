# World-3d baseline (before the EtheralEngine port)

## Lounge (Node)

`cd cyclops-play-engine-integrity-v0.1 && node --test lounge/tests/*.test.mjs`

tests 97, pass 97, fail 0.

## Browser gate

On this machine the app window is hidden, so `validation/all.html` shows about 2800 checks with environmental timeouts, on main and on the branch alike. The four R3 movement gate pages pass on both, and isolated reruns of every page that differed matched main. A run in a visible window is still owed.
