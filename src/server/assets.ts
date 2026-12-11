import { readFile } from 'node:fs/promises';

const modules = [
  'app', 'state', 'storage', 'backend', 'drafts', 'local-outbox', 'preferences-sync', 'validation',
  'recovery-store', 'mutation-coordinator', 'persistent-drafts', 'conversation-history',
  'contacts', 'messages', 'profile', 'settings', 'photos',
  'ui/dom', 'ui/list', 'ui/contacts', 'ui/chat', 'ui/settings', 'ui/recovery',
];

const resources: readonly (readonly [string, string, string])[] = [
  ['/', 'index.html', 'text/html'],
  ['/index.html', 'index.html', 'text/html'],
  ['/css/app.css', 'css/app.css', 'text/css'],
  ...modules.map(module => ['/js/' + module + '.js', 'js/' + module + '.js', 'text/javascript'] as const),
];

export async function loadAssets() {
  const publicRoot = new URL('../../public/', import.meta.url);
  return new Map(await Promise.all(resources.map(async ([path, file, mime]) => [
    path, { mime: mime + '; charset=utf-8', bytes: await readFile(new URL(file, publicRoot)) },
  ] as const)));
}
