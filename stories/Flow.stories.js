import { html } from 'lit';
import { catalogs } from './systems.js';

const flows = import.meta.glob('../systems/*/dist/flow.js');

export default {
  title: '문서/화면 흐름',
  argTypes: { mode: { name: '모드', control: 'radio', options: ['edit', 'explain', 'simulate'] } },
};

export const FinishEditing = {
  name: '편집과 시뮬레이션',
  args: { mode: 'edit', disabled: false },
  render: ({ mode, disabled }, { globals }) => {
    const { components } = catalogs[globals.system];
    if (!components['wa-button']) return html`<p>이 시스템에는 버튼이 없습니다.</p>`;
    const node = { id: 'finish', component: 'wa-button', text: '편집 마치기',
      props: { variant: 'brand', appearance: 'plain', size: 's', disabled } };
    const message = document.createElement('output');
    message.textContent = '버튼을 누르거나 키보드로 선택하세요.';
    const preview = document.createElement('div');
    flows[`../systems/${globals.system}/dist/flow.js`]().then(({ createPreview }) => {
      preview.append(createPreview(node, {
        mode,
        onSelect: id => { message.textContent = '선택한 요소 · ' + id; },
        onExplain: () => { message.textContent = '저장 성공과 편집 권한을 확인한 뒤 읽기로 전환합니다.'; },
        onSimulate: () => { message.textContent = '본문 읽기 화면으로 이동합니다. 실제 저장 요청은 없습니다.'; },
      }));
    });
    return html`
      <div style="display:grid;justify-items:start;gap:var(--hl-space-12)">
        ${components['wa-badge'] ? html`<wa-badge>${mode}</wa-badge>` : mode}
        ${preview}${message}
      </div>`;
  },
};
