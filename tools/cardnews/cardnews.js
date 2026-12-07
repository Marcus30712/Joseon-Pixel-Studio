// 카드뉴스 5장: 앱의 부품·팔레트로 그림을 직접 그린다 (README용 가로 1200×675)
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

// ---- 1. 표지 ----
{
  const el = card(1, 'cover', `
    <div>
      <p class="kicker">v${VERSION} · 설치 없는 웹앱</p>
      <h1>조선 픽셀<br>스튜디오</h1>
      <p class="tagline">폰으로 짓는 조선 기와집 도트</p>
      <div class="steps">
        <span class="chip"><b>1</b>부품을 찍어 조립</span>
        <span class="chip"><b>2</b>연필로 다듬기</span>
        <span class="chip"><b>3</b>PNG로 게임에</span>
      </div>
    </div>
    <div class="art" data-slot="art"></div>
    <p class="url">폰에서 열기 · <strong>${URL_TEXT}</strong></p>`);
  slot(el, 'art').append(pix(trimmed(house(3, 4, true)), 4));
}

// ---- 2. 단계별 조립 ----
{
  const full = house(3, 4);
  const box = trimRaster(full);
  const frame = (stage) => crop(house(3, stage), box.ox, box.oy, box.raster.w, box.raster.h);
  const el = card(2, 'assemble', `
    <p class="kicker">부품 조립</p>
    <h2>부품을 탭하면, 집이 지어져요</h2>
    <p class="sub">기준점에 맞춰 놓이니까 순서대로 탭만 하면 맞물려요. 문·창은 ↗ 버튼으로 한 칸씩 옮겨요.</p>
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

// ---- 3. 칸 수 ----
{
  const el = card(3, 'span-card', `
    <p class="kicker">칸 수 바꾸기</p>
    <h2>칸 수만 바꾸면 길어져요</h2>
    <p class="sub">지붕·벽·기단·툇마루가 1칸부터 5칸까지 함께 늘어나요. 다듬은 뒤 바꿀 땐 먼저 물어봐요.</p>
    <div class="spans">
      <div class="item"><div data-slot="k1"></div><div class="label">1칸</div></div>
      <div class="item"><div data-slot="k3"></div><div class="label">3칸 · 기본</div></div>
      <div class="item"><div data-slot="k5"></div><div class="label">5칸</div></div>
    </div>`);
  for (const k of [1, 3, 5]) slot(el, `k${k}`).append(pix(trimmed(house(k, 4)), 2));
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
