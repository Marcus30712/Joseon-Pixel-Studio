# 조선 픽셀 스튜디오 v0.1.0 (기와집) 작업 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 폰에서 조선 기와집 부품을 찍어 조립하고 연필로 다듬은 뒤 1배 PNG로 내보내는 웹 공방을 만든다.

**Architecture:** 화면과 무관한 계산(`src/core/`)과 DOM 화면(`src/ui/`)을 나눈다. 계산 부분은 `node --test`로 확인하고, 화면은 Playwright로 폰 크기에서 확인한다. 편집 동작은 모두 `createEditor`(Task 6) 하나를 거친다. 화면은 이벤트를 좌표로 바꿔 넘기고 결과를 그리기만 한다.

**Tech Stack:** HTML, CSS, JavaScript ES 모듈(빌드 없음), IndexedDB, 서비스 워커, Node 22 `node:test`, Playwright 1.63.0(개발용).

**Spec:** `docs/superpowers/specs/2026-12-07-joseon-pixel-studio-design.md`

## Global Constraints

- 배포물에 외부 라이브러리·CDN·빌드 단계를 넣지 않는다. HTML, CSS, JS(ES 모듈)만 쓴다. Tailwind CDN과 Google Fonts는 쓰지 않는다.
- 그림판 크기는 8~256 도트이다(가로·세로 각각).
- 쿼터뷰는 2:1, 1칸은 `step = {dx: 24, dy: −12}`, 기둥 높이는 40도트 이상이다.
- 색은 완전 불투명 `#RRGGBB` 또는 투명만 쓴다.
- 저장 이름은 모두 `joseon-pixel-studio`로 시작한다(IndexedDB 이름, 캐시 이름). localStorage는 쓰지 않는다.
- 화면 문구와 README는 한국어로 쓴다. 알림 문구는 스펙 문구를 그대로 쓴다.
- 실행 취소는 50단계까지, 메모리에만 둔다.
- 앱 버전은 `0.1.0`이다(package.json, 서비스 워커 캐시 이름, `⋯` 메뉴 표시).
- 단위 테스트: `npm test` = `node --test "tests/core/**/*.test.js"` (의존성 없음).
- 브라우저 테스트: `npm run test:e2e` = `node --test --test-concurrency=1 "tests/e2e/**/*.e2e.js"`. 이 작업 환경에서는 `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers`가 이미 설정돼 있다.
- devDependency는 `playwright`(정확히 `1.63.0`) 하나뿐이다.
- **커밋 규칙:** 사용자가 실행 시작 때 팝업으로 '작업마다 작업 브랜치 커밋'을 승인한 경우에만 각 Task 끝에서 `feat/v0.1-giwa-house`에 커밋한다. 푸시는 사용자가 따로 "푸시"를 승인할 때까지 하지 않는다.
- 커밋 메시지 끝에는 다음 두 줄을 붙인다: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` / `Claude-Session: https://claude.ai/code/session_01LbVuTNxVhRvLDoFJkjXPsA`.

## Review Focus

1. **나가기 직전의 변경:** 그린 지 1초가 안 돼서 작품 목록으로 나가거나 다른 작품을 열어도, 마지막 변경이 원래 작품에 저장돼 있어야 한다. → Task 11 `dispose flushes pending save`, e2e `back right after drawing keeps the stroke`
2. **저장공간을 못 쓰는 브라우저:** 사생활 보호 모드나 용량 초과 상황에서도 앱이 멈추지 않고 그릴 수 있어야 하고, `저장 실패`가 보여야 한다. → Task 11 e2e `works without indexedDB`
3. **그림판 밖을 지나는 획:** 밖은 칠하지 않고 층도 그림판 밖으로 커지지 않으며, 다시 들어온 안쪽 구간은 이어져야 한다. → Task 3 `paintPoints ignores cells outside canvas`, Task 6 `stroke leaving and re-entering canvas`
4. **그리는 도중 실행 취소:** 그 획이 통째로 사라지고, 이어지는 손가락 움직임은 그리지 않아야 한다. → Task 6 `undo during stroke`
5. **핀치 뒤 남은 손가락:** 핀치 뒤 한 손가락이 남아 움직여도 아무것도 그리지 않고, 모든 손가락을 뗀 다음 터치부터 그려야 한다. → Task 9 `remaining finger after pinch does not draw`

**스펙에 없어서 이 계획에서 정한 것:** 새 작품은 빈 `층 1` 하나로 시작한다. 마지막 남은 층은 지울 수 없다(`층이 하나는 있어야 해요`). 저장공간을 못 쓰면 메모리에서만 동작한다. e2e용으로 `?e2e` 주소일 때만 `window.__studio`를 노출한다.

---

### Task 1: 프로젝트 뼈대, 색, 픽셀 버퍼, 쿼터뷰 자석

**Files:**
- Create: `package.json`, `.gitignore`(`node_modules/`, `out/`), `src/core/color.js`, `src/core/raster.js`, `src/core/iso.js`
- Test: `tests/core/color.test.js`, `tests/core/raster.test.js`, `tests/core/iso.test.js`

**Interfaces:**
- Produces:
  - `color.js`: `TRANSPARENT = 0`; `parseHex(input: string): number | null` (`#`이 있든 없든, 3자리·6자리, 대소문자 모두 받음 / 불투명 픽셀 = `(0xFF000000 | r<<16 | g<<8 | b) >>> 0`); `pxToHex(px: number): string` (`''` 또는 대문자 `#RRGGBB`); `pxToRgba(px): [r, g, b, a]`
  - `raster.js`: `Raster = { w: number, h: number, data: Uint32Array }`; `createRaster(w, h)`, `cloneRaster(r)`, `getPx(r, x, y): number` (범위 밖이면 0), `setPx(r, x, y, px): boolean` (범위 밖이거나 같은 값이면 false), `brushCells(x, y, size: 1|2|3): [x, y][]`, `linePoints(x0, y0, x1, y1): [x, y][]`, `floodFill(r, x, y, px): boolean`, `flipRasterX(r): Raster`(새 버퍼), `trimRaster(r): { raster, ox, oy } | null`, `stampRaster(dst, src, ox, oy): void`(불투명만, 잘라서), `isEmptyRaster(r): boolean`, `rasterFromGrid(rows: string[], key: Record<string, string>): Raster`(`.`과 공백은 투명, 없는 글자는 Error)
  - `iso.js`: `snapIsoEnd(x0, y0, x1, y1, tolDeg = 8): [x, y]`

- [ ] **Step 1: 실패하는 테스트 작성**

```js
// color.test.js
assert.equal(parseHex('#ff004d'), 0xFFFF004D >>> 0);
assert.equal(pxToHex(parseHex('F0A')), '#FF00AA');
assert.equal(parseHex('zz'), null);
assert.equal(pxToHex(0), '');
assert.notEqual(parseHex('#000000'), TRANSPARENT);        // 검은색 ≠ 투명
assert.deepEqual(pxToRgba(parseHex('#0A0B0C')), [10, 11, 12, 255]);
// raster.test.js
assert.deepEqual(brushCells(5, 5, 2), [[5,5],[6,5],[5,6],[6,6]]);
assert.equal(brushCells(5, 5, 3).length, 9);                // [4,4]~[6,6]
assert.deepEqual(linePoints(0,0,8,-4),
  [[0,0],[1,0],[2,-1],[3,-1],[4,-2],[5,-2],[6,-3],[7,-3],[8,-4]]); // 2:1 계단
assert.deepEqual(linePoints(3,3,3,3), [[3,3]]);
// floodFill: 4×4, x=1 세로 벽 → (0,0)에서 채우면 x=0 열만 바뀜, 대각선으로 새지 않음, 같은 색이면 false
// flipRasterX 두 번 = 원래, (0,y) → (w-1,y)
// trimRaster: (2,3)과 (4,3)에만 픽셀 → raster 3×1, ox 2, oy 3 / 빈 버퍼 → null
// stampRaster: src의 투명 픽셀은 dst를 지우지 않고, 음수 offset은 잘린다
// rasterFromGrid(['AB','.A'], {A:'#FF0000', B:'#00FF00'}) → 2×2, getPx(r,0,1) === 0
// iso.test.js
assert.deepEqual(snapIsoEnd(0,0,9,-4), [8,-4]);
assert.deepEqual(snapIsoEnd(0,0,-9,-4), [-8,-4]);
assert.deepEqual(snapIsoEnd(0,0,10,1), [10,0]);
assert.deepEqual(snapIsoEnd(0,0,1,9), [0,9]);
assert.deepEqual(snapIsoEnd(0,0,5,-5), [5,-5]);           // 45°: 어느 방향과도 8° 넘게 차이 → 그대로
```

- [ ] **Step 2: 실패 확인** — `npm test` → `Cannot find module` 오류로 FAIL
- [ ] **Step 3: 구현** — `linePoints`와 `floodFill`은 원본(`docs/reference/pixel-art-studio-original.html`의 `getLinePoints`, `floodFill`)과 같은 브레젠험과 반복형 BFS로 만든다. `snapIsoEnd`는 0°, 90°, ±2:1 방향 중 각도 차가 가장 작은 쪽을 고른다. 그 차가 `tolDeg` 이하이면, 2:1 방향은 `k = round((dx·2·sx + dy·sy) / 5)`, 끝점 = `(x0 + 2k·sx, y0 + k·sy)`로 붙인다.
- [ ] **Step 4: 통과 확인** — `npm test` → 모든 테스트 PASS, 실패 0
- [ ] **Step 5: 커밋** — `chore: 뼈대 + 색·픽셀 버퍼·쿼터뷰 자석`

### Task 2: 늘어나는 부품 그리기

**Files:**
- Create: `src/core/stretch.js`
- Test: `tests/core/stretch.test.js`

**Interfaces:**
- Consumes: Task 1 `Raster`, `createRaster`, `cloneRaster`, `stampRaster`
- Produces:
  - `Part` 실행 중 모양 = 스펙 7.3과 같다. 단 `pixels`, `start`, `middle`, `end`는 `Raster`이다.
  - `clampSpans(part, n): number`
  - `renderPart(part, spans?): { raster: Raster, startX: number, startY: number, spans: number | null }`. fixed이면 복사본을 돌려주고 `startX = startY = 0`, `spans = null`이다.

- [ ] **Step 1: 실패하는 테스트 작성** — 시험용 부품: `start`, `middle`, `end`는 각각 2×2이고 한 색씩(A, B, C)이다. `middleAt {x:2, y:0}`, `step {dx:2, dy:-1}`, `endAt {x:0, y:0}`, spans 범위는 1~5이다.

```js
const r1 = renderPart(part, 1);
assert.deepEqual([r1.raster.w, r1.raster.h, r1.startX, r1.startY], [6, 3, 0, 1]);
assert.equal(getPx(r1.raster,0,1), A); assert.equal(getPx(r1.raster,2,1), B);
assert.equal(getPx(r1.raster,4,0), C); assert.equal(getPx(r1.raster,0,0), 0);
const r3 = renderPart(part, 3);
assert.deepEqual([r3.raster.w, r3.raster.h, r3.startY], [10, 5, 3]);
assert.equal(getPx(r3.raster,8,0), C); assert.equal(getPx(r3.raster,6,1), B);
assert.equal(renderPart(part, 99).spans, 5); assert.equal(renderPart(part, 0).spans, 1);
// middleAt {x:1,y:0}이면 (1,startY)는 B (나중에 그린 것이 덮음)
// middle의 투명 픽셀은 start를 지우지 않음
// fixed: 돌려받은 raster를 고쳐도 part.pixels는 그대로, spans === null
```

- [ ] **Step 2: 실패 확인** — `npm test` → stretch 테스트 FAIL
- [ ] **Step 3: `renderPart` 구현** — 스펙 7.4의 그리기 규칙 1~5번을 따른다. 먼저 전체 영역(bbox)을 계산하고, 그다음 `stampRaster`로 찍는다.
- [ ] **Step 4: 통과 확인** — `npm test` PASS
- [ ] **Step 5: 커밋** — `feat: 칸 수로 늘어나는 부품 그리기`

### Task 3: 작품과 층

**Files:**
- Create: `src/core/project.js`, `src/core/layers.js`
- Test: `tests/core/project.test.js`, `tests/core/layers.test.js`

**Interfaces:**
- Consumes: Task 1 전부, Task 2 `renderPart`, `clampSpans`
- Produces:
  - `Layer = { id, name, visible, x, y, raster: Raster, flipX, part: null | { partId } | { partId, spans, startX, startY }, edited }`
  - `Project = { id, name, width, height, anchor: {x, y}, layers: Layer[], activeLayerId, createdAt, updatedAt }`
  - `project.js`: `createProject({ id, name, width, height, now, firstLayerId }): Project`(빈 `층 1` 하나, 크기 범위 밖이면 RangeError, 기준점 기본값 `{x: round(w·0.3), y: round(h·0.85)}`), `createLayer({ id, name, raster?, x?, y?, part? }): Layer`, `getLayer(p, id)`, `getActiveLayer(p)`, `insertLayer(p, layer, aboveId = p.activeLayerId)`(바로 위에 넣고 그 층을 선택), `removeLayer(p, id): boolean`(마지막 층이면 false, 지운 뒤에는 아래 층을 선택), `reorderLayer(p, id, delta: 1|-1): boolean`(1 = 위로), `setLayerVisible(p, id, visible)`, `resizeCanvas(p, w, h)`(RangeError, 기준점을 그림판 안으로 당김), `nextProjectName(names: string[]): string`, `nextLayerName(p): string`
  - `layers.js`: `placePart(p, part, layerId, spans?): Layer`, `setSpans(layer, part, spans, { force = false } = {}): 'ok' | 'needsConfirm' | 'limit' | 'notStretch'`, `flipLayer(layer)`, `moveLayer(layer, dx, dy)`, `paintPoints(layer, points: [x, y][], px, canvasW, canvasH, brush: 1|2|3): boolean`, `fillAt(layer, cx, cy, px): boolean`, `compositeLayers(p): Raster`, `sampleAt(p, x, y): number`, `nudgeVector(layer, part | null, dir: 'left'|'right'|'up'|'down'|'ne'|'sw'): [dx, dy]`

- [ ] **Step 1: 실패하는 테스트 작성**

```js
// project.test.js
const p = createProject({ id:'p', name:'작품 1', width:192, height:192, now:'T', firstLayerId:'L1' });
assert.deepEqual(p.anchor, { x:58, y:163 }); assert.equal(p.layers[0].name, '층 1');
assert.throws(() => createProject({ ...args, width: 7 }), RangeError);
assert.equal(removeLayer(p, 'L1'), false);                       // 마지막 층
resizeCanvas(p, 64, 64); assert.deepEqual(p.anchor, { x:58, y:63 });
assert.throws(() => resizeCanvas(p, 300, 64), RangeError);
assert.equal(nextProjectName(['작품 1','작품 3']), '작품 2');
// insertLayer는 선택 층 바로 위에 넣고 그 층을 선택한다 / reorderLayer 맨 위에서 +1 → false
// layers.test.js (Task 2의 시험용 부품, anchor {x:0, y:1})
// placePart: 합성 결과에서 p.anchor 위치의 색 === 부품 anchor 픽셀 색(A)
// setSpans 1→3: (layer.x + startX, layer.y + startY)가 바뀌지 않음
// flipLayer 뒤 setSpans 3→2: start 왼쪽 끝 (x + w − startX − 2)가 바뀌지 않음, flipX 유지
// edited 층: setSpans → 'needsConfirm'이고 raster는 그대로 / { force:true } → 'ok', edited false
// setSpans(…, 99) → 'limit' / fixed 부품 → 'notStretch'
// flipLayer 두 번 → data 같음, flipX false
// paintPoints 빈 층에 (10,12) → x 10, y 12, 1×1 / 이어서 (8,15) → 커지고 (10,12) 픽셀은 그림판 위 같은 자리
test('paintPoints ignores cells outside canvas', ...);  // (-1,5), (canvasW,5) → false, 크기 그대로
// 지우개(px 0)는 버퍼 밖에서 버퍼를 늘리지 않음 / fillAt 버퍼 밖 → false
// 부품 층에 칠하면 edited true
// compositeLayers: 숨긴 층 제외, 위 층이 덮음, x<0 픽셀은 잘림
// resizeCanvas로 줄였다가 늘리면 가려졌던 픽셀이 합성에 다시 나옴
// nudgeVector: 뒤집힌 step {24,-12} 부품 'ne' → [-24,-12] / part 없음 'ne' → [2,-1] / 'sw' → 반대
```

- [ ] **Step 2: 실패 확인** — `npm test` → project, layers FAIL
- [ ] **Step 3: 구현** — 칸 수를 바꿀 때 위치 보정은 다음과 같이 한다. 뒤집히지 않은 층은 `x' = x + oldStartX − newStartX`, 뒤집힌 층은 `x' = x + (oldW − oldStartX) − (newW − newStartX)`이고, 둘 다 `y' = y + oldStartY − newStartY`이다. 뒤집힌 층은 다시 그린 결과도 `flipRasterX`로 뒤집는다. `placePart`의 위치는 `x = anchor.x − (startX + part.anchor.x)`, `y`도 같은 식으로 정한다.
- [ ] **Step 4: 통과 확인** — `npm test` PASS
- [ ] **Step 5: 커밋** — `feat: 작품·층 모델과 부품 놓기`

### Task 4: 합성 캐시와 내보내기 계산

**Files:**
- Create: `src/core/compositor.js`, `src/core/exporter.js`
- Test: `tests/core/compositor.test.js`, `tests/core/exporter.test.js`

**Interfaces:**
- Consumes: Task 3 `compositeLayers`, `Project`
- Produces:
  - `createCompositor(): { composite(p): Raster, invalidate(scope: 'all' | { layerId: string }), stats: { fullBuilds: number } }` — 선택 층 아래와 위를 캐시해 둔다. 선택 층, 층 순서, 보이기, 다른 층 위치, 그림판 크기가 바뀌면 스스로 다시 만든다(`fullBuilds`가 1 오른다).
  - `scaleToRgba(raster, scale: 1|2|4|8): { width, height, data: Uint8ClampedArray }`
  - `exportFileName(name, w, h, scale): string` — `/[^\p{L}\p{N}_-]/gu` → `_`

- [ ] **Step 1: 실패하는 테스트 작성**

```js
// compositor: 선택 층에 칠하고 invalidate({layerId: active})만 했을 때 결과는 compositeLayers(p)와 같고 fullBuilds는 그대로
// 선택 층을 바꾸면 fullBuilds +1, 결과는 여전히 compositeLayers(p)와 같음
const out = scaleToRgba(rasterOf2x1([RED, 0]), 4);
assert.deepEqual([out.width, out.height], [8, 4]);
assert.deepEqual([...px(out, 3, 3)], [255, 0, 0, 255]); assert.equal(px(out, 4, 0)[3], 0);
assert.equal(exportFileName('기와집 #1', 192, 192, 1), '기와집__1-192x192-1x.png');
```

- [ ] **Step 2: 실패 확인** — `npm test` FAIL
- [ ] **Step 3: 구현** — 위 Interfaces대로 만든다.
- [ ] **Step 4: 통과 확인** — `npm test` PASS
- [ ] **Step 5: 커밋** — `feat: 합성 캐시와 PNG용 배율 계산`

### Task 5: 실행 취소 기록

**Files:**
- Create: `src/core/history.js`
- Test: `tests/core/history.test.js`

**Interfaces:**
- Consumes: Task 3 `Project`, `Layer`, Task 1 `cloneRaster`
- Produces: `snapshot(p, layerIds: string[]): Snap`(층 순서, 선택 층, 크기, 기준점, 지정한 층만 깊은 복사), `restoreSnap(p, snap): void`(Snap에 없는 층은 지금 객체를 그대로 둔다), `createHistory(limit = 50): { record(before, after), undo(p): boolean, redo(p): boolean, canUndo(): boolean, canRedo(): boolean, clear() }`

- [ ] **Step 1: 실패하는 테스트 작성** — 칠한 뒤 기록하면 undo로 원래대로, redo로 다시 칠해짐 / 층 추가 undo → 사라지고, redo → 같은 id·같은 픽셀 / 층 삭제 undo → 같은 자리로 복원 / 그림판 크기 바꾸기 undo → 크기와 기준점 복원 / 51번 기록 → undo는 50번만 true / 새로 기록하면 redo 비움 / 기록에 없는 층은 undo 뒤에도 `p.layers[i] === 원래 객체`
- [ ] **Step 2: 실패 확인** — `npm test` FAIL
- [ ] **Step 3: 구현** — 위 Interfaces대로 만든다.
- [ ] **Step 4: 통과 확인** — `npm test` PASS
- [ ] **Step 5: 커밋** — `feat: 바뀐 층만 기록하는 실행 취소`

### Task 6: 편집기(도구·획·실행 취소 단위)

**Files:**
- Create: `src/core/editor.js`
- Test: `tests/core/editor.test.js`

**Interfaces:**
- Consumes: Task 1~5 전부
- Produces: `createEditor({ project, parts: Map<string, Part>, history, newId: () => string, onChange: (kind: 'pixels'|'structure'|'state') => void, onNotice: (msg: string) => void })`가 돌려주는 객체:
  - `state: { tool: 'pencil'|'eraser'|'fill'|'picker'|'line'|'move', brush: 1|2|3, color: number, isoMagnet: boolean, recentColors: number[] }`
  - `setTool(t)`, `setBrush(n)`, `setColor(px)`(지우개 → 연필, 최근 색 맨 앞에 넣고 중복 없이 최대 8개)
  - `pointerDown(x, y)`, `pointerMove(x, y)`, `pointerUp()`, `cancelPointer()`(획 시작 전으로 되돌리고 기록하지 않음), `linePreview(): null | { cells: [x, y][], color }`
  - `placePart(partId, spans?)`, `changeSpans(delta: 1|-1, { force }?): 'ok'|'needsConfirm'|'limit'|'notStretch'`, `flipActive()`, `nudge(dir)`
  - `addEmptyLayer()`, `removeLayer(id): boolean`, `reorderLayer(id, delta)`, `toggleVisible(id)`, `setActive(id)`, `renameLayer(id, name)`(기록하지 않음), `resizeCanvas(w, h)`
  - `undo()`, `redo()`(그리는 중이면 먼저 그 획을 끝낸 뒤 실행), `composite(): Raster`(compositor 사용), `saveActiveAsMyPart(name): Part | null`(`kind 'fixed'`, `category 'mine'`, 잘라 낸 그림, `anchor {x:0, y:h−1}`, `parts`에도 추가)
  - 알림 문구: `숨긴 층에는 그릴 수 없어요`, `투명한 곳이에요`, `층이 하나는 있어야 해요`
  - 좌표는 정수 그림판 좌표이다. 그리기 도구는 그림판 밖에서 시작하면 무시한다.

- [ ] **Step 1: 실패하는 테스트 작성** (16×16 작품)

```js
// 연필 down(1,1) move(5,1) up → (1..5,1) 칠해짐, undo 한 번에 모두 사라짐
test('stroke leaving and re-entering canvas', ...); // down(2,2) move(-5,2) move(4,2) up → (0..4,2) 칠해짐, layer.x >= 0
// cancelPointer → 획 전과 같음, canUndo false
test('undo during stroke', ...);  // down, move, undo() → 획 없음, canRedo true, 이어진 move(9,9)는 칠하지 않음
// 숨긴 층에 연필 → onNotice('숨긴 층에는 그릴 수 없어요'), 변화 없음
// 스포이드: 색 있는 곳 → color 바뀌고 직전 도구(line)로 돌아감 / 투명 → '투명한 곳이에요'
// 지우개 중 setColor → tool 'pencil' / recentColors 최대 8, 중복 없음, 최신이 맨 앞
// 직선(자석 켬): down(2,10) move(11,6) → linePreview().cells === linePoints(2,10,10,6), up 후 그 칸들이 칠해짐 / 자석 끔 → 끝점 (11,6)
// 이동: down(5,5) move(8,7) up → 층이 (3,2) 움직이고 undo 한 번에 복원
// 부품 층을 칠한 뒤 changeSpans(1) → 'needsConfirm', 변화 없음 / force → 적용, undo → 다듬은 그림 복원
// removeLayer(마지막) → false + '층이 하나는 있어야 해요'
// step {24,-12} 부품 nudge('ne') → (24,-12) 이동, undo
// saveActiveAsMyPart('내 굴뚝') → kind 'fixed', category 'mine', 잘린 크기, anchor {x:0, y:h-1} / 빈 층 → null
// 여러 동작을 섞은 뒤 composite()와 compositeLayers(project)의 data가 같음
```

- [ ] **Step 2: 실패 확인** — `npm test` FAIL
- [ ] **Step 3: 구현** — 동작마다 시작할 때 `snapshot(p, [바뀔 층 id])`을 찍는다. 끝났을 때 바뀐 게 있으면 `history.record`를 하고, compositor는 바뀐 층만 `invalidate`한다. 연필·지우개 획은 이전 점과 지금 점 사이를 `linePoints`로 잇는다.
- [ ] **Step 4: 통과 확인** — `npm test` PASS
- [ ] **Step 5: 커밋** — `feat: 편집기 도구와 실행 취소 단위`

### Task 7: 작품·부품 파일 형식

**Files:**
- Create: `src/core/fileformat.js`
- Test: `tests/core/fileformat.test.js`

**Interfaces:**
- Consumes: Task 1 `parseHex`, `pxToHex`, Task 3 `Project`, Task 2 `Part`
- Produces: `projectToFile(p): object`, `partsToFile(parts: Part[]): object`(모양은 스펙 7.8, 픽셀 = `{ w, h, data: string[] }`, `Layer.part`는 그대로), `readFile(json: unknown): { type: 'project', project } | { type: 'parts', parts }`, `class FileFormatError extends Error`
- 오류 문구: `이 앱의 파일이 아니에요`, `지원하지 않는 파일 버전이에요`, `그림판 크기가 8~256 범위를 벗어났어요`, `층 데이터가 손상됐어요`, `색 형식이 잘못됐어요`. 화면에는 `파일을 읽을 수 없어요: {문구}`로 보인다(Task 11).

- [ ] **Step 1: 실패하는 테스트 작성** — 작품을 파일로 만들었다 읽으면 원래와 같음(raster는 data로 비교) / 부품도 같음 / 소문자 hex → 대문자로 정리 / 각 오류 문구별로 `FileFormatError` 발생: `app` 틀림, `version: 2`, `width: 300`, `data` 길이가 `w·h`와 다름, `x: 1.5`, `'#GGGGGG'`, 층 0개 / `activeLayerId`가 없는 id면 첫 층으로 바꿈
- [ ] **Step 2: 실패 확인** — `npm test` FAIL
- [ ] **Step 3: 구현** — 위 Interfaces대로 만든다.
- [ ] **Step 4: 통과 확인** — `npm test` PASS
- [ ] **Step 5: 커밋** — `feat: 작품·부품 파일 형식과 검사`

### Task 8: 조선 팔레트와 기와집 시작 부품

**Files:**
- Create: `src/core/palette.js`, `src/parts/giwa-house.js`, `tools/png.mjs`(RGBA → PNG, Node `zlib`만 사용), `tools/preview-house.mjs`(조립 미리보기를 `out/`에 저장). 필요하면 격자를 만드는 `tools/draw-giwa-parts.mjs`도 둔다.
- Test: `tests/core/palette.test.js`, `tests/core/giwa-house.test.js`

**Interfaces:**
- Consumes: Task 1 `rasterFromGrid`, Task 2 `renderPart`, Task 3 `createProject`, `placePart`
- Produces:
  - `JOSEON_PALETTE: { hex, name, group }[]` — 30~34색. 묶음은 `기와`, `단청`, `오방색`, `목재`, `벽·한지`, `초가`, `돌`이다. 이름에 뇌록, 석간주, 장단, 양록, 삼청, 하엽, 청, 적, 황, 백, 흑이 들어가야 한다. 이름은 겹치면 안 된다(단청의 노랑은 `석황`으로).
  - `HOUSE = { STEP: { dx: 24, dy: -12 }, COLUMN_HEIGHT: 40, MIN_SPANS: 1, MAX_SPANS: 5, DEFAULT_SPANS: 3 }` — 부품 치수는 이 파일 한 곳에서만 정한다.
  - `GIWA_HOUSE_PARTS: Part[]` — id/분류: `giwa-roof-matbae`/roof(늘어남), `wall-front`/wall(늘어남), `wall-side`/wall, `door-ttisal`/opening, `window-ttisal`/opening, `base-stone`/base(늘어남), `toenmaru`/base(늘어남), `chimney`/etc, `daetdol`/etc. 정면 방향은 오른쪽 위, 측면은 왼쪽 위이다. 문, 창, 툇마루는 `step = HOUSE.STEP`을 가진다.

- [ ] **Step 1: 실패하는 테스트 작성** — 팔레트: 길이 30~34, hex가 올바르고 겹치지 않음, 이름이 겹치지 않음, 묶음이 정확히 위 7개 / 부품: 9개, id 겹치지 않음, 분류가 표와 같음, 모든 픽셀 색이 팔레트 안에 있음, 늘어나는 부품의 `step`이 `HOUSE.STEP`과 같음, `renderPart(wall-front, 1).raster.h >= HOUSE.COLUMN_HEIGHT`, `HOUSE.COLUMN_HEIGHT >= 40` / **조립:** 192×192 작품에 spans 1~5로 `base-stone` → `wall-front` → `giwa-roof-matbae`를 놓으면 세 층이 모두 그림판 안에 있다. 그리고 지붕의 가장 아래 불투명 y > 벽의 가장 위 불투명 y(지붕이 벽 위를 덮음), 벽의 가장 아래 불투명 y > 기단의 가장 위 불투명 y(벽이 기단에 앉음)이다.
- [ ] **Step 2: 실패 확인** — `npm test` FAIL
- [ ] **Step 3: 팔레트와 부품 그리기** — 부품은 `rasterFromGrid` 글자 격자로 적는다. 격자는 손으로 쓰거나 `tools/draw-giwa-parts.mjs`로 만들어 붙여 넣는다. 캐릭터(20×32)가 처마 밑에 서는 비율을 지킨다.
- [ ] **Step 4: 통과 확인** — `npm test` PASS
- [ ] **Step 5: 눈으로 확인** — `node tools/preview-house.mjs` → `out/giwa-3kan-4x.png`, `out/giwa-3kan-flipped-4x.png`가 생긴다. 이미지를 열어 지붕, 벽, 기단, 문이 어긋남 없이 맞물리는지 보고, 20×32 회색 사람 실루엣을 같이 찍어 비율을 확인한다. 어긋나면 Step 3으로 돌아간다.
- [ ] **Step 6: 커밋** — `feat: 조선 팔레트와 기와집 시작 부품`

### Task 9: 화면 좌표와 손가락 동작

**Files:**
- Create: `src/core/viewport.js`, `src/core/gestures.js`
- Test: `tests/core/viewport.test.js`, `tests/core/gestures.test.js`

**Interfaces:**
- Produces:
  - `View = { zoom, ox, oy }`(장치 픽셀, 정수); `fitZoom(viewW, viewH, artW, artH, margin = 16): number`(1~64), `centerView(viewW, viewH, artW, artH, zoom): View`, `screenToCanvas(view, sx, sy): { x, y }`(floor), `zoomAt(view, newZoom, sx, sy): View`(1~64로 제한, 손가락 아래 그림판 점 유지), `pinchUpdate(start: { view, a, b }, a, b): View`, `panBy(view, dx, dy): View`
  - `createGestureTracker(emit): { down(e), move(e), up(e), cancel(e), setPanMode(on: boolean) }`. 입력 `e = { pointerId, x, y, pointerType: 'touch'|'pen'|'mouse', button }`. emit하는 이벤트: `stroke-start|stroke-move|stroke-end|stroke-cancel {x, y}`, `pinch-start|pinch-move {a, b}`, `pinch-end`, `pan-start|pan-move|pan-end {x, y}`

- [ ] **Step 1: 실패하는 테스트 작성**

```js
assert.equal(fitZoom(1170, 1500, 192, 192), 5);
assert.deepEqual(centerView(1170, 1500, 192, 192, 5), { zoom:5, ox:105, oy:270 });
const v = { zoom:5, ox:105, oy:270 };
assert.deepEqual(screenToCanvas(v, 109.9, 274), { x:0, y:0 });
assert.deepEqual(screenToCanvas(v, 110, 275), { x:1, y:1 });
assert.deepEqual(screenToCanvas(v, 104, 270), { x:-1, y:0 });
// zoomAt(v, 10, 600, 700): screenToCanvas 결과가 전후 같음 / zoomAt(v, 0) → zoom 1, zoomAt(v, 100) → 64
// pinchUpdate: 두 손가락 거리 2배 → zoom 10, 가운데 점 아래 그림판 좌표 유지
// gestures: 터치 하나 down/move/up → stroke-start, stroke-move, stroke-end
// 획 도중 두 번째 터치 → stroke-cancel 다음 pinch-start
test('remaining finger after pinch does not draw', ...); // 한 손가락 뗌 → pinch-end, 남은 손가락 move → emit 없음, 다 뗀 뒤 새 down → stroke-start
// mouse button 1 → pan-start / setPanMode(true) + button 0 → pan / pen은 터치처럼 획 / cancel(e) 도중 → stroke-cancel
```

- [ ] **Step 2: 실패 확인** — `npm test` FAIL
- [ ] **Step 3: 구현** — 위 Interfaces대로 만든다.
- [ ] **Step 4: 통과 확인** — `npm test` PASS
- [ ] **Step 5: 커밋** — `feat: 확대·이동 계산과 손가락 동작 판별`

### Task 10: 편집 화면

**Files:**
- Create: `index.html`, `styles.css`, `src/ui/app.js`, `src/ui/editor-screen.js`, `src/ui/canvas-view.js`, `src/ui/sheets.js`, `src/ui/notice.js`, `tests/e2e/helpers.js`(node:http 정적 서버, 폰·PC 브라우저 열기, CDP `Input.dispatchTouchEvent`로 `touchDrag(page, pts)`·`pinch(page, center, d0, d1)`), `tests/e2e/editor.e2e.js`
- Modify: `package.json`(devDependency `playwright: 1.63.0`, `npm install`)

**Interfaces:**
- Consumes: Task 6 `createEditor`, Task 8 `GIWA_HOUSE_PARTS`, `JOSEON_PALETTE`, `HOUSE`, Task 9 전부, Task 4 `scaleToRgba`, Task 3 `createProject`, `nextProjectName`
- Produces: `startApp(root: HTMLElement): void`(이 Task에서는 바로 새 작품 편집 화면을 연다. 목록은 Task 11), `openEditor(project, { onBack }): void`(Task 11에서 사용), `showNotice(msg)`, `confirmDialog(msg, okLabel): Promise<boolean>`, `?e2e` 주소일 때 `window.__studio = { editor, project, view }`

- [ ] **Step 1: 실패하는 e2e 작성** — 폰 환경(390×844, 장치 배율 3, 터치, 모바일)에서 확인할 것: 그림판 높이 ≥ 844 × 0.5 / 한 손가락 대각선 끌기 → 시작 칸과 끝 칸 사이 `linePoints`의 모든 칸이 칠해짐(끊김 없음) / 핀치로 벌리면 `view.zoom` 증가, 칠해진 칸 수는 그대로 / 부품 줄의 `맞배 기와지붕`을 탭하면 층 +1, 층 시트의 칸 `+` → 4칸 / 칠한 부품 층에서 칸 `+` → 확인 창 `다듬은 부분이 지워져요. 바꿀까요?`이 뜨고, 취소하면 그대로 / **속도(스펙 7.11):** 256×256, 층 15개, CDP로 CPU를 4배 느리게 한 상태에서 60점짜리 획을 그을 때, 점 하나를 처리하는 데 드는 평균 시간이 16ms 미만. PC 환경(1280×800, 마우스)에서 확인할 것: 휠로 확대 / Ctrl+Z로 획이 사라짐 / `B`, `E` 단축키로 도구 바뀜
- [ ] **Step 2: 실패 확인** — `npm run test:e2e` → 페이지·요소가 없어서 FAIL
- [ ] **Step 3: 화면 구현** — 화면 구성은 스펙 7.1을 따른다(위 막대, 그림판, 부품 줄, 도구 줄, 붓 크기 줄, 팔레트 시트(길게 누르면 이름), 층 시트, 이동 도구일 때 미세 이동 줄). 그림판에는 `touch-action: none`, 포인터 캡처, `devicePixelRatio` 크기를 적용한다. 그리기는 `editor.composite()` → `scaleToRgba(…, 1)` → 화면 밖 캔버스 `putImageData` → 보간 없이 정수 배율 `drawImage` 순서로 한다. 그 위에 체크무늬, 격자(zoom ≥ 6), 기준점을 지나는 2:1 보조선, 기준점 `+`, 직선 미리보기, 마우스 커서를 덧그린다. 단축키는 스펙 7.1을 따른다(Space를 누르고 있으면 `setPanMode(true)`). `window.alert`와 `confirm`은 쓰지 않는다.
- [ ] **Step 4: 통과 확인** — `npm run test:e2e` PASS, `npm test` PASS
- [ ] **Step 5: 눈으로 확인** — 폰 크기 스크린샷 `out/editor-phone.png`(기와집 3칸 조립 상태)을 열어, 그림판이 화면 대부분을 차지하고 버튼이 손가락으로 누를 만한 크기(≥ 40px)인지 본다.
- [ ] **Step 6: 커밋** — `feat: 폰 우선 편집 화면`

### Task 11: 자동 저장과 작품 목록

**Files:**
- Create: `src/core/autosave.js`, `src/ui/storage.js`, `src/ui/list-screen.js`, `tests/core/autosave.test.js`, `tests/e2e/storage.e2e.js`
- Modify: `src/ui/app.js`(시작 화면을 목록으로), `src/ui/editor-screen.js`(저장 상태, `⋯` 메뉴, 뒤로 가기, `visibilitychange`)

**Interfaces:**
- Consumes: Task 7 `projectToFile`, `partsToFile`, `readFile`, `FileFormatError`, Task 10 `openEditor`, `showNotice`, `confirmDialog`, Task 3 `nextProjectName`, `createProject`
- Produces:
  - `createAutosaver({ save: () => Promise<void>, delayMs = 1000, onStatus: (s: 'saving'|'saved'|'error') => void, setTimer = setTimeout, clearTimer = clearTimeout }): { markDirty(), flush(): Promise<void>, dispose(): Promise<void> }`
  - `openStudioDB(): Promise<StudioDB | null>` — DB `joseon-pixel-studio`, 버전 1, 저장 묶음 `projects`(keyPath `id`, `{ id, name, updatedAt, file, thumb }`), `parts`(keyPath `id`), `meta`(키-값: `recentColors`, `lastProjectId`). `indexedDB`를 못 쓰면 null을 돌려준다. 메서드: `putProject(p, thumb)`, `getProject(id): Project`, `listProjects()`(수정 시각 최신순), `deleteProject(id)`, `putPart(part)`, `listParts()`, `deletePart(id)`, `getMeta(k)`, `setMeta(k, v)`
  - 문구: `저장 중…`, `저장됨`, `저장 실패`, `작품 파일로 내보내 두세요`, `이 브라우저에서는 저장할 수 없어요. 작품 파일로 내보내 두세요`, `파일을 읽을 수 없어요: {사유}`, `정말 지울까요?`

- [ ] **Step 1: 실패하는 테스트 작성** — 단위(`mock.timers`): 999ms 안에 `markDirty` 세 번 → 저장 0번, 마지막 호출 후 1000ms에 1번 / 대기 중 `flush` → 바로 1번, 대기 없음 → 0번 / 저장 실패 → `error`, 다음 `markDirty`에서 다시 시도 / 저장 도중 `markDirty` → 끝난 뒤 한 번 더 저장 / `test('dispose flushes pending save')`. e2e(폰): 새 작품 → 칠하기 → 새로고침 → 목록에 카드가 있고 열면 칠한 칸 그대로 / `test('back right after drawing keeps the stroke')`: 칠하고 300ms 안에 뒤로 → 다시 열면 그대로 / 잘못된 JSON 불러오기 → `파일을 읽을 수 없어요` 알림, 기존 카드 수 그대로 / 이미 있는 id의 작품 파일 → 카드 2개 / '내 굴뚝' 저장 → 새로고침 후 `내 부품`에 있고 길게 눌러 지울 수 있음 / `test('works without indexedDB')`: `addInitScript`로 `indexedDB`를 없앰 → 앱이 열리고 칠할 수 있으며 `저장 실패` 표시 / `indexedDB.databases()`에는 `joseon-pixel-studio`만 있음
- [ ] **Step 2: 실패 확인** — `npm test`, `npm run test:e2e` FAIL
- [ ] **Step 3: 구현** — 목록 화면은 스펙 7.1 '작품 목록'을 따른다(새 작품 크기 128 / 192 기본 / 256 / 직접 입력, 복제, 이름 바꾸기, 삭제 확인, 파일 불러오기). 편집 화면을 나가거나 다른 작품을 열 때는 먼저 `dispose()`를 기다린다. 화면이 숨겨지면 `flush()`를 부른다. 썸네일은 합성 결과를 64px 안에 맞춘 dataURL이다. `⋯` 메뉴에는 작품 파일 내보내기, 내 부품 파일 내보내기, 그림판 크기 바꾸기, 보조선, 격자, `v0.1.0` 표시를 넣는다.
- [ ] **Step 4: 통과 확인** — `npm test`, `npm run test:e2e` 모두 PASS
- [ ] **Step 5: 커밋** — `feat: 자동 저장, 작품 목록, 파일 불러오기·내보내기`

### Task 12: PNG 내보내기, 홈 화면 추가, 오프라인

**Files:**
- Create: `src/ui/export-png.js`, `manifest.webmanifest`, `sw.js`, `icons/icon-192.png`, `icons/icon-512.png`(`tools/png.mjs`로 생성하는 `tools/make-icons.mjs`), `tests/core/sw-precache.test.js`, `tests/e2e/export-offline.e2e.js`
- Modify: `index.html`(manifest 링크, 서비스 워커 등록), `src/ui/editor-screen.js`(`⋯` → PNG 내보내기 시트: 배율 1·2·4·8, 파일 이름 미리보기)

**Interfaces:**
- Consumes: Task 4 `scaleToRgba`, `exportFileName`, Task 6 `editor.composite`
- Produces: `exportPng(project, raster, scale): Promise<{ blob: Blob, fileName: string }>`, `deliverFile(blob, fileName): Promise<void>`(`navigator.canShare?.({ files })`이면 공유, 아니면 `<a download>`) / `sw.js`: 캐시 `joseon-pixel-studio-v0.1.0`, `PRECACHE` 목록, 같은 출처 GET은 캐시 먼저, activate 때 `joseon-pixel-studio-`로 시작하는 다른 캐시만 지움, 새 버전이 기다리면 `새 버전이 있어요 · 새로고침` 알림 / manifest: `name` `조선 픽셀 스튜디오`, `short_name` `픽셀공방`, `start_url` `./`, `display` `standalone`

- [ ] **Step 1: 실패하는 테스트 작성** — 단위: `sw.js`의 `PRECACHE`에 `index.html`, `styles.css`, `manifest.webmanifest`, 아이콘, `src/` 아래 모든 `.js`가 들어 있음(파일 목록과 비교). e2e(PC, 다운로드): `작품 1`에서 (10,20) 칠하기 → 1배 내보내기 → 파일 이름 `작품_1-192x192-1x.png`, 페이지에서 디코딩하면 192×192이고 (10,20)은 그 색, (0,0)은 알파 0 / 4배 → 768×768. e2e(폰): 서비스 워커가 제어하게 된 뒤 `context.setOffline(true)` → 새로고침해도 목록 화면이 보임 / manifest의 `name`이 같음
- [ ] **Step 2: 실패 확인** — `npm test`, `npm run test:e2e` FAIL
- [ ] **Step 3: 구현** — 위 Interfaces대로 만든다.
- [ ] **Step 4: 통과 확인** — `npm test`, `npm run test:e2e` 모두 PASS
- [ ] **Step 5: 커밋** — `feat: PNG 내보내기와 홈 화면·오프라인`

### Task 13: 배포 설정과 안내서

**Files:**
- Create: `.github/workflows/pages.yml`, `README.md`

**Interfaces:**
- Consumes: 전체

- [ ] **Step 1: 배포 설정 작성** — main 푸시와 수동 실행에서 돈다. `test` 작업(`actions/setup-node@v4`, Node 22, `npm test`, npm 설치 없음)이 통과해야 `deploy` 작업이 돈다. `deploy`는 `index.html styles.css manifest.webmanifest sw.js icons src`를 `_site/`에 복사한 뒤 `actions/configure-pages@v5` → `actions/upload-pages-artifact@v3` → `actions/deploy-pages@v4` 순서로 배포한다.
- [ ] **Step 2: README 작성(한국어)** — 넣을 내용: 소개, 폰 주소 `https://marcus30712.github.io/Joseon-Pixel-Studio/`, 홈 화면에 추가하는 법, 기와집 조립 순서(기단 → 벽 → 지붕 → 문·창, 칸 수 맞추기, ↗↙), 다듬기, PNG를 Godot에 넣는 법(텍스처 필터 Nearest), 작품 파일로 백업·옮기기, 개발용 명령(`npm test`, `npm run test:e2e`), 사용자가 할 일(Pages 소스를 'GitHub Actions'로).
- [ ] **Step 3: 최종 확인** — `npm test`와 `npm run test:e2e` 전체를 돌려 결과를 그대로 보고한다. `package.json` 버전, 서비스 워커 캐시 이름, `⋯` 메뉴 표시가 모두 `0.1.0`인지 확인한다. 워크플로 YAML을 문법 검사한다(`node -e`로 읽거나 `python3 -c "import yaml"`).
- [ ] **Step 4: 커밋** — `docs: README와 Pages 배포 설정`. 푸시는 사용자의 "푸시" 승인을 따로 받는다.
