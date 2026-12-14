// Each local visitor can opt into Codex's managed ChatGPT login. Codex owns
// the browser callback and its credential file. No tokens cross this interface.
import { spawn } from 'node:child_process';
import { homedir } from 'node:os';
import { existsSync, mkdirSync } from 'node:fs';
import { delimiter, isAbsolute, join } from 'node:path';
import { createInterface } from 'node:readline';
import { EventEmitter } from 'node:events';

const unavailable = 'Install or update the Codex CLI on this computer and restart Othernet. You can also use an OpenAI key or a manual handoff.';
const interrupted = 'Codex stopped before finishing. No automatic retry was made.';
export const codexPageTimeout = 270_000;
const timedOut = 'Codex ran out of time. Try a smaller request or a faster model.';
const stopReason = signal => signal?.reason?.name === 'TimeoutError' ? timedOut : interrupted;
const invalidAnswer = 'Codex did not return a complete text answer.';
const tooLarge = 'The Codex answer exceeded Othernet’s size limit. Try asking for a shorter result.';
const filtered = 'Codex reported a content filter or refusal. No partial response was applied.';
const disabled = 'Codex needs a private local profile.';
const signInFailed = 'ChatGPT sign-in did not finish. Start again and complete the sign-in in your browser.';

// Only map explicit codes. Error messages may include prompts, credentials or paths.
function failure(error, fallback = interrupted) {
  switch (error?.codexErrorInfo ?? error?.code) {
    case 'content_filter':
    case 'refusal': return filtered;
    case 'usageLimitExceeded':
    case 'rate_limit_exceeded': return 'Codex reported a usage or rate limit. Check your ChatGPT usage.';
    case 'contextWindowExceeded':
    case 'context_length_exceeded': return 'The request exceeds the selected model’s context limit. Try a shorter prompt.';
    default: return fallback;
  }
}

function answerIssue(answer) {
  if (!answer) return invalidAnswer;
  if (answer.length > 36000) return tooLarge;
}
const safeConfig = {
  model_provider: 'openai',
  forced_login_method: 'chatgpt',
  cli_auth_credentials_store: 'file',
  sandbox_mode: 'read-only',
  approval_policy: 'never',
  web_search: 'disabled',
  project_doc_max_bytes: 0,
  'history.persistence': 'none',
  'analytics.enabled': false,
  'features.apps': false,
  'features.hooks': false,
  'features.memories': false,
  'features.multi_agent': false,
  'features.remote_plugin': false,
  'features.shell_snapshot': false,
  'features.shell_tool': false,
  'features.view_image': false,
  'features.code_mode.enabled': false,
};

function start(args, options) {
  mkdirSync(options.cwd, { recursive: true, mode: 0o700 });
  if (process.platform === 'win32') {
    // npm's .cmd launcher requires a shell. Use the package entry point
    // directly when a native CLI is unavailable on the Windows PATH.
    for (const dir of options.env.PATH.split(delimiter).filter(isAbsolute)) {
      const exe = join(dir, 'codex.exe');
      if (existsSync(exe)) return spawn(exe, args, options);
      const js = join(dir, 'node_modules', '@openai', 'codex', 'bin', 'codex.js');
      if (existsSync(js)) return spawn(process.execPath, [js, ...args], options);
    }
    throw new Error(unavailable);
  }
  return spawn('codex', args, options);
}

function session(home, launch, closed) {
  const cwd = join(home, 'empty');
  const args = Object.entries(safeConfig).flatMap(([k,v]) => ['-c', k + '=' + JSON.stringify(v)]);
  args.push('app-server', '--listen', 'stdio://');
  // Never pass credentials, other Codex settings or a Node preload to the CLI.
  const env = { CODEX_HOME: home, HOME: cwd, USERPROFILE: cwd, PATH: process.env.PATH || '' };
  for (const key of ['SystemRoot','WINDIR','TEMP','TMP','LANG','PATHEXT']) {
    if (process.env[key]) env[key] = process.env[key];
  }
  let child;
  try { child = launch(args, { cwd, env, windowsHide: true, stdio: ['pipe','pipe','ignore'] }); }
  catch { throw new Error(unavailable); }
  const events = new EventEmitter();
  const waiting = new Map();
  let id = 0, stopped = false;
  function close(message = interrupted) {
    if (stopped) return;
    stopped = true;
    closed();
    for (const callback of waiting.values()) callback(null, message);
    events.emit('closed', message);
    child.stdin.end();
    child.kill();
  }
  function send(packet) {
    if (!stopped) child.stdin.write(JSON.stringify(packet) + '\n');
  }
  function call(method, params = {}) {
    if (stopped) return Promise.reject(new Error(interrupted));
    return new Promise((resolve, reject) => {
      const n = ++id;
      const timer = setTimeout(() => close(), 20000);
      waiting.set(n, (result, error) => {
        clearTimeout(timer);
        waiting.delete(n);
        if (error) reject(new Error(error));
        else resolve(result);
      });
      send({ id: n, method, params });
    });
  }
  child.once('error', () => close(unavailable));
  child.once('exit', () => close(id <= 1 ? unavailable : interrupted));
  child.stdin.on('error', () => close());
  const lines = createInterface({ input: child.stdout });
  lines.on('error', () => close());
  lines.on('line', line => {
    if (!line || stopped) return;
    let msg;
    try { msg = JSON.parse(line); } catch { return close(); }
    if (!msg || typeof msg !== 'object') return close();
    if (msg.method && msg.id != null) {
      // Never grant approvals, return credentials, or implement client tools.
      send({ id: msg.id, error: { code: -32601, message: 'Unsupported request' } });
      return;
    }
    if (msg.method) return events.emit('notification', msg.method, msg.params || {});
    // RPC errors can carry sensitive diagnostics. Surface only our own text.
    waiting.get(msg.id)?.(msg.result, msg.error || !msg.result
      ? failure(msg.error, 'Othernet could not complete the request through Codex. Check the CLI version, sign-in and selected model.') : null);
  });
  const ready = call('initialize', { clientInfo: { name: 'othernet', title: 'Othernet', version: '1.1.1' } })
    .then(() => send({ method: 'initialized', params: {} }))
    .catch(err => { close(); throw err; });
  return { cwd, ready, call, close, events };
}

function checkedUrl(raw) {
  if (typeof raw !== 'string' || !URL.canParse(raw)) return;
  const url = new URL(raw);
  if (!['https://auth.openai.com','https://chatgpt.com'].includes(url.origin) || url.username || url.password || url.hash) return;
  if ([...url.searchParams.keys()].some(key => /^(?:(?:access|refresh|id)_token|token|api_key|client_secret|code_verifier|code)$/i.test(key))) return;
  // Only forward a PKCE authorization request. Codex owns the verifier, state
  // validation and callback. Othernet never needs a returned code or token.
  for (const key of ['state','code_challenge','code_challenge_method']) {
    const values = url.searchParams.getAll(key);
    if (values.length !== 1 || !values[0].trim()) return;
  }
  if (url.searchParams.get('code_challenge_method') !== 'S256') return;
  const redirect = url.searchParams.getAll('redirect_uri');
  if (redirect.length !== 1 || !URL.canParse(redirect[0])) return;
  const back = new URL(redirect[0]);
  if (back.protocol !== 'http:' || !['localhost','127.0.0.1','[::1]'].includes(back.hostname)
      || !back.port || back.username || back.password || back.search || back.hash || back.pathname !== '/auth/callback') return;
  return url.href;
}

async function list(client, signal) {
  const ids = new Set();
  let cursor;
  for (let page = 0; page < 10; page++) {
    signal?.throwIfAborted();
    const reply = await client.call('model/list', { limit: 100, includeHidden: false, cursor });
    if (!Array.isArray(reply.data)) break;
    for (const row of reply.data) {
      const name = row?.model || row?.id;
      if (typeof name !== 'string' || !/^(?!sk-)[a-z0-9_.-]{1,180}$/i.test(name) || row.hidden) continue;
      if (Array.isArray(row.inputModalities) && !row.inputModalities.includes('text')) continue;
      ids.add(name);
    }
    cursor = reply.nextCursor;
    if (!cursor) break;
  }
  if (!ids.size) throw new Error('No Codex text models are available. Check your plan and sign in again.');
  return [...ids];
}

async function generate(client, model, { system, prompt, maxTokens, signal }) {
  // Reject profiles exposing any tools through managed MCP configuration.
  const mcp = await client.call('mcpServerStatus/list', { limit: 1 });
  if (!Array.isArray(mcp.data) || mcp.data.length || mcp.nextCursor) {
    throw new Error('This Codex profile has external tools. Use a manual handoff or an OpenAI API key.');
  }
  signal.throwIfAborted();
  const opened = await client.call('thread/start', {
    ephemeral: true, cwd: client.cwd, model, modelProvider: 'openai',
    sandbox: 'read-only', approvalPolicy: 'never',
    developerInstructions: 'Return text only. Do not call tools or access files. Aim for at most ' +
      maxTokens + ' output tokens.\n' + system,
  });
  const threadId = opened.thread?.id;
  if (!threadId || !opened.thread.ephemeral || opened.thread.modelProvider !== 'openai' ||
      opened.instructionSources?.length || opened.model !== model || opened.approvalPolicy !== 'never' ||
      opened.sandbox?.type !== 'readOnly' || opened.sandbox.networkAccess !== false) {
    client.close();
    throw new Error('Codex could not start a private thread with the selected model.');
  }
  let answer = '', complete;
  const finished = new Promise(resolve => { complete = resolve; });
  function onEvent(method, params) {
    if (params.threadId !== threadId) return;
    const item = params.item;
    if (item?.type === 'refusal') return client.close(filtered);
    if (method === 'model/rerouted' || (method === 'item/started' &&
        !['userMessage','agentMessage','reasoning','plan','contextCompaction'].includes(item?.type))) {
      client.close('Codex attempted a different model or a tool. The request was stopped.');
    } else if (method === 'item/completed' && item?.type === 'agentMessage' &&
        (!item.phase || item.phase === 'final_answer') && typeof item.text === 'string') {
      answer = item.text.trim();
    } else if (method === 'turn/completed') complete({ turn: params.turn });
  }
  const stop = message => complete({ error: message });
  client.events.on('notification', onEvent);
  client.events.once('closed', stop);
  try {
    signal.throwIfAborted();
    const started = await client.call('turn/start', {
      threadId, model, input: [{ type: 'text', text: prompt }], approvalPolicy: 'never',
      sandboxPolicy: { type: 'readOnly', networkAccess: false,
        access: { type: 'restricted', includePlatformDefaults: false, readableRoots: [] } },
    });
    const { turn, error } = await finished;
    if (error) throw new Error(error);
    if (!turn?.id || turn.id !== started.turn?.id) throw new Error(invalidAnswer);
    if (turn.status !== 'completed' || turn.error) throw new Error(failure(turn.error));
    const issue = answerIssue(answer);
    if (issue) throw new Error(issue);
    return { text: answer };
  } finally {
    client.events.off('notification', onEvent);
    client.events.off('closed', stop);
    client.call('thread/unsubscribe', { threadId }).catch(() => {});
  }
}

export function createCodexBridge({ home, launch = start } = {}) {
  let client, pending, starting, loginFailed = false, busy = false;
  async function connect() {
    if (!home || !isAbsolute(home)) throw new Error(disabled);
    if (!client) {
      client = session(home, launch, () => {
        if (pending) loginFailed = true;
        client = pending = undefined;
      });
      client.events.on('notification', (method, data) => {
        if (method !== 'account/login/completed' || !data.loginId) return;
        // A completion can arrive in the same stdout chunk as the start reply,
        // before the awaiting caller gets its login ID. Never retain raw errors.
        if (starting) starting.set(data.loginId, data.success === true);
        if (data.loginId !== pending) return;
        pending = undefined;
        loginFailed = data.success !== true;
      });
    }
    const current = client;
    await current.ready;
    return current;
  }
  async function signedIn(c) {
    const connected = (await c.call('account/read', { refreshToken: false })).account?.type === 'chatgpt';
    if (connected) {
      loginFailed = false;
      pending = undefined;
    }
    return connected;
  }
  async function exclusive(fn) {
    if (busy) throw new Error('Wait for the current Codex request to finish.');
    busy = true;
    try { return await fn(await connect()); }
    finally { busy = false; }
  }
  async function requireLogin(c) {
    if (!(await signedIn(c))) throw new Error('Connect your ChatGPT account in Models first.');
  }
  async function cancelPending(c) {
    if (pending) {
      await c.call('account/login/cancel', { loginId: pending });
      pending = undefined;
      loginFailed = false;
    }
    return { ok: true };
  }
  return {
    async status() {
      const connected = await signedIn(await connect());
      if (!connected && loginFailed) return { connected, pending: false, message: signInFailed };
      return { connected, pending: !connected && !!pending };
    },
    login: () => exclusive(async c => {
      if (pending) throw new Error('Finish or cancel the current ChatGPT sign-in first.');
      if (await signedIn(c)) throw new Error('ChatGPT is already connected.');
      loginFailed = false;
      starting = new Map();
      try {
        const reply = await c.call('account/login/start', { type: 'chatgpt' });
        const authUrl = checkedUrl(reply.authUrl);
        if (reply.type !== 'chatgpt' || typeof reply.loginId !== 'string' || !reply.loginId || !authUrl) {
          c.close();
          throw new Error('Codex did not provide an official sign-in link. Update the CLI.');
        }
        if (starting.get(reply.loginId) === false) {
          loginFailed = true;
          throw new Error(signInFailed);
        }
        if (!starting.has(reply.loginId)) pending = reply.loginId;
        return { authUrl };
      } finally {
        starting = undefined;
      }
    }),
    // Cancellation can race a successful browser callback. Never turn a
    // late cancel into a logout, even when the login ID is already gone.
    cancel: () => pending ? exclusive(cancelPending) : Promise.resolve({ ok: true }),
    logout: () => exclusive(async c => {
      if (pending) return cancelPending(c); // Older UIs used logout to cancel.
      await c.call('account/logout');
      loginFailed = false;
      c.close();
      return { ok: true };
    }),
    async models(config, { signal } = {}) {
      const c = await connect();
      await requireLogin(c);
      return list(c, signal);
    },
    complete: (config, task) => exclusive(async c => {
      await requireLogin(c);
      const signal = AbortSignal.any([AbortSignal.timeout(task.maxTokens > 2400 ? codexPageTimeout : 90000), ...(task.signal ? [task.signal] : [])]);
      if (!(await list(c, signal)).includes(config.model)) throw new Error('Choose a model from the current Codex list.');
      const abort = () => c.close(stopReason(signal));
      signal.addEventListener('abort', abort, { once: true });
      try { return await generate(c, config.model, { ...task, signal }); }
      finally { signal.removeEventListener('abort', abort); }
    }),
    close() { client?.close(); },
  };
}

// Paired, personal installations only. The existing CLI owns its credentials
// and lifecycle. Never expose its files or provide login/logout through this
// adapter. An ephemeral exec reads text on stdin in a separate working folder.
const installedConfig = {
  ...safeConfig,
  'features.code_mode': false,
  'features.plugins': false,
  'features.computer_use': false,
  'features.unified_exec': false,
  'features.image_generation': false,
  'features.multi_agent_v2': false,
  'features.skip_host_skill_discovery': true,
  'features.skill_mcp_dependency_install': false,
  'features.code_mode_host': false,
  'features.shell_snapshot_v2': false,
  'features.standalone_web_search': false,
  model_reasoning_effort: 'low',
};
// Leave the OS user's storage backend alone. Use the CLI's scalar feature
// switch instead of the older nested setting.
delete installedConfig.cli_auth_credentials_store;
delete installedConfig['features.code_mode.enabled'];
const installedArgs = ['-a', 'never', ...Object.entries(installedConfig)
  .flatMap(([key, value]) => ['-c', key + '=' + JSON.stringify(value)]), '-c', 'mcp_servers={}'];

function installedEnvironment() {
  const env = { HOME: homedir(), USERPROFILE: homedir(), PATH: process.env.PATH || '' };
  if (isAbsolute(process.env.CODEX_HOME || '')) env.CODEX_HOME = process.env.CODEX_HOME;
  for (const name of ['SystemRoot','WINDIR','TEMP','TMP','LANG','PATHEXT','LOCALAPPDATA','APPDATA','XDG_RUNTIME_DIR']) {
    if (process.env[name]) env[name] = process.env[name];
  }
  return env;
}

function visibleModels(raw) {
  let rows;
  try { rows = JSON.parse(raw).models; } catch { return []; }
  if (!Array.isArray(rows)) return [];
  const names = new Set();
  for (const row of rows) {
    if (row?.visibility !== 'list' || typeof row.slug !== 'string' ||
        !/^(?!sk-)[a-z0-9][a-z0-9_.-]{0,179}$/i.test(row.slug)) continue;
    if (Array.isArray(row.input_modalities) && !row.input_modalities.includes('text')) continue;
    names.add(row.slug);
  }
  return [...names];
}

export function createInstalledCodex({ home, launch = start } = {}) {
  if (!home || !isAbsolute(home)) throw new Error(disabled);
  const cwd = join(home, 'empty');
  const active = new Set();
  let closed = false, busy = false, catalog = [], stamp = 0;

  // Buffer only the bounded catalog or status. Parse generation events as
  // they arrive so a tool attempt terminates the child immediately.
  function invoke(args, { signal, input, status = false } = {}) {
    return new Promise((resolve, reject) => {
      if (closed || signal?.aborted) return reject(new Error(stopReason(signal)));
      const writing = input !== undefined;
      let child;
      try {
        child = launch(args, { cwd, env: installedEnvironment(), windowsHide: true,
          stdio: ['pipe','pipe',status ? 'pipe' : 'ignore'] });
      } catch { return reject(new Error(unavailable)); }
      let done = false, output = '', answer = '', started = false, finished = false, bytes = 0;
      function settle(message, value) {
        if (done) return;
        done = true;
        active.delete(abort);
        signal?.removeEventListener('abort', abort);
        clearTimeout(timer);
        if (message) {
          child.kill();
          reject(new Error(message));
        } else resolve(value);
      }
      const abort = () => settle(stopReason(signal));
      const timer = setTimeout(() => settle(timedOut), writing ? codexPageTimeout : 20000);
      active.add(abort);
      signal?.addEventListener('abort', abort, { once: true });
      child.on('error', () => settle(unavailable));
      child.stdin.on('error', abort);
      child.stdout.on('error', abort);
      child.once('close', code => {
        if (status) return settle(null, code === 0 && /^Logged in using ChatGPT\s*$/im.test(output));
        if (code !== 0) return settle(writing ? interrupted : unavailable);
        if (!writing) return settle(null, output);
        const issue = finished ? answerIssue(answer) : invalidAnswer;
        if (issue) return settle(issue);
        settle(null, { text: answer });
      });
      function count(chunk) {
        bytes += chunk.length;
        if (bytes > (writing ? 2_000_000 : status ? 32_000 : 8_000_000)) settle('Codex response exceeded the size limit.');
      }
      child.stdout.on('data', count);
      if (status) {
        child.stderr.on('error', abort);
        child.stderr.on('data', chunk => { count(chunk); if (!done) output += chunk.toString(); });
      }
      if (writing) {
        const lines = createInterface({ input: child.stdout });
        lines.on('error', abort);
        lines.on('line', line => {
          if (!line.trim() || done) return;
          let event;
          try { event = JSON.parse(line); } catch { return settle(invalidAnswer); }
          const type = event?.type;
          // Allow the CLI to reconnect within its own turn. We never reissue
          // a prompt and still require the final message and turn.completed.
          if (type === 'error' && !event.code && !event.error && !event.codexErrorInfo &&
              /^Reconnecting\.\.\. \d+\/\d+\s*$/.test(event.message)) return;
          if (type === 'error' || type === 'turn.failed') return settle(failure(event.error ?? event));
          if (type === 'model.rerouted') return settle('Codex attempted a different model. The request was stopped.');
          if (type === 'turn.started') { started = true; return; }
          if (type === 'turn.completed') { finished = true; return; }
          if (typeof type !== 'string' || !type.startsWith('item.')) return;
          const item = event.item;
          if (item?.type === 'refusal') return settle(filtered);
          // 0.177 sends pre-turn configuration notices as completed error items.
          // Accept just our two known restrictions. Never accept a failed turn.
          if (item?.type === 'error') {
            if (!started && type === 'item.completed' &&
                /^(?:Under-development features enabled: skip_host_skill_discovery\.|Code Mode is unavailable because code-mode host is disabled\.)/.test(item.message)) return;
            return settle(failure(item));
          }
          if (!['agent_message','reasoning','todo_list'].includes(item?.type)) {
            return settle('Codex attempted a tool. The request was stopped.');
          }
          if (type === 'item.completed' && item.type === 'agent_message' &&
              (!item.phase || item.phase === 'final_answer') && typeof item.text === 'string') answer = item.text.trim();
        });
      } else {
        child.stdout.setEncoding('utf8');
        child.stdout.on('data', chunk => { if (!done) output += chunk; });
      }
      child.stdin.end(input);
    });
  }
  const loggedIn = signal => invoke(['login','status'], { signal, status: true });
  async function available(signal, refresh) {
    if (!await loggedIn(signal)) throw new Error('Sign in to the installed Codex CLI with ChatGPT first.');
    if (!refresh && catalog.length && Date.now() - stamp < 15 * 60 * 1000) return catalog;
    const args = [...installedArgs, 'debug', 'models'];
    const names = visibleModels(await invoke(args, { signal }));
    if (!names.length) throw new Error('No Codex text models found. Update the installed Codex CLI.');
    catalog = names;
    stamp = Date.now();
    return catalog;
  }
  return {
    async status() { return { connected: await loggedIn(), pending: false }; },
    async models(config, { signal } = {}) { return [...await available(signal, true)]; },
    async complete(config, { system = '', prompt, maxTokens, signal }) {
      if (busy) throw new Error('Wait for the current Codex request to finish.');
      busy = true;
      try {
        if (!(await available(signal, false)).includes(config.model)) throw new Error('Choose a model from the current Codex list.');
        const input = 'You are a text generator. Return only the requested final answer. ' +
          'Do not call tools, access files, browse or run commands. Aim for at most ' +
          maxTokens + ' output tokens.\n' + system + '\n\n' + prompt;
        return await invoke([...installedArgs, 'exec', '--ignore-user-config', '--ephemeral',
          '--skip-git-repo-check', '--sandbox', 'read-only', '--json', '--model', config.model, '-'], { signal, input });
      } finally { busy = false; }
    },
    close() {
      closed = true;
      for (const abort of active) abort();
    },
  };
}
