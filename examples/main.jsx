import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

const systems = Object.values(import.meta.glob('../systems/*/system.json', { eager: true, import: 'default' }));
const entries = import.meta.glob([
  '../systems/*/dist/index.js', '../systems/*/dist/flow.js',
  '../systems/*/dist/*.css', '../systems/*/dist/catalog.json',
]);
const el = id => document.getElementById(id);
const url = new URL(location.href);
const system = systems.find(item => item.id === (url.searchParams.get('system') || 'homelab')) ?? systems[0];
const load = file => entries[`../systems/${system.id}/dist/${file}`]();
const [{ createPreview }, { default: catalog }] = await Promise.all([
  load('flow.js'), load('catalog.json'), load('index.js'), load(system.id + '.css'),
]);
const { components } = catalog;
for (const { id, label } of systems) el('system').add(new Option(label, id));
el('system').value = system.id;
el('system').onchange = () => {
  // Each release needs a new custom element registry, even for tags with the same name.
  url.searchParams.set('system', el('system').value);
  url.searchParams.set('component', el('component').value);
  url.searchParams.set('theme', document.body.dataset.theme);
  location.assign(url);
};
for (const [tag, spec] of Object.entries(components)) el('component').add(new Option(spec.label, tag));
const initial = url.searchParams.get('component');
el('component').value = Object.hasOwn(components, initial) ? initial :
  (components['wa-button'] ? 'wa-button' : Object.keys(components)[0]);
el('version').textContent = 'v' + catalog.version;
el('package').textContent = catalog.name;
el('count').textContent = Object.keys(components).length + '개 부품';
document.title = system.label + ' · 부품 비교';

const root = createRoot(el('react'));
const report = (target, value) => { el(target + '-result').textContent = value; };
const messages = {
  edit: '첫 번째 예시에서 편집할 요소 ID를 확인합니다. 비활성 요소도 선택할 수 있습니다.',
  explain: '첫 번째 예시에서 동작에 붙인 설명을 읽습니다.',
  simulate: '첫 번째 예시에서 저장 성공을 가정하고 다음 화면을 확인합니다.',
};
const defaults = {
  'wa-button': { appearance: 'plain', variant: 'brand', size: 's', loading: false, disabled: false },
  'wa-input': { label: '제목', value: '이번 주에 발견한 것' },
  'wa-textarea': { label: '요약', value: '변경한 문서를 확인합니다.' },
  'wa-badge': { variant: 'success', appearance: 'filled' },
};
const labels = {
  'wa-button': '편집 마치기', 'wa-badge': '작성 중', 'wa-checkbox': '변경 내역 남기기',
  'wa-switch': '알림 받기', 'wa-callout': '문서가 저장되었습니다.',
};
let mode = 'simulate';
let props;

function example(component, id, props) {
  const node = { id, component, props };
  if (components[component].content === 'text') {
    node.text = props.loading ? '저장 확인 중' : labels[component] ?? components[component].label;
  } else if (components[component].content === 'children') {
    node.children = ['wa-badge', 'wa-button'].filter(tag => components[tag])
      .map(tag => example(tag, tag, defaults[tag]));
  }
  return node;
}

function htmlElement(node) {
  const item = document.createElement(node.component);
  for (const [name, value] of Object.entries(node.props)) {
    if (typeof value === 'boolean') item.toggleAttribute(name, value);
    else item.setAttribute(name, value);
  }
  item.append(node.text ?? '', ...(node.children ?? []).map(htmlElement));
  return item;
}

function reactElement(node, onClick) {
  return React.createElement(node.component, { ...node.props, key: node.id, onClick },
    node.text ?? node.children?.map(child => reactElement(child)));
}

function render() {
  const tag = el('component').value;
  const node = example(tag, 'finish', props);
  el('title').textContent = labels[tag] ?? components[tag].label;
  const preview = createPreview(node, {
    mode,
    onSelect: id => report('flow', '선택한 요소 · ' + id),
    onExplain: () => report('flow', '저장 성공과 권한을 확인한 뒤 읽기로 전환합니다.'),
    onSimulate: () => report('flow', '다음 화면 · 본문 읽기'),
  });
  el('flow').replaceChildren(preview);
  el('guide').textContent = messages[mode];
  el('json').textContent = JSON.stringify(node, null, 2);
  report('flow', mode === 'simulate' ? '예시 상태로 전환' : mode === 'edit' ? '요소 선택' : '설명 보기');
  root.render(reactElement(node, () => report('react', '클릭 이벤트 수신')));
  const html = htmlElement(node);
  html.id = 'html';
  html.addEventListener('click', () => report('html', '클릭 이벤트 수신'));
  el('html-stage').replaceChildren(html);
  for (const target of ['html', 'react']) {
    report(target, props.disabled ? '비활성화됨' : props.loading ? '저장 확인 중' : '클릭 대기 중');
  }
}

function editComponent() {
  const tag = el('component').value;
  props = { ...defaults[tag] };
  el('controls').replaceChildren();
  for (const [key, field] of Object.entries(components[tag].props)) {
    const label = document.createElement('label');
    const control = document.createElement(field.options ? 'select' : 'input');
    control.name = key;
    const flag = field.type === 'boolean';
    if (field.options) {
      control.add(new Option('기본값', ''));
      for (const item of field.options) control.add(new Option(item.label, item.value));
      control.value = props[key] ?? '';
    } else if (flag) {
      control.type = 'checkbox';
      control.checked = props[key] ?? false;
    } else {
      control.value = props[key] ?? '';
    }
    label.append(field.label, control);
    el('controls').append(label);
    control.addEventListener('input', () => {
      if (field.options && !control.value) delete props[key];
      else props[key] = flag ? control.checked : control.value;
      render();
    });
  }
  render();
}

for (const group of document.querySelectorAll('.switcher')) {
  group.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    for (const item of group.children) item.setAttribute('aria-pressed', String(item === button));
    if (button.dataset.color) document.body.dataset.theme = button.dataset.color;
    else {
      mode = button.dataset.mode;
      render();
    }
  });
}
if (url.searchParams.get('theme') === 'dark') document.querySelector('[data-color="dark"]').click();
el('component').onchange = editComponent;
editComponent();

if (url.searchParams.has('verify')) {
  const { verify } = await import('../tests/browser.js');
  await verify({ createPreview, catalog, system });
}
