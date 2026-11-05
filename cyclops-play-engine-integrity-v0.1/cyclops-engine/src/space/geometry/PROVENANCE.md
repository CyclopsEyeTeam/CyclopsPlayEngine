# Provenance

Source repo: /home/fluffy/Documents/EtheralEngine, master commit `b50c7de`.
Copied: 2026-11-05. Only import paths and file-path literals that locate data were changed.

Layout mapping:
- `engine/*.js`, `engine/rendering/` -> `src/space/geometry/` (same shape)
- `game/content.js`, `interactions.js`, `migrate.js`, `storage.js` -> `src/space/geometry/content/`
- `game/maps/*.json` -> `src/space/geometry/rooms/`
- `game/units.js` -> `src/space/geometry/units-page.js`; `units.html` -> `E/units3d.html` (style.css inlined, E has no suitable stylesheet)
- `lab/agent-seat.mjs` -> `src/space/geometry/agent-seat.mjs`
- `lab/cases.js`, `lab/drive.js` -> `src/space/geometry/lab/` (run.mjs imports them)
- `vendor/cyclopsmotion/` -> `src/space/geometry/vendor/cyclopsmotion/` (rigSprite.js imports it; import path now `../vendor/`)
- `validation/*` -> `E/validation/geometry/`
- Root captures `ethereal-capture-room-proving-ground-{54,256}.json` and `lab/captures/synth-organic-block-cw.json` -> `validation/geometry/captures/`
- Text-only fixtures read as source by run.mjs (never imported, unmodified): `index.html`, `game/main.js`, `lab/replay-capture.mjs` -> `validation/geometry/fixtures/`
