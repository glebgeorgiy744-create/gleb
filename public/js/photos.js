export async function resizeProfilePhoto(file) {
  if (file.size > 20 * 1024 * 1024 || (file.type && !file.type.startsWith('image/'))) {
    throw new Error('Выбери изображение размером до 20 МБ.');
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
    } catch {
      throw new Error('Не удалось открыть изображение.');
    }
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    if (!side) throw new Error('Не удалось открыть изображение.');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.min(side, 384);
    const context = canvas.getContext('2d', {alpha: false});
    if (!context) throw new Error('Не удалось подготовить фотографию.');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2,
      side, side, 0, 0, canvas.width, canvas.height);
    const photo = canvas.toDataURL('image/jpeg', 0.83);
    if (photo.length > 256 * 1024 || !photo.startsWith('data:image/jpeg;base64,')) {
      throw new Error('Не удалось сохранить фотографию в допустимом размере.');
    }
    return photo;
  } finally {
    URL.revokeObjectURL(url);
  }
}
