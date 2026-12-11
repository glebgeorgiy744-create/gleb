export interface Contact {
  id: string;
  name: string;
  revision: number;
  details?: ContactDetails;
}

export interface ContactDetails {
  source: string;
  character: string;
  history: string;
  mode: string;
  localAbout: string;
  useProfile: boolean;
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
  details?: ContactDetails;
}

export interface ContactPage extends Conversation {
  before: number | null;
  draft: string;
}

export interface DraftUpdate {
  operationId: string;
  expected: string;
  text: string;
}

export type PreferenceKey = 'about' | 'english' | 'theme' | 'notificationSound' | 'interfaceScale';
export type Preferences = Partial<Record<PreferenceKey, string>>;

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
  listContacts?(signal: AbortSignal): Promise<Conversation[]>;
  getContactPage?(id: string, before: number | null, signal: AbortSignal): Promise<ContactPage | null>;
  createContact?(id: string, input: ContactUpdate, signal: AbortSignal): Promise<ContactUpdateResult>;
  saveDraft?(id: string, input: DraftUpdate, signal: AbortSignal): Promise<
    { kind: 'saved'; text: string } | { kind: 'not-found' | 'draft-conflict' | 'operation-conflict' }
  >;
  getPreferences?(signal: AbortSignal): Promise<Preferences>;
  putPreferences?(expected: Preferences, values: Preferences, signal: AbortSignal): Promise<Preferences | null>;
}
