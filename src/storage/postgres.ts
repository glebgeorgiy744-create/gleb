import { createHash, randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import type { Contact, ContactService, ContactUpdateResult, Message, MessageResult, Preferences } from '../api/contracts.ts';
import { HttpError } from '../server/errors.ts';
import { inTransaction } from './transaction.ts';
import type { Query } from './transaction.ts';

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const encode = (text: string) => Buffer.from(text, 'utf16le');
const decode = (bytes: Buffer) => bytes.toString('utf16le');
type ContactRow = { contact_id: string; name: Buffer; revision: string;
  source?: Buffer | null; character?: Buffer | null; history?: Buffer | null;
  mode?: Buffer | null; local_about?: Buffer | null; use_profile?: boolean | null };
type MessageRow = { message_id: string; sequence: string; role: Buffer; body: Buffer; sent_at_ms: string | null };
type OperationRow = { contact_id: string; method: string; request_bytes: Buffer; response_bytes: Buffer };

function contact(row: ContactRow): Contact {
  const result: Contact = { id: row.contact_id, name: decode(row.name), revision: Number(row.revision) };
  if ([row.source, row.character, row.history, row.mode, row.local_about, row.use_profile].some(value => value != null)) {
    result.details = {
      source: row.source ? decode(row.source) : '', character: row.character ? decode(row.character) : '',
      history: row.history ? decode(row.history) : '', mode: row.mode ? decode(row.mode) : 'ru',
      localAbout: row.local_about ? decode(row.local_about) : '', useProfile: row.use_profile ?? true,
    };
  }
  return result;
}

function message(row: MessageRow): Message {
  return { id: row.message_id, sequence: Number(row.sequence), role: decode(row.role),
    text: decode(row.body), at: row.sent_at_ms === null ? null : Number(row.sent_at_ms) };
}

const contactColumns = 'contact_id, name, revision, source, character, history, mode, local_about, use_profile';

export function postgresContactService(pool: Pool, accountId: string): ContactService {
  if (!uuid.test(accountId)) throw Error('Invalid configured account identifier.');
  accountId = accountId.toLowerCase();

  async function mutate<T, Result>(
    id: string, method: 'PATCH' | 'POST', operationId: string, input: unknown, signal: AbortSignal,
    change: (query: Query, row: ContactRow) => Promise<{ snapshot: T; result: Result } | { result: Result }>,
    done: { missing: Result; conflict: Result; replay: (snapshot: T) => Result },
    createName?: string,
  ): Promise<Result> {
    if (!uuid.test(id)) return done.missing;
    id = id.toLowerCase();
    const request = encode(JSON.stringify(input));
    return inTransaction(pool, accountId, signal, true, async query => {
      // Different contacts can mutate concurrently. Identical account/operation keys serialize first.
      await query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [accountId + '/' + operationId]);
      const { rows: [prior] } = await query<OperationRow>(
        'SELECT contact_id, method, request_bytes, response_bytes FROM gleb.operations WHERE account_id=$1 AND operation_id=$2',
        [accountId, operationId],
      );
      if (prior) {
        if (prior.contact_id !== id || prior.method !== method || !prior.request_bytes.equals(request)) return done.conflict;
        return done.replay(JSON.parse(decode(prior.response_bytes)) as T);
      }
      const { rows: [row] } = createName === undefined
        ? await query<ContactRow>(`SELECT ${contactColumns} FROM gleb.contacts
          WHERE account_id=$1 AND contact_id=$2 FOR UPDATE`, [accountId, id])
        : await query<ContactRow>(`INSERT INTO gleb.contacts (account_id,contact_id,name)
          VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING ${contactColumns}`, [accountId, id, encode(createName)]);
      if (!row) return createName === undefined ? done.missing : done.conflict;
      const changed = await change(query, row);
      if ('snapshot' in changed) {
        await query(`INSERT INTO gleb.operations
          (account_id, operation_id, contact_id, method, request_bytes, response_bytes)
          VALUES ($1,$2,$3,$4,$5,$6)`, [accountId, operationId, id, method, request, encode(JSON.stringify(changed.snapshot))]);
      }
      return changed.result;
    });
  }

  async function preferences(query: Query): Promise<Preferences> {
    const { rows: [row] } = await query<Record<keyof Preferences, Buffer | null>>(
      `SELECT p.about, p.english, s.theme, s.notification_sound AS "notificationSound", s.interface_scale AS "interfaceScale"
       FROM gleb.accounts a LEFT JOIN gleb.profiles p USING (account_id)
       LEFT JOIN gleb.settings s USING (account_id) WHERE a.account_id=$1`, [accountId]);
    if (!row) throw new HttpError(503, 'storage_unavailable', 'Local account unavailable.');
    return Object.fromEntries(Object.entries(row).filter(([, value]) => value !== null)
      .map(([key, value]) => [key, decode(value!)]));
  }

  function writeContact(id: string, { operationId, name, expectedRevision, details }: Parameters<ContactService['updateContact']>[1],
    signal: AbortSignal, create = false) {
    if (!operationId) throw new HttpError(400, 'invalid_input', 'Contact mutation requires an operation identifier.');
    if (create && expectedRevision !== 0) throw new HttpError(400, 'invalid_input', 'New contact revision must be zero.');
    return mutate<Contact, ContactUpdateResult>(id, create ? 'POST' : 'PATCH',
      operationId, { name, expectedRevision, details, ...(create ? { create: true } : {}) }, signal,
      async (query, row) => {
        if (Number(row.revision) !== expectedRevision) return { result: { kind: 'revision-conflict' } };
        const { rows: [updated] } = await query<ContactRow>(
          `UPDATE gleb.contacts SET name=$3, revision=revision+$4,
            source=coalesce($5,source), character=coalesce($6,character), history=coalesce($7,history),
            mode=coalesce($8,mode), local_about=coalesce($9,local_about), use_profile=coalesce($10,use_profile)
           WHERE account_id=$1 AND contact_id=$2 RETURNING ${contactColumns}`,
          [accountId, row.contact_id, encode(name), create ? 0 : 1,
            ...['source', 'character', 'history', 'mode', 'localAbout'].map(key =>
              details ? encode(details[key as keyof Omit<typeof details, 'useProfile'>]) : null),
            details?.useProfile ?? null]);
        const snapshot = contact(updated);
        return { snapshot, result: { kind: 'updated', contact: snapshot } };
      }, { missing: { kind: 'not-found' }, conflict: { kind: 'operation-conflict' },
        replay: snapshot => ({ kind: 'updated', contact: snapshot }) }, create ? name : undefined);
  }

  return {
    getPreferences(signal) { return inTransaction(pool, accountId, signal, false, preferences); },
    putPreferences(expected, values, signal) {
      return inTransaction(pool, accountId, signal, true, async query => {
        await query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [accountId + '/preferences/']);
        const current = await preferences(query);
        const keys = Object.keys(values) as (keyof Preferences)[];
        if (keys.every(key => (current[key] ?? '') === values[key])) return current;
        if (keys.some(key => (current[key] ?? '') !== expected[key])) return null;
        const next = { ...current, ...values };
        if (keys.some(key => key === 'about' || key === 'english')) {
          await query(`INSERT INTO gleb.profiles (account_id,about,english) VALUES ($1,$2,$3)
            ON CONFLICT (account_id) DO UPDATE SET about=excluded.about,english=excluded.english`,
          [accountId, encode(next.about ?? ''), encode(next.english ?? '')]);
        }
        if (keys.some(key => key !== 'about' && key !== 'english')) {
          await query(`INSERT INTO gleb.settings (account_id,theme,notification_sound,interface_scale) VALUES ($1,$2,$3,$4)
            ON CONFLICT (account_id) DO UPDATE SET theme=excluded.theme,notification_sound=excluded.notification_sound,
            interface_scale=excluded.interface_scale`,
          [accountId, encode(next.theme ?? ''), encode(next.notificationSound ?? ''), encode(next.interfaceScale ?? '')]);
        }
        return next;
      });
    },
    async getConversation(id, signal) {
      if (!uuid.test(id)) return null;
      return inTransaction(pool, accountId, signal, false, async query => {
        const { rows: [row] } = await query<ContactRow>(
          `SELECT ${contactColumns} FROM gleb.contacts WHERE account_id=$1 AND contact_id=$2`, [accountId, id]);
        if (!row) return null;
        const { rows } = await query<MessageRow>(
          `SELECT message_id, sequence, role, body, sent_at_ms FROM gleb.messages
           WHERE account_id=$1 AND contact_id=$2 ORDER BY sequence`, [accountId, id]);
        return { contact: contact(row), messages: rows.map(message) };
      });
    },
    updateContact: writeContact,
    createContact(id, input, signal) { return writeContact(id, input, signal, true); },
    listContacts(signal) {
      return inTransaction(pool, accountId, signal, false, async query => {
        const { rows } = await query<ContactRow & MessageRow>(`
          SELECT ${contactColumns.split(', ').map(column => 'c.' + column).join(', ')}, m.*
          FROM gleb.contacts c LEFT JOIN LATERAL (
            SELECT message_id, sequence, role, body, sent_at_ms FROM gleb.messages
            WHERE account_id=c.account_id AND contact_id=c.contact_id ORDER BY sequence DESC LIMIT 1
          ) m ON true WHERE c.account_id=$1 ORDER BY c.contact_id`, [accountId]);
        return rows.map(row => ({ contact: contact(row), messages: row.message_id ? [message(row)] : [] }));
      });
    },
    async getContactPage(id, before, signal) {
      if (!uuid.test(id)) return null;
      return inTransaction(pool, accountId, signal, false, async query => {
        const { rows: [row] } = await query<ContactRow & { draft: Buffer | null }>(
          `SELECT ${contactColumns.split(', ').map(column => 'c.' + column).join(', ')}, d.body AS draft
           FROM gleb.contacts c LEFT JOIN gleb.drafts d USING (account_id,contact_id)
           WHERE c.account_id=$1 AND c.contact_id=$2`, [accountId, id]);
        if (!row) return null;
        const { rows } = await query<MessageRow>(
          `SELECT message_id,sequence,role,body,sent_at_ms FROM gleb.messages
           WHERE account_id=$1 AND contact_id=$2 ${before === null ? '' : 'AND sequence < $3'}
           ORDER BY sequence DESC LIMIT 51`, before === null ? [accountId, id] : [accountId, id, before]);
        const page = rows.slice(0, 50).reverse().map(message);
        return { contact: contact(row), messages: page, before: rows.length > 50 ? page[0].sequence : null,
          draft: row.draft ? decode(row.draft) : '' };
      });
    },
    saveDraft(id, { operationId, expected, text }, signal) {
      type Result = Awaited<ReturnType<NonNullable<ContactService['saveDraft']>>>;
      return mutate<{ text: string }, Result>(id, 'PATCH', operationId, { draft: text, expected }, signal,
        async (query, row) => {
          const args = [accountId, row.contact_id];
          const { rows: [stored] } = await query<{ body: Buffer }>('SELECT body FROM gleb.drafts WHERE account_id=$1 AND contact_id=$2', args);
          if (createHash('sha256').update(stored?.body ?? Buffer.alloc(0)).digest('hex') !== expected) {
            return { result: { kind: 'draft-conflict' } };
          }
          await query(`INSERT INTO gleb.drafts VALUES ($1,$2,$3)
            ON CONFLICT (account_id, contact_id) DO UPDATE SET body=excluded.body`, [...args, encode(text)]);
          return { snapshot: { text }, result: { kind: 'saved', text } };
        }, { missing: { kind: 'not-found' }, conflict: { kind: 'operation-conflict' },
          replay: snapshot => ({ kind: 'saved', text: snapshot.text }) });
    },
    appendMessage(id, { operationId, text }, signal) {
      return mutate<Message, MessageResult>(id, 'POST', operationId, { text }, signal, async (query, row) => {
        const message = { id: randomUUID(), role: 'user', text, at: Date.now() };
        const { rows: [saved] } = await query<{ sequence: string }>(
          `INSERT INTO gleb.messages (account_id, contact_id, message_id, sequence, role, body, sent_at_ms)
           SELECT $1,$2,$3,coalesce(max(sequence),0)+1,$4,$5,$6 FROM gleb.messages
           WHERE account_id=$1 AND contact_id=$2 RETURNING sequence`,
          [accountId, row.contact_id, message.id, encode(message.role), encode(text), message.at]);
        const snapshot = { ...message, sequence: Number(saved.sequence) };
        return { snapshot, result: { kind: 'created', message: snapshot } };
      }, { missing: { kind: 'not-found' }, conflict: { kind: 'operation-conflict' },
        replay: message => ({ kind: 'replayed', message }) });
    },
  };
}
