function check(condition, message) {
  if (!condition) throw Error(message);
}

async function settle(parent) {
  const controls = [...parent.querySelectorAll('*')];
  await Promise.all(controls.map(control => control.updateComplete));
  // Background preview tabs can suspend animation frames. Reading layout flushes pending style changes.
  parent.getBoundingClientRect();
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

function verifyLayers(surface, { catalog, createPrimitiveLayer: make, createElementPreview, createPreview, applySizing }) {
  const fixed = value => ({ mode: 'fixed', value });
  const percent = value => ({ mode: 'percent', value });
  const hug = { mode: 'hug' };
  const fill = { mode: 'fill' };
  const frame = make('box', { width: fixed(320), height: fixed(160) });
  surface.replaceChildren(frame);
  const probe = document.createElement('span');
  frame.append(probe);
  const color = token => {
    probe.style.color = 'var(--hl-' + token + ')';
    return getComputedStyle(probe).color;
  };
  const size = (el, w, h, label) => {
    const { width, height } = el.getBoundingClientRect();
    check(width === w && height === h, label + ' ' + width + ' × ' + height);
  };
  check(getComputedStyle(frame).backgroundColor === color('surface'), 'box surface');
  for (const kind of Object.keys(catalog.primitives)) {
    const node = make(kind, { width: percent(37.5), height: fixed(20.5) });
    frame.prepend(node);
    check(node.inert && node.dataset.kind === kind, 'layer ' + kind);
    size(node, 120, 20.5, kind);
    applySizing(node, { width: fill, height: percent(50) });
    size(node, 320, 80, kind);
    node.remove();
  }
  const shapes = [...document.querySelectorAll('#basic-shapes [data-shape]')];
  check(shapes.map(el => el.dataset.shape).join() === catalog.primitives.shape.shapes.join(), 'shape samples');
  for (const shape of catalog.primitives.shape.shapes) {
    const node = make('shape', { shape, width: hug, height: hug });
    frame.prepend(node);
    const css = getComputedStyle(node);
    check(css.color === color('action'), shape + ' theme color');
    size(node, 48, 48, shape);
    if (shape === 'rect') check(css.borderRadius === css.getPropertyValue('--hl-radius-control').trim(), 'radius');
    if (shape === 'ellipse') check(css.borderRadius === '50%', 'ellipse');
    if (shape === 'arc') check(css.maskImage !== 'none', 'arc');
    if (shape === 'line') check(css.backgroundImage !== 'none', 'line');
    if (shape === 'star' || shape === 'polygon') check(css.clipPath.startsWith('polygon('), shape);
    applySizing(node, { width: fixed(0), height: fixed(2) });
    size(node, 0, 2, shape);
    node.remove();
  }
  const glyph = make('icon', { icon: 'menu', width: hug, height: hug });
  const text = make('text', { text: '한글을띄어쓰기없이길게표시합니다'.repeat(3), width: fill, height: hug });
  const group = make('group', { layout: 'row', width: fill, height: fill });
  const cover = make('image', {
    asset: '00000000-1111-2222-3333-444444444444', width: percent(25), height: fill,
  }, { renderAsset: () => document.createElement('img') });
  group.append(glyph, text, cover);
  frame.prepend(group);
  size(glyph, 24, 24, 'hug icon');
  size(cover.firstChild, 80, 160, 'image');
  check(text.offsetWidth === 192 && text.scrollWidth <= text.clientWidth, 'row fill and long text');
  check(getComputedStyle(text).color === color('ink'), 'text ink');
  const stack = make('group', { width: fill, height: fill });
  const item = applySizing(createElementPreview('box'), { width: percent(50), height: fixed(20) });
  const preview = applySizing(createPreview({ id: 'test', component: 'wa-button' }), { width: fill, height: fill });
  stack.append(item, preview, make('shape', { height: fill }));
  frame.replaceChildren(stack);
  size(item, 160, 20, 'element sizing');
  size(preview, 320, 58, 'shared fill in column');
  size(stack.lastChild, 48, 58, 'shared fill sibling');
}

function verifyTextRoles(surface, { catalog, createElementPreview }) {
  const tokens = {
    normal: ['muted', 'label'], 'hl-brand': ['action', 'editor'], 'hl-title': ['ink', 'heading'],
    'hl-mid': ['ink', 'section'], 'hl-body': ['ink', 'editor'], 'hl-sub': ['muted', 'ui'],
    'hl-label': ['ink', 'label'], 'hl-mono': ['ink', 'mono'], 'hl-id': ['muted', 'mono'],
    'hl-pending': ['action', 'label'], 'hl-good': ['ok', 'label'], 'hl-retry': ['warn', 'label'],
    'hl-fail': ['danger', 'label'],
  };
  const value = '아주긴글자역할과요청아이디를표시합니다'.repeat(2);
  const legacy = createElementPreview('text', { value });
  const probe = document.createElement('span');
  surface.replaceChildren(legacy, probe);
  check(legacy.dataset.role === 'normal' && !legacy.hasAttribute('role'), 'legacy text role');
  for (const { value: role } of catalog.elements.text.props.role.options) {
    const [color, type] = tokens[role];
    const node = createElementPreview('text', { role, value });
    surface.append(node);
    probe.style.color = 'var(--hl-' + color + ')';
    probe.style.fontSize = 'var(--hl-' + type + '-size)';
    probe.style.fontFamily = type === 'mono' ? 'var(--hl-font-mono)' : 'var(--hl-font-sans)';
    const css = getComputedStyle(node);
    const expected = getComputedStyle(probe);
    check(node.dataset.role === role && !node.hasAttribute('role'), role + ' accessibility');
    check(css.color === expected.color && css.fontSize === expected.fontSize &&
      css.fontFamily === expected.fontFamily, role + ' theme tokens');
    check(node.scrollWidth <= node.clientWidth, role + ' text wrapping');
    if (role === 'normal') {
      const original = getComputedStyle(legacy);
      check(css.font === original.font && css.color === original.color, 'default typography');
    }
    node.remove();
  }
}

async function verifyStates(surface, createPreview) {
  const calls = [];
  for (const props of [{ disabled: true }, { loading: true }, {}]) {
    const view = createPreview({ id: 'submit', component: 'wa-button', props, text: '저장' },
      { mode: 'simulate', onSimulate: id => calls.push(id) });
    surface.replaceChildren(view);
    await settle(surface);
    const blocked = !!(props.disabled || props.loading);
    check(view.hasAttribute('aria-disabled') === blocked, 'disabled/loading');
    check(view.tabIndex === (blocked ? -1 : 0), 'keyboard order');
    if (!blocked) {
      view.focus({ preventScroll: true });
      check(document.activeElement === view, 'preview focus');
    }
    view.click();
    for (const key of ['Enter', ' ']) view.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    check(calls.length === (blocked ? 0 : 3), 'simulation and keyboard');
    check(surface.elements.length === 0, 'button form isolation');
  }
}

export async function verify(api) {
  const { createPreview, catalog, system, applyTheme } = api;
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
    check(Object.keys(catalog.primitives).length === 10 && catalog.sizing.join() === 'hug,fill,fixed,percent', 'layers');
    const picker = document.getElementById('system');
    const basic = [...document.querySelectorAll('#basic-elements .hl-element')];
    const text = basic.map(el => el.textContent);
    const flow = document.querySelector('#flow [data-node-id]');
    const sample = document.querySelector('#layer-canvas .hl-primitive');
    check(basic.length === 16, 'missing basic element');
    for (const option of picker.options) {
      picker.value = option.value;
      applyTheme();
      check(document.querySelector('#flow [data-node-id]') === flow, 'component was remounted');
      check(sample.isConnected && sample.dataset.shape === 'star' && sample.offsetWidth === 96, 'layer changed');
      check(basic.every((el, i) => el.isConnected && el.textContent === text[i]), 'basic content changed');
    }
    picker.value = system.id;
    applyTheme();
    for (const name of tags) {
      check(customElements.get(name), name + ' registration');
    }
    for (const theme of ['light', 'dark']) {
      surface.dataset.theme = theme;
      verifyTextRoles(surface, api);
      verifyLayers(surface, api);
      await verifyStates(surface, createPreview);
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
    report.textContent = `PASS · 기본 요소 16종, 글자 역할 13종, 공통 부품 ${tags.length}종, 레이어 10종, 도형 6종, 크기 4종, 긴 한글, 키보드, 선택, 폼 격리 · ${system.label}`;
  } catch (error) {
    report.textContent = 'FAIL · ' + error.message;
    throw error;
  } finally {
    surface.remove();
  }
}
