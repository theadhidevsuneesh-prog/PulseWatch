import http from 'node:http';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('./status.html', import.meta.url));

export function createServer(monitor) {
  return http.createServer((req, res) => {
    if (req.url === '/api/status') {
      return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(monitor.summary()));
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(page);
  });
}
