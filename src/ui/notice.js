// 알림(토스트)과 확인·입력 창. window.alert/confirm/prompt는 쓰지 않는다.
import { h } from './dom.js';

let host = null;
function noticeHost() {
  if (!host || !host.isConnected) {
    host = h('div', { class: 'notices', role: 'status', 'aria-live': 'polite' });
    document.body.append(host);
  }
  return host;
}

export function showNotice(message, ms = 2400) {
  const el = h('div', { class: 'notice' }, message);
  noticeHost().append(el);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 250);
  }, ms);
  return el;
}

function modal(build) {
  return new Promise((resolve) => {
    const backdrop = h('div', { class: 'dialog-backdrop' });
    const box = h('div', { class: 'dialog', role: 'dialog', 'aria-modal': 'true' });
    const done = (v) => { backdrop.remove(); resolve(v); };
    build(box, done);
    backdrop.append(box);
    backdrop.addEventListener('pointerdown', (e) => { if (e.target === backdrop) done(null); });
    document.body.append(backdrop);
    const first = box.querySelector('input, button.primary');
    if (first) first.focus();
  });
}

export function confirmDialog(message, okLabel = '확인', cancelLabel = '취소') {
  return modal((box, done) => {
    box.append(
      h('p', { class: 'dialog-text' }, message),
      h('div', { class: 'dialog-buttons' },
        h('button', { type: 'button', onclick: () => done(false) }, cancelLabel),
        h('button', { type: 'button', class: 'primary', onclick: () => done(true) }, okLabel)),
    );
  }).then((v) => v === true);
}

/**
 * 입력 창. fields: [{ name, label, type='text', value, min, max }]
 * @returns {Promise<object|null>}
 */
export function formDialog({ title, fields, okLabel = '확인', cancelLabel = '취소', extra = null }) {
  return modal((box, done) => {
    const inputs = {};
    const form = h('form', {
      class: 'dialog-form',
      onsubmit: (e) => {
        e.preventDefault();
        const out = {};
        for (const f of fields) out[f.name] = f.type === 'number' ? Number(inputs[f.name].value) : inputs[f.name].value;
        done(out);
      },
    });
    if (title) form.append(h('h2', { class: 'dialog-title' }, title));
    if (extra) form.append(extra(inputs));
    for (const f of fields) {
      inputs[f.name] = h('input', {
        name: f.name, type: f.type || 'text', value: f.value ?? '', min: f.min, max: f.max,
        inputmode: f.type === 'number' ? 'numeric' : null, autocomplete: 'off', required: true,
      });
      form.append(h('label', { class: 'field' }, h('span', {}, f.label), inputs[f.name]));
    }
    form.append(h('div', { class: 'dialog-buttons' },
      h('button', { type: 'button', onclick: () => done(null) }, cancelLabel),
      h('button', { type: 'submit', class: 'primary' }, okLabel)));
    box.append(form);
  });
}
