import { validMessage } from './validation.js';

function error(code, message) {
  return Object.assign(new Error(message ?? code), { code });
}

export async function storageMode(fetcher = fetch) {
  const response = await fetcher('/api/v1/health', { signal: AbortSignal.timeout(6000) });
  if (!response.ok) throw error('unavailable');
  const health = await response.json();
  if (health?.status !== 'ok') throw error('unavailable');
  if (health.storage === 'unavailable' && health.syntheticCompatibility === true) return 'browser';
  if (health.storage !== 'configured') throw error('unavailable');
  const readiness = await fetcher('/api/v1/ready', { signal: AbortSignal.timeout(6000) });
  if (!readiness.ok) throw error('unavailable');
  const ready = await readiness.json();
  if (ready?.status !== 'ready' || ready.storage !== 'available') throw error('unavailable');
  return 'postgres';
}

export function createTransport(fetcher = fetch) {
  let token;
  const paths = id => '/api/v1/contacts/' + encodeURIComponent(id);
  const validContact = value => value && typeof value.id === 'string' && typeof value.name === 'string'
    && Number.isSafeInteger(value.revision) && value.revision >= 0
    && (value.details === undefined || (value.details && typeof value.details.useProfile === 'boolean'
      && ['source','character','history','mode','localAbout'].every(key => typeof value.details[key] === 'string')));
  const validEntry = value => value && validContact(value.contact) && Array.isArray(value.messages)
    && new Set(value.messages.map(message => message?.id)).size === value.messages.length
    && value.messages.every((message, index) => validMessage(message) && typeof message.id === 'string'
      && Number.isSafeInteger(message.sequence) && message.sequence > (value.messages[index - 1]?.sequence ?? 0));
  const checked = (result, predicate) => {
    if (!predicate(result)) throw error('invalid_response');
    return result;
  };
  const validPreferences = value => value?.preferences && typeof value.preferences === 'object'
    && !Array.isArray(value.preferences) && Object.entries(value.preferences).every(([key, text]) =>
      ['about','english','theme','notificationSound','interfaceScale'].includes(key) && typeof text === 'string');

  async function request(path, method = 'GET', body) {
    if (method !== 'GET' && !token) {
      const session = await request('/api/v1/session');
      if (typeof session.token !== 'string') throw error('invalid_response');
      token = session.token;
    }
    const response = await fetcher(path, {
      method, cache: 'no-store', signal: AbortSignal.timeout(8000),
      ...(body === undefined ? {} : {
        headers: { 'Content-Type': 'application/json', 'X-Gleb-Token': token },
        body,
      }),
    });
    const result = await response.json();
    if (!response.ok) {
      if (result.error?.code === 'invalid_token') token = undefined;
      throw error(result.error?.code ?? 'invalid_response', result.error?.message);
    }
    return result;
  }

  function mutationResult(entry, value) {
    const input = JSON.parse(entry.encoded);
    if (entry.scope.startsWith('send:')) {
      return validMessage(value?.message) && value.message.role === 'user' && value.message.text === input.text &&
        typeof value.message.id === 'string' && value.message.id.length > 0
        && Number.isSafeInteger(value.message.sequence) && value.message.sequence > 0;
    }
    if (entry.scope.startsWith('draft:')) return value?.text === input.text;
    const contact = value?.contact;
    const revision = entry.method === 'POST' ? 0 : input.expectedRevision + 1;
    return validContact(contact) && paths(contact.id) === entry.path && contact.name === input.name
      && contact.revision === revision && (!input.details || Object.entries(input.details)
        .every(([name, text]) => contact.details?.[name] === text));
  }

  return {
    list: async () => checked(await request('/api/v1/contacts'), value => Array.isArray(value?.contacts) &&
      value.contacts.every(validEntry) && new Set(value.contacts.map(row => row.contact.id)).size === value.contacts.length),
    page: async (id, before = null) => checked(await request(paths(id) + '/page' + (before === null ? '' : '?before=' + before)),
      value => validEntry(value) && value.contact.id === id && typeof value.draft === 'string'
        && value.messages.length <= 50 && (before === null || value.messages.every(message => message.sequence < before))
        && (value.before === null || (value.messages.length === 50 && value.before === value.messages[0].sequence))),
    execute: async entry => checked(await request(entry.path, entry.method, entry.body),
      value => mutationResult(entry, value)),
    preferences: async () => checked(await request('/api/v1/preferences'), validPreferences),
    putPreferences: async (expected, values) => checked(
      await request('/api/v1/preferences', 'PUT', JSON.stringify({ expected, values })),
      result => validPreferences(result) && Object.entries(values).every(([name, value]) => result.preferences[name] === value)),
  };
}
