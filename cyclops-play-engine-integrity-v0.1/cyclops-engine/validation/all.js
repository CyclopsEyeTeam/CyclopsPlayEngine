// Project-local sequential runner for every assertion-bearing browser suite.
// Visual harness boot checks remain separate because they intentionally expose
// no pass-count contract.
const suites = [
    'audio-map-authoring.html',
    'authoring-reference-validator.html',
    'r3-gate-a-scheduled-resolution.html',
    'r3-gate-b-movement-resolution.html',
    'r3-gate-c-recurring-resolution.html',
    'r3-gate-d-acceptance.html',
    'goblin-bell-slingshot.html',
    'play-engine-home.html',
    'workshop-repair.html',
    'campfire-map-composition.html',
    'compound-composition.html',
    'drawplayer-mark-i.html',
    'drawplayer-mark-ii.html',
    'move-network-v1.html',
    'drawplayer-maintenance-vignette.html',
    'drawplayer-two-station-vignette.html',
    'drawplayer-mark-iii-systemic-world.html',
    'drawplayer-two-hand-alignment.html',
    'installed-beam-machine-consequence.html',
    'installed-beam-downstream-task.html',
    'workshop-readability-composition.html',
    'direct-control-workshop.html',
    'playable-world.html',
    'two-zone-field-service.html',
    'reciprocal-two-zone-consequence.html',
    'reciprocal-tool-service.html',
    'mark-trolley-probe-handoff.html',
    'cooperative-calibration.html',
    'cooperative-consequence-use.html',
    'cooperative-access-reversal.html',
    'separated-side-cooperative-recovery.html',
    'separated-side-readiness-withdrawal.html',
    'open-route-cancellation.html',
    'mid-traversal-route-withdrawal.html',
    'persistent-world-transformation.html',
    'broken-walkway-removal-reuse.html',
    'true-inclined-service-ramp.html',
    'mechanical-valve.html',
    'rotary-workshop-diverter.html',
    'two-machine-service-station.html',
    'service-result-handoff.html',
    'cargo-handoff-v1.html',
    'workshop-hoist-v1.html',
    'workshop-process-v1.html',
    'downstream-delivery-v1.html',
    'recipient-release-outflow-v1.html',
    'outflow-third-mechanism-v1.html',
    'processed-cargo-installation-v1.html',
    'open-gate-traversal-v1.html',
    'far-side-maintenance-v1.html',
    'calibrated-sample-return-v1.html',
    'eye-semantic-performance-v0.html',
    'fair-infinity-production.html',
    'influence-v0.html',
    'integrity-scene-panel.html',
    'manaic-propagation-v0.html',
    'manaic-v0.html',
    'mechanical-eye-production.html',
    'movement-source-v0.html',
    'particle-authoring.html',
    'perceptable-showcase-v0.html',
    'provenance-readiness.html',
    'production-authoring.html',
    'random-spiral-production.html',
    'reactive-world-compound-v0.html',
    'reflection-map-authoring.html',
    'reflection-v0.html',
    'shuffle-symbol-family.html',
    'surface-response-v0.html',
    'ziloplayer-integration.html',
];

const result = document.getElementById('result');
const lines = [];
let totalChecks = 0;
let totalFailures = 0;

// Zilo's real-media/durable-reload gate can exceed thirty seconds on a busy
// browser. This is only a runner deadline; no assertion, product timer or
// behavior is relaxed.
function waitForSuite(frame, timeoutMs = 30000) {
    return new Promise((resolve, reject) => {
        const started = performance.now();
        const poll = () => {
            const doc = frame.contentDocument;
            const output = doc?.getElementById('result')?.textContent ?? '';
            const explicitFailures = doc?.documentElement?.dataset?.failures;
            const complete = explicitFailures != null || /Failures:\s*\d+/.test(output);
            if (complete) {
                const assertionLines = output.split('\n').filter((line) => /^\[(?:PASS|FAIL)\]/.test(line));
                const checksMatch = output.match(/Checks:\s*(\d+)/);
                const failuresMatch = output.match(/Failures:\s*(\d+)/);
                resolve({
                    checks: checksMatch ? Number(checksMatch[1]) : assertionLines.length,
                    failures: explicitFailures != null
                        ? Number(explicitFailures)
                        : Number(failuresMatch?.[1] ?? assertionLines.filter((line) => line.startsWith('[FAIL]')).length),
                    output,
                });
                return;
            }
            if (performance.now() - started >= timeoutMs) {
                reject(new Error(`timed out after ${timeoutMs}ms`));
                return;
            }
            setTimeout(poll, 50);
        };
        frame.addEventListener('load', poll, { once: true });
    });
}

for (const suite of suites) {
    const frame = document.createElement('iframe');
    frame.allow = 'autoplay; fullscreen';
    frame.src = `${suite}?all-validation=${Date.now()}`;
    document.body.append(frame);
    try {
        const summary = await waitForSuite(frame, suite === 'ziloplayer-integration.html' ? 45000 : 30000);
        totalChecks += summary.checks;
        totalFailures += summary.failures;
        lines.push(`${summary.failures ? '[FAIL]' : '[PASS]'} ${suite} — ${summary.checks} checks, ${summary.failures} failures`);
        if (summary.failures) {
            const failed = summary.output.split('\n').filter((line) => line.startsWith('[FAIL]'));
            lines.push(...failed.map((line) => `       ${line}`));
        }
    } catch (error) {
        totalFailures++;
        lines.push(`[FAIL] ${suite} — ${error.message}`);
    } finally {
        frame.remove();
    }
    result.textContent = [...lines, `\nRunning total: ${totalChecks} checks, ${totalFailures} failures`].join('\n');
}

lines.push(`Checks: ${totalChecks}`);
lines.push(`Failures: ${totalFailures}`);
result.textContent = lines.join('\n');
result.className = totalFailures === 0 ? 'pass' : 'fail';
document.documentElement.dataset.checks = String(totalChecks);
document.documentElement.dataset.failures = String(totalFailures);
