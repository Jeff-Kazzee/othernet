// Shared fetch transport for Node and the hosted Worker. Never read ambient
// credentials, execute tools, follow redirects, retry or change accounts.
import { Buffer } from 'node:buffer';
import { randomUUID } from 'node:crypto';
import { goEndpoint, goFormat, goRoot } from './public/go-catalog.mjs';

const providers = {
  oa:       ['https://api.openai.com/v1',     'responses', 'chat'],
  an:       ['https://api.anthropic.com/v1',  'messages'],
  ds:       ['https://api.deepseek.com',       'chat', 'messages'],
  or:       ['https://openrouter.ai/api/v1',   'responses', 'chat'],
  go:       [goRoot, 'auto'],
  customoa: [null, 'chat', 'responses'],
  customan: [null, 'messages'],
  // The API choices use the underlying model services directly. Plan
  // selections travel through a separate, user-controlled client handoff.
  codex:    ['https://api.openai.com/v1',     'responses'],
  cc:       ['https://api.anthropic.com/v1',  'messages'],
};
const routes = { chat: 'chat/completions', responses: 'responses', messages: 'messages' };
const modelId = /^(?!sk-|oc_sk_)[a-z0-9_.@~:+/-]{1,180}$/i;
const conversationId = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const openaiNonText = /(?:^|[-.:])(?:embedding|moderation|realtime|audio|transcribe|whisper|tts|image|dall-e|sora|davinci|babbage|search-index)(?:[-.:]|$)/i;
const filtered = 'The model provider reported a content filter or refusal. No partial response was applied.';

function resolve(config, listing) {
  const { provider, baseUrl, access } = config ?? {};
  if (typeof provider !== 'string' || !Object.hasOwn(providers, provider)) {
    throw new Error('Select a supported model provider.');
  }
  if (access === 'plan') throw new Error('Use the official client for this subscription. No API call was made.');
  const [preset, ...formats] = providers[provider];
  const format = config.format || formats[0];
  if (!formats.includes(format)) throw new Error('This provider does not support the selected API format.');
  if (provider === 'go') {
    return {
      url: new URL(listing ? goRoot + '/v1/models' : goEndpoint(config.model)),
      local: false,
      format: listing ? 'chat' : goFormat(config.model),
    };
  }

  // DeepSeek only documents model discovery on the main REST endpoint.
  const deepMessages = provider === 'ds' && format === 'messages';
  const base = deepMessages && !listing ? preset + '/anthropic/v1' : preset ?? baseUrl;
  if (typeof base !== 'string' || base.length > 2048 || !URL.canParse(base) ||
      !/^https?:\/\//i.test(base) || /[\s?#\\]/.test(base)) {
    throw new Error('Enter a valid HTTPS base URL without credentials, query or fragment.');
  }
  const url = new URL(base);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.username || url.password || /(?:sk-|oc_sk_)[a-z0-9_-]{8,}/i.test(url.pathname) || (!local && url.protocol !== 'https:')) {
    throw new Error('Use HTTPS without embedded credentials. HTTP is available only on loopback.');
  }
  if (!preset) {
    let prefix = url.pathname.replace(/\/+$/, '').replace(/\/(?:chat\/completions|responses|messages|models)$/, '');
    if (!prefix || (format === 'messages' && !prefix.endsWith('/v1'))) prefix += '/v1';
    url.pathname = prefix;
  }
  url.pathname = url.pathname.replace(/\/+$/, '') + '/' + (listing ? 'models' : routes[format]);
  if (listing && ['an', 'cc'].includes(provider)) url.searchParams.set('limit', '1000');
  return { url, local, format: deepMessages && listing ? 'chat' : format };
}

export function endpoint(config) {
  return resolve(config, false).url.href;
}

function headers(config, dest, listing) {
  const { provider, key, access, version } = config;
  const headers = { accept: 'application/json' };
  if (!listing) headers['content-type'] = 'application/json';
  const messages = dest.format === 'messages';
  if (messages) {
    if (version && (typeof version !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(version))) {
      throw new Error('Enter the Anthropic API version as YYYY-MM-DD.');
    }
    headers['anthropic-version'] = version || '2023-06-01';
  }
  if (provider === 'or' && listing) return headers; // Public catalog, always anonymous.
  if (provider === 'go') {
    headers['user-agent'] = 'OthernetStudio/1.0';
    if (listing && access === 'api' && !key) return headers;
    if (!listing) {
      const id = config.conversation;
      headers['x-opencode-session'] = typeof id === 'string' && conversationId.test(id) ? id : randomUUID();
    }
  }
  if (access === 'none') {
    if (key || !dest.local || !provider.startsWith('custom')) {
      throw new Error('Keyless access is only available on local custom endpoints with an empty key field.');
    }
  } else {
    if (access !== 'api' || typeof key !== 'string' || !/^[!-~]{1,4096}$/.test(key)) {
      throw new Error('Choose API access and supply a valid key for this connection.');
    }
    if (messages && provider !== 'go') headers['x-api-key'] = key;
    else headers.authorization = 'Bearer ' + key;
  }
  return headers;
}

function httpError(status, listing) {
  if (status >= 300 && status < 400) return 'Redirect blocked. Check the exact API base URL.';
  if (status === 401 || status === 403) return 'The provider rejected this credential or model permission.';
  if (status === 402 || status === 429) return 'The provider reported a usage, billing or rate limit. No fallback was used.';
  if (status === 404 && listing) return 'Model discovery unavailable. Enter a model ID manually.';
  return 'The provider returned HTTP ' + status + '. Check the endpoint and model before retrying.';
}

async function request(config, signal, payload, checkRouterKey = false) {
  const listing = payload === undefined;
  const dest = resolve(config, listing);
  // OpenRouter's model catalog is public. Only an explicit key check may
  // send credentials to its separate, fixed key metadata endpoint.
  if (checkRouterKey) dest.url = new URL('https://openrouter.ai/api/v1/key');
  const opts = {
    method: listing ? 'GET' : 'POST',
    headers: headers(config, dest, listing && !checkRouterKey),
    redirect: 'manual',
    signal: AbortSignal.any([AbortSignal.timeout(listing ? 20000 : signal ? 180000 : 90000), ...(signal ? [signal] : [])]),
  };
  if (!listing) opts.body = JSON.stringify(payload);
  // Never include provider response bodies, client errors or abort reasons in errors.
  let message,code;
  try {
    opts.signal.throwIfAborted();
    const res = await fetch(dest.url.href, opts);
    if (!res.ok) {
      message = httpError(res.status, listing);
      code = ({401:'credential',403:'permission',402:'limit',429:'limit'})[res.status];
      await res.body?.cancel();
    } else {
      const chunks = [];
      let size = 0;
      for await (const chunk of res.body) {
        size += chunk.byteLength;
        if (size > (listing ? 8 : 2) * 1024 * 1024) {
          message = 'Provider response exceeded the local size limit.';
          break;
        }
        chunks.push(chunk);
      }
      if (!message) {
        message = 'The provider returned invalid JSON. Check its API format.';
        const result = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        message = !listing && result?.error?.code === 'content_filter' ? filtered :
          'The provider reported an error. Check the selected model and API format.';
        if (result && typeof result === 'object' && !result.error) {
          // A misconfigured gateway can echo request headers even on HTTP 200.
          message = 'A potentially sensitive provider response was withheld.';
          if (!config.key || config.key.length < 8 || !JSON.stringify(result).includes(config.key)) return result;
        }
      }
    }
  } catch {
    if (signal?.aborted) throw new Error('Request canceled. No retry was made.');
    if (opts.signal.aborted) throw new Error('The provider timed out. Usage is unknown. No retry was made.');
  }
  throw Object.assign(new Error(message || 'Could not reach the model provider. Check its address and connection.'),{code});
}

export async function models(config, { signal, verifyKey = false } = {}) {
  if (verifyKey && config.provider === 'or') {
    const result = await request(config, signal, undefined, true);
    if (!result.data || typeof result.data !== 'object' || Array.isArray(result.data))
      throw Error('OpenRouter could not confirm this key.');
    if (result.data.is_management_key === true || result.data.is_provisioning_key === true)
      throw Object.assign(Error('Use a regular OpenRouter API key for generation.'),{code:'credential'});
    return []; // Never return metadata, key fragments or account information.
  }
  const data = await request(config, signal);
  const entries = Array.isArray(data) ? data : data.data ?? data.models;
  if (!Array.isArray(entries)) throw new Error('Model discovery unavailable. Enter a model ID manually.');
  const ids = new Set();
  for (const entry of entries) {
    const id = typeof entry === 'string' ? entry : entry?.id ?? entry?.name;
    if (typeof id !== 'string' || !modelId.test(id) || id.endsWith(':batch')) continue;
    if (config.provider === 'go' && ((entry.type && entry.type !== 'chat') || id.endsWith('-free'))) continue;
    // OpenAI also lists pure audio, image and vector models, often without modalities.
    if (['oa', 'codex'].includes(config.provider) && openaiNonText.test(id)) continue;
    const metadata = entry.architecture ?? entry;
    const input = metadata.input_modalities ?? entry.modalities?.input;
    const output = metadata.output_modalities ?? entry.modalities?.output;
    if (Array.isArray(input) && !input.includes('text')) continue;
    if (Array.isArray(output) && (output.length !== 1 || output[0] !== 'text')) continue;
    ids.add(id);
  }
  if (!ids.size) throw new Error('No text models found. Enter a model ID manually.');
  return [...ids];
}

function body(config, format, { system, prompt, maxTokens }) {
  const { provider, model, upstream } = config;
  if (typeof model !== 'string' || !modelId.test(model)) throw new Error('Enter a valid model ID.');
  if (typeof system !== 'string' || typeof prompt !== 'string' || !prompt.trim() ||
      prompt.length + system.length > 100000) throw new Error('Supply a prompt within the context limit.');
  if (!Number.isInteger(maxTokens) || maxTokens < 1 || maxTokens > 16384) {
    throw new Error('Choose an output token limit between 1 and 16384.');
  }
  const data = { model };
  if (format === 'responses') {
    data.input = prompt;
    data.instructions = system;
    data.max_output_tokens = maxTokens;
    data.store = false;
  } else {
    data.messages = [{ role: 'user', content: prompt }];
    if (format === 'messages') data.system = system;
    else if (system) data.messages.unshift({ role: 'system', content: system });
    if (provider === 'oa') data.max_completion_tokens = maxTokens;
    else data.max_tokens = maxTokens;
  }
  if (provider === 'ds') data.thinking = { type: 'disabled' };
  if (provider === 'or') {
    data.provider = { allow_fallbacks: false };
    if (upstream) {
      if (typeof upstream !== 'string' || !/^[a-z0-9._/-]{1,128}$/i.test(upstream)) {
        throw new Error('Specify one OpenRouter provider slug.');
      }
      data.provider.only = [upstream];
    }
  }
  return data;
}

function output(data, format) {
  const choice = format === 'chat' ? data.choices?.[0] : undefined;
  const reason = data.incomplete_details?.reason ?? data.stop_reason ?? choice?.finish_reason;
  let blocks = format === 'messages' ? data.content : choice?.message?.content;
  if (format === 'responses' && Array.isArray(data.output)) {
    blocks = data.output.filter(item => item?.type === 'message' && (!item.role || item.role === 'assistant'))
      .flatMap(item => item.content);
  }
  // Rely on explicit signals only. Never echo diagnostics or classify ordinary
  // text that happens to talk about refusals, filters or other sensitive topics.
  const refusal = choice?.message?.refusal;
  if (reason === 'content_filter' || reason === 'refusal' ||
      (typeof refusal === 'string' && refusal.trim()) ||
      (Array.isArray(blocks) && blocks.some(b => b?.type === 'refusal'))) throw new Error(filtered);
  if (['length', 'max_tokens', 'max_output_tokens', 'model_context_window_exceeded'].includes(reason)) {
    throw new Error('The answer exceeded its limit. No partial response was applied.');
  }
  if (['incomplete', 'failed', 'cancelled'].includes(data.status)) {
    throw new Error('The provider did not finish the answer. No partial response was applied.');
  }
  if (format === 'responses' && data.output_text) blocks = data.output_text;
  const text = Array.isArray(blocks)
    ? blocks.filter(b => ['text', 'output_text'].includes(b?.type) && typeof b.text === 'string')
      .map(b => b.text).join('\n')
    : blocks;
  if (typeof text !== 'string' || !text.trim()) throw new Error('No usable text was returned by the model.');
  const result = { text: text.trim() };
  if (data.usage) {
    const u = data.usage;
    const usage = {
      input_tokens: u.input_tokens ?? u.prompt_tokens,
      output_tokens: u.output_tokens ?? u.completion_tokens,
      total_tokens: u.total_tokens,
      cost: u.cost,
    };
    for (const key of Object.keys(usage)) if (!Number.isFinite(usage[key]) || usage[key] < 0) delete usage[key];
    if (Object.keys(usage).length) result.usage = usage;
  }
  return result;
}

export async function complete(config, { system = '', prompt, maxTokens = 1024, signal } = {}) {
  const { format } = resolve(config, false);
  const payload = body(config, format, { system, prompt, maxTokens });
  return output(await request(config, signal, payload), format);
}
