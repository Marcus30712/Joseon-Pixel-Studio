// 걷기 시트 미리보기: 칸을 1초에 8장씩 넘겨 보여 준다. 누르면 멈춤·다시 재생.
import { sheetFrameRect } from '../core/project.js';
import { h } from './dom.js';
import { rasterToCanvas } from './raster-canvas.js';

const FPS = 8;
const BOX = 96; // 미리보기 창의 긴 변 (CSS px)

export function createSheetPreview({ getProject, getComposite }) {
  const canvas = h('canvas', { class: 'sheet-preview', title: '걷기 미리보기 (누르면 멈춤)', 'aria-label': '걷기 미리보기' });
  let frame = 0;
  let paused = false;

  function draw() {
    const p = getProject();
    canvas.hidden = !p.sheet;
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
    g.clearRect(0, 0, r.w, r.h);
    g.drawImage(rasterToCanvas(getComposite()), r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    canvas.dataset.frame = String(frame);
    canvas.dataset.paused = String(paused);
  }

  const timer = setInterval(() => {
    const p = getProject();
    if (p.sheet && !paused) frame = (frame + 1) % p.sheet.frames;
    draw();
  }, 1000 / FPS);

  canvas.addEventListener('click', () => { paused = !paused; draw(); });
  draw();

  return {
    el: canvas,
    draw,
    dispose() { clearInterval(timer); },
  };
}
