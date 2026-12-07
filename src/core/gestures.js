// 손가락·마우스 동작 판별. 포인터 이벤트를 받아 획/핀치/화면이동 이벤트로 바꾼다.
// 핀치가 끝난 뒤 남은 손가락은 아무것도 하지 않는다(모두 뗀 뒤 다음 터치부터 그림).

export function createGestureTracker(emit) {
  const pointers = new Map(); // id → {x, y}
  let state = 'idle';         // idle | stroke | pan | pinch | waitUp
  let activeId = null;        // stroke/pan 포인터
  let pinchIds = [];
  let panMode = false;

  const pt = (id) => ({ x: pointers.get(id).x, y: pointers.get(id).y });

  function startPinch() {
    pinchIds = [...pointers.keys()].slice(0, 2);
    state = 'pinch';
    emit({ type: 'pinch-start', a: pt(pinchIds[0]), b: pt(pinchIds[1]) });
  }

  function release(e, cancelled) {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.x, y: e.y });
    if (state === 'stroke' && e.pointerId === activeId) {
      emit({ type: cancelled ? 'stroke-cancel' : 'stroke-end', x: e.x, y: e.y });
      state = 'idle';
    } else if (state === 'pan' && e.pointerId === activeId) {
      emit({ type: 'pan-end', x: e.x, y: e.y });
      state = 'idle';
    } else if (state === 'pinch' && pinchIds.includes(e.pointerId)) {
      emit({ type: 'pinch-end' });
      state = 'waitUp';
    }
    pointers.delete(e.pointerId);
    if (pointers.size === 0) { state = 'idle'; activeId = null; pinchIds = []; }
  }

  return {
    setPanMode(on) { panMode = !!on; },

    down(e) {
      if (e.pointerType === 'mouse') {
        if (state !== 'idle') return;
        if (e.button === 1 || (e.button === 0 && panMode)) {
          pointers.set(e.pointerId, { x: e.x, y: e.y });
          state = 'pan'; activeId = e.pointerId;
          emit({ type: 'pan-start', x: e.x, y: e.y });
        } else if (e.button === 0) {
          pointers.set(e.pointerId, { x: e.x, y: e.y });
          state = 'stroke'; activeId = e.pointerId;
          emit({ type: 'stroke-start', x: e.x, y: e.y });
        }
        return;
      }
      pointers.set(e.pointerId, { x: e.x, y: e.y });
      if (pointers.size === 1 && state === 'idle') {
        activeId = e.pointerId;
        state = panMode ? 'pan' : 'stroke';
        emit({ type: panMode ? 'pan-start' : 'stroke-start', x: e.x, y: e.y });
      } else if (pointers.size === 2 && (state === 'stroke' || state === 'pan' || state === 'idle')) {
        if (state === 'stroke') {
          const p = pt(activeId);
          emit({ type: 'stroke-cancel', x: p.x, y: p.y });
        } else if (state === 'pan') {
          const p = pt(activeId);
          emit({ type: 'pan-end', x: p.x, y: p.y });
        }
        startPinch();
      }
    },

    move(e) {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.x, y: e.y });
      if (state === 'stroke' && e.pointerId === activeId) emit({ type: 'stroke-move', x: e.x, y: e.y });
      else if (state === 'pan' && e.pointerId === activeId) emit({ type: 'pan-move', x: e.x, y: e.y });
      else if (state === 'pinch' && pinchIds.includes(e.pointerId)) {
        emit({ type: 'pinch-move', a: pt(pinchIds[0]), b: pt(pinchIds[1]) });
      }
    },

    up(e) { release(e, false); },
    cancel(e) { release(e, true); },
  };
}
