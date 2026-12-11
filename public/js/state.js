import { validStoredState } from './validation.js';

function initial() {
  return {profile: {about: '', english: 'Не определён'}, contacts: [], active: null, view: 'chats'};
}
export const tabs = {contacts: 'Контакты', chats: 'Чаты', profile: 'Настройки'};

function freeze(value, seen = new WeakSet()) {
  if (value && typeof value === 'object' && !seen.has(value)) {
    seen.add(value);
    for (const child of Object.values(value)) freeze(child, seen);
    Object.freeze(value);
  }
  return value;
}

export function createState(storage) {
  const { data, rawStorage, storageProblem } = storage.load();
  let snapshot = freeze(validStoredState(data) ? data : initial());
  const screen = {
    currentView: Object.hasOwn(tabs, snapshot.view) ? snapshot.view : 'chats',
    activeId: snapshot.active,
    page: 'home', editing: null, editorFrom: 'home', cardId: null,
  };

  function commit(next) {
    if (storageProblem || !validStoredState(next) || storage.write(next) !== true) return false;
    snapshot = freeze(next);
    return true;
  }

  function modify(transform) {
    const latest = storage.load();
    if (latest.storageProblem) return false;
    return commit(transform(latest.data ?? snapshot));
  }

  function replace(next) {
    if (!validStoredState(next)) return false;
    snapshot = freeze(next);
    return true;
  }
  return { get data() { return snapshot; }, screen, commit, modify, replace, rawStorage, storageProblem };
}
