import type { Contact, ContactService, Message } from '../../src/api/contracts.ts';

export const fixtureId = 'c_synthetic';
export const fixtureName = 'Synthetic contact';

export function temporaryContactService(now: () => number = Date.now): ContactService {
  let contact: Contact = { id: fixtureId, name: fixtureName, revision: 0 };
  const messages: Message[] = [];
  const operations = new Map<string, { contactId: string; text: string; message: Message }>();

  // These methods have no await inside the mutation window. Their checks and
  // commits execute together in a single turn of this isolated test process.
  return {
    async getConversation(id, signal) {
      signal.throwIfAborted();
      return id === contact.id ? { contact: { ...contact }, messages: messages.map(message => ({ ...message })) } : null;
    },
    async updateContact(id, { name, expectedRevision }, signal) {
      signal.throwIfAborted();
      if (id !== contact.id) return { kind: 'not-found' };
      if (contact.revision !== expectedRevision) return { kind: 'revision-conflict' };
      contact = { ...contact, name, revision: contact.revision + 1 };
      return { kind: 'updated', contact: { ...contact } };
    },
    async appendMessage(id, { operationId, text }, signal) {
      signal.throwIfAborted();
      const previous = operations.get(operationId);
      if (previous) {
        return previous.contactId === id && previous.text === text
          ? { kind: 'replayed', message: { ...previous.message } }
          : { kind: 'operation-conflict' };
      }

      if (id !== contact.id) return { kind: 'not-found' };
      const sequence = messages.length + 1;
      const message: Message = { id: 'm_' + sequence, sequence, role: 'user', text, at: now() };
      signal.throwIfAborted();
      messages.push(message);
      operations.set(operationId, { contactId: id, text, message });
      return { kind: 'created', message: { ...message } };
    },
  };
}
