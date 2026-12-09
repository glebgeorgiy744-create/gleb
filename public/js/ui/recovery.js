import { $, esc } from './dom.js';

export function showStorageRecovery({ rawStorage, storageProblem }) {
  const app = $('app');
  app.innerHTML = '<section class="panel profile-panel" aria-labelledby="recoveryTitle">'
    + '<h1 id="recoveryTitle">Не удалось загрузить данные</h1>'
    + '<p class="muted" role="alert">' + esc(storageProblem) + '</p>'
    + '<p>Запись заблокирована. Приложение не изменило сохранённые записи.</p>'
    + (rawStorage === null ? '' : '<button type="button" class="btn primary" id="exportRaw">Выгрузить исходные данные</button>')
    + '</section>';
  const exportButton = $('exportRaw');
  if (exportButton) exportButton.onclick = () => {
    const blob = new Blob([rawStorage], {type: 'text/plain;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'gleb-localStorage-v02-recovery.txt';
    app.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
}
