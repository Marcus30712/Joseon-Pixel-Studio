// 의상 세트: 걷기 시트(24×32 칸 4개 = 96×32). 그림은 cloth-grids.js (node tools/draw-cloth-parts.mjs).
// 기본 몸 위에 옷·모자·합죽선 층을 겹친다. 모두 시트 (0,0)에 놓여 프레임이 맞는다. 앞모습·뒷모습 짝.
import { rasterFromGrid } from '../core/raster.js';
import { KEY, GRIDS } from './cloth-grids.js';

export const SHEET = { frameW: 24, frameH: 32, frames: 4 };

const NAMES = {
  'body-base': '기본 몸', 'farmer-clothes': '농부 바지저고리', 'head-towel': '머릿수건', 'seonbi-dopo': '선비 도포',
  gat: '갓', 'chima-jeogori': '치마저고리', paeraengi: '패랭이', satgat: '삿갓', hapjukseon: '합죽선',
};
const WIDTH = SHEET.frameW * SHEET.frames;

const sheetPart = (id, name) => ({
  id, name, category: 'cloth', kind: 'fixed', place: 'origin', frames: SHEET.frames,
  anchor: { x: 0, y: 0 },
  pixels: rasterFromGrid(GRIDS[id].pixels.rows.map((r) => r.padEnd(WIDTH, '.')), KEY),
});

/** 앞모습: 오른쪽 아래로 걷는다 (좌우 뒤집으면 왼쪽 아래) */
export const CLOTH_PARTS = Object.entries(NAMES).map(([id, name]) => sheetPart(id, name));

/** 뒷모습: 오른쪽 위로 걸어가는 등 (좌우 뒤집으면 왼쪽 위). id 뒤에 -back */
export const CLOTH_BACK_PARTS = Object.entries(NAMES).map(([id, name]) => sheetPart(`${id}-back`, `${name} (뒤)`));
