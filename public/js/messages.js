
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
