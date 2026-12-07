// v0.9.0 가축 10마리의 놓는 그림을 턴테이블 모형(src/parts/models/animals.js)의 0번 장에서 잘라
// src/parts/animals-grids.js(글자 격자)로 저장한다. 모형을 고치면 다시 실행한다.
// 실행: node tools/draw-animals.mjs
import { ANIMAL_MODELS } from '../src/parts/models/animals.js';
import { writeGridsModule } from './iso-draw.mjs';
import { firstFrameGrid } from './frame-grid.mjs';

const GRIDS = {};
for (const [id, model] of Object.entries(ANIMAL_MODELS)) GRIDS[id] = { pixels: firstFrameGrid(model) };

writeGridsModule('src/parts/animals-grids.js',
  '// 자동 생성 파일: node tools/draw-animals.mjs\n'
  + '// 턴테이블 모형(src/parts/models/animals.js)의 0번 장. 글자 하나 = 도트 하나, "." = 투명.\n'
  + '// origin = 세계 원점(바닥 앞 모서리)의 격자 좌표.\n\n',
  GRIDS);
