import test from 'node:test';
import assert from 'node:assert/strict';
import { allowedProvider, models, complete } from '../cloudflare/providers.mjs';

const connection = { provider: 'oa', access: 'api', model: 'fixture', key: 'fixture-only', baseUrl: '' };
const task = { system: 'Create a site.', prompt: 'Moon hotels', maxTokens: 8192 };

test('hosted discovery and generation reject custom URLs, CLI access and keyless connections before fetch', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({}));
  assert.equal(allowedProvider(null), false);
  for (const override of [
    { provider: 'customoa', baseUrl: 'http://localhost:4096' },
    { provider: 'customan' }, { provider: '__proto__' }, { provider: ['oa'] },
    { provider: 'codex', access: 'oauth' }, { provider: 'cc', access: 'plan' },
    { access: 'none' }, { baseUrl: 'https://example.invalid' }, { baseUrl: false },
  ]) {
    const config = { ...connection, ...override };
    assert.equal(allowedProvider(config), false);
    await assert.rejects(models(config), /supported API provider/);
    await assert.rejects(complete(config, task), /supported API provider/);
  }
  await assert.rejects(complete(connection, { ...task, maxTokens: 16385 }), /token limit/);
  assert.equal(fetch.mock.callCount(), 0);
});

test('hosted presets use the same text discovery and output budgets as the local app', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.redirect, 'manual');
    if (options.method === 'GET') return Response.json({ data: [{ id: 'lunar' }, { id: 'lunar' }] });
    const data = JSON.parse(options.body);
    assert.equal(data.max_tokens ?? data.max_output_tokens, 8192);
    assert.equal(data.input ?? data.messages.at(-1).content, task.prompt);
    const reply = url.endsWith('/messages') ? { content: [{ type: 'text', text: '☽' }] } :
      url.endsWith('/responses') ? { output_text: '☽' } : { choices: [{ message: { content: '☽' } }] };
    return Response.json({ ...reply, usage: { input_tokens: 64 } });
  });
  for (const [provider, host] of [
    ['oa', 'api.openai.com'], ['an', 'api.anthropic.com'], ['ds', 'api.deepseek.com'],
    ['or', 'openrouter.ai'], ['go', 'opencode.ai'], ['codex', 'api.openai.com'], ['cc', 'api.anthropic.com'],
  ]) {
    const config = { ...connection, provider };
    assert.deepEqual(await models(config), ['lunar']);
    assert.deepEqual(await complete(config, task), { text: '☽', usage: { input_tokens: 64 } });
    for (const call of fetch.mock.calls.slice(-2)) assert.equal(new URL(call.arguments[0]).origin, 'https://' + host);
  }
  assert.equal(fetch.mock.callCount(), 14);
});

test('hosted transport blocks redirects, hides diagnostics and never retries or sends a canceled request', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.redirect('https://example.invalid'));
  await assert.rejects(complete(connection, task), /Redirect blocked/);
  fetch.mock.mockImplementation(async () => { throw new Error(connection.key); });
  await assert.rejects(models(connection), /Could not reach the model provider/);
  fetch.mock.mockImplementation(async () => Response.json({ output_text: connection.key }));
  await assert.rejects(complete(connection, task), /sensitive provider response/);
  const controller = new AbortController();
  controller.abort(new Error(connection.key));
  await assert.rejects(complete(connection, { ...task, signal: controller.signal }), /Request canceled/);
  assert.equal(fetch.mock.callCount(), 3);
});
