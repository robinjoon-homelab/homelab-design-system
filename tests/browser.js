function check(condition, message) {
  if (!condition) throw Error(message);
}

async function settle(parent) {
  const controls = [...parent.querySelectorAll('*')];
  await Promise.all(controls.map(control => control.updateComplete));
  await new Promise(resolve => requestAnimationFrame(resolve));
}

// Real layout, custom-element upgrades and shadow roots require a browser.
async function compare(container, tag, createPreview) {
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

export async function verify({ createPreview, catalog, system, applyTheme }) {
  const report = document.createElement('output');
  document.querySelector('main').prepend(report);
  report.id = 'verification';
  const surface = document.createElement('form');
  surface.className = 'hl-theme';
  surface.hidden = false;
  surface.style.cssText = 'width:132px;position:absolute;left:-500px;top:0';
  document.body.append(surface);
  try {
    const tags = Object.keys(catalog.components);
    check(catalog.systemId === system.id && catalog.version === system.version, 'wrong release');
    check(tags.length === 11 && catalog.themeContract === 1, 'wrong components');
    const picker = document.getElementById('system');
    const basic = [...document.querySelectorAll('#basic-elements .hl-element')];
    const text = basic.map(el => el.textContent);
    const flow = document.querySelector('#flow [data-node-id]');
    check(basic.length === 16, 'missing basic element');
    for (const option of picker.options) {
      picker.value = option.value;
      applyTheme();
      check(document.querySelector('#flow [data-node-id]') === flow, 'component was remounted');
      check(basic.every((el, i) => el.isConnected && el.textContent === text[i]), 'basic content changed');
    }
    picker.value = system.id;
    applyTheme();
    for (const name of tags) {
      check(customElements.get(name), name + ' registration');
    }
    for (const theme of ['light', 'dark']) {
      surface.dataset.theme = theme;
      for (const layout of tags.filter(tag => tag.startsWith('hl-'))) {
        if (tags.includes('wa-button')) await compare(surface, layout, createPreview);
      }
    }
    if (tags.includes('wa-input')) {
      const field = createPreview({ id: 'name', component: 'wa-input', props: { value: '초안', label: '제목' } });
      surface.replaceChildren(field);
      await settle(surface);
      const input = field.querySelector('wa-input');
      check(input.inert && input.value === '초안', 'inert input');
      check(!input.form && surface.elements.length === 0, 'preview form isolation');
    }
    check(document.documentElement.scrollWidth <= innerWidth, 'page overflow');
    report.textContent = `PASS · 16개 기본 요소, ${tags.length}개 공통 부품, 테마별 레이아웃, 긴 문구, 선택과 폼 격리 · ${system.label}`;
  } catch (error) {
    report.textContent = 'FAIL · ' + error.message;
    throw error;
  } finally {
    surface.remove();
  }
}
