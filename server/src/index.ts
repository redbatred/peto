// Side-effect import: initialises Sentry before anything else loads. Must stay
// at the very top so its instrumentation can wrap the modules imported below.
import '@/instrument';
import http from 'http';
import { env } from '@/config/env';
import { app } from '@/app';
import { initRealtime } from '@/realtime/io';
import { startScheduler } from '@/scheduler';

// Wrap Express in an explicit HTTP server so Socket.IO can share the port.
const server = http.createServer(app);
initRealtime(server);

// In production bind to loopback only: the public entrypoint is the nginx (TLS)
// reverse proxy, so the app must never be exposed over plaintext HTTP directly.
// In dev bind all interfaces so simulators / LAN devices can reach it.
const HOST = env.NODE_ENV === 'production' ? '127.0.0.1' : '0.0.0.0';

server.listen(env.PORT, HOST, () => {
  // eslint-disable-next-line no-console
  console.log(`🐾 Peto API + WebSocket listening on ${HOST}:${env.PORT}`);
  startScheduler();
});
