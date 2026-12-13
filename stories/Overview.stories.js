import { html } from 'lit';
import tokens from '../dist/tokens.json';

export default { title: '시작' };

export const Overview = {
  name: '문서 작성 예시',
  render: () => html`
    <hl-stack gap="24">
      <hl-stack gap="8" align="start">
        <wa-badge variant="success" appearance="filled">작성 중</wa-badge>
        <h1 style="margin:0">이번 주에 발견한 것</h1>
        <span style="color:var(--hl-muted)">버튼과 입력창을 직접 조작하고 도구 모음에서 테마를 바꿔 보세요.</span>
      </hl-stack>
      <wa-card>
        <hl-stack gap="20">
          <hl-grid gap="16">
            <wa-input label="제목" value="모바일에서 읽기 편한 표"></wa-input>
            <wa-input label="태그" value="디자인, 접근성"></wa-input>
          </hl-grid>
          <wa-textarea label="요약" value="좁은 화면에서는 수신 응답과 처리 상태를 한눈에 확인합니다."></wa-textarea>
          <wa-checkbox checked>변경 내역 남기기</wa-checkbox>
          <wa-switch>알림 받기</wa-switch>
          <wa-callout variant="neutral">예시 문서의 입력은 이 화면에만 남습니다.</wa-callout>
          <hl-stack direction="row" gap="12" wrap>
            <wa-button variant="brand">저장</wa-button>
            <wa-button appearance="outlined">취소</wa-button>
          </hl-stack>
        </hl-stack>
      </wa-card>
    </hl-stack>`,
};
export const Palette = {
  name: '색상 20쌍',
  render: () => html`
    <hl-grid columns="3">
      ${Object.entries(tokens.color).map(([id, [light, dark, label]]) => html`
        <wa-card>
          <hl-stack gap="8">
            <div style="height:48px;border-radius:6px;background:var(--hl-${id});border:1px solid var(--hl-line)"></div>
            <strong>${label}</strong><code>--hl-${id}</code><small>${light} / ${dark}</small>
          </hl-stack>
        </wa-card>`)}
    </hl-grid>`,
};
