import assert from 'node:assert/strict';
import test from 'node:test';
import { validMessage, validStoredState } from '../../public/js/validation.js';
import { createStorage, KEY } from '../../public/js/storage.js';
import { createState } from '../../public/js/state.js';
import { filterContacts, updateContact } from '../../public/js/contacts.js';
import { outgoingMessage, withMessage } from '../../public/js/messages.js';
import { withProfile } from '../../public/js/profile.js';
import { currentScale, currentTheme } from '../../public/js/settings.js';
import { esc } from '../../public/js/ui/dom.js';

const alpha = {
  id: 'alpha', name: 'Альфа', source: 'Атлас',
  messages: [{ role: 'user', text: 'Первая' }, { role: 'bot', text: 'Последняя' }],
};
const legacy = { profile: {}, contacts: [alpha] };

test('валидатор принимает старый формат и отклоняет неоднозначные контакты', () => {
  assert.equal(validStoredState(legacy), true);
  assert.equal(validStoredState({ ...legacy, contacts: [alpha, { ...alpha }] }), false);
  assert.equal(validStoredState({ ...legacy, contacts: [{ ...alpha, useProfile: 'true' }] }), false);
  assert.equal(validStoredState({ ...legacy, profile: null }), false);
});

test('сообщения допускают отметку Unix, строку даты, null и отсутствие даты', () => {
  const message = { role: 'bot', text: 'Тест' };
  for (const at of [0, '2023-12-01T10:00:00Z', null, undefined]) {
    assert.equal(validMessage({ ...message, at }), true);
  }
  for (const at of [Infinity, 'не дата', true, {}]) {
    assert.equal(validMessage({ ...message, at }), false);
  }
  assert.equal(validMessage({ ...message, text: [] }), false);
});

test('повреждённая строка остаётся доступной для выгрузки и блокирует commit', () => {
  let writes = 0;
  const raw = '{"profile":';
  const model = createState(createStorage(() => ({
    getItem: key => { assert.equal(key, KEY); return raw; },
    setItem: () => { writes++; },
  })));
  assert.equal(model.rawStorage, raw);
  assert.ok(model.storageProblem);
  assert.equal(model.commit(legacy), false);
  assert.equal(writes, 0);
});

test('недоступное хранилище блокирует commit без исходной строки', () => {
  const model = createState(createStorage(() => { throw Error('Access denied'); }));
  assert.equal(model.rawStorage, null);
  assert.ok(model.storageProblem);
  assert.equal(model.commit(legacy), false);
});

test('успешная запись публикует снимок, отказ сохраняет предыдущий', () => {
  let raw = JSON.stringify(legacy);
  let deny = false;
  const model = createState(createStorage(() => ({
    getItem: () => raw,
    setItem: (key, value) => {
      assert.equal(key, KEY);
      if (deny) throw Error('Quota');
      raw = value;
    },
  })));
  const next = withProfile(model.data, { about: 'Синтетическое описание' });
  assert.equal(model.commit(next), true);
  assert.deepEqual(JSON.parse(raw), model.data);
  deny = true;
  assert.equal(model.commit(withProfile(next, { about: 'Несохранённое изменение' })), false);
  assert.equal(model.data, next);
  assert.deepEqual(JSON.parse(raw), next);
});

test('фильтр учитывает источник или последнюю реплику в зависимости от списка', () => {
  assert.deepEqual(filterContacts(legacy.contacts, ' аТЛАС ', false), [alpha]);
  assert.deepEqual(filterContacts(legacy.contacts, 'ПОСЛЕДНЯЯ', true), [alpha]);
  assert.deepEqual(filterContacts(legacy.contacts, 'Первая', true), []);
});

test('преобразования сохраняют ID, историю и неизвестные поля без мутации снимка', () => {
  const original = { ...alpha, extra: 7, photo: 'demo' };
  const state = { ...legacy, contacts: [original] };
  const { contact, snapshot } = updateContact(state, original, { name: 'Новое имя' }, true, '', true);
  assert.equal(contact.id, original.id);
  assert.equal(contact.extra, 7);
  assert.equal(original.photo, 'demo');
  assert.equal(Object.hasOwn(contact, 'photo'), false);
  assert.equal(snapshot.active, original.id);
  assert.equal(outgoingMessage('  '), null);
  const message = outgoingMessage(' Новый текст ');
  assert.equal(message.text, 'Новый текст');
  assert.equal(message.role, 'user');
  const next = withMessage(snapshot, original.id, message);
  assert.deepEqual(next.contacts[0].messages, [...original.messages, message]);
  assert.equal(snapshot.contacts[0].messages.length, 2);
});

test('настройки по умолчанию и экранирование HTML сохраняют правила v0.3', () => {
  assert.equal(currentTheme({}), 'light');
  assert.equal(currentTheme({ theme: 'dark' }), 'dark');
  assert.equal(currentScale({ interfaceScale: '999' }), '100');
  assert.equal(currentScale({ interfaceScale: '130' }), '130');
  assert.equal(esc(`<a href='x' title="y">&</a>`), '&lt;a href=&#39;x&#39; title=&quot;y&quot;&gt;&amp;&lt;/a&gt;');
});
