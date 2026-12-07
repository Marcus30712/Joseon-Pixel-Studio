// 그림판 화면 그리기: 합성 결과를 1배 캔버스에 두고 정수 배율로 확대해 그린다.
import { fitZoom, centerView, screenToCanvas } from '../core/viewport.js';
import { brushCells } from '../core/raster.js';
import { pxToHex } from '../core/color.js';
import { rasterToImageData } from './raster-canvas.js';

const BG = '#14161c';
const CHECK_A = '#262a35';
const CHECK_B = '#30353f';

export function createCanvasView(canvas, { getProject, getComposite, getOverlay }) {
  const ctx = canvas.getContext('2d');
  const off = document.createElement('canvas');
  const offCtx = off.getContext('2d');
  let image = null;
  let view = { zoom: 1, ox: 0, oy: 0 };
  let fitted = false;
  let pixelsDirty = true;
  let raf = 0;
  let checker = null;
  let checkerZoom = 0;
  const opts = { grid: true, guide: true };

  const dpr = () => window.devicePixelRatio || 1;

  function fit() {
    const p = getProject();
    view = centerView(canvas.width, canvas.height, p.width, p.height, fitZoom(canvas.width, canvas.height, p.width, p.height));
    fitted = true;
    request();
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width * dpr()));
    const hgt = Math.max(1, Math.round(r.height * dpr()));
    if (canvas.width !== w || canvas.height !== hgt) {
      canvas.width = w;
      canvas.height = hgt;
      if (!fitted) fit();
    }
    if (!fitted) fit();
    renderNow();
  }

  function request() {
    if (raf) return;
    raf = requestAnimationFrame(() => { raf = 0; renderNow(); });
  }

  function checkerPattern(tile) {
    if (checker && checkerZoom === tile) return checker;
    const c = document.createElement('canvas');
    c.width = tile * 2; c.height = tile * 2;
    const g = c.getContext('2d');
    g.fillStyle = CHECK_A; g.fillRect(0, 0, tile * 2, tile * 2);
    g.fillStyle = CHECK_B; g.fillRect(tile, 0, tile, tile); g.fillRect(0, tile, tile, tile);
    checker = ctx.createPattern(c, 'repeat');
    checkerZoom = tile;
    return checker;
  }

  function updatePixels() {
    const raster = getComposite();
    if (off.width !== raster.w || off.height !== raster.h || !image) {
      off.width = raster.w; off.height = raster.h;
      image = offCtx.createImageData(raster.w, raster.h);
    }
    rasterToImageData(raster, image);
    offCtx.putImageData(image, 0, 0);
    pixelsDirty = false;
  }

  function renderNow() {
    const p = getProject();
    if (pixelsDirty || off.width !== p.width || off.height !== p.height) updatePixels();
    const { zoom, ox, oy } = view;
    const W = p.width * zoom;
    const H = p.height * zoom;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 투명 체크무늬
    const tile = Math.max(4, Math.round(8 * dpr()));
    ctx.save();
    ctx.translate(ox, oy);
    ctx.fillStyle = checkerPattern(tile);
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    ctx.drawImage(off, ox, oy, W, H);

    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, oy, W, H);
    ctx.clip();

    // 도트 격자
    if (opts.grid && zoom >= 6) {
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      const x0 = Math.max(0, Math.floor(-ox / zoom));
      const x1 = Math.min(p.width, Math.ceil((canvas.width - ox) / zoom));
      const y0 = Math.max(0, Math.floor(-oy / zoom));
      const y1 = Math.min(p.height, Math.ceil((canvas.height - oy) / zoom));
      for (let x = x0; x <= x1; x++) { ctx.moveTo(ox + x * zoom + 0.5, oy); ctx.lineTo(ox + x * zoom + 0.5, oy + H); }
      for (let y = y0; y <= y1; y++) { ctx.moveTo(ox, oy + y * zoom + 0.5); ctx.lineTo(ox + W, oy + y * zoom + 0.5); }
      ctx.stroke();
    }

    // 시트 칸 경계선
    if (p.sheet) {
      ctx.strokeStyle = 'rgba(255,210,120,0.55)';
      ctx.lineWidth = Math.max(1, Math.round(dpr()));
      ctx.beginPath();
      for (let i = 1; i < p.sheet.frames; i++) {
        const x = Math.round(ox + i * p.sheet.frameW * zoom) + 0.5;
        ctx.moveTo(x, oy); ctx.lineTo(x, oy + H);
      }
      ctx.stroke();
    }

    // 2:1 쿼터뷰 보조선 (기준점을 지나고 12도트 간격)
    if (opts.guide) {
      const a = p.anchor;
      const ax = ox + (a.x + 0.5) * zoom;
      const ay = oy + (a.y + 0.5) * zoom;
      const span = p.width + p.height;
      for (const dir of [-0.5, 0.5]) {
        for (let k = -Math.ceil(span / 12); k <= Math.ceil(span / 12); k++) {
          ctx.strokeStyle = k === 0 ? 'rgba(120,170,255,0.55)' : 'rgba(120,170,255,0.16)';
          ctx.lineWidth = Math.max(1, Math.round(dpr()));
          ctx.beginPath();
          const by = ay + k * 12 * zoom;
          ctx.moveTo(ax - span * zoom, by - dir * span * zoom);
          ctx.lineTo(ax + span * zoom, by + dir * span * zoom);
          ctx.stroke();
        }
      }
    }
    // 기준점 + (쿼터뷰 작품에서만)
    if (opts.guide && p.view !== 'flat') {
      const a = p.anchor;
      const ax = ox + (a.x + 0.5) * zoom;
      const ay = oy + (a.y + 0.5) * zoom;
      const s = Math.max(6, zoom * 1.5);
      ctx.strokeStyle = 'rgba(255,210,120,0.9)';
      ctx.lineWidth = Math.max(1, Math.round(dpr()));
      ctx.beginPath();
      ctx.moveTo(ax - s, ay); ctx.lineTo(ax + s, ay);
      ctx.moveTo(ax, ay - s); ctx.lineTo(ax, ay + s);
      ctx.stroke();
    }

    const overlay = getOverlay();
    // 직선 미리보기
    if (overlay.preview) {
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = pxToHex(overlay.preview.color) || '#ffffff';
      const seen = new Set();
      for (const [x, y] of overlay.preview.cells) {
        for (const [cx, cy] of brushCells(x, y, overlay.preview.brush || 1)) {
          const key = `${cx},${cy}`;
          if (seen.has(key)) continue;
          seen.add(key);
          ctx.fillRect(ox + cx * zoom, oy + cy * zoom, zoom, zoom);
        }
      }
      ctx.globalAlpha = 1;
    }
    // 마우스 커서 칸
    if (overlay.hover) {
      ctx.strokeStyle = overlay.hover.eraser ? 'rgba(251,113,133,0.95)' : 'rgba(255,255,255,0.9)';
      ctx.lineWidth = Math.max(1, Math.round(dpr()));
      for (const [cx, cy] of brushCells(overlay.hover.x, overlay.hover.y, overlay.hover.size || 1)) {
        ctx.strokeRect(ox + cx * zoom + 0.5, oy + cy * zoom + 0.5, zoom - 1, zoom - 1);
      }
    }
    ctx.restore();

    ctx.strokeStyle = '#3b435c';
    ctx.lineWidth = 1;
    ctx.strokeRect(ox - 0.5, oy - 0.5, W + 1, H + 1);
  }

  function toDevice(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    return { x: (clientX - r.left) * dpr(), y: (clientY - r.top) * dpr() };
  }

  return {
    resize,
    fit,
    request,
    renderNow,
    markPixels() { pixelsDirty = true; request(); },
    getView: () => view,
    setView(v) { view = v; request(); },
    toDevice,
    toCanvas(clientX, clientY) { const d = toDevice(clientX, clientY); return screenToCanvas(view, d.x, d.y); },
    dotToClient(x, y) {
      const r = canvas.getBoundingClientRect();
      return { x: r.left + (view.ox + (x + 0.5) * view.zoom) / dpr(), y: r.top + (view.oy + (y + 0.5) * view.zoom) / dpr() };
    },
    options: opts,
  };
}
