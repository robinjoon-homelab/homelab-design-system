import { components } from './catalog.js';
export { elements, createElementPreview } from './elements.js';
export { primitives, sizing, createPrimitiveLayer, validatePrimitive, applySizing } from './primitives.js';

function isRecord(value) {
  return value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
}

function own(record, key, fallback) {
  return Object.hasOwn(record, key) ? record[key] : fallback;
}

function checkNode(node, ids) {
  const component = isRecord(node) && own(node, 'component');
  if (typeof component !== 'string' || !Object.hasOwn(components, component)) {
    throw new TypeError('지원하지 않는 컴포넌트입니다.');
  }
  const id = own(node, 'id');
  const props = own(node, 'props', {});
  if (typeof id !== 'string' || !id.trim() || ids.has(id)) {
    throw new TypeError('각 노드에 고유한 문자열 id가 필요합니다.');
  }
  ids.add(id);

  const spec = components[component];
  const keys = ['id', 'component', 'props'];
  if (spec.content !== 'none') keys.push(spec.content);
  if (Object.keys(node).some(key => !keys.includes(key)) || !isRecord(props)) {
    throw new TypeError(`${id}의 노드 형식이 올바르지 않습니다.`);
  }
  for (const [name, value] of Object.entries(props)) {
    if (!Object.hasOwn(spec.props, name)) throw new TypeError(`${component}에서 ${name} 속성은 허용되지 않습니다.`);
    const rule = spec.props[name];
    const valid = rule.type === 'enum'
      ? rule.options.some(option => option.value === value)
      : typeof value === rule.type;
    if (!valid) throw new TypeError(`${component}의 ${name} 값이 올바르지 않습니다.`);
  }
  if (Object.hasOwn(node, 'text') && typeof node.text !== 'string') throw new TypeError(`${id}의 text는 문자열이어야 합니다.`);
  if (Object.hasOwn(node, 'children')) {
    if (!Array.isArray(node.children)) throw new TypeError(`${id}의 children은 배열이어야 합니다.`);
    for (const child of node.children) checkNode(child, ids);
  }
}

export function validateNode(node) {
  checkNode(node, new Set());
  return node;
}

export function createPreview(node, { mode = 'edit', onSelect, onExplain, onSimulate } = {}) {
  const callbacks = { edit: onSelect, explain: onExplain, simulate: onSimulate };
  if (typeof mode !== 'string' || !Object.hasOwn(callbacks, mode)) throw new TypeError('지원하지 않는 미리보기 모드입니다.');
  validateNode(node);
  const targets = new Map();

  function render(item) {
    const { id, component } = item;
    const props = own(item, 'props', {});
    const text = own(item, 'text', '');
    const element = document.createElement(component);
    element.dataset.nodeId = id;
    for (const [name, value] of Object.entries(props)) {
      if (typeof value === 'boolean') element.toggleAttribute(name, value);
      else element.setAttribute(name, value);
    }

    // Inert controls still participate in a surrounding form without a separate form owner.
    if (Object.hasOwn(components[component].props, 'disabled')) element.setAttribute('form', '');
    const container = components[component].content === 'children';
    if (container) {
      for (const child of own(item, 'children', [])) element.append(render(child));
    } else {
      element.inert = true;
      element.textContent = text;
    }

    const wrapper = document.createElement('div');
    wrapper.className = 'hl-preview-node';
    const blocked = mode === 'simulate' && (own(props, 'disabled') || own(props, 'loading'));
    wrapper.setAttribute('role', container ? 'group' : 'button');
    wrapper.setAttribute('aria-label', text || own(props, 'label') || components[component].label);
    if (blocked) wrapper.setAttribute('aria-disabled', 'true');
    else wrapper.tabIndex = 0;
    wrapper.append(element);
    targets.set(wrapper, { id, blocked });
    return wrapper;
  }

  const root = render(node);
  function activate(event) {
    if (event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    const wrapper = event.composedPath().find(item => targets.has(item));
    const target = targets.get(wrapper);
    if (target && !target.blocked && !event.repeat) callbacks[mode]?.(target.id);
  }
  root.addEventListener('click', activate, true);
  root.addEventListener('keydown', activate, true);
  return root;
}
