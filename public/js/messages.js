
export function outgoingMessage(value) {
  const text = value.trim();
  return text ? { role: 'user', text, at: Date.now() } : null;
}

export function withMessage(state, contactId, message) {
  return {
    ...state,
    contacts: state.contacts.map(contact => contact.id === contactId
      ? { ...contact, messages: [...contact.messages, message] }
      : contact),
  };
}
export function mergeConfirmedMessages(current, incoming) {
  const ids = new Map();
  const sequences = new Map();
  for (const message of [...current, ...incoming]) {
    const previous = ids.get(message.id);
    if ((previous && ['sequence','role','text','at'].some(key => previous[key] !== message[key]))
      || (sequences.has(message.sequence) && sequences.get(message.sequence) !== message.id)) {
      throw Error('Inconsistent confirmed message history');
    }
    ids.set(message.id, message);
    sequences.set(message.sequence, message.id);
  }
  return [...ids.values()].sort((a, b) => a.sequence - b.sequence);
}
