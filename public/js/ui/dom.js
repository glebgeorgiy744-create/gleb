export const $ = id => document.getElementById(id);
export const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const icons = {
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20v-1a7 7 0 0 1 14 0v1"/>',
  forward: '<path d="m9 5 7 7-7 7"/>',
  theme: '<path d="M20 15a8 8 0 0 1-11-11 8.5 8.5 0 1 0 11 11Z"/>',
  scale: '<path d="M3 19 8 6l5 13m-8.5-4h7M14 19l3.5-9 3.5 9m-6-3h5"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 5-3 6-3 8h18c0-2-3-3-3-8Zm-8 12a2 2 0 0 0 4 0"/>',
  add: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 4 4"/>',
  chats: '<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.6-4.8a8.5 8.5 0 1 1 16.4-4.7Z"/>',
  contacts: '<rect x="4" y="3" width="16" height="18" rx="3"/><circle cx="12" cy="9" r="2.5"/><path d="M8 16a4 4 0 0 1 8 0"/>',
  profile: '<circle cx="12" cy="12" r="3"/><path d="m10 3-.7 2.4-2 .9L5 5.5 3 9l1.7 1.8v2.4L3 15l2 3.5 2.3-.8 2 .9.7 2.4h4l.7-2.4 2-.9 2.3.8 2-3.5-1.7-1.8v-2.4L21 9l-2-3.5-2.3.8-2-.9L14 3Z"/>',
  back: '<path d="m15 5-7 7 7 7"/>',
  phone: '<path d="M6 3H4a1 1 0 0 0-1 1 17 17 0 0 0 17 17 1 1 0 0 0 1-1v-3l-5-2-2 2a13 13 0 0 1-7-7l2-2-2-5Z"/>',
  clip: '<path d="m8 13 6-6a2.1 2.1 0 0 1 3 3l-8 8a3.5 3.5 0 0 1-5-5l9-9a5 5 0 0 1 7 7l-9 9"/>',
  mic: '<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M6 11v1a6 6 0 0 0 12 0v-1m-6 7v3m-3 0h6"/>',
  send: '<path d="M12 19V5m-6 6 6-6 6 6"/>',
  photo: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8" cy="9" r="1"/><path d="m4 17 5-4 3 2 4-5 5 5"/>',
  camera: '<path d="M9 5h6l2 3h3v11H4V8h3Z"/><circle cx="12" cy="13" r="3"/>',
  edit: '<path d="m4 20 1-5L16 4l4 4L9 19Zm10-14 4 4"/>'
};
export function icon(name) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[name] + '</svg>';
}
export function iconButton(id, glyph, label, extra = '') {
  return '<button type="button" class="icon ' + (glyph === 'send' ? 'send' : '') + '" id="' + id + '" aria-label="' + label + '" ' + extra + '>' + icon(glyph) + '</button>';
}
export function photoMarkup(photo, alt = '') {
  return typeof photo === 'string' && photo.startsWith('data:image/jpeg;base64,')
    ? '<img alt="' + esc(alt) + '" src="' + esc(photo) + '">'
    : '';
}
export function avatar(c) {
  const initial = Array.from(c.name)[0];
  return '<span class="avatar" aria-hidden="true">'
    + (photoMarkup(c.photo) || (initial ? esc(initial.toLocaleUpperCase()) : icon('user')))
    + '</span>';
}

export function show(markup) {
  $('main').innerHTML = markup;
}
