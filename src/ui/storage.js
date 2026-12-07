// 브라우저 저장공간(IndexedDB). 이름은 반드시 joseon-pixel-studio로 시작한다.
// 작품·부품은 구조화 복제로 그대로 저장한다(Uint32Array 포함) — 파일 변환보다 빠르다.
export const DB_NAME = 'joseon-pixel-studio';
const DB_VERSION = 1;

function openRaw() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('projects')) db.createObjectStore('projects', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('parts')) db.createObjectStore('parts', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('blocked'));
  });
}

/** @returns {Promise<object|null>} 저장공간을 못 쓰면 null */
export async function openStudioDB() {
  let db;
  try {
    if (!globalThis.indexedDB) return null;
    db = await openRaw();
  } catch {
    return null;
  }

  function run(store, mode, fn) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const os = tx.objectStore(store);
      let result;
      const r = fn(os);
      if (r) r.onsuccess = () => { result = r.result; };
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('aborted'));
    });
  }

  return {
    putProject(p, thumb) {
      return run('projects', 'readwrite', (os) => os.put({ id: p.id, name: p.name, updatedAt: p.updatedAt, thumb, project: p }));
    },
    async getProject(id) {
      const rec = await run('projects', 'readonly', (os) => os.get(id));
      return rec ? rec.project : null;
    },
    async listProjects() {
      const all = await run('projects', 'readonly', (os) => os.getAll());
      return (all || []).map(({ id, name, updatedAt, thumb }) => ({ id, name, updatedAt, thumb }))
        .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    },
    deleteProject(id) { return run('projects', 'readwrite', (os) => os.delete(id)); },
    putPart(part) { return run('parts', 'readwrite', (os) => os.put(part)); },
    async listParts() { return (await run('parts', 'readonly', (os) => os.getAll())) || []; },
    deletePart(id) { return run('parts', 'readwrite', (os) => os.delete(id)); },
    getMeta(key) { return run('meta', 'readonly', (os) => os.get(key)); },
    setMeta(key, value) { return run('meta', 'readwrite', (os) => os.put(value, key)); },
  };
}

