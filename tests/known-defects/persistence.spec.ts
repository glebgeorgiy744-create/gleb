import { test, expect, open } from '../helpers/server.ts';
import { sample } from '../fixtures/state.ts';

test('DEF-001: две вкладки сохраняют оба сообщения', async ({ context, page }) => {
  await open(page, JSON.stringify(sample));
  const other = await context.newPage();
  await open(other);
  for (const [tab, text] of [[page, 'Из вкладки 1'], [other, 'Из вкладки 2']] as const) {
    await tab.getByRole('button', { name: /Альфа/ }).click();
    await tab.locator('#draft').fill(text);
    await tab.locator('#sendButton').click();
    await expect(tab.locator('.bubble-text').last()).toHaveText(text);
  }
  await page.reload();
  await page.getByRole('button', { name: /Альфа/ }).click();
  await expect(page.locator('.bubble-text')).toHaveText([
    ...sample.contacts[0].messages.map(message => message.text), 'Из вкладки 1', 'Из вкладки 2',
  ], { timeout: 1500 });
});

test('DEF-002: навигация устаревшей вкладки сохраняет свежие данные', async ({ context, page }) => {
  await open(page, JSON.stringify(sample));
  const other = await context.newPage();
  await open(other);
  await page.getByRole('button', { name: /Альфа/ }).click();
  await page.locator('#draft').fill('Новая запись');
  await page.locator('#sendButton').click();
  await expect(page.locator('.bubble-text').last()).toHaveText('Новая запись');
  await other.getByRole('button', { name: 'Настройки', exact: true }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Чаты', exact: true }).click();
  await page.getByRole('button', { name: /Альфа/ }).click();
  await expect(page.locator('.bubble-text').last()).toHaveText('Новая запись', { timeout: 1500 });
});

test('DEF-003: черновик сохраняется после возврата в чат', async ({ page }) => {
  await open(page, JSON.stringify(sample));
  await page.getByRole('button', { name: /Альфа/ }).click();
  await page.locator('#draft').fill('Черновик Альфы');
  await page.locator('#back').click();
  await page.getByRole('button', { name: /Альфа/ }).click();
  await expect(page.locator('#draft')).toHaveValue('Черновик Альфы', { timeout: 1500 });
});

test('DEF-004: черновики двух контактов независимы', async ({ page }) => {
  await open(page, JSON.stringify(sample));
  for (const [name, text] of [['Альфа', 'Текст А'], ['Бета', 'Текст Б']]) {
    await page.getByRole('button', { name: new RegExp(name) }).click();
    await page.locator('#draft').fill(text);
    await page.locator('#back').click();
  }
  for (const [name, text] of [['Альфа', 'Текст А'], ['Бета', 'Текст Б']]) {
    await page.getByRole('button', { name: new RegExp(name) }).click();
    await expect.soft(page.locator('#draft')).toHaveValue(text, { timeout: 1500 });
    await page.locator('#back').click();
  }
});

test('DEF-005: черновик сохраняется при перезагрузке', async ({ page }) => {
  await open(page, JSON.stringify(sample));
  await page.getByRole('button', { name: /Альфа/ }).click();
  await page.locator('#draft').fill('Текст через перезагрузку');
  await page.reload();
  await page.getByRole('button', { name: /Альфа/ }).click();
  await expect(page.locator('#draft')).toHaveValue('Текст через перезагрузку', { timeout: 1500 });
});
