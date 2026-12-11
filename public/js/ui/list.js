import { $, avatar, esc } from './dom.js';
import { filterContacts } from '../contacts.js';

export function createList(model, { openChat, openCard, renderSettings, contactPreview = () => undefined }) {
  const { screen } = model;

  const timeFormat = new Intl.DateTimeFormat('ru', {hour: '2-digit', minute: '2-digit'});
  const dateFormat = new Intl.DateTimeFormat('ru', {day: 'numeric', month: 'short'});
  function messageTime(message) {
    if (!message?.at) return '';
    const date = new Date(message.at);
    if (!Number.isFinite(date.getTime())) return '';
    const format = date.toDateString() === new Date().toDateString() ? timeFormat : dateFormat;
    return '<time datetime="' + date.toISOString() + '">' + esc(format.format(date)) + '</time>';
  }
  function renderList() {
    if (screen.currentView === 'profile') return renderSettings();
    const isChats = screen.currentView === 'chats';
    const query = $('search').value.trim();
    const visible = filterContacts(model.data.contacts, query, isChats, contactPreview);
    const list = $('list');
    list.replaceChildren();
    if (!visible.length) {
      list.innerHTML = '<p class="list-empty">' + (query ? 'Ничего не найдено' : isChats ? 'Пока нет чатов' : 'Пока нет контактов') + '</p>';
      return;
    }
    for (const c of visible) {
      const last = contactPreview(c.id) ?? c.messages.at(-1);
      const preview = isChats ? last?.text || 'Новый контакт' : c.source || '';
      const row = document.createElement('div');
      row.className = 'contact-row' + ((screen.page === 'chat' && c.id === screen.activeId || screen.page === 'card' && c.id === screen.cardId) ? ' selected' : '');
      row.innerHTML = '<button type="button" class="contact">' + avatar(c)
        + '<span class="meta"><span class="meta-top"><strong>' + esc(c.name) + '</strong>'
        + (isChats ? messageTime(last) : '') + '</span>' + (preview ? '<small>' + esc(preview) + '</small>' : '')
        + '</span></button>';
      const button = row.firstElementChild;
      button.dataset.contactId = c.id;
      button.onclick = () => isChats ? openChat(c.id) : openCard(c.id);
      list.append(row);
    }
  }
  return renderList;
}
