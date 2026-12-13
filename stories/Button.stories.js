import { html } from 'lit';
import { catalogs } from './systems.js';

const button = Object.values(catalogs).find(c => c.components['wa-button'])?.components['wa-button'];

const controls = Object.fromEntries(Object.entries(button?.props ?? {}).map(([key, rule]) =>
  [key, { name: rule.label, control: rule.options ? 'select' : 'boolean', options: rule.options?.map(option => option.value) }]
));
export default {
  title: '컴포넌트/버튼',
  component: 'wa-button',
  args: { text: '편집 마치기', variant: 'brand', appearance: 'plain', size: 's', disabled: false, loading: false, pill: false },
  argTypes: { text: { name: '문구', control: 'text' }, ...controls },
  render: ({ text, variant, appearance, size, disabled, loading, pill }, { globals }) =>
    !catalogs[globals.system].components['wa-button'] ? html`<p>이 시스템에는 버튼이 없습니다.</p>` : html`
    <wa-button variant=${variant} appearance=${appearance} size=${size}
      ?disabled=${disabled} ?loading=${loading} ?pill=${pill}>${text}</wa-button>`,
};
export const FinishEditing = { name: '편집 마치기' };
export const Saving = { name: '저장 확인 중', args: { text: '저장 확인 중', loading: true } };
export const Disabled = { name: '권한 없음', args: { disabled: true } };
export const Retry = { name: '다시 저장', args: { appearance: 'accent', size: 'm', text: '다시 저장' } };
