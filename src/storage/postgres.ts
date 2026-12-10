import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import type { Contact, ContactService, ContactUpdateResult, Message, MessageResult } from '../api/contracts.ts';
import { HttpError } from '../server/errors.ts';
import { inTransaction } from './transaction.ts';
import type { Query } from './transaction.ts';

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const encode = (text: string) => Buffer.from(text, 'utf16le');
const decode = (bytes: Buffer) => bytes.toString('utf16le');
type ContactRow = { contact_id: string; name: Buffer; revision: string };
type MessageRow = { message_id: string; sequence: string; role: Buffer; body: Buffer; sent_at_ms: string | null };
type OperationRow = { contact_id: string; method: string; request_bytes: Buffer; response_bytes: Buffer };

function contact(row: ContactRow): Contact {
  return { id: row.contact_id, name: decode(row.name), revision: Number(row.revision) };
}

export function postgresContactService(pool: Pool, accountId: string): ContactService {
  if (!uuid.test(accountId)) throw Error('Invalid configured account identifier.');
  accountId = accountId.toLowerCase();

  async function mutate<T extends Contact | Message, Result>(
    id: string, method: 'PATCH' | 'POST', operationId: string, input: unknown, signal: AbortSignal,
    change: (query: Query, row: ContactRow) => Promise<{ snapshot: T; result: Result } | { result: Result }>,
    done: { missing: Result; conflict: Result; replay: (snapshot: T) => Result },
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
      const { rows: [row] } = await query<ContactRow>(
        'SELECT contact_id, name, revision FROM gleb.contacts WHERE account_id=$1 AND contact_id=$2 FOR UPDATE',
        [accountId, id],
      );
      if (!row) return done.missing;
      const changed = await change(query, row);
      if ('snapshot' in changed) {
        await query(`INSERT INTO gleb.operations
          (account_id, operation_id, contact_id, method, request_bytes, response_bytes)
          VALUES ($1,$2,$3,$4,$5,$6)`, [accountId, operationId, id, method, request, encode(JSON.stringify(changed.snapshot))]);
      }
      return changed.result;
    });
  }

  return {
    async getConversation(id, signal) {
      if (!uuid.test(id)) return null;
      return inTransaction(pool, accountId, signal, false, async query => {
        const { rows: [row] } = await query<ContactRow>(
          'SELECT contact_id, name, revision FROM gleb.contacts WHERE account_id=$1 AND contact_id=$2', [accountId, id]);
        if (!row) return null;
        const { rows } = await query<MessageRow>(
          `SELECT message_id, sequence, role, body, sent_at_ms FROM gleb.messages
           WHERE account_id=$1 AND contact_id=$2 ORDER BY sequence`, [accountId, id]);
        return { contact: contact(row), messages: rows.map(message => ({
          id: message.message_id, sequence: Number(message.sequence), role: decode(message.role),
          text: decode(message.body), at: message.sent_at_ms === null ? null : Number(message.sent_at_ms),
        })) };
      });
    },
    async updateContact(id, { operationId, name, expectedRevision }, signal) {
      if (!operationId) throw new HttpError(400, 'invalid_input', 'PATCH requires an operation identifier.');
      return mutate<Contact, ContactUpdateResult>(id, 'PATCH', operationId, { name, expectedRevision }, signal,
        async (query, row) => {
          if (Number(row.revision) !== expectedRevision) return { result: { kind: 'revision-conflict' } };
          const { rows: [updated] } = await query<ContactRow>(
            `UPDATE gleb.contacts SET name=$3, revision=revision+1
             WHERE account_id=$1 AND contact_id=$2 RETURNING contact_id, name, revision`,
            [accountId, row.contact_id, encode(name)]);
          const snapshot = contact(updated);
          return { snapshot, result: { kind: 'updated', contact: snapshot } };
        }, { missing: { kind: 'not-found' }, conflict: { kind: 'operation-conflict' },
          replay: snapshot => ({ kind: 'updated', contact: snapshot }) });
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
