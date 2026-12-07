// 작은 DOM 도우미
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : String(c));
  }
  return el;
}

/**
 * 길게 누르기로 메뉴가 열리면, 손가락을 뗄 때 브라우저가 그 자리(이제 메뉴 위)에 click을 보낸다.
 * 그 click이 메뉴 항목을 누르지 않도록, 손을 뗀 직후의 click 하나를 화면 전체에서 버린다.
 */
function swallowClickAfterRelease() {
  const stop = (ev) => { ev.stopImmediatePropagation(); ev.preventDefault(); cleanup(); };
  let timer = null;
  const onRelease = () => { timer = setTimeout(cleanup, 400); };
  function cleanup() {
    clearTimeout(timer);
    document.removeEventListener('click', stop, true);
    window.removeEventListener('pointerup', onRelease, true);
    window.removeEventListener('pointercancel', onRelease, true);
  }
  document.addEventListener('click', stop, true);
  window.addEventListener('pointerup', onRelease, true);
  window.addEventListener('pointercancel', onRelease, true);
}

/** 길게 누르기(500ms). 길게 눌렀으면 이어지는 click은 막는다. */
export function onLongPress(el, handler, ms = 500) {
  let timer = null;
  let fired = false;
  const clear = () => { clearTimeout(timer); timer = null; };
  const fire = (e) => {
    if (fired) return;
    fired = true;
    clear();
    swallowClickAfterRelease();
    handler(e);
  };
  el.addEventListener('pointerdown', (e) => {
    fired = false;
    clear();
    timer = setTimeout(() => fire(e), ms);
  });
  for (const t of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(t, clear);
  // 폰에서 길게 누르면 브라우저가 contextmenu를 보낸다(그사이 pointercancel이 올 수 있음). 이것도 길게 누르기로 본다.
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); fire(e); });
}

export const newId = () => (globalThis.crypto && crypto.randomUUID ? crypto.randomUUID()
  : `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);
