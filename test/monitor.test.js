import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { Monitor, httpCheck } from '../src/monitor.js';
import { createServer } from '../src/server.js';

test('one blip is ignored; repeated failures open one incident that later closes', () => {
  let t = 0;
  const m = new Monitor([{ name: 'api' }], { now: () => ++t });
  const feed = pattern => [...pattern].forEach(c => m.record(m.services[0], { ok: c === '1', ms: 10, detail: 'HTTP 503' }));
  feed('11010011');
  assert.equal(m.incidents.length, 0);
  feed('000000');
  assert.equal(m.summary().services[0].status, 'down');
  feed('10');
  assert.equal(m.incidents.length, 1);
  assert.equal(m.incidents[0].ended, null);
  feed('11');
  assert.ok(m.incidents[0].ended);
  assert.equal(m.summary().services[0].status, 'up');
});

const listen = async server => {
  server.listen(0, '127.0.0.1');
  await new Promise(r => server.once('listening', r));
  return `http://127.0.0.1:${server.address().port}`;
};

test('real HTTP checks and status API', async () => {
  const target = http.createServer((req, res) => {
    if (req.url === '/slow') return;
    res.writeHead(req.url === '/bad' ? 500 : 200).end('x');
  });
  const base = await listen(target);
  const monitor = new Monitor([{ name: 'ok', url: base }]);
  const status = createServer(monitor);
  const statusBase = await listen(status);
  try {
    assert.equal((await httpCheck(base)).ok, true);
    assert.equal((await httpCheck(`${base}/bad`)).detail, 'HTTP 500');
    assert.equal((await httpCheck(`${base}/slow`, 100)).detail, 'timed out');
    await monitor.runOnce();
    const body = await (await fetch(`${statusBase}/api/status`)).json();
    assert.equal(body.services[0].uptime, 100);
    assert.equal(JSON.stringify(body).includes(base), false, 'internal URLs stay private');
  } finally {
    for (const s of [target, status]) { s.closeAllConnections(); s.close(); }
  }
});
