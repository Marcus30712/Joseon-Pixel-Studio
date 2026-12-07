// 작품 목록(시작 화면)
import { h } from './dom.js';
import { APP_VERSION } from './editor-screen.js';

const fmt = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/**
 * @param {HTMLElement} root
 * @param {{ projects: Array<{id,name,updatedAt,thumb}>, storageOk: boolean,
 *   onNew: Function, onOpen: Function, onMore: Function, onImport: Function }} opts
 */
export function showListScreen(root, { projects, storageOk, onNew, onOpen, onMore, onImport }) {
  const fileInput = h('input', { type: 'file', accept: '.json,application/json', class: 'visually-hidden', 'aria-label': '파일 불러오기' });
  fileInput.addEventListener('change', () => {
    const f = fileInput.files && fileInput.files[0];
    fileInput.value = '';
    if (f) onImport(f);
  });
  const list = projects.length
    ? h('ul', { class: 'cards' }, projects.map((p) => h('li', { class: 'card' },
      h('button', { type: 'button', class: 'open', onclick: () => onOpen(p.id) },
        p.thumb ? h('img', { class: 'card-thumb', src: p.thumb, alt: '' }) : h('span', { class: 'card-thumb' }),
        h('span', { class: 'card-text' }, h('strong', {}, p.name), h('small', {}, fmt(p.updatedAt)))),
      h('button', { type: 'button', class: 'more', 'aria-label': `${p.name} 메뉴`, onclick: () => onMore(p) }, '⋯'))))
    : h('p', { class: 'empty-list' }, '아직 작품이 없어요. \'새 작품\'으로 시작해 보세요.');

  root.replaceChildren(h('div', { class: 'list-screen' },
    h('header', { class: 'topbar' }, h('h1', {}, '조선 픽셀 스튜디오'), h('span', { class: 'version' }, `v${APP_VERSION}`)),
    h('main', { class: 'list-main' },
      storageOk ? null : h('p', { class: 'storage-warning', role: 'alert' }, '이 브라우저에서는 저장할 수 없어요. 작품 파일로 내보내 두세요'),
      h('div', { class: 'list-actions' },
        h('button', { type: 'button', class: 'primary', 'data-action': 'new', onclick: () => onNew() }, '새 작품'),
        h('label', { class: 'button-like' }, '파일 불러오기', fileInput)),
      list)));
}
