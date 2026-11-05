// WorldMomentResolver — R3 World-Timed Resolution (scheduled and movement-reached moments).
//
// Earned by three independent creation findings (scheduled, movement-reached
// and recurring routes; see R3-WORLD-TIMED-RESOLUTION-*.md): a world-owned
// process can reach a moment independently of player Intent, and that moment
// must read authoritative current World truth and produce authoritative
// consequences on the simulation clock.
//
// Ownership is deliberately split:
//   moment source (an existing World timer) owns WHEN;
//   this resolver owns WHAT IS TRUE NOW — one single-meaning read through the
//     existing requirement handlers, about the moment's own subject;
//   the existing EffectSystem owns WHAT CHANGES — authored met/unmet effects;
//   Observation records THAT IT HAPPENED — once, after the consequences.
//
// It is not a scheduler, event bus, predicate language or behaviour runtime.
// Only declared definitions can be armed, only by existing authoritative
// effects; it never touches Intent, Actions, Movement or expression systems.
// Pending moments bind to the subject's runtime entity instance, so a reused
// entity id can never inherit another instance's moment. All state here is
// runtime-only and is discarded with the Play session.

import { evaluateRequirement } from '../interaction/RequirementEvaluator.js';
import { WORLD_MOMENT_SUBJECT } from './WorldMomentDefinition.js';

// A deterministic resource limit, not gameplay meaning. Arming beyond it is
// rejected visibly; existing pending moments are never dropped or replaced.
export const MAX_PENDING_WORLD_MOMENTS = 32;
// Scheduled moments and the terminal outcome of an opted-in autonomous
// movement attempt. There is no per-step trigger.
export const WORLD_MOMENT_TRIGGERS = Object.freeze(['time', 'ARRIVED', 'BLOCKED']);
const MOVEMENT_TRIGGERS = Object.freeze(['ARRIVED', 'BLOCKED']);
const DIAGNOSTIC_LIMIT = 24;

const freezeCopy = (value) => {
    if (Array.isArray(value)) return Object.freeze(value.map(freezeCopy));
    if (value && typeof value === 'object') {
        return Object.freeze(Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, freezeCopy(entry)])));
    }
    return value;
};

export class WorldMomentResolver {
    constructor({ world, effectSystem }) {
        this.world = world;
        this.effectSystem = effectSystem;
        // Optional collaborator assigned by a composition root (Map PLAY).
        // Resolution is authoritative with or without it.
        this.observationSystem = null;
        this._definitions = new Map((world?.worldMomentDefinitions ?? []).map((definition) => [definition.id, definition]));
        this._pending = new Map();      // seq -> PENDING record, in arming order
        this._bySubject = new Map();    // subject entity instance -> Map(trigger -> seq)
        this._announced = new Set();
        this._nextSeq = 1;
        this._step = 0;
        this._simTime = 0;
        this._resolving = null;
        this._diagnostics = [];
        effectSystem.register('armWorldMoment', (effect) => this._arm(effect));
    }

    /**
     * Final simulation phase. Called once per fixed step after Action,
     * Movement and World timers, so every read sees this step's results.
     * Moments armed while resolving are not in this step's due set.
     */
    resolveStep(dt, outcomes = []) {
        this._step += 1;
        this._simTime += Number.isFinite(dt) ? dt : 0;
        if (this._pending.size === 0 && this._announced.size === 0 && outcomes.length === 0) return;

        for (const record of [...this._pending.values()]) {
            if (!this._bound(record)) this._terminate(record, 'orphaned');
        }

        const due = [];
        for (const seq of this._announced) {
            const record = this._pending.get(seq);
            if (record) due.push(record);
            else this._diagnose({ type: 'stale-announcement', seq });
        }
        this._announced.clear();
        // A movement attempt ends exactly once. Its matching moment becomes
        // due; any other movement-trigger moment bound to the same instance
        // can no longer occur for this attempt and ends as superseded. A fact
        // nothing waits for is recorded, never silently dropped.
        const endedThisStep = new Set();
        for (const outcome of outcomes) {
            // One attempt has one terminal truth: a second report for the same
            // instance in one step never disturbs the moment already claimed.
            if (endedThisStep.has(outcome?.entity)) {
                this._diagnose({ type: 'unclaimed-movement-outcome', entityId: outcome?.entityId ?? null, fact: outcome?.fact ?? null });
                continue;
            }
            const triggers = this._bySubject.get(outcome?.entity);
            let claimed = false;
            for (const trigger of MOVEMENT_TRIGGERS) {
                const record = this._pending.get(triggers?.get(trigger));
                if (!record) continue;
                if (trigger === outcome.fact) {
                    due.push(record);
                    claimed = true;
                } else {
                    this._terminate(record, 'superseded');
                }
            }
            if (claimed) endedThisStep.add(outcome.entity);
            else this._diagnose({ type: 'unclaimed-movement-outcome', entityId: outcome?.entityId ?? null, fact: outcome?.fact ?? null });
        }

        due.sort((a, b) => a.seq - b.seq);
        for (const record of due) {
            if (record.state !== 'PENDING') continue; // already recorded when it left PENDING
            if (!this._bound(record)) {
                this._terminate(record, 'orphaned');
                continue;
            }
            this._resolve(record);
        }
    }

    /** STOP: end every pending moment without consequence. */
    dispose() {
        let stopped = 0;
        for (const record of [...this._pending.values()]) {
            this._terminate(record, 'stopped');
            stopped++;
        }
        this._announced.clear();
        return { stopped };
    }

    /** Read-only diagnostic view of pending moments. Not gameplay API. */
    inspectPending() {
        return Object.freeze([...this._pending.values()].map((record) => freezeCopy({
            seq: record.seq,
            momentId: record.momentId,
            trigger: record.trigger,
            subjectId: record.subjectId,
            subjectBound: this._bound(record),
            state: record.state,
            armedStep: record.armedStep,
            armedBy: record.armedBy,
            after: record.after,
            dueSimTime: record.dueSimTime,
        })));
    }

    /** Bounded diagnostic trace (lifecycle, rejections, resolution detail). */
    getDiagnostics(limit = DIAGNOSTIC_LIMIT) {
        return Object.freeze(this._diagnostics.slice(-Math.max(0, limit)));
    }

    _arm(effect) {
        const resolving = this._resolving;
        const reject = (reason) => {
            this._diagnose({ type: 'rejected-arm', reason, momentId: effect?.momentId ?? null, subjectId: effect?.subjectId ?? null });
            console.warn(`[WorldMoment] armWorldMoment rejected (${reason}) for ${JSON.stringify(effect?.momentId ?? null)}`);
            return null;
        };
        const definition = this._definitions.get(effect?.momentId);
        if (!definition) return reject('unknown-moment');
        let subjectId = effect.subjectId;
        if (subjectId === WORLD_MOMENT_SUBJECT) {
            if (!resolving) return reject('subject-token-outside-resolution');
            subjectId = resolving.subjectId;
        }
        const subject = typeof subjectId === 'string' ? this.world.getEntity(subjectId) : null;
        if (!subject) return reject('subject-missing');
        const hasAfter = effect.after !== undefined;
        const hasOn = effect.on !== undefined;
        if (hasAfter === hasOn) return reject('invalid-trigger');
        if (hasOn) {
            if (!MOVEMENT_TRIGGERS.includes(effect.on)) return reject('invalid-trigger');
            // Outcome arming is scheduled only; a movement moment is armed by
            // the authoritative cause that starts the autonomous attempt.
            if (resolving) return reject('outcome-movement-trigger');
            // A space that owns movement (geometry) announces no ARRIVED/BLOCKED
            // outcomes yet: a moment armed on one would never resolve.
            if (this.world.space?.ownsMovement) return reject('movement-outcomes-unavailable');
            const movement = subject.components?.movement;
            if (subject.components?.actor || movement?.announcesOutcome !== true) return reject('movement-subject-not-autonomous');
            if (!movement.target) return reject('movement-attempt-inactive');
        } else if (typeof effect.after !== 'number' || !Number.isFinite(effect.after) || effect.after <= 0) {
            return reject('invalid-after');
        }
        const trigger = hasOn ? effect.on : 'time';
        if (this._bySubject.get(subject)?.has(trigger)) return reject('already-pending');
        if (this._pending.size >= MAX_PENDING_WORLD_MOMENTS) return reject('pending-limit');

        const seq = this._nextSeq++;
        const record = {
            seq,
            momentId: definition.id,
            subjectId,
            subject,
            trigger,
            after: hasOn ? null : effect.after,
            // Armed during Action/outside a step: the timer is first advanced
            // in the coming step. Armed while resolving: in the next step.
            // Either way the timer elapses `after` seconds from simTime now.
            dueSimTime: hasOn ? null : this._simTime + effect.after,
            armedStep: resolving ? this._step : this._step + 1,
            armedBy: resolving ? `moment:${resolving.seq}` : (typeof effect.cause === 'string' && effect.cause ? effect.cause : 'effect'),
            state: 'PENDING',
        };
        this._pending.set(seq, record);
        let triggers = this._bySubject.get(subject);
        if (!triggers) {
            triggers = new Map();
            this._bySubject.set(subject, triggers);
        }
        triggers.set(trigger, seq);
        // WHEN is owned by the moment source: an existing World timer, or
        // the opted-in body's own movement outcome. Neither carries game logic.
        if (!hasOn) this.world.scheduleAfter(effect.after, () => this._announced.add(seq));
        return record;
    }

    _resolve(record) {
        const definition = this._definitions.get(record.momentId);
        const read = this._read(definition.check, record.subject);
        const outcome = read.met ? 'met' : 'unmet';
        this._settle(record, 'RESOLVED');
        const effects = definition[outcome].map((effect) => this._substitute(effect, record.subjectId));
        const missingTargets = effects
            .filter((effect) => typeof effect.targetId === 'string' && !this.world.getEntity(effect.targetId))
            .map((effect) => effect.targetId);
        this._resolving = record;
        try {
            this.effectSystem.apply(effects);
        } finally {
            this._resolving = null;
        }
        this._diagnose({
            type: 'resolved',
            seq: record.seq,
            momentId: record.momentId,
            subjectId: record.subjectId,
            trigger: record.trigger,
            outcome,
            check: read.detail,
            consequences: effects.map((effect) => ({ type: effect.type, targetId: effect.targetId ?? effect.subjectId ?? null })),
            missingTargets,
        });
        // After the authoritative consequences: an observer of this record
        // already sees the World they produced.
        this.observationSystem?.emit({
            category: 'world',
            type: 'world.moment.resolved',
            entityId: record.subjectId,
            momentId: record.momentId,
            trigger: record.trigger,
            outcome,
        });
    }

    // One single-meaning read about the subject, through the existing
    // requirement handlers (one meaning of range and of state membership).
    _read(check, subject) {
        if (!check) return { met: true, detail: null };
        if (check.kind === 'withinDistance') {
            const other = this.world.getEntity(check.other);
            if (!other) return { met: false, detail: { kind: check.kind, other: check.other, distance: check.distance, otherMissing: true } };
            const result = evaluateRequirement({ type: 'inRange', range: check.distance }, { actor: subject, target: other });
            return { met: result.ok, detail: { kind: check.kind, other: check.other, distance: check.distance } };
        }
        const result = evaluateRequirement({ type: 'targetStateIn', states: check.states }, { target: subject });
        return { met: result.ok, detail: { kind: check.kind, states: check.states.slice() } };
    }

    _substitute(effect, subjectId) {
        const copy = { ...effect };
        if (copy.targetId === WORLD_MOMENT_SUBJECT) copy.targetId = subjectId;
        if (copy.subjectId === WORLD_MOMENT_SUBJECT) copy.subjectId = subjectId;
        return copy;
    }

    _bound(record) {
        return this.world.getEntity(record.subjectId) === record.subject;
    }

    _settle(record, state, reason = null) {
        record.state = state;
        record.reason = reason;
        this._pending.delete(record.seq);
        const triggers = this._bySubject.get(record.subject);
        if (triggers?.get(record.trigger) === record.seq) triggers.delete(record.trigger);
        if (triggers && triggers.size === 0) this._bySubject.delete(record.subject);
    }

    _terminate(record, reason) {
        this._settle(record, 'TERMINATED', reason);
        this._diagnose({ type: 'terminated', reason, seq: record.seq, momentId: record.momentId, subjectId: record.subjectId });
    }

    _diagnose(entry) {
        this._diagnostics.push(freezeCopy({ step: this._step, ...entry }));
        if (this._diagnostics.length > DIAGNOSTIC_LIMIT) this._diagnostics.shift();
    }
}
