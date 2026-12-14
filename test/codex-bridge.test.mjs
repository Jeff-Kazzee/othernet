import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { resolve, join } from 'node:path';
import { createCodexBridge } from '../codex-bridge.mjs';

const config = { provider: 'codex', access: 'oauth', model: 'gpt-fixture' };
const task = { prompt: 'A seaside town', system: 'Describe a world', maxTokens: 1400 };
const home = resolve('fake-profile');
const authUrl = 'https://auth.openai.com/oauth/authorize?redirect_uri=http%3A%2F%2Flocalhost%3A1455%2Fauth%2Fcallback' +
  '&state=sample-state&code_challenge=sample-challenge&code_challenge_method=S256';

// Exercise the actual JSON-lines client without launching a CLI, writing
// credentials or initiating an external sign-in or generation.
function fixture(t, overrides = {}) {
  const calls = [];
  const child = new EventEmitter();
  child.stdout = new PassThrough();
  child.stdin = new PassThrough();
  child.kill = () => { child.stopped = true; child.stdout.end(); };
  const emit = data => child.stdout.write(JSON.stringify(data) + '\n');
  const notify = (method, params) => emit({ method, params });
  const respond = (id, result) => emit({ id, result });
  const turn = { threadId: 'world', turnId: 'one' };
  const defaults = {
    initialize: {},
    'account/read': { account: { type: 'chatgpt', email: 'private@example.invalid', planType: 'private' } },
    'account/login/start': { type: 'chatgpt', loginId: 'local', authUrl },
    'account/login/cancel': { status: 'canceled' },
    'account/logout': {},
    'model/list': { data: [{ model: config.model }] },
    'mcpServerStatus/list': { data: [] },
    'thread/start': { thread: { id: 'world', modelProvider: 'openai', ephemeral: true }, instructionSources: [],
      model: config.model, approvalPolicy: 'never', sandbox: { type: 'readOnly', networkAccess: false } },
    'turn/start': id => {
      respond(id, { turn: { id: turn.turnId } });
      for (const phase of ['commentary','final_answer']) {
        notify('item/completed', { ...turn, item: { type: 'agentMessage', phase, text: phase } });
      }
      notify('item/completed', { ...turn, threadId: 'other', item: { type: 'agentMessage', text: 'unrelated' } });
      notify('turn/completed', { ...turn, turn: { id: turn.turnId, status: 'completed' } });
    },
    'thread/unsubscribe': { status: 'unsubscribed' },
  };
  child.stdin.on('data', bytes => {
    const call = JSON.parse(bytes);
    calls.push(call);
    if (call.id == null || !call.method) return;
    const reply = overrides[call.method] ?? defaults[call.method];
    assert.ok(reply, 'Unexpected method ' + call.method);
    queueMicrotask(() => {
      if (typeof reply === 'function') reply(call.id, call.params, { respond, notify, emit });
      else respond(call.id, reply);
    });
  });
  const bridge = createCodexBridge({ home, launch(args, opts) {
    Object.assign(child, { args, opts });
    return child;
  } });
  t.after(() => bridge.close());
  return { bridge, calls, child, notify, emit };
}

test('Codex initializes a separate stdio-only login and returns no account details', async t => {
  const overrides = { 'account/read': { account: null } };
  const { bridge, child, calls, notify } = fixture(t, overrides);
  assert.equal(child.opts, undefined);
  assert.deepEqual(await bridge.login(), { authUrl });
  assert.deepEqual(child.args.slice(-3), ['app-server','--listen','stdio://']);
  assert.equal(child.opts.cwd, join(home, 'empty'));
  assert.equal(child.opts.env.CODEX_HOME, home);
  assert.equal(child.opts.env.OPENAI_API_KEY, undefined);
  assert.equal(child.opts.env.NODE_OPTIONS, undefined);
  assert.ok(child.args.includes('cli_auth_credentials_store="file"'));
  for (const feature of ['shell_tool','view_image','apps','hooks','multi_agent']) {
    assert.ok(child.args.includes('features.' + feature + '=false'));
  }
  assert.deepEqual(calls.map(c => c.method), ['initialize','initialized','account/read','account/login/start']);
  assert.deepEqual(calls.at(-1).params, { type: 'chatgpt' });
  assert.deepEqual(await bridge.status(), { connected: false, pending: true });
  await assert.rejects(bridge.login(), /cancel/);
  notify('account/login/completed', { loginId: 'local', success: true });
  delete overrides['account/read'];
  assert.deepEqual(await bridge.status(), { connected: true, pending: false });
  assert.deepEqual(await bridge.logout(), { ok: true });
  assert.equal(child.stopped, true);
});

test('Codex cancels pending login and rejects unsupported account types or callbacks', async t => {
  const signedOut = { 'account/read': { account: { type: 'apiKey' } } };
  const { bridge, calls } = fixture(t, signedOut);
  await assert.rejects(bridge.complete(config, task), /Connect/);
  await bridge.login();
  await bridge.cancel();
  assert.equal(calls.at(-1).method, 'account/login/cancel');
  assert.deepEqual(calls.at(-1).params, { loginId: 'local' });
  assert.deepEqual(await bridge.status(), { connected: false, pending: false });
  await bridge.login();
  await bridge.logout(); // Older client cancelling a pending login.
  assert.equal(calls.at(-1).method, 'account/login/cancel');
  assert.ok(!calls.some(call => call.method === 'account/logout'));
  const alternate = authUrl.replace('auth.openai.com','chatgpt.com').replace('localhost','127.0.0.1');
  const hosted = fixture(t, { ...signedOut, 'account/login/start': { type: 'chatgpt', loginId: 'id', authUrl: alternate } });
  assert.deepEqual(await hosted.bridge.login(), { authUrl: alternate });
  for (const bad of [authUrl.replace('localhost','remote.invalid'), authUrl.replace('.com/', '.com.invalid/'),
    authUrl + '&access_token=bogus', authUrl + '&code=bogus', authUrl + '&code_verifier=bogus',
    authUrl.replace('&state=sample-state',''), authUrl.replace('sample-challenge','%20'),
    authUrl.replace('S256','plain'), authUrl.replace('&code_challenge_method=S256',''),
    authUrl + '&state=second', authUrl + '&code_challenge=second', authUrl + '&code_challenge_method=S256',
    authUrl + '&redirect_uri=http%3A%2F%2F127.0.0.1%3A1455%2Fauth%2Fcallback', 'javascript:void(0)']) {
    const badLogin = fixture(t, { ...signedOut, 'account/login/start': { type: 'chatgpt', loginId: 'id', authUrl: bad } });
    await assert.rejects(badLogin.bridge.login(), /official sign-in/);
    assert.ok(badLogin.child.stopped);
  }
});

test('Codex reports only matching login failures, clears them on retry and trusts the current account', async t => {
  const overrides = { 'account/read': { account: null } };
  const { bridge, notify } = fixture(t, overrides);
  const fail = loginId => notify('account/login/completed', { loginId, success: false, error: 'private diagnostic' });
  await bridge.login();
  fail('some-other-attempt');
  assert.deepEqual(await bridge.status(), { connected: false, pending: true });
  fail('local');
  const failed = await bridge.status();
  assert.equal(failed.pending, false);
  assert.equal(failed.connected, false);
  assert.match(failed.message, /sign-in did not finish/i);
  assert.doesNotMatch(JSON.stringify(failed), /private diagnostic/);
  overrides['account/login/start'] = { type: 'chatgpt', loginId: 'retry', authUrl };
  await bridge.login();
  fail('local');
  assert.deepEqual(await bridge.status(), { connected: false, pending: true });
  fail('retry');
  delete overrides['account/read'];
  assert.deepEqual(await bridge.status(), { connected: true, pending: false });
  overrides['account/read'] = { account: null };
  assert.deepEqual(await bridge.status(), { connected: false, pending: false });
});

test('a login completion arriving with the start reply never strands the browser in pending', async t => {
  const { bridge } = fixture(t, {
    'account/read': { account: null },
    'account/login/start': (id, _, { respond, notify }) => {
      respond(id, { type: 'chatgpt', loginId: 'local', authUrl });
      notify('account/login/completed', { loginId: 'local', success: false, error: 'secret details' });
    },
  });
  await assert.rejects(bridge.login(), e => /did not finish/.test(e.message) && !e.message.includes('secret'));
  assert.equal((await bridge.status()).pending, false);
});

test('late cancellations leave a completed ChatGPT login connected and deliberate cancellations stay quiet', async t => {
  const overrides = {
    'account/read': { account: null },
    'account/login/cancel': (id, { loginId }, { respond, notify }) => {
      notify('account/login/completed', { loginId, success: false, error: 'private' });
      respond(id, { status: 'canceled' });
    },
  };
  const { bridge, calls, notify } = fixture(t, overrides);
  await bridge.login();
  await bridge.cancel();
  assert.deepEqual(await bridge.status(), { connected: false, pending: false });
  await bridge.login();
  notify('account/login/completed', { loginId: 'local', success: true });
  delete overrides['account/read'];
  await bridge.cancel();
  assert.deepEqual(await bridge.status(), { connected: true, pending: false });
  assert.equal(calls.filter(call => call.method === 'account/login/cancel').length, 1);
  assert.ok(!calls.some(call => call.method === 'account/logout'));
});

test('Codex refreshes paged model IDs and validates the chosen model before generating', async t => {
  const { bridge, calls } = fixture(t, {
    'model/list': (id, params, { respond }) => respond(id, params.cursor ?
      { data: [{ model: 'another' }, { id: 'invisible', hidden: true }] } :
      { data: [{ model: config.model, id: 'internal' }, { id: 'audio', inputModalities: ['audio'] }], nextCursor: 'two' }),
  });
  assert.deepEqual(await bridge.models(config), [config.model, 'another']);
  await assert.rejects(bridge.complete({ ...config, model: 'unknown' }, task), /current Codex list/);
  assert.equal(calls.some(c => c.method === 'turn/start'), false);
});

test('Codex runs one tool-free ephemeral turn and returns only the final answer', async t => {
  const { bridge, calls, emit } = fixture(t);
  assert.deepEqual(await bridge.complete(config, task), { text: 'final_answer' });
  const thread = calls.find(c => c.method === 'thread/start').params;
  assert.equal(thread.ephemeral, true);
  assert.equal(thread.sandbox, 'read-only');
  assert.equal(thread.model, config.model);
  const [turn] = calls.filter(c => c.method === 'turn/start');
  assert.deepEqual(turn.params.input, [{ type: 'text', text: task.prompt }]);
  assert.deepEqual(turn.params.sandboxPolicy, { type: 'readOnly', networkAccess: false,
    access: { type: 'restricted', includePlatformDefaults: false, readableRoots: [] } });
  assert.equal(turn.params.approvalPolicy, 'never');
  assert.equal(calls.at(-1).method, 'thread/unsubscribe');
  emit({ id: 'request', method: 'item/commandExecution/requestApproval', params: {} });
  assert.equal(calls.at(-1).error.code, -32601);
});

test('Codex refuses managed tools, routing changes, stalled turns and raw provider diagnostics', async t => {
  const tools = fixture(t, { 'mcpServerStatus/list': { data: [{ name: 'integration' }] } });
  await assert.rejects(tools.bridge.complete(config, task), /external tools/);
  assert.equal(tools.calls.some(c => c.method === 'thread/start'), false);
  for (const event of ['model/rerouted','item/started']) {
    const { bridge } = fixture(t, { 'turn/start': (id, _, { respond, notify }) => {
      respond(id, { turn: { id: 'turn' } });
      notify(event, { threadId: 'world', item: { type: 'commandExecution' } });
    } });
    await assert.rejects(bridge.complete(config, task), /different model or a tool/);
  }
  const cancel = new AbortController();
  const stalled = fixture(t, { 'turn/start': (id, _, { respond }) => {
    respond(id, { turn: { id: 'turn' } });
    cancel.abort();
  } });
  await assert.rejects(stalled.bridge.complete(config, { ...task, signal: cancel.signal }), /stopped/);
  assert.equal(stalled.child.stopped, true);
  const err = fixture(t, { 'account/read': (id, _, { emit }) => emit({ id, error: { message: 'private' } }) });
  await assert.rejects(err.bridge.status(), e => /could not complete/.test(e.message) && !/declined|private/.test(e.message));
  await assert.rejects(createCodexBridge().status(), /private local profile/);
});

test('Codex separates structured turn errors from empty or oversized replies', async t => {
  for (const [codexErrorInfo, text, message] of [
    ['usageLimitExceeded', 'private', /usage or rate limit/],
    ['contextWindowExceeded', 'private', /context limit/],
    ['other', 'private', /stopped before finishing/],
    [null, '', /complete text answer/],
    [null, 'x'.repeat(36001), /size limit/],
  ]) {
    const { bridge } = fixture(t, { 'turn/start': (id, _, { respond, notify }) => {
      respond(id, { turn: { id: 'one' } });
      notify('item/completed', { threadId: 'world', item: { type: 'agentMessage', text } });
      const error = codexErrorInfo && { codexErrorInfo, message: 'private' };
      notify('turn/completed', { threadId: 'world', turn: { id: 'one', status: error ? 'failed' : 'completed', error } });
    } });
    await assert.rejects(bridge.complete(config, task), e => message.test(e.message) && !e.message.includes('private'));
  }
});

test('Codex rejects unexpected sandbox settings and handles a missing or interrupted CLI', async t => {
  const unsafe = fixture(t, { 'thread/start': { thread: { id: 'world', modelProvider: 'openai', ephemeral: true },
    model: config.model, approvalPolicy: 'never', sandbox: { type: 'readOnly', networkAccess: true } } });
  await assert.rejects(unsafe.bridge.complete(config, task), /private thread/);
  assert.equal(unsafe.calls.some(c => c.method === 'turn/start'), false);
  const missing = createCodexBridge({ home, launch() { throw new Error('private path'); } });
  await assert.rejects(missing.status(), /Install or update/);
  const lost = fixture(t, { 'turn/start': () => lost.child.emit('exit', 1) });
  await assert.rejects(lost.bridge.complete(config, task), /stopped/);
  assert.equal(lost.calls.filter(c => c.method === 'turn/start').length, 1);
});
