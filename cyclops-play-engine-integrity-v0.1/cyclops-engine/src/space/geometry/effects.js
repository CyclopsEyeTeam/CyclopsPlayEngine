// Effects — the ONLY channel by which gameplay mutates World truth.
// An interaction completes → its effects apply → World changes →
// presentation observes the change next frame. Effects never render,
// never play sound, never emit observations; callers do that.
//
// Supported effect ops in V0:
//   { op: 'setState', state }

export function applyEffect(world, effect, ctx) {
    switch (effect.op) {
        case 'setState': {
            ctx.target.state = effect.state;
            return { ok: true };
        }
        default:
            return { ok: false, reason: `unknown effect op: ${effect.op}` };
    }
}

export function applyAllEffects(world, effects, ctx) {
    const failures = [];
    for (const effect of effects ?? []) {
        const result = applyEffect(world, effect, ctx);
        if (!result.ok) failures.push(result.reason);
    }
    return { ok: failures.length === 0, failures };
}
