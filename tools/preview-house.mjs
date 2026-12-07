// 시작 부품으로 기와집·초가집·주막·대장간·정자를 조립해 out/에 PNG로 저장한다 (눈으로 확인용).
// 실행: node tools/preview-house.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { createProject, createLayer, insertLayer } from '../src/core/project.js';
import { placePart, flipLayer, moveLayer, compositeLayers, nudgeVector } from '../src/core/layers.js';
import { scaleToRgba } from '../src/core/exporter.js';
import { createRaster } from '../src/core/raster.js';
import { parseHex } from '../src/core/color.js';
import { ALL_PARTS } from '../src/parts/index.js';
import { encodePng } from './png.mjs';

const parts = new Map(ALL_PARTS.map((p) => [p.id, p]));
const RECIPES = {
  giwa: [['chimney'], ['base-stone', 3], ['wall-side'], ['wall-front', 3], ['window-ttisal', 0, 0], ['door-ttisal', 0, 1],
    ['window-ttisal', 0, 2], ['toenmaru', 3], ['giwa-roof-matbae', 3], ['daetdol', 0, 1]],
  choga: [['mud-base', 3], ['mud-wall-side'], ['mud-wall-front', 3], ['window-ttisal', 0, 0], ['door-ttisal', 0, 1],
    ['door-ttisal', 0, 2], ['choga-roof', 3], ['daetdol', 0, 1], ['jar-large']],
  // [부품, 칸 수, ↗ 칸 이동, [x, y] 도트 이동]
  jumak: [['mud-base', 2], ['mud-wall-side'], ['mud-wall-front', 2], ['door-ttisal', 0, 0], ['window-ttisal', 0, 1],
    ['toenmaru', 2], ['choga-roof', 2], ['gamasot', 0, 2, [-4, 8]], ['pyeongsang', 0, 0, [10, 22]], ['jar-large', 0, 0, [-10, 18]], ['jugi', 0, 0, [-22, 16]]],
  smithy: [['mud-base', 2], ['mud-wall-side'], ['inner-back-wall', 2], ['hwadeok', 0, 0, [-6, -8]], ['pulmu', 0, 0, [-16, -2]],
    ['moru', 0, 1, [-4, -2]], ['posts-open', 2], ['choga-roof', 2]],
  jeongja: [['jeongja-floor'], ['jeongja-posts'], ['samo-roof']],
  yangban: [['chimney'], ['base-stone', 3], ['wall-side'], ['wall-front', 3], ['window-ttisal', 0, 0], ['door-ttisal', 0, 1],
    ['window-ttisal', 0, 2], ['numaru', 3], ['giwa-roof-paljak', 3]],
  temple: [['base-stone', 3], ['wall-side'], ['wall-dancheong', 3], ['giwa-roof-paljak', 3]],
  walls: [['fortress-wall', 3, 0, [-40, -10]], ['wall-giwa-dam', 3, 0, [10, 30]], ['numaru', 2, 0, [-50, 30]]],
};
let n = 0;
const id = () => `L${++n}`;

function build({ flip, recipe }) {
  const p = createProject({ id: 'p', name: '미리보기', width: 192, height: 192, now: '', firstLayerId: id() });
  const layers = [];
  const add = (partId, spans, kan = 0, [ox, oy] = [0, 0]) => {
    const part = parts.get(partId);
    const layer = placePart(p, part, id(), spans || undefined);
    for (let i = 0; i < kan; i++) moveLayer(layer, ...nudgeVector(layer, part, 'ne'));
    moveLayer(layer, ox, oy);
    layers.push(layer);
    return layer;
  };
  for (const step of RECIPES[recipe]) add(...step);
  // 20×32 사람 실루엣 (비율 확인용)
  const person = createRaster(20, 32);
  const gray = parseHex('#808080');
  for (let y = 0; y < 32; y++) for (let x = 0; x < 20; x++) {
    const head = y < 8 && x >= 6 && x < 14;
    const body = y >= 8 && x >= 3 && x < 17;
    if (head || body) person.data[y * 20 + x] = gray;
  }
  insertLayer(p, createLayer({ id: id(), name: '사람', raster: person, x: p.anchor.x + 22, y: p.anchor.y - 18 }));
  if (flip) {
    for (const layer of p.layers) {
      flipLayer(layer);
      // 그림판 가운데를 기준으로 좌우 대칭 위치로 옮긴다
      layer.x = p.width - (layer.x + layer.raster.w);
      if (layer.part && layer.part.originX != null) {
        layer.part.originX = p.width - 1 - layer.part.originX;
      }
    }
  }
  return compositeLayers(p);
}

mkdirSync(new URL('../out/', import.meta.url), { recursive: true });
for (const [file, flip, recipe] of [['giwa-3kan-4x.png', false, 'giwa'], ['giwa-3kan-flipped-4x.png', true, 'giwa'], ['choga-3kan-4x.png', false, 'choga'],
  ['jumak-4x.png', false, 'jumak'], ['smithy-4x.png', false, 'smithy'], ['jeongja-4x.png', false, 'jeongja'],
  ['yangban-4x.png', false, 'yangban'], ['temple-4x.png', false, 'temple'], ['walls-4x.png', false, 'walls']]) {
  const png = encodePng(scaleToRgba(build({ flip, recipe }), 4));
  writeFileSync(new URL(`../out/${file}`, import.meta.url), png);
  console.log(`out/${file}`);
}
