import type { IncomingMessage, ServerResponse } from 'node:http';
import type { ContactService } from './contracts.ts';
import { identifierPattern, validateContactUpdate, validateDraft, validateMessage, validatePreferences } from './validation.ts';
import { HttpError } from '../server/errors.ts';
import { checkToken, readJson, runOperation, sendJson } from '../server/requests.ts';

export interface ApiOptions {
  syntheticCompatibility?: boolean;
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
      ? { status: 'ok', storage: options.storageReady ? 'configured' : service ? 'available' : 'unavailable',
        ...(options.syntheticCompatibility && !service ? { syntheticCompatibility: true } : {}) }
      : { token });
    return;
  }
  if (path === '/api/v1/contacts' && service?.listContacts) {
    requireMethod(request, response, ['GET', 'HEAD']);
    const list = service.listContacts;
    sendJson(response, 200, { contacts: await runOperation(operationTimeoutMs, disconnect, list) });
    return;
  }
  if (path === '/api/v1/preferences' && service?.getPreferences && service.putPreferences) {
    requireMethod(request, response, ['GET', 'HEAD', 'PUT']);
    const read = service.getPreferences;
    const save = service.putPreferences;
    if (request.method !== 'PUT') {
      sendJson(response, 200, { preferences: await runOperation(operationTimeoutMs, disconnect, read) });
      return;
    }
    checkToken(request, token);
    const { expected, values } = validatePreferences(await readJson(request, bodyTimeoutMs, disconnect));
    const preferences = await runOperation(operationTimeoutMs, disconnect, signal => save(expected, values, signal));
    if (!preferences) throw new HttpError(409, 'preferences_conflict', 'Preferences changed in another tab.');
    sendJson(response, 200, { preferences });
    return;
  }
  const page = /^\/api\/v1\/contacts\/([A-Za-z0-9_-]{1,64})\/page(?:\?before=([1-9][0-9]*))?$/.exec(path);
  if (page && service?.getContactPage) {
    requireMethod(request, response, ['GET', 'HEAD']);
    const before = page[2] ? Number(page[2]) : null;
    if (before !== null && !Number.isSafeInteger(before)) throw new HttpError(400, 'invalid_input', 'Invalid message cursor.');
    const read = service.getContactPage;
    const result = await runOperation(operationTimeoutMs, disconnect, signal => read(page[1], before, signal));
    if (!result) notFound();
    sendJson(response, 200, result);
    return;
  }
  const draft = /^\/api\/v1\/contacts\/([A-Za-z0-9_-]{1,64})\/draft$/.exec(path);
  if (draft && service?.saveDraft) {
    requireMethod(request, response, ['PATCH']);
    checkToken(request, token);
    const input = validateDraft(await readJson(request, bodyTimeoutMs, disconnect));
    const save = service.saveDraft;
    const result = await runOperation(operationTimeoutMs, disconnect, signal => save(draft[1], input, signal));
    if (result.kind === 'not-found') notFound();
    if (result.kind !== 'saved') throw new HttpError(409, result.kind.replace('-', '_'), 'Draft could not be updated.');
    sendJson(response, 200, { text: result.text });
    return;
  }

  const match = /^\/api\/v1\/contacts\/([^/]+)(\/messages)?$/.exec(path);
  if (!match) notFound();
  const [, id, messages] = match;
  const read = request.method === 'GET' || request.method === 'HEAD';
  requireMethod(request, response, messages ? ['GET', 'HEAD', 'POST'] :
    service?.createContact ? ['GET', 'HEAD', 'PATCH', 'POST'] : ['GET', 'HEAD', 'PATCH']);
  if (!identifierPattern.test(id)) throw new HttpError(400, 'invalid_input', 'Invalid contact identifier.');
  if (!read) checkToken(request, token);
  if (!service) throw new HttpError(503, 'storage_unavailable', 'Application storage is not available.');

  if (read) {
    const conversation = await runOperation(operationTimeoutMs, disconnect, signal => service.getConversation(id, signal));
    if (!conversation) notFound();
    sendJson(response, 200, messages ? { messages: conversation.messages } : conversation);
    return;
  }

  const data = await readJson(request, bodyTimeoutMs, disconnect,
    !messages && service.createContact ? 100 * 1024 : undefined);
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
  const create = request.method === 'POST' && service.createContact;
  const result = await runOperation(operationTimeoutMs, disconnect,
    signal => create ? create(id, update, signal) : service.updateContact(id, update, signal));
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
