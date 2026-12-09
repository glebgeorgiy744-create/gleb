export const empty = { profile: { about: '', english: 'Не определён' }, contacts: [], active: null, view: 'chats' };

export const legacy = { profile: {}, contacts: [{ id: 'legacy', name: 'Тест Архив', messages: [] }] };

export const sample = {
  ...empty,
  profile: { about: 'Синтетический профиль', english: 'B1', theme: 'dark', interfaceScale: '110', notificationSound: 'silent' },
  contacts: [
    { id: 'c_alpha', name: 'Альфа', source: 'Тестовый атлас', character: 'Спокойный', history: 'Тестовая встреча',
      mode: 'en', localAbout: 'Тестовое описание', useProfile: false,
      messages: [
        { role: 'user', text: 'Первая запись', at: 1700000000000 },
        { role: 'bot', text: 'Вторая запись', at: '2023-12-01T10:00:00Z' },
        { role: 'bot', text: 'Последняя реплика' },
      ] },
    { id: 'c_beta', name: 'Бета', source: 'Макет', messages: [] },
  ],
};

export const brokenJson = '{"profile":';
export const invalidShape = JSON.stringify({ ...empty, contacts: [{ id: 'bad', name: 'Тест', messages: null }] });
