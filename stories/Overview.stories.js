import { html } from 'lit';
import { createElementPreview, elements } from '../src/elements.js';
import { createPrimitiveLayer } from '../src/primitives.js';
import { catalogs } from './systems.js';

const palettes = import.meta.glob('../systems/*/dist/tokens.json', { eager: true, import: 'default' });

export default { title: '시작' };

export const Overview = {
  name: '문서 작성 예시',
  render: (_, { globals }) => {
    const { components, label } = catalogs[globals.system];
    const fields = components['wa-input'] && html`
      <wa-input label="제목" value="모바일에서 읽기 편한 표"></wa-input>
      <wa-input label="태그" value="디자인, 접근성"></wa-input>`;
    const buttons = components['wa-button'] && html`
      <wa-button variant="brand">저장</wa-button>
      <wa-button appearance="outlined">취소</wa-button>`;
    const form = html`
      <div style="display:grid;gap:var(--hl-space-20)">
        ${components['hl-grid'] ? html`<hl-grid gap="16">${fields}</hl-grid>` : fields}
        ${components['wa-textarea'] && html`<wa-textarea label="요약" value="좁은 화면에서는 수신 응답과 처리 상태를 한눈에 확인합니다."></wa-textarea>`}
        ${components['wa-checkbox'] && html`<wa-checkbox checked>변경 내역 남기기</wa-checkbox>`}
        ${components['wa-switch'] && html`<wa-switch>알림 받기</wa-switch>`}
        ${components['wa-callout'] && html`<wa-callout variant="neutral">예시 문서의 입력은 이 화면에만 남습니다.</wa-callout>`}
        ${components['hl-cluster'] ? html`<hl-cluster gap="12">${buttons}</hl-cluster>` :
          components['hl-stack'] ? html`<hl-stack direction="row" gap="12" wrap>${buttons}</hl-stack>` : buttons}
      </div>`;
    const header = html`
      ${components['wa-badge'] && html`<wa-badge variant="success" appearance="filled">작성 중</wa-badge>`}
      <h1 style="margin:0">이번 주에 발견한 것</h1>
      <span style="color:var(--hl-muted)">${label} · 도구 모음에서 디자인 시스템과 테마를 바꿔 보세요.</span>`;
    return html`
      <div style="display:grid;gap:var(--hl-space-24)">
        ${components['hl-stack'] ? html`<hl-stack gap="8" align="start">${header}</hl-stack>` : header}
        ${components['wa-card'] ? html`<wa-card>${form}</wa-card>` : form}
      </div>`;
  },
};
export const Palette = {
  name: '색상 20쌍',
  render: (_, { globals }) => html`
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(212px,100%),1fr));gap:var(--hl-space-12)">
      ${Object.entries(palettes[`../systems/${globals.system}/dist/tokens.json`].color).map(([id, [light, dark, label]]) => html`
        <article style="display:grid;gap:8px;padding:16px;border:1px solid var(--hl-line);border-radius:var(--hl-radius-group)">
          <div style="height:48px;border-radius:var(--hl-radius-control);background:var(--hl-${id});border:1px solid var(--hl-line)"></div>
          <strong>${label}</strong><code>--hl-${id}</code><small>${light} / ${dark}</small>
        </article>`)}
    </div>`,
};

export const Elements = {
  name: '기본 요소 16종',
  render: () => html`
    <hl-grid columns="3" gap="16">
      ${Object.entries(elements).map(([kind, spec]) => html`
        <article style="padding:16px;border:1px solid var(--hl-line);border-radius:var(--hl-radius-group)">
          <p style="margin:0 0 12px;color:var(--hl-muted)">${spec.label}</p>
          <div style="min-height:60px">${createElementPreview(kind, spec.example)}</div>
        </article>
      `)}
    </hl-grid>`,
};

export const Layers = {
  name: '도형과 크기',
  render: (_, { globals }) => {
    const { primitives } = catalogs[globals.system];
    return html`
      <hl-stack gap="16">
        ${primitives.shape.shapes.map(shape => {
          const row = createPrimitiveLayer('group', { layout: 'row', width: { mode: 'fill' } });
          row.append(
            createPrimitiveLayer('shape', { shape, width: { mode: 'fixed', value: 48 } }),
            createPrimitiveLayer('text', { text: shape, width: { mode: 'hug' } }),
            createPrimitiveLayer('shape', { shape: 'line', width: { mode: 'fill' } }),
            createPrimitiveLayer('shape', { shape, width: { mode: 'percent', value: 25 } }),
          );
          return row;
        })}
      </hl-stack>`;
  },
};
