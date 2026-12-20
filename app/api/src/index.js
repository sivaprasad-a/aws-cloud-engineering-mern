import { loadConfig } from './config.js';
import { connect } from './db.js';
import { createApp } from './app.js';

try {
  const config = loadConfig();
  const storage = await connect(config);
  const host = config.production ? '0.0.0.0' : '127.0.0.1';
  const server = createApp(config, storage).listen(config.port, host, () =>
    console.log(JSON.stringify({ event: 'listening', host, port: config.port, mode: config.production ? 'production' : 'local' })));
  let stopping = false;
  const stop = () => {
    if (stopping) return;
    stopping = true;
    const deadline = setTimeout(() => process.exit(1), 20000).unref();
    server.close(async () => {
      try { await storage.client.close(); }
      finally { clearTimeout(deadline); process.exit(0); }
    });
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
} catch (err) {
  console.error(JSON.stringify({ event: 'startup_failed', errorType: err.name }));
  process.exit(1);
}
