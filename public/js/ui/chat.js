import { $, avatar, esc, icon, iconButton, show } from './dom.js';
import { outgoingMessage } from '../messages.js';

export function createChat(model, { render, renderList, openEditor, send, drafts, loadOlder, backend }) {
  const timeFormat = new Intl.DateTimeFormat('ru', {hour: '2-digit', minute: '2-digit'});
  let toastTimer;
  const sending = new Set();
  const sendStatus = new Map();
  const draftTimers = new Map();

  function renderChat(preserve = false) {
    const previousDraft = preserve ? $('draft') : null;
    const previousHistory = preserve ? $('messages') : null;
    const focused = previousDraft && document.activeElement === previousDraft;
    const selection = focused ? [previousDraft.selectionStart, previousDraft.selectionEnd, previousDraft.selectionDirection] : null;
    const scrollTop = previousHistory?.scrollTop;
    const pinned = previousHistory && previousHistory.scrollHeight - previousHistory.clientHeight - scrollTop <= 2;
    const historyTop = previousHistory?.getBoundingClientRect().top;
    const anchor = previousHistory && !pinned && [...previousHistory.querySelectorAll('[data-message-id]')]
      .find(item => item.getBoundingClientRect().bottom > historyTop);
    const anchorOffset = anchor && anchor.getBoundingClientRect().top - historyTop;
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
    if (preserve) $('main').querySelector('.screen').style.animation = 'none';
    $('toast').textContent = sendStatus.get(c.id) ?? '';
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
      if (message.id && [...messages.querySelectorAll('[data-message-id]')].some(item => item.dataset.messageId === message.id)) return;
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
      if (message.id) bubble.dataset.messageId = message.id;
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
    if (loadOlder.available(c.id)) {
      const older = document.createElement('button');
      older.type = 'button';
      older.className = 'btn';
      older.textContent = 'Показать предыдущие сообщения';
      older.onclick = async () => {
        older.disabled = true;
        try { await loadOlder(c.id); } catch { notify('Не удалось загрузить сообщения. Повтори попытку.'); }
        finally { older.disabled = false; }
      };
      messages.prepend(older);
    }
    if (loadOlder.gap?.(c.id)) {
      const gap = document.createElement('button');
      gap.type = 'button';
      gap.className = 'btn';
      gap.textContent = 'Загрузить пропущенные сообщения';
      gap.onclick = () => void loadOlder.reconcile(c.id);
      messages.prepend(gap);
    }
    $('back').onclick = () => { model.screen.page = 'home'; render(); };
    $('config').onclick = () => openEditor(c.id);

    function notify(message) {
      const toast = $('toast');
      if (!toast || !messages.isConnected) return;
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
    draft.value = drafts.value(c.id);
    let displayedStamp = drafts.stamp(c.id);
    let draftWrite = Promise.resolve(true);
    const form = $('send');
    const mic = $('mic');
    const sendButton = $('sendButton');
    sendButton.disabled = sending.has(c.id);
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
    const recovery = document.createElement('div');
    function showRecovery() {
      if (!draft.isConnected) return;
      recovery.replaceChildren();
      function action(label, run) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn';
        button.textContent = label;
        button.onclick = run;
        recovery.append(button);
      }
      if (backend?.journalIsStale()) action('Перечитать записи восстановления', async () => {
        try { await backend.reload(); } catch { notify('Записи восстановления недоступны. Повтори проверку.'); }
        showRecovery();
      });
      const state = drafts.status(c.id);
      if (state === 'projection_unconfirmed') action('Проверить черновик на сервере', async () => {
        try { await drafts.flush(c.id); } catch { notify('Текущий черновик на сервере не подтверждён.'); }
        if (model.screen.page === 'chat' && model.screen.activeId === c.id) renderChat(true);
      });
      if (backend && state === 'failed') action('Повторить сохранение черновика', async () => {
        try { await drafts.flush(c.id); } catch { notify('Черновик остался в браузере.'); }
        if (model.screen.page === 'chat' && model.screen.activeId === c.id) renderChat(true);
      });
      if (state === 'conflicted') action('Сохранить этот черновик вместо текущего', async () => {
        try {
          await drafts.rebase(c.id, (await backend.page(c.id)).draft);
          await drafts.flush(c.id);
          if (model.screen.page === 'chat' && model.screen.activeId === c.id) renderChat(true);
        } catch { notify('Черновик остался в браузере.'); }
      });
      for (const entry of drafts.recoverable(c.id)) action('Восстановить черновик из другой вкладки', () => {
        if (draft.value && !confirm('Заменить текст в поле ввода сохранённым черновиком?')) return;
        draft.value = entry.text;
        draft.oninput();
      });
      for (const previous of backend?.recoverable('send:' + c.id) ?? []) {
        action('Повторить исходное сообщение: ' + JSON.parse(previous.encoded).text.slice(0, 40), () => void submit(previous));
      }
      const preserved = backend?.serverDraftsToReview(c.id) ?? [];
      if (preserved.length) action('Черновик на сервере оставлен без изменений', async () => {
        await Promise.all(preserved.map(entry => backend.keepServerDraft(entry.id)));
        showRecovery();
      });
      if (preserved.length || drafts.preserved?.(c.id)) action('Восстановить текст с сервера', async () => {
        try {
          const current = await backend.page(c.id);
          if (!draft.isConnected || (draft.value && !confirm('Заменить текст в поле ввода черновиком с сервера?'))) return;
          draft.value = current.draft;
          draft.oninput();
        } catch { notify('Не удалось загрузить черновик с сервера.'); }
      });
    }
    if (backend || drafts.recoverable(c.id).length) {
      form.before(recovery);
      showRecovery();
    }
    draft.onfocus = () => toggleAttachments(false);
    draft.oninput = () => {
      draftWrite = Promise.resolve(drafts.set(c.id, draft.value));
      displayedStamp = drafts.stamp(c.id);
      void draftWrite.then(saved => {
        if (!saved) notify('Черновик не сохранён. Оставь чат открытым или скопируй текст.');
      });
      updateComposer();
      if (backend) {
        clearTimeout(draftTimers.get(c.id));
        draftTimers.set(c.id, setTimeout(() => {
          draftTimers.delete(c.id);
          void drafts.flush(c.id).catch(error => {
            if (model.screen.page === 'chat' && model.screen.activeId === c.id) {
              renderChat(true);
              $('toast').textContent = error.code === 'draft_unconfirmed'
                ? 'Текущий черновик на сервере не подтверждён.' : 'Черновик остался в браузере.';
            }
          });
        }, 120));
      }
    };
    if (draft.value) updateComposer();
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
    async function submit(recovery) {
      if (sending.has(c.id)) return;
      const raw = draft.value;
      const message = outgoingMessage(recovery ? JSON.parse(recovery.encoded).text : raw);
      if (!message) return;
      sending.add(c.id);
      sendStatus.delete(c.id);
      sendButton.disabled = true;
      try {
        if (!recovery) {
          if (!await draftWrite) throw Error('write_failed');
          if (backend && displayedStamp && (drafts.stamp(c.id) !== displayedStamp || drafts.value(c.id) !== raw)) {
            throw Object.assign(Error('Draft changed'), { code: 'draft_already_submitted' });
          }
          if ((!displayedStamp || drafts.value(c.id) !== raw) && !await drafts.set(c.id, raw)) throw Error('write_failed');
        }
        const stamp = recovery ? recovery.context?.stamp : drafts.stamp(c.id);
        const sentDraft = recovery ? recovery.context?.draftText : raw;
        const saved = await send(c.id, message.text, message.at, stamp, sentDraft, recovery);
        if (!saved) { showRecovery(); return; }
        if (backend) {
          if (model.screen.page === 'chat' && model.screen.activeId === c.id) renderChat(true);
        } else if (draft.isConnected) {
          const clear = drafts.clearSent(c.id, sentDraft, stamp) || !drafts.value(c.id);
          clearTimeout(toastTimer);
          $('toast').textContent = '';
          $('noMessages')?.remove();
          appendMessage(saved, true);
          if (clear && draft.value === raw) draft.value = '';
          updateComposer();
          draft.focus();
          messages.scrollTop = messages.scrollHeight;
        }
        renderList();
      } catch (error) {
        if (backend) sendStatus.set(c.id, error.code === 'draft_already_submitted'
          ? 'Эта версия черновика уже отправлена или изменилась. Проверь переписку и ожидающие операции.'
          : error.code === 'recovery_missing' ? 'Запись восстановления недоступна. Проверь переписку перед повтором.'
            : 'Не удалось подтвердить отправку. Текст остался в поле ввода.');
        if (backend && model.screen.page === 'chat' && model.screen.activeId === c.id) {
          renderChat(true);
        } else if (draft.isConnected) {
          toggleAttachments(false);
          notify('Не удалось сохранить сообщение. Текст остался в поле ввода. Освободите место и повторите отправку.');
          showRecovery();
          draft.focus();
        }
      } finally {
        sending.delete(c.id);
        sendButton.disabled = false;
        if (model.screen.page === 'chat' && model.screen.activeId === c.id && $('sendButton')) $('sendButton').disabled = false;
      }
    }
    $('send').onsubmit = event => {
      event.preventDefault();
      void submit();
    };
    if (selection) {
      draft.focus({ preventScroll: true });
      draft.setSelectionRange(...selection);
    }
    if (scrollTop !== undefined && !pinned) {
      const current = anchor && [...messages.querySelectorAll('[data-message-id]')]
        .find(item => item.dataset.messageId === anchor.dataset.messageId);
      if (current) messages.scrollTop += current.getBoundingClientRect().top - messages.getBoundingClientRect().top - anchorOffset;
      else messages.scrollTop = scrollTop;
    }
  }
  return renderChat;
}
