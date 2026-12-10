export interface Contact {
  id: string;
  name: string;
  revision: number;
}

export interface Message {
  id: string;
  sequence: number;
  role: string;
  text: string;
  at: number | null;
}

export interface Conversation {
  contact: Contact;
  messages: Message[];
}

export interface ContactUpdate {
  name: string;
  expectedRevision: number;
  operationId?: string;
}

export interface MessageInput {
  operationId: string;
  text: string;
}

export type ContactUpdateResult =
  | { kind: 'updated'; contact: Contact }
  | { kind: 'not-found' | 'revision-conflict' | 'operation-conflict' };

export type MessageResult =
  | { kind: 'created' | 'replayed'; message: Message }
  | { kind: 'not-found' | 'operation-conflict' };

// Adapters must check cancellation before committing and keep preconditions,
// mutations and idempotency records in the same atomic operation.
export interface ContactService {
  getConversation(id: string, signal: AbortSignal): Promise<Conversation | null>;
  updateContact(id: string, update: ContactUpdate, signal: AbortSignal): Promise<ContactUpdateResult>;
  appendMessage(id: string, input: MessageInput, signal: AbortSignal): Promise<MessageResult>;
}
