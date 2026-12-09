import type { Page } from '@playwright/test';
import { test, expect, open, stored } from '../helpers/server.ts';
import { empty, legacy, sample } from '../fixtures/state.ts';

async function tab(page: Page, name: string) {
  await page.getByRole('button', { name, exact: true }).click();
}

test('первый запуск, разделы и пустые списки', async ({ page }) => {
  await open(page);
  expect(await stored(page)).toBeNull();
  await expect(page.locator('#list')).toContainText('Пока нет чатов');
  await tab(page, 'Контакты');
  await expect(page.locator('#list')).toContainText('Пока нет контактов');
  await tab(page, 'Настройки');
  await expect(page.locator('#openProfile')).toBeVisible();
  await tab(page, 'Чаты');
  await expect(page.locator('#list')).toContainText('Пока нет чатов');
});

test('создание, валидация имени, карточка, редактирование и отмена', async ({ page }) => {
  await open(page, JSON.stringify(empty));
  await tab(page, 'Контакты');
  await page.locator('#addBtn').click();
  const dialog = page.waitForEvent('dialog').then(async alert => {
    expect(alert.message()).toBe('Укажи имя контакта');
    await alert.accept();
  });
  await page.locator('#saveContact').click();
  await dialog;
  expect(await stored(page)).toBe(JSON.stringify({ ...empty, view: 'contacts' }));
  await page.locator('#name').fill('Новый контакт');
  await page.locator('#saveContact').click();
  await expect(page.locator('#cardName')).toHaveText('Новый контакт');
  await page.locator('#cardEdit').click();
  const fields = { name: 'Пробный контакт', source: 'Тестовый источник', character: 'Решительный',
    history: 'История теста', localAbout: 'Индивидуальный профиль' };
  for (const [id, value] of Object.entries(fields)) await page.locator('#' + id).fill(value);
  await page.locator('#mode').selectOption('learn');
  await page.locator('#useProfile').uncheck();
  await page.locator('#saveContact').click();
  await expect(page.locator('#cardName')).toHaveText(fields.name);
  await page.reload();
  await page.getByRole('button', { name: /Пробный контакт/ }).click();
  await page.locator('#cardEdit').click();
  for (const [id, value] of Object.entries(fields)) await expect(page.locator('#' + id)).toHaveValue(value);
  await expect(page.locator('#mode')).toHaveValue('learn');
  await expect(page.locator('#useProfile')).not.toBeChecked();
  const before = await stored(page);
  await page.locator('#useProfile').check();
  await page.locator('#name').fill('Несохранённое имя');
  await page.locator('#cancel').click();
  await expect(page.locator('#cardName')).toHaveText(fields.name);
  expect(await stored(page)).toBe(before);
  await page.locator('#cardBack').click();
  await expect(page.getByRole('button', { name: /Пробный контакт/ })).toBeVisible();
});

test('история, порядок, даты, Enter, Shift+Enter и безопасный вывод текста', async ({ page }) => {
  await open(page, JSON.stringify(sample));
  await page.getByRole('button', { name: /Альфа/ }).click();
  const texts = sample.contacts[0].messages.map(message => message.text);
  await expect(page.locator('.bubble-text')).toHaveText(texts);
  await expect(page.locator('.bubble.user')).toHaveCount(1);
  await expect(page.locator('.bubble.bot')).toHaveCount(2);
  await expect(page.locator('.message-date')).toHaveCount(2);
  await expect(page.locator('.bubble').last().locator('time')).toHaveCount(0);
  const draft = page.locator('#draft');
  await draft.fill('   ');
  await draft.press('Enter');
  await expect(page.locator('.bubble-text')).toHaveText(texts);
  const htmlText = '<img alt="Тест" src="/missing-image" onerror="document.body.dataset.glebTest = 1">';
  await draft.fill(htmlText);
  await draft.press('Shift+Enter');
  await draft.press('End');
  await page.keyboard.insertText('Вторая строка');
  await expect(draft).toHaveValue(htmlText + '\nВторая строка');
  await draft.press('Enter');
  texts.push(htmlText + '\nВторая строка');
  await expect(page.locator('.bubble-text')).toHaveText(texts);
  await expect(page.locator('.bubble-text img')).toHaveCount(0);
  expect(await page.locator('body').getAttribute('data-gleb-test')).toBeNull();
  await draft.fill('Отправка кнопкой');
  await page.locator('#sendButton').click();
  texts.push('Отправка кнопкой');
  await page.reload();
  await page.getByRole('button', { name: /Альфа/ }).click();
  await expect(page.locator('.bubble-text')).toHaveText(texts);
});

test('поиск по имени, источнику и последнему сообщению', async ({ page }) => {
  await open(page, JSON.stringify(sample));
  const search = page.locator('#search');
  for (const term of ['аЛьФа', 'ПОСЛЕДНЯЯ']) {
    await search.fill(term);
    await expect(page.locator('.contact-row')).toHaveCount(1);
    await expect(page.locator('.contact-row')).toContainText('Альфа');
  }
  await search.fill('Первая запись');
  await expect(page.locator('#list')).toContainText('Ничего не найдено');
  await tab(page, 'Контакты');
  for (const term of ['аЛьФа', 'АТЛАС']) {
    await search.fill(term);
    await expect(page.locator('.contact-row')).toHaveCount(1);
    await expect(page.locator('.contact-row')).toContainText('Альфа');
  }
  await search.fill('нет такого контакта');
  await expect(page.locator('#list')).toContainText('Ничего не найдено');
});

test('профиль, тема, каждый масштаб и настройка уведомлений переживают загрузку', async ({ page }) => {
  await open(page, JSON.stringify(sample));
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await tab(page, 'Настройки');
  await page.getByText('Светлая', { exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByText('Тёмная', { exact: true }).click();
  await page.getByText('Со звуком', { exact: true }).click();
  await page.locator('#openScale').click();
  for (const scale of ['90', '100', '110', '120', '130']) {
    await page.locator('#scaleRange').focus();
    await page.locator('#scaleRange').press('Home');
    for (let value = 90; value < Number(scale); value += 10) await page.locator('#scaleRange').press('ArrowRight');
    await expect(page.locator('html')).toHaveAttribute('data-scale', scale);
  }
  await tab(page, 'Готово');
  await page.locator('#openProfile').click();
  await page.locator('#about').fill('Профиль для теста');
  await page.locator('#english').selectOption('C1');
  await page.locator('#saveProfile').click();
  await expect(page.locator('#profileStatus')).toHaveText('Профиль сохранён.');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-scale', '130');
  await expect(page.locator('[name=notificationSound][value=sound]')).toBeChecked();
  await page.locator('#openProfile').click();
  await expect(page.locator('#about')).toHaveValue('Профиль для теста');
  await expect(page.locator('#english')).toHaveValue('C1');
});

test('старое состояние без необязательных полей', async ({ page }) => {
  await open(page, JSON.stringify(legacy));
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('html')).toHaveAttribute('data-scale', '100');
  await page.getByRole('button', { name: /Тест Архив/ }).click();
  await page.locator('#config').click();
  await expect(page.locator('#useProfile')).toBeChecked();
  await expect(page.locator('#mode')).toHaveValue('ru');
  await expect(page.locator('#localAbout')).toHaveValue('');
});

test('заглушки звонков, голосовых сообщений, галереи и камеры', async ({ page }) => {
  await open(page, JSON.stringify(sample));
  await tab(page, 'Контакты');
  await page.getByRole('button', { name: /Альфа/ }).click();
  await page.locator('#cardCall').click();
  await expect(page.locator('#cardCallNote')).toContainText('Звонки пока недоступны');
  await page.locator('#cardChat').click();
  for (const [button, message] of [
    ['call', 'Звонки пока недоступны'], ['mic', 'Голосовые сообщения пока недоступны'],
    ['gallery', 'Выбор и отправка фотографий пока недоступны'], ['camera', 'Съёмка и отправка фотографий пока недоступны'],
  ]) {
    if (button === 'gallery' || button === 'camera') await page.locator('#attach').click();
    await page.locator('#' + button).click();
    await expect(page.locator('#toast')).toContainText(message);
  }
});
