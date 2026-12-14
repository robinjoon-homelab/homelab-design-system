const text = label => ({ type: 'string', label });
const choice = (label, choices) => ({
  type: 'enum', label, initial: Object.keys(choices)[0],
  options: Object.entries(choices).map(([value, label]) => ({ value, label })),
});
const control = { look: choice('모양', { normal: '기본', inactive: '비활성' }) };
const textRole = choice('글자 역할', {
  normal: '기본',
  'hl-brand': '상단 · 제품명',
  'hl-title': '화면 · 큰 제목',
  'hl-mid': '구역 제목',
  'hl-body': '본문 · 값',
  'hl-sub': '보조 정보',
  'hl-label': '필드와 열 제목',
  'hl-mono': '시각 · 요청 ID',
  'hl-id': '코드 · 보조 값',
  'hl-pending': '출력 대기',
  'hl-good': '저장 완료와 활성',
  'hl-retry': '재시도 중',
  'hl-fail': '처리 실패',
});

function element(label, value, props = {}, example = {}) {
  return {
    label,
    props: { label: text('이름'), value: text('표시할 글자'), ...props },
    example: { label, value, ...(props.look && { look: props.look.initial }), ...example },
  };
}

export const elements = {
  title: element('제목', '오늘의 기록', { look: choice('모양', { large: '크게', small: '작게' }) }),
  text: element('텍스트', '오늘 남기고 싶은 내용을 입력하세요.', {
    role: { ...textRole, optional: true },
  }),
  field: element('입력칸', '회의록', control, { label: '문서 이름' }),
  select: element('선택', '개인 기록', control, { label: '저장할 공간' }),
  area: element('여러 줄 입력', '오늘 한 일과\n내일 할 일을 적습니다.', control, { label: '내용' }),
  button: element('버튼', '저장', {
    look: choice('모양', { primary: '강조', secondary: '보조', disabled: '비활성' }),
  }),
  link: element('링크', '기록 보기'),
  list: element('목록', '', { items: { type: 'list', label: '항목', fields: { text: text('글자') } } }, {
    items: ['오늘', '어제', '지난주'].map((text, i) => ({ itemKey: 'row-' + i, fields: { text } })),
  }),
  option: element('선택 항목', '개인 기록'),
  notice: element('알림', '기록을 저장했습니다.', {
    look: choice('모양', { info: '안내', error: '오류', ok: '완료' }),
  }),
  path: element('값 표시', '기록/오늘', {
    date: text('날짜'), dateLayout: choice('날짜 표시', { undated: '날짜 숨김', dated: '날짜 표시' }),
  }, { label: '저장 경로', dateLayout: 'undated' }),
  bar: element('상단 바', ''),
  crumb: element('위치 표시', '개인 기록 · 오늘'),
  block: element('본문 블록', '회의에서 결정한 내용을 정리했습니다.'),
  box: element('사각형', '', { look: choice('모양', {
    white: '기본', sheet: '시트', gray: '보조 배경', dim: '가림막', outline: '점선', handle: '손잡이',
  }) }),
  image: { ...element('이미지 자리', '표지 이미지'), slots: { picture: { label: '이미지', type: 'image' } } },
};

function checkInputs(kind, inputs) {
  if (typeof kind !== 'string' || !Object.hasOwn(elements, kind)) throw new TypeError('지원하지 않는 화면 요소입니다.');
  if (!inputs || Object.getPrototypeOf(inputs) !== Object.prototype) throw new TypeError('입력 객체가 필요합니다.');
  const { props } = elements[kind];
  for (const [key, value] of Object.entries(inputs)) {
    if (!Object.hasOwn(props, key)) throw new TypeError(`${kind}에서 ${key} 속성은 허용되지 않습니다.`);
    const rule = props[key];
    const valid = rule.type === 'enum'
      ? rule.options.some(option => option.value === value)
      : rule.type === 'list'
        ? Array.isArray(value) && value.every(row => typeof row === 'string' || typeof row?.fields?.text === 'string')
        : typeof value === 'string';
    if (!valid) throw new TypeError(`${kind}의 ${key} 값이 올바르지 않습니다.`);
  }
}

export const iconPaths = {
  menu: 'M2 4h12M2 8h12M2 12h12',
  search: 'M11.5 7a4.5 4.5 0 1 0-9 0 4.5 4.5 0 1 0 9 0M10.5 10.5 14 14',
  down: 'M4 6l4 4 4-4',
  image: 'M1.5 2.5h13v11h-13zM2 12l4-4 3 3 2-2 3 3M10.5 6a1 1 0 1 0-2 0 1 1 0 1 0 2 0',
};

export function icon(doc, name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = doc.createElementNS(ns, 'svg');
  const path = doc.createElementNS(ns, 'path');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', iconPaths[name]);
  svg.append(path);
  return svg;
}

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const isAssetId = id => typeof id === 'string' && uuid.test(id);

function picture(root, inputs, slots, renderAsset, marker) {
  // An explicitly cleared picture must not revive the original asset marker.
  const slot = slots?.picture?.[0];
  const id = Object.hasOwn(slots ?? {}, 'picture') ? slot?.asset : marker;
  if ((slot && slot.kind !== 'image') || !isAssetId(id)) return false;
  const alt = typeof slot?.alt === 'string' ? slot.alt : inputs.label ?? elements.image.label;
  return appendAsset(root, id, alt, renderAsset);
}

export function appendAsset(root, id, alt, renderAsset) {
  root.dataset.assetId = id;
  const img = renderAsset?.(id, alt);
  if (!img) return false;
  if (img.localName !== 'img') throw new TypeError('이미지 공급자는 img 요소를 반환해야 합니다.');
  img.alt = alt;
  img.draggable = false;
  root.append(img);
  return true;
}

// The host owns selection, simulation and asset access. Saved content never creates a live control.
export function createElementPreview(kind, inputs = {}, { document: doc = globalThis.document, slots, renderAsset } = {}) {
  checkInputs(kind, inputs);
  const { props } = elements[kind];
  const { label = '', value = '', look = props.look?.initial } = inputs;
  const root = doc.createElement('div');
  root.className = 'hl-element';
  root.inert = true;
  root.dataset.kind = kind;
  if (look) root.dataset.look = look;
  // wire:text uses role for typography only. Keep the accessibility tree unchanged.
  if (kind === 'text') root.dataset.role = Object.hasOwn(inputs, 'role') ? inputs.role : props.role.initial;

  function span(content) {
    const child = doc.createElement('span');
    child.textContent = content;
    return child;
  }

  switch (kind) {
    case 'field':
    case 'area':
    case 'select': {
      const control = span(value);
      if (kind === 'select') control.append(icon(doc, 'down'));
      root.append(span(label), control);
      break;
    }
    case 'list':
      for (const row of inputs.items ?? []) root.append(span(typeof row === 'string' ? row : row.fields.text));
      break;
    case 'path': {
      const dated = inputs.dateLayout === 'dated';
      if (dated) root.append(span('오늘: ' + (inputs.date ?? '')));
      const line = span((dated ? '저장 경로' : label) + ': ');
      line.append(span(value));
      root.append(line);
      break;
    }
    case 'bar':
      root.append(icon(doc, 'menu'), icon(doc, 'search'));
      break;
    case 'image': {
      const marker = value.match(/^asset:(.+)$/i)?.[1];
      if (!picture(root, inputs, slots, renderAsset, marker)) {
        const caption = root.dataset.assetId || uuid.test(marker) ? label || elements.image.label : value;
        root.append(icon(doc, 'image'), span(caption));
      }
      break;
    }
    case 'box':
      break;
    default:
      root.textContent = value;
  }
  return root;
}
