
export function filterContacts(contacts, query, isChats, contactPreview = () => undefined) {
  const term = query.trim().toLocaleLowerCase();
  return contacts.filter(contact => {
    const preview = isChats ? (contactPreview(contact.id) ?? contact.messages.at(-1))?.text : contact.source;
    return (contact.name + ' ' + (preview || '')).toLocaleLowerCase().includes(term);
  });
}

export function updateContact(state, original, fields, useProfile, photo, activate) {
  const contact = {
    ...(original || { id: 'c_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8), messages: [] }),
    ...fields,
    useProfile,
  };
  if (photo) contact.photo = photo;
  else delete contact.photo;
  const contacts = original
    ? state.contacts.map(item => item.id === original.id ? contact : item)
    : [...state.contacts, contact];
  return { contact, snapshot: { ...state, contacts, ...(activate ? { active: contact.id } : {}) } };
}
