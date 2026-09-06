// DebugOverlay — the F3 panel. Its whole purpose is to make Cyclops's
// internal pipeline OBSERVABLE (spec section 17 in v0.1.0, extended by
// v0.1.1's Reactive Presentation Foundation, section 19/20), not to look
// nice.
//
// IMPORTANT: the timestamps shown here measure Cyclops's own internal
// software pipeline (when an input event was handled, when intent was
// last set, when the simulation last consumed it, when a frame was last
// submitted). They are NOT a measurement of true physical input-to-photon
// latency — a browser cannot reliably know when a monitor physically
// illuminated a pixel. Treat them as relative, internal instrumentation.
//
// The "Recent observations" list at the bottom reads directly from
// ObservationSystem's bounded ring buffer and formats each entry into a
// short line ONLY here, at display time — the structured object is what's
// authoritative (see ObservationSystem.js / PresentationSystem.js);
// English text is derived, never the other way around (spec section 11).

export class DebugOverlay {
    constructor(hostElement) {
        this.el = document.createElement('div');
        this.el.className = 'cyclops-debug-overlay';
        this.el.hidden = true;
        hostElement.appendChild(this.el);

        this.el.innerHTML = `
            <div class="cyclops-debug-overlay__section">
                <strong>Cyclops Debug (F3)</strong>
                <div>FPS: <span data-field="fps"></span></div>
                <div>Frame time: <span data-field="frameTime"></span> ms</div>
                <div>Sim update time: <span data-field="simTime"></span> ms</div>
                <div>Render time: <span data-field="renderTime"></span> ms</div>
                <div>Presentation update time: <span data-field="presentationTime"></span> ms</div>
            </div>
            <div class="cyclops-debug-overlay__section">
                <em>Internal pipeline timestamps (not physical input-to-photon latency)</em>
                <div>Last input: <span data-field="tInput"></span></div>
                <div>Last intent: <span data-field="tIntent"></span></div>
                <div>Last sim consumed: <span data-field="tSim"></span></div>
                <div>Last frame submitted: <span data-field="tFrame"></span></div>
                <div>Intent&rarr;acknowledged: <span data-field="ackLatency"></span></div>
            </div>
            <div class="cyclops-debug-overlay__section">
                <em>Reactive presentation / observation cost</em>
                <div>Active presentation responses: <span data-field="activeResponseCount"></span></div>
                <div>Observations emitted this frame: <span data-field="observationsThisFrame"></span></div>
                <div>Observation subscribers: <span data-field="observationSubscribers"></span></div>
            </div>
            <div class="cyclops-debug-overlay__section">
                <em>Cyclops Particles cost (spec: "particle cost must be OBSERVABLE")</em>
                <div>Active particles: <span data-field="particleActive"></span> / <span data-field="particleCapacity"></span></div>
                <div>Active emitters: <span data-field="particleEmitters"></span></div>
                <div>Spawned / expired this frame: <span data-field="particleSpawned"></span> / <span data-field="particleExpired"></span></div>
                <div>Dropped spawns (frame / total): <span data-field="particleDroppedFrame"></span> / <span data-field="particleDroppedTotal"></span></div>
                <div>Particle update time: <span data-field="particleUpdateTime"></span> ms</div>
            </div>
            <div class="cyclops-debug-overlay__section">
                <em>Cyclops Surface / Reflection cost (spec: "reflection cost must be OBSERVABLE, separate from semantic meaning")</em>
                <div>Visible reflective Surfaces: <span data-field="reflectionSurfaces"></span></div>
                <div>Active reflection sources: <span data-field="reflectionSources"></span></div>
                <div>Reflected particles: <span data-field="reflectionParticles"></span></div>
                <div>Reflection update time: <span data-field="reflectionUpdateTime"></span> ms</div>
                <div>Planar views: <span data-field="reflectionPlanarViews"></span> / <span data-field="reflectionPlanarCandidates"></span></div>
                <div>Planar target: <span data-field="reflectionTarget"></span></div>
                <div>Planar render time: <span data-field="reflectionPlanarTime"></span> ms</div>
            </div>
            <div class="cyclops-debug-overlay__section">
                <em>Manaic semantic trace (event &rarr; Impulse &rarr; opted-in response owners)</em>
                <div>Authored bindings: <span data-field="manaicBindings"></span></div>
                <div>Recent Impulses: <span data-field="manaicImpulseCount"></span></div>
                <div>Active waves: <span data-field="manaicActiveWaves"></span> / <span data-field="manaicWaveLimit"></span> (dropped <span data-field="manaicDroppedWaves"></span>)</div>
                <div>Last: <span data-field="manaicLast"></span></div>
                <div>World query: <span data-field="manaicQueryTime"></span> ms</div>
                <pre data-field="manaicReceivers"></pre>
            </div>
            <div class="cyclops-debug-overlay__section">
                <em>Movement source trace (Movement owns commit; Manaic may listen)</em>
                <div>Recent commits: <span data-field="movementCommitCount"></span></div>
                <div>Last commit: <span data-field="movementLast"></span></div>
                <div>Route: <span data-field="movementRoute"></span></div>
            </div>
            <div class="cyclops-debug-overlay__section">
                <em>Cyclops Scene cost (spec: "Scene complexity must never cost input latency" — this panel is quiet/zeroed whenever no Scene is active)</em>
                <div>Scene: <span data-field="sceneId"></span> [<span data-field="sceneState"></span>]</div>
                <div>Environment: <span data-field="sceneEnvironment"></span></div>
                <div>Active bindings: <span data-field="sceneBindingCount"></span></div>
                <div>Events this frame: <span data-field="sceneEventsThisFrame"></span></div>
                <div>Last dispatch time: <span data-field="sceneDispatchTime"></span> ms</div>
                <pre data-field="sceneEvents"></pre>
            </div>
            <div class="cyclops-debug-overlay__section">
                <em>Cyclops Audio cost (spec: "sound expresses an occurrence, it does not create it" — voice budget/state must be OBSERVABLE, separate from semantic meaning; this panel is quiet/zeroed whenever no AudioSystem is wired in)</em>
                <div>Audio: <span data-field="audioState"></span> <span data-field="audioMuted"></span></div>
                <div>Active voices: <span data-field="audioActiveVoices"></span> / <span data-field="audioVoiceLimit"></span> (sfx <span data-field="audioBusSfx"></span> / ambient <span data-field="audioBusAmbient"></span> / music <span data-field="audioBusMusic"></span>)</div>
                <div>Started / rejected this frame: <span data-field="audioStarted"></span> / <span data-field="audioRejected"></span></div>
                <div>Active loops: <span data-field="audioLoopCount"></span></div>
                <div>Decoded buffers cached: <span data-field="audioBufferCount"></span></div>
                <div>Last event&rarr;scheduled time: <span data-field="audioDispatchTime"></span> ms</div>
                <pre data-field="audioEvents"></pre>
            </div>
            <div class="cyclops-debug-overlay__section">
                <strong>Actor</strong>
                <div>Intent: <span data-field="intent"></span></div>
                <div>Action: <span data-field="action"></span></div>
                <div>Progress: <span data-field="progress"></span></div>
            </div>
            <div class="cyclops-debug-overlay__section">
                <strong>Hovered entity</strong>
                <pre data-field="entity"></pre>
            </div>
            <div class="cyclops-debug-overlay__section">
                <strong>Recent observations</strong>
                <pre data-field="observations"></pre>
            </div>
        `;

        this._fields = {};
        for (const node of this.el.querySelectorAll('[data-field]')) {
            this._fields[node.getAttribute('data-field')] = node;
        }
    }

    toggle() {
        this.el.hidden = !this.el.hidden;
        return !this.el.hidden;
    }

    get isVisible() {
        return !this.el.hidden;
    }

    /**
     * @param {object} data see main.js for the exact shape assembled each frame.
     */
    update(data) {
        if (this.el.hidden) return;

        this._fields.fps.textContent = data.fps.toFixed(0);
        this._fields.frameTime.textContent = data.frameTime.toFixed(2);
        this._fields.simTime.textContent = data.simTime.toFixed(2);
        this._fields.renderTime.textContent = data.renderTime.toFixed(2);
        this._fields.presentationTime.textContent = data.presentationTime.toFixed(3);

        this._fields.tInput.textContent = formatAgo(data.timestamps.input);
        this._fields.tIntent.textContent = formatAgo(data.timestamps.intent);
        this._fields.tSim.textContent = formatAgo(data.timestamps.sim);
        this._fields.tFrame.textContent = formatAgo(data.timestamps.frame);
        this._fields.ackLatency.textContent = data.acknowledgeLatencyMs != null ? `${data.acknowledgeLatencyMs.toFixed(1)} ms` : 'n/a yet';

        this._fields.activeResponseCount.textContent = data.activeResponseCount;
        this._fields.observationsThisFrame.textContent = data.observationsThisFrame;
        this._fields.observationSubscribers.textContent = data.observationSubscriberCount;

        const budget = data.particleBudget ?? { activeParticles: 0, capacity: 0, activeEmitters: 0, spawnedThisFrame: 0, expiredThisFrame: 0, droppedThisFrame: 0, droppedSpawns: 0, updateTimeMs: 0 };
        this._fields.particleActive.textContent = budget.activeParticles;
        this._fields.particleCapacity.textContent = budget.capacity;
        this._fields.particleEmitters.textContent = budget.activeEmitters;
        this._fields.particleSpawned.textContent = budget.spawnedThisFrame;
        this._fields.particleExpired.textContent = budget.expiredThisFrame;
        this._fields.particleDroppedFrame.textContent = budget.droppedThisFrame ?? 0;
        this._fields.particleDroppedTotal.textContent = budget.droppedSpawns ?? 0;
        this._fields.particleUpdateTime.textContent = budget.updateTimeMs.toFixed(3);

        const reflectionBudget = data.reflectionBudget ?? { visibleSurfaces: 0, activeReflectionSources: 0, reflectedParticles: 0, updateTimeMs: 0, planarViews: 0, planarCandidates: 0, planarTargetWidth: 0, planarTargetHeight: 0, planarRenderTimeMs: 0 };
        this._fields.reflectionSurfaces.textContent = reflectionBudget.visibleSurfaces;
        this._fields.reflectionSources.textContent = reflectionBudget.activeReflectionSources;
        this._fields.reflectionParticles.textContent = reflectionBudget.reflectedParticles;
        this._fields.reflectionUpdateTime.textContent = reflectionBudget.updateTimeMs.toFixed(3);
        this._fields.reflectionPlanarViews.textContent = reflectionBudget.planarViews ?? 0;
        this._fields.reflectionPlanarCandidates.textContent = reflectionBudget.planarCandidates ?? 0;
        this._fields.reflectionTarget.textContent = reflectionBudget.planarTargetWidth
            ? `${reflectionBudget.planarTargetWidth}×${reflectionBudget.planarTargetHeight}`
            : (reflectionBudget.planarFailure ?? 'none');
        this._fields.reflectionPlanarTime.textContent = (reflectionBudget.planarRenderTimeMs ?? 0).toFixed(3);

        const manaic = data.manaic ?? { enabled: false, bindingCount: 0, recentImpulseCount: 0, lastImpulse: null, lastReceivers: [], lastQueryMs: 0 };
        this._fields.manaicBindings.textContent = manaic.bindingCount ?? 0;
        this._fields.manaicImpulseCount.textContent = manaic.recentImpulseCount ?? 0;
        this._fields.manaicActiveWaves.textContent = manaic.activePropagationCount ?? 0;
        this._fields.manaicWaveLimit.textContent = manaic.maxActivePropagation ?? 0;
        this._fields.manaicDroppedWaves.textContent = manaic.droppedPropagationCount ?? 0;
        this._fields.manaicLast.textContent = manaic.lastImpulse
            ? `${manaic.lastImpulse.id} | ${manaic.lastImpulse.kind} | magnitude ${manaic.lastImpulse.magnitude.toFixed(2)} | radius ${manaic.lastImpulse.radius.toFixed(1)} | ${manaic.lastImpulse.sourceEvent?.event ?? 'unknown source'}`
            : (manaic.enabled ? '(none yet)' : '(disabled)');
        this._fields.manaicQueryTime.textContent = (manaic.lastQueryMs ?? 0).toFixed(3);
        this._fields.manaicReceivers.textContent = manaic.lastReceivers?.length
            ? manaic.lastReceivers.map((receiver) => {
                const state = receiver.delivered === false ? 'pending' : (receiver.accepted ? 'accepted' : 'rejected');
                const strength = Number.isFinite(receiver.localStrength) ? receiver.localStrength.toFixed(3) : 'arrival pending';
                return `${state} ${receiver.domain}:${receiver.receiverId ?? receiver.responseProfileId} @ ${strength}`;
            }).join('\n')
            : '(no receivers yet)';

        const movement = data.movement ?? { recentCommitCount: 0, lastCommit: null };
        const commit = movement.lastCommit;
        this._fields.movementCommitCount.textContent = movement.recentCommitCount ?? 0;
        this._fields.movementLast.textContent = commit
            ? `${commit.id} | ${commit.movementId} | ${commit.actorId} @ (${commit.position.x.toFixed(1)}, ${commit.position.y.toFixed(1)}) | ${commit.committedAt.toFixed(1)} ms`
            : '(none yet)';
        const linkedImpulse = commit && manaic.lastImpulse?.sourceEvent?.id === commit.id
            ? manaic.lastImpulse
            : null;
        this._fields.movementRoute.textContent = commit
            ? `${commit.semanticEvent ?? 'movement:committed'}${linkedImpulse ? ` → ${linkedImpulse.profileId} → ${linkedImpulse.id}` : ' → no matching Manaic Impulse'}`
            : '(no committed movement)';

        // Cyclops Scene (this milestone): `data.scene`/`data.sceneEvents` are
        // OPTIONAL, same discipline as `particleBudget`/`reflectionBudget`
        // above — a caller that never constructs a SceneSystem (e.g. Cyclops
        // Map's own editor loop) simply never passes them, and this panel
        // renders a quiet, honest "no active scene" rather than fake zeros.
        const scene = data.scene ?? { active: false };
        this._fields.sceneId.textContent = scene.active ? scene.sceneId : '(none)';
        this._fields.sceneState.textContent = scene.active ? scene.state : '-';
        this._fields.sceneEnvironment.textContent = scene.active ? (scene.environmentId ?? '(none)') : '-';
        this._fields.sceneBindingCount.textContent = scene.active ? scene.bindingCount : 0;
        this._fields.sceneEventsThisFrame.textContent = scene.active ? scene.eventsThisFrame : 0;
        this._fields.sceneDispatchTime.textContent = (scene.active ? scene.lastDispatchTimeMs : 0).toFixed(3);
        const sceneEvents = data.sceneEvents ?? [];
        this._fields.sceneEvents.textContent = sceneEvents.length
            ? sceneEvents.map(formatSceneEvent).join('\n')
            : '(no scene events yet)';

        // Cyclops Audio (this milestone): `data.audio`/`data.audioEvents` are
        // OPTIONAL, same discipline as `data.scene`/`data.sceneEvents` above —
        // a caller that never constructs an AudioSystem (none currently do,
        // but the pattern must hold generically) simply never passes them,
        // and this panel renders a quiet, honest "unavailable" rather than
        // fake zeros. `available: false` also covers the real "no Web Audio
        // API in this environment" case (spec: "Audio may fail, Play may
        // not") — same rendering either way, since both mean "nothing to show."
        const audio = data.audio ?? { available: false, state: 'unavailable' };
        this._fields.audioState.textContent = audio.available ? audio.state : 'unavailable';
        this._fields.audioMuted.textContent = audio.available && audio.muted ? '(muted)' : '';
        this._fields.audioActiveVoices.textContent = audio.available ? audio.activeVoices : 0;
        this._fields.audioVoiceLimit.textContent = audio.available ? audio.globalVoiceLimit : 0;
        const busCounts = audio.available ? audio.busVoiceCounts : { sfx: 0, ambient: 0, music: 0 };
        this._fields.audioBusSfx.textContent = busCounts.sfx ?? 0;
        this._fields.audioBusAmbient.textContent = busCounts.ambient ?? 0;
        this._fields.audioBusMusic.textContent = busCounts.music ?? 0;
        this._fields.audioStarted.textContent = audio.available ? audio.voicesStartedThisFrame : 0;
        this._fields.audioRejected.textContent = audio.available ? audio.voicesRejectedThisFrame : 0;
        this._fields.audioLoopCount.textContent = audio.available ? audio.activeLoopCount : 0;
        this._fields.audioBufferCount.textContent = audio.available ? audio.decodedBufferCount : 0;
        this._fields.audioDispatchTime.textContent = (audio.available && audio.lastEventToScheduledMs != null ? audio.lastEventToScheduledMs : 0).toFixed(3);
        const audioEvents = data.audioEvents ?? [];
        this._fields.audioEvents.textContent = audioEvents.length
            ? audioEvents.map(formatAudioEvent).join('\n')
            : '(no audio events yet)';

        this._fields.intent.textContent = data.intent ? JSON.stringify(summarizeIntent(data.intent)) : 'none';
        this._fields.action.textContent = data.action
            ? `${data.action.interactionId} on ${data.action.targetId} [${data.action.state}]`
            : 'none';
        this._fields.progress.textContent = data.action ? `${data.action.progress.toFixed(2)}s / ${data.action.duration.toFixed(2)}s` : '-';

        this._fields.entity.textContent = data.entity ? JSON.stringify(data.entity, null, 2) : '(nothing hovered)';

        this._fields.observations.textContent = data.recentObservations.length
            ? data.recentObservations.map(formatObservation).reverse().join('\n')
            : '(none yet)';
    }
}

function formatAgo(timestamp) {
    if (!timestamp) return 'never';
    const deltaMs = performance.now() - timestamp;
    return `${deltaMs.toFixed(0)} ms ago`;
}

function summarizeIntent(intent) {
    const { type, targetId, interactionId, position } = intent;
    return { type, targetId, interactionId, position };
}

/** One short line per bounded Scene debug-trace entry (see SceneSystem.getRecentEvents) — deliberately distinct from formatObservation: this is orchestration diagnostics, never semantic meaning. */
function formatSceneEvent(entry) {
    const responses = entry.responses.length ? ` -> ${entry.responses.join(', ')}` : '';
    return `${entry.event} | ${entry.outcome}${responses}`;
}

/** One short line per bounded Audio debug-trace entry (see AudioSystem.getRecentEvents) — technical trace, distinct from formatObservation's semantic meaning, same spirit as formatSceneEvent. */
function formatAudioEvent(entry) {
    return `${entry.type} | ${entry.detail}`;
}

/** One short line per observation, derived from the structured record — never the other way around. */
function formatObservation(observation) {
    const subject = observation.entityId ?? (observation.position ? 'ground' : 'world');
    const label = observation.response ?? observation.type;
    const extra = observation.cause ? ` (${observation.cause})` : '';
    return `${subject} | ${label}${extra} | ${observation.category}`;
}
