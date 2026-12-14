# 디자인 시스템 관리 저장소

한 저장소에서 여러 테마를 관리한다. 모든 테마가 같은 [기본 요소 16종](src/elements.js), [공통 부품 11종](src/catalog.js), [레이어 10종과 크기 방식 4종](src/primitives.js)을 사용한다. 화면마다 드롭다운 하나로 테마를 고르면 내용과 크기 설정을 유지하면서 색상·글꼴·모서리가 바뀐다. 각 테마의 버전과 npm 패키지는 따로 관리한다.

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

비교 화면에서 [Homelab](http://127.0.0.1:6018/?verify&system=homelab)과 [Minimal](http://127.0.0.1:6018/?verify&system=minimal)을 선택한다. 원하는 부품의 속성을 바꿔 화면 흐름·React·HTML의 결과를 비교한다. ‘레이어와 기본 도형’에서 도형이나 레이어를 선택하고 가로와 세로를 각각 조절한다. 주소에 `verify`가 있으면 브라우저에서 크기·배치·긴 한글·키보드·선택·폼 격리 검사도 실행한다.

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
npm install ./artifacts/packages/homelab/robinjoon-homelab-design-system-0.4.0.tgz
npm install ./artifacts/packages/minimal/robinjoon-homelab-design-system-minimal-0.3.0.tgz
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

## 화면 테마와 카탈로그

Homelab 0.4.0과 Minimal 0.3.0은 `schemaVersion: 1`과 `themeContract: 1`을 유지한다. 패키지의 `/catalog.json`에서 `elements`, `components`, `primitives`, `sizing`을 읽는다. 빌드 검증은 테마 간 정의와 허용 입력, 브라우저 JS 및 미리보기 JS가 모두 같은지 확인한다.

화면 단위로 격리한 프레임의 `.hl-theme`에 선택한 패키지의 `/theme.css` 한 장을 적용한다. 같은 릴리스 묶음에서 테마를 바꾸면 해당 화면의 스타일시트만 교체한다. 여러 테마의 CSS를 한 문서에 동시에 불러오면 동일한 선택자가 충돌한다. `/tokens.json`의 색상 값은 밝은색, 어두운색, 용도 순서다.

## 화면 흐름 레이어와 크기

v4 노드의 `kind`로 `catalog.primitives`를 조회한다. 키는 `box`, `text`, `icon`, `image`, `group`, `shape`, `vector`, `boolean`, `mask`, `instance`다. 각 항목에는 한글 `label`이 있다. `shape.shapes`는 `rect`, `ellipse`, `arc`, `line`, `polygon`, `star` 순서다. 기존 `elements`의 `box`, `text`, `image`와 레이어는 입력 형식이 다르므로 별도 목록으로 다룬다.

```js
import { applySizing, createPrimitiveLayer, validatePrimitive } from '@robinjoon-homelab/design-system/flow';

const row = createPrimitiveLayer('group', { layout: 'row', width: { mode: 'fill' } });
const star = { shape: 'star', width: { mode: 'fixed', value: 32 }, height: { mode: 'fixed', value: 32 } };
validatePrimitive('shape', star);
const title = createPrimitiveLayer('text', { text: '오늘의 기록' });
applySizing(title, { width: { mode: 'percent', value: 50 }, height: { mode: 'hug' } });
row.append(createPrimitiveLayer('shape', star), title);
document.querySelector('.hl-theme').append(row);
```

각 축은 `sizing`에 등록된 방식을 쓴다. `hug`는 내용에 맞추고 `fill`은 남는 공간을 채운다. 둘 다 `value`를 생략한다. `fixed`는 px, `percent`는 부모 크기에 대한 백분율로 0 이상의 유한한 숫자를 받는다. 예를 들어 50은 50%다. 세로 비율을 쓸 때는 부모 높이를 정한다. 가로·세로 그룹에서 주축의 여러 `fill` 항목은 간격과 다른 항목을 제외한 공간을 균등하게 나눈다.

`applySizing(root, { width, height })`는 레이어, 기본 요소, 공통 부품 미리보기의 두 축을 함께 갱신한다. 생략한 축은 기본 크기로 돌아간다. 실제 컨트롤 내부의 최소 터치 영역과 텍스트 줄바꿈을 고려해 크기를 정한다.

- `validatePrimitive(kind, inputs)`는 DOM 없이 입력을 검사한다. `createPrimitiveLayer`도 같은 검사를 거친다. 지원하지 않는 키·도형·크기와 임의 HTML·CSS·URL 속성은 거절한다. `text`는 문자열 그대로 표시한다.
- `group.layout`은 `row` 또는 기본값 `column`이다. 자식은 검증한 뒤 순서대로 붙인다. `icon.icon`은 내장된 `menu`, `search`, `down`, `image`만 받는다.
- `image`에는 `asset` UUID와 선택적인 `alt` 문자열을 준다. 세 번째 인수의 `renderAsset(id, alt)`가 접근 권한을 확인하고 `img`를 반환한다. 자산을 찾지 못하면 이미지 아이콘을 표시한다.
- 벡터, 도형 연산, 마스크와 인스턴스는 앱이 검증한 도형이나 해석한 부품을 레이어에 붙인다. 패키지는 크기와 테마를 적용하며 문서의 SVG 문자열을 실행하지 않는다. 레이어는 `inert`이므로 선택·설명·시뮬레이션은 외부에서 처리한다.

## 기본 요소

```js
import { elements, createElementPreview } from '@robinjoon-homelab/design-system/flow';

const preview = createElementPreview('notice', {
  value: '저장하지 못했습니다.',
  look: 'error'
});
document.querySelector('.hl-theme').append(preview);
```

기본 요소는 제목, 텍스트, 입력칸, 선택, 여러 줄 입력, 버튼, 링크, 목록, 선택 항목, 알림, 값 표시, 상단 바, 위치 표시, 본문 블록, 사각형과 이미지 자리다. 각 입력과 예시는 `elements[kind].props`와 `elements[kind].example`에서 찾는다. 목록은 반복 항목을 받고 날짜는 `dateLayout: 'dated'`에서 표시한다. 이미지는 앱에서 제공한 자산 ID 해석기를 사용한다.

`wire:text`의 글자 역할은 선택 사항이다. `elements.text.props.role.options`에 등록한 13개 값 중 하나를 사용한다. 기존 정의에 `role`이 없으면 `normal`로 표시하고 저장된 입력은 그대로 둔다. 예를 들어 `createElementPreview('text', { value: '저장 완료', role: 'hl-good' })`는 테마의 완료 색을 사용한다. 글자 역할은 `data-role`로만 표시하며 접근성 속성 `role`에는 쓰지 않는다.

소비 앱은 기존 문서와 리비전을 열 때 저장된 버전과 원본을 그대로 표시한다. 첫 본문 수정부터 문서 전체 저장 후보를 등록 목록에 대조한다. 새 화면 흐름에는 등록한 요소만 사용한다. 패키지는 문서를 읽거나 자동 변환하지 않는다.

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

부품 등록과 CSS를 먼저 불러온다. `validateNode(node)`는 위와 같은 공통 부품 트리를 검사한다. 지원하지 않는 태그와 속성, 중복 ID, 잘못된 값은 `TypeError`로 거절한다. 입력은 JSON 데이터여야 한다. v4 문서 전체의 참조와 저장 검증은 소비 앱이 맡는다.

- `edit`는 선택한 ID를 `onSelect`에, `explain`은 `onExplain`에 전달한다.
- `simulate`는 클릭·Enter·Space로 선택한 ID를 `onSimulate`에 전달한다. 로딩·비활성 요소의 동작은 막는다.
- 미리보기 부품은 저장한 값을 표시한다. 실제 입력·폼 전송을 맡기지 않는다. 권한 확인, 저장, 주석, 화면 전환, 과거 리비전 연결은 소비 앱이 소유한다.
- 편집기는 `catalog.json`에 허용된 한글 속성 목록만 사용한다. `custom-elements.json`은 코드 도구용 전체 공개 API 정보다. 여기에 있는 모든 옵션을 문서에 허용하지 않는다.

패키지별 `/theme.css`는 해당 시스템의 CSS를 가리킨다. 기존 Homelab의 `/homelab.css`도 계속 제공한다. 과거 리비전을 재현하려면 시스템 ID, 버전, 원래 설치 파일과 `dist/release.json`을 보존한다. 정적 자산을 반출할 때는 `dist/THIRD_PARTY_NOTICES.md`를 포함한다. 소비 앱의 저장·권한·댓글·전환은 [패키지 명세](scripts/catalog.mjs)와 별개다.
