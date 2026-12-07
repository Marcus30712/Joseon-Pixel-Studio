// 홈 화면 추가 + 오프라인: 서비스 워커 등록과 새 버전 알림
import { h } from './dom.js';

// 사용자가 '새로고침'을 눌렀을 때만 페이지를 다시 연다.
// (첫 방문 때도 controllerchange가 오는데, 그때 다시 열면 그리던 화면이 날아간다)
let userAskedUpdate = false;

function showUpdateBar(worker) {
  if (document.querySelector('.update-bar')) return;
  const bar = h('div', { class: 'update-bar', role: 'status' },
    h('span', {}, '새 버전이 있어요'),
    h('button', { type: 'button', class: 'primary', onclick: () => { userAskedUpdate = true; worker.postMessage('skipWaiting'); } }, '새로고침'));
  document.body.append(bar);
}

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading || !userAskedUpdate) return;
    reloading = true;
    location.reload();
  });
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    if (reg.waiting && navigator.serviceWorker.controller) showUpdateBar(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      if (!w) return;
      w.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdateBar(w);
      });
    });
  }).catch(() => { /* 오프라인 기능 없이도 앱은 동작한다 */ });
}
