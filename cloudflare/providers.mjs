// Only preset API destinations belong on the public Worker. Its caller checks the
// signed-in session and supplies the key bound to that session and destination.
import { models as listModels, complete as generate } from '../connections.mjs';

const presets = new Set(['oa', 'an', 'ds', 'or', 'go', 'codex', 'cc']);

export function allowedProvider(config) {
  return config?.access === 'api' && presets.has(config.provider) &&
    (config.baseUrl == null || config.baseUrl === '');
}

function hosted(config) {
  if (!allowedProvider(config)) throw new Error('Choose a supported API provider for this installation.');
  return config;
}

export async function models(config, { signal, verifyKey } = {}) {
  return listModels(hosted(config), { signal, verifyKey });
}

export async function complete(config, { system, prompt, maxTokens, signal } = {}) {
  return generate(hosted(config), { system, prompt, maxTokens, signal });
}
