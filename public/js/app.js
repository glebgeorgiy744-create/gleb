import { createStorage } from './storage.js';
import { createState, tabs } from './state.js';
import { $, icon, show } from './ui/dom.js';
import { createSettings } from './ui/settings.js';
import { createContacts } from './ui/contacts.js';
import { createList } from './ui/list.js';
import { createChat } from './ui/chat.js';
import { showStorageRecovery } from './ui/recovery.js';
import { createTransport, storageMode } from './backend.js';
import { exportUnresolvedRecovery, importRecovery, openRecoveryStore } from './recovery-store.js';
import { createMutationCoordinator } from './mutation-coordinator.js';
import { createPersistentDrafts } from './persistent-drafts.js';
import { createDrafts, draftAuthor } from './drafts.js';
import { createPreferenceSync } from './preferences-sync.js';
import { createLocalOutbox } from './local-outbox.js';
import { createConversationHistory } from './conversation-history.js';

let mode = await storageMode().then(value => navigator.locks ? value : 'unavailable').catch(() => 'unavailable');
let backend = null;
let drafts;
let unresolvedMigration = [];
let recovery;
if (mode === 'postgres') {
  try {
    recovery = await openRecoveryStore();
    unresolvedMigration = await importRecovery(recovery, localStorage, (key, action) => navigator.locks.request(key, action),
      async () => !(await navigator.locks.query()).held.some(item => item.name?.startsWith('gleb006-draft-author:')));
    backend = await createMutationCoordinator(recovery, createTransport());
    drafts = await createPersistentDrafts(recovery, backend, await draftAuthor());
  } catch {
    recovery?.close();
    backend = null;
    mode = 'unavailable';
  }
}
const storage = createStorage(undefined, mode === 'browser' ? undefined : 'gleb006-device');
const model = createState(storage);
drafts ??= createDrafts(undefined, mode === 'browser' ? await draftAuthor() : undefined);
const { screen } = model;
const { applyTheme, applyScale, renderSettings, renderProfile } = createSettings(model, {
  render, save, backend, reconcilePreferences, preferenceStatus,
});
const { renderContactCard, renderEditor } = createContacts(model, {
  openChat, openCard, openEditor, render, saveContact, pendingContact, finishEditor, backend,
  recoveredCreation: editor => {
    const saved = backend?.recoveredCreation(editor);
    return saved && (model.data.contacts.find(item => item.id === saved.id) ?? { ...saved.details, ...saved });
  },
});
const renderList = createList(model, { openChat, openCard, renderSettings, contactPreview: id => histories.get(id)?.preview });
const renderChat = createChat(model, { render, renderList, openEditor, send, drafts, loadOlder, backend });
const histories = new Map();
const continuations = new Map();
let screenVersion = 0;
let listVersion = 0;
const conversationReads = new Map();
const reconciliation = new Set();
function history(id) {
  if (!histories.has(id)) histories.set(id, createConversationHistory());
  return histories.get(id);
}
const activeChat = (id, version = screenVersion) => version === screenVersion && screen.page === 'chat' && screen.activeId === id;
const preferenceFields = ['about', 'english', 'theme', 'notificationSound', 'interfaceScale'];
const preferences = backend && !model.storageProblem && createPreferenceSync(backend, preferenceSnapshot);
const lockedLocal = action => navigator.locks.request('gleb006-local-state:' + mode, action);
const localOutbox = mode === 'browser' && !model.storageProblem ? createLocalOutbox(model, lockedLocal, drafts) : null;

function preferenceStatus() {
  const stale = backend?.journalIsStale();
  return { status: stale ? 'journal_stale' : preferences?.status(), unresolved: stale || !!preferences?.pending().length };
}

function localPreferences(snapshot) {
  const profile = { ...snapshot.profile };
  for (const key of preferenceFields) delete profile[key];
  return { ...snapshot, profile, contacts: [] };
}

function preferenceSnapshot(preferences, full) {
  const profile = { ...model.data.profile };
  if (full) for (const key of preferenceFields) delete profile[key];
  model.replace({ ...model.data, profile: { ...profile, ...preferences } });
}

async function reconcilePreferences() {
  try {
    const reread = backend.journalIsStale();
    await backend.reload();
    if (reread) {
      render();
      return;
    }
    const ids = preferences.capture();
    if (ids.length) {
      if (confirm('Ответ на сохранение настроек не подтверждён. Применить ожидающие изменения к текущим настройкам?')) {
        await preferences.resolve(ids, true);
      } else if (confirm('Удалить ожидающие изменения и оставить текущие настройки сервера?')) {
        await preferences.resolve(ids, false);
      } else return;
    } else await preferences.observe().catch(() => {});
    applyTheme();
    applyScale();
    render();
  } catch { alert('Не удалось проверить сохранение настроек.'); }
}

async function save(fields, notify = true, baseline = model.data.profile, onOutcome = () => {}) {
  if (mode === 'unavailable') return false;
  const { photo, ...values } = fields;
  try {
    if (mode === 'browser') {
      if (await lockedLocal(() => model.modify(latest => ({ ...latest, profile: { ...latest.profile, ...fields } })))) return true;
    } else {
      if (Object.keys(values).length) {
        const outcome = await preferences.submitResult(values, baseline);
        onOutcome(outcome);
        if (!outcome.saved) return false;
      }
      if (photo !== undefined) {
        const saved = await updateDevice(latest => ({ ...latest, profile: { ...latest.profile, photo } }));
        if (!saved) return false;
        model.replace({ ...model.data, profile: { ...model.data.profile, photo } });
      }
      return true;
    }
  } catch { /* Report the failure without publishing the proposed values. */ }
  if (notify && !model.storageProblem) alert(backend
    ? 'Не удалось сохранить данные. Проверь подключение к серверу и ожидающие настройки.'
    : 'Не удалось сохранить данные в браузере. Освободите место в локальном хранилище и повторите попытку.');
  return false;
}

function updateDevice(transform) {
  return lockedLocal(() => {
    const loaded = storage.load();
    return !loaded.storageProblem && storage.write(transform(loaded.data ?? localPreferences(model.data)));
  });
}

function persistNavigation(update) {
  if (backend) {
    model.replace({ ...model.data, ...update });
    void updateDevice(latest => ({ ...latest, ...update })).catch(() => {});
  } else if (mode === 'browser') {
    const version = screenVersion;
    const page = screen.page;
    const displayedContacts = model.data.contacts;
    const displayedContact = page === 'chat' ? contact() : null;
    void lockedLocal(() => model.modify(latest => ({ ...latest, ...update }))).then(saved => {
      if (!saved || version !== screenVersion || page !== screen.page) return;
      const current = page === 'chat' ? contact() : null;
      if (current && JSON.stringify(current) !== JSON.stringify(displayedContact)) renderChat(true);
      if (screen.currentView !== 'profile' && JSON.stringify(model.data.contacts) !== JSON.stringify(displayedContacts)) renderList();
    }).catch(() => {});
  }
}
function contact() {
  return model.data.contacts.find(c => c.id === screen.activeId);
}
function setView(view) {
  screenVersion++;
  screen.currentView = view;
  screen.page = 'home';
  $('search').value = '';
  persistNavigation({view});
  render();
  if (backend && view !== 'profile') void refreshList();
}
function openChat(id) {
  const version = ++screenVersion;
  screen.activeId = id;
  screen.page = 'chat';
  persistNavigation({active: id});
  render();
  if (backend) void refreshConversation(id, version);
}

function openCard(id) {
  screenVersion++;
  screen.cardId = id;
  screen.page = 'card';
  render();
  $('cardBack')?.focus();
}

function replaceContact(updated, messages) {
  const previous = model.data.contacts.find(contact => contact.id === updated.id);
  if (previous?.revision > updated.revision && !messages) return;
  const { details, ...fields } = updated;
  const next = { ...previous, ...(previous?.revision > updated.revision ? {} : { ...details, ...fields }),
    ...(model.data.contactPhotos?.[updated.id] ? { photo: model.data.contactPhotos[updated.id] } : {}),
    messages: messages ?? previous?.messages ?? [] };
  const contacts = previous ? model.data.contacts.map(c => c.id === next.id ? next : c) : [...model.data.contacts, next];
  model.replace({ ...model.data, contacts });
}

async function refreshList() {
  const version = ++listVersion;
  try {
    const { contacts } = await backend.list();
    if (version !== listVersion) return;
    for (const { contact, messages } of contacts) {
      const view = history(contact.id);
      view.observe(messages[0]);
      replaceContact(contact);
      if (view.gap() && activeChat(contact.id)) void refreshConversation(contact.id, screenVersion);
    }
    if (screen.currentView !== 'profile') renderList();
  } catch {
    if (version === listVersion && !model.data.contacts.length && screen.currentView !== 'profile') {
      const retry = document.createElement('button');
      retry.className = 'btn';
      retry.textContent = 'Повторить загрузку контактов';
      retry.onclick = () => void refreshList();
      $('list').replaceChildren(retry);
    }
  }
}

async function refreshConversation(id, version, resume = false) {
  const view = history(id);
  const request = 'recent:' + version;
  const key = id + ':' + request;
  if (view.fetches.has(request)) {
    reconciliation.add(key);
    return view.fetches.get(request);
  }
  const generation = (conversationReads.get(id) ?? 0) + 1;
  conversationReads.set(id, generation);
  const draftVersion = drafts.version(id);
  const job = (async () => {
    let before = resume ? continuations.get(id) ?? null : null;
    let lastRecent;
    try {
      const receipts = backend.unapplied('send:' + id);
      for (const entry of receipts) view.acknowledge(entry.receipt.message);
      for (let count = 0; count < 4; count++) {
        const page = await backend.page(id, before);
        view.page(page, before);
        replaceContact(page.contact, view.messages);
        if (before === null) {
          lastRecent = page.messages.at(-1)?.sequence ?? 0;
          if (conversationReads.get(id) === generation) drafts.load(id, page.draft, draftVersion);
          if (view.gap() && view.highest > lastRecent && count === 0) continue;
        }
        before = page.before;
        if (!view.gap() || before === null || !activeChat(id, version)) break;
      }
      if (conversationReads.get(id) === generation) continuations.set(id, view.gap() ? before : null);
      if (!activeChat(id, version)) return;
      renderChat(true);
      renderList();
      for (const entry of receipts) await backend.applied(entry.id, entry.receipt);
      void drafts.flush(id).catch(() => { if (activeChat(id, version)) renderChat(true); });
    } catch {
      if (activeChat(id, version) && $('toast')) $('toast').textContent = 'Не удалось загрузить переписку. Повтори попытку.';
    }
  })().finally(() => {
    view.fetches.delete(request);
    if (reconciliation.delete(key) && activeChat(id, version)) void refreshConversation(id, version);
  });
  view.fetches.set(request, job);
  return job;
}

async function loadOlder(id) {
  const view = history(id);
  const before = view.cursor;
  if (before == null || view.fetches.has(before)) return;
  const version = screenVersion;
  const job = (async () => {
    try {
      const page = await backend.page(id, before);
      view.page(page, before);
      replaceContact(page.contact, view.messages);
      if (activeChat(id, version)) renderChat(true);
    } catch (error) {
      if (activeChat(id, version)) throw error;
    }
  })().finally(() => view.fetches.delete(before));
  view.fetches.set(before, job);
  return job;
}
loadOlder.available = id => histories.get(id)?.cursor != null;
loadOlder.gap = id => histories.get(id)?.gap();
loadOlder.reconcile = id => refreshConversation(id, screenVersion, true);

async function send(id, text, at, draftStamp, draftText, recovery) {
  if (!backend) {
    if (!localOutbox) throw Error('write_failed');
    return localOutbox.send(id, text, at, draftStamp, draftText);
  }
  const view = history(id);
  const accept = ({ message }) => { view.validate(message); return true; };
  const response = recovery ? await backend.retry(recovery, accept)
    : await backend.send(id, text, { owner: drafts.owner, contact: id, stamp: draftStamp, draftText }, accept);
  const { message } = response;
  view.acknowledge(message);
  const current = model.data.contacts.find(item => item.id === id);
  if (current) model.replace({ ...model.data, contacts: model.data.contacts.map(item => item.id === id
    ? { ...item, messages: view.messages } : item) });
  await drafts.reload();
  await backend.applied(recovery?.id, response);
  if (view.gap() && activeChat(id)) void refreshConversation(id, screenVersion);
  return message;
}

function pendingContact(id) {
  return backend ? [...backend.recoverable(id ? 'edit:' + id : 'create'), ...(!id ? backend.creationsToRecover() : [])] : [];
}
function finishEditor(response) {
  if (response?.receipt) return backend.applied(undefined, response.receipt).catch(() => {});
}

async function saveContact(updated, original, snapshot, retry, editor) {
  if (!backend) {
    const merge = item => {
      const changes = Object.fromEntries(Object.entries(updated).filter(([field, value]) =>
        field !== 'messages' && field !== 'photo' && value !== original[field]));
      const current = { ...item, ...changes };
      if (updated.photo !== original.photo) {
        if (updated.photo) current.photo = updated.photo;
        else delete current.photo;
      }
      return current;
    };
    if (mode !== 'browser' || !await lockedLocal(() => model.modify(latest => ({
      ...latest, ...(snapshot.active === undefined ? {} : { active: snapshot.active }),
      contacts: original ? latest.contacts.map(item => item.id === updated.id
        ? merge(item) : item) : [...latest.contacts, updated],
    })))) throw Error('write_failed');
    return updated;
  }
  const { name, source, character, history, mode: contactMode, localAbout, useProfile } = updated;
  const input = { name, expectedRevision: original?.revision ?? 0, details: { source, character, history, mode: contactMode, localAbout, useProfile } };
  const id = retry?.path.split('/').at(-1) ?? original?.id ?? crypto.randomUUID();
  try {
    const result = await (retry ? backend.retry(retry) : original ? backend.edit(id, input) : backend.create(id, input, editor));
    if (!result) return null;
    const { contact } = result;
    replaceContact(contact);
    if (retry?.scope === 'create') await backend.bindEditor(editor, contact);
    if (!retry && updated.photo !== (original?.photo || undefined)) {
      if (await updateDevice(latest => {
        const photos = { ...latest.contactPhotos };
        if (updated.photo) photos[id] = updated.photo;
        else delete photos[id];
        return { ...latest, contactPhotos: photos };
      })) {
        model.replace({ ...model.data, contactPhotos: { ...model.data.contactPhotos, [id]: updated.photo },
          contacts: model.data.contacts.map(item => {
            if (item.id !== id) return item;
            const { photo: previousPhoto, ...rest } = item;
            return updated.photo ? { ...rest, photo: updated.photo } : rest;
          }) });
      }
      else alert('Настройки контакта сохранены. Фотографию не удалось сохранить в этом браузере.');
    }
    if (!original || retry?.scope === 'create') {
      return { ...model.data.contacts.find(item => item.id === id), receipt: result };
    }
    await backend.applied(retry?.id, result);
    if (retry) return contact;
    return model.data.contacts.find(item => item.id === id);
  } catch (error) {
    if (error.code === 'revision_conflict') {
      try {
        const latest = await backend.page(id);
        replaceContact(latest.contact);
        error.revision = latest.contact.revision;
      } catch { /* The original conflict remains authoritative. */ }
    }
    throw error;
  }
}

function render() {
  $('title').textContent = tabs[screen.currentView];
  $('addBtn').hidden = screen.currentView === 'profile';
  $('searchBox').hidden = screen.currentView === 'profile';
  $('search').setAttribute('aria-label', screen.currentView === 'contacts' ? 'Поиск контактов' : 'Поиск чатов');
  for (const button of $('nav').children) {
    if (button.dataset.view === screen.currentView) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  renderList();
  $('app').classList.toggle('detail', screen.page !== 'home');
  if (screen.page === 'edit') return renderEditor();
  if (screen.page === 'profile') return renderProfile();
  if (screen.page === 'card') return renderContactCard();
  if (screen.page === 'chat' && contact()) return renderChat();
  if (screen.currentView === 'profile') {
    show('<section class="empty">' + icon('user') + '<h2>Настройки приложения</h2></section>');
    return;
  }
  if (screen.currentView === 'contacts') {
    show('<section class="empty">' + icon('contacts') + '<h2>Выбери контакт</h2></section>');
    return;
  }
  show('<section class="empty">' + icon('chats') + '<h2>Открой переписку</h2><p>Выбери персонажа в списке.</p></section>');
}

function openEditor(id = null) {
  screenVersion++;
  screen.editing = id;
  screen.editorFrom = screen.page;
  screen.page = 'edit';
  render();
}

$('addBtn').innerHTML = icon('add');
$('searchIcon').innerHTML = icon('search');
$('search').oninput = renderList;
for (const [view, label] of Object.entries(tabs)) {
  const button = document.createElement('button');
  button.dataset.view = view;
  button.innerHTML = icon(view) + '<span>' + label + '</span>';
  button.onclick = () => setView(view);
  $('nav').append(button);
}
$('addBtn').onclick = () => openEditor();
if (window.visualViewport) {
  function resizeViewport() {
    const viewport = window.visualViewport;
    $('app').style.setProperty('--viewport', viewport.scale === 1 ? viewport.height + 'px' : '100dvh');
    const messages = $('messages');
    if (messages && document.activeElement === $('draft')) messages.scrollTop = messages.scrollHeight;
  }
  window.visualViewport.addEventListener('resize', resizeViewport);
  resizeViewport();
}
applyTheme();
applyScale();
if (mode === 'unavailable') {
  $('nav').inert = true;
  $('addBtn').disabled = true;
  $('search').disabled = true;
  show('<section class="empty"><p>Сервер или хранилище восстановления недоступны.</p><button class="btn" id="retryStartup">Повторить</button></section>');
  $('retryStartup').onclick = () => location.reload();
} else if (model.storageProblem) showStorageRecovery(model);
else {
  if (localOutbox) await localOutbox.recover().catch(() => {});
  if (backend) {
    try {
      await preferences.refresh();
      applyTheme();
      applyScale();
    } catch { /* Contact listing will independently report storage failure. */ }
  }
  render();
  if (backend) {
    void refreshList();
    backend.subscribe(async notice => {
      await drafts.reload();
      if (notice?.kind === 'confirmed' && typeof notice.scope === 'string') {
        const [type, id] = notice.scope.split(':');
        if (type !== 'preference' && (type !== 'draft' || activeChat(id))) {
          if (type !== 'draft') void refreshList();
          if (activeChat(id)) { void refreshConversation(id, screenVersion); return; }
        }
        if (type === 'preference') void preferences.observe().then(() => {
          applyTheme();
          applyScale();
          if (screen.currentView === 'profile' && !$('scaleSheet')?.open) renderList();
        }).catch(() => {});
      }
      if (screen.page === 'chat' && contact()) renderChat(true);
    });
    if (unresolvedMigration.length) {
      const message = document.createElement('p');
      message.textContent = 'Некоторые прежние записи восстановления сохранены отдельно. Они не были отправлены.';
      message.setAttribute('role', 'status');
      const exportButton = document.createElement('button');
      exportButton.type = 'button';
      exportButton.textContent = 'Сохранить записи для проверки';
      exportButton.onclick = async () => {
        const records = await exportUnresolvedRecovery(recovery, localStorage, unresolvedMigration).catch(() => null);
        if (!records) {
          message.firstChild.textContent = 'Не удалось прочитать записи восстановления. Повтори попытку.';
          return;
        }
        const url = URL.createObjectURL(new Blob([JSON.stringify(records)], { type: 'application/json' }));
        const file = document.createElement('a');
        file.href = url;
        file.download = 'gleb-recovery-quarantine.json';
        file.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      };
      message.append(' ', exportButton);
      $('app').before(message);
    }
  }
}
