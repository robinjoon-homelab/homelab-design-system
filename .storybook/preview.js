import { render } from 'lit';
import { catalogs } from '../stories/systems.js';

const systems = Object.values(catalogs).map(({ systemId, label, version }) =>
  ({ value: systemId, title: label + ' v' + version }));

// The parent renderer never registers custom elements. Each frame gets its own release.
function preview(story, { globals }) {
  const id = globals.system;
  const frame = document.createElement('iframe');
  frame.title = catalogs[id].label + ' 미리보기';
  frame.style.cssText = 'border:0;width:100%;height:100vh;display:block';
  const content = story();
  frame.onload = () => {
    const doc = frame.contentDocument;
    const base = new URL('./systems/' + id + '/', document.baseURI);
    const css = doc.createElement('link');
    css.rel = 'stylesheet';
    css.href = new URL(id + '.css', base);
    const js = doc.createElement('script');
    js.type = 'module';
    js.src = new URL('index.js', base);
    doc.head.append(css, js);
    doc.body.className = 'hl-theme';
    doc.body.dataset.theme = globals.theme;
    render(content, doc.querySelector('main'), { creationScope: doc });
  };
  frame.srcdoc = '<!doctype html><html lang="ko"><body style="margin:0;padding:clamp(16px,4vw,56px)"><main style="max-width:760px;margin-inline:auto"></main></body></html>';
  return frame;
}

export default {
  parameters: { layout: 'fullscreen', options: { storySort: { order: ['시작', '컴포넌트', '문서'] } } },
  globalTypes: {
    system: {
      description: '디자인 시스템',
      toolbar: { icon: 'component', items: systems, dynamicTitle: true },
    },
    theme: {
      description: '색상 모드',
      toolbar: {
        icon: 'paintbrush',
        items: [{ value: 'light', title: '밝게' }, { value: 'dark', title: '어둡게' }],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: 'light', system: catalogs.homelab ? 'homelab' : systems[0].value },
  decorators: [preview],
};
