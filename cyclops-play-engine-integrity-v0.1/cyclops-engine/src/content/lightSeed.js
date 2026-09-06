// lightSeed.js — registers the checked-in "torch-flicker" Cyclops Motion
// seed clip (Cyclops Light v0.1) into the shared MotionClipRegistry.
// Same module-level-side-effect pattern as willowSeed.js.
import { torchFlickerClip } from './seed/lightMotion.js';
import { registerMotionClip } from '../motion/MotionClipRegistry.js?v=production-authoring-1';

registerMotionClip(torchFlickerClip);
