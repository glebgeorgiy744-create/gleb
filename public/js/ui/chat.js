import { $, avatar, esc, icon, iconButton, show } from './dom.js';
import { outgoingMessage, withMessage } from '../messages.js';

export function createChat(model, { render, renderList, openEditor, save }) {
  const timeFormat = new Intl.DateTimeFormat('ru', {hour: '2-digit', minute: '2-digit'});
  let toastTimer;

  function renderChat() {
    const c = model.data.contacts.find(contact => contact.id === model.screen.activeId);
    show('<section class="screen"><header class="header">'
      + iconButton('back', 'back', 'К списку')
      + '<button class="identity" id="config" aria-label="Настройки персонажа">' + avatar(c)
      + '<strong>' + esc(c.name) + '</strong></button>' + iconButton('call', 'phone', 'Позвонить')
      + '</header><div class="messages" id="messages" role="log" aria-label="Сообщения"></div>'
      + '<div class="compose-area"><div id="toast" class="toast" role="status"></div>'
      + '<div class="attach-menu" id="attachMenu" hidden><button type="button" id="gallery">' + icon('photo')
      + 'Выбрать фото из галереи</button><button type="button" id="camera">' + icon('camera')
      + 'Сделать фото</button></div><form class="composer" id="send">'
      + iconButton('attach', 'clip', 'Вложения', 'aria-expanded="false" aria-controls="attachMenu"')
      + '<textarea id="draft" rows="1" autocomplete="off" aria-label="Сообщение" placeholder="Сообщение"></textarea>'
      + '<div class="composer-action">' + iconButton('mic', 'mic', 'Голосовое сообщение')
      + '<button class="icon send" id="sendButton" type="submit" aria-label="Отправить" inert>' + icon('send')
      + '</button></div></form></div></section>');
    const messages = $('messages');
    const groupInterval = 5 * 60 * 1000;
    const fullDate = new Intl.DateTimeFormat('ru', {day: 'numeric', month: 'long', year: 'numeric'});
    function dayLabel(date) {
      const now = new Date();
      if (date.toDateString() === now.toDateString()) return 'Сегодня';
      now.setDate(now.getDate() - 1);
      return date.toDateString() === now.toDateString() ? 'Вчера' : fullDate.format(date);
    }
    let previousDate = null;
    let previousBubble = null;
    function appendMessage(message, isNew = false) {
      const date = message.at != null && message.at !== '' ? new Date(message.at) : null;
      const validDate = date && Number.isFinite(date.getTime()) ? date : null;
      const newDay = validDate && validDate.toDateString() !== previousDate?.toDateString();
      const startsGroup = validDate && (newDay || Math.abs(validDate - previousDate) >= groupInterval);
      if (newDay) {
        const stamp = document.createElement('time');
        stamp.className = 'message-date';
        const localDate = new Date(validDate.getTime() - validDate.getTimezoneOffset() * 60000);
        stamp.dateTime = localDate.toISOString().slice(0, 10);
        stamp.textContent = dayLabel(validDate);
        messages.append(stamp);
      }
      const role = message.role === 'user' ? 'user' : 'bot';
      const bubble = document.createElement('div');
      bubble.className = 'bubble ' + role;
      if (!startsGroup && previousBubble?.classList.contains(role)) {
        previousBubble.classList.add('join-next');
        bubble.classList.add('continuation');
      }
      if (isNew) bubble.classList.add('is-new');
      const text = document.createElement('span');
      text.className = 'bubble-text';
      text.textContent = message.text;
      bubble.append(text);
      if (validDate) {
        const time = document.createElement('time');
        time.className = 'bubble-time';
        time.dateTime = validDate.toISOString();
        time.textContent = timeFormat.format(validDate);
        bubble.append(time);
      }
      messages.append(bubble);
      previousDate = validDate;
      previousBubble = bubble;
    }
    if (c.messages.length) c.messages.forEach(message => appendMessage(message));
    else messages.innerHTML = '<p class="muted" id="noMessages">История сообщений пока пуста.</p>';
    messages.scrollTop = messages.scrollHeight;
    $('back').onclick = () => { model.screen.page = 'home'; render(); };
    $('config').onclick = () => openEditor(c.id);

    function notify(message) {
      const toast = $('toast');
      clearTimeout(toastTimer);
      toast.textContent = message;
      toastTimer = setTimeout(() => { toast.textContent = ''; }, 4500);
    }
    function toggleAttachments(open) {
      $('attachMenu').hidden = !open;
      $('attach').setAttribute('aria-expanded', String(open));
      if (open) $('toast').textContent = '';
    }
    $('attach').onclick = () => toggleAttachments($('attachMenu').hidden);
    $('call').onclick = () => { toggleAttachments(false); notify('Звонки пока недоступны.'); };
    $('mic').onclick = () => { toggleAttachments(false); notify('Голосовые сообщения пока недоступны.'); };
    for (const [id, message] of [
      ['gallery', 'Выбор и отправка фотографий пока недоступны.'],
      ['camera', 'Съёмка и отправка фотографий пока недоступны.']
    ]) {
      $(id).onclick = () => {
        toggleAttachments(false);
        $('attach').focus();
        notify(message);
      };
    }
    $('main').querySelector('.screen').addEventListener('keydown', event => {
      if (event.key === 'Escape' && !$('attachMenu').hidden) {
        toggleAttachments(false);
        $('attach').focus();
      }
    });
    const draft = $('draft');
    const form = $('send');
    const mic = $('mic');
    const sendButton = $('sendButton');
    function resizeDraft() {
      const wasAtBottom = messages.scrollHeight - messages.clientHeight - messages.scrollTop <= 2;
      draft.style.height = 'auto';
      draft.style.height = (draft.scrollHeight + draft.offsetHeight - draft.clientHeight) + 'px';
      if (wasAtBottom) messages.scrollTop = messages.scrollHeight;
    }
    function updateComposer() {
      const hasText = Boolean(draft.value.trim());
      mic.inert = hasText;
      sendButton.inert = !hasText;
      resizeDraft();
    }
    draft.onfocus = () => toggleAttachments(false);
    draft.oninput = updateComposer;
    draft.onkeydown = event => {
      if (event.key !== 'Enter' || event.shiftKey || event.isComposing || event.keyCode === 229
          || matchMedia('(pointer: coarse)').matches) return;
      event.preventDefault();
      if (draft.value.trim()) form.requestSubmit();
    };
    if ('ResizeObserver' in window) {
      let width = draft.clientWidth;
      const observer = new ResizeObserver(() => {
        if (!draft.isConnected) return observer.disconnect();
        if (width === draft.clientWidth) return;
        resizeDraft();
        width = draft.clientWidth;
      });
      observer.observe(form);
    }
    $('send').onsubmit = event => {
      event.preventDefault();
      const message = outgoingMessage(draft.value);
      if (!message) return;
      if (!save(withMessage(model.data, c.id, message), false)) {
        toggleAttachments(false);
        notify('Не удалось сохранить сообщение. Текст остался в поле ввода. Освободите место и повторите отправку.');
        draft.focus();
        return;
      }
      clearTimeout(toastTimer);
      $('toast').textContent = '';
      $('noMessages')?.remove();
      appendMessage(message, true);
      draft.value = '';
      updateComposer();
      draft.focus();
      messages.scrollTop = messages.scrollHeight;
      renderList();
    };
  }
  return renderChat;
}
