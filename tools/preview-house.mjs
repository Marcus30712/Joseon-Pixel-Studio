// 시작 부품으로 3칸 기와집을 조립해 out/에 PNG로 저장한다 (눈으로 확인용).
// 실행: node tools/preview-house.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { createProject, createLayer, insertLayer } from '../src/core/project.js';
import { placePart, flipLayer, moveLayer, compositeLayers, nudgeVector } from '../src/core/layers.js';
import { scaleToRgba } from '../src/core/exporter.js';
import { createRaster } from '../src/core/raster.js';
import { parseHex } from '../src/core/color.js';
import { GIWA_HOUSE_PARTS } from '../src/parts/giwa-house.js';
import { encodePng } from './png.mjs';

const parts = new Map(GIWA_HOUSE_PARTS.map((p) => [p.id, p]));
let n = 0;
const id = () => `L${++n}`;

function build({ flip }) {
  const p = createProject({ id: 'p', name: '미리보기', width: 192, height: 192, now: '', firstLayerId: id() });
  const layers = [];
  const add = (partId, spans, kan = 0) => {
    const part = parts.get(partId);
    const layer = placePart(p, part, id(), spans);
    for (let i = 0; i < kan; i++) moveLayer(layer, ...nudgeVector(layer, part, 'ne'));
    layers.push(layer);
    return layer;
  };
  add('chimney');
  add('base-stone', 3);
  add('wall-side');
  add('wall-front', 3);
  add('window-ttisal', 0, 0);
  add('door-ttisal', 0, 1);
  add('window-ttisal', 0, 2);
  add('toenmaru', 3);
  add('giwa-roof-matbae', 3);
  add('daetdol', 0, 1);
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
for (const [file, flip] of [['giwa-3kan-4x.png', false], ['giwa-3kan-flipped-4x.png', true]]) {
  const png = encodePng(scaleToRgba(build({ flip }), 4));
  writeFileSync(new URL(`../out/${file}`, import.meta.url), png);
  console.log(`out/${file}`);
}
