#!/usr/bin/env node
// Run Play Engine browser validation pages headless, the way the project's own
// acceptance gate does: serve cyclops-engine/ over HTTP on a free loopback port,
// open each page in headless Chromium, read its `data-checks` / `data-failures`
// and print the FAIL lines. Playwright is not a dependency of this project; the
// module is taken from PLAYWRIGHT_MODULE (a path to a `playwright` package) or
// from the npx cache. Nothing here changes any file.
//
//   node lounge/tools/run-browser-suite.mjs validation/play-engine-home.html validation/goblin-bell-slingshot.html
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const HERE = dirname(fileURLToPath(import.meta.url));
const ENGINE = resolve(HERE, '..', '..', 'cyclops-engine');

function playwrightModule() {
    if (process.env.PLAYWRIGHT_MODULE) return process.env.PLAYWRIGHT_MODULE;
    const cache = join(homedir(), '.npm', '_npx');
    if (!existsSync(cache)) throw Error('no Playwright: set PLAYWRIGHT_MODULE to a playwright package path');
    for (const name of readdirSync(cache)) {
        const candidate = join(cache, name, 'node_modules', 'playwright');
        if (existsSync(join(candidate, 'package.json'))) return candidate;
    }
    throw Error('no Playwright in the npx cache: set PLAYWRIGHT_MODULE');
}

const freePort = () => new Promise((done, fail) => {
    const server = createServer();
    server.once('error', fail);
    server.listen(0, '127.0.0.1', () => { const { port } = server.address(); server.close(() => done(port)); });
});

export async function runSuites(pages, { engineRoot = ENGINE, timeoutMs = Number(process.env.BROWSER_SUITE_TIMEOUT_MS) || 240000, log = (line) => process.stdout.write(`${line}\n`) } = {}) {
    const require = createRequire(import.meta.url);
    const { chromium } = require(playwrightModule());
    // Nothing is downloaded: Playwright's own browser if it is already there, else a Chromium build already in its
    // cache (any version), else the system Chrome. Headless in every case.
    const launchBrowser = async () => {
        const attempts = [{}];
        const cache = join(homedir(), '.cache', 'ms-playwright');
        if (existsSync(cache)) {
            for (const name of readdirSync(cache).sort().reverse()) {
                for (const rel of ['chrome-headless-shell-linux64/chrome-headless-shell', 'chrome-linux/chrome']) {
                    const executablePath = join(cache, name, rel);
                    if (existsSync(executablePath)) attempts.push({ executablePath });
                }
            }
        }
        attempts.push({ channel: 'chrome' });
        let lastError = null;
        for (const options of attempts) {
            try { return await chromium.launch({ headless: true, ...options }); }
            catch (error) { lastError = error; }
        }
        throw lastError;
    };
    const port = await freePort();
    const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: engineRoot, stdio: ['ignore', 'ignore', 'pipe'] });
    const results = [];
    try {
        await new Promise((done) => setTimeout(done, 600));
        const browser = await launchBrowser();
        log(`browser: ${browser.version()}`);
        try {
            for (const page of pages) {
                const tab = await browser.newPage({ viewport: { width: 1400, height: 900 } });
                const errors = [];
                tab.on('pageerror', (error) => errors.push(String(error)));
                const started = Date.now();
                await tab.goto(`http://127.0.0.1:${port}/${page}`, { waitUntil: 'load' });
                let counted = null;
                try {
                    await tab.waitForFunction(() => document.documentElement.dataset.checks !== undefined, null, { timeout: timeoutMs });
                    counted = await tab.evaluate(() => ({ checks: Number(document.documentElement.dataset.checks), failures: Number(document.documentElement.dataset.failures), text: document.getElementById('result')?.textContent ?? '' }));
                } catch (error) { counted = { checks: null, failures: null, text: `timeout: ${error.message}` }; }
                const failLines = counted.text.split('\n').filter((line) => line.startsWith('[FAIL]'));
                const result = { page, checks: counted.checks, failures: counted.failures, ms: Date.now() - started, failLines, errors };
                results.push(result);
                log(`${page}: ${counted.failures === 0 ? 'PASS' : 'FAIL'} ${counted.checks ?? '?'} checks, ${counted.failures ?? '?'} failures (${result.ms} ms)`);
                for (const line of failLines) log(`  ${line}`);
                for (const error of errors) log(`  page error: ${error}`);
                await tab.close();
            }
        } finally { await browser.close(); }
    } finally { server.kill('SIGTERM'); }
    return results;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const pages = process.argv.slice(2);
    if (!pages.length) { process.stderr.write('usage: run-browser-suite.mjs <validation page> [...]\n'); process.exit(2); }
    const results = await runSuites(pages);
    process.exitCode = results.every((result) => result.failures === 0) ? 0 : 1;
}
