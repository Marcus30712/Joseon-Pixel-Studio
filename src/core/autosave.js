// 자동 저장: 마지막 변경 후 delayMs 뒤 저장. flush()는 바로 저장. dispose() 뒤에는 더 저장하지 않는다.
export function createAutosaver({
  save, delayMs = 1000, onStatus = () => {},
  setTimer = (fn, ms) => setTimeout(fn, ms), clearTimer = (t) => clearTimeout(t),
}) {
  let timer = null;
  let dirty = false;
  let saving = null;
  let disposed = false;

  async function run() {
    while (saving) await saving;
    if (!dirty) return;
    dirty = false;
    onStatus('saving');
    saving = (async () => {
      try {
        await save();
        onStatus('saved');
      } catch {
        dirty = true;
        onStatus('error');
      }
    })();
    await saving;
    saving = null;
  }

  return {
    markDirty() {
      if (disposed) return;
      dirty = true;
      if (timer !== null) clearTimer(timer);
      timer = setTimer(() => { timer = null; run(); }, delayMs);
    },
    async flush() {
      if (timer !== null) { clearTimer(timer); timer = null; }
      await run();
    },
    async dispose() {
      if (timer !== null) { clearTimer(timer); timer = null; }
      await run();
      disposed = true;
    },
  };
}
