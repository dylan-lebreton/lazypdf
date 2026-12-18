// Where the session lives: page data, thumbnails and the session state are
// kept in the browser's IndexedDB, on the user's own device. This keeps large
// documents out of memory and lets a page reload find the session again.
// Without IndexedDB (some private modes), everything stays in memory.

const DB_NAME = "lazypdf";
const TTL_MS = 24 * 60 * 60 * 1000;

export interface Storage {
  put(key: string, data: Uint8Array): Promise<void>;
  get(key: string): Promise<Uint8Array>;
  // Delete every stored entry whose key is not in `keep`.
  prune(keep: Set<string>): Promise<void>;
  saveState(state: unknown): Promise<void>;
  loadState(): Promise<any>;
}

function done<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function openStorage(sessionId: string): Promise<Storage> {
  let db: IDBDatabase;
  try {
    const open = indexedDB.open(DB_NAME, 1);
    open.onupgradeneeded = () => {
      open.result.createObjectStore("blobs");
      open.result.createObjectStore("states");
    };
    db = await done(open);
  } catch {
    const blobs = new Map<string, Uint8Array>();
    let memoryState: unknown = null;
    return {
      put: async (key, data) => void blobs.set(key, data),
      // A copy, as the caller may hand the buffer over to the page.
      get: async (key) => blobs.get(key)!.slice(),
      prune: async (keep) => {
        for (const key of [...blobs.keys()]) if (!keep.has(key)) blobs.delete(key);
      },
      saveState: async (state) => void (memoryState = state),
      loadState: async () => memoryState,
    };
  }

  // A tab holds a lock on its session for as long as it lives. Sessions whose
  // tab is gone are deleted here; a reload keeps its session, since it comes
  // back with the same id. Without the Locks API, fall back on a 24 h lifetime.
  // The check runs a few seconds after startup, so that another tab caught in
  // the middle of a reload has taken its lock back.
  if (navigator.locks) {
    // The lock is exclusive. If it is not granted quickly, another tab is
    // using this session (a duplicated tab copies the session id): this tab
    // then works on a session of its own, so the two never overwrite each other.
    const granted = await new Promise<boolean>((resolve) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1500);
      navigator.locks
        .request(`lazypdf-${sessionId}`, { signal: controller.signal }, () => {
          clearTimeout(timer);
          resolve(true);
          return new Promise(() => {});
        })
        .catch(() => resolve(false));
    });
    if (!granted) {
      sessionId = `${sessionId}-${Date.now()}`;
      navigator.locks.request(`lazypdf-${sessionId}`, () => new Promise(() => {}));
    }
  }
  setTimeout(async () => {
    try {
      const held = navigator.locks
        ? ((await navigator.locks.query()).held ?? []).map((lock) => lock.name ?? "")
        : null;
      const ids = (await done(db.transaction("states").objectStore("states").getAllKeys())) as string[];
      for (const id of ids) {
        if (id === sessionId) continue;
        if (held) {
          if (held.includes(`lazypdf-${id}`)) continue;
        } else {
          const other = await done(db.transaction("states").objectStore("states").get(id));
          if (other && Date.now() - other.savedAt < TTL_MS) continue;
        }
        const tx = db.transaction(["blobs", "states"], "readwrite");
        tx.objectStore("blobs").delete(IDBKeyRange.bound(`${id}/`, `${id}/￿`));
        tx.objectStore("states").delete(id);
      }
    } catch {
      // Cleaning up is best effort: it runs again at the next startup.
    }
  }, 5000);

  return {
    put: async (key, data) => {
      await done(db.transaction("blobs", "readwrite").objectStore("blobs").put(data, `${sessionId}/${key}`));
    },
    get: async (key) => {
      return (await done(db.transaction("blobs").objectStore("blobs").get(`${sessionId}/${key}`))) as Uint8Array;
    },
    prune: async (keep) => {
      const blobs = db.transaction("blobs", "readwrite").objectStore("blobs");
      const keys = (await done(blobs.getAllKeys(IDBKeyRange.bound(`${sessionId}/`, `${sessionId}/\uffff`)))) as string[];
      for (const key of keys) {
        if (!keep.has(key.slice(sessionId.length + 1))) blobs.delete(key);
      }
    },
    saveState: async (state) => {
      await done(db.transaction("states", "readwrite").objectStore("states").put({ savedAt: Date.now(), state }, sessionId));
    },
    loadState: async () => {
      const saved = await done(db.transaction("states").objectStore("states").get(sessionId));
      return saved ? saved.state : null;
    },
  };
}
