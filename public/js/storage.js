import { validStoredState } from './validation.js';

export const KEY = 'gleb_messenger_v02';

export function createStorage(getStorage = () => window.localStorage) {
  function load() {
    let rawStorage = null;
    let storageProblem = '';
    try {
      rawStorage = getStorage().getItem(KEY);
    } catch {
      storageProblem = 'Браузер не предоставил доступ к локальному хранилищу. Разрешите доступ и перезагрузите страницу.';
    }
    if (rawStorage !== null) {
      try {
        const data = JSON.parse(rawStorage);
        if (!validStoredState(data)) throw new Error('Invalid stored data');
        return { data, rawStorage, storageProblem };
      } catch {
        storageProblem = 'Сохранённые данные повреждены или имеют неподдерживаемый формат. Выгрузите исходные данные для восстановления.';
      }
    }
    return { data: null, rawStorage, storageProblem };
  }

  function write(snapshot) {
    try {
      getStorage().setItem(KEY, JSON.stringify(snapshot));
      return true;
    } catch {
      return false;
    }
  }

  return { load, write };
}
