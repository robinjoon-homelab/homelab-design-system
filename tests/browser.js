import { createPreview } from '../dist/flow.js';
import catalog from '../dist/catalog.json';

function check(condition, message) {
  if (!condition) throw Error(message);
}

async function settle(parent) {
  const controls = [...parent.querySelectorAll('*')];
  await Promise.all(controls.map(control => control.updateComplete));
  await new Promise(resolve => requestAnimationFrame(resolve));
}

// Real layout, custom-element upgrades and shadow roots require a browser.
async function compare(container, tag) {
  const label = '편집을 마치기 전에 첨부한 문서와 저장 상태를 다시 확인합니다';
  const props = { variant: 'brand', size: 's' };
  const button = { id: 'save', component: 'wa-button', props, text: label };
  const layout = document.createElement(tag);
  const reference = document.createElement('wa-button');
  Object.assign(reference, props);
  reference.textContent = label;
  layout.append(reference);

  const messages = [];
  const preview = createPreview({ id: 'parent', component: tag, children: [button] }, {
    mode: 'simulate', onSimulate: id => messages.push(id),
  });
  container.replaceChildren(layout, preview);
  await settle(container);
  const copy = preview.querySelector('wa-button');
  const box = element => element.getBoundingClientRect();
  const inner = element => element.shadowRoot.querySelector('button');
  check(box(reference).width === box(copy).width, tag + ' width');
  check(box(reference).height === box(copy).height, tag + ' height');
  check(box(copy).width === box(copy.parentElement).width, tag + ' click target');
  check(inner(copy).scrollHeight <= inner(copy).clientHeight + 1, tag + ' line wrapping');
  check(inner(copy).scrollWidth <= inner(copy).clientWidth + 1, tag + ' horizontal overflow');
  check(getComputedStyle(inner(reference)).backgroundColor === getComputedStyle(inner(copy)).backgroundColor,
    tag + ' colors');
  copy.parentElement.click();
  check(messages.join() === 'save', tag + ' nested selection');
}

export async function verify() {
  const report = document.createElement('output');
  document.querySelector('main').prepend(report);
  report.id = 'verification';
  const surface = document.createElement('form');
  surface.className = 'hl-theme';
  surface.hidden = false;
  surface.style.cssText = 'width:132px;position:absolute;left:-500px;top:0';
  document.body.append(surface);
  try {
    for (const name of Object.keys(catalog.components)) {
      check(customElements.get(name), name + ' registration');
    }
    for (const theme of ['light', 'dark']) {
      surface.dataset.theme = theme;
      for (const layout of ['hl-stack', 'hl-grid']) await compare(surface, layout);
    }
    const field = createPreview({ id: 'name', component: 'wa-input', props: { value: '초안', label: '제목' } });
    surface.replaceChildren(field);
    await settle(surface);
    const input = field.querySelector('wa-input');
    check(input.inert && input.value === '초안', 'inert input');
    check(!input.form && surface.elements.length === 0, 'preview form isolation');
    check(document.documentElement.scrollWidth <= innerWidth, 'page overflow');
    report.textContent = 'PASS · 10개 부품 등록, 테마별 레이아웃, 긴 문구, 선택과 폼 격리';
  } catch (error) {
    report.textContent = 'FAIL · ' + error.message;
    throw error;
  } finally {
    surface.remove();
  }
}
