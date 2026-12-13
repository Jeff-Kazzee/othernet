import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHandoffs } from '../handoff.mjs';

test('handoffs isolate tickets, enforce order and allow a single draft for review', () => {
  const h = createHandoffs();
  const { ticket } = h.start('Ask Nell');
  const other = h.start('Ask Kit');
  assert.match(ticket, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(ticket, other.ticket);
  assert.deepEqual(h.status(ticket), { read: false });
  assert.throws(() => h.exchange(ticket, 'draft', 'Too soon'));
  assert.throws(() => h.exchange(ticket, 'list'));
  assert.deepEqual(h.exchange(ticket, 'read'), { task: 'Ask Nell' });
  assert.throws(() => h.exchange(ticket, 'read'));
  assert.deepEqual(h.status(ticket), { read: true });
  for (const bad of [null, '', '  ', 2, 'x'.repeat(36001)]) {
    assert.throws(() => h.exchange(ticket, 'draft', bad));
  }
  assert.deepEqual(h.exchange(ticket, 'draft', 'Nell replied'), { ok: true });
  assert.throws(() => h.exchange(ticket, 'draft', 'Overwrite'));
  assert.deepEqual(h.status(other.ticket), { read: false });
  const result = h.status(ticket);
  result.text = 'Changed';
  assert.deepEqual(h.status(ticket), { read: true, text: 'Nell replied' });
  h.stop(ticket);
  assert.throws(() => h.status(ticket));
  assert.throws(() => h.exchange(ticket, 'read'));
  h.stop(other.ticket);
});

test('expired, oversized and excessive tickets are unavailable', t => {
  const h = createHandoffs();
  let now = 2000;
  t.mock.method(Date, 'now', () => now);
  assert.throws(() => h.start(' '));
  assert.throws(() => h.start('x'.repeat(65537)));
  const { ticket, expires } = h.start('A request');
  assert.equal(expires, now + 15 * 60_000);
  now = expires;
  assert.throws(() => h.exchange(ticket, 'read'), /expired/);
  assert.throws(() => h.status(ticket));
  const tickets = Array.from({ length: 64 }, () => h.start('A').ticket);
  assert.throws(() => h.start('B'), /Finish/);
  tickets.forEach(h.stop);
});

test('stdio MCP accepts only ticket operations and never follows redirects or prints diagnostics', async t => {
  const h = createHandoffs();
  const { ticket } = h.start('One task\nwith two lines.');
  const { ticket: denied } = h.start('No redirect');
  const hits = [];
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const obj = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    hits.push({ obj, headers: req.headers, url: req.url, method: req.method });
    if (obj.ticket === denied) return res.writeHead(307, { location: '/another' }).end();
    try {
      res.end(JSON.stringify(h.exchange(obj.ticket, obj.action, obj.text)));
    } catch { res.writeHead(400).end('discard this error'); }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); h.stop(ticket); h.stop(denied); });
  const script = fileURLToPath(new URL('../handoff.mjs', import.meta.url));
  const worker = spawn(process.execPath, [script], {
    env: { OTHERNET_PORT: String(server.address().port) }, windowsHide: true, timeout: 10000,
  });
  const done = once(worker, 'close');
  let out = '', err = '';
  worker.stdout.setEncoding('utf8').on('data', line => { out += line; });
  worker.stderr.setEncoding('utf8').on('data', line => { err += line; });
  const send = (id, method, params) => worker.stdin.write(JSON.stringify({ id, jsonrpc: '2.0', method, params }) + '\n');
  send(1, 'initialize', { protocolVersion: '2025-11-25' });
  send(undefined, 'notifications/initialized');
  send(2, 'tools/list');
  send(3, 'tools/call', { name: 'read_task', arguments: { ticket } });
  send(4, 'tools/call', { name: 'return_draft', arguments: { ticket, text: 'Draft ✓' } });
  send(5, 'tools/call', { name: 'return_draft', arguments: { ticket, text: 'Second' } });
  send(6, 'tools/call', { name: 'read_task', arguments: { ticket: denied } });
  send(7, 'tools/call', { name: 'read_task', arguments: { ticket: denied, url: 'https://invalid.example' } });
  send(8, 'server/discover', { _meta: { 'io.modelcontextprotocol/protocolVersion': '2026-07-28' } });
  worker.stdin.end();
  const [code] = await done;
  assert.equal(code, 0);
  assert.equal(err, '');
  assert(!out.includes(ticket) && !out.includes(denied) && !out.includes('discard this error'));
  const rows = out.trim().split(/\r?\n/).map(line => JSON.parse(line));
  assert.equal(rows.length, 8);
  assert.equal(rows[0].result.protocolVersion, '2025-11-25');
  assert.deepEqual(rows[1].result.tools.map(tool => tool.name), ['read_task', 'return_draft']);
  assert.equal(rows[2].result.content[0].text, 'One task\nwith two lines.');
  assert.equal(rows[3].result.isError, false);
  assert.equal(rows[4].result.isError, true);
  assert.equal(rows[5].result.isError, true);
  assert.equal(rows[6].error.code, -32602);
  assert.equal(rows[7].result.supportedVersions[0], '2026-07-28');
  assert.deepEqual(h.status(ticket), { read: true, text: 'Draft ✓' });
  assert.equal(hits.length, 4);
  for (const hit of hits) {
    assert.equal(hit.url, '/api/handoff/exchange');
    assert.equal(hit.method, 'POST');
    assert.equal(hit.headers.origin, undefined);
    assert.equal(hit.headers['x-othernet'], '1');
    assert.equal(hit.headers['content-type'], 'application/json');
  }
});
