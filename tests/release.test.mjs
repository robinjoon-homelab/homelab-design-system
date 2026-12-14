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
  const { id, version, name } = system;
  const tags = Object.keys(components);
  const dir = 'systems/' + id + '/dist/';
  test(id + ' publishes the entire shared contract in metadata and the renderer', async () => {
    const release = await readJson(dir + 'release.json');
    const catalog = await readJson(dir + 'catalog.json');
    const manifest = await readJson(dir + 'custom-elements.json');
    for (const item of [release, catalog]) {
      assert.equal(item.systemId, id);
      assert.equal(item.version, version);
      assert.equal(item.name, name);
    }
    assert.equal(catalog.schemaVersion, 1);
    assert.deepEqual(catalog.components, components);
    assert.deepEqual(manifest.modules[0].declarations.map(d => d.tagName), tags);
    const { validateNode, elements, primitives, sizing, createPrimitiveLayer, applySizing, validatePrimitive } =
      await import('../' + dir + 'flow.js');
    assert.deepEqual(catalog.elements, elements);
    assert.deepEqual(catalog.primitives, primitives);
    assert.deepEqual(catalog.sizing, sizing);
    assert.equal(typeof createPrimitiveLayer, 'function');
    assert.equal(typeof applySizing, 'function');
    for (const kind of Object.keys(catalog.primitives)) validatePrimitive(kind);
    assert.throws(() => validatePrimitive('shape', { shape: 'script' }), TypeError);
    for (const component of tags) {
      const node = { id: 'sample', component };
      assert.equal(validateNode(node), node);
    }
    for (const [file, digest] of Object.entries(release.sha256)) {
      const data = await readFile(dir + file);
      assert.equal(createHash('sha256').update(data).digest('hex'), digest);
    }
  });

  test(id + ' theme is self-contained and contains every common layout', async () => {
    const css = await readFile(dir + id + '.css', 'utf8');
    const { primitives, sizing } = await readJson(dir + 'catalog.json');
    assert.doesNotMatch(css, /@import|url\s*\(|:root\b/);
    const properties = new Set();
    postcss.parse(css).walkDecls(d => properties.add(d.prop));
    for (const [, key] of css.matchAll(/var\((--hl-[\w-]+)/g)) assert.ok(properties.has(key), key);
    for (const shape of primitives.shape.shapes) assert.ok(css.includes('[data-shape="' + shape + '"]'), shape);
    for (const mode of sizing) {
      for (const axis of ['width', 'height']) assert.ok(css.includes('[data-' + axis + '="' + mode + '"]'), mode);
    }
    for (const tag of ['hl-stack', 'hl-grid', 'hl-cluster']) {
      for (const { value } of components[tag].props.gap.options) {
        assert.ok(css.includes(tag + '[gap="' + value + '"]'));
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
  assert.equal(Object.hasOwn(copy, 'components'), false);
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
  for (const change of [{ components: Object.keys(components) }, { components: ['unknown'] }, { version: '00.1.0' }, { id: 'other' },
    { components: [] }, { components: ['wa-badge', 'wa-badge'] }, { name: '../x' },
    { primitives: {} }, { sizing: ['fixed'] }, { elements: {} }, { themeContract: 2 }]) {
    assert.throws(() => validateSystem({ ...copy, ...change }, 'sample'));
  }
});

test('all document themes share identical UI code, element definitions and choices', async () => {
  const systems = await getSystems();
  const common = async id => {
    const path = 'systems/' + id + '/dist/';
    const { themeContract, components, elements, primitives, sizing } = await readJson(path + 'catalog.json');
    const { sha256 } = await readJson(path + 'release.json');
    assert.equal(themeContract, 1);
    assert.equal(Object.keys(elements).length, 16);
    assert.equal(Object.keys(components).length, 11);
    assert.equal(Object.keys(primitives).length, 10);
    assert.deepEqual(sizing, ['hug', 'fill', 'fixed', 'percent']);
    return { components, elements, primitives, sizing, tags: sha256['index.js'], preview: sha256['flow.js'] };
  };
  const expected = await common(systems[0].id);
  for (const system of systems.slice(1)) assert.deepEqual(await common(system.id), expected);
});
