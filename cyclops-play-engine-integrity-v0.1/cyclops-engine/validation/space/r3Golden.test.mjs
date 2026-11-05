// Review Focus 1, pinned in Node: the tile movement path still produces the R3
// movement reference traces byte for byte.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { installHeadless, engineImport } from '../../../lounge/headless.mjs';

const ENGINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
installHeadless();

test('R3 movement reference scenarios are byte-identical to the golden file', async () => {
    const { World } = await engineImport(ENGINE, 'src/world/World.js');
    const { Engine } = await engineImport(ENGINE, 'src/engine/Engine.js');
    const { createEntity } = await engineImport(ENGINE, 'src/world/Entity.js');
    const { createPlayer } = await engineImport(ENGINE, 'src/content/entities.js');
    const { runMovementReferenceScenarios } = await import(pathToFileURL(join(ENGINE, 'validation/r3-movement-reference.js')).href);
    const got = runMovementReferenceScenarios({ World, Engine, createEntity, createPlayer });
    const golden = readFileSync(join(ENGINE, 'validation/r3-movement-reference.golden.json'), 'utf8');
    assert.deepEqual(Object.keys(got), Object.keys(JSON.parse(golden)), 'every reference scenario ran');
    assert.equal(JSON.stringify(got), golden.replace(/\n$/, ''), 'byte-identical to the golden file');
});
