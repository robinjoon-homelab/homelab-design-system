import React from 'react';
import { createRoot } from 'react-dom/client';
import '../dist/index.js';
import '../dist/homelab.css';
import { createPreview } from '../dist/flow.js';
import catalog from '../dist/catalog.json';
import './styles.css';

const el = id => document.getElementById(id);
const root = createRoot(el('react'));
const props = { appearance: 'plain', variant: 'brand', size: 's', loading: false, disabled: false };
let mode = 'simulate';
const messages = {
  edit: '첫 번째 버튼을 누르면 편집할 요소 ID를 확인합니다. 비활성 버튼도 선택할 수 있습니다.',
  explain: '첫 번째 버튼을 누르면 이 동작에 붙인 설명을 읽습니다.',
  simulate: '첫 번째 버튼을 누르면 저장 성공을 가정하고 다음 화면을 알려 줍니다.',
};
el('version').textContent = 'v' + catalog.version;
const report = (target, value) => { el(target + '-result').textContent = value; };
el('html').addEventListener('click', () => report('html', '클릭 이벤트 수신'));

function render() {
  const label = props.loading ? '저장 확인 중' : '편집 마치기';
  const node = { id: 'finish', component: 'wa-button', props, text: label };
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
  root.render(<wa-button {...props} onClick={() => report('react', '클릭 이벤트 수신')}>{label}</wa-button>);
  Object.assign(el('html'), props);
  el('html').textContent = label;
  for (const target of ['html', 'react']) {
    report(target, props.disabled ? '비활성화됨' : props.loading ? '저장 확인 중' : '클릭 대기 중');
  }
}

// The editor uses a bounded property list, even if the upstream widget has more capabilities.
for (const key of Object.keys(props)) {
  const field = catalog.components['wa-button'].props[key];
  const label = document.createElement('label');
  const control = document.createElement(field.options ? 'select' : 'input');
  control.name = key;
  if (field.options) {
    for (const item of field.options) control.add(new Option(item.label, item.value));
    control.value = props[key];
  } else {
    control.type = 'checkbox';
    control.checked = props[key];
  }
  label.append(field.label, control);
  el('controls').append(label);
  control.addEventListener('change', () => {
    props[key] = field.options ? control.value : control.checked;
    render();
  });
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
render();

if (new URLSearchParams(location.search).has('verify')) {
  import('../tests/browser.js').then(({ verify }) => verify());
}
