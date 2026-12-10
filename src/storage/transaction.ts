import type { Pool, QueryResult, QueryResultRow } from 'pg';
import { commitUnknown, HttpError } from '../server/errors.ts';
import { markMutationCommitting, operationDeadline } from '../server/requests.ts';

export type Query = <Row extends QueryResultRow = QueryResultRow>(sql: string, values?: unknown[]) => Promise<QueryResult<Row>>;

export async function inTransaction<T>(
  pool: Pool, accountId: string, signal: AbortSignal, write: boolean, work: (query: Query) => Promise<T>,
): Promise<T> {
  const deadline = operationDeadline(signal) ?? performance.now() + 5000;
  const timeout = () => new HttpError(504, 'operation_timeout', 'Operation timeout.');
  function remaining() {
    const time = Math.floor(deadline - performance.now());
    if (time < 1) throw timeout();
    if (signal.aborted) throw new HttpError(400, 'request_aborted', 'Request interrupted.');
    return time;
  }
  remaining();
  const client = await pool.connect().catch(() => {
    remaining();
    throw new HttpError(503, 'storage_unavailable', 'Storage connection unavailable.');
  });
  let begun = false;
  let committing = false;
  let discard = false;
  try {
    remaining();
    await client.query(write ? 'BEGIN' : 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    begun = true;
    await client.query("SELECT set_config('gleb.account_id', $1, true)", [accountId]);
    const query: Query = async <Row extends QueryResultRow>(sql: string, values?: unknown[]) => {
      const time = remaining();
      await client.query("SELECT set_config('statement_timeout',$1,true), set_config('lock_timeout',$2,true)",
        [String(time), String(Math.min(1000, time))]);
      remaining();
      const result = await client.query<Row>(sql, values);
      remaining();
      return result;
    };
    const result = await work(query);
    remaining();
    // Once COMMIT is sent its outcome may be unknown. Never report it as rolled back.
    committing = true;
    if (write) markMutationCommitting(signal);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (committing) {
      discard = true;
      if (write) throw commitUnknown();
    } else if (begun) {
      if ((!code && !(error instanceof HttpError)) || code?.startsWith('08')) discard = true;
      else {
        try { await client.query('ROLLBACK'); } catch { discard = true; }
      }
    } else if (!(error instanceof HttpError)) discard = true;
    if (code === '57014' || code === '55P03') throw timeout();
    throw error;
  } finally {
    client.release(discard);
  }
}
