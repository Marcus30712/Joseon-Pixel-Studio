// v0.7.0 새 물건 18개의 놓는 그림(쿼터뷰)을 턴테이블 모형의 0번 장에서 잘라
// src/parts/more-things-grids.js(글자 격자)로 저장한다. 모형을 고치면 다시 실행한다.
// 실행: node tools/draw-more-things.mjs
import { GUARD_MODELS } from '../src/parts/models/guard.js';
import { FARM_MODELS } from '../src/parts/models/farm.js';
import { KITCHEN_MODELS } from '../src/parts/models/kitchen.js';
import { STUDY_MODELS } from '../src/parts/models/study.js';
import { writeGridsModule } from './iso-draw.mjs';
import { firstFrameGrid } from './frame-grid.mjs';

const MODELS = { ...GUARD_MODELS, ...FARM_MODELS, ...KITCHEN_MODELS, ...STUDY_MODELS };

const GRIDS = {};
for (const [id, model] of Object.entries(MODELS)) GRIDS[id] = { pixels: firstFrameGrid(model) };

writeGridsModule('src/parts/more-things-grids.js',
  '// 자동 생성 파일: node tools/draw-more-things.mjs\n'
  + '// 턴테이블 모형(src/parts/models/*.js)의 0번 장. 글자 하나 = 도트 하나, "." = 투명.\n'
  + '// origin = 세계 원점(물건 바닥 앞 모서리)의 격자 좌표.\n\n',
  GRIDS);
