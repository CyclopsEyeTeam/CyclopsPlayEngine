// willowSeed.js — registers the checked-in "willow" seed content (a
// Cyclops Art asset + two Cyclops Motion clips — see src/content/seed/)
// into the shared runtime AssetRegistry/MotionClipRegistry.
//
// This is a module-level side effect, imported for that effect alone (same
// pattern src/content/entities.js already uses for registerEntityDefinition
// — see that file's own header). Any composition root that imports
// entities.js (Cyclops Engine's main.js, Cyclops Map, this project's
// validation scripts) transitively runs this once, so `getAsset('willow')`
// and `getMotionClip('willow-sway'|'willow-impact')` are always available
// wherever a 'willow' entity might be created or previewed — without any
// of those callers needing to know willow specifically exists.
import { willowAsset } from './seed/willowAsset.js';
import { willowSwayClip, willowImpactClip } from './seed/willowMotion.js';
import { registerAsset } from '../art/AssetRegistry.js';
import { registerMotionClip } from '../motion/MotionClipRegistry.js?v=production-authoring-1';

registerAsset(willowAsset);
registerMotionClip(willowSwayClip);
registerMotionClip(willowImpactClip);
