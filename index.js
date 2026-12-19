// node index.js services.json    or    node index.js --demo
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { Monitor } from './src/monitor.js';
import { createServer } from './src/server.js';

const demo = process.argv.includes('--demo');
let services;
if (demo) {
  const backend = (port, healthy) => http.createServer((_, res) => res.writeHead(healthy() ? 200 : 503).end()).listen(port, '127.0.0.1');
  let tick = 0;
  backend(5101, () => true);
  backend(5102, () => (tick++ % 20) < 12);
  services = [
    { name: 'Website', url: 'http://127.0.0.1:5101' },
    { name: 'Payments API', url: 'http://127.0.0.1:5102' },
    { name: 'Search (offline)', url: 'http://127.0.0.1:5199' },
  ];
} else {
  const file = process.argv[2];
  if (!file) {
    console.error('usage: node index.js services.json | --demo');
    process.exit(1);
  }
  services = JSON.parse(readFileSync(file, 'utf8'));
}
const monitor = new Monitor(services);
monitor.runOnce();
setInterval(() => monitor.runOnce(), demo ? 500 : 30_000);
const port = Number(process.env.PORT ?? 3000);
createServer(monitor).listen(port, '127.0.0.1', () => console.log(`PulseWatch: http://localhost:${port}`));
