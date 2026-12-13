# Homelab Design System

화면 흐름 시안과 React·Thymeleaf 앱이 같은 Web Components와 디자인 토큰을 사용한다. 앱 서버나 문서 서비스에 접속하지 않고 로컬에서 빌드할 수 있다.

## 실행

Node.js 22.13 이상과 npm을 사용한다. [GitHub Actions](https://github.com/robinjoon-homelab/homelab-design-system/actions/workflows/verify.yml)의 성공한 실행에서도 해당 커밋의 패키지와 파일별 해시를 받을 수 있다.

```sh
npm ci --ignore-scripts
npm run verify
npm run preview
```

[비교 화면](http://127.0.0.1:6018/)에서 버튼 모양·색상·크기·테마와 로딩·비활성 상태를 바꿔 본다. [브라우저 검사](http://127.0.0.1:6018/?verify)에서 부품 등록, 여러 줄 배치와 폼 격리를 검사한다. 예시에는 실제 데이터나 저장 API가 없다.

`npm run storybook`으로 [Storybook](http://localhost:6017/)을 연다. 색상 20쌍, 화면 구성 예시, 버튼 상태와 흐름 미리보기를 제공한다. 정적 결과는 `npm run build-storybook`으로 만든다. 새로 내려받은 저장소에서는 `npm run build`를 먼저 실행한다.

## 배포 파일 사용

`npm run verify`는 토큰·명세·번들을 만들고, 단위 테스트와 두 예시 빌드를 실행한 뒤 `artifacts/`에 npm 패키지를 생성해 별도 디렉터리에서 오프라인 설치를 확인한다. npm 레지스트리에 올리지 않는다. 다른 프로젝트에서는 생성한 파일을 `npm install ./robinjoon-homelab-design-system-0.1.0.tgz`로 설치한다.

```js
import '@robinjoon-homelab/design-system';
import '@robinjoon-homelab/design-system/homelab.css';
```

표준 HTML이나 Thymeleaf에서는 `dist/index.js`와 `dist/homelab.css`를 같은 버전에서 가져와 직접 제공한다. [Thymeleaf 예제](examples/thymeleaf.html)와 [React 예제](examples/main.jsx)를 참고한다.

```html
<link rel="stylesheet" href="/ui/homelab.css">
<script type="module" src="/ui/index.js"></script>
<div class="hl-theme" data-theme="light">
  <hl-stack direction="row" gap="12" align="center" wrap>
    <wa-badge appearance="filled" variant="success">저장됨</wa-badge>
    <wa-button appearance="plain" variant="brand" size="s">편집 마치기</wa-button>
  </hl-stack>
</div>
```

테마는 `.hl-theme` 영역에 적용한다. `data-theme`을 생략하면 운영체제 설정을 따른다. `light`와 `dark`로 직접 지정할 수 있다. 토큰만 필요한 경우 `tokens.css`를 별도로 사용한다. 같은 창의 사용자 정의 태그 등록소에는 번들을 한 번만 로드한다. 다른 버전과 동시에 미리보기할 때는 문서별로 격리한 프레임을 쓴다.

## 화면 흐름 연결

```js
import { createPreview } from '@robinjoon-homelab/design-system/flow';

const node = {
  id: 'finish',
  component: 'wa-button',
  props: { appearance: 'plain', variant: 'brand', size: 's' },
  text: '편집 마치기'
};
const view = createPreview(node, {
  mode: 'simulate',
  onSimulate: id => console.log('선택한 요소', id)
});
document.querySelector('.hl-theme').append(view);
```

부품 등록과 CSS를 먼저 불러온다. 저장 전에는 `validateNode(node)`로 확인한다. 지원하지 않는 태그와 속성, 중복 ID, 잘못된 값은 `TypeError`로 거절한다. 입력은 JSON 데이터여야 한다.

- `edit`는 선택한 ID를 `onSelect`에, `explain`은 `onExplain`에 전달한다.
- `simulate`는 클릭·Enter·Space로 선택한 ID를 `onSimulate`에 전달한다. 로딩·비활성 요소의 동작은 막는다.
- 미리보기 부품은 저장한 값을 표시한다. 실제 입력·폼 전송을 맡기지 않는다. 권한 확인, 저장, 주석, 화면 전환, 과거 리비전 연결은 소비 앱이 소유한다.
- 편집기는 `catalog.json`에 허용된 한글 속성 목록만 사용한다. `custom-elements.json`은 코드 도구용 전체 공개 API 정보다. 여기에 있는 모든 옵션을 문서에 허용하지 않는다.

## 범위와 원본

- `wa-button`, `wa-input`, `wa-textarea`, `wa-checkbox`, `wa-switch`, `wa-badge`, `wa-card`, `wa-callout`은 [Web Awesome](https://webawesome.com/)을 사용한다. `hl-stack`과 `hl-grid`는 공통 배치를 제공한다.
- [공통 토큰](tokens/tokens.json)은 초기 홈랩 앱의 디자인 값에서 출발했다. 이 저장소가 생성하는 파일의 원본은 이 JSON이다. 기존 앱은 해당 버전을 명시적으로 채택해야 한다.
- `dist/release.json`은 파일별 SHA-256과 패키지 버전을 담는다. 이전 버전의 재현을 위해 소비자가 사용한 패키지와 해시를 함께 보관한다. `dist/THIRD_PARTY_NOTICES.md`도 함께 배포한다.
- 변경과 검증 절차는 [에이전트 작업 지침](AGENTS.md)을 따른다.
