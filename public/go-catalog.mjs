// OpenCode Go text models, checked 2026-12-13 against /inference/go/v1/models.
// Omit client-only free tiers, decision models and embeddings. This is an
// offline suggestion list. A connected workspace may expose a different set.
const catalog = [
  ['glm-5.4', 'GLM-5.4'],
  ['glm-5.3', 'GLM-5.3'],
  ['glm-5.3-flash', 'GLM-5.3 Flash'],
  ['deepseek-v4.1-flash', 'DeepSeek V4.1 Flash 1017'],
  ['deepseek-v4-pro', 'DeepSeek V4 Pro'],
  ['kimi-k3.1-pro', 'Kimi K3.1 Pro'],
  ['kimi-k3', 'Kimi K3'],
  ['gpt-6-luna', 'GPT-6 Luna', 'responses'],
  ['gpt-5.6-luna', 'GPT-5.6 Luna', 'responses'],
  ['claude-haiku-5-5', 'Claude Haiku 5.5', 'messages'],
  ['grok-4.7', 'Grok 4.7', 'responses'],
  ['gemini-4-argon', 'Gemini 4 Argon'],
  ['minimax-m4', 'MiniMax M4'],
  ['minimax-m3.1-flash', 'MiniMax M3.1 Flash'],
  ['minimax-m3', 'MiniMax M3', 'messages'],
  ['qwen4-max', 'Qwen4 Max', 'messages'],
  ['qwen3.8-max', 'Qwen3.8 Max', 'messages'],
  ['qwen3.8-flash', 'Qwen3.8 Flash', 'messages'],
  ['qwen3.7-plus', 'Qwen3.7 Plus', 'messages'],
  ['mimo-v2.6-flash', 'MiMo V2.6 Flash'],
  ['mimo-v2.6-pro', 'MiMo V2.6 Pro'],
  ['longcat-2.5', 'LongCat 2.5'],
  ['step-5', 'Step 5'],
  ['hy4', 'Hy4'],
  ['hy4-flash', 'Hy4 Flash'],
  ['muse-spark-1.3-contributor', 'Muse Spark 1.3 Contributor', 'responses'],
  ['muse-spark-1.2-contributor', 'Muse Spark 1.2 Contributor', 'responses'],
  ['beam-contributor', 'Beam Contributor'],
];

export const goModels = catalog.map(([id, name]) => [id, name]);
export const goRoot = 'https://opencode.ai/inference/go';
const protocols = new Map(catalog.map(([id, , format = 'chat']) => [id, format]));

// Go translates between text protocols. Prefer native where supported and
// use Go's chat interface for Gemini and new IDs. Never trust catalog URLs.
// https://opencode.ai/docs/console/go/#endpoints
export function goFormat(id) {
  return protocols.get(id) || 'chat';
}

export function goEndpoint(id) {
  const format = goFormat(id);
  if (format === 'messages') return goRoot + '/anthropic/v1/messages';
  return goRoot + '/openai/v1/' + (format === 'responses' ? 'responses' : 'chat/completions');
}
