// 앱 시작
import { createProject, nextProjectName, getActiveLayer, createLayer, insertLayer } from '../core/project.js';
import { compositeLayers, sampleAt, paintPoints } from '../core/layers.js';
import { GIWA_HOUSE_PARTS } from '../parts/giwa-house.js';
import { openEditor } from './editor-screen.js';
import { newId } from './dom.js';

const E2E = new URLSearchParams(location.search).has('e2e');

export function startApp(root) {
  const parts = new Map(GIWA_HOUSE_PARTS.map((p) => [p.id, p]));
  let current = null;

  function openNew() {
    current?.close();
    const project = createProject({
      id: newId(), name: nextProjectName([]), width: 192, height: 192,
      now: new Date().toISOString(), firstLayerId: newId(),
    });
    current = openEditor(root, project, { parts });
    return current;
  }

  openNew();
  if (E2E) exposeForTests(() => current, { openNew });
}

/** 브라우저 테스트용 (?e2e 주소에서만) */
function exposeForTests(getCurrent, extra) {
  const cur = () => getCurrent();
  window.__studio = {
    ready: true,
    ...extra,
    get editor() { return cur()?.editor; },
    project: () => cur().project,
    view: () => cur().view.getView(),
    activeLayer: () => getActiveLayer(cur().project),
    sample: (x, y) => sampleAt(cur().project, x, y),
    paintedCount: () => compositeLayers(cur().project).data.reduce((n, v) => n + (v ? 1 : 0), 0),
    dotToClient: (x, y) => cur().view.dotToClient(x, y),
    renderNow: () => cur().view.renderNow(),
    /** 큰 그림판 + 층 여러 개를 빽빽하게 채운다 (속도 확인용) */
    makeBusy(w, h, layers) {
      const { editor, project, view } = cur();
      editor.resizeCanvas(w, h);
      for (let i = 1; i < layers; i++) {
        const layer = createLayer({ id: `busy-${i}`, name: `busy ${i}` });
        insertLayer(project, layer);
        const pts = [];
        for (let y = 0; y < h; y += 2) for (let x = (i + y) % 3; x < w; x += 3) pts.push([x, y]);
        paintPoints(layer, pts, (0xFF000000 | (i * 0x0F0F0F)) >>> 0, w, h, 1);
      }
      project.activeLayerId = project.layers[Math.floor(project.layers.length / 2)].id;
      view.fit();
      view.markPixels();
      view.renderNow();
    },
    /** n개 점으로 획을 그으며 점마다 화면까지 그린다. 점당 평균 ms */
    timeStroke(n) {
      const { editor, project, view } = cur();
      editor.setTool('pencil');
      const t0 = performance.now();
      editor.pointerDown(10, 10);
      for (let i = 1; i <= n; i++) {
        editor.pointerMove(10 + Math.round((i * (project.width - 20)) / n), 10 + Math.round((i * (project.height - 20)) / n));
        view.markPixels();
        view.renderNow();
      }
      editor.pointerUp();
      return (performance.now() - t0) / n;
    },
  };
}

startApp(document.getElementById('app'));
