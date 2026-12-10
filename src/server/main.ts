import { readFile } from 'node:fs/promises';
import type { Server } from 'node:http';
import pg from 'pg';
import { APP_PORT, createGlebServer, listen, LOOPBACK, stop } from './server.ts';
import { postgresContactService } from '../storage/postgres.ts';
import { storageReadiness } from '../storage/readiness.ts';

async function openPool() {
  if (!process.argv.includes('--postgres')) return;
  const password = (await readFile('/run/secrets/db_app', 'utf8')).trim();
  const pool = new pg.Pool({
    host: 'db', database: 'gleb', user: 'gleb_app', password, max: 8,
    connectionTimeoutMillis: 1500, statement_timeout: 5000, query_timeout: 5500,
  });
  pool.on('error', () => console.error('Gleb lost an idle PostgreSQL connection.'));
  return pool;
}

async function main() {
  const pool = await openPool();
  let server: Server;
  try {
    const service = pool && postgresContactService(pool, '00000000-0000-4000-8000-000000000001');
    const storageReady = pool && await storageReadiness(pool);
    if (storageReady && !await storageReady()) throw Error('Storage unavailable or schema incompatible.');
    server = await createGlebServer({ service, storageReady });
    await listen(server, APP_PORT, process.argv.includes('--container') ? '0.0.0.0' : LOOPBACK);
  } catch (error) {
    await pool?.end();
    if ((error as NodeJS.ErrnoException).code === 'EADDRINUSE') {
      console.error('Gleb cannot start: port ' + APP_PORT + ' is already in use.');
      process.exitCode = 1;
      return;
    }
    throw error;
  }

  console.log('Gleb: http://' + LOOPBACK + ':' + APP_PORT + '/ (Ctrl+C to stop)');
  let stopping = false;
  function shutdown() {
    if (stopping) return;
    stopping = true;
    void stop(server).finally(() => pool?.end()).then(
      () => console.log('Gleb stopped.'),
      () => {
        console.error('Gleb could not close the server cleanly.');
        process.exitCode = 1;
      },
    );
  }
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  if (process.platform === 'win32') process.on('SIGBREAK', shutdown);
}

void main().catch(() => {
  console.error('Gleb could not start the local server.');
  process.exitCode = 1;
});
