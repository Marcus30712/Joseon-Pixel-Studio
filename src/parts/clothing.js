// 의상 세트: 캐릭터 시트(24×32 칸 4개 = 96×32, 걷기·휘두르기). 그림은 cloth-grids.js (node tools/draw-cloth-parts.mjs).
// 기본 몸 위에 옷·모자·합죽선 층을 겹친다. 모두 시트 (0,0)에 놓여 프레임이 맞는다. 앞모습·뒷모습 짝.
import { rasterFromGrid } from '../core/raster.js';
import { KEY, GRIDS } from './cloth-grids.js';

export const SHEET = { frameW: 24, frameH: 32, frames: 4 };

const NAMES = {
  'body-base': '기본 몸', 'farmer-clothes': '농부 바지저고리', 'head-towel': '머릿수건', 'seonbi-dopo': '선비 도포',
  gat: '갓', 'chima-jeogori': '치마저고리', paeraengi: '패랭이', satgat: '삿갓', hapjukseon: '합죽선',
};
const WIDTH = SHEET.frameW * SHEET.frames;

const sheetPart = (id, name, action, facing) => ({
  id, name, category: 'cloth', kind: 'fixed', place: 'origin', frames: SHEET.frames, action, facing,
  anchor: { x: 0, y: 0 },
  pixels: rasterFromGrid(GRIDS[id].pixels.rows.map((r) => r.padEnd(WIDTH, '.')), KEY),
});
const set = (suffix, tag, action, facing) =>
  Object.entries(NAMES).map(([id, name]) => sheetPart(`${id}${suffix}`, `${name}${tag}`, action, facing));

/** 걷기 앞모습: 오른쪽 아래로 걷는다 (좌우 뒤집으면 왼쪽 아래) */
export const CLOTH_PARTS = set('', '', 'walk', 'front');

/** 걷기 뒷모습: 오른쪽 위로 걸어가는 등 (좌우 뒤집으면 왼쪽 위). id 뒤에 -back */
export const CLOTH_BACK_PARTS = set('-back', ' (뒤)', 'walk', 'back');

/** 합죽선 휘두르기 앞·뒷모습. id 뒤에 -swing, -swing-back */
export const CLOTH_SWING_PARTS = set('-swing', ' (휘두르기)', 'swing', 'front');
export const CLOTH_SWING_BACK_PARTS = set('-swing-back', ' (휘두르기·뒤)', 'swing', 'back');

/** 의상 탭 고르기: 동작(walk|swing) × 방향(front|back) */
export function inClothView(part, { action, facing }) {
  return part.category === 'cloth' && part.action === action && part.facing === facing;
}
