import { timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { commitUnknown, HttpError } from './errors.ts';

export const MAX_BODY_BYTES = 32 * 1024;
const operationDeadlines = new WeakMap<AbortSignal, number>();
const committingMutations = new WeakSet<AbortSignal>();

export function markMutationCommitting(signal: AbortSignal): void {
  committingMutations.add(signal);
}

export function operationDeadline(signal: AbortSignal): number | undefined {
  return operationDeadlines.get(signal);
}
const requestTimeout = () => new HttpError(408, 'body_timeout', 'Request body timeout.');

export function checkRequest(request: IncomingMessage, host: string, origin: string) {
  const header = request.headersDistinct;
  if (header.host?.length !== 1 || header.host[0] !== host) {
    throw new HttpError(403, 'invalid_host', 'Request Host is forbidden.');
  }

  const origins = header.origin;
  const read = request.method === 'GET' || request.method === 'HEAD';
  if ((!origins && !read) || (origins && (origins.length !== 1 || origins[0] !== origin))) {
    throw new HttpError(403, 'invalid_origin', 'Request Origin is forbidden.');
  }
}

export function checkToken(request: IncomingMessage, token: string) {
  const values = request.headersDistinct['x-gleb-token'];
  if (values?.length !== 1 || !/^[a-f0-9]{64}$/.test(values[0]) ||
      !timingSafeEqual(Buffer.from(values[0]), Buffer.from(token))) {
    throw new HttpError(403, 'invalid_token', 'Request token is forbidden.');
  }
}

function tooLarge(): HttpError {
  return new HttpError(413, 'body_too_large', 'Request body is too large.');
}

export async function readJson(request: IncomingMessage, timeoutMs: number, disconnect: AbortSignal,
  maxBytes = MAX_BODY_BYTES): Promise<unknown> {
  const contentType = request.headersDistinct['content-type'];
  if (contentType?.length !== 1 || !/^application\/json(?:\s*;\s*charset\s*=\s*(?:utf-8|"utf-8"))?$/i.test(contentType[0])) {
    throw new HttpError(415, 'unsupported_media_type', 'Content-Type must be application/json.');
  }
  const length = request.headersDistinct['content-length'];
  if (length && (length.length !== 1 || !/^\d+$/.test(length[0]))) {
    throw new HttpError(400, 'invalid_length', 'Invalid Content-Length.');
  }
  if (length && Number(length[0]) > maxBytes) throw tooLarge();

  const deadline = AbortSignal.timeout(timeoutMs);
  const bytes = await new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;

    function cleanup() {
      request.off('data', onData);
      request.off('end', onEnd);
      request.off('error', onAbort);
      deadline.removeEventListener('abort', onTimeout);
      disconnect.removeEventListener('abort', onAbort);
    }
    function fail(error: HttpError) {
      request.pause();
      cleanup();
      reject(error);
    }
    function onData(chunk: Buffer) {
      total += chunk.length;
      if (total > maxBytes) fail(tooLarge());
      else chunks.push(chunk);
    }
    function onEnd() {
      if (length && total !== Number(length[0])) {
        fail(new HttpError(400, 'invalid_length', 'Invalid Content-Length.'));
        return;
      }
      cleanup();
      resolve(Buffer.concat(chunks, total));
    }
    function onAbort() { fail(new HttpError(400, 'request_aborted', 'Request interrupted.')); }
    function onTimeout() { fail(requestTimeout()); }

    if (disconnect.aborted || request.destroyed) {
      onAbort();
      return;
    }
    request.on('error', onAbort);
    request.on('end', onEnd);
    deadline.addEventListener('abort', onTimeout, { once: true });
    disconnect.addEventListener('abort', onAbort, { once: true });
    request.on('data', onData);
  });

  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    throw new HttpError(400, 'invalid_json', 'Malformed JSON body.');
  }
}

export async function runOperation<T>(
  timeoutMs: number,
  disconnect: AbortSignal,
  operation: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const deadline = AbortSignal.timeout(timeoutMs);
  const signal = AbortSignal.any([disconnect, deadline]);
  operationDeadlines.set(signal, performance.now() + timeoutMs);
  const failure = () => committingMutations.has(signal) ? commitUnknown() : deadline.aborted
    ? new HttpError(504, 'operation_timeout', 'Operation timeout.')
    : new HttpError(400, 'request_aborted', 'Request interrupted.');
  if (signal.aborted) throw failure();

  return new Promise<T>((resolve, reject) => {
    const aborted = () => reject(failure());
    signal.addEventListener('abort', aborted, { once: true });
    Promise.resolve().then(() => {
      if (signal.aborted) throw failure();
      return operation(signal);
    }).then(resolve, reject).finally(() => signal.removeEventListener('abort', aborted));
  });
}

export function sendJson(response: ServerResponse, status: number, body: unknown) {
  const json = JSON.stringify(body);
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(json);
}
