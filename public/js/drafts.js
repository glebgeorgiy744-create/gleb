export async function draftAuthor() {
  const key = 'gleb006-draft-author';
  try {
    let author = window.sessionStorage.getItem(key) ?? crypto.randomUUID();
    const lease = id => new Promise(resolve => {
      void navigator.locks.request(key + ':' + id, { ifAvailable: true }, lock => {
        resolve(!!lock);
        if (lock) return new Promise(release => window.addEventListener('pagehide', release, { once: true }));
      }).catch(() => resolve(false));
    });
    if (!await lease(author)) {
      author = crypto.randomUUID();
      await lease(author);
    }
    window.sessionStorage.setItem(key, author);
    return author;
  } catch { return crypto.randomUUID(); }
}

// Browser drafts are only used by the isolated compatibility harness.
export function createDrafts(getStorage = () => window.localStorage, author = crypto.randomUUID()) {
  const volatile = new Map();
  const prefix = id => 'gleb006-local-draft-v2:' + id + ':';
  const key = id => prefix(id) + author;
  const acknowledged = (owner, stamp) => 'gleb006-local-draft-ack:' + owner + ':' + stamp;
  function read(id) {
    if (volatile.has(id)) return volatile.get(id);
    try {
      const store = getStorage();
      const entry = JSON.parse(store.getItem(key(id)) ?? 'null');
      if (entry && store.getItem(acknowledged(author, entry.stamp))) {
        store.removeItem(key(id));
        store.removeItem(acknowledged(author, entry.stamp));
        return null;
      }
      return entry;
    } catch { return volatile.get(id); }
  }
  function set(id, text) {
    const entry = { text, stamp: crypto.randomUUID() };
    try { getStorage().setItem(key(id), JSON.stringify(entry)); volatile.delete(id); return true; }
    catch { volatile.set(id, entry); return false; }
  }
  function clearSent(id, text, stamp) {
    const entry = read(id);
    if (!entry || entry.text !== text || entry.stamp !== stamp) return false;
    getStorage().removeItem(key(id));
    volatile.delete(id);
    return true;
  }
  function recoverable(id) {
    try {
      const store = getStorage();
      return Array.from({ length: store.length }, (_, i) => store.key(i))
        .filter(item => item?.startsWith(prefix(id)) && item !== key(id))
        .flatMap(item => {
          const entry = JSON.parse(store.getItem(item));
          const owner = item.slice(prefix(id).length);
          if (typeof entry?.text !== 'string' || store.getItem(acknowledged(owner, entry.stamp))) return [];
          return [entry];
        });
    } catch { return []; }
  }
  function clearCompatibilityOwner(id, owner, text, stamp) {
    if (!owner || !stamp) return;
    if (owner === author) { clearSent(id, text, stamp); return; }
    const store = getStorage();
    const entry = JSON.parse(store.getItem(prefix(id) + owner) ?? 'null');
    if (entry?.stamp === stamp && entry.text === text) store.setItem(acknowledged(owner, stamp), '1');
  }
  return { set, clearSent, recoverable, author, clearCompatibilityOwner,
    value: id => read(id)?.text ?? '', stamp: id => read(id)?.stamp,
    status: id => volatile.has(id) ? 'failed' : read(id) ? 'local' : 'confirmed' };
}
