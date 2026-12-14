import assert from 'node:assert/strict';
import test from 'node:test';
import { createElementPreview, elements } from '../src/elements.js';

class Node {
  children = [];
  dataset = {};
  attributes = {};
  textContent = '';
  constructor(localName) { this.localName = localName; }
  append(...nodes) { this.children.push(...nodes); }
  setAttribute(key, value) { this.attributes[key] = value; }
}

const document = {
  createElement: name => new Node(name),
  createElementNS: (_, name) => new Node(name),
};
const draw = (kind, inputs, options) => createElementPreview(kind, inputs, { document, ...options });

test('all 16 wire elements and their catalog choices produce inert, non-form previews', () => {
  assert.deepEqual(Object.keys(elements), [
    'title', 'text', 'field', 'select', 'area', 'button', 'link', 'list',
    'option', 'notice', 'path', 'bar', 'crumb', 'block', 'box', 'image',
  ]);
  function check(node) {
    assert.ok(['div', 'span', 'svg', 'path'].includes(node.localName));
    node.children.forEach(check);
  }
  for (const [kind, { example, label, props }] of Object.entries(elements)) {
    assert.match(label, /[가-힣]/);
    const root = draw(kind, example);
    assert.equal(root.inert, true);
    assert.equal(root.dataset.kind, kind);
    assert.equal(root.className, 'hl-element');
    check(root);
    assert.equal(draw(kind).dataset.look, props.look?.initial);
    for (const { value } of props.look?.options ?? []) {
      assert.equal(draw(kind, { look: value }).dataset.look, value);
    }
  }
});

test('wire:text keeps its original inputs and accepts the 13 optional presentation roles', () => {
  const roles = [
    ['normal', '기본'], ['hl-brand', '상단 · 제품명'], ['hl-title', '화면 · 큰 제목'], ['hl-mid', '구역 제목'],
    ['hl-body', '본문 · 값'], ['hl-sub', '보조 정보'], ['hl-label', '필드와 열 제목'], ['hl-mono', '시각 · 요청 ID'],
    ['hl-id', '코드 · 보조 값'], ['hl-pending', '출력 대기'], ['hl-good', '저장 완료와 활성'],
    ['hl-retry', '재시도 중'], ['hl-fail', '처리 실패'],
  ];
  assert.deepEqual(elements.text.props.role, {
    type: 'enum', label: '글자 역할', optional: true, initial: 'normal',
    options: roles.map(([value, label]) => ({ value, label })),
  });
  const old = Object.freeze({ label: '텍스트', value: '<b>기록</b>' });
  assert.deepEqual(draw('text', old), draw('text', { ...old, role: 'normal' }));
  for (const [role] of roles) {
    const node = draw('text', { ...old, role });
    assert.equal(node.dataset.role, role);
    assert.equal(node.attributes.role, undefined);
    assert.equal(node.textContent, old.value);
    assert.deepEqual(node.children, []);
  }
  for (const role of ['', null, 1, {}, ['normal'], 'constructor', 'alert', 'hl-title extra']) {
    assert.throws(() => draw('text', { role }), TypeError);
  }
  for (const kind of Object.keys(elements).filter(kind => kind !== 'text')) {
    assert.throws(() => draw(kind, { role: 'normal' }), TypeError);
  }
});

test('long labels, multiline input, dropdown and toolbar glyphs keep their visual structure', () => {
  const label = '아주 긴 이름'.repeat(50);
  const value = '첫 줄\n둘째 줄';
  for (const kind of ['field', 'area', 'select']) {
    const [caption, control] = draw(kind, { label, value, look: 'inactive' }).children;
    assert.equal(caption.textContent, label);
    assert.equal(control.textContent, value);
    assert.equal(control.children.length, kind === 'select' ? 1 : 0);
  }
  assert.deepEqual(draw('bar').children.map(child => child.localName), ['svg', 'svg']);
});

test('repeat rows preserve order, empty lines and duplicate labels', () => {
  const labels = ['같은 이름', '', '같은 이름', '<script>'];
  const rows = labels.map((text, i) => ({ itemKey: 'row-' + i, fields: { text } }));
  for (const items of [labels, rows]) {
    const list = draw('list', { items });
    assert.deepEqual(list.children.map(child => child.textContent), labels);
  }
});

test('dateLayout overrides a retained date and switches the path prefix', () => {
  const data = { label: '위치', value: '기록/일지', date: '2026-12-13' };
  const dated = draw('path', { ...data, dateLayout: 'dated' });
  assert.deepEqual(dated.children.map(child => child.textContent), ['오늘: 2026-12-13', '저장 경로: ']);
  assert.equal(dated.children[1].children[0].textContent, data.value);
  const plain = draw('path', { ...data, dateLayout: 'undated' });
  assert.deepEqual(plain.children.map(child => child.textContent), ['위치: ']);
  assert.equal(plain.children[0].children[0].textContent, data.value);
});

test('a retained date stays hidden when dateLayout is omitted', () => {
  const path = draw('path', { label: '위치', value: '기록', date: '2026-12-13' });
  assert.deepEqual(path.children.map(child => child.textContent), ['위치: ']);
  assert.equal(path.children[0].children[0].textContent, '기록');
});

test('cleared and invalid picture slots neither load nor expose the old asset marker', () => {
  const value = 'asset:00000000-1111-2222-3333-444444444444';
  const renderAsset = () => assert.fail('unexpected asset access');
  for (const picture of [[], [{ kind: 'image', asset: 'invalid' }]]) {
    const options = { slots: { picture }, renderAsset };
    const placeholder = draw('image', { value, label: '표지' }, options);
    assert.equal(placeholder.dataset.assetId, undefined);
    assert.equal(placeholder.children[1].textContent, '표지');
    assert.equal(draw('image', { value }, options).children[1].textContent, elements.image.label);
  }
});

test('only a UUID goes to the host and an edited picture slot wins over the old marker', () => {
  const old = '00000000-1111-2222-3333-444444444444';
  const asset = '11111111-2222-3333-4444-555555555555';
  const inputs = { value: 'asset:' + old, label: '표지' };
  const calls = [];
  const renderAsset = (id, alt) => { calls.push([id, alt]); return new Node('img'); };
  const slots = { picture: [{ kind: 'image', asset, alt: '새 표지', fit: 'contain' }] };
  assert.equal(draw('image', inputs).children[1].textContent, '표지');
  assert.equal(draw('image', inputs, { renderAsset }).dataset.assetId, old);
  const img = draw('image', inputs, { renderAsset, slots }).children[0];
  assert.equal(img.alt, '새 표지');
  assert.equal(img.draggable, false);
  for (const value of ['asset:' + old + '/other', 'https://example.org', 'data:image/svg+xml,<svg>']) {
    const placeholder = draw('image', { value }, { renderAsset });
    assert.equal(placeholder.children[1].textContent, value);
    assert.equal(placeholder.dataset.assetId, undefined);
  }
  slots.picture[0].asset = 'https://example.org';
  assert.equal(draw('image', inputs, { renderAsset, slots }).dataset.assetId, undefined);
  assert.deepEqual(calls, [[old, '표지'], [asset, '새 표지']]);
  assert.throws(() => draw('image', inputs, { renderAsset: () => new Node('iframe') }), TypeError);
});

test('untrusted markup stays text and unsupported inputs fail before DOM access', () => {
  const value = '<a href="https://example.org">이동</a>';
  const link = draw('link', { value });
  assert.equal(link.textContent, value);
  assert.deepEqual(link.children, []);
  for (const [kind, inputs] of [
    ['script', {}], ['constructor', {}], ['__proto__', {}], ['bar', null],
    ['button', { look: 'inactive' }], ['title', { value: {} }], ['field', { label: 1 }],
    ['list', { items: [{ fields: { text: {} } }] }], ['list', { items: 'text' }],
    ['image', { src: '/remote' }], ['link', { href: 'https://example.org' }],
    ['button', { onclick: 'submit()' }], ['box', { style: 'position:fixed' }],
    ['box', JSON.parse('{"__proto__":{}}')],
  ]) {
    assert.throws(() => createElementPreview(kind, inputs, {
      document: { createElement() { assert.fail('unexpected DOM access'); } },
    }), TypeError);
  }
});
