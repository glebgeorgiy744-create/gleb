import { $, avatar, esc, icon, iconButton, photoMarkup, show } from './dom.js';
import { updateContact } from '../contacts.js';
import { resizeProfilePhoto } from '../photos.js';

export function createContacts(model, { openChat, openCard, openEditor, render, save }) {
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
    for (const key of fields) $(key).value = c?.[key] || (key === 'mode' ? 'ru' : '');
    const useProfile = $('useProfile');
    useProfile.checked = c?.useProfile ?? true;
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
      screen.page = screen.editorFrom;
      render();
      if (screen.page === 'card') $('cardEdit')?.focus();
    };
    saveButton.onclick = () => {
      const data = Object.fromEntries(fields.map(key => [key, $(key).value.trim()]));
      if (!data.name) {
        alert('Укажи имя контакта');
        $('name').focus();
        return;
      }
      const showChat = (!c && screen.currentView !== 'contacts') || screen.editorFrom === 'chat';
      const { contact: updated, snapshot } = updateContact(model.data, c, data, useProfile.checked, photo, showChat);
      if (!save(snapshot)) {
        return;
      }
      if (!c && screen.currentView === 'contacts') {
        openCard(updated.id);
        return;
      }
      if (showChat) screen.activeId = updated.id;
      screen.page = showChat ? 'chat' : screen.editorFrom;
      render();
      if (screen.page === 'card') $('cardEdit')?.focus();
    };
  }
  return { renderContactCard, renderEditor };
}
