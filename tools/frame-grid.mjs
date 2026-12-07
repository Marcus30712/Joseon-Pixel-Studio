// 턴테이블 모형의 0번 장을 칠한 곳만 잘라 글자 격자로 만든다 (놓는 그림 = 돌리기 첫 장).
// draw-more-things / draw-more-buildings / draw-animals가 같이 쓴다.
import { renderTurntable } from '../src/core/turntable.js';
import { JOSEON_PALETTE } from '../src/core/palette.js';
import { pxToHex } from '../src/core/color.js';
import { CHAR } from './iso-draw.mjs';

const NAME = new Map(JOSEON_PALETTE.map((c) => [c.hex, c.name]));

/** @returns {{ origin: [x, y], rows: string[] }} origin = 세계 원점(바닥 앞 모서리)의 격자 좌표 */
export function firstFrameGrid(model) {
  const t = renderTurntable((m) => model.build(m), { center: model.center });
  const f = t.frames[0];
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
    if (!f.data[y * f.w + x]) continue;
    left = Math.min(left, x); right = Math.max(right, x);
    top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  const rows = [];
  for (let y = top; y <= bottom; y++) {
    let row = '';
    for (let x = left; x <= right; x++) {
      const px = f.data[y * f.w + x];
      if (!px) { row += '.'; continue; }
      const ch = CHAR[NAME.get(pxToHex(px))];
      if (!ch) throw new Error(`글자가 없는 색: ${pxToHex(px)}`);
      row += ch;
    }
    rows.push(row.replace(/\.+$/, ''));
  }
  return { origin: [t.origin.x - left, t.origin.y - top], rows };
}
