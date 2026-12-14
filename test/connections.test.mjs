import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { complete, models, endpoint } from '../connections.mjs';
import { assertApiKey } from '../public/api-key.mjs';
import { goModels, goEndpoint } from '../public/go-catalog.mjs';

const config = { access: 'api', key: 'fixture-only', model: 'fake-model' };
const task = { system: 'Write a line', prompt: 'Hello', maxTokens: 256 };
const chat = { choices: [{ message: { content: 'hello', reasoning_content: 'private' } }] };
const responses = { output: [
  { type: 'reasoning', summary: [{ text: 'private' }] },
  { type: 'message', content: [{ type: 'output_text', text: 'hello' }] },
] };
const messages = { content: [{ type: 'thinking', thinking: 'private' }, { type: 'text', text: 'hello' }] };

test('the shared key check and provider transport reject recognizable Claude sign-in tokens', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(messages));
  const rejected = error => /Claude sign-in/.test(error.message) && !error.message.includes('fixture');
  for (const key of ['sk-ant-oat01-fixture', 'sk-ant-ort01-fixture', 'sk-ant-sid01-fixture',
    'sessionKey=sk-ant-sid01-fixture', 'CLAUDE_CODE_OAUTH_TOKEN="sk-ant-oat01-fixture"', 'Bearer sk-ant-oat01-fixture']) {
    assert.throws(() => assertApiKey(key), rejected);
    for (const provider of ['an', 'cc', 'oa', 'customan', 'customoa']) {
      const route = { ...config, key, provider, baseUrl: 'https://example.org' };
      await assert.rejects(models(route), rejected);
      await assert.rejects(complete(route, task), rejected);
    }
  }
  assert.equal(fetch.mock.callCount(), 0);
  for (const key of ['sk-ant-api03-fixture', 'sk-ant-api04-fixture', 'opaque-custom-key']) {
    assert.doesNotThrow(() => assertApiKey(key));
    await complete({ ...config, key, provider: 'an' }, task);
    assert.equal(fetch.mock.calls.at(-1).arguments[1].headers['x-api-key'], key);
  }
});

test('provider presets select the correct host, protocol, output limit and key header', async t => {
  const all = [
    ['oa', 'responses', 'api.openai.com/v1/responses', 'max_output_tokens'],
    ['oa', 'chat', 'api.openai.com/v1/chat/completions', 'max_completion_tokens'],
    ['an', 'messages', 'api.anthropic.com/v1/messages', 'max_tokens'],
    ['ds', 'chat', 'api.deepseek.com/chat/completions', 'max_tokens'],
    ['ds', 'messages', 'api.deepseek.com/anthropic/v1/messages', 'max_tokens'],
    ['or', 'responses', 'openrouter.ai/api/v1/responses', 'max_output_tokens'],
    ['or', 'chat', 'openrouter.ai/api/v1/chat/completions', 'max_tokens'],
    ['codex', 'responses', 'api.openai.com/v1/responses', 'max_output_tokens'],
    ['cc', 'messages', 'api.anthropic.com/v1/messages', 'max_tokens'],
  ];
  let reply;
  const mocked = t.mock.method(globalThis, 'fetch', async () => Response.json(reply));
  for (const [provider, format, target, limit] of all) {
    reply = { chat, responses, messages }[format];
    const route = { ...config, provider, format, upstream: 'one-provider', baseUrl: 'https://ignore.invalid' };
    const result = await complete(route, task);
    assert.deepEqual(result, { text: 'hello' });
    const [url, options] = mocked.mock.calls.at(-1).arguments;
    const data = JSON.parse(options.body);
    assert.equal(url, 'https://' + target);
    assert.equal(options.redirect, 'manual');
    assert.equal(options.method, 'POST');
    assert.equal(options.body.includes(config.key), false);
    assert.equal(data.model, config.model);
    assert.equal(data[limit], 256);
    assert.equal(data.input ?? data.messages.at(-1).content, task.prompt);
    assert.equal(data.system ?? data.instructions ?? data.messages[0].content, task.system);
    if (format === 'messages') {
      assert.equal(options.headers['x-api-key'], config.key);
      assert.equal(options.headers['anthropic-version'], '2023-06-01');
    } else assert.equal(options.headers.authorization, 'Bearer ' + config.key);
    if (provider === 'or') assert.deepEqual(data.provider, { only: ['one-provider'], allow_fallbacks: false });
    else assert.equal(data.provider, undefined);
  }
  assert.equal(mocked.mock.callCount(), all.length);
});

test('custom endpoints keep their versioned prefix without doubling the request path', () => {
  for (const [provider, format, baseUrl, expected] of [
    ['customoa', 'chat', 'https://example.org', 'https://example.org/v1/chat/completions'],
    ['customoa', 'chat', 'https://example.org/test/api/v1/', 'https://example.org/test/api/v1/chat/completions'],
    ['customoa', 'responses', 'https://example.org/gateway/v2/chat/completions', 'https://example.org/gateway/v2/responses'],
    ['customan', 'messages', 'https://example.org/custom', 'https://example.org/custom/v1/messages'],
    ['customan', 'messages', 'https://example.org/prefix/v1/messages', 'https://example.org/prefix/v1/messages'],
    ['customan', 'messages', 'http://[::1]:4096/v1', 'http://[::1]:4096/v1/messages'],
  ]) assert.equal(endpoint({ provider, format, baseUrl }), expected);
});

test('subscription, missing key, invalid host, invalid format, upstream and bad inputs fail closed', async t => {
  const mocked = t.mock.method(globalThis, 'fetch', async () => Response.json(chat));
  for (const patch of [
    { provider: 'codex', access: 'plan' },
    { provider: 'cc', access: 'plan' },
    { provider: 'oa', access: 'none' },
    { provider: 'an', version: 'bad' },
    { provider: 'ds', format: 'responses' },
    { provider: 'or', upstream: 'not,a,slug' },
    { provider: '__proto__' },
    { key: '' },
    { access: 'none', key: '' },
    { model: 'not an ID' },
    { baseUrl: 'http://example.org' },
    { baseUrl: 'https://name:pass@host.com' },
    { baseUrl: 'https://test.invalid/?foo=1' },
    { baseUrl: 'file:///tmp/local' },
    { baseUrl: 'http://localhost.other.example' },
    { access: 'none', baseUrl: 'http://localhost:8000' },
  ]) await assert.rejects(complete({ ...config, provider: 'customoa', baseUrl: 'https://test.invalid', ...patch }, task));
  for (const maxTokens of [0, -1, Infinity, '100', 1e9]) {
    await assert.rejects(complete({ ...config, provider: 'oa' }, { ...task, maxTokens }));
  }
  await assert.rejects(models({ ...config, provider: 'cc', access: 'plan' }), /official client/);
  assert.equal(mocked.mock.callCount(), 0);
});

test('catalog discovery handles supported text models and rejects unlisted protocols', async t => {
  const result = { data: [
    { id: 'provider/chat' }, { id: 'provider/chat' }, 'bare-string-id', { id: 'x:batch' },
    { id: '<script>' }, null, { id: 'image', architecture: { output_modalities: ['text', 'image'] } },
    { id: 'transcribe', architecture: { input_modalities: ['audio'] } },
  ] };
  const mocked = t.mock.method(globalThis, 'fetch', async () => Response.json(result));
  for (const [provider, format, target] of [
    ['oa', 'responses', 'api.openai.com/v1/models'],
    ['an', 'messages', 'api.anthropic.com/v1/models?limit=1000'],
    ['ds', 'messages', 'api.deepseek.com/models'],
    ['or', 'chat', 'openrouter.ai/api/v1/models'],
  ]) {
    assert.deepEqual(await models({ ...config, provider, format }), ['provider/chat', 'bare-string-id']);
    const [url, opts] = mocked.mock.calls.at(-1).arguments;
    assert.equal(url, 'https://' + target);
    assert.equal(opts.method, 'GET');
    if (provider === 'or') assert.equal(opts.headers.authorization, undefined);
  }
  mocked.mock.mockImplementation(async () => new Response('echo ' + config.key, { status: 404 }));
  await assert.rejects(models({ ...config, provider: 'oa' }), /manually/);
});

test('OpenCode Go uses the Go plan host, identified Studio session and matching text API', async t => {
  const conversation = '9940d520-8206-409e-a4bb-eee98dbdfbca';
  const route = { ...config, provider: 'go', access: 'api', format: 'auto', conversation,
    baseUrl: 'https://ignored.invalid', keyId: 'never-send-this' };
  const prefix = 'https://opencode.ai/inference/go/';
  const mocked = t.mock.method(globalThis, 'fetch', async () => Response.json(chat));
  for (const [model, path, reply] of [
    ['glm-5.4', 'openai/v1/chat/completions', chat],
    ['gpt-6-luna', 'openai/v1/responses', responses],
    ['claude-haiku-5-5', 'anthropic/v1/messages', messages],
    ['qwen4-max', 'anthropic/v1/messages', messages],
    ['gemini-4-argon', 'openai/v1/chat/completions', chat],
    ['future-chat-model', 'openai/v1/chat/completions', chat],
  ]) {
    mocked.mock.mockImplementation(async () => Response.json(reply));
    const request = { ...route, model };
    assert.equal(endpoint(request), prefix + path);
    assert.deepEqual(await complete(request, task), { text: 'hello' });
    const [url, opts] = mocked.mock.calls.at(-1).arguments;
    assert.equal(url, prefix + path);
    assert.equal(opts.headers['x-opencode-session'], conversation);
    assert.equal(opts.headers.authorization, 'Bearer ' + config.key);
    assert.equal(opts.headers['x-api-key'], undefined);
    assert.match(opts.headers['user-agent'], /^OthernetStudio\//);
    assert.equal(JSON.stringify(opts).includes(route.keyId), false);
    const body = JSON.parse(opts.body);
    assert.equal(body.model, model);
    assert.equal(body.max_tokens ?? body.max_output_tokens, task.maxTokens);
    assert.equal(body.input ?? body.messages.at(-1).content, task.prompt);
  }
  for (const [model] of goModels) {
    assert.ok(goEndpoint(model).startsWith(prefix));
    assert.equal(endpoint({ ...route, model }), goEndpoint(model));
  }
  await assert.rejects(complete({ ...route, format: 'messages' }, task), /format/);
  await assert.rejects(complete({ ...route, key: '' }, task), /valid key/);
  await assert.rejects(complete({ ...route, model: 'oc_sk_mistake' }, task), /model ID/);
  assert.equal(mocked.mock.callCount(), 6);
});

test('Go discovery is public without credentials and workspace-specific with a key', async t => {
  const catalog = { data: [
    { id: 'chat-new', type: 'chat', modalities: { input: ['text', 'image/png'], output: ['text'] },
      api: { messages: { base_url: 'https://ignored.invalid' } } },
    { id: 'plain' }, { id: 'embedding', type: 'embedding' },
    { id: 'decision', type: 'decision' }, { id: 'client-only-free', type: 'chat' },
    { id: 'img', type: 'chat', modalities: { output: ['image/png'] } },
    { id: 'voice', type: 'chat', modalities: { input: ['audio'] } },
  ] };
  const mocked = t.mock.method(globalThis, 'fetch', async () => Response.json(catalog));
  for (const key of ['', config.key]) {
    const request = { ...config, provider: 'go', format: 'auto', key };
    assert.deepEqual(await models(request), ['chat-new', 'plain']);
    const [url, opts] = mocked.mock.calls.at(-1).arguments;
    assert.equal(url, 'https://opencode.ai/inference/go/v1/models');
    assert.equal(opts.method, 'GET');
    assert.equal(opts.headers.authorization, key ? 'Bearer ' + key : undefined);
    assert.equal(opts.headers['x-opencode-session'], undefined);
    assert.equal(endpoint({ ...request, model: 'chat-new' }), 'https://opencode.ai/inference/go/openai/v1/chat/completions');
  }
  assert.equal(mocked.mock.callCount(), 2);
});

test('OpenAI list filters non-writing model families without requiring fresh IDs in the bundled list', async t => {
  const data = ['gpt-new', 'gpt-image-2', 'gpt-realtime', 'gpt-audio', 'omni-moderation-latest',
    'text-embedding-3-large', 'whisper-1', 'gpt-4o-mini-tts', 'sora-2', 'dall-e-3', 'ft:gpt-6:user:stories:sample'];
  t.mock.method(globalThis, 'fetch', async () => Response.json({ data }));
  for (const provider of ['oa', 'codex']) {
    assert.deepEqual(await models({ ...config, provider }), ['gpt-new', 'ft:gpt-6:user:stories:sample']);
  }
});

test('responses expose numeric usage only and never treat reasoning or truncated text as a post', async t => {
  const route = { ...config, provider: 'oa' };
  const mocked = t.mock.method(globalThis, 'fetch', async () => Response.json({
    output_text: ' Yes ', usage: { cost: 0, prompt_tokens: 3, completion_tokens: 1, total_tokens: 4, raw: 'irrelevant' },
  }));
  assert.deepEqual(await complete(route, task), { text: 'Yes', usage: { input_tokens: 3, output_tokens: 1, total_tokens: 4, cost: 0 } });
  for (const invalid of [
    { status: 'incomplete', output_text: 'partial' },
    { output: [{ type: 'reasoning', content: [{ type: 'text', text: 'private' }] }] },
    { error: { message: config.key } },
    { output_text: 'Header echo ' + config.key },
    { output_text: '  ' },
  ]) {
    mocked.mock.mockImplementation(async () => Response.json(invalid));
    await assert.rejects(complete(route, task), error => !error.message.includes(config.key));
  }
});

test('only explicit filter and refusal signals are reported as provider refusals', async t => {
  let reply;
  const mocked = t.mock.method(globalThis, 'fetch', async () => Response.json(reply));
  const requests = [
    ['oa', 'chat', { choices: [{ finish_reason: 'content_filter', message: { content: 'private' } }] }],
    ['oa', 'chat', { choices: [{ message: { refusal: 'private' } }] }],
    ['oa', 'responses', { status: 'incomplete', incomplete_details: { reason: 'content_filter' } }],
    ['oa', 'responses', { output_text: 'private', output: [
      { type: 'message', content: [{ type: 'refusal', refusal: 'private' }] },
    ] }],
    ['oa', 'responses', { error: { code: 'content_filter', message: 'private' } }],
    ['an', 'messages', { stop_reason: 'refusal', content: [{ type: 'text', text: 'private' }] }],
    ['oa', 'chat', { choices: [{ finish_reason: 'length', message: { content: 'private' } }] }, /exceeded its limit/],
    ['oa', 'responses', { status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' } }, /exceeded its limit/],
    ['an', 'messages', { stop_reason: 'max_tokens', content: messages.content }, /exceeded its limit/],
    ['oa', 'responses', { status: 'incomplete', output_text: 'private' }, /did not finish/],
    ['oa', 'responses', { status: 'failed', output_text: 'private' }, /did not finish/],
    ['oa', 'responses', { output: [] }, /No usable text/],
  ];
  for (const [provider, format, data, pattern = /provider reported a content filter or refusal/] of requests) {
    reply = data;
    await assert.rejects(complete({ ...config, provider, format }, task),
      e => pattern.test(e.message) && !e.message.includes('private'));
  }
  const text = 'What does content_filter mean?';
  reply = { choices: [{ message: { content: text, refusal: null } }] };
  assert.deepEqual(await complete({ ...config, provider: 'oa', format: 'chat' }, task), { text });
  assert.equal(mocked.mock.callCount(), requests.length + 1);
});

test('loopback inference, discovery, redirects, errors and abort are bounded and credential-safe', async t => {
  const hits = [];
  const fixture = createServer(async (req, res) => {
    const bytes = [];
    for await (const chunk of req) bytes.push(chunk);
    hits.push({ path: req.url, headers: req.headers });
    if (req.url.endsWith('/models')) return res.end(JSON.stringify({ data: [{ id: config.model }] }));
    const mode = JSON.parse(Buffer.concat(bytes)).model;
    if (mode === 'redirect') res.writeHead(302, { location: '/not-called' }).end();
    else if (mode === 'limit') res.writeHead(429).end(config.key);
    else if (mode === 'invalid') res.end(config.key);
    else if (mode === 'large') res.end('x'.repeat(2 ** 21 + 10));
    else if (mode === 'hold') {
      res.write(' ');
      fixture.emit('pending');
    }
    else res.end(JSON.stringify(req.url.endsWith('/messages') ? messages : chat));
  });
  fixture.listen(0, '127.0.0.1');
  await once(fixture, 'listening');
  t.after(() => { fixture.closeAllConnections(); fixture.close(); });
  const baseUrl = 'http://127.0.0.1:' + fixture.address().port + '/gateway/v1';
  const route = { provider: 'customoa', baseUrl, access: 'none', model: config.model };
  assert.deepEqual(await models(route), [config.model]);
  assert.deepEqual(await complete(route, task), { text: 'hello' });
  assert.equal(hits[0].path, '/gateway/v1/models');
  assert.equal(hits[1].path, '/gateway/v1/chat/completions');
  assert.equal(hits[1].headers.authorization, undefined);
  assert.deepEqual(await complete({ ...route, provider: 'customan', version: '2026-10-21' }, task), { text: 'hello' });
  assert.equal(hits[2].headers['anthropic-version'], '2026-10-21');
  for (const [model, pattern] of [['redirect', /Redirect/], ['limit', /rate limit/], ['invalid', /invalid JSON/], ['large', /size limit/]]) {
    await assert.rejects(complete({ ...route, model }, task), error => pattern.test(error.message) && !error.message.includes(config.key));
  }
  assert.equal(hits.length, 7);
  const ctrl = new AbortController();
  const event = once(fixture, 'pending');
  const pending = complete({ ...route, model: 'hold' }, { ...task, signal: ctrl.signal });
  await event;
  ctrl.abort(new Error(config.key));
  await assert.rejects(pending, error => /canceled/.test(error.message) && !error.message.includes(config.key));
  assert.equal(hits.length, 8);
});
