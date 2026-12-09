const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const optionalStrings = (record, keys) => keys.every(key => !(key in record) || typeof record[key] === 'string');

export function validMessage(message) {
  return isRecord(message) && typeof message.text === 'string' && typeof message.role === 'string'
    && (message.at == null || (
      (typeof message.at === 'number' || typeof message.at === 'string')
      && Number.isFinite(new Date(message.at).getTime())
    ));
}
export function validStoredState(data) {
  if (!isRecord(data) || !isRecord(data.profile) || !Array.isArray(data.contacts)) return false;
  if (!optionalStrings(data, ['view']) || (data.active != null && typeof data.active !== 'string')) return false;
  if (!optionalStrings(data.profile, ['about', 'english', 'photo', 'theme', 'notificationSound', 'interfaceScale'])) return false;
  const ids = new Set();
  for (const c of data.contacts) {
    if (!isRecord(c) || typeof c.id !== 'string' || !c.id || ids.has(c.id)
        || typeof c.name !== 'string' || !Array.isArray(c.messages) || !c.messages.every(validMessage)
        || !optionalStrings(c, ['source', 'character', 'history', 'mode', 'localAbout', 'photo'])
        || ('useProfile' in c && typeof c.useProfile !== 'boolean')) return false;
    ids.add(c.id);
  }
  return true;
}
