// 카드뉴스 5장: 주제는 '조선 도트 에셋'. 그림은 앱의 부품·팔레트로 직접 그린다 (README용 가로 1200×675)
// 카드에 나오는 도트 그림은 모두 앱에 들어 있는 실제 부품이다 (지어낸 그림 없음).
import { createProject } from '../../src/core/project.js';
import { placePart, compositeLayers, moveLayer, nudgeVector } from '../../src/core/layers.js';
import { createRaster, trimRaster, stampRaster } from '../../src/core/raster.js';
import { renderPart } from '../../src/core/stretch.js';
import { JOSEON_PALETTE, PALETTE_GROUPS } from '../../src/core/palette.js';
import { ALL_PARTS } from '../../src/parts/index.js';
import { SHEET } from '../../src/parts/clothing.js';
import { rasterToCanvas } from '../../src/ui/raster-canvas.js';

const VERSION = '0.10.0';
const URL_TEXT = 'marcus30712.github.io/Joseon-Pixel-Studio';
const TOTAL = 5;
const parts = new Map(ALL_PARTS.map((p) => [p.id, p]));
const count = (pred) => ALL_PARTS.filter(pred).length;

/** 초가집 한 채 */
function choga(spans) {
  let n = 0;
  const p = createProject({ id: 'c', name: '', width: 256, height: 256, now: '', firstLayerId: 'L0' });
  const add = (id, s, kan = 0) => {
    const part = parts.get(id);
    const layer = placePart(p, part, `L${++n}`, s);
    for (let i = 0; i < kan; i++) moveLayer(layer, ...nudgeVector(layer, part, 'ne'));
  };
  add('mud-base', spans); add('mud-wall-side'); add('mud-wall-front', spans);
  for (let k = 0; k < spans; k++) add(k === 0 ? 'window-ttisal' : 'door-ttisal', undefined, k);
  add('choga-roof', spans);
  return trimRaster(compositeLayers(p)).raster;
}

/** 부품 그림들을 바닥선에 맞춰 가로로 늘어놓는다 */
function row(rasters, gap = 3) {
  const w = rasters.reduce((s, r) => s + r.w, 0) + gap * (rasters.length - 1);
  const h = Math.max(...rasters.map((r) => r.h));
  const out = createRaster(w, h);
  let x = 0;
  for (const r of rasters) { stampRaster(out, r, x, h - r.h); x += r.w + gap; }
  return out;
}
const partArt = (id) => trimRaster(renderPart(parts.get(id)).raster).raster;
/** 옷 부품을 겹친 걷기 시트 한 장, 또는 그중 한 칸 */
function outfit(ids, frame = null) {
  const sheet = createRaster(SHEET.frameW * SHEET.frames, SHEET.frameH);
  for (const id of ids) stampRaster(sheet, parts.get(id).pixels, 0, 0);
  if (frame === null) return sheet;
  return trimRaster(crop(sheet, frame * SHEET.frameW, 0, SHEET.frameW, SHEET.frameH)).raster;
}
const FARMER = ['body-base', 'farmer-clothes', 'head-towel'];
const SEONBI = ['body-base', 'seonbi-dopo', 'gat', 'hapjukseon'];
const LADY = ['body-base', 'chima-jeogori'];

/** 기와집을 단계별로 조립한다. stage 1 기단, 2 벽, 3 문·창·툇마루, 4 지붕 */
function house(spans, stage = 4, extras = false) {
  let n = 0;
  const p = createProject({ id: 'c', name: '', width: 256, height: 256, now: '', firstLayerId: 'L0' });
  const add = (id, s, kan = 0) => {
    const part = parts.get(id);
    const layer = placePart(p, part, `L${++n}`, s);
    for (let i = 0; i < kan; i++) moveLayer(layer, ...nudgeVector(layer, part, 'ne'));
  };
  if (extras) add('chimney');
  if (stage >= 1) add('base-stone', spans);
  if (stage >= 2) { add('wall-side'); add('wall-front', spans); }
  if (stage >= 3) {
    const doorKan = Math.floor(spans / 2);
    for (let k = 0; k < spans; k++) add(k === doorKan ? 'door-ttisal' : 'window-ttisal', undefined, k);
    add('toenmaru', spans);
  }
  if (stage >= 4) add('giwa-roof-matbae', spans);
  if (extras) add('daetdol', undefined, Math.floor(spans / 2));
  return compositeLayers(p);
}

function crop(r, x, y, w, h) {
  const out = createRaster(w, h);
  for (let yy = 0; yy < h; yy++) {
    for (let xx = 0; xx < w; xx++) {
      const sx = x + xx;
      const sy = y + yy;
      if (sx >= 0 && sy >= 0 && sx < r.w && sy < r.h) out.data[yy * w + xx] = r.data[sy * r.w + sx];
    }
  }
  return out;
}

function pix(raster, scale) {
  const c = rasterToCanvas(raster);
  c.className = 'pix';
  c.style.width = `${raster.w * scale}px`;
  c.style.height = `${raster.h * scale}px`;
  return c;
}

const trimmed = (r) => trimRaster(r).raster;

function card(n, cls, html) {
  const el = document.createElement('section');
  el.className = `card ${cls}`;
  el.dataset.card = String(n);
  el.innerHTML = `<div class="page">${String(n).padStart(2, '0')} / ${String(TOTAL).padStart(2, '0')}</div>${html}`;
  document.getElementById('cards').append(el);
  return el;
}
const slot = (el, name) => el.querySelector(`[data-slot="${name}"]`);

// 부품 세트(카테고리). 네 세트 모두 앱에 있다.
const BUILD_COUNT = count((p) => ['roof', 'wall', 'opening', 'base', 'whole'].includes(p.category)) + count((p) => ['chimney', 'daetdol'].includes(p.id));
const SETS = [
  { key: 'build', name: '건물', hanja: '家', now: '양반집·절·성', desc: `부품 ${BUILD_COUNT}개<br>집·절·성문·물레방앗간` },
  { key: 'thing', name: '물건·가축', hanja: '物', now: '가축 10마리', desc: `부품 ${count((p) => ['thing', 'animal'].includes(p.category))}개<br>빙 도는 GIF도 돼요` },
  { key: 'cloth', name: '의상', hanja: '衣', now: '걷기·휘두르기', desc: `부품 ${count((p) => p.category === 'cloth')}개 (앞·뒤)<br>옷·갓·합죽선 겹쳐 입기` },
  { key: 'food', name: '음식', hanja: '食', now: '16×16 아이콘', desc: `부품 ${count((p) => p.category === 'food')}개<br>떡·국밥·상차림` },
];
const SET_ART = {
  // [커버 타일 그림, 배율] · [세트 카드 그림, 배율]  (2배 저장이라 배율 ×2 = 장치 픽셀, 정수로 맞춘다)
  build: () => [[trimmed(house(2, 4)), 1.5], [partArt('sosuldaemun'), 1.5]],
  thing: () => [[row([partArt('well'), partArt('jar-large'), partArt('jar-small')]), 2], [row([partArt('jangseung'), partArt('hwangso'), partArt('dak')]), 2]],
  cloth: () => [[row([outfit(FARMER, 0), outfit(SEONBI, 0), outfit(LADY, 0)], 4), 2.5], [outfit(FARMER), 2]],
  food: () => [[grid(['sirutteok', 'songpyeon', 'yakgwa', 'gukbap', 'makgeolli', 'soban'], 3), 3], [grid(['cabbage', 'radish', 'chili', 'rice-sack', 'soban'], 5), 2]],
};
/** 음식 아이콘을 cols칸씩 줄지어 */
function grid(ids, cols) {
  const gap = 2;
  const rows = Math.ceil(ids.length / cols);
  const out = createRaster(cols * 16 + (cols - 1) * gap, rows * 16 + (rows - 1) * gap);
  ids.forEach((id, i) => stampRaster(out, parts.get(id).pixels, (i % cols) * (16 + gap), Math.floor(i / cols) * (16 + gap)));
  return out;
}

// ---- 1. 표지 ----
{
  const tiles = SETS.map((c) => `
    <div class="tile now">
      <span class="hanja">${c.hanja}</span>
      <div class="tile-art" data-slot="tile-${c.key}"></div>
      <div class="tile-foot"><strong>${c.name}</strong><span class="badge">지금</span></div>
    </div>`).join('');
  const el = card(1, 'cover', `
    <div>
      <p class="kicker">v${VERSION} · 설치 없는 웹앱</p>
      <h1>조선 픽셀<br>스튜디오</h1>
      <p class="tagline">폰으로 만드는 조선 도트 에셋</p>
      <div class="steps">
        <span class="chip"><b>1</b>부품 조립</span>
        <span class="chip"><b>2</b>연필로 다듬기</span>
        <span class="chip"><b>3</b>PNG로 게임에</span>
      </div>
    </div>
    <div class="tiles">${tiles}</div>
    <p class="url">폰에서 열기 · <strong>${URL_TEXT}</strong></p>`);
  for (const c of SETS) { const [[art, scale]] = SET_ART[c.key](); slot(el, `tile-${c.key}`).append(pix(art, scale)); }
}

// ---- 2. 조선의 무엇이든 ----
{
  const rows = SETS.map((c) => `
    <div class="set now">
      <span class="hanja">${c.hanja}</span>
      <h3>${c.name}</h3>
      <p class="state">지금 · ${c.now}</p>
      <div class="set-art" data-slot="set-${c.key}"></div>
      <p class="desc">${c.desc}</p>
    </div>`).join('');
  const el = card(2, 'sets-card', `
    <p class="kicker">부품 세트</p>
    <h2>조선의 무엇이든, 도트로</h2>
    <p class="sub">건물·물건·의상·음식, 네 세트를 지금 바로 쓸 수 있어요.</p>
    <div class="sets">${rows}</div>
    <div class="mine">세트에 없는 것은 직접 그려서 <b>'내 부품'</b>으로 저장하면 몇 번이든 다시 찍어 써요.</div>`);
  for (const c of SETS) { const [, [art, scale]] = SET_ART[c.key](); slot(el, `set-${c.key}`).append(pix(art, scale)); }
}

// ---- 3. 첫 세트: 기와집 ----
{
  const full = house(3, 4);
  const box = trimRaster(full);
  const frame = (stage) => crop(house(3, stage), box.ox, box.oy, box.raster.w, box.raster.h);
  const el = card(3, 'assemble', `
    <p class="kicker">건물 세트 · 기와집 (초가집도 같은 순서)</p>
    <h2>부품을 탭하면, 집이 지어져요</h2>
    <p class="sub">기준점에 맞춰 놓여서 순서대로 탭하면 맞물려요. 지붕·벽·기단·툇마루는 1~5칸으로 늘어나요.</p>
    <div class="steps4">
      <div class="step"><div class="frame" data-slot="s1"></div><div class="cap"><b>1</b>돌 기단</div></div>
      <div class="arrow">→</div>
      <div class="step"><div class="frame" data-slot="s2"></div><div class="cap"><b>2</b>기둥·회벽</div></div>
      <div class="arrow">→</div>
      <div class="step"><div class="frame" data-slot="s3"></div><div class="cap"><b>3</b>문·창·툇마루</div></div>
      <div class="arrow">→</div>
      <div class="step"><div class="frame" data-slot="s4"></div><div class="cap"><b>4</b>맞배 기와지붕</div></div>
    </div>`);
  for (let s = 1; s <= 4; s++) slot(el, `s${s}`).append(pix(frame(s), 2));
}

// ---- 4. 폰에서 다듬기 ----
{
  const swatches = JOSEON_PALETTE.map((c) => `<i style="background:${c.hex}" title="${c.name}"></i>`).join('');
  card(4, 'edit-card', `
    <div class="edit">
      <div class="phone"><img src="../../out/cardnews-editor.png" alt=""></div>
      <div>
        <p class="kicker">다듬기</p>
        <h2>폰에서 바로 다듬어요</h2>
        <ul class="tools-list">
          <li>연필 · 지우개 · 채우기<span>붓 크기 1·2·3</span></li>
          <li>스포이드<span>보이는 색을 그대로 집기</span></li>
          <li>직선 · 쿼터뷰 자석<span>2:1 각도에 딱 붙어요</span></li>
          <li>두 손가락 확대·이동<span>확대 중엔 칠해지지 않아요</span></li>
          <li>층 · 좌우 뒤집기<span>반대 방향 집도 한 번에</span></li>
          <li>실행 취소 50단계<span>내 부품으로 저장도 돼요</span></li>
        </ul>
        <div class="palette">
          <div class="title">조선 팔레트 ${JOSEON_PALETTE.length}색 — ${PALETTE_GROUPS.join(' · ')}</div>
          <div class="swatches">${swatches}</div>
        </div>
      </div>
    </div>`);
}

// ---- 5. 내보내기 ----
{
  const el = card(5, 'godot', `
    <p class="kicker">내보내기</p>
    <h2>PNG 한 장이면 게임으로</h2>
    <div class="flow">
      <div class="box"><span class="n">STEP 1</span><h3>⋯ → PNG 내보내기</h3><p>배율 1배로 저장. 폰에서는 공유 창의 '이미지 저장'.</p></div>
      <div class="box"><span class="n">STEP 2</span><h3>투명 배경 그대로</h3><p>그림판 크기 그대로라 기준점이 같아요. 걷기 시트는 가로 4칸으로 잘라 써요.</p></div>
      <div class="box"><span class="n">STEP 3</span><h3>엔진에서 Nearest</h3><p>Godot 같은 게임 엔진의 텍스처 필터를 Nearest로 두면 도트가 또렷해요.</p></div>
      <div class="checker" data-slot="png"></div>
    </div>
    <div class="more"><div class="title">그리고</div><div class="badges">
      <span class="chip">홈 화면에 추가</span>
      <span class="chip">인터넷 없이 열림</span>
      <span class="chip">자동 저장</span>
      <span class="chip">작품 파일로 백업·이동</span>
      <span class="chip">캐릭터 시트 → GIF</span>
    </div></div>`);
  slot(el, 'png').append(pix(trimmed(house(2, 4)), 2));
}

await document.fonts.ready;
await Promise.all([...document.images].map((img) => (img.complete ? null : new Promise((r) => { img.onload = r; img.onerror = r; }))));
window.__cardsReady = true;
