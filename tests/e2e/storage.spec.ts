import { readFile } from 'node:fs/promises';
import { test, expect, open, refuseWrites, stored } from '../helpers/server.ts';
import { syntheticJpeg } from '../fixtures/photo.ts';
import { brokenJson, invalidShape, sample } from '../fixtures/state.ts';

for (const [label, raw] of [['повреждённый JSON', brokenJson], ['недопустимая структура', invalidShape]]) {
  test(label + ': блокировка записи и точная аварийная выгрузка', async ({ page }) => {
    await open(page, raw);
    await expect(page.locator('#recoveryTitle')).toHaveText('Не удалось загрузить данные');
    await expect(page.locator('#app')).toContainText('Запись заблокирована');
    await expect(page.locator('#addBtn')).toHaveCount(0);
    expect(await stored(page)).toBe(raw);
    const pending = page.waitForEvent('download');
    await page.locator('#exportRaw').click();
    const download = await pending;
    const path = await download.path();
    expect(await readFile(path, 'utf8')).toBe(raw);
    expect(await stored(page)).toBe(raw);
    await page.reload();
    await expect(page.locator('#recoveryTitle')).toBeVisible();
    expect(await stored(page)).toBe(raw);
  });
}

test('отказ записи сообщения сохраняет старую историю и черновик', async ({ page }) => {
  await open(page, JSON.stringify(sample));
  await page.getByRole('button', { name: /Альфа/ }).click();
  await expect.poll(async () => JSON.parse((await stored(page))!).active).toBe('c_alpha');
  const before = await stored(page);
  await refuseWrites(page);
  await page.locator('#draft').fill('Сообщение при отказе');
  await page.locator('#sendButton').click();
  await expect(page.locator('#toast')).toContainText('Не удалось сохранить сообщение');
  await expect(page.locator('#draft')).toHaveValue('Сообщение при отказе');
  await expect(page.locator('.bubble-text')).toHaveCount(sample.contacts[0].messages.length);
  expect(await stored(page)).toBe(before);
});

test('отказ записи контакта сохраняет предыдущие данные', async ({ page }) => {
  await open(page, JSON.stringify(sample));
  await page.getByRole('button', { name: /Альфа/ }).click();
  await page.locator('#config').click();
  const before = await stored(page);
  await refuseWrites(page);
  await page.locator('#name').fill('Имя при отказе');
  const dialog = page.waitForEvent('dialog').then(async alert => {
    expect(alert.message()).toContain('Не удалось сохранить');
    await alert.accept();
  });
  await page.locator('#saveContact').click();
  await dialog;
  await expect(page.locator('#name')).toHaveValue('Имя при отказе');
  expect(await stored(page)).toBe(before);
  await page.locator('#cancel').click();
  await expect(page.locator('#config')).toContainText('Альфа');
});

test('отказ записи профиля оставляет правки в форме', async ({ page }) => {
  await open(page, JSON.stringify(sample));
  await page.getByRole('button', { name: 'Настройки', exact: true }).click();
  await page.locator('#openProfile').click();
  const before = await stored(page);
  await refuseWrites(page);
  await page.locator('#about').fill('Изменение при отказе');
  await page.locator('#english').selectOption('A2');
  await page.locator('#saveProfile').click();
  await expect(page.locator('#profileStatus')).toContainText('Профиль не удалось сохранить');
  await expect(page.locator('#about')).toHaveValue('Изменение при отказе');
  await expect(page.locator('#english')).toHaveValue('A2');
  expect(await stored(page)).toBe(before);
});

test('фото пользователя сохраняется, недопустимый файл не заменяет фото', async ({ page }) => {
  await open(page, JSON.stringify(sample));
  await page.getByRole('button', { name: 'Настройки', exact: true }).click();
  await page.locator('#photoFile').setInputFiles(await syntheticJpeg(page, 'red'));
  await expect(page.locator('#photoStatus')).toHaveText('Фотография сохранена.');
  const url = await page.locator('#settingsAvatar img').getAttribute('src');
  expect(url).toMatch(/^data:image\/jpeg;base64,/);
  await page.reload();
  await expect(page.locator('#settingsAvatar img')).toHaveAttribute('src', url!);
  const before = await stored(page);
  await page.locator('#photoFile').setInputFiles({
    name: 'invalid.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a JPEG'),
  });
  await expect(page.locator('#photoStatus')).toHaveText('Не удалось открыть изображение.');
  await expect(page.locator('#settingsAvatar img')).toHaveAttribute('src', url!);
  expect(await stored(page)).toBe(before);
});

test('фото контакта устанавливается, заменяется и удаляется', async ({ page }) => {
  await open(page, JSON.stringify(sample));
  await page.getByRole('button', { name: /Альфа/ }).click();
  let previous: string | null = null;
  for (const color of ['red', 'blue'] as const) {
    await page.locator('#config').click();
    await page.locator('#contactPhotoFile').setInputFiles(await syntheticJpeg(page, color));
    await expect(page.locator('#contactPhotoStatus')).toHaveText('Фотография выбрана.');
    await page.locator('#saveContact').click();
    const url = await page.locator('#config img').getAttribute('src');
    expect(url).toMatch(/^data:image\/jpeg;base64,/);
    expect(url).not.toBe(previous);
    previous = url;
    await page.reload();
    await page.getByRole('button', { name: /Альфа/ }).click();
    await expect(page.locator('#config img')).toHaveAttribute('src', url!);
  }
  await page.locator('#config').click();
  await page.locator('#removeContactPhoto').click();
  await page.locator('#saveContact').click();
  await expect(page.locator('#saveContact')).toBeHidden();
  await page.reload();
  await page.getByRole('button', { name: /Альфа/ }).click();
  await expect(page.locator('#config img')).toHaveCount(0);
});
