import { html } from 'lit';
import catalog from '../dist/catalog.json';

const controls = Object.fromEntries(Object.entries(catalog.components['wa-button'].props).map(([key, rule]) =>
  [key, { name: rule.label, control: rule.options ? 'select' : 'boolean', options: rule.options?.map(option => option.value) }]
));
export default {
  title: '컴포넌트/버튼',
  component: 'wa-button',
  args: { text: '편집 마치기', variant: 'brand', appearance: 'plain', size: 's', disabled: false, loading: false, pill: false },
  argTypes: { text: { name: '문구', control: 'text' }, ...controls },
  render: ({ text, variant, appearance, size, disabled, loading, pill }) => html`
    <wa-button variant=${variant} appearance=${appearance} size=${size}
      ?disabled=${disabled} ?loading=${loading} ?pill=${pill}>${text}</wa-button>`,
};
export const FinishEditing = { name: '편집 마치기' };
export const Saving = { name: '저장 확인 중', args: { text: '저장 확인 중', loading: true } };
export const Disabled = { name: '권한 없음', args: { disabled: true } };
export const Retry = { name: '다시 저장', args: { appearance: 'accent', size: 'm', text: '다시 저장' } };
