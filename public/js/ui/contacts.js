import { $, avatar, esc, icon, iconButton, photoMarkup, show } from './dom.js';
import { updateContact } from '../contacts.js';
import { resizeProfilePhoto } from '../photos.js';

export function createContacts(model, { openChat, openCard, openEditor, render, saveContact, pendingContact,
  recoveredCreation, finishEditor, backend }) {
  const { screen } = model;

  function renderContactCard() {
    const c = model.data.contacts.find(item => item.id === screen.cardId);
    if (!c) { screen.page = 'home'; return render(); }
    show('<section class="panel contact-card" aria-labelledby="cardName">'
      + '<div class="card-toolbar">' + iconButton('cardBack', 'back', 'К списку контактов')
      + iconButton('cardEdit', 'edit', 'Изменить') + '</div>'
      + '<header class="card-heading">' + avatar(c) + '<h2 id="cardName">' + esc(c.name) + '</h2>'
      + (c.source ? '<p class="card-source">' + esc(c.source) + '</p>' : '')
      + (c.character ? '<p class="card-character">' + esc(c.character) + '</p>' : '')
      + '</header><div class="card-actions">'
      + '<button type="button" class="btn" id="cardCall">' + icon('phone') + 'Позвонить</button>'
      + '<button type="button" class="btn" id="cardChat">' + icon('chats') + 'Написать</button>'
      + '</div><p class="muted card-call-note" id="cardCallNote" role="status"></p>'
      + '<section class="card-history"><h3>История вызовов</h3><p class="muted">Вызовов пока нет</p></section></section>');
    $('cardBack').onclick = () => {
      screen.page = 'home';
      render();
      const row = Array.from($('list').querySelectorAll('[data-contact-id]'))
        .find(button => button.dataset.contactId === c.id);
      (row || $('addBtn')).focus();
    };
    $('cardCall').onclick = () => {
      $('cardCallNote').textContent = 'Звонки пока недоступны.';
    };
    $('cardEdit').onclick = () => { openEditor(c.id); $('cancel').focus(); };
    $('cardChat').onclick = () => openChat(c.id);
  }

  function renderEditor() {
    const index = model.data.contacts.findIndex(item => item.id === screen.editing);
    const c = model.data.contacts[index];
    const editorKey = 'gleb006-creation-editor';
    const editor = !c && (sessionStorage.getItem(editorKey) ?? crypto.randomUUID());
    if (editor) sessionStorage.setItem(editorKey, editor);
    let bound = c ?? recoveredCreation(editor);
    show(`<section class="panel editor-panel" aria-labelledby="editorTitle">
      ${iconButton('cancel', 'back', 'Назад')}
      <h2 id="editorTitle">${c ? 'Настройки контакта' : 'Новый контакт'}</h2>
      <div class="editor-photo">
        <div id="editorAvatar"></div>
        <input type="file" id="contactPhotoFile" accept="image/*" hidden>
        <div class="editor-photo-actions">
          <button type="button" class="btn" id="changeContactPhoto">Изменить фотографию</button>
          <button type="button" class="btn" id="removeContactPhoto" hidden>Удалить фотографию</button>
        </div>
        <p class="hint" id="contactPhotoStatus" role="status"></p>
      </div>
      <p class="muted">Характер и общая история пока вводятся вручную. Автогенерация по имени персонажа появится после подключения ИИ.</p>
      <label class="field">Имя в списке контактов<input id="name" placeholder="Например: Уолтер"></label>
      <label class="field">Персонаж и источник<input id="source" placeholder="Уолтер Уайт — Во все тяжкие"></label>
      <label class="field">Характер персонажа<textarea id="character" placeholder="Манера речи, привычки, ценности, особенности характера"></textarea></label>
      <label class="field">Кто вы друг другу и что пережили вместе<textarea id="history" placeholder="Мы дружим много лет. Вчера он отменил встречу..."></textarea></label>
      <label class="field">Режим общения<select id="mode"><option value="ru">Обычное общение на русском</option><option value="en">Общение на английском</option><option value="learn">Постепенное погружение в английский</option></select></label>
      <fieldset class="editor-profile">
        <legend>Что персонаж знает обо мне</legend>
        <label class="profile-switch">
          <span>Использовать общий профиль</span>
          <input type="checkbox" id="useProfile" role="switch" aria-describedby="profileHelp">
          <span class="switch-track" aria-hidden="true"></span>
        </label>
        <label class="field"><span id="localAboutLabel"></span>
          <textarea id="localAbout" aria-describedby="profileHelp" placeholder="Вымышленная биография или другое описание"></textarea>
        </label>
        <p class="hint" id="profileHelp"></p>
      </fieldset>
      <div class="row end"><button type="button" class="btn" id="cancel2">Отмена</button>
        <button type="button" class="btn primary" id="saveContact">${c ? 'Сохранить' : 'Создать контакт'}</button>
      </div></section>`);

    const fields = ['name', 'source', 'character', 'history', 'mode', 'localAbout'];
    let revision = bound?.revision;
    let conflictRevision;
    const initial = bound;
    for (const key of fields) $(key).value = initial?.[key] || (key === 'mode' ? 'ru' : '');
    const displayed = Object.fromEntries(fields.map(key => [key, $(key).value]));
    const useProfile = $('useProfile');
    useProfile.checked = initial?.useProfile ?? true;
    function updateProfileLabels() {
      $('localAboutLabel').textContent = useProfile.checked
        ? 'Дополнительная информация обо мне' : 'Индивидуальная информация обо мне';
      $('profileHelp').textContent = useProfile.checked
        ? 'Эти сведения дополняют общий профиль. При расхождении у сведений из этого поля приоритет.'
        : 'Персонажу доступны только сведения из этого поля.';
    }
    useProfile.onchange = updateProfileLabels;
    updateProfileLabels();

    let photo = c?.photo || '';
    const fileInput = $('contactPhotoFile');
    const changePhoto = $('changeContactPhoto');
    const removePhoto = $('removeContactPhoto');
    const photoStatus = $('contactPhotoStatus');
    const saveButton = $('saveContact');
    function updateAvatar() {
      $('editorAvatar').innerHTML = avatar({name: $('name').value.trim(), photo});
      removePhoto.hidden = !photoMarkup(photo);
    }
    updateAvatar();
    $('name').oninput = updateAvatar;
    changePhoto.onclick = () => fileInput.click();
    fileInput.onchange = async () => {
      const file = fileInput.files[0];
      fileInput.value = '';
      if (!file || changePhoto.disabled) return;
      changePhoto.disabled = removePhoto.disabled = saveButton.disabled = true;
      photoStatus.textContent = 'Подготовка фотографии…';
      try {
        const prepared = await resizeProfilePhoto(file);
        if (!fileInput.isConnected) return;
        photo = prepared;
        updateAvatar();
        photoStatus.textContent = 'Фотография выбрана.';
      } catch (error) {
        photoStatus.textContent = error.message || 'Не удалось обработать фотографию.';
      } finally {
        changePhoto.disabled = removePhoto.disabled = saveButton.disabled = false;
      }
    };
    removePhoto.onclick = () => {
      photo = '';
      updateAvatar();
      photoStatus.textContent = 'Фотография удалена.';
      changePhoto.focus();
    };

    $('cancel').onclick = $('cancel2').onclick = () => {
      if (editor) sessionStorage.removeItem(editorKey);
      screen.page = screen.editorFrom;
      render();
      if (screen.page === 'card') $('cardEdit')?.focus();
    };
    async function submit(retry) {
      const data = Object.fromEntries(fields.map(key => [
        key, $(key).value === displayed[key] ? initial?.[key] ?? displayed[key] : $(key).value,
      ]));
      if (!data.name.trim() && !retry) {
        alert('Укажи имя контакта');
        $('name').focus();
        return;
      }
      if (!retry && (data.name.length > 120 || ['source','character','history','localAbout'].some(key => data[key].length > 4000))) {
        photoStatus.textContent = 'Имя может содержать до 120 символов, остальные текстовые поля — до 4000.';
        return;
      }
      const showChat = (!c && screen.currentView !== 'contacts') || screen.editorFrom === 'chat';
      const { contact: updated, snapshot } = updateContact(model.data, bound, data, useProfile.checked, photo, showChat);
      if (!retry && conflictRevision !== undefined) {
        if (!confirm('Контакт изменился. Всё равно заменить его данными из этой формы?')) return;
        revision = conflictRevision;
        conflictRevision = undefined;
      }
      saveButton.disabled = true;
      changePhoto.disabled = removePhoto.disabled = true;
      let saved;
      try {
        saved = await saveContact(updated, bound && { ...bound, revision }, snapshot, retry, editor);
      } catch (error) {
        if (saveButton.isConnected) {
          renderRecovery();
          if (error.message === 'write_failed') alert('Не удалось сохранить данные в браузере. Правки остались в форме.');
          if (error.code === 'revision_conflict') {
            conflictRevision = Number.isSafeInteger(error.revision) ? error.revision : undefined;
            photoStatus.textContent = 'Контакт изменён в другой вкладке. Правки остались в форме. Открой контакт заново для проверки или подтверди замену.';
          } else {
            photoStatus.textContent = error.code === 'pending_operation'
              ? 'Сначала повтори исходное сохранение без изменений.'
              : 'Не удалось сохранить контакт. Правки остались в форме.';
          }
        }
        return;
      } finally {
        saveButton.disabled = changePhoto.disabled = removePhoto.disabled = false;
      }
      if (!saveButton.isConnected) return;
      if (retry) {
        if (saved) {
          bound = saved;
          revision = saved.revision;
          if (editor) await finishEditor(saved);
        }
        photoStatus.textContent = saved ? 'Исходная операция подтверждена. Текущие правки остались в форме.'
          : 'Исходная операция уже разрешена в другой вкладке.';
        renderRecovery();
        return;
      }
      if (editor) {
        await finishEditor(saved);
        sessionStorage.removeItem(editorKey);
      }
      if (!c && screen.currentView === 'contacts') {
        openCard(saved.id);
        return;
      }
      if (showChat) return openChat(saved.id);
      screen.page = screen.editorFrom;
      render();
      if (screen.page === 'card') $('cardEdit')?.focus();
    }
    saveButton.onclick = () => void submit();
    const recovery = document.createElement('span');
    function renderRecovery() {
      recovery.replaceChildren();
      if (backend?.journalIsStale()) {
        const reread = document.createElement('button');
        reread.type = 'button';
        reread.className = 'btn';
        reread.textContent = 'Перечитать записи восстановления';
        reread.onclick = async () => {
          try { await backend.reload(); }
          catch { photoStatus.textContent = 'Записи восстановления недоступны. Повтори проверку.'; }
          renderRecovery();
        };
        recovery.append(reread);
      }
      for (const entry of pendingContact(bound?.id)) {
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.className = 'btn';
        retry.textContent = 'Повторить исходное сохранение';
        retry.onclick = () => void submit(entry);
        recovery.append(retry);
      }
    }
    saveButton.before(recovery);
    renderRecovery();
  }
  return { renderContactCard, renderEditor };
}
