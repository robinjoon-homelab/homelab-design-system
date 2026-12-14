const byId = id => document.getElementById(id);
const shapes = { rect: '사각형', ellipse: '타원', arc: '호', line: '선', polygon: '다각형', star: '별' };
const modes = { hug: '내용 맞춤', fill: '채우기', fixed: '고정 (px)', percent: '비율 (%)' };

function axisControl(axis, label, sizing, resize) {
  const group = document.createElement('label');
  const select = document.createElement('select');
  select.id = axis;
  for (const mode of sizing) select.add(new Option(modes[mode], mode));
  select.value = 'fixed';
  group.append(label, select);
  const value = document.createElement('input');
  value.type = 'number';
  value.min = '0';
  value.step = 'any';
  value.required = true;
  value.value = '96';
  value.setAttribute('aria-label', label + ' 값');
  group.addEventListener('change', resize);
  value.addEventListener('input', resize);
  const controls = document.createElement('div');
  controls.className = 'sub';
  controls.append(group, value);
  byId('layer-controls').append(controls);
  return () => {
    const mode = select.value;
    value.hidden = mode === 'hug' || mode === 'fill';
    if (value.hidden) return { mode };
    return value.validity.valid ? { mode, value: value.valueAsNumber } : null;
  };
}

// Only the demo supplies these fixed paths. A saved node cannot inject SVG.
function geometry(kind) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const path = document.createElementNS(ns, 'path');
  svg.setAttribute('viewBox', '0 0 48 48');
  path.setAttribute('fill-rule', 'evenodd');
  path.setAttribute('d', kind === 'boolean' ? 'M4 4H44V44H4Z M14 14H34V34H14Z' : 'M2 26L46 4L31 44L21 29L39 11L16 26Z');
  svg.append(path);
  return svg;
}

export function showLayers({ primitives, sizing }, { applySizing, createPrimitiveLayer: make, createElementPreview }) {
  const picker = byId('layer');
  const buttons = byId('basic-shapes');
  const canvas = byId('layer-canvas');
  const widthValue = axisControl('width', '가로', sizing, resize);
  const heightValue = axisControl('height', '세로', sizing, resize);
  let shape = 'star';
  for (const [kind, spec] of Object.entries(primitives)) picker.add(new Option(spec.label, kind));
  picker.value = 'shape';
  picker.addEventListener('change', render);
  for (const id of primitives.shape.shapes) {
    const button = document.createElement('button');
    button.type = 'button';
    button.value = id;
    button.append(make('shape', { shape: id }), shapes[id]);
    button.addEventListener('click', () => {
      picker.value = 'shape';
      shape = id;
      render();
    });
    buttons.append(button);
  }

  function resize() {
    const width = widthValue();
    const height = heightValue();
    if (width && height) applySizing(canvas.firstElementChild, { width, height });
  }

  function render() {
    const kind = picker.value;
    for (const button of buttons.children) {
      button.setAttribute('aria-pressed', String(kind === 'shape' && shape === button.value));
    }
    const examples = {
      shape: { shape }, text: { text: '오늘의 기록' }, icon: { icon: 'search' },
      image: { asset: '00000000-1111-2222-3333-444444444444', alt: '표지' },
    };
    const layer = make(kind, examples[kind]);
    if (kind === 'group') layer.append(make('icon', { icon: 'menu' }), make('text', { text: '최근 기록' }));
    if (kind === 'vector' || kind === 'boolean') layer.append(geometry(kind));
    if (kind === 'mask') layer.append(make('shape', {
      shape: 'ellipse', width: { mode: 'fill' }, height: { mode: 'percent', value: 160 },
    }));
    if (kind === 'instance') layer.append(createElementPreview('button', { value: '저장' }));
    canvas.replaceChildren(layer);
    resize();
  }
  render();
}
