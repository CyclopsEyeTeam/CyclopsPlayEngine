// G1: Engine game systems hook (addSystem / setGameContext).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { installHeadless, engineImport } from '../../../lounge/headless.mjs';

const ENGINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
installHeadless();

async function makeEngine() {
    const { World } = await engineImport(ENGINE, 'src/world/World.js');
    const { Engine } = await engineImport(ENGINE, 'src/engine/Engine.js');
    return new Engine(new World());
}

test('systems run in added order after world.update and before world moments', async () => {
    const engine = await makeEngine();
    const calls = [];
    const origUpdate = engine.world.update.bind(engine.world);
    engine.world.update = (dt) => { calls.push('world'); origUpdate(dt); };
    const origMoments = engine.worldMoments.resolveStep.bind(engine.worldMoments);
    engine.worldMoments.resolveStep = (...a) => { calls.push('moments'); return origMoments(...a); };
    engine.addSystem({ id: 'a', update: () => calls.push('a') });
    engine.addSystem({ id: 'b', update: () => calls.push('b') });
    engine.update(0.1);
    assert.deepEqual(calls, ['world', 'a', 'b', 'moments']);
});

test('addSystem after first update throws; bad systems throw', async () => {
    const engine = await makeEngine();
    assert.throws(() => engine.addSystem({ id: 'x' }), /update/);
    engine.addSystem({ id: 'x', update() {} });
    assert.throws(() => engine.addSystem({ id: 'x', update() {} }), /duplicate/i);
    engine.update(0.1);
    assert.throws(() => engine.addSystem({ id: 'y', update() {} }), /addSystem after the first update/);
});

test('an engine with no systems steps exactly as before', async () => {
    const { World } = await engineImport(ENGINE, 'src/world/World.js');
    const { Engine } = await engineImport(ENGINE, 'src/engine/Engine.js');
    const { createEntity } = await engineImport(ENGINE, 'src/world/Entity.js');
    const { createPlayer } = await engineImport(ENGINE, 'src/content/entities.js');
    const { runMovementReferenceScenarios } = await import(pathToFileURL(join(ENGINE, 'validation/r3-movement-reference.js')).href);
    const got = runMovementReferenceScenarios({ World, Engine, createEntity, createPlayer });
    const golden = readFileSync(join(ENGINE, 'validation/r3-movement-reference.golden.json'), 'utf8');
    assert.equal(JSON.stringify(got), golden.replace(/\n$/, ''));
});

test('ctx carries world, bus, effects, rng, extra; time advances by dt', async () => {
    const engine = await makeEngine();
    const { makeRng } = await engineImport(ENGINE, 'src/content/playKit.js');
    const seen = [];
    engine.setGameContext({ foo: 7 });
    engine.addSystem({ id: 's', update(dt, ctx) { seen.push({ dt, time: ctx.time, ctx }); } });
    engine.update(0.25);
    engine.update(0.25);
    assert.equal(seen[0].time, 0.25);
    assert.equal(seen[1].time, 0.5);
    const ctx = seen[1].ctx;
    assert.equal(ctx.world, engine.world);
    assert.equal(ctx.eventBus, engine.eventBus);
    assert.equal(ctx.effectSystem, engine.effectSystem);
    assert.equal(ctx.foo, 7);
    assert.equal(ctx.rng('s')(), makeRng(0, 's')());
    engine.setGameContext({ rng: () => () => 0.5 });
    engine.update(0.25);
    assert.equal(seen[2].ctx.rng('z')(), 0.5);
});
