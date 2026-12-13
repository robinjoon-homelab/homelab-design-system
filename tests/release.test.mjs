import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import postcss from 'postcss';
import { components } from '../src/catalog.js';

const read = file => readFile('dist/' + file, 'utf8');
const json = async file => JSON.parse(await read(file));

test('package version, checksums and component metadata describe one release', async () => {
  const release = await json('release.json');
  const catalog = await json('catalog.json');
  const manifest = await json('custom-elements.json');
  assert.equal(catalog.version, release.version);
  assert.deepEqual(catalog.components, components);
  assert.deepEqual(manifest.modules[0].declarations.map(d => d.tagName).sort(), Object.keys(components).sort());
  for (const [file, digest] of Object.entries(release.sha256))
    assert.equal(createHash('sha256').update(await read(file)).digest('hex'), digest);
});

test('theme has no remote imports or page-wide reset, and every homelab token resolves', async () => {
  const css = await read('homelab.css');
  assert.doesNotMatch(css, /@import|url\s*\(|:root\b/);
  const rules = postcss.parse(css);
  const properties = new Set();
  rules.walkDecls(d => properties.add(d.prop));
  for (const [, name] of css.matchAll(/var\((--hl-[\w-]+)/g)) assert.ok(properties.has(name), name);
  for (const { value } of components['hl-stack'].props.gap.options) {
    for (const tag of ['hl-stack', 'hl-grid'])
      assert.ok(css.includes(tag + '[gap="' + value + '"]'), tag + '/' + value);
  }
});
