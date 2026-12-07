// 캐릭터 시트 동작 미리보기: 칸을 1초에 8장씩 넘겨 보여 준다. 누르면 멈춤·다시 재생.
// 타이머는 작품이 캐릭터 시트일 때만 돈다 (쿼터뷰·아이콘 작품에서는 쉬어서 전지를 아낀다).
import { sheetFrameRect } from '../core/project.js';
import { h } from './dom.js';
import { rasterToImageData } from './raster-canvas.js';

const FPS = 8;
const BOX = 96; // 미리보기 창의 긴 변 (CSS px)

/** 합성 그림에서 한 칸만 잘라 낸다 (그림판 전체를 캔버스로 바꾸지 않는다) */
function cropFrame(raster, r) {
  const data = new Uint32Array(r.w * r.h);
  const w = Math.max(0, Math.min(r.w, raster.w - r.x));
  for (let y = 0; y < r.h && y + r.y < raster.h; y++) {
    const from = (y + r.y) * raster.w + r.x;
    data.set(raster.data.subarray(from, from + w), y * r.w);
  }
  return { w: r.w, h: r.h, data };
}

export function createSheetPreview({ getProject, getComposite }) {
  const canvas = h('canvas', { class: 'sheet-preview', title: '동작 미리보기 (누르면 멈춤)', 'aria-label': '동작 미리보기' });
  let frame = 0;
  let paused = false;
  let timer = 0;

  function tick() {
    const p = getProject();
    if (p.sheet && !paused) frame = (frame + 1) % p.sheet.frames;
    draw();
  }

  function draw() {
    const p = getProject();
    canvas.hidden = !p.sheet;
    if (p.sheet && !timer) timer = setInterval(tick, 1000 / FPS);
    if (!p.sheet && timer) { clearInterval(timer); timer = 0; }
    canvas.dataset.running = String(!!timer);
    if (!p.sheet) return;
    const r = sheetFrameRect(p, frame % p.sheet.frames);
    if (canvas.width !== r.w || canvas.height !== r.h) {
      canvas.width = r.w;
      canvas.height = r.h;
      // 칸 비율 그대로, 정수 배율로 BOX 안에 맞춘다
      const scale = Math.max(1, Math.floor(Math.min(BOX / r.w, BOX / r.h)));
      canvas.style.width = `${r.w * scale}px`;
      canvas.style.height = `${r.h * scale}px`;
    }
    const g = canvas.getContext('2d');
    g.putImageData(rasterToImageData(cropFrame(getComposite(), r), g.createImageData(r.w, r.h)), 0, 0);
    canvas.dataset.frame = String(frame);
    canvas.dataset.paused = String(paused);
  }

  canvas.addEventListener('click', () => { paused = !paused; draw(); });
  draw();

  return {
    el: canvas,
    draw,
    dispose() { clearInterval(timer); timer = 0; },
  };
}
