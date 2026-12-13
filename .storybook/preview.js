import { html } from 'lit';
import '../dist/index.js';
import '../dist/homelab.css';

export default {
  parameters: { layout: 'fullscreen', options: { storySort: { order: ['시작', '컴포넌트', '문서'] } } },
  globalTypes: {
    theme: {
      description: '색상 모드',
      toolbar: {
        icon: 'paintbrush',
        items: [{ value: 'light', title: '밝게' }, { value: 'dark', title: '어둡게' }],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: 'light' },
  decorators: [(story, context) => html`
    <div class="hl-theme" lang="ko" data-theme=${context.globals.theme}
         style="min-height:100vh;box-sizing:border-box;padding:clamp(16px,4vw,56px)">
      <div style="max-width:760px;margin-inline:auto">${story()}</div>
    </div>
  `],
};
