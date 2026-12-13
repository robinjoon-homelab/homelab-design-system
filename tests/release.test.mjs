import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, mkdir, cp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import postcss from 'postcss';
import { components } from '../src/catalog.js';
import { getSystems, readJson, scaffold, validateSystem, writeJson } from '../scripts/systems.mjs';

for (const system of await getSystems()) {
  const { id, version, name, components: tags } = system;
  const dir = 'systems/' + id + '/dist/';
  test(id + ' publishes only the selected components in metadata and the renderer', async () => {
    const release = await readJson(dir + 'release.json');
    const catalog = await readJson(dir + 'catalog.json');
    const manifest = await readJson(dir + 'custom-elements.json');
    for (const item of [release, catalog]) {
      assert.equal(item.systemId, id);
      assert.equal(item.version, version);
      assert.equal(item.name, name);
    }
    assert.deepEqual(catalog.components, Object.fromEntries(tags.map(k => [k, components[k]])));
    assert.deepEqual(manifest.modules[0].declarations.map(d => d.tagName), tags);
    const { validateNode } = await import('../' + dir + 'flow.js');
    for (const component of Object.keys(components)) {
      const node = { id: 'sample', component };
      if (tags.includes(component)) assert.equal(validateNode(node), node);
      else assert.throws(() => validateNode(node), TypeError);
    }
    for (const [file, digest] of Object.entries(release.sha256)) {
      const data = await readFile(dir + file);
      assert.equal(createHash('sha256').update(data).digest('hex'), digest);
    }
  });

  test(id + ' theme is self-contained and only includes selected layouts', async () => {
    const css = await readFile(dir + id + '.css', 'utf8');
    assert.doesNotMatch(css, /@import|url\s*\(|:root\b/);
    const properties = new Set();
    postcss.parse(css).walkDecls(d => properties.add(d.prop));
    for (const [, key] of css.matchAll(/var\((--hl-[\w-]+)/g)) assert.ok(properties.has(key), key);
    for (const tag of ['hl-stack', 'hl-grid', 'hl-cluster']) {
      for (const { value } of components[tag].props.gap.options) {
        assert.equal(css.includes(tag + '[gap="' + value + '"]'), tags.includes(tag));
      }
    }
  });
}

test('scaffold creates an independent copy, rejects collisions and never overwrites existing files', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'design-systems-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const template = join(dir, 'homelab');
  await mkdir(template);
  for (const file of ['tokens.json', 'system.json', 'theme.css']) await cp('systems/homelab/' + file, join(template, file));
  const source = await readFile(join(template, 'tokens.json'), 'utf8');
  const copy = await scaffold('sample', 'homelab', dir);
  assert.equal(copy.version, '0.1.0');
  await writeFile(join(dir, 'sample/tokens.json'), '{}');
  assert.equal(await readFile(join(template, 'tokens.json'), 'utf8'), source);
  await assert.rejects(scaffold('sample', 'homelab', dir), /already exists/);
  await assert.rejects(scaffold('../oops', 'homelab', dir));
  await assert.rejects(getSystems('absent', dir), /Unknown/);
  const base = await readJson(join(template, 'system.json'));
  await writeJson(join(dir, 'sample/system.json'), { ...copy, components: ['unregistered'] });
  assert.deepEqual(await getSystems('homelab', dir), [base]);
  await assert.rejects(getSystems(undefined, dir), /component list/);
  await writeJson(join(dir, 'sample/system.json'), { ...copy, name: base.name });
  await assert.rejects(getSystems(undefined, dir), /Duplicate/);
  for (const change of [{ components: ['unknown'] }, { version: '00.1.0' }, { id: 'other' },
    { components: [] }, { components: ['wa-badge', 'wa-badge'] }, { name: '../x' }]) {
    assert.throws(() => validateSystem({ ...copy, ...change }, 'sample'));
  }
});
