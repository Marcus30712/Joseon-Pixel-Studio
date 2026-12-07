// 카드뉴스 5장: 주제는 '조선 도트 에셋'. 그림은 앱의 부품·팔레트로 직접 그린다 (README용 가로 1200×675)
// 앱에 아직 없는 세트(물건·의상·음식)는 그림을 지어내지 않고 '다음 세트'로만 표시한다.
import { createProject } from '../../src/core/project.js';
import { placePart, compositeLayers, moveLayer, nudgeVector } from '../../src/core/layers.js';
import { createRaster, trimRaster } from '../../src/core/raster.js';
import { JOSEON_PALETTE } from '../../src/core/palette.js';
import { GIWA_HOUSE_PARTS } from '../../src/parts/giwa-house.js';
import { rasterToCanvas } from '../../src/ui/raster-canvas.js';

const VERSION = '0.1.0';
const URL_TEXT = 'marcus30712.github.io/Joseon-Pixel-Studio';
const TOTAL = 5;
const parts = new Map(GIWA_HOUSE_PARTS.map((p) => [p.id, p]));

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

// 부품 세트(카테고리). now = 지금 앱에 있는 세트
const SETS = [
  { key: 'build', name: '건물', hanja: '家', now: '기와집 세트', next: '' },
  { key: 'thing', name: '물건', hanja: '物', now: '', next: '살림살이·소품' },
  { key: 'cloth', name: '의상', hanja: '衣', now: '', next: '한복·관모' },
  { key: 'food', name: '음식', hanja: '食', now: '', next: '떡·상차림' },
];

// ---- 1. 표지 ----
{
  const tiles = SETS.map((c) => `
    <div class="tile ${c.now ? 'now' : 'next'}">
      <span class="hanja">${c.hanja}</span>
      <div class="tile-art" data-slot="tile-${c.key}"></div>
      <div class="tile-foot"><strong>${c.name}</strong><span class="badge">${c.now ? '지금' : '다음 세트'}</span></div>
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
  slot(el, 'tile-build').append(pix(trimmed(house(2, 4)), 1.5)); // 2배 저장이라 장치 픽셀 3배 = 정수 배율
}

// ---- 2. 조선의 무엇이든 ----
{
  const rows = SETS.map((c) => `
    <div class="set ${c.now ? 'now' : 'next'}">
      <span class="hanja">${c.hanja}</span>
      <h3>${c.name}</h3>
      <p class="state">${c.now ? `지금 · ${c.now}` : '다음 세트'}</p>
      <p class="desc">${c.now ? '부품 9개 · 1~5칸' : c.next}</p>
    </div>`).join('');
  card(2, 'sets-card', `
    <p class="kicker">부품 세트</p>
    <h2>조선의 무엇이든, 도트로</h2>
    <p class="sub">건물부터 시작해 물건·의상·음식 세트가 차례로 이어져요.</p>
    <div class="sets">${rows}</div>
    <div class="mine"><b>세트가 나오기 전에도</b> 직접 그려서 <b>'내 부품'</b>으로 저장하면 몇 번이든 다시 찍어 쓸 수 있어요.</div>`);
}

// ---- 3. 첫 세트: 기와집 ----
{
  const full = house(3, 4);
  const box = trimRaster(full);
  const frame = (stage) => crop(house(3, stage), box.ox, box.oy, box.raster.w, box.raster.h);
  const el = card(3, 'assemble', `
    <p class="kicker">첫 번째 부품 세트 · 기와집</p>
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
          <div class="title">조선 팔레트 30색 — 기와 · 단청 · 오방색 · 목재 · 벽·한지 · 초가 · 돌</div>
          <div class="swatches">${swatches}</div>
        </div>
      </div>
    </div>`);
}

// ---- 5. Godot로 ----
{
  const el = card(5, 'godot', `
    <p class="kicker">내보내기</p>
    <h2>PNG 한 장이면 Godot로</h2>
    <div class="flow">
      <div class="box"><span class="n">STEP 1</span><h3>⋯ → PNG 내보내기</h3><p>배율 1배로 저장. 폰에서는 공유 창의 '이미지 저장'.</p></div>
      <div class="box"><span class="n">STEP 2</span><h3>투명 배경 그대로</h3><p>그림판 크기 그대로라 건물마다 기준점이 같아요. 흐림 없이 1·2·4·8배.</p></div>
      <div class="box"><span class="n">STEP 3</span><h3>Godot에서 Nearest</h3><p>텍스처 필터를 Nearest로 두면 도트가 또렷해요.</p></div>
      <div class="checker" data-slot="png"></div>
    </div>
    <div class="more"><div class="title">그리고</div><div class="badges">
      <span class="chip">홈 화면에 추가</span>
      <span class="chip">인터넷 없이 열림</span>
      <span class="chip">자동 저장</span>
      <span class="chip">작품 파일로 백업·이동</span>
    </div></div>`);
  slot(el, 'png').append(pix(trimmed(house(2, 4)), 2));
}

await document.fonts.ready;
await Promise.all([...document.images].map((img) => (img.complete ? null : new Promise((r) => { img.onload = r; img.onerror = r; }))));
window.__cardsReady = true;
