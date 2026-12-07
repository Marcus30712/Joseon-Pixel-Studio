// 아래에서 올라오는 판(시트). 한 번에 하나만 열린다.
import { h } from './dom.js';

let current = null;

export function closeSheet() {
  if (current) { current.backdrop.remove(); current = null; }
}

/**
 * @param {string} title
 * @param {(body: HTMLElement, api: {close: Function, refresh: Function}) => void} build
 */
export function openSheet(title, build, { className = '' } = {}) {
  closeSheet();
  const body = h('div', { class: 'sheet-body' });
  const sheet = h('section', { class: `sheet ${className}`, role: 'dialog', 'aria-label': title },
    h('header', { class: 'sheet-head' },
      h('h2', {}, title),
      h('button', { type: 'button', class: 'sheet-close', 'aria-label': '닫기', onclick: () => closeSheet() }, '닫기')),
    body);
  const backdrop = h('div', { class: 'sheet-backdrop' }, sheet);
  backdrop.addEventListener('pointerdown', (e) => { if (e.target === backdrop) closeSheet(); });
  const api = {
    close: closeSheet,
    refresh() { body.replaceChildren(); build(body, api); },
  };
  current = { backdrop, api };
  build(body, api);
  document.body.append(backdrop);
  return api;
}

export const sheetIsOpen = () => current !== null;
export const refreshOpenSheet = () => current?.api.refresh();
