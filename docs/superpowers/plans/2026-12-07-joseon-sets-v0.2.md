# 조선 픽셀 스튜디오 v0.2.0 작업 계획 (물건·음식·초가집·의상)

> For agentic workers: superpowers:executing-plans (사용자가 추천대로 진행·한 세션 실행을 맡김). 단계는 `- [ ]`.

**Goal:** 물건·음식·초가집·의상 세트와 아이콘·걷기 시트 작품을 더해 조선 전체 에셋을 만들 수 있게 한다.
**Architecture:** 부품에 `place`, 작품에 `view`·`sheet` 선택 필드만 더하고(파일 version 1 유지), 그림은 투영 생성기(쿼터뷰·시트)와 손 격자(아이콘)로 만든다. 화면은 탭·새 작품 종류·시트 미리보기만 추가한다.
**Spec:** `docs/superpowers/specs/2026-12-07-joseon-sets-v0.2-design.md`

## Global Constraints
- v0.1.0 계획의 Global Constraints 그대로(빌드 없음, 8~256, 불투명/투명, `joseon-pixel-studio` 저장 이름, 한국어, 실행 취소 50).
- 버전 `0.2.0` (package.json, sw.js VERSION, APP_VERSION).
- 커밋·푸시는 **완성 후** 한 번에(사용자 사전 승인). 그 전에는 커밋하지 않는다.
- 단위 `npm test`, 브라우저 `npm run test:e2e` 둘 다 매 작업 끝에 통과.

## Review Focus
1. v0.1.0에서 저장한 작품(새 필드 없음)을 열면 쿼터뷰·기준점 동작 그대로 → Task 1 `v0.1 file without view/sheet reads as iso`
2. 시트 작품에서 옷 부품이 다른 프레임 칸으로 넘치지 않음 → Task 6 `cloth pixels stay inside their frame`
3. 아이콘 작품(16×16)에서 기준점 배치 부품(집)을 찍어도 오류 없이 놓임(밖은 잘려 보임) → Task 1 `anchor part on tiny canvas does not throw`
4. 시트 미리보기는 편집 중 획이 바뀌면 바로 반영 → Task 2 e2e `preview follows edits`
5. 그림판 크기를 바꿔 시트 곱이 맞지 않게 되면 미리보기가 꺼짐(오류 없음) → Task 2 `sheet dropped when size no longer matches`

---
### Task 1: 데이터 — place · view · sheet · 새 분류 · 팔레트
- Files: `src/core/layers.js`(placePart), `src/core/project.js`(createProject view/sheet, resizeCanvas가 sheet 검사), `src/core/fileformat.js`, `src/core/palette.js`; tests `layers`, `project`, `fileformat`, `palette`
- Interfaces: `createProject({..., view = 'iso', sheet = null})`; `placePart`가 `part.place`를 따름; `sheetFrameRect(p, i): {x, y, w, h}`; `PALETTE_GROUPS`에 `'사람'`; `COLOR['살빛']`, `COLOR['살빛 그늘']`.
- [ ] 실패 테스트: center/origin 위치값, 작은 그림판에서 anchor 배치가 throw하지 않음, 팔레트 32색·8묶음, 파일 왕복(view/sheet/place), v0.1 파일 → view 'iso'·sheet null, 잘못된 sheet(곱 불일치) 거부, resizeCanvas가 곱이 깨지면 sheet null
- [ ] 구현 → `npm test` 통과

### Task 2: 화면 — 새 작품 종류 · flat 보조선 · 시트 경계선·미리보기 · 탭
- Files: `src/ui/app.js`(새 작품 대화상자), `src/ui/editor-screen.js`(TABS, 미리보기), `src/ui/canvas-view.js`(guide 기본값, 경계선), `styles.css`; e2e `tests/e2e/sets.e2e.js`
- [ ] 실패 e2e: 새 작품 종류 3가지 버튼, 아이콘 작품 보조선 꺼짐, 시트 작품에 `.sheet-preview` 있고 프레임 번호가 바뀜, 획을 그으면 미리보기 반영(`preview follows edits`), 탭 9개 순서
- [ ] 구현 → `npm test` + `npm run test:e2e` 통과

### Task 3: 물건 세트 (쿼터뷰 13개)
- Files: `tools/iso-draw.mjs`(v0.1 생성기에서 공용 함수 분리), `tools/draw-thing-parts.mjs` → `src/parts/things-grids.js`, `src/parts/things.js`, `src/parts/index.js`(ALL_PARTS); test `tests/core/things.test.js`
- [ ] 실패 테스트: 13개 id·분류 'thing', 팔레트 안, 192 그림판 배치 시 안, 돌담·울타리 stretch step {24,−12}·1~6칸·기본 2
- [ ] 생성기·부품 → 통과 → `out/things-preview.png` 눈 확인

### Task 4: 초가집 세트 (쿼터뷰 4개)
- Files: `tools/draw-choga-parts.mjs` → `src/parts/choga-grids.js`, `src/parts/choga-house.js`; test `tests/core/choga-house.test.js`
- [ ] 실패 테스트: 4개 id·분류, 팔레트, 1~5칸 조립 시 지붕이 벽 위를 덮고 벽이 기단에 앉음, 그림판 안
- [ ] 생성기·부품 → 통과 → `out/choga-preview.png` 눈 확인

### Task 5: 음식 세트 (16×16 아이콘 10개)
- Files: `src/parts/food.js`(손 격자); test `tests/core/food.test.js`
- [ ] 실패 테스트: 10개, 16×16, place 'center', 팔레트, 1도트 여백(가장자리 비어 있음)
- [ ] 격자 → 통과 → `out/food-preview.png` 눈 확인

### Task 6: 의상 세트 (걷기 시트 9개)
- Files: `tools/draw-cloth-parts.mjs` → `src/parts/cloth-grids.js`, `src/parts/clothing.js`; test `tests/core/clothing.test.js`
- [ ] 실패 테스트: 9개(기본 몸 포함), 96×32, place 'origin', 팔레트, `cloth pixels stay inside their frame`(프레임 칸 밖 x 없음), 옷 픽셀은 몸 bbox ±2 안(합죽선 ±4), 프레임마다 몸 그림이 다름(걷기)
- [ ] 생성기·부품 → 통과 → `out/cloth-preview.png`(4배, 몸+옷 조합 3가지) 눈 확인

### Task 7: 마무리 — 버전·캐시·카드뉴스·README·최종 확인
- Files: `package.json`, `sw.js`(PRECACHE 새 파일), `src/ui/editor-screen.js`(APP_VERSION), `tools/cardnews/cardnews.js`(세트 상태·그림), README
- [ ] sw-precache 테스트가 새 파일을 요구 → PRECACHE 추가 → 통과
- [ ] 카드뉴스 다시 만들기(물건·음식·의상 그림은 실제 부품으로), README 부품 세트 표 갱신
- [ ] 전체 `npm test`, `npm run test:e2e` → 검토(새 눈) → 커밋·푸시(사전 승인)
