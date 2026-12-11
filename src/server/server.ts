import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { ContactService } from '../api/contracts.ts';
import { handleApi, requireMethod } from '../api/routes.ts';
import { loadAssets } from './assets.ts';
import { asHttpError, HttpError } from './errors.ts';
import { checkRequest, sendJson } from './requests.ts';

export const LOOPBACK = '127.0.0.1';
export const APP_PORT = 41738;
const MAX_HEADER_BYTES = 8 * 1024;

interface ServerOptions {
  syntheticCompatibility?: boolean;
  service?: ContactService;
  storageReady?: () => Promise<boolean>;
  headerTimeoutMs?: number;
  bodyTimeoutMs?: number;
  operationTimeoutMs?: number;
}

export async function createGlebServer({
  syntheticCompatibility,
  service,
  storageReady,
  headerTimeoutMs = 5_000,
  bodyTimeoutMs = 10_000,
  operationTimeoutMs = 5_000,
}: ServerOptions = {}): Promise<Server> {
  const assets = await loadAssets();
  const token = randomBytes(32).toString('hex');
  const server: Server = createServer({
    maxHeaderSize: MAX_HEADER_BYTES,
    headersTimeout: headerTimeoutMs,
    requestTimeout: headerTimeoutMs + bodyTimeoutMs,
    connectionsCheckingInterval: 100,
    keepAliveTimeout: 2_000,
    requireHostHeader: false,
  }, async (request, response) => {
    const connection = new AbortController();
    request.once('error', () => connection.abort());
    response.once('close', () => {
      if (!response.writableFinished) connection.abort();
    });

    try {
      response.setHeader('X-Content-Type-Options', 'nosniff');
      response.setHeader('X-Frame-Options', 'DENY');
      response.setHeader('Referrer-Policy', 'no-referrer');
      response.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
      response.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");

      const address = server.address();
      if (!address || typeof address === 'string') throw Error('Server address is unavailable.');
      const host = LOOPBACK + ':' + address.port;
      checkRequest(request, host, 'http://' + host);

      if (request.url?.startsWith('/api/')) {
        await handleApi(request, response, { service, storageReady, token, bodyTimeoutMs, operationTimeoutMs,
          syntheticCompatibility }, connection.signal);
        return;
      }

      const asset = assets.get(request.url ?? '');
      if (!asset) throw new HttpError(404, 'not_found', 'Resource not found.');
      requireMethod(request, response, ['GET', 'HEAD']);
      response.writeHead(200, {
        'Content-Type': asset.mime,
        'Content-Length': asset.bytes.length,
        'Cache-Control': 'no-cache',
      });
      response.end(request.method === 'HEAD' ? undefined : asset.bytes);
    } catch (error) {
      if (connection.signal.aborted || response.destroyed) return;
      if (response.headersSent) {
        response.destroy();
        return;
      }
      const problem = asHttpError(error);
      if (!request.readableEnded && (request.method !== 'GET' && request.method !== 'HEAD')) {
        response.setHeader('Connection', 'close');
      }
      sendJson(response, problem.status, { error: { code: problem.code, message: problem.message } });
    }
  });

  // Header bytes are bounded at the parser rather than truncating the header list.
  server.on('connection', socket => {
    const timer = setTimeout(() => socket.destroy(), headerTimeoutMs);
    timer.unref();
    socket.once('data', () => clearTimeout(timer));
    socket.once('close', () => clearTimeout(timer));
  });
  server.maxHeadersCount = 0;
  server.on('checkContinue', (_request, response) => {
    response.setHeader('Connection', 'close');
    sendJson(response, 417, { error: { code: 'expectation_failed', message: 'Expect is not supported.' } });
  });
  server.on('clientError', (error, socket) => {
    if (!socket.writable || socket.writableEnded) return;
    const failure = (error as NodeJS.ErrnoException).code;
    const [status, code, message] = failure === 'HPE_HEADER_OVERFLOW'
      ? ['431 Request Header Fields Too Large', 'headers_too_large', 'Request headers are too large.']
      : failure === 'ERR_HTTP_REQUEST_TIMEOUT'
        ? ['408 Request Timeout', 'request_timeout', 'Request timeout.']
        : ['400 Bad Request', 'invalid_request', 'Malformed HTTP request.'];
    const json = JSON.stringify({ error: { code, message } });
    socket.end('HTTP/1.1 ' + status + '\r\nConnection: close\r\nCache-Control: no-store\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: ' + Buffer.byteLength(json) + '\r\n\r\n' + json);
  });
  return server;
}

export function listen(server: Server, port = APP_PORT, host = LOOPBACK): Promise<number> {
  return new Promise((resolve, reject) => {
    const fail = (error: Error) => reject(error);
    server.once('error', fail);
    server.listen({ host, port, exclusive: true }, () => {
      server.off('error', fail);
      const address = server.address();
      if (!address || typeof address === 'string') {
        reject(Error('Unexpected server address.'));
        return;
      }
      resolve(address.port);
    });
  });
}

export function stop(server: Server, graceMs = 2_000): Promise<void> {
  if (!server.listening) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const force = setTimeout(() => server.closeAllConnections(), graceMs);
    force.unref();
    server.close(error => {
      clearTimeout(force);
      if (error) reject(error);
      else resolve();
    });
  });
}
