import { $, icon, iconButton, photoMarkup, show } from './dom.js';
import { resizeProfilePhoto } from '../photos.js';
import { currentScale, currentTheme, scaleOptions } from '../settings.js';

export function createSettings(model, { render, save, backend, reconcilePreferences, preferenceStatus }) {
  function profileAvatar() { return photoMarkup(model.data.profile.photo, 'Фотография пользователя') || icon('user'); }
  let photoLoading = false;
  function applyTheme() {
    const theme = currentTheme(model.data.profile);
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#000000' : '#ffffff';
  }

  function applyScale() {
    const scale = currentScale(model.data.profile);
    document.documentElement.dataset.scale = scale;
    document.documentElement.style.setProperty('--ui-scale', Number(scale) / 100);
  }
  function settingsChoice(key, label, options) {
    const selected = options.some(([value]) => value === model.data.profile[key]) ? model.data.profile[key] : options[0][0];
    return '<div class="settings-choice" role="radiogroup" aria-label="' + label + '">'
      + options.map(([value, name]) => '<label><input type="radio" name="' + key + '" value="' + value + '"'
        + (value === selected ? ' checked' : '') + '><span>' + name + '</span></label>').join('')
      + '</div>';
  }
  function showPreferenceStatus(pending = false) {
    if (!backend) return;
    const { status } = preferenceStatus();
    const messages = {
      confirmed: 'Настройки подтверждены.', rejected: 'Изменение не сохранено. Проверь введённое значение.',
      conflicted: 'Настройки изменились в другой вкладке.', blocked: 'Изменение ожидает разрешения предыдущей записи.',
      uncertain: 'Результат сохранения не подтверждён.',
      partial: 'Часть изменений сохранена. Проверь остальные настройки.',
      queued: 'Изменение ожидает предыдущей записи.', dispatching: 'Результат сохранения ещё не подтверждён.',
      not_enqueued: 'Изменение не сохранено. Попробуй ещё раз.',
      converged: 'Выбранные настройки уже действуют.',
      discarded: 'Выбранные ожидающие изменения отменены.',
      superseded: 'Изменение заменено более поздней подтверждённой настройкой.',
      journal_stale: 'Не удалось проверить сохранение. Попробуй ещё раз.',
      projection_unconfirmed: 'Текущие настройки не подтверждены. Повтори проверку.',
    };
    $('preferenceStatus').textContent = pending ? 'Сохранение…' : messages[status] ?? '';
  }
  function renderSettings() {
    $('list').innerHTML = '<section class="settings-home" aria-label="Настройки приложения">'
      + '<div class="settings-photo"><div class="settings-avatar" id="settingsAvatar">' + profileAvatar() + '</div>'
      + '<input type="file" id="photoFile" accept="image/*" hidden>'
      + '<button type="button" class="btn" id="changePhoto">Изменить фотографию</button>'
      + '<div class="hint settings-status" id="photoStatus" role="status"></div></div>'
      + '<div class="settings-group">'
      + '<button class="settings-row" type="button" id="openProfile">' + icon('user')
      + '<span>Мой профиль</span>' + icon('forward') + '</button>'
      + '<div class="settings-row">' + icon('theme') + '<span>Тема</span>'
      + settingsChoice('theme', 'Тема', [['light', 'Светлая'], ['dark', 'Тёмная']]) + '</div>'
      + '<div class="settings-row">' + icon('bell') + '<span>Уведомления</span>'
      + settingsChoice('notificationSound', 'Уведомления', [['sound', 'Со звуком'], ['silent', 'Без звука']]) + '</div>'
      + '<button class="settings-row" type="button" id="openScale" aria-haspopup="dialog">' + icon('scale')
      + '<span>Масштаб интерфейса</span><span class="scale-summary"><span id="scaleSummary"></span>' + icon('forward') + '</span></button>'
      + '</div><p class="hint">' + (backend ? 'Фотографии пока видны только в этом браузере.'
        : 'Глеб 0.3 · Данные хранятся в этом браузере.') + '</p>'
      + (backend ? '<p class="hint" id="preferenceStatus" role="status"></p><button class="btn" id="reconcilePreferences">Проверить сохранение настроек</button>'
        + '<button class="btn" id="inspectPendingChanges" type="button">Проверить несохранённые изменения</button>'
        + '<p class="hint settings-status" id="pendingChangesStatus" role="status"></p>' : '')
      + '<dialog class="scale-sheet" id="scaleSheet" aria-labelledby="scaleTitle">'
      + '<div class="scale-sheet-heading"><h2 id="scaleTitle">Масштаб интерфейса</h2>'
      + '<output for="scaleRange" id="scaleValue"></output></div>'
      + '<div class="scale-slider"><span aria-hidden="true">А</span>'
      + '<div class="scale-track" id="scaleTrack">'
      + '<input type="range" id="scaleRange" min="90" max="130" step="10" aria-label="Масштаб интерфейса" autofocus>'
      + '<div class="scale-ticks">' + scaleOptions.map(scale =>
        '<button type="button" data-scale-value="' + scale + '">' + scale + '%</button>').join('')
      + '</div></div><span aria-hidden="true">А</span></div>'
      + '<p class="scale-example">Так будет выглядеть текст в приложении.</p>'
      + '<form method="dialog"><button class="btn primary">Готово</button></form></dialog></section>';
    bindScaleSheet();
    if (backend) {
      $('reconcilePreferences').onclick = () => void reconcilePreferences();
      $('inspectPendingChanges').onclick = async () => {
        const status = $('pendingChangesStatus');
        try {
          await backend.reload();
          const pending = backend.recoverable().filter(entry => entry.scope !== 'preference').length +
            backend.preferenceEntries().length + backend.creationsToRecover().length;
          status.textContent = pending
            ? 'Ожидают проверки: ' + pending + '. Проверь настройки или вернись к чату или контакту, который менял.'
            : 'Нет изменений, ожидающих проверки.';
        } catch { status.textContent = 'Не удалось проверить сохранение. Попробуй ещё раз.'; }
      };
      showPreferenceStatus();
    }
    $('openProfile').onclick = () => { model.screen.page = 'profile'; render(); $('profileBack').focus(); };
    $('changePhoto').disabled = photoLoading;
    $('changePhoto').onclick = () => $('photoFile').click();
    $('photoFile').onchange = event => {
      const file = event.target.files[0];
      event.target.value = '';
      if (file) updateProfilePhoto(file);
    };
    for (const group of $('list').querySelectorAll('.settings-choice')) {
      group.onchange = async event => {
        const {name, value} = event.target;
        const writing = save({ [name]: value });
        showPreferenceStatus(true);
        await writing;
        if (group.isConnected) {
          showPreferenceStatus();
          const options = Array.from(group.querySelectorAll('input'));
          (options.find(option => option.value === model.data.profile[name]) || options[0]).checked = true;
        }
        if (name === 'theme') applyTheme();
      };
    }
  }
  function bindScaleSheet() {
    const sheet = $('scaleSheet');
    const range = $('scaleRange');
    const summary = $('scaleSummary');
    const value = $('scaleValue');
    const track = $('scaleTrack');
    const ticks = track.querySelectorAll('button');
    function reflectScale() {
      const scale = currentScale(model.data.profile);
      range.value = scale;
      range.setAttribute('aria-valuetext', scale + '%');
      summary.textContent = value.value = scale + '%';
      track.style.setProperty('--scale-progress', (Number(scale) - 90) * 2.5 + '%');
      for (const tick of ticks) tick.setAttribute('aria-pressed', String(tick.dataset.scaleValue === scale));
    }
    reflectScale();
    $('openScale').onclick = () => sheet.showModal();
    let selection = 0;
    async function selectScale(scale) {
      const current = ++selection;
      const writing = save({ interfaceScale: scale });
      showPreferenceStatus(true);
      await writing;
      applyScale();
      if (sheet.isConnected && current === selection) {
        reflectScale();
        showPreferenceStatus();
      }
    }
    range.oninput = () => selectScale(range.value);
    for (const tick of ticks) tick.onclick = () => selectScale(tick.dataset.scaleValue);
    sheet.onclick = event => {
      if (event.target !== sheet) return;
      const rect = sheet.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right
          || event.clientY < rect.top || event.clientY > rect.bottom) sheet.close();
    };
  }
  async function updateProfilePhoto(file) {
    if (photoLoading) return;
    photoLoading = true;
    $('changePhoto').disabled = true;
    $('photoStatus').textContent = 'Подготовка фотографии…';
    let message;
    try {
      const photo = await resizeProfilePhoto(file);
      message = await save({ photo })
        ? 'Фотография сохранена.'
        : 'Фотографию не удалось сохранить.';
    } catch (error) {
      message = error.message || 'Не удалось обработать фотографию.';
    } finally {
      photoLoading = false;
      if ($('changePhoto')) {
        $('changePhoto').disabled = false;
        $('settingsAvatar').innerHTML = profileAvatar();
        $('photoStatus').textContent = message;
      }
    }
  }

  function renderProfile() {
    show(`<section class="panel profile-panel" aria-labelledby="profileTitle">${iconButton("profileBack", "back", "К настройкам")}<h2 id="profileTitle">Мой профиль</h2><p class="muted">Общие сведения о тебе. Каждый контакт может использовать их или собственное описание.</p><label class="field">Обо мне<textarea id="about" placeholder="Например: меня зовут Глеб, мне 22 года, я увлекаюсь..."></textarea></label><label class="field">Уровень английского<select id="english"><option>Не определён</option><option>A1</option><option>A2</option><option>B1</option><option>B2</option><option>C1</option><option>C2</option></select></label><p class="hint">Тест уровня появится на следующем этапе.</p><div class="row end"><button class="btn primary" id="saveProfile">Сохранить профиль</button></div><p class="hint" id="profileStatus" role="status"></p></section>`);
    $('about').value = model.data.profile.about || '';
    $('english').value = model.data.profile.english || 'Не определён';
    let baseline = model.data.profile;
    const accounted = {
      about: { value: $('about').value, order: 0 },
      english: { value: $('english').value, order: 0 },
    };
    const inFlight = [];
    const durable = new Set(['queued', 'dispatching', 'uncertain', 'conflicted', 'confirmed', 'converged']);
    let submissions = 0;
    $('saveProfile').onclick = async () => {
      const snapshot = Object.fromEntries(Object.entries({ about: $('about').value, english: $('english').value })
        .filter(([name, value]) => {
          const latest = inFlight.findLast(entry => Object.hasOwn(entry.snapshot, name));
          return value !== accounted[name].value || (latest && value !== latest.snapshot[name]);
        }));
      const status = $('profileStatus');
      if (!Object.keys(snapshot).length && submissions) return;
      const submitted = ++submissions;
      const active = { snapshot };
      inFlight.push(active);
      let outcome;
      const writing = save(snapshot, false, baseline, status => { outcome = status; });
      if (backend) { status.textContent = 'Сохранение…'; showPreferenceStatus(true); }
      const saved = await writing.finally(() => inFlight.splice(inFlight.indexOf(active), 1));
      const fields = outcome?.fields ?? (saved
        ? Object.keys(snapshot).map(field => ({ field, state: 'confirmed' })) : []);
      for (const { field, state } of fields) {
        if (durable.has(state) && submitted >= accounted[field].order) {
          accounted[field] = { value: snapshot[field], order: submitted };
        }
      }
      if (fields.some(({ state }) => ['confirmed', 'converged'].includes(state))) baseline = model.data.profile;
      if (submitted !== submissions) return;
      if (!status.isConnected) return;
      if (backend) showPreferenceStatus();
      if (saved) {
        status.textContent = backend && outcome?.status === 'converged'
          ? 'Содержимое профиля на сервере совпадает с формой.' : 'Профиль сохранён.';
      } else {
        status.textContent = backend && preferenceStatus().unresolved
          ? 'Правки ожидают подтверждения. Проверь ожидающие настройки.'
          : 'Профиль не удалось сохранить. Правки остались в форме. Повторите попытку.';
      }
    };
    $('profileBack').onclick = () => {
      model.screen.page = 'home';
      render();
      $('openProfile').focus();
    };
  }
  return { applyTheme, applyScale, renderSettings, renderProfile };
}
