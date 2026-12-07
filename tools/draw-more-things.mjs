// v0.7.0 새 물건 18개의 놓는 그림(쿼터뷰)을 턴테이블 모형의 0번 장에서 잘라
// src/parts/more-things-grids.js(글자 격자)로 저장한다. 모형을 고치면 다시 실행한다.
// 실행: node tools/draw-more-things.mjs
import { renderTurntable } from '../src/core/turntable.js';
import { JOSEON_PALETTE } from '../src/core/palette.js';
import { pxToHex } from '../src/core/color.js';
import { GUARD_MODELS } from '../src/parts/models/guard.js';
import { FARM_MODELS } from '../src/parts/models/farm.js';
import { KITCHEN_MODELS } from '../src/parts/models/kitchen.js';
import { STUDY_MODELS } from '../src/parts/models/study.js';
import { CHAR, writeGridsModule } from './iso-draw.mjs';

const NAME = new Map(JOSEON_PALETTE.map((c) => [c.hex, c.name]));
const MODELS = { ...GUARD_MODELS, ...FARM_MODELS, ...KITCHEN_MODELS, ...STUDY_MODELS };

/** 0번 장을 칠한 곳만 잘라 글자 격자로. origin = 바닥 앞 모서리의 격자 좌표 */
function firstFrameGrid(model) {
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
      row += px ? CHAR[NAME.get(pxToHex(px))] : '.';
    }
    rows.push(row.replace(/\.+$/, ''));
  }
  return { origin: [t.origin.x - left, t.origin.y - top], rows };
}

const GRIDS = {};
for (const [id, model] of Object.entries(MODELS)) GRIDS[id] = { pixels: firstFrameGrid(model) };

writeGridsModule('src/parts/more-things-grids.js',
  '// 자동 생성 파일: node tools/draw-more-things.mjs\n'
  + '// 턴테이블 모형(src/parts/models/*.js)의 0번 장. 글자 하나 = 도트 하나, "." = 투명.\n'
  + '// origin = 세계 원점(물건 바닥 앞 모서리)의 격자 좌표.\n\n',
  GRIDS);
