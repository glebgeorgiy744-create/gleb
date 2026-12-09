function initial() {
  return {profile: {about: '', english: 'Не определён'}, contacts: [], active: null, view: 'chats'};
}
export const tabs = {contacts: 'Контакты', chats: 'Чаты', profile: 'Настройки'};

export function createState(storage) {
  const { data, rawStorage, storageProblem } = storage.load();
  let snapshot = data ?? initial();
  const screen = {
    currentView: Object.hasOwn(tabs, snapshot.view) ? snapshot.view : 'chats',
    activeId: snapshot.active,
    page: 'home', editing: null, editorFrom: 'home', cardId: null,
  };

  function commit(next) {
    if (storageProblem || !storage.write(next)) return false;
    snapshot = next;
    return true;
  }

  return { get data() { return snapshot; }, screen, commit, rawStorage, storageProblem };
}
