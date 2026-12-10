import { APP_PORT, createGlebServer, listen, LOOPBACK, stop } from './server.ts';

async function main() {
  const server = await createGlebServer();
  try {
    await listen(server, APP_PORT, process.argv.includes('--container') ? '0.0.0.0' : LOOPBACK);
  } catch (error) {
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
    void stop(server).then(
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
