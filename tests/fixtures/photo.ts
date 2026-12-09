import type { Page } from '@playwright/test';

export async function syntheticJpeg(page: Page, color: 'red' | 'blue') {
  const base64 = await page.evaluate(color => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 16;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D недоступен');
    context.fillStyle = color;
    context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg').split(',')[1];
  }, color);
  return { name: color + '.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(base64, 'base64') };
}
