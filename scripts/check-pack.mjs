import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { components } from '../src/catalog.js';
import { readJson } from './systems.mjs';
import './package.mjs';

const registry = await readJson('artifacts/registry.json');
for (const { id, version, name, path, sha256 } of registry.systems) {
  const consumer = await mkdtemp(join(tmpdir(), 'homelab-ui-'));
  try {
    const bytes = await readFile(resolve('artifacts', path));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256);
    await writeFile(join(consumer, 'package.json'), '{"private":true,"type":"module"}');
    execFileSync(process.execPath, [process.env.npm_execpath, 'install', '--offline', '--ignore-scripts',
      '--no-fund', '--no-audit', resolve('artifacts', path)], { cwd: consumer });
    const dir = join(consumer, 'node_modules', name);
    const pkg = await readJson(join(dir, 'package.json'));
    const release = await readJson(join(dir, 'dist/release.json'));
    assert.equal(release.version, version);
    assert.equal(release.systemId, id);
    for (const [file, hash] of Object.entries(release.sha256)) {
      const data = await readFile(join(dir, 'dist', file));
      assert.equal(createHash('sha256').update(data).digest('hex'), hash, file);
    }
    const test = `
      import { validateNode, validatePrimitive, elements, primitives, sizing } from '${name}/flow';
      import catalog from '${name}/catalog.json' with { type: 'json' };
      import assert from 'node:assert/strict';
      import { accessSync } from 'node:fs';
      for (const key of ${JSON.stringify(Object.keys(pkg.exports))}) {
        accessSync(new URL(import.meta.resolve(key.replace(/^\\./, '${name}'))));
      }
      const tags = ${JSON.stringify(Object.keys(components))};
      assert.deepEqual(Object.keys(catalog.components), tags);
      for (const component of tags) validateNode({ id: 'item', component });
      assert.equal(catalog.themeContract, 1);
      assert.deepEqual(catalog.elements, elements);
      assert.deepEqual(catalog.primitives, primitives);
      assert.deepEqual(catalog.sizing, sizing);
      for (const shape of catalog.primitives.shape.shapes) {
        validatePrimitive('shape', { shape, width: { mode: 'percent', value: 50 } });
      }
    `;
    execFileSync(process.execPath, ['--input-type=module', '-e', test], { cwd: consumer });
    console.log('Verified offline install: ' + name + '@' + version);
  } finally {
    await rm(consumer, { recursive: true, force: true });
  }
}
