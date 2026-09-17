// DancePanels — ZiloDance's DOM authoring surface.
//
// The brief for this tool was to make the architecture VISIBLE rather than
// hide it, so these panels name the real things: performer parts and groups
// as the creation declares them, authored pulses, expressive channels,
// travel intent, explicit commit points, and the resulting performance read
// straight out of SpatialCommitSystem. Nothing here invents a friendlier
// abstraction on top of the engine, because the point of the tool is to
// give an author the engine's own vocabulary to compose in.
//
// Every control writes AUTHORED data through the controller and then lets
// the ordinary compile -> perform -> present path show the result. No panel
// holds editing state of its own.

const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n2 = (value) => (Math.round(value * 100) / 100).toFixed(2);

export function renderLibraryPanel(root, controller) {
    const { library, selection, previewTarget } = controller.view();
    root.innerHTML = `
      <div class="zd-panel-head">
        <span>Library</span>
        <span class="zd-actions">
          <button data-act="new-move">+ Move</button>
          <button data-act="new-dance">+ Dance</button>
        </span>
      </div>
      <div class="zd-sub">Dances</div>
      <ul class="zd-list">
        ${library.dances.map((dance) => `
          <li class="${dance.id === selection.danceId ? 'sel' : ''}${previewTarget === 'dance' && dance.id === selection.danceId ? ' live' : ''}" data-dance="${esc(dance.id)}">
            <span class="zd-name">${esc(dance.label)}</span>
            <span class="zd-meta">${dance.steps.length} steps · ${dance.tempo.pulseMs}ms${dance.loop ? ' · loop' : ''}</span>
          </li>`).join('')}
      </ul>
      <div class="zd-sub">Moves</div>
      <ul class="zd-list">
        ${library.moves.map((move) => `
          <li class="${move.id === selection.moveId ? 'sel' : ''}${previewTarget === 'move' && move.id === selection.moveId ? ' live' : ''}" data-move="${esc(move.id)}">
            <span class="zd-name">${esc(move.label)}</span>
            <span class="zd-meta">${move.durationPulses}p · ${move.channels.length}ch · <em class="${move.travel === 'world' ? 'zd-world' : 'zd-inplace'}">${move.travel}</em>${move.commits.length ? ` · ${move.commits.length}⌾` : ''}</span>
          </li>`).join('')}
      </ul>
      <div class="zd-panel-head"><span>Library file</span></div>
      <div class="zd-row zd-wrap">
        <button data-act="save">Save</button>
        <button data-act="reload">Reload</button>
        <button data-act="export">Export…</button>
        <label class="zd-file">Import…<input type="file" accept="application/json" data-act="import" hidden /></label>
        <button data-act="reset">Reset to seed</button>
      </div>
      <div class="zd-note" data-role="storage"></div>`;

    root.querySelectorAll('[data-dance]').forEach((el) => el.addEventListener('click', () => controller.selectDance(el.dataset.dance)));
    root.querySelectorAll('[data-move]').forEach((el) => el.addEventListener('click', () => controller.selectMove(el.dataset.move)));
    root.querySelectorAll('[data-act]').forEach((el) => {
        const act = el.dataset.act;
        if (act === 'import') { el.addEventListener('change', (e) => controller.importLibrary(e.target.files?.[0])); return; }
        el.addEventListener('click', () => controller.libraryAction(act));
    });
}

export function renderMovePanel(root, controller) {
    const { move, selection, performer, channels: vocabulary } = controller.view();
    if (!move) { root.innerHTML = '<div class="zd-panel-head"><span>Move</span></div><div class="zd-note">No Move selected.</div>'; return; }

    const targetOptions = (current) => {
        const chosen = current?.all ? 'all:' : current?.group ? `group:${current.group}` : current?.role ? `role:${current.role}` : current?.entityId ? `entity:${current.entityId}` : '';
        const all = `<option value="all:" ${chosen === 'all:' ? 'selected' : ''}>performer · every part (root)</option>`;
        const groups = performer.groups.map((g) => `<option value="group:${esc(g.tag)}" ${chosen === `group:${g.tag}` ? 'selected' : ''}>group · ${esc(g.tag.replace('drawplayer-mark-i-', ''))} (${g.count})</option>`).join('');
        const roles = performer.roles.map((r) => `<option value="role:${esc(r)}" ${chosen === `role:${r}` ? 'selected' : ''}>part · ${esc(r)}</option>`).join('');
        const orphan = chosen && chosen !== 'all:' && !performer.groups.some((g) => `group:${g.tag}` === chosen) && !performer.roles.some((r) => `role:${r}` === chosen)
            ? `<option value="${esc(chosen)}" selected>${esc(chosen)} (not in this World)</option>` : '';
        return `${orphan}${all}<optgroup label="Groups">${groups}</optgroup><optgroup label="Parts">${roles}</optgroup>`;
    };

    root.innerHTML = `
      <div class="zd-panel-head">
        <span>Move — ${esc(move.label)}</span>
        <span class="zd-actions"><button data-act="preview-move">Preview this Move</button></span>
      </div>
      <div class="zd-grid">
        <label>Name<input data-field="label" value="${esc(move.label)}" /></label>
        <label>Duration <em>pulses</em><input data-field="durationPulses" type="number" min="0" step="0.25" value="${move.durationPulses}" /></label>
        <label>Hold <em>pulses</em><input data-field="holdPulses" type="number" min="0" step="0.25" value="${move.holdPulses}" /></label>
        <label>Travel intent
          <select data-field="travel">
            <option value="in-place" ${move.travel === 'in-place' ? 'selected' : ''}>in-place (expressive)</option>
            <option value="world" ${move.travel === 'world' ? 'selected' : ''}>world (intends to relocate)</option>
          </select>
        </label>
      </div>
      <div class="zd-note">Travel intent alone changes nothing. Movement reaches World only at an explicit commit point below.</div>

      <div class="zd-panel-head"><span>Expressive channels</span><span class="zd-actions"><button data-act="add-channel">+ Channel</button></span></div>
      ${move.channels.map((channel) => `
        <div class="zd-channel ${channel.id === selection.channelId ? 'sel' : ''}" data-channel="${esc(channel.id)}">
          <div class="zd-row">
            <select data-chfield="target" data-ch="${esc(channel.id)}">${targetOptions(channel.target)}</select>
            <select data-chfield="slot" data-ch="${esc(channel.id)}" title="ambient carries the performer root; transient carries per-part articulation">
              <option value="transient" ${channel.slot === 'transient' ? 'selected' : ''}>transient</option>
              <option value="ambient" ${channel.slot === 'ambient' ? 'selected' : ''}>ambient</option>
            </select>
            <button data-act="add-state" data-ch="${esc(channel.id)}" title="Add a state at the playhead">+ State</button>
            <button data-act="del-channel" data-ch="${esc(channel.id)}" class="zd-danger">×</button>
          </div>
          <table class="zd-states">
            <tr><th>pulse</th>${vocabulary.map((v) => `<th title="${esc(v.path)}">${esc(v.label)}</th>`).join('')}<th>ease</th><th></th></tr>
            ${channel.states.map((state) => `
              <tr class="${state.id === selection.stateId ? 'sel' : ''}" data-state="${esc(state.id)}" data-ch="${esc(channel.id)}">
                <td><input type="number" step="0.25" min="0" value="${state.atPulses}" data-stfield="atPulses" data-ch="${esc(channel.id)}" data-st="${esc(state.id)}" /></td>
                ${vocabulary.map((v) => `<td><input type="number" step="0.05" placeholder="·" value="${state.values[v.path] ?? ''}" data-stvalue="${esc(v.path)}" data-ch="${esc(channel.id)}" data-st="${esc(state.id)}" /></td>`).join('')}
                <td><select data-stfield="ease" data-ch="${esc(channel.id)}" data-st="${esc(state.id)}">
                  <option value="easeInOut" ${state.ease === 'easeInOut' ? 'selected' : ''}>easeInOut</option>
                  <option value="linear" ${state.ease === 'linear' ? 'selected' : ''}>linear</option>
                </select></td>
                <td><button data-act="del-state" data-ch="${esc(channel.id)}" data-st="${esc(state.id)}" class="zd-danger">×</button></td>
              </tr>`).join('')}
          </table>
          <div class="zd-note">Blank means "not authored here" — the previous authored value carries forward, or the property rests.</div>
        </div>`).join('') || '<div class="zd-note">No channels yet. Add one, or click a part on the stage and drag it.</div>'}

      <div class="zd-panel-head"><span>Commit points <em>expression → World</em></span><span class="zd-actions"><button data-act="add-commit">+ Commit</button></span></div>
      ${move.commits.map((commit) => `
        <div class="zd-row zd-commit">
          <input value="${esc(commit.label)}" data-cmfield="label" data-cm="${esc(commit.id)}" class="zd-grow" />
          <label>at <input type="number" step="0.25" min="0" value="${commit.atPulses}" data-cmfield="atPulses" data-cm="${esc(commit.id)}" /></label>
          <select data-cmfield="target" data-cm="${esc(commit.id)}">${targetOptions(commit.target)}</select>
          <select data-cmfield="slot" data-cm="${esc(commit.id)}">
            <option value="ambient" ${commit.slot === 'ambient' ? 'selected' : ''}>ambient</option>
            <option value="transient" ${commit.slot === 'transient' ? 'selected' : ''}>transient</option>
          </select>
          <label title="Also make expressed rotation authoritative World orientation"><input type="checkbox" data-cmfield="includeOrientation" data-cm="${esc(commit.id)}" ${commit.includeOrientation ? 'checked' : ''} /> orientation</label>
          <button data-act="del-commit" data-cm="${esc(commit.id)}" class="zd-danger">×</button>
        </div>`).join('') || '<div class="zd-note">No commit points. Every part of this Move is purely expressive — World position and orientation will not change.</div>'}
      ${controller.moveNotices().map((notice) => `<div class="zd-notice zd-notice-${esc(notice.level)}">${esc(notice.message)}</div>`).join('')}`;

    root.querySelectorAll('[data-field]').forEach((el) => {
        el.addEventListener('change', () => controller.setMoveField(el.dataset.field, el.type === 'number' ? Number(el.value) : el.value));
    });
    root.querySelectorAll('[data-chfield]').forEach((el) => {
        el.addEventListener('change', () => controller.setChannelField(el.dataset.ch, el.dataset.chfield, el.value));
    });
    root.querySelectorAll('[data-stfield]').forEach((el) => {
        el.addEventListener('change', () => controller.setStateField(el.dataset.ch, el.dataset.st, el.dataset.stfield, el.type === 'number' ? Number(el.value) : el.value));
    });
    root.querySelectorAll('[data-stvalue]').forEach((el) => {
        el.addEventListener('change', () => controller.setStateValue(el.dataset.ch, el.dataset.st, el.dataset.stvalue, el.value === '' ? null : Number(el.value)));
    });
    root.querySelectorAll('[data-cmfield]').forEach((el) => {
        el.addEventListener('change', () => controller.setCommitField(el.dataset.cm, el.dataset.cmfield, el.type === 'checkbox' ? el.checked : (el.type === 'number' ? Number(el.value) : el.value)));
    });
    root.querySelectorAll('[data-channel]').forEach((el) => el.addEventListener('click', () => controller.selectChannel(el.dataset.channel)));
    root.querySelectorAll('[data-state]').forEach((el) => el.addEventListener('click', () => controller.selectState(el.dataset.ch, el.dataset.state)));
    root.querySelectorAll('[data-act]').forEach((el) => el.addEventListener('click', (event) => {
        event.stopPropagation();
        controller.moveAction(el.dataset.act, { channelId: el.dataset.ch, stateId: el.dataset.st, commitId: el.dataset.cm });
    }));
}

export function renderDancePanel(root, controller) {
    const { dance, library } = controller.view();
    if (!dance) { root.innerHTML = '<div class="zd-panel-head"><span>Dance</span></div><div class="zd-note">No Dance selected.</div>'; return; }
    root.innerHTML = `
      <div class="zd-panel-head">
        <span>Dance — ${esc(dance.label)}</span>
        <span class="zd-actions"><button data-act="preview-dance">Preview this Dance</button></span>
      </div>
      <div class="zd-grid">
        <label>Name<input data-dfield="label" value="${esc(dance.label)}" /></label>
        <label>Pulse <em>ms</em><input data-dfield="pulseMs" type="number" min="20" step="10" value="${dance.tempo.pulseMs}" /></label>
        <label>Pulses / bar<input data-dfield="pulsesPerBar" type="number" min="1" step="1" value="${dance.tempo.pulsesPerBar}" /></label>
        <label>Loop<input data-dfield="loop" type="checkbox" ${dance.loop ? 'checked' : ''} /></label>
      </div>
      <div class="zd-panel-head"><span>Steps</span><span class="zd-actions">
        <select data-role="add-step-move">${library.moves.map((m) => `<option value="${esc(m.id)}">${esc(m.label)}</option>`).join('')}</select>
        <button data-act="add-step">+ Step at playhead</button></span></div>
      <table class="zd-steps">
        <tr><th>at pulse</th><th>Move</th><th>travel</th><th>commits</th><th></th></tr>
        ${dance.steps.map((step) => {
        const move = library.moves.find((m) => m.id === step.moveId);
        return `<tr data-step="${esc(step.id)}">
            <td><input type="number" step="0.25" min="0" value="${step.atPulses}" data-sfield="atPulses" data-sp="${esc(step.id)}" /></td>
            <td>${esc(move?.label ?? step.moveId)}${move ? '' : ' <em class="zd-danger">missing</em>'}</td>
            <td><em class="${move?.travel === 'world' ? 'zd-world' : 'zd-inplace'}">${esc(move?.travel ?? '—')}</em></td>
            <td>${move?.commits.length ?? 0}</td>
            <td><button data-act="del-step" data-sp="${esc(step.id)}" class="zd-danger">×</button></td>
          </tr>`;
    }).join('')}
      </table>
      <div class="zd-note">Two steps at the same pulse are performed simultaneously. Sequence and simultaneity are the same authored field.</div>`;

    root.querySelectorAll('[data-dfield]').forEach((el) => el.addEventListener('change', () => {
        controller.setDanceField(el.dataset.dfield, el.type === 'checkbox' ? el.checked : (el.type === 'number' ? Number(el.value) : el.value));
    }));
    root.querySelectorAll('[data-sfield]').forEach((el) => el.addEventListener('change', () => controller.setStepField(el.dataset.sp, el.dataset.sfield, Number(el.value))));
    root.querySelectorAll('[data-act]').forEach((el) => el.addEventListener('click', () => controller.danceAction(el.dataset.act, {
        stepId: el.dataset.sp,
        moveId: root.querySelector('[data-role="add-step-move"]')?.value,
    })));
}

export function renderInspector(root, controller) {
    const report = controller.inspect();
    const part = report.part;
    const row = (label, value, cls = '') => `<tr><th>${esc(label)}</th><td class="${cls}">${value}</td></tr>`;
    root.innerHTML = `
      <div class="zd-panel-head"><span>Inspector</span></div>
      <table class="zd-inspect">
        ${row('Dance', report.dance ? `${esc(report.dance.label)} <em>${esc(report.dance.id)}</em>` : '—')}
        ${row('Move (editing)', report.move ? `${esc(report.move.label)} <em>${esc(report.move.id)}</em>${report.inPerformance ? '' : ' <em>· not in this performance</em>'}` : '—')}
        ${row('Performing', `${esc(report.performance.previewTarget)} · ${esc(report.performance.state)}${report.performance.loop ? ' · loop' : ''}`)}
        ${row('Pulse', `${n2(report.pulse.playheadPulses)} / ${n2(report.pulse.durationPulses)} <em>bar ${report.pulse.bar} beat ${n2(report.pulse.pulseInBar)}</em>`)}
        ${row('Real time', `${Math.round(report.performance.playheadMs)}ms / ${Math.round(report.performance.durationMs)}ms <em>@ ${report.pulse.tempo.pulseMs}ms per pulse</em>`)}
        ${row('Active move', report.performance.activeSteps.map((s) => esc(s.label)).join(', ') || '—')}
        ${row('· travel intent', report.travel ? `<em class="${report.travel === 'world' ? 'zd-world' : 'zd-inplace'}">${esc(report.travel)}</em>` : '—')}
        ${row('· commit points', report.commits.length
        ? report.commits.map((c) => `<span class="zd-chip">${esc(c.label)} @${n2(c.atPulses)}${c.includeOrientation ? ' +orient' : ''}</span>`).join(' ')
        : '<em>none — purely expressive</em>')}
        ${row('· expressive channels', report.channels.length
        ? report.channels.map((c) => `<span class="zd-chip">${esc(c.target.replace('group:drawplayer-mark-i-', '').replace('role:', '').replace('performer:all', 'every part'))} · ${esc(c.slot)} · ${c.paths.map(esc).join(' ')}${c.reachesWorld ? ' <b class="zd-world">→World</b>' : ''}</span>`).join(' ')
        : '—')}
      </table>
      <div class="zd-panel-head"><span>Performer part</span></div>
      ${part ? `<table class="zd-inspect">
        ${row('Part', `${esc(part.role ?? '—')} <em>${esc(part.entityId)}</em>`)}
        ${row('Groups', part.tags.map((t) => `<span class="zd-chip">${esc(t.replace('drawplayer-mark-i-', ''))}</span>`).join(' '))}
        ${row('Authored position', part.spatial ? `${n2(part.spatial.authoredPosition.x)}, ${n2(part.spatial.authoredPosition.y)}` : '—')}
        ${row('World position', part.spatial ? `${n2(part.spatial.worldPosition.x)}, ${n2(part.spatial.worldPosition.y)}` : '—', 'zd-world')}
        ${row('World orientation', part.spatial ? n2(part.spatial.worldOrientation) : '—', 'zd-world')}
        ${row('Expressed offset', part.spatial ? `${n2(part.spatial.presentationOffset.x)}, ${n2(part.spatial.presentationOffset.y)}` : '—', 'zd-inplace')}
        ${row('Expressed rotation', part.spatial ? n2(part.spatial.motionOrientation) : '—', 'zd-inplace')}
        ${row('Presented position', part.spatial ? `${n2(part.spatial.presentedPosition.x)}, ${n2(part.spatial.presentedPosition.y)}` : '—')}
        ${row('Slot clip', part.spatial?.clipId ? `${esc(part.spatial.clipId)}${part.spatial.paused ? ' <em>paused</em>' : ''}` : '—')}
      </table>
      <div class="zd-note">World is what the Play Engine believes. Expressed is what ZiloDance is saying. Presented is what you see. They separate on purpose.</div>`
        : '<div class="zd-note">Click a part on the stage to inspect it.</div>'}
      <div class="zd-panel-head"><span>Resulting performance</span></div>
      <div class="zd-cues">${report.performance.history.length
        ? report.performance.history.slice().reverse().map((h) => `<div class="zd-cue zd-cue-${esc(h.kind)}${h.dispatched ? '' : ' zd-cue-skip'}">
            <span>${Math.round(h.atMs)}ms</span> <b>${esc(h.kind)}</b> ${esc(h.moveId)} → ${esc(h.target.replace('group:drawplayer-mark-i-', '').replace('role:', '').replace('performer:all', 'every part'))} <em>${esc(h.slot)}</em>
            ${h.kind === 'commit' ? `<span class="zd-world">${h.committed ?? 0} entities committed</span>` : `<span>${esc(h.detail)}</span>`}
            ${h.dispatched ? '' : `<span class="zd-danger">${esc(h.reason ?? 'skipped')}</span>`}
          </div>`).join('')
        : '<div class="zd-note">Nothing dispatched yet.</div>'}</div>
      ${report.compileNotices.map((notice) => `<div class="zd-notice zd-notice-${esc(notice.level)}">${esc(notice.message)}</div>`).join('')}`;
}
