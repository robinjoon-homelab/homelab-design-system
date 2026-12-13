const flag = label => ({ label, type: 'boolean' });
const string = label => ({ label, type: 'string' });
const choice = (label, values) => ({
  label,
  type: 'enum',
  options: Object.entries(values).map(([value, label]) => ({ value, label })),
});

const size = choice('크기', { xs: '아주 작게', s: '작게', m: '보통', l: '크게', xl: '아주 크게' });
const variant = choice('의미', {
  neutral: '기본', brand: '브랜드', success: '성공', warning: '주의', danger: '위험',
});
const fieldStyles = { filled: '채움', outlined: '윤곽선', 'filled-outlined': '채움과 윤곽선' };
const badgeStyles = { accent: '강조', ...fieldStyles };
const appearance = choice('모양', { ...badgeStyles, plain: '배경 없음' });
const pill = flag('둥근 모서리');
const disabled = flag('비활성화');
const hint = string('도움말');
const field = {
  label: string('레이블'), placeholder: string('입력 예시'), value: string('입력값'), hint,
  size, appearance: choice('모양', fieldStyles), disabled, readonly: flag('읽기 전용'),
};
const toggle = { checked: flag('선택됨'), size, disabled, hint };
const gap = choice('간격', {
  4: '4px', 8: '8px', 12: '12px', 16: '16px', 20: '20px', 24: '24px', 32: '32px',
});

// Only these attributes may cross from a saved screen into the preview DOM.
export const components = {
  'wa-button': {
    label: '버튼', content: 'text',
    props: { variant, appearance, size, pill, disabled, loading: flag('불러오는 중') },
  },
  'wa-input': { label: '한 줄 입력', content: 'none', props: { ...field, pill } },
  'wa-badge': {
    label: '배지', content: 'text',
    props: { variant, appearance: choice('모양', badgeStyles), pill },
  },
  'wa-checkbox': {
    label: '체크박스', content: 'text',
    props: { ...toggle, indeterminate: flag('일부 선택') },
  },
  'wa-textarea': { label: '여러 줄 입력', content: 'none', props: field },
  'wa-switch': { label: '스위치', content: 'text', props: toggle },
  'wa-callout': { label: '안내문', content: 'text', props: { variant, appearance, size } },
  'wa-card': {
    label: '카드', content: 'children',
    props: { appearance, orientation: choice('방향', { horizontal: '가로', vertical: '세로' }) },
  },
  'hl-stack': {
    label: '한 방향 배치', content: 'children',
    props: {
      direction: choice('방향', { row: '가로', column: '세로' }),
      gap, wrap: flag('줄 바꿈'),
      align: choice('정렬', { start: '시작', center: '가운데', end: '끝', stretch: '늘리기' }),
    },
  },
  'hl-grid': {
    label: '격자 배치', content: 'children',
    props: { columns: choice('열 수', { 1: '1열', 2: '2열', 3: '3열', 4: '4열' }), gap },
  },
  'hl-cluster': {
    label: '자동 줄바꿈 배치', content: 'children',
    props: {
      gap,
      justify: choice('가로 정렬', { start: '시작', center: '가운데', end: '끝', between: '사이 간격 균등' }),
    },
  },
};
