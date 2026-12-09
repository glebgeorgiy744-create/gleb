import { createStorage } from './storage.js';
import { createState, tabs } from './state.js';
import { $, icon, show } from './ui/dom.js';
import { createSettings } from './ui/settings.js';
import { createContacts } from './ui/contacts.js';
import { createList } from './ui/list.js';
import { createChat } from './ui/chat.js';
import { showStorageRecovery } from './ui/recovery.js';

const model = createState(createStorage());
const { screen } = model;
const { applyTheme, applyScale, renderSettings, renderProfile } = createSettings(model, { render, save });
const { renderContactCard, renderEditor } = createContacts(model, { openChat, openCard, openEditor, render, save });
const renderList = createList(model, { openChat, openCard, renderSettings });
const renderChat = createChat(model, { render, renderList, openEditor, save });

function save(snapshot, notify = true) {
  if (model.commit(snapshot)) return true;
  if (notify && !model.storageProblem) alert('Не удалось сохранить данные в браузере. Освободите место в локальном хранилище и повторите попытку.');
  return false;
}

function persistNavigation(update) {
  // Navigation stays usable even when its optional resume preferences cannot be saved.
  model.commit({ ...model.data, ...update });
}
function contact() {
  return model.data.contacts.find(c => c.id === screen.activeId);
}
function setView(view) {
  screen.currentView = view;
  screen.page = 'home';
  $('search').value = '';
  persistNavigation({view});
  render();
}
function openChat(id) {
  screen.activeId = id;
  screen.page = 'chat';
  persistNavigation({active: id});
  render();
}

function openCard(id) {
  screen.cardId = id;
  screen.page = 'card';
  render();
  $('cardBack')?.focus();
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
if (model.storageProblem) showStorageRecovery(model);
else render();
