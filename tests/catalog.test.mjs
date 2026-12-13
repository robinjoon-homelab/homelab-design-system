import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { buildCatalog, createManifest } from '../scripts/catalog.mjs';
import { components } from '../src/catalog.js';
import { createPreview, validateNode } from '../src/flow.js';

const upstream = JSON.parse(await readFile('node_modules/@awesome.me/webawesome/dist/custom-elements.json', 'utf8'));
const button = {
  id: 'finish', component: 'wa-button', text: '편집 마치기',
  props: { appearance: 'plain', variant: 'brand', size: 's' },
};

const homelabTags = [
  'wa-button', 'wa-input', 'wa-badge', 'wa-checkbox', 'wa-textarea', 'wa-switch',
  'wa-callout', 'wa-card', 'hl-stack', 'hl-grid',
];

test('the common manifest exposes public references separately from editor props', () => {
  const tags = [...homelabTags, 'hl-cluster'].sort();
  const { modules: [module] } = createManifest(upstream);
  assert.deepEqual(module.declarations.map(item => item.tagName).sort(), tags);
  assert.deepEqual(module.exports.map(item => item.name).sort(), tags);
  const reference = module.declarations.find(item => item.tagName === 'wa-button');
  assert.ok(reference.attributes.some(item => item.name === 'href'));
  assert.ok(reference.members.some(item => item.name === 'focus'));
  assert.ok(reference.members.every(item => !item.privacy || item.privacy === 'public'));
  assert.ok(!Object.hasOwn(components['wa-button'].props, 'href'));
  const grid = module.declarations.find(item => item.tagName === 'hl-grid');
  assert.equal(grid.attributes.find(item => item.name === 'columns').type.text, "'1' | '2' | '3' | '4'");
});

test('each system emits only its own components, package identity and version', async t => {
  const root = await mkdtemp(join(process.cwd(), '.catalog-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const systems = [
    { id: 'homelab', label: '홈랩', name: '@test/home', version: '1.2.3', components: homelabTags },
    { id: 'buttons', label: '버튼 모음', name: '@test/buttons', version: '2.0.0', components: ['hl-cluster', 'wa-button'] },
  ];
  for (const system of systems) {
    const selected = Object.fromEntries(system.components.map(tag => [tag, components[tag]]));
    const output = join(root, system.id);
    await buildCatalog(system, output, selected);
    const catalog = JSON.parse(await readFile(join(output, 'catalog.json'), 'utf8'));
    assert.deepEqual(catalog, {
      schemaVersion: 1, systemId: system.id, label: system.label, name: system.name,
      version: system.version, webAwesomeVersion: upstream.package.version, components: selected,
    });
    const manifest = JSON.parse(await readFile(join(output, 'custom-elements.json'), 'utf8'));
    const [module] = manifest.modules;
    assert.deepEqual(module.declarations.map(item => item.tagName), system.components);
    assert.deepEqual(module.exports.map(item => item.name), system.components);
  }
});

test('cluster keeps wrapping and vertical alignment fixed, with configurable gaps and justification', () => {
  const node = { id: 'buttons', component: 'hl-cluster', children: [button] };
  const { modules: [module] } = createManifest(upstream, { 'hl-cluster': components['hl-cluster'] });
  const [cluster] = module.declarations;
  assert.equal(cluster.name, 'HlCluster');
  assert.deepEqual(cluster.attributes.map(item => item.name), ['gap', 'justify']);
  for (const justify of ['start', 'center', 'end', 'between']) {
    validateNode({ ...node, props: { gap: '12', justify } });
  }
  for (const props of [{ gap: '10' }, { justify: 'stretch' }, { align: 'start' }, { wrap: false }]) {
    assert.throws(() => validateNode({ ...node, props }), TypeError);
  }
});

test('a removed attribute or choice in the installed Web Awesome package breaks the build', () => {
  const changed = structuredClone(upstream);
  const source = changed.modules.flatMap(item => item.declarations ?? []).find(item => item.tagName === 'wa-button');
  source.attributes.find(item => item.name === 'variant').type.text = "'brand'";
  assert.throws(() => createManifest(changed), /wa-button.variant/);
  source.attributes = source.attributes.filter(item => item.name !== 'variant');
  assert.throws(() => createManifest(changed), /wa-button.variant/);
});

test('every labeled option in the editor is accepted by the same runtime rules', () => {
  for (const [component, spec] of Object.entries(components)) {
    assert.match(spec.label, /[가-힣]/);
    for (const [name, prop] of Object.entries(spec.props)) {
      assert.match(prop.label, /[가-힣]/);
      const values = prop.type === 'boolean' ? [false, true] : ['안내문'];
      for (const value of prop.options?.map(option => option.value) ?? values) {
        validateNode({ id: 'item', component, props: { [name]: value } });
      }
    }
  }
});

test('valid layouts keep IDs and accept disabled, loading and filled states', () => {
  const tree = {
    id: 'screen', component: 'hl-stack', props: { direction: 'row', gap: '12', wrap: false },
    children: [
      button,
      { id: 'loading', component: 'wa-button', props: { loading: true } },
      { id: 'card', component: 'wa-card', children: [
        { id: 'name', component: 'wa-input', props: { label: '이름', value: '예시', disabled: true } },
      ] },
    ],
  };
  assert.equal(validateNode(tree), tree);
  tree.children.push({ ...button });
  assert.throws(() => validateNode(tree), /id/);
});

test('invalid trees, links, forms, scripts and style overrides fail before any DOM access', () => {
  for (const invalid of [
    null, { id: '  ' }, { id: 5 }, { component: 'script' }, { component: 'constructor' },
    { text: {} }, { children: [] }, { html: '<a>' }, { props: [] },
    { component: 'wa-input', text: '내용' }, { component: 'hl-grid', children: '내용' },
    { component: 'hl-stack', props: { gap: '8px' } },
    { component: 'wa-card', children: [{ id: 'nested', component: 'script' }] },
    ...[
      { disabled: 'false' }, { appearance: 'weird' }, { size: 1 }, { href: 'https://example.org' },
      { onclick: 'go()' }, { form: 'form' }, { formaction: '/' }, { type: 'submit' },
      { style: 'position:fixed' }, { class: 'other' }, { constructor: true }, JSON.parse('{"__proto__":1}'),
    ].map(props => ({ props })),
  ]) {
    const node = invalid === null ? null : { id: 'sample', component: 'wa-button', ...invalid };
    assert.throws(() => createPreview(node), TypeError);
  }
  assert.throws(() => createPreview(button, { mode: 'constructor' }), TypeError);
});

test('only the chosen preview callback receives the saved ID, including keyboard activation', t => {
  class Element extends EventTarget {
    dataset = {};
    attributes = new Map();
    setAttribute(key, value) { this.attributes.set(key, value); }
    toggleAttribute(key, present) { if (present) this.setAttribute(key, ''); }
    append(child) { this.child = child; }
  }
  globalThis.document = { createElement: () => new Element() };
  t.after(() => { delete globalThis.document; });
  const calls = [];
  const callbacks = {
    onSelect: id => calls.push(['select', id]),
    onExplain: id => calls.push(['explain', id]),
    onSimulate: id => calls.push(['simulate', id]),
  };
  const edit = createPreview({ ...button, text: '<a>편집</a>', props: { disabled: true } }, callbacks);
  assert.equal(edit.className, 'hl-preview-node');
  assert.equal(edit.child.dataset.nodeId, 'finish');
  assert.equal(edit.child.inert, true);
  assert.equal(edit.child.textContent, '<a>편집</a>');
  assert.equal(edit.child.attributes.get('form'), '');
  edit.dispatchEvent(new Event('click'));
  const explain = createPreview(button, { ...callbacks, mode: 'explain' });
  explain.dispatchEvent(Object.assign(new Event('keydown'), { key: 'Enter' }));
  for (const [id, props] of [['disabled', { disabled: true }], ['busy', { loading: true }], ['ready', { disabled: false }]]) {
    const simulation = createPreview({ ...button, id, props }, { ...callbacks, mode: 'simulate' });
    simulation.dispatchEvent(new Event('click'));
  }
  assert.deepEqual(calls, [['select', 'finish'], ['explain', 'finish'], ['simulate', 'ready']]);
});
