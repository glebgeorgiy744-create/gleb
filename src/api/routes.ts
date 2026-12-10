import type { IncomingMessage, ServerResponse } from 'node:http';
import type { ContactService } from './contracts.ts';
import { identifierPattern, validateContactUpdate, validateMessage } from './validation.ts';
import { HttpError } from '../server/errors.ts';
import { checkToken, readJson, runOperation, sendJson } from '../server/requests.ts';

export interface ApiOptions {
  service?: ContactService;
  storageReady?: () => Promise<boolean>;
  token: string;
  bodyTimeoutMs: number;
  operationTimeoutMs: number;
}

export function requireMethod(request: IncomingMessage, response: ServerResponse, methods: string[]) {
  if (methods.some(method => method === request.method)) return;
  response.setHeader('Allow', methods.join(', '));
  throw new HttpError(405, 'method_not_allowed', 'Method is not allowed.');
}

function notFound(): never {
  throw new HttpError(404, 'not_found', 'Resource not found.');
}

export async function handleApi(
  request: IncomingMessage,
  response: ServerResponse,
  options: ApiOptions,
  disconnect: AbortSignal,
) {
  const { token, service, bodyTimeoutMs, operationTimeoutMs } = options;
  const path = request.url ?? '';
  if (path === '/api/v1/ready') {
    requireMethod(request, response, ['GET', 'HEAD']);
    const ready = !!service && await options.storageReady?.() === true;
    sendJson(response, ready ? 200 : 503, {
      status: ready ? 'ready' : 'unready',
      storage: ready ? 'available' : service ? 'unavailable' : 'disabled',
    });
    return;
  }
  if (path === '/api/v1/health' || path === '/api/v1/session') {
    requireMethod(request, response, ['GET', 'HEAD']);
    sendJson(response, 200, path.endsWith('/health')
      ? { status: 'ok', storage: options.storageReady ? 'configured' : service ? 'available' : 'unavailable' }
      : { token });
    return;
  }

  const match = /^\/api\/v1\/contacts\/([^/]+)(\/messages)?$/.exec(path);
  if (!match) notFound();
  const [, id, messages] = match;
  const read = request.method === 'GET' || request.method === 'HEAD';
  requireMethod(request, response, ['GET', 'HEAD', messages ? 'POST' : 'PATCH']);
  if (!identifierPattern.test(id)) throw new HttpError(400, 'invalid_input', 'Invalid contact identifier.');
  if (!read) checkToken(request, token);
  if (!service) throw new HttpError(503, 'storage_unavailable', 'Application storage is not available.');

  if (read) {
    const conversation = await runOperation(operationTimeoutMs, disconnect, signal => service.getConversation(id, signal));
    if (!conversation) notFound();
    sendJson(response, 200, messages ? { messages: conversation.messages } : conversation);
    return;
  }

  const data = await readJson(request, bodyTimeoutMs, disconnect);
  if (messages) {
    const input = validateMessage(data);
    const result = await runOperation(operationTimeoutMs, disconnect, signal => service.appendMessage(id, input, signal));
    if (result.kind === 'created' || result.kind === 'replayed') {
      sendJson(response, result.kind === 'created' ? 201 : 200,
        { message: result.message, replayed: result.kind === 'replayed' });
      return;
    }
    if (result.kind === 'not-found') notFound();
    throw new HttpError(409, 'operation_conflict', 'Operation identifier was already used with different data.');
  }

  const update = validateContactUpdate(data);
  const result = await runOperation(operationTimeoutMs, disconnect, signal => service.updateContact(id, update, signal));
  if (result.kind === 'updated') {
    sendJson(response, 200, { contact: result.contact });
    return;
  }
  if (result.kind === 'not-found') notFound();
  if (result.kind === 'operation-conflict') {
    throw new HttpError(409, 'operation_conflict', 'Operation identifier was already used with different data.');
  }
  throw new HttpError(409, 'revision_conflict', 'Contact revision no longer matches.');
}
