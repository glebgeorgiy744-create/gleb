// The compatibility store uses the same lock for recovery and all ordinary state writes.
export function createLocalOutbox(model, lock, drafts, store = localStorage) {
  const prefix = 'gleb006-local-send:';

  function apply(key, entry) {
    let confirmed;
    const saved = model.modify(latest => {
      const contact = latest.contacts.find(item => item.id === entry.contactId);
      if (!contact) return null;
      confirmed = contact.messages.find(message => message.localWriteId === entry.message.localWriteId);
      if (confirmed) return latest;
      confirmed = entry.message;
      return {
        ...latest,
        contacts: latest.contacts.map(item => item === contact
          ? { ...item, messages: [...item.messages, confirmed] } : item),
      };
    });
    if (!saved) throw Error('write_failed');
    drafts.clearCompatibilityOwner(entry.contactId, entry.author, entry.draftText, entry.draftStamp);
    store.removeItem(key);
    return confirmed;
  }

  async function send(contactId, text, at, draftStamp, draftText) {
    const id = crypto.randomUUID();
    const entry = { contactId, draftStamp, draftText, author: drafts.author, message: { role: 'user', text, at, localWriteId: id } };
    const key = prefix + id;
    store.setItem(key, JSON.stringify(entry));
    try { return await lock(() => apply(key, entry)); }
    catch (error) {
      if (error.message === 'write_failed') store.removeItem(key);
      throw error;
    }
  }

  async function recover() {
    await lock(() => {
      const keys = Array.from({ length: store.length }, (_, index) => store.key(index));
      for (const key of keys.filter(item => item?.startsWith(prefix))) {
        try {
          const entry = JSON.parse(store.getItem(key));
          if (entry?.message.localWriteId !== key.slice(prefix.length)) continue;
          apply(key, entry);
        } catch { /* Leave a pending write available for the next recovery. */ }
      }
    });
  }

  return { send, recover };
}
