import { appendAsset, icon, iconPaths, isAssetId } from './elements.js';

export const primitives = {
  box: { label: '상자' },
  text: { label: '텍스트' },
  icon: { label: '아이콘' },
  image: { label: '이미지' },
  group: { label: '그룹' },
  shape: { label: '도형', shapes: ['rect', 'ellipse', 'arc', 'line', 'polygon', 'star'] },
  vector: { label: '벡터' },
  boolean: { label: '도형 연산' },
  mask: { label: '마스크' },
  instance: { label: '부품 인스턴스' },
};

export const sizing = ['hug', 'fill', 'fixed', 'percent'];
const axes = ['width', 'height'];
const inputsByKind = {
  shape: ['shape'], group: ['layout'], text: ['text'], icon: ['icon'], image: ['asset', 'alt'],
};

function checkFields(record, allowed) {
  if (!record || typeof record !== 'object' || Object.getPrototypeOf(record) !== Object.prototype ||
      Object.keys(record).some(key => !allowed.includes(key))) {
    throw new TypeError('허용된 레이어 속성만 지정하세요.');
  }
}

function dimension(size) {
  checkFields(size, ['mode', 'value']);
  const { mode, value } = size;
  if (!Object.hasOwn(size, 'mode') || !sizing.includes(mode)) throw new TypeError('지원하지 않는 크기 방식입니다.');
  if (mode === 'hug' || mode === 'fill') {
    if (Object.hasOwn(size, 'value')) throw new TypeError('자동 크기에 값을 지정할 수 없습니다.');
    return { mode };
  }
  if (!Object.hasOwn(size, 'value') || !Number.isFinite(value) || value < 0) {
    throw new TypeError('크기는 0 이상의 유한한 숫자여야 합니다.');
  }
  return { mode, length: value + (mode === 'fixed' ? 'px' : '%') };
}

function dimensions(inputs) {
  return axes.map(axis => Object.hasOwn(inputs, axis) ? dimension(inputs[axis]) : null);
}

function setDimensions(root, sizes) {
  for (const [i, size] of sizes.entries()) {
    const axis = axes[i];
    const property = '--hl-primitive-' + axis;
    const previous = root.dataset[axis];
    if (size) root.dataset[axis] = size.mode;
    else delete root.dataset[axis];
    if (size?.length) root.style.setProperty(property, size.length);
    else if (previous === 'fixed' || previous === 'percent') root.style.removeProperty(property);
  }
  return root;
}

// Replace both axes together so switching modes cannot leave stale lengths on a reused preview.
export function applySizing(root, sizes = {}) {
  checkFields(sizes, axes);
  return setDimensions(root, dimensions(sizes));
}

function checkPrimitive(kind, inputs) {
  if (typeof kind !== 'string' || !Object.hasOwn(primitives, kind)) throw new TypeError('지원하지 않는 레이어입니다.');
  checkFields(inputs, [...axes, ...(inputsByKind[kind] ?? [])]);
  const { shape = 'rect', layout = 'column', text = '', alt = '' } = inputs;
  if (!primitives.shape.shapes.includes(shape)) throw new TypeError('지원하지 않는 도형입니다.');
  if (!['row', 'column'].includes(layout)) throw new TypeError('지원하지 않는 배치입니다.');
  if (typeof text !== 'string' || typeof alt !== 'string') throw new TypeError('텍스트는 문자열이어야 합니다.');
  if (Object.hasOwn(inputs, 'icon') && (typeof inputs.icon !== 'string' || !Object.hasOwn(iconPaths, inputs.icon))) {
    throw new TypeError('지원하지 않는 아이콘입니다.');
  }
  if (Object.hasOwn(inputs, 'asset') && !isAssetId(inputs.asset)) throw new TypeError('이미지 ID가 올바르지 않습니다.');
  return dimensions(inputs);
}

export function validatePrimitive(kind, inputs = {}) {
  checkPrimitive(kind, inputs);
  return inputs;
}

// The host supplies trusted geometry and resolved instances. Never insert saved markup.
export function createPrimitiveLayer(kind, inputs = {}, { document: doc = globalThis.document, renderAsset } = {}) {
  const sizes = checkPrimitive(kind, inputs);
  const root = doc.createElement('div');
  root.className = 'hl-primitive';
  root.inert = true;
  root.dataset.kind = kind;
  if (kind === 'shape') root.dataset.shape = inputs.shape ?? 'rect';
  if (kind === 'group') root.dataset.layout = inputs.layout ?? 'column';
  if (kind === 'text') root.textContent = inputs.text ?? '';
  if (kind === 'icon' && Object.hasOwn(inputs, 'icon')) root.append(icon(doc, inputs.icon));
  if (kind === 'image' && Object.hasOwn(inputs, 'asset')) {
    if (!appendAsset(root, inputs.asset, inputs.alt ?? '', renderAsset)) root.append(icon(doc, 'image'));
  }
  return setDimensions(root, sizes);
}
