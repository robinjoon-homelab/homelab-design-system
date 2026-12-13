# 디자인 시스템 관리 저장소

한 저장소에서 여러 테마를 관리한다. 모든 테마가 같은 [기본 요소 16종](src/elements.js)과 [공통 부품 11종](src/catalog.js)을 사용한다. 문서나 앱에서 테마를 한 번 선택하면 색상·글꼴·크기·모서리 등 표현이 바뀐다. 각 테마의 버전과 npm 패키지는 따로 관리한다.

| 시스템 | npm 패키지 | 스타일 |
| --- | --- | --- |
| [Homelab](systems/homelab/system.json) | `@robinjoon-homelab/design-system` | 청록색과 따뜻한 배경, 6px 버튼 모서리 |
| [Minimal](systems/minimal/system.json) | `@robinjoon-homelab/design-system-minimal` | 파란색과 차가운 배경, 2px 버튼 모서리 |

## 실행과 검증

Node.js 22.13 이상과 npm을 사용한다. 같은 버전의 앱 소스나 문서 서버가 없어도 실행할 수 있다.

```sh
npm ci --ignore-scripts
npm run system
npm run verify
npm run preview
```

비교 화면에서 [Homelab](http://127.0.0.1:6018/?verify&system=homelab)과 [Minimal](http://127.0.0.1:6018/?verify&system=minimal)을 선택한다. 원하는 부품의 속성을 바꿔 화면 흐름·React·HTML의 결과를 비교한다. 주소에 `verify`가 있으면 브라우저에서 레이아웃·긴 한글·선택·폼 격리 검사도 실행한다.

`npm run storybook`은 [Storybook](http://localhost:6017/)에서 문서 테마와 색상 모드를 선택할 수 있게 한다. 한 페이지에 여러 버전의 같은 태그가 중복 등록되지 않도록 독립된 미리보기 프레임을 쓴다.

## 시스템 추가와 수정

```sh
npm run system -- create studio-blue minimal
npm run build -- studio-blue
npm run bundle -- studio-blue
```

위 명령은 Minimal을 복제해 별도 시스템을 만드는 예시다. 기존 이름을 덮어쓰지 않는다. 시스템 원본은 `systems/<id>/` 아래 세 파일로 관리한다.

- `system.json`은 디렉터리명과 같은 ID, 표시 이름, 고유 패키지명, 세 자리 버전을 지정한다. 테마별로 부품을 골라 넣을 수 없다.
- `tokens.json`은 밝은색과 어두운색, 글꼴·크기·간격을 관리한다. 파일의 `version`은 토큰 형식의 버전이다.
- `theme.css`는 해당 시스템만의 부품 모양을 지정한다. [공통 부품 목록](src/catalog.js)과 [작업 지침](AGENTS.md)을 참고한다.

## 개별 패키지와 버전

`npm run bundle -- minimal`은 Minimal만 빌드해 `artifacts/packages/minimal/`에 설치 파일과 SHA-256을 만든다. `npm run bundle`은 모든 시스템과 [빌드 도구](scripts/package.mjs)가 생성하는 `artifacts/registry.json`을 함께 갱신한다. 선택하지 않은 시스템의 버전은 바뀌지 않는다.

[GitHub Actions](https://github.com/robinjoon-homelab/homelab-design-system/actions/workflows/verify.yml)는 검증된 패키지와 목록을 보관한다. 개별 GitHub Release는 기본 브랜치에서 [발행 워크플로](.github/workflows/release.yml)에 시스템 ID를 입력해 실행한다. 태그는 `<id>/v<version>` 형식이다. 이미 발행한 버전은 덮어쓰지 않는다. npm 레지스트리에는 게시하지 않는다.

```sh
npm install ./robinjoon-homelab-design-system-0.3.0.tgz
```

```js
import '@robinjoon-homelab/design-system';
import '@robinjoon-homelab/design-system/homelab.css';
```

표준 HTML이나 Thymeleaf에서는 선택한 패키지의 `dist/index.js`와 `dist/<id>.css`를 같은 버전에서 가져와 직접 제공한다. [Thymeleaf 예제](examples/thymeleaf.html)와 [React 예제](examples/main.jsx)를 참고한다.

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

## 문서 테마와 기본 요소

이 버전의 카탈로그에는 `themeContract: 1`, `components`와 `elements`가 있다. 빌드 검증은 테마 간 부품 정의와 허용 입력, 브라우저 JS 및 미리보기 JS가 모두 같은지 확인한다. 같은 릴리스 묶음에서 테마를 전환할 때는 스타일시트만 바꾼다. 서로 다른 구현 버전을 섞을 때는 문서별로 격리한다.

```js
import { elements, createElementPreview } from '@robinjoon-homelab/design-system/flow';

const preview = createElementPreview('notice', {
  value: '저장하지 못했습니다.',
  look: 'error'
});
document.querySelector('.hl-theme').append(preview);
```

기본 요소는 제목, 텍스트, 입력칸, 선택, 여러 줄 입력, 버튼, 링크, 목록, 선택 항목, 알림, 값 표시, 상단 바, 위치 표시, 본문 블록, 사각형과 이미지 자리다. 각 입력과 예시는 `elements[kind].props`와 `elements[kind].example`에서 찾는다. 목록은 반복 항목을 받고 날짜는 `dateLayout: 'dated'`에서 표시한다. 이미지는 앱에서 제공한 자산 ID 해석기를 사용한다.

기존 Agent Docs 문서는 저장한 부품 원본과 레이어를 사용한다. 이 미리보기 함수로 사용자 정의 부품을 통째로 치환하지 않는다. 문서를 그대로 열면 원본 스타일을 유지하고, 문서 전체 테마를 고르면 기본 요소의 색상과 반경, 공통 토큰, 공통 부품의 스타일을 적용한다.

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

패키지별 `/theme.css`는 해당 시스템의 CSS를 가리킨다. 기존 Homelab의 `/homelab.css`도 계속 제공한다. 과거 리비전을 재현하려면 시스템 ID, 버전, 원래 설치 파일과 `dist/release.json`을 보존한다. 정적 자산을 반출할 때는 `dist/THIRD_PARTY_NOTICES.md`를 포함한다. 소비 앱의 저장·권한·댓글·전환은 [패키지 명세](scripts/catalog.mjs)와 별개다.
