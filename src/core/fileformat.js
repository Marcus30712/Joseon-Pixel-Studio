// 작품·부품 파일(JSON) 만들기와 읽기·검사
import { parseHex, pxToHex } from './color.js';
import { MIN_SIZE, MAX_SIZE, VIEWS, sheetFits } from './project.js';

export const APP_ID = 'JoseonPixelStudio';
export const FILE_VERSION = 1;

export const MSG_NOT_OURS = '이 앱의 파일이 아니에요';
export const MSG_VERSION = '지원하지 않는 파일 버전이에요';
export const MSG_SIZE = '그림판 크기가 8~256 범위를 벗어났어요';
export const MSG_LAYER = '층 데이터가 손상됐어요';
export const MSG_COLOR = '색 형식이 잘못됐어요';
export const MSG_PART = '부품 데이터가 손상됐어요';

const CATEGORIES = new Set(['roof', 'wall', 'opening', 'base', 'whole', 'thing', 'animal', 'food', 'cloth', 'etc', 'mine']);
const PLACES = new Set(['anchor', 'center', 'origin']);

export class FileFormatError extends Error {
  constructor(message) {
    super(message);
    this.name = 'FileFormatError';
  }
}

const fail = (msg) => { throw new FileFormatError(msg); };
const isInt = (v) => Number.isInteger(v);
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function encodeRaster(r) {
  return { w: r.w, h: r.h, data: Array.from(r.data, pxToHex) };
}

function decodeRaster(obj, msg) {
  if (!isObj(obj) || !isInt(obj.w) || !isInt(obj.h) || obj.w < 0 || obj.h < 0
    || !Array.isArray(obj.data) || obj.data.length !== obj.w * obj.h) fail(msg);
  const data = new Uint32Array(obj.w * obj.h);
  obj.data.forEach((c, i) => {
    if (c === '') return;
    if (typeof c !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(c)) fail(MSG_COLOR);
    data[i] = parseHex(c);
  });
  return { w: obj.w, h: obj.h, data };
}

const isPoint = (v) => isObj(v) && isInt(v.x) && isInt(v.y);

export function projectToFile(p) {
  return {
    app: APP_ID,
    type: 'project',
    version: FILE_VERSION,
    project: {
      id: p.id, name: p.name, width: p.width, height: p.height,
      anchor: { ...p.anchor }, activeLayerId: p.activeLayerId,
      view: p.view || 'iso', sheet: p.sheet ? { ...p.sheet } : null,
      createdAt: p.createdAt, updatedAt: p.updatedAt,
      layers: p.layers.map((l) => ({
        id: l.id, name: l.name, visible: l.visible, x: l.x, y: l.y,
        flipX: l.flipX, part: l.part ? { ...l.part } : null, edited: l.edited,
        pixels: encodeRaster(l.raster),
      })),
    },
  };
}

function partToEntry(part) {
  const e = { id: part.id, name: part.name, category: part.category, kind: part.kind, anchor: { ...part.anchor } };
  if (part.step) e.step = { ...part.step };
  if (part.place) e.place = part.place;
  if (part.kind === 'stretch') {
    Object.assign(e, {
      start: encodeRaster(part.start), middle: encodeRaster(part.middle), end: encodeRaster(part.end),
      middleAt: { ...part.middleAt }, endAt: { ...part.endAt },
      minSpans: part.minSpans, maxSpans: part.maxSpans, defaultSpans: part.defaultSpans,
    });
  } else {
    e.pixels = encodeRaster(part.pixels);
  }
  return e;
}

export function partsToFile(parts) {
  return { app: APP_ID, type: 'parts', version: FILE_VERSION, parts: parts.map(partToEntry) };
}

function readLayerPart(v) {
  if (v === null || v === undefined) return null;
  if (!isObj(v) || typeof v.partId !== 'string') fail(MSG_LAYER);
  if (v.spans === undefined) return { partId: v.partId };
  if (!isInt(v.spans) || !isInt(v.originX) || !isInt(v.originY) || !isInt(v.startW)) fail(MSG_LAYER);
  return { partId: v.partId, spans: v.spans, originX: v.originX, originY: v.originY, startW: v.startW };
}

function readProject(obj) {
  if (!isObj(obj)) fail(MSG_NOT_OURS);
  const { width, height } = obj;
  if (!isInt(width) || !isInt(height) || width < MIN_SIZE || width > MAX_SIZE
    || height < MIN_SIZE || height > MAX_SIZE) fail(MSG_SIZE);
  if (!Array.isArray(obj.layers) || obj.layers.length === 0) fail(MSG_LAYER);
  const ids = new Set();
  const layers = obj.layers.map((l) => {
    if (!isObj(l) || typeof l.id !== 'string' || ids.has(l.id) || !isInt(l.x) || !isInt(l.y)) fail(MSG_LAYER);
    ids.add(l.id);
    return {
      id: l.id,
      name: typeof l.name === 'string' && l.name ? l.name : '층',
      visible: l.visible !== false,
      x: l.x,
      y: l.y,
      raster: decodeRaster(l.pixels, MSG_LAYER),
      flipX: l.flipX === true,
      part: readLayerPart(l.part),
      edited: l.edited === true,
    };
  });
  const view = obj.view === undefined ? 'iso' : obj.view;
  if (!VIEWS.includes(view)) fail(MSG_LAYER);
  const sheet = obj.sheet === undefined || obj.sheet === null ? null
    : isObj(obj.sheet) ? { frameW: obj.sheet.frameW, frameH: obj.sheet.frameH, frames: obj.sheet.frames } : fail(MSG_LAYER);
  if (!sheetFits(sheet, width, height)) fail(MSG_LAYER);
  const anchor = isPoint(obj.anchor)
    ? { x: Math.min(width - 1, Math.max(0, obj.anchor.x)), y: Math.min(height - 1, Math.max(0, obj.anchor.y)) }
    : { x: Math.round(width * 0.3), y: Math.round(height * 0.85) };
  return {
    id: typeof obj.id === 'string' ? obj.id : '',
    name: typeof obj.name === 'string' && obj.name.trim() ? obj.name : '작품',
    width,
    height,
    anchor,
    layers,
    activeLayerId: ids.has(obj.activeLayerId) ? obj.activeLayerId : layers[0].id,
    view,
    sheet,
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : '',
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : '',
  };
}

function readPart(e) {
  if (!isObj(e) || typeof e.id !== 'string' || typeof e.name !== 'string'
    || !CATEGORIES.has(e.category) || !isPoint(e.anchor)) fail(MSG_PART);
  const part = { id: e.id, name: e.name, category: e.category, kind: e.kind, anchor: { ...e.anchor } };
  if (e.step !== undefined) {
    if (!isObj(e.step) || !isInt(e.step.dx) || !isInt(e.step.dy)) fail(MSG_PART);
    part.step = { dx: e.step.dx, dy: e.step.dy };
  }
  if (e.place !== undefined) {
    if (!PLACES.has(e.place)) fail(MSG_PART);
    part.place = e.place;
  }
  if (e.kind === 'fixed') {
    part.pixels = decodeRaster(e.pixels, MSG_PART);
  } else if (e.kind === 'stretch') {
    if (!part.step || !isPoint(e.middleAt) || !isPoint(e.endAt)
      || !isInt(e.minSpans) || !isInt(e.maxSpans) || !isInt(e.defaultSpans)
      || e.minSpans < 1 || e.maxSpans < e.minSpans
      || e.defaultSpans < e.minSpans || e.defaultSpans > e.maxSpans) fail(MSG_PART);
    Object.assign(part, {
      start: decodeRaster(e.start, MSG_PART), middle: decodeRaster(e.middle, MSG_PART), end: decodeRaster(e.end, MSG_PART),
      middleAt: { ...e.middleAt }, endAt: { ...e.endAt },
      minSpans: e.minSpans, maxSpans: e.maxSpans, defaultSpans: e.defaultSpans,
    });
  } else {
    fail(MSG_PART);
  }
  return part;
}

/** @returns {{type:'project', project} | {type:'parts', parts}} */
export function readFile(json) {
  let obj = json;
  if (typeof json === 'string') {
    try { obj = JSON.parse(json); } catch { fail(MSG_NOT_OURS); }
  }
  if (!isObj(obj) || obj.app !== APP_ID) fail(MSG_NOT_OURS);
  if (obj.version !== FILE_VERSION) fail(MSG_VERSION);
  if (obj.type === 'project') return { type: 'project', project: readProject(obj.project) };
  if (obj.type === 'parts') {
    if (!Array.isArray(obj.parts)) fail(MSG_PART);
    return { type: 'parts', parts: obj.parts.map(readPart) };
  }
  return fail(MSG_NOT_OURS);
}
