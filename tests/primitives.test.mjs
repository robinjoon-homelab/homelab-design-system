import assert from 'node:assert/strict';
import test from 'node:test';
import { applySizing, createPrimitiveLayer, primitives, sizing, validatePrimitive } from '../src/flow.js';

function draw(kind, inputs, renderAsset) {
  const style = {
    setProperty(key, value) { this[key] = value; },
    removeProperty(key) { delete this[key]; },
  };
  const createElement = tag => ({
    tag, dataset: {}, style, append(child) { this.child = child; }, setAttribute(key, value) { this[key] = value; },
  });
  const document = { createElement, createElementNS: (_, tag) => createElement(tag) };
  return createPrimitiveLayer(kind, inputs, { document, renderAsset });
}

test('all ten layers are inert and share six standard shapes with Korean labels', () => {
  assert.deepEqual(Object.keys(primitives), [
    'box', 'text', 'icon', 'image', 'group', 'shape', 'vector', 'boolean', 'mask', 'instance',
  ]);
  for (const [kind, spec] of Object.entries(primitives)) {
    assert.match(spec.label, /[가-힣]/);
    assert.deepEqual(Object.keys(spec), kind === 'shape' ? ['label', 'shapes'] : ['label']);
    const layer = draw(kind);
    assert.equal(layer.tag, 'div');
    assert.equal(layer.inert, true);
    assert.equal(layer.className, 'hl-primitive');
    assert.equal(layer.dataset.kind, kind);
  }
  assert.deepEqual(primitives.shape.shapes, ['rect', 'ellipse', 'arc', 'line', 'polygon', 'star']);
  assert.equal(draw('shape').dataset.shape, 'rect');
  for (const shape of primitives.shape.shapes) assert.equal(draw('shape', { shape }).dataset.shape, shape);
  assert.equal(draw('group').dataset.layout, 'column');
  assert.equal(draw('group', { layout: 'row' }).dataset.layout, 'row');
  const text = '<a href="/">글자</a>';
  assert.equal(draw('text', { text }).textContent, text);
});

test('only built-in icons and host-resolved asset IDs produce image content', () => {
  for (const icon of ['menu', 'search', 'down', 'image']) {
    const glyph = draw('icon', { icon }).child;
    assert.equal(glyph.tag, 'svg');
    assert.match(glyph.child.d, /^M/);
  }
  const inputs = { asset: '00000000-1111-2222-3333-444444444444', alt: '<img>대체 문구' };
  assert.equal(validatePrimitive('image', inputs), inputs);
  assert.equal(draw('image', inputs).child.tag, 'svg');
  const picture = draw('image', inputs, (asset, alt) => {
    assert.deepEqual({ asset, alt }, inputs);
    return { localName: 'img' };
  });
  assert.equal(picture.dataset.assetId, inputs.asset);
  assert.equal(picture.child.alt, inputs.alt);
  assert.equal(picture.child.draggable, false);
  assert.throws(() => draw('image', inputs, () => ({ localName: 'iframe' })), TypeError);
});

test('width and height accept independent sizes without passing through CSS strings', () => {
  assert.deepEqual(sizing, ['hug', 'fill', 'fixed', 'percent']);
  for (const axis of ['width', 'height']) {
    for (const [size, expected] of [
      [{ mode: 'hug' }, undefined], [{ mode: 'fill' }, undefined],
      [{ mode: 'fixed', value: 0 }, '0px'], [{ mode: 'fixed', value: 24.5 }, '24.5px'],
      [{ mode: 'percent', value: 50 }, '50%'],
    ]) {
      const layer = draw('box', { [axis]: size });
      assert.equal(layer.dataset[axis], size.mode);
      assert.equal(layer.style['--hl-primitive-' + axis], expected);
    }
  }
  const item = draw('shape', { width: { mode: 'percent', value: 12.5 }, height: { mode: 'fixed', value: 24 } });
  assert.equal(item.style['--hl-primitive-width'], '12.5%');
  assert.equal(item.style['--hl-primitive-height'], '24px');
  assert.throws(() => applySizing(item, { width: { mode: 'fill' }, height: '50px' }), TypeError);
  assert.equal(item.dataset.width, 'percent');
  assert.equal(applySizing(item, { height: { mode: 'hug' } }), item);
  assert.equal(item.dataset.width, undefined);
  assert.equal(item.dataset.height, 'hug');
  assert.equal(item.style['--hl-primitive-height'], undefined);
  assert.equal(item.style['--hl-primitive-width'], undefined);
  assert.throws(() => applySizing(item, { style: 'display:none' }), TypeError);
});

test('unsupported shapes, attributes and invalid dimensions are rejected before creating a layer', () => {
  const document = { createElement() { assert.fail('unexpected DOM access'); } };
  for (const [kind, input] of [
    ['script', {}], ['constructor', {}], ['__proto__', {}], ['text', { text: {} }],
    ['text', { onclick: 'alert()' }], ['image', { src: '/x' }], ['box', { shape: 'star' }],
    ['group', { layout: 'grid' }], ['shape', { shape: 'path' }], ['shape', { style: 'width:100vw' }],
    ['icon', { icon: 'constructor' }], ['icon', { icon: 'https://example.org' }],
    ['image', { asset: 'data:image/svg+xml,<svg>' }], ['image', { alt: {} }],
    ['image', { asset: '00000000-1111-2222-3333-444444444444/extra' }],
    ['vector', { svg: '<script/>' }], ['mask', { url: '/x' }], ['shape', { shape: 'toString' }],
    ['vector', JSON.parse('{"__proto__":{}}')], ['instance', null],
    ...[null, 'fill', { mode: 'auto' }, { mode: 'fixed' }, { mode: 'fill', value: 1 },
      { mode: 'hug', unit: 'em' }, { mode: 'fixed', value: -1 }, { mode: 'fixed', value: NaN },
      { mode: 'percent', value: Infinity }, { mode: 'percent', value: '12%' },
    ].map(height => ['group', { height }]),
  ]) {
    assert.throws(() => validatePrimitive(kind, input), TypeError);
    assert.throws(() => createPrimitiveLayer(kind, input, { document }), TypeError);
  }
});
