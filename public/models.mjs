import {goModels,goEndpoint} from './go-catalog.mjs';
import {assertApiKey} from './api-key.mjs';

// Provider suggestions checked 2026-12-13. Connected accounts supply live lists.
const codexModels=[
  ['gpt-6.3-astra','GPT-6.3 Astra'],['gpt-6.2-sol','GPT-6.2 Sol'],
  ['gpt-6.1-terra','GPT-6.1 Terra'],['gpt-6-luna','GPT-6 Luna'],
  ['gpt-6.2-astra','GPT-6.2 Astra'],['gpt-6.1-sol','GPT-6.1 Sol'],['gpt-6-astra','GPT-6 Astra']
];
const openaiModels=[...codexModels,['gpt-6-sol','GPT-6 Sol']];
const claudeModels=[
  ['claude-opus-5-5','Claude Opus 5.5'],['claude-fable-5-2','Claude Fable 5.2'],
  ['claude-sonnet-5-5','Claude Sonnet 5.5'],['claude-haiku-5-5','Claude Haiku 5.5']
];
const deepseekModels=[['deepseek-flash','DeepSeek V4.1 Flash'],['deepseek-v4-pro','DeepSeek V4 Pro']];
// Public OpenRouter catalog, text input and text-only output, excluding batch routes.
const routerModels=[
  ["openai/gpt-6.3-astra","OpenAI · GPT-6.3 Astra"],
  ["meta/muse-ember-1.1:free","Meta · Muse Ember 1.1 (free)"],
  ["qwen/qwen4-35b-a3b","Qwen · Qwen4 35B A3B"],
  ["qwen/qwen4-35b-a3b:tee","Qwen · Qwen4 35B A3B (TEE)"],
  ["minimax/minimax-m4","MiniMax · MiniMax M4"],
  ["~recursive/flint-latest:free","Recursive · Flint Latest (free)"],
  ["recursive/flint-v1.1:free","Recursive · Flint 1.1 (free)"],
  ["z-ai/glm-5.4","Z.ai · GLM 5.4"],
  ["amazon/ergo-1.0","Amazon Ergo"],
  ["amazon/ergo-1.0:tee","Amazon Ergo (TEE)"],
  ["scaledown/toolcall:free","ScaleDown · Toolcall (free)"],
  ["~google/gemini-hydrogen-latest","Google · Gemini Hydrogen Latest"],
  ["~google/gemini-carbon-latest","Google · Gemini Carbon Latest"],
  ["~google/gemini-neon-latest","Google · Gemini Neon Latest"],
  ["~moonshotai/kimi-pro-latest","MoonshotAI · Kimi Pro Latest"],
  ["stepfun/step-5","StepFun · Step 5"],
  ["inclusionai/lingsante-3.1-air-vl","inclusionAI · LingSante 3.1 Air VL"],
  ["inclusionai/ling-3.2-air","inclusionAI · Ling 3.2 Air"],
  ["upstage/solar-mini-4-5","Upstage · Solar Mini 4.5"],
  ["upstage/solar-pro-4-contributor","Upstage · Solar Pro 4 Contributor"],
  ["xiaomi/mimo-v2.6-flash-mopd","Xiaomi · MiMo-V2.6-Flash-MOPD"],
  ["thinkingmachines/inkling-2-mini","Thinking Machines · Inkling 2 Mini"],
  ["thinkingmachines/inkling-2-mini:tee","Thinking Machines · Inkling 2 Mini (TEE)"],
  ["radixark/daisyrose-27b","RadixArk · DaisyRose 27B"],
  ["mistralai/pixtral-large-2502","Mistral · Pixtral Large 2502"],
  ["google/gemini-4-neon","Google · Gemini 4 Neon"],
  ["openai/gpt-6.2-astra-pro","OpenAI · GPT-6.2 Astra Pro"],
  ["openai/gpt-6.2-astra","OpenAI · GPT-6.2 Astra"],
  ["openai/gpt-6.2-sol-pro","OpenAI · GPT-6.2 Sol Pro"],
  ["openai/gpt-6.2-sol","OpenAI · GPT-6.2 Sol"],
  ["tencent/hy4-flash","Tencent · Hy4 flash"],
  ["qwen/qwen4-max","Qwen · Qwen4 Max"],
  ["inclusionai/ling-3.2-flash","inclusionAI · Ling 3.2 Flash"],
  ["google/gemini-4-hydrogen","Google · Gemini 4 Hydrogen"],
  ["baidu/ernie-5.5-flash-preview","Baidu · ERNIE-5.5-Flash-Preview"],
  ["baidu/ernie-light-dt-1.0-intl","Baidu · ERNIE-Light-DT-1.0"],
  ["google/gemini-4-carbon","Google · Gemini 4 Carbon"],
  ["thinkingmachines/inkling-2-small","Thinking Machines · Inkling 2 Small"],
  ["anthropic/claude-fable-5.2","Anthropic · Claude Fable 5.2"],
  ["meta/muse-ember","Meta · Muse Ember"],
  ["anthropic/claude-mythos-5.2","Anthropic · Claude Mythos 5.2"],
  ["liquid/lfm-3-1.7b","LiquidAI · LFM3-1.7B"],
  ["liquid/lfm-3-1.7b:free","LiquidAI · LFM3-1.7B (free)"],
  ["kt/midm-k-3.0-pro","KT · Mi:dm K 3.0 Pro"],
  ["ricursiveai/ripple-65b-preview","Ricursive · Ripple 65B Preview"],
  ["tencent/hy4","Tencent · Hy4"],
  ["motif-technologies/motif-3","Motif Technologies · Motif 3"],
  ["z-ai/glm-5.3-flashx-legal","Z.ai · GLM 5.3 FlashX Legal"],
  ["openai/gpt-5.6-cyber","OpenAI · GPT-5.6 Cyber"],
  ["anthropic/claude-mythos-5","Anthropic · Claude Mythos 5"],
  ["anthropic/claude-mythos-5.1","Anthropic · Claude Mythos 5.1"],
  ["particle-ai/particle-1","Particle AI · Particle-1"],
  ["openai/gpt-6.1-terra-pro","OpenAI · GPT-6.1 Terra Pro"],
  ["openai/gpt-6.1-terra","OpenAI · GPT-6.1 Terra"],
  ["moonshotai/kimi-k3.1-pro","MoonshotAI · Kimi K3.1 Pro"],
  ["minimax/minimax-m3.1-flash","MiniMax · MiniMax M3.1 Flash"],
  ["deepseek/deepseek-v4.1-flash-1017","DeepSeek · DeepSeek V4.1 Flash 1017"],
  ["deepseek/deepseek-v4.1-flash-1017:tee","DeepSeek · DeepSeek V4.1 Flash 1017 (TEE)"],
  ["elorian/glimpse","Elorian · Glimpse"],
  ["reflection/beam-1.0-501b-a23b","Reflection · Beam 1.0 501B A23B"],
  ["prism-ml/ternary-bonsai-2-9b","PrismML · Ternary Bonsai 2 9B"],
  ["meta/muse-spark-open","Meta · Muse Spark Open"],
  ["nvidia/nemotron-3.5-super-vl","NVIDIA · Nemotron 3.5 Super VL"],
  ["nvidia/nemotron-3.5-super-vl:free","NVIDIA · Nemotron 3.5 Super VL (free)"],
  ["~unbiased/pareto-latest","Pareto Latest"],
  ["liquid/lfm-2.5-24b-a2b","LiquidAI · LFM2.5-24B-A2B"],
  ["google/gemini-4-argon","Google · Gemini 4 Argon"],
  ["scaledown/summarize","ScaleDown · Summarize"],
  ["scaledown/extract","ScaleDown · Extract"],
  ["meta/muse-wonder","Meta · Muse Wonder"],
  ["anthropic/claude-haiku-5.5","Anthropic · Claude Haiku 5.5"],
  ["mistralai/mistral-large-4-0","Mistral · Mistral Large 4"],
  ["inclusionai/ling-3.1-flash","inclusionAI · Ling 3.1 Flash"],
  ["openai/gpt-6.1-sol-pro","OpenAI · GPT-6.1 Sol Pro"],
  ["openai/gpt-6.1-sol","OpenAI · GPT-6.1 Sol"],
  ["anthropic/claude-sonnet-5.5","Anthropic · Claude Sonnet 5.5"],
  ["perceptron/perceptron-mk1.5","Perceptron · Perceptron Mk1.5"],
  ["fireworks/ember-1","Fireworks · Ember-1"],
  ["z-ai/glm-5.3-prime","Z.ai · GLM 5.3 Prime"],
  ["qwen/qwen3.8-max-prime","Qwen · Qwen3.8 Max Prime"],
  ["aion-labs/aion-3.5-mini","AionLabs · Aion 3.5 Mini"],
  ["aion-labs/aion-3.5","AionLabs · Aion 3.5"],
  ["cohere/command-a-plus","Cohere · Command A+"],
  ["openai/gpt-6-luna-pro","OpenAI · GPT-6 Luna Pro"],
  ["openai/gpt-6-luna","OpenAI · GPT-6 Luna"],
  ["openai/gpt-6-sol-pro","OpenAI · GPT-6 Sol Pro"],
  ["openai/gpt-6-sol","OpenAI · GPT-6 Sol"],
  ["anthropic/claude-opus-5.5","Anthropic · Claude Opus 5.5"],
  ["xiaomi/mimo-v2.6-pro-ultraspeed","Xiaomi · MiMo-V2.6-Pro-UltraSpeed"],
  ["xiaomi/mimo-v2.6-flash","Xiaomi · MiMo-V2.6-Flash"],
  ["xiaomi/mimo-v2.6-pro","Xiaomi · MiMo-V2.6-Pro"],
  ["x-ai/grok-4.7","SpaceXSI · Grok 4.7"],
  ["qwen/qwen3.8-omni-flash","Qwen · Qwen3.8 Omni Flash"],
  ["prism-ml/ternary-bonsai-2-27b","PrismML · Ternary Bonsai 2 27B"],
  ["z-ai/glm-5.3-flashx","Z.ai · GLM 5.3 FlashX"],
  ["~deepseek/deepseek-pro-latest","DeepSeek · DeepSeek Pro Latest"],
  ["~deepseek/deepseek-flash-latest","DeepSeek · DeepSeek Flash Latest"],
  ["~deepseek/deepseek-flash-latest:tee","DeepSeek · DeepSeek Flash Latest (TEE)"],
  ["inference-net/schematron-v2-turbo","Inference.net · Schematron V2 Turbo"],
  ["inference-net/schematron-v2-small","Inference.net · Schematron V2 Small"],
  ["~openai/gpt-astra-latest","OpenAI · GPT Astra Latest"],
  ["~openai/gpt-sol-latest","OpenAI · GPT Sol Latest"],
  ["~openai/gpt-terra-latest","OpenAI · GPT Terra Latest"],
  ["~openai/gpt-luna-latest","OpenAI · GPT Luna Latest"],
  ["sakana/fugu-ultra-v2","Sakana · Fugu Ultra v2"],
  ["sakana/fugu-max","Sakana · Fugu Max"],
  ["inclusionai/ling-3.0-flash-vl","inclusionAI · Ling 3.0 Flash VL"],
  ["deepseek/deepseek-v4.1-flash","DeepSeek · DeepSeek V4.1 Flash"],
  ["openai/gpt-6-astra","OpenAI · GPT-6 Astra"],
  ["openai/gpt-6-astra-pro","OpenAI · GPT-6 Astra Pro"],
  ["qwen/qwen3.8-max-0902","Qwen · Qwen3.8 Max (0902)"],
  ["meta/muse-spark-1.3-contributor","Meta · Muse Spark 1.3 Contributor"],
  ["meta/muse-spark-1.3","Meta · Muse Spark 1.3"],
  ["google/gemini-3.8-flash","Google · Gemini 3.8 Flash"],
  ["anthropic/claude-fable-5.1","Anthropic · Claude Fable 5.1"],
  ["ibm-granite/granite-4.2-8b","IBM · Granite 4.2 8B"],
  ["~z-ai/glm-flash-latest","Z.ai · GLM Flash Latest"],
  ["~z-ai/glm-flash-latest:tee","Z.ai · GLM Flash Latest (TEE)"],
  ["qwen/qwen3.8-flash","Qwen · Qwen3.8 Flash"],
  ["z-ai/glm-5.3-flash","Z.ai · GLM 5.3 Flash"],
  ["z-ai/glm-5.3-flash:tee","Z.ai · GLM 5.3 Flash (TEE)"],
  ["meta/muse-spark-1.2-contributor","Meta · Muse Spark 1.2 Contributor"],
  ["deepseek/deepseek-v4-flash-vision-exp","DeepSeek · DeepSeek V4 Flash Vision Exp"],
  ["tencent/hy-mt2-1.8b","Tencent · Hy-MT2-1.8B"],
  ["tencent/hy-mt2-30b-a3b","Tencent · Hy-MT2-30B-A3B"],
  ["~z-ai/glm-latest","Z.ai · GLM Latest"],
  ["tencent/hy-mt2-7b","Tencent · Hy-MT2-7B"],
  ["z-ai/glm-5.3","Z.ai · GLM 5.3"],
  ["qwen/qwen3.8-27b","Qwen · Qwen3.8 27B"],
  ["qwen/qwen3.8-27b:tee","Qwen · Qwen3.8 27B (TEE)"],
  ["google/gemini-3.7-flash","Google · Gemini 3.7 Flash"],
  ["bytedance-seed/seed-2-1-turbo","ByteDance Seed · Seed 2.1 Turbo"],
  ["qwen/qwen3.8-2.4t-a95b","Qwen · Qwen3.8 2.4T A95B"],
  ["deepseek/deepseek-v4-pro-0813","DeepSeek · DeepSeek V4 Pro 0813"],
  ["x-ai/grok-4.6","SpaceXSI · Grok 4.6"],
  ["nvidia/nemotron-3.5-lightning","NVIDIA · Nemotron 3.5 Lightning"],
  ["nvidia/nemotron-3.5-lightning:free","NVIDIA · Nemotron 3.5 Lightning (free)"],
  ["sakana/sakana-namazu","Sakana · Sakana Namazu"],
  ["upstage/solar-pro4","Upstage · Solar Pro 4"],
  ["meta/muse-glimmer-30b","Meta · Muse Glimmer 30B"],
  ["meta/muse-spark-1.2","Meta · Muse Spark 1.2"],
  ["~deepseek/deepseek-v4-flash-latest","DeepSeek · DeepSeek V4 Flash Latest"],
  ["deepseek/deepseek-v4-flash-0731","DeepSeek · DeepSeek V4 Flash 0731"],
  ["thinkingmachines/inkling-small","Thinking Machines · Inkling Small"],
  ["qwen/qwen3.7-flash","Qwen · Qwen3.7 Flash"],
  ["anthropic/claude-opus-5","Anthropic · Claude Opus 5"],
  ["inclusionai/ling-3.0-flash","inclusionAI · Ling 3.0 Flash"],
  ["google/gemini-3.6-flash","Google · Gemini 3.6 Flash"],
  ["google/gemini-3.5-flash-lite","Google · Gemini 3.5 Flash Lite"],
  ["thinkingmachines/inkling","Thinking Machines · Inkling"],
  ["moonshotai/kimi-k3","MoonshotAI · Kimi K3"],
  ["meta/muse-spark-1.1","Meta · Muse Spark 1.1"],
  ["openai/gpt-5.6-luna-pro","OpenAI · GPT-5.6 Luna Pro"],
  ["openai/gpt-5.6-luna","OpenAI · GPT-5.6 Luna"],
  ["openai/gpt-5.6-terra-pro","OpenAI · GPT-5.6 Terra Pro"],
  ["openai/gpt-5.6-terra","OpenAI · GPT-5.6 Terra"],
  ["openai/gpt-5.6-sol-pro","OpenAI · GPT-5.6 Sol Pro"],
  ["openai/gpt-5.6-sol","OpenAI · GPT-5.6 Sol"],
  ["x-ai/grok-4.5","SpaceXSI · Grok 4.5"],
  ["~x-ai/grok-latest","xAI · Grok Latest"],
  ["aion-labs/aion-3.0-mini","AionLabs · Aion-3.0-Mini"],
  ["aion-labs/aion-3.0","AionLabs · Aion-3.0"],
  ["anthropic/claude-sonnet-5","Anthropic · Claude Sonnet 5"],
  ["sakana/fugu-ultra","Sakana · Fugu Ultra"],
  ["z-ai/glm-5.2","Z.ai · GLM 5.2"],
  ["moonshotai/kimi-k2.7-code","MoonshotAI · Kimi K2.7 Code"],
  ["~anthropic/claude-fable-latest","Anthropic · Claude Fable Latest"],
  ["anthropic/claude-fable-5","Anthropic · Claude Fable 5"],
  ["nvidia/nemotron-3-ultra-550b-a55b","NVIDIA · Nemotron 3 Ultra"],
  ["nvidia/nemotron-3-ultra-550b-a55b:free","NVIDIA · Nemotron 3 Ultra (free)"],
  ["qwen/qwen3.7-plus","Qwen · Qwen3.7 Plus"],
  ["minimax/minimax-m3","MiniMax · MiniMax M3"],
  ["stepfun/step-3.7-flash","StepFun · Step 3.7 Flash"],
  ["anthropic/claude-opus-4.8","Anthropic · Claude Opus 4.8"],
  ["qwen/qwen3.7-max","Qwen · Qwen3.7 Max"],
  ["google/gemini-3.5-flash","Google · Gemini 3.5 Flash"],
  ["perceptron/perceptron-mk1","Perceptron · Perceptron Mk1"],
  ["google/gemini-3.1-flash-lite","Google · Gemini 3.1 Flash Lite"],
  ["openai/gpt-chat-latest","OpenAI · GPT Chat Latest"],
  ["x-ai/grok-4.3","SpaceXSI · Grok 4.3"],
  ["mistralai/mistral-medium-3-5","Mistral · Mistral Medium 3.5"],
  ["nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free","NVIDIA · Nemotron 3 Nano Omni (free)"],
  ["~anthropic/claude-haiku-latest","Anthropic · Claude Haiku Latest"],
  ["~openai/gpt-mini-latest","OpenAI · GPT Mini Latest"],
  ["~google/gemini-pro-latest","Google · Gemini Pro Latest"],
  ["~moonshotai/kimi-latest","MoonshotAI · Kimi Latest"],
  ["~google/gemini-flash-latest","Google · Gemini Flash Latest"],
  ["~anthropic/claude-sonnet-latest","Anthropic · Claude Sonnet Latest"],
  ["qwen/qwen3.5-plus-20260420","Qwen · Qwen3.5 Plus 2026-04-20"],
  ["qwen/qwen3.6-flash","Qwen · Qwen3.6 Flash"],
  ["qwen/qwen3.6-35b-a3b","Qwen · Qwen3.6 35B A3B"],
  ["qwen/qwen3.6-27b","Qwen · Qwen3.6 27B"],
  ["qwen/qwen3.6-27b:tee","Qwen · Qwen3.6 27B (TEE)"],
  ["openai/gpt-5.5-pro","OpenAI · GPT-5.5 Pro"],
  ["openai/gpt-5.5","OpenAI · GPT-5.5"],
  ["deepseek/deepseek-v4-pro","DeepSeek · DeepSeek V4 Pro 0423"],
  ["deepseek/deepseek-v4-flash","DeepSeek · DeepSeek V4 Flash 0423"],
  ["~anthropic/claude-opus-latest","Anthropic · Claude Opus Latest"],
  ["moonshotai/kimi-k2.6","MoonshotAI · Kimi K2.6"],
  ["anthropic/claude-opus-4.7","Anthropic · Claude Opus 4.7"],
  ["z-ai/glm-5.1","Z.ai · GLM 5.1"],
  ["z-ai/glm-5.1:tee","Z.ai · GLM 5.1 (TEE)"],
  ["google/gemma-4-26b-a4b-it","Google · Gemma 4 26B A4B "],
  ["google/gemma-4-26b-a4b-it:free","Google · Gemma 4 26B A4B  (free)"],
  ["google/gemma-4-26b-a4b-it:tee","Google · Gemma 4 26B A4B  (TEE)"],
  ["google/gemma-4-31b-it","Google · Gemma 4 31B"],
  ["google/gemma-4-31b-it:free","Google · Gemma 4 31B (free)"],
  ["google/gemma-4-31b-it:tee","Google · Gemma 4 31B (TEE)"],
  ["qwen/qwen3.6-plus","Qwen · Qwen3.6 Plus"],
  ["z-ai/glm-5v-turbo","Z.ai · GLM 5V Turbo"],
  ["x-ai/grok-4.20-multi-agent","SpaceXSI · Grok 4.20 Multi-Agent"],
  ["x-ai/grok-4.20","SpaceXSI · Grok 4.20"],
  ["rekaai/reka-edge","Reka Edge"],
  ["minimax/minimax-m2.7","MiniMax · MiniMax M2.7"],
  ["openai/gpt-5.4-nano","OpenAI · GPT-5.4 Nano"],
  ["openai/gpt-5.4-mini","OpenAI · GPT-5.4 Mini"],
  ["mistralai/mistral-small-2603","Mistral · Mistral Small 4"],
  ["z-ai/glm-5-turbo","Z.ai · GLM 5 Turbo"],
  ["nvidia/nemotron-3-super-120b-a12b","NVIDIA · Nemotron 3 Super"],
  ["bytedance-seed/seed-2.0-lite","ByteDance Seed · Seed-2.0-Lite"],
  ["qwen/qwen3.5-9b","Qwen · Qwen3.5-9B"],
  ["openai/gpt-5.4-pro","OpenAI · GPT-5.4 Pro"],
  ["openai/gpt-5.4","OpenAI · GPT-5.4"],
  ["google/gemini-3.1-flash-lite-preview","Google · Gemini 3.1 Flash Lite Preview"],
  ["bytedance-seed/seed-2.0-mini","ByteDance Seed · Seed-2.0-Mini"],
  ["qwen/qwen3.5-35b-a3b","Qwen · Qwen3.5-35B-A3B"],
  ["qwen/qwen3.5-27b","Qwen · Qwen3.5-27B"],
  ["qwen/qwen3.5-27b:tee","Qwen · Qwen3.5-27B (TEE)"],
  ["qwen/qwen3.5-122b-a10b","Qwen · Qwen3.5-122B-A10B"],
  ["qwen/qwen3.5-flash-02-23","Qwen · Qwen3.5-Flash"],
  ["google/gemini-3.1-pro-preview-customtools","Google · Gemini 3.1 Pro Preview Custom Tools"],
  ["openai/gpt-5.3-codex","OpenAI · GPT-5.3-Codex"],
  ["aion-labs/aion-2.0","AionLabs · Aion-2.0"],
  ["google/gemini-3.1-pro-preview","Google · Gemini 3.1 Pro Preview"],
  ["anthropic/claude-sonnet-4.6","Anthropic · Claude Sonnet 4.6"],
  ["qwen/qwen3.5-plus-02-15","Qwen · Qwen3.5 Plus 2026-02-15"],
  ["qwen/qwen3.5-397b-a17b","Qwen · Qwen3.5 397B A17B"],
  ["minimax/minimax-m2.5","MiniMax · MiniMax M2.5"],
  ["z-ai/glm-5","Z.ai · GLM 5"],
  ["anthropic/claude-opus-4.6","Anthropic · Claude Opus 4.6"],
  ["qwen/qwen3-coder-next","Qwen · Qwen3 Coder Next"],
  ["moonshotai/kimi-k2.5","MoonshotAI · Kimi K2.5"],
  ["writer/palmyra-x5","Writer · Palmyra X5"],
  ["z-ai/glm-4.7-flash","Z.ai · GLM 4.7 Flash"],
  ["openai/gpt-5.2-codex","OpenAI · GPT-5.2-Codex"],
  ["z-ai/glm-4.7","Z.ai · GLM 4.7"],
  ["google/gemini-3-flash-preview","Google · Gemini 3 Flash Preview"],
  ["nvidia/nemotron-3-nano-30b-a3b","NVIDIA · Nemotron 3 Nano 30B A3B"],
  ["openai/gpt-5.2-chat","OpenAI · GPT-5.2 Chat"],
  ["openai/gpt-5.2-pro","OpenAI · GPT-5.2 Pro"],
  ["openai/gpt-5.2","OpenAI · GPT-5.2"],
  ["relace/relace-search","Relace · Relace Search"],
  ["z-ai/glm-4.6v","Z.ai · GLM 4.6V"],
  ["openai/gpt-5.1-codex-max","OpenAI · GPT-5.1-Codex-Max"],
  ["amazon/nova-2-lite-v1","Amazon · Nova 2 Lite"],
  ["mistralai/ministral-14b-2512","Mistral · Ministral 3 14B 2512"],
  ["mistralai/ministral-8b-2512","Mistral · Ministral 3 8B 2512"],
  ["mistralai/ministral-3b-2512","Mistral · Ministral 3 3B 2512"],
  ["mistralai/mistral-large-2512","Mistral · Mistral Large 3 2512"],
  ["deepseek/deepseek-v3.2","DeepSeek · DeepSeek V3.2"],
  ["anthropic/claude-opus-4.5","Anthropic · Claude Opus 4.5"],
  ["openai/gpt-5.1","OpenAI · GPT-5.1"],
  ["openai/gpt-5.1-codex","OpenAI · GPT-5.1-Codex"],
  ["openai/gpt-5.1-codex-mini","OpenAI · GPT-5.1-Codex-Mini"],
  ["perplexity/sonar-pro-search","Perplexity · Sonar Pro Search"],
  ["mistralai/voxtral-small-24b-2507","Mistral · Voxtral Small 24B 2507"],
  ["openai/gpt-oss-safeguard-20b","OpenAI · gpt-oss-safeguard-20b"],
  ["anthropic/claude-haiku-4.5","Anthropic · Claude Haiku 4.5"],
  ["qwen/qwen3-vl-8b-instruct","Qwen · Qwen3 VL 8B Instruct"],
  ["qwen/qwen3-vl-30b-a3b-instruct","Qwen · Qwen3 VL 30B A3B Instruct"],
  ["z-ai/glm-4.6","Z.ai · GLM 4.6"],
  ["anthropic/claude-sonnet-4.5","Anthropic · Claude Sonnet 4.5"],
  ["deepseek/deepseek-v3.2-exp","DeepSeek · DeepSeek V3.2 Exp"],
  ["thedrummer/cydonia-24b-v4.1","TheDrummer · Cydonia 24B V4.1"],
  ["relace/relace-apply-3","Relace · Relace Apply 3"],
  ["qwen/qwen3-vl-235b-a22b-instruct","Qwen · Qwen3 VL 235B A22B Instruct"],
  ["deepseek/deepseek-v3.1-terminus","DeepSeek · DeepSeek V3.1 Terminus"],
  ["qwen/qwen3-coder-flash","Qwen · Qwen3 Coder Flash"],
  ["qwen/qwen3-next-80b-a3b-instruct","Qwen · Qwen3 Next 80B A3B Instruct"],
  ["nousresearch/hermes-4-405b","Nous · Hermes 4 405B"],
  ["deepseek/deepseek-chat-v3.1","DeepSeek · DeepSeek V3.1"],
  ["z-ai/glm-4.5v","Z.ai · GLM 4.5V"],
  ["openai/gpt-5","OpenAI · GPT-5"],
  ["openai/gpt-5-mini","OpenAI · GPT-5 Mini"],
  ["openai/gpt-5-nano","OpenAI · GPT-5 Nano"],
  ["openai/gpt-oss-120b","OpenAI · gpt-oss-120b"],
  ["openai/gpt-oss-20b","OpenAI · gpt-oss-20b"],
  ["anthropic/claude-opus-4.1","Anthropic · Claude Opus 4.1"],
  ["mistralai/codestral-2508","Mistral · Codestral 2508"],
  ["qwen/qwen3-coder-30b-a3b-instruct","Qwen · Qwen3 Coder 30B A3B Instruct"],
  ["qwen/qwen3-30b-a3b-instruct-2507","Qwen · Qwen3 30B A3B Instruct 2507"],
  ["z-ai/glm-4.5","Z.ai · GLM 4.5"],
  ["z-ai/glm-4.5-air","Z.ai · GLM 4.5 Air"],
  ["qwen/qwen3-coder","Qwen · Qwen3 Coder 480B A35B"],
  ["bytedance/ui-tars-1.5-7b","ByteDance · UI-TARS 7B "],
  ["google/gemini-2.5-flash-lite","Google · Gemini 2.5 Flash Lite"],
  ["qwen/qwen3-235b-a22b-2507","Qwen · Qwen3 235B A22B Instruct 2507"],
  ["cognitivecomputations/dolphin-mistral-24b-venice-edition","Venice · Uncensored"],
  ["tngtech/deepseek-r1t2-chimera","TNG · DeepSeek R1T2 Chimera"],
  ["morph/morph-v3-large","Morph · Morph V3 Large"],
  ["morph/morph-v3-fast","Morph · Morph V3 Fast"],
  ["mistralai/mistral-small-3.2-24b-instruct","Mistral · Mistral Small 3.2 24B"],
  ["google/gemini-2.5-pro-preview","Google · Gemini 2.5 Pro Preview 06-05"],
  ["deepseek/deepseek-r1-0528","DeepSeek · R1 0528"],
  ["meta-llama/llama-guard-4-12b","Meta · Llama Guard 4 12B"],
  ["qwen/qwen3-30b-a3b","Qwen · Qwen3 30B A3B"],
  ["qwen/qwen3-14b","Qwen · Qwen3 14B"],
  ["qwen/qwen3-32b","Qwen · Qwen3 32B"],
  ["openai/gpt-4.1","OpenAI · GPT-4.1"],
  ["openai/gpt-4.1-mini","OpenAI · GPT-4.1 Mini"],
  ["openai/gpt-4.1-nano","OpenAI · GPT-4.1 Nano"],
  ["meta-llama/llama-4-maverick","Meta · Llama 4 Maverick"],
  ["meta-llama/llama-4-scout","Meta · Llama 4 Scout"],
  ["deepseek/deepseek-chat-v3-0324","DeepSeek · DeepSeek V3 0324"],
  ["mistralai/mistral-small-3.1-24b-instruct","Mistral · Mistral Small 3.1 24B"],
  ["google/gemma-3-4b-it","Google · Gemma 3 4B"],
  ["google/gemma-3-12b-it","Google · Gemma 3 12B"],
  ["cohere/command-a","Cohere · Command A"],
  ["rekaai/reka-flash-3","Reka Flash 3"],
  ["google/gemma-3-27b-it","Google · Gemma 3 27B"],
  ["thedrummer/skyfall-36b-v2","TheDrummer · Skyfall 36B V2"],
  ["perplexity/sonar-reasoning-pro","Perplexity · Sonar Reasoning Pro"],
  ["perplexity/sonar-pro","Perplexity · Sonar Pro"],
  ["perplexity/sonar-deep-research","Perplexity · Sonar Deep Research"],
  ["aion-labs/aion-rp-llama-3.1-8b","AionLabs · Aion-RP 1.0 (8B)"],
  ["qwen/qwen2.5-vl-72b-instruct","Qwen · Qwen2.5 VL 72B Instruct"],
  ["qwen/qwen-plus","Qwen · Qwen-Plus"],
  ["mistralai/mistral-small-24b-instruct-2501","Mistral · Mistral Small 3"],
  ["perplexity/sonar","Perplexity · Sonar"],
  ["microsoft/phi-4","Microsoft · Phi 4"],
  ["deepseek/deepseek-chat","DeepSeek · DeepSeek V3"],
  ["cohere/command-r7b-12-2024","Cohere · Command R7B (12-2024)"],
  ["meta-llama/llama-3.3-70b-instruct","Meta · Llama 3.3 70B Instruct"],
  ["amazon/nova-lite-v1","Amazon · Nova Lite 1.0"],
  ["amazon/nova-micro-v1","Amazon · Nova Micro 1.0"],
  ["amazon/nova-pro-v1","Amazon · Nova Pro 1.0"],
  ["openai/gpt-4o-2024-11-20","OpenAI · GPT-4o (2024-11-20)"],
  ["qwen/qwen-2.5-coder-32b-instruct","Qwen2.5 Coder 32B Instruct"],
  ["thedrummer/unslopnemo-12b","TheDrummer · UnslopNemo 12B"],
  ["meta-llama/llama-3.2-3b-instruct","Meta · Llama 3.2 3B Instruct"],
  ["qwen/qwen-2.5-72b-instruct","Qwen2.5 72B Instruct"],
  ["cohere/command-r-08-2024","Cohere · Command R (08-2024)"],
  ["cohere/command-r-plus-08-2024","Cohere · Command R+ (08-2024)"],
  ["sao10k/l3-lunaris-8b","Sao10K · Llama 3 8B Lunaris"],
  ["openai/gpt-4o-2024-08-06","OpenAI · GPT-4o (2024-08-06)"],
  ["meta-llama/llama-3.1-70b-instruct","Meta · Llama 3.1 70B Instruct"],
  ["meta-llama/llama-3.1-8b-instruct","Meta · Llama 3.1 8B Instruct"],
  ["mistralai/mistral-nemo","Mistral · Mistral Nemo"],
  ["openai/gpt-4o-mini","OpenAI · GPT-4o-mini"],
  ["openai/gpt-4o-mini-2024-07-18","OpenAI · GPT-4o-mini (2024-07-18)"],
  ["google/gemma-2-27b-it","Google · Gemma 2 27B"],
  ["openai/gpt-4o","OpenAI · GPT-4o"],
  ["openai/gpt-4o-2024-05-13","OpenAI · GPT-4o (2024-05-13)"],
  ["gryphe/mythomax-l2-13b","MythoMax 13B"],
  ["typesafe/jev-router","TypeSafe · Jev Router"],
  ["nvidia/switchyard","NVIDIA · Switchyard"],
  ["openrouter/fusion","OpenRouter · Fusion"],
  ["openrouter/pareto-code","Pareto Code Router"],
  ["openrouter/free","Free Models Router"],
  ["openrouter/bodybuilder","Body Builder (beta)"],
];
const providers={
  offline:['Othernet · Offline',[['offline','Built-in simulator']]],
  oa:['OpenAI',openaiModels,'https://platform.openai.com/api-keys'],
  an:['Anthropic',claudeModels,'https://platform.claude.com/keys/api-keys'],
  ds:['DeepSeek',deepseekModels,'https://platform.deepseek.com/api_keys'],
  or:['OpenRouter',routerModels,'https://openrouter.ai/settings/keys'],
  go:['OpenCode Go',goModels,'https://opencode.ai/console'],
  codex:['Codex · ChatGPT',codexModels,'https://platform.openai.com/api-keys'],
  cc:['Claude Code',claudeModels,'https://platform.claude.com/keys/api-keys'],
  customoa:['Custom OpenAI-compatible',[...openaiModels,...deepseekModels]],
  customan:['Custom Anthropic-compatible',[...claudeModels,...deepseekModels]]
};
const roles=['human','cast'];
const isAgent=p=>p==='codex'||p==='cc';
const isCustom=p=>p==='customoa'||p==='customan';
const publicList=d=>d.provider==='or'||(d.provider==='go'&&!d.keyId);
const validId=s=>typeof s==='string'&&/^[a-z0-9_.:/@~+-]{1,180}$/i.test(s)&&!/^(sk-|oc_sk_)/i.test(s);
const formatNames={chat:'Chat Completions',messages:'Messages',responses:'Responses'};
const formats={offline:['chat'],oa:['responses','chat'],an:['messages'],ds:['chat','messages'],
  go:['auto'],or:['responses','chat'],customoa:['chat','responses'],customan:['messages'],codex:['responses'],cc:['messages']};
const clean=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fold=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
const day=86400000;

function fresh(provider='offline'){
  return {provider,model:providers[provider][1][0][0],format:formats[provider][0],
    access:isAgent(provider)?'plan':provider==='offline'?'none':'api',baseUrl:'',version:'2023-06-01',
    keyId:'',upstream:'',name:'',auto:isCustom(provider)?'no':'yes',id:provider==='offline'?'offline':''};
}
function summarize(d){
  if(d.provider==='offline')return 'Offline · Built-in';
  const billing=d.access==='plan'?'Client handoff':d.access==='oauth'?'ChatGPT plan':d.access==='none'?'Local':d.provider==='go'?'Go plan':'API';
  const label=providers[d.provider][1].find(row=>row[0]===d.model)?.[1]||d.model;
  return providers[d.provider][0]+' · '+label+' · '+billing;
}
function profile(d){
  // Always rebuild from an allowlist. Only the opaque key reference can be stored.
  const cfg=fresh(d.provider);
  for(const key of Object.keys(cfg))if(typeof d[key]==='string')cfg[key]=d[key];
  cfg.manual=d.manual===true;
  cfg.browse=d.access==='oauth'&&d.provider==='codex'&&d.browse===true;
  cfg.apiBrowse=d.access==='api'&&!isCustom(d.provider)&&d.apiBrowse===true;
  cfg.label=summarize(cfg);
  cfg.name=cfg.name.trim()||cfg.label;
  return cfg;
}
function sameConnection(a,b){
  return ['provider','model','format','access','name','baseUrl','upstream','version','browse'].every(k=>a[k]===b[k]);
}
function endpoint(d){
  if(d.provider==='offline'||['plan','oauth'].includes(d.access))return '';
  if(d.provider==='go')return goEndpoint(d.model);
  let base={oa:'https://api.openai.com/v1',codex:'https://api.openai.com/v1',
    cc:'https://api.anthropic.com/v1',an:'https://api.anthropic.com/v1',
    ds:'https://api.deepseek.com'+(d.format==='messages'?'/anthropic/v1':''),
    or:'https://openrouter.ai/api/v1'}[d.provider];
  if(isCustom(d.provider)){
    let url;
    try{url=new URL(d.baseUrl)}catch{throw Error('Enter a full base URL.')}
    const local=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
    if(url.username||url.password||url.search||url.hash||/[\s?#\\]/.test(d.baseUrl)||!/^https?:\/\//i.test(d.baseUrl)||(!local&&url.protocol!=='https:')||
      !['https:','http:'].includes(url.protocol)||/(?:sk-|oc_sk_)[A-Za-z0-9_-]{8,}/i.test(url.pathname))
      throw Error('Use HTTPS without credentials, a query or a fragment. Local servers can use HTTP.');
    if(d.access==='none'&&!local) throw Error('Keyless access requires a loopback address.');
    let path=url.pathname.replace(/\/+$/,'').replace(/\/(?:chat\/completions|messages|responses|models)$/,'');
    if(!path||(d.provider==='customan'&&!path.endsWith('/v1'))) path+='/v1';
    base=url.origin+path;
  }
  return base+'/'+(d.format==='chat'?'chat/completions':d.format);
}
function loadState(key,{shared,localAI,userId}){
  const state={human:'offline',cast:'offline',profiles:[profile(fresh())]};
  try{
    const legacy=!shared&&!userId?'othernet:connections:1':null;
    const stored=JSON.parse(localStorage.getItem(key)||(legacy&&localStorage.getItem(legacy))||'null');
    for(const item of stored?.profiles||[]){
      if(!item||!Object.hasOwn(providers,item.provider)||!item.id||item.provider==='offline'||!validId(item.model))continue;
      const p=profile(item);
      if(!formats[p.provider].includes(p.format))continue;
      if(shared&&(isCustom(p.provider)||p.access!=='api'))continue;
      if(p.access==='oauth'&&(!localAI||p.provider!=='codex'))continue;
      state.profiles.push(p);
    }
    for(const role of roles)if(state.profiles.some(p=>p.id===stored?.[role]&&(role!=='cast'||p.provider!=='go')))state[role]=stored[role];
  }catch{ /* Offline still works if browser storage is blocked. */ }
  return state;
}
function choice(title,id,options,selected){
  return '<div class="om-choice"><span>'+title+'</span><div class="om-segments" role="group" aria-label="'+title+'">'+
    options.map(([value,name])=>'<button type="button" data-setting="'+id+'" data-value="'+value+'" aria-pressed="'+
      (value===selected)+'">'+name+'</button>').join('')+'</div></div>';
}

// A provider's public list can be reused across its formats. Workspace results
// stay with one credential and one user. No endpoint paths are read from cache.
function catalogKey(d){
  if(publicList(d))return d.provider;
  return JSON.stringify([d.provider,d.format,d.baseUrl,d.keyId,d.version,d.access]);
}
function catalogRows(d,ids){
  const names=new Map(providers[d.provider][1]);
  return [...new Set(ids.filter(validId))].slice(0,5000).map(v=>[v,names.get(v)||v]);
}
function canRefresh(d){
  return d.provider!=='offline'&&d.access!=='plan'&&
    (d.access!=='api'||d.keyId||publicList(d));
}

export function initModels({request,onChange,onClose}){
  let context,storageKey,state,draft,library,busy=false,controller,savedVersion;
  let loginTimer,signInLink='',connected=false,loginCheck;
  const catalogs=new Map(),updates=new Map(),failures=new Map(),temporary=new Map();
  const checked=new Set();
  const dialog=document.createElement('dialog');
  dialog.id='oe-models';
  dialog.setAttribute('aria-labelledby','om-heading');
  dialog.innerHTML=
    '<div class="om-inner">'+
      '<header><div><h2 id="om-heading">Model connections</h2><p id="om-intro"></p></div>'+
      '<button type="button" class="om-close" aria-label="Close model connections" data-close>×</button></header>'+
      '<div class="om-view">'+
        '<details class="om-saved"><summary>Saved connections</summary><div id="om-library"></div></details>'+
        '<div class="om-pair"></div>'+
      '</div>'+
      '<p id="om-error" role="alert" hidden></p>'+
      '<footer><p id="om-privacy"></p>'+
      '<div><button type="button" data-close>Cancel</button><button type="button" class="om-save">Save settings</button></div></footer>'+
    '</div>';
  document.body.append(dialog);
  const find=sel=>dialog.querySelector(sel);
  const id=s=>find('#oe-'+s);
  const roleName=r=>r==='human'?'Prompt':'Character';
  const current=role=>state.profiles.find(c=>c.id===state[role])||state.profiles[0];
  async function send(path,data={}){
    const {signal}=controller;
    // Another tab can change the signed-in account between opening and saving.
    if(path.startsWith('/api/key')||path==='/api/models'||path.startsWith('/api/codex/'))
      data={...data,expectedUserId:context.userId};
    const answer=await request(path,data,signal);
    signal.throwIfAborted();
    return answer;
  }
  // All accounts at this origin share a single device cookie. Hold the same
  // lock from the first storage check through confirmation and rollback.
  const canLock=()=>typeof globalThis.navigator?.locks?.request==='function';
  function exclusive(fn){
    if(!canLock())return fn();
    const {signal}=controller;
    return navigator.locks.request('othernet:connections:device',{signal},()=>{
      signal.throwIfAborted();
      return fn();
    });
  }
  async function removeKey(config){
    const result=await send('/api/key/forget',{config});
    if(result?.ok===true&&(result.status==='deleted'||result.status==='absent'))return result.status;
    // Older local installations only have in-memory, session-bound keys.
    if(!context.deviceKeys&&result?.ok===true&&!result.status)return 'deleted';
    throw Error('Could not confirm key removal. Check Devices & keys in Account & settings before removing this connection.');
  }
  function checkStorage(){
    let current;
    try{current=localStorage.getItem(storageKey)}
    catch{throw Error('Enable browser storage to save model settings.')}
    if(current!==savedVersion)throw Error('Connections changed in another tab. Close Models and reopen it to see the latest settings.');
  }
  function save(next){
    checkStorage();
    const serialized=JSON.stringify(next);
    try{localStorage.setItem(storageKey,serialized)}
    catch{throw Error('Enable browser storage to save model settings.')}
    savedVersion=serialized;
    state=next;
  }
  function withoutKeys(source,ids){
    const next={...source,profiles:source.profiles.map(cfg=>{
      if(!ids.has(cfg.keyId))return cfg;
      catalogs.delete(catalogKey(cfg));
      return {...cfg,keyId:''};
    })};
    for(const role of roles){
      if(source.profiles.some(p=>p.id===source[role]&&ids.has(p.keyId)))next[role]='offline';
    }
    return next;
  }
  function forgetDeviceKeys(remove){
    const {signal}=controller;
    return exclusive(async()=>{
      const result=await remove();
      signal.throwIfAborted();
      if(!result?.ok||!Array.isArray(result.deletedIds))throw Error('Could not confirm key removal. Check Devices & keys.');
      const ids=new Set(result.deletedIds);
      // This recovery action must also work when preferences have been lost
      // or blocked. Never replace another tab's connections with our snapshot.
      let current=state,preferencesSaved=true;
      try{
        savedVersion=localStorage.getItem(storageKey);
        current=loadState(storageKey,context);
        if(current.profiles.some(p=>ids.has(p.keyId)))save(withoutKeys(current,ids));
        else state=current;
      }catch{
        preferencesSaved=false;
        state=withoutKeys(current,ids);
      }
      cacheLists();
      onChange?.();
      return {...result,preferencesSaved};
    });
  }
  function setContext({userId='',handle='',shared=false,localAI=false,deviceKeys=false}={},initial=false){
    const next={userId:userId||'',handle:handle||'',shared:Boolean(shared),localAI:Boolean(localAI&&!shared),deviceKeys:deviceKeys===true};
    if(context&&Object.keys(next).every(k=>next[k]===context[k])){updateActive();return}
    controller?.abort();
    controller=new AbortController();
    if(dialog.open){clearSecrets();dialog.close()}
    clearTimeout(loginTimer);connected=false;signInLink='';loginCheck=null;
    catalogs.clear();updates.clear();failures.clear();temporary.clear();checked.clear();
    context=next;
    storageKey='othernet:connections:2:'+(shared?'shared:':'')+(userId||'guest');
    state=loadState(storageKey,context);
    try{
      const cache=JSON.parse(localStorage.getItem(storageKey+':lists')||'{}');
      for(const d of state.profiles){
        if(d.access==='oauth')continue;
        const k=catalogKey(d),entry=cache[k];
        if(!entry||!Array.isArray(entry.ids)||!Number.isFinite(entry.time)||entry.time>Date.now())continue;
        const rows=catalogRows(d,entry.ids);
        if(rows.length)catalogs.set(k,{rows,time:entry.time});
      }
    }catch{ /* Bundled lists work without a cache. */ }
    if(!initial)updateActive();
  }
  // The web app supplies the authenticated context after its first state read.
  // Do not start guest lookups while that request is in flight.
  setContext({},true);
  function cacheLists(){
    const cache={};
    for(const d of state.profiles){
      if(d.access==='oauth')continue;
      const k=catalogKey(d),entry=catalogs.get(k);
      if(entry)cache[k]={ids:entry.rows.map(([v])=>v),time:entry.time};
    }
    try{localStorage.setItem(storageKey+':lists',JSON.stringify(cache))}catch{ /* Keep the in-memory list. */ }
  }
  function report(msg=''){const node=find('#om-error');node.textContent=msg;node.hidden=!msg}
  function clearSecrets(){
    for(const input of dialog.querySelectorAll('.om-key input[type=password]'))input.value='';
  }
  function close(){if(!busy){clearSecrets();dialog.close()}}
  async function requireAccess(config){
    let message=''
    if(config.access==='api'&&(!config.keyId||!(await send('/api/key/status',{config})).valid))
      message='Reconnect '+providers[config.provider][0]+' in this browser, then retry your prompt.'
    if(config.access==='oauth'&&!(await send('/api/codex/status')).connected)
      message='Sign in with ChatGPT in the Codex connection to continue.'
    if(!message)return
    open()
    report(message)
    const role=roles.find(k=>draft[k].id===config.id)
    if(role)id(role+'-secret')?.focus()
    else find('.om-saved').open=true
    throw Error(message)
  }
  function open(){
    if(dialog.open)return;
    try{
      savedVersion=localStorage.getItem(storageKey);
      state=loadState(storageKey,context);
    }catch{savedVersion=undefined}
    library=state.profiles.map(c=>({...c}));
    draft={human:{...current('human')},cast:{...current('cast')}};
    find('#om-intro').innerHTML=context.shared?
      'Online generation uses API keys. <a href="https://othernet.jeffkazzee.dev/#/download" target="_blank" rel="noopener noreferrer">Download Othernet</a> for ChatGPT through Codex or a manual Claude Code handoff.':
      'Choose who writes for you and who brings the residents to life.';
    const who=context.userId?(context.handle?'Signed in as @'+context.handle:'Signed in'):'Guest';
    find('#om-privacy').textContent=who+' · '+(context.shared?
      'This host processes your key and prompts. Save checks new keys without generating content. Provider charges may apply when you generate.':
      'This installation sends requests to the provider you choose.');
    find('.om-view').scrollTop=0;
    find('.om-saved').open=false;
    report();renderLibrary();
    find('.om-pair').replaceChildren();
    for(const key of roles){
      const section=document.createElement('section');
      const [title,desc]=key==='human'?['Your prompts','Build sites and games, ask questions or edit.']:['Character activity','Write resident posts, replies and memories.'];
      section.innerHTML='<div class="om-caption"><h3>'+title+'</h3><p>'+desc+'</p></div>'+
        '<label>Provider<select id="oe-'+key+'" aria-label="'+roleName(key)+' provider"></select></label>'+
        (key==='cast'?'<button id="oe-both" class="om-both" type="button" hidden>Use my prompt connection</button>':'')+
        '<div class="om-fields" id="oe-'+key+'-fields"></div>';
      find('.om-pair').append(section);
      for(const [value,[label]] of Object.entries(providers)){
        if((context.shared&&isCustom(value))||(value==='go'&&key==='cast'))continue;
        // Keep existing key references working, without advertising a subscription on a shared host.
        if(context.shared&&isAgent(value)&&!library.some(p=>p.provider===value))continue;
        const apiName=value==='cc'?'Anthropic API (saved)':'OpenAI API (saved)';
        id(key).add(new Option(context.shared&&isAgent(value)?apiName:label,value));
      }
      id(key).onchange=()=>{
        const d=fresh(id(key).value);
        if(isAgent(d.provider)&&context.shared)d.access='api';
        if(d.provider==='codex'&&context.localAI)d.access='oauth';
        draft[key]=d;fields(key);
      };
      fields(key);
    }
    id('both').onclick=()=>run(async()=>{
      validate('human')
      await authorize('human')
      draft.cast={...draft.human}
      fields('cast')
      id('cast-model').focus()
    })
    dialog.showModal();
  }
  function renderLibrary(){
    const box=find('#om-library');
    box.replaceChildren();
    find('.om-saved').hidden=library.length<2;
    find('.om-saved summary').textContent='Saved connections ('+(library.length-1)+')';
    for(const cfg of library.slice(1)){
      const row=document.createElement('div');
      row.className='om-entry';
      const name=document.createElement('div');
      const bold=document.createElement('strong');
      bold.textContent=cfg.name;
      name.append(bold);
      if(cfg.name!==cfg.label){const small=document.createElement('p');small.textContent=cfg.label;name.append(small)}
      row.append(name);
      for(const role of roles){
        if(cfg.provider==='go'&&role==='cast')continue;
        const use=document.createElement('button');
        use.type='button';use.textContent=role==='human'?'Use for prompts':'Use for cast';
        use.onclick=()=>{draft[role]={...cfg};fields(role);find('.om-saved').open=false;id(role).focus()};
        row.append(use);
      }
      const forget=document.createElement('button');
      forget.type='button';forget.textContent='Remove';
      forget.onclick=()=>run(()=>exclusive(async()=>{
        checkStorage();
        const next={...state,profiles:state.profiles.filter(p=>p.id!==cfg.id)};
        let status;
        if(cfg.keyId&&!next.profiles.some(p=>p.keyId===cfg.keyId)){
          status=await removeKey(cfg);
          catalogs.delete(catalogKey(cfg));
        }
        for(const role of roles)if(state[role]===cfg.id)next[role]='offline';
        save(next);cacheLists();library=library.filter(p=>p.id!==cfg.id);
        for(const role of roles)if(draft[role].id===cfg.id){draft[role]=fresh();fields(role)}
        renderLibrary();onChange?.();
        if(status==='absent')report('This key was already absent. The connection has been removed.');
      }));
      row.append(forget);
      box.append(row);
    }
  }
  function fields(key,advanced=false){
    report();
    if(id('both'))id('both').hidden=draft.cast.provider!=='offline'||['offline','go'].includes(draft.human.provider)
    const d=draft[key],p=d.provider,custom=isCustom(p),agent=isAgent(p);
    const api=d.access==='api'||custom,oauth=d.access==='oauth';
    const input=(label,prop,placeholder,limit)=>'<label>'+label+'<input id="oe-'+key+'-'+prop+'" type="text" autocomplete="off" spellcheck="false" maxlength="'+
      limit+'" placeholder="'+clean(placeholder)+'" value="'+clean(d[prop])+'"></label>';
    const access=[['plan','Manual handoff'],['api','API key']];
    if(p==='codex'&&context.localAI)access.unshift(['oauth','ChatGPT']);
    id(key).value=p;
    const box=id(key+'-fields');
    const link=providers[p][2];
    const keyLabel=p==='go'?'Go workspace key':p==='codex'?'OpenAI API key':p==='cc'?'Anthropic API key':'API key';
    box.innerHTML=
      (agent&&!context.shared?choice('Access','access',access,d.access):'')+
      (oauth?'<div class="om-login" id="oe-'+key+'-login"><span role="status">Checking Codex on this computer…</span></div>':'')+
      '<div class="om-chooser" id="oe-'+key+'-chooser" '+(oauth?'hidden':'')+'>'+
        '<div><label for="oe-'+key+'-model">Model</label>'+
          '<button type="button" class="om-filter" id="oe-'+key+'-find" aria-controls="oe-'+key+'-filter" aria-expanded="false" '+(p==='offline'?'hidden':'')+'>Filter</button></div>'+
        '<input id="oe-'+key+'-filter" type="search" aria-label="Filter '+roleName(key).toLowerCase()+' models" placeholder="Filter by name or ID" autocomplete="off" hidden>'+
        '<select id="oe-'+key+'-model" aria-label="'+roleName(key)+' model"></select>'+
        '<label id="oe-'+key+'-manual-wrap" hidden>Custom model ID<input autocomplete="off" spellcheck="false" id="oe-'+key+'-manual" maxlength="180" placeholder="my-model"></label>'+
        '<code id="oe-'+key+'-exact"></code>'+
      '</div>'+
      (custom?input('Base URL','baseUrl',p==='customoa'?'http://localhost:8080/v1':'https://gateway.example',260)+
        choice('Authentication','access',[['api','API key'],['none','Local · No key']],d.access):'')+
      (d.access==='api'?'<div class="om-key"><div><label for="oe-'+key+'-secret">'+keyLabel+'</label>'+
        (link?'<a target="_blank" rel="noopener noreferrer" href="'+link+'">Get a key ↗</a>':'')+'</div>'+
        '<input type="password" id="oe-'+key+'-secret" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" maxlength="4096" '+
        'aria-describedby="oe-'+key+'-destination oe-'+key+'-retention" placeholder="'+(d.keyId?'Replace current key':'Paste your key')+'">'+
        '<p class="om-host" id="oe-'+key+'-destination"></p>'+
        '<div><span id="oe-'+key+'-status" role="status"></span>'+
        '<button class="om-filter" id="oe-'+key+'-forget" type="button" '+(d.keyId?'':'hidden')+'>Forget key</button></div>'+
        '<div class="om-storage"><label class="om-consent" '+(context.userId?'':'hidden')+'><input id="oe-'+key+'-remember" type="checkbox" autocomplete="off" '+
        'aria-describedby="oe-'+key+'-retention">Remember key on this device</label>'+
        '<p id="oe-'+key+'-retention"></p></div></div>':'')+
      (key==='human'&&d.access==='api'&&!custom?'<label class="om-consent"><input id="oe-api-browse" type="checkbox" autocomplete="off">Generate new addresses and links I click without asking each time. Each new page sends context to my provider and may cost money.</label>':'')+
      (api||oauth?'<div class="om-list"><span id="oe-'+key+'-updated" role="status"></span>'+
        '<button type="button" class="om-refresh" id="oe-'+key+'-refresh">Refresh models</button></div>':'')+
      (custom?'<label class="om-consent"><input type="checkbox" id="oe-'+key+'-auto" '+(d.auto==='yes'?'checked':'')+'>Check this endpoint for model updates daily</label>':'')+
      '<p id="oe-'+key+'-notice" class="om-note"></p>'+
      (p==='offline'?'':'<details class="om-extra" '+(advanced?'open':'')+'><summary>Connection details</summary><div>'+
        (formats[p].length>1?choice('API format','format',formats[p].map(v=>[v,formatNames[v]]),d.format):'')+
        (api&&d.format==='messages'?input('Anthropic API version','version','2023-06-01',10):'')+
        (p==='or'?input('Restrict upstream provider (optional)','upstream','Provider slug',80):'')+
        (api?'<code id="oe-'+key+'-url"></code>':'')+
        input('Connection name (optional)','name','Use provider and model',65)+'</div></details>');
    if(d.name===d.label&&p!=='offline'){d.name='';id(key+'-name').value=''}
    for(const b of box.querySelectorAll('[data-setting]')){
      b.onclick=()=>{
        const prop=b.dataset.setting;
        if(d[prop]===b.dataset.value)return;
        const secret=id(key+'-secret')?.value;
        const remember=id(key+'-remember')?.checked;
        d[prop]=b.dataset.value;
        if(prop==='access'){d.keyId='';d.apiBrowse=false;d.browse=false;delete d.previousKeyId}
        fields(key,prop==='format');
        if(prop==='format'&&id(key+'-secret')){
          id(key+'-secret').value=secret;
          id(key+'-remember').checked=remember;
          retention(key);
        }
      };
    }
    for(const prop of ['baseUrl','version','upstream','name']){
      const field=id(key+'-'+prop);
      if(!field)continue;
      field.oninput=()=>{
        report();d[prop]=field.value.trim();
        if(prop==='baseUrl'||prop==='version'){
          if(prop==='baseUrl'){
            d.keyId='';delete d.previousKeyId;d.auto='no';id(key+'-auto').checked=false;
            if(id(key+'-secret')){
              id(key+'-secret').value='';
              id(key+'-secret').placeholder='Enter key for this destination';
              id(key+'-status').textContent='';
              id(key+'-forget').hidden=true;
              id(key+'-remember').checked=false;
              retention(key,false);
            }
          }
          displayEndpoint(key);modelPicker(key);
        }
      };
    }
    if(custom)id(key+'-auto').onchange=e=>{d.auto=e.target.checked?'yes':'no';listStatus(key)};
    if(key==='human'&&d.access==='api'&&!custom){
      id('api-browse').checked=d.apiBrowse===true;
      id('api-browse').onchange=e=>{d.apiBrowse=e.target.checked};
    }
    if(d.access==='api'){
      id(key+'-forget').onclick=()=>run(()=>exclusive(()=>forgetKey(key)));
      id(key+'-remember').onchange=()=>retention(key);
      id(key+'-secret').oninput=()=>{
        report();
        // Consent is for the current value only, even before the first
        // Refresh or Save has staged it with the server.
        id(key+'-remember').checked=false;
        const status=id(key+'-status');
        if(d.keyId){
          if(id(key+'-secret').value.trim())status.textContent='Replacement entered · Save to finish';
          else checkKey(key,d).catch(()=>{status.textContent='Could not check key. Try again.'});
        }
        retention(key);
      };
      retention(key,false);
    }
    if(api)displayEndpoint(key);
    if(api||oauth)id(key+'-refresh').onclick=()=>run(()=>refresh(key));
    modelPicker(key);
    if(oauth)checkLogin();
    if(api){
      if(d.keyId)checkKey(key,d).catch(error=>{
        if(draft?.[key]===d&&d.keyId){
          const status=id(key+'-status');
          status.textContent=error.code==='credential'?error.message:'Could not check key. Try again.';
          status.classList.add('om-warning');
        }
      });
      autoRefresh(d);
    }
  }
  function displayEndpoint(key){
    const hint=id(key+'-url'),target=id(key+'-destination');
    try{
      hint.textContent=endpoint(draft[key]);
      if(target)target.textContent='Provider · '+new URL(hint.textContent).origin;
    }catch(e){
      hint.textContent=e.message;
      if(target)target.textContent='Check the provider URL before entering a key.';
    }
  }
  function retention(key,remembered){
    const d=draft[key],checkbox=id(key+'-remember'),discard=id(key+'-forget');
    const typing=Boolean(id(key+'-secret').value.trim());
    const staged=temporary.has(d.keyId)&&!state.profiles.some(p=>p.keyId===d.keyId);
    discard.hidden=!d.keyId&&!typing;
    discard.textContent=typing||staged?
      (d.previousKeyId||(typing&&d.keyId&&!staged)?'Discard replacement':'Discard new key'):'Forget key';
    if(remembered!==undefined)checkbox.dataset.saved=String(remembered);
    const saved=checkbox.dataset.saved==='true'&&!typing;
    checkbox.parentElement.hidden=!context.deviceKeys||!context.userId||!canLock()||saved;
    checkbox.disabled=!typing&&!d.keyId;
    if(checkbox.parentElement.hidden)checkbox.checked=false;
    const keeping=saved||checkbox.checked;
    const note=id(key+'-retention');
    note.parentElement.classList.toggle('om-kept',keeping);
    note.textContent=keeping?
      'Encrypted for your account in this browser for up to a year. Sign back in to reuse it. Clearing cookies removes access.':
      'Temporary keys stay in server memory for up to 7 days. Sign-out, restart or inactivity can clear them.'+
      (!context.deviceKeys?' Restart the older server and refresh to enable encrypted saving.':
       !context.userId?' Sign in or create a local profile to remember your key.':
       !canLock()?' To remember keys, use a browser that supports Web Locks on HTTPS or localhost.':'');
  }
  function listStatus(key){
    const label=id(key+'-updated');
    if(!label)return;
    const d=draft[key],k=catalogKey(d),entry=catalogs.get(k);
    const error=failures.get(k)?.message;
    if(d.access==='oauth'){
      label.parentElement.hidden=!connected;
      id(key+'-chooser').hidden=!connected||!entry;
      label.textContent=updates.has(k)?'Checking Codex models…':error||
        (entry?'Available through Codex':'Waiting for the Codex model list…');
      label.classList.toggle('om-warning',!!error);
      id(key+'-refresh').disabled=updates.has(k);
      return;
    }
    const time=entry&&new Date(entry.time).toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
    label.textContent=updates.has(k)?'Checking models…':error?
      (time?'Saved list · '+time+'. ':'Suggestions only. ')+error:
      (time?'Updated '+time:'Suggested models')+
      (isCustom(d.provider)&&d.auto!=='yes'?' · Manual':canRefresh(d)?' · Daily':' · Updates after setup');
    label.classList.toggle('om-warning',Boolean(error));
    id(key+'-refresh').disabled=updates.has(k);
  }
  function modelPicker(key){
    const d=draft[key],p=d.provider;
    const live=catalogs.get(catalogKey(d))?.rows;
    const rows=live||providers[p][1];
    const typ=id(key+'-filter'),findModel=id(key+'-find'),select=id(key+'-model');
    const manual=id(key+'-manual'),manualWrap=id(key+'-manual-wrap'),details=id(key+'-exact');
    const exists=value=>rows.some(([id])=>value===id);
    if(d.access==='oauth'){
      d.manual=false;
      // Only default a brand new connection. A saved model must be changed explicitly.
      if(live&&!d.id&&!exists(d.model))d.model=live[0][0];
    }
    const missing=live&&!exists(d.model)&&!d.manual;
    const list=missing?[[d.model,'Unlisted · '+d.model],...rows]:rows;
    let selected=!d.manual&&(exists(d.model)||missing)?d.model:'';
    if(!selected)manual.value=d.model;
    function show(){
      const other=select.value==='@manual';
      manualWrap.hidden=!other;
      details.hidden=other;
      const value=other?manual.value.trim():select.value;
      if(value||other)d.model=value;
      d.manual=other;
      details.textContent=p==='offline'?'No key required':value||'No match. Clear the filter or enter an ID.';
      if(p==='go')displayEndpoint(key);
      const note=id(key+'-notice');
      if(p==='offline'){
        note.textContent=key==='human'?'Try the built-in editor for free. Choose a provider above for open-ended prompts.':'Residents follow local story rules. Choose a model here to write their dialogue.';
      }else if(d.access==='plan'){
        note.textContent=(p==='cc'?'Open Claude Code and use /login there if needed. ':'Open Codex. ')+
          'Choose a model with /model, copy the task there and paste the draft back here. The list is a guide.';
        if(p==='cc'){
          const help=document.createElement('a');
          help.href='https://code.claude.com/docs/en/authentication';
          help.target='_blank';help.rel='noopener noreferrer';help.textContent=' Claude Code sign-in ↗';
          note.append(help);
        }
      }else if(d.access==='oauth'){
        note.textContent='Use your own ChatGPT account through Codex on this computer. Sign out here before sharing this browser.'+
          (!context.userId?' Guest connections belong to this browser. A local profile keeps a separate sign-in.':'');
      }else if(isAgent(p)){
        note.textContent='Uses the '+(p==='codex'?'OpenAI':'Anthropic')+' API with separate billing. No client tools are used.';
      }else if(p==='go'){
        note.textContent='Studio only. Build sites and games with your OpenCode Go workspace. Your plan limits and workspace settings apply.';
      }else if(p==='or'){
        note.textContent='Choose an upstream provider in Connection details. Automatic provider fallback is off.';
      }else if(isCustom(p)){
        note.textContent=live?'This endpoint supplied the list.':'Suggested IDs only. Choose Refresh models to query your endpoint, or type its model ID.';
      }else note.textContent='Your provider may charge for generation. Only the model list refreshes automatically.';
    }
    function options(){
      const q=fold(typ.value);
      const filtered=q?list.filter(([value,label])=>fold(value).includes(q)||fold(label).includes(q)):list;
      const options=filtered.map(([value,label])=>new Option(label,value));
      if(!filtered.length){const blank=new Option('No matching models','');blank.disabled=true;options.push(blank)}
      if(p!=='offline'&&d.access!=='oauth')options.push(new Option('Enter custom model ID…','@manual'));
      select.replaceChildren(...options);
      select.value=(!q&&!selected)?'@manual':(filtered.some(([v])=>v===selected)?selected:filtered[0]?.[0]||'');
      findModel.textContent=typ.hidden?'Filter ('+rows.length+')':'Clear ('+filtered.length+')';
      show();
    }
    select.onchange=()=>{report();selected=select.value==='@manual'?'':select.value;show();if(!selected)manual.focus()};
    manual.oninput=()=>{report();show()};
    findModel.onclick=()=>{
      if(!typ.hidden&&select.value)selected=select.value==='@manual'?'':select.value;
      typ.hidden=!typ.hidden;typ.value='';findModel.setAttribute('aria-expanded',String(!typ.hidden));options();
      if(!typ.hidden)typ.focus();
      else if(live!==catalogs.get(catalogKey(d))?.rows)modelPicker(key);
    };
    typ.oninput=options;
    typ.onkeydown=e=>{
      if(e.key==='Escape'||e.key==='Enter'){
        e.preventDefault();e.stopPropagation();
        if(e.key==='Escape')select.value=selected||'@manual';
        findModel.click();select.focus();
      }
    };
    typ.hidden=true;typ.value='';findModel.setAttribute('aria-expanded','false');
    options();listStatus(key);
  }
  function loginUi({pending=false,message='',installed=false,browserId='',desktop}={}){
    for(const key of roles){
      const area=id(key+'-login');
      if(!area)continue;
      area.replaceChildren();
      const status=document.createElement('span');
      status.setAttribute('role','status');
      status.textContent=message||(installed?(connected?'Connected to ChatGPT through Codex on this computer.':'Sign in to Codex on this computer or disconnect this browser.'):connected?'Connected with ChatGPT':pending?'Finish sign-in in the OpenAI tab, then return here.':'Sign in with ChatGPT through the Codex CLI. Your plan limits apply.');
      area.append(status);
      if(browserId){
        const pair=document.createElement('details')
        pair.className='om-pair-help'
        pair.innerHTML='<summary>Use Codex already signed in on this computer</summary><p>This browser ID identifies the session you want to pair. Run this command in the Othernet folder. Pairing lasts up to seven days or until you switch accounts.</p><code></code><button type="button">Check pairing</button>'
        const command=desktop==='darwin'?'sh "./Start Othernet.command"':desktop==='linux'?'sh ./start-othernet.sh':
          desktop==='win32'?'.\\runtime\\node.exe app\\server.mjs':'node server.mjs'
        pair.querySelector('code').textContent=command+' --pair-codex '+browserId
        pair.querySelector('button').onclick=checkLogin
        area.append(pair)
      }
      if(connected&&key==='human'){
        const row=document.createElement('label')
        row.className='om-browse'
        row.innerHTML='<input type="checkbox" id="oe-browse"><span>Generate new addresses and links I click automatically. Each new page sends its address and navigation context to ChatGPT and uses plan limits. No background generation.</span>'
        const input=row.querySelector('input')
        input.checked=!!draft[key].browse
        input.onchange=()=>{draft[key].browse=input.checked}
        area.append(row)
      }
      if(!connected&&(installed||pending||message)){
        const again=document.createElement('button');
        again.type='button';again.textContent='Check sign-in';again.onclick=checkLogin;
        area.append(again);
      }
      if(!pending&&!connected){
        const help=document.createElement('a');
        help.href='https://developers.openai.com/codex/cli/';
        help.target='_blank';help.rel='noopener noreferrer';help.textContent='Codex setup ↗';
        area.append(help);
      }
      if(pending&&signInLink){
        const a=document.createElement('a');
        a.href=signInLink;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Continue to ChatGPT ↗';
        area.append(a);
      }
      const button=document.createElement('button');
      button.type='button';
      button.textContent=installed?'Disconnect this browser':connected?'Sign out of ChatGPT here':pending?'Cancel sign-in':'Sign in with ChatGPT';
      button.onclick=()=>run(async()=>{
        clearTimeout(loginTimer);
        if(installed||connected||pending){
          loginCheck=null;
          await send(pending?'/api/codex/cancel':'/api/codex/logout',{installed:!!installed});
          connected=false;signInLink='';
          const k=catalogKey(draft[key]);
          updates.delete(k);failures.delete(k);catalogs.delete(k);cacheLists();refreshVisible(k,true);
          await checkLogin();
          return;
        }
        // Reserve the tab during the click, before a slow CLI startup consumes user activation.
        // Sever the opener while it is still a same-origin blank document.
        let popup;
        try{
          popup=window.open('about:blank','_blank');
          if(popup){
            popup.opener=null;
            popup.document.title='Connecting to ChatGPT';
            popup.document.body.textContent='Waiting for Codex to start secure sign-in…';
          }
        }catch{popup?.close();popup=null}
        try{
          const {authUrl}=await send('/api/codex/login');
          const url=new URL(authUrl);
          if(!['https://auth.openai.com','https://chatgpt.com'].includes(url.origin)||url.username||url.password||url.hash)
            throw Error('Codex returned an unexpected sign-in address.');
          signInLink=url.href;
          loginUi({pending:true});
          loginTimer=setTimeout(checkLogin,2500);
          if(popup&&!popup.closed)popup.location.replace(signInLink);
        }catch(error){
          popup?.close();
          throw error;
        }
      });
      area.append(button);
      listStatus(key);
    }
  }
  async function checkLogin(){
    if(loginCheck||!draft||!roles.some(k=>draft[k].access==='oauth'))return;
    const check=loginCheck={};
    clearTimeout(loginTimer);
    const instance=controller;
    try{
      const data=await send('/api/codex/status');
      if(loginCheck!==check||!draft||!roles.some(k=>draft[k].access==='oauth'))return;
      const fresh=data.connected&&!connected;
      connected=Boolean(data.connected);
      if(!data.pending)signInLink='';
      const profile=roles.map(k=>draft[k]).find(d=>d.access==='oauth');
      const k=catalogKey(profile);
      if(fresh||!connected){
        // Never carry model access or a discovery failure across Codex sessions.
        updates.delete(k);failures.delete(k);catalogs.delete(k);
      }
      loginUi(data);
      if(data.pending)loginTimer=setTimeout(checkLogin,2500);
      if(connected)autoRefresh(profile);
    }catch(e){
      if(instance.signal.aborted||loginCheck!==check)return;
      connected=false;
      loginUi({message:e.message||'Could not reach Codex.',pending:!!signInLink});
      if(signInLink&&!['account','session'].includes(e.code))loginTimer=setTimeout(checkLogin,5000);
    }finally{if(loginCheck===check)loginCheck=null}
  }
  async function checkKey(key,d){
    const {keyId}=d;
    const status=id(key+'-status');
    if(!keyId||!status)return false;
    status.textContent='Checking key…';
    const {valid,remembered,expiresAt}=await send('/api/key/status',{config:profile(d)});
    if(draft?.[key]===d&&d.keyId===keyId&&status===id(key+'-status')){
      const expiry=Number.isFinite(expiresAt)?new Date(expiresAt).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):'';
      status.textContent=valid?(remembered?'Remembered here':'Temporary key')+(expiry?' · Until '+expiry:''):'Key unavailable here. Re-enter it.';
      if(id(key+'-secret').value.trim())status.textContent='Replacement entered · Save to finish';
      status.classList.toggle('om-warning',!valid);
      status.classList.toggle('om-valid',Boolean(valid));
      retention(key,Boolean(valid&&remembered));
    }
    return Boolean(valid);
  }
  async function forgetKey(key){
    checkStorage();
    const d=draft[key],field=id(key+'-secret');
    const {keyId}=d;
    const staged=temporary.has(keyId)&&!state.profiles.some(p=>p.keyId===keyId);
    if(field.value.trim()||staged){
      // Discarding a replacement must never revoke the saved key underneath.
      if(staged){
        if(!roles.some(role=>role!==key&&draft[role].keyId===keyId)){
          await removeKey(profile(d));
          temporary.delete(keyId);
          catalogs.delete(catalogKey(d));
        }
        d.keyId=d.previousKeyId||'';
        delete d.previousKeyId;
      }
      field.value='';
      fields(key);
      return;
    }
    if(!keyId)return;
    const status=await removeKey(profile(d));
    temporary.delete(keyId);
    const clear=cfg=>cfg.keyId===keyId?{...cfg,keyId:''}:cfg;
    // A single authorization can back several named connections.
    if(state.profiles.some(cfg=>cfg.keyId===keyId))save(withoutKeys(state,new Set([keyId])));
    library=library.map(clear);cacheLists();
    for(const role of roles){
      if(draft[role].previousKeyId===keyId){delete draft[role].previousKeyId;retention(role)}
      if(draft[role].keyId===keyId){draft[role]=clear(draft[role]);fields(role)}
    }
    renderLibrary();onChange?.();
    if(status==='absent')report('This key was already absent. Its local reference has been cleared.');
  }
  async function authorize(key,refreshing=false){
    const d=draft[key];
    if(d.access==='oauth'){
      if(!(await send('/api/codex/status')).connected)throw Error('Finish signing in with ChatGPT or choose a different access method.');
      if(!refreshing){
        const k=catalogKey(d);
        if(!catalogs.has(k)||updates.has(k)||failures.has(k))await discover(d);
        if(!catalogs.get(k)?.rows.some(([id])=>id===d.model))
          throw Error('Choose a model available in your current Codex account.');
      }
      return;
    }
    if(d.access!=='api')return;
    const field=id(key+'-secret');
    if(field.value.trim()){
      assertApiKey(field.value.trim());
      // Refresh and "Use my prompt connection" may run before Save. Stage new
      // keys in memory until Save has validated *both* roles.
      const {keyId}=await send('/api/key',{config:profile(d),key:field.value.trim(),remember:false});
      if(!keyId)throw Error('The server did not return a key reference.');
      field.value='';
      if(d.keyId&&state.profiles.some(p=>p.keyId===d.keyId))d.previousKeyId=d.keyId;
      d.keyId=keyId;
      temporary.set(keyId,profile(d));
      field.placeholder='Replace current key';
      id(key+'-forget').hidden=false;
      const status=id(key+'-status');
      status.textContent='Temporary key · Save to finish';status.classList.remove('om-warning');
      retention(key,false);
    }else if(!await checkKey(key,d)){
      throw Error(roleName(key)+' connection needs an API key. Enter one or choose Othernet · Offline for this role.');
    }
  }
  function validate(key,refreshing=false){
    const d=draft[key];
    endpoint(d);
    if(d.provider==='offline')return;
    if(/^(sk-|oc_sk_)/i.test(d.name)||/^(sk-|oc_sk_)/i.test(d.upstream))throw Error('Put credentials only in the password field.');
    if(d.format==='messages'&&!/^\d{4}-\d{2}-\d{2}$/.test(d.version))throw Error('Use YYYY-MM-DD for the Anthropic API version.');
    if(d.upstream&&!/^[\w./-]+$/.test(d.upstream))throw Error('Enter an upstream provider slug.');
    if(refreshing)return;
    const sel=id(key+'-model');
    const value=sel.value==='@manual'?id(key+'-manual').value.trim():sel.value;
    if(!validId(value))throw Error(roleName(key)+' model needs a valid ID. Choose a result or enter the ID manually.');
    d.model=value;
    const catalog=catalogs.get(catalogKey(d));
    if(catalog&&sel.value!=='@manual'&&!catalog.rows.some(([v])=>v===d.model))
      throw Error(d.access==='oauth'?'Choose a model available in your current Codex account.':
        'The selected model is unlisted. Choose a listed model or confirm a custom ID.');
  }
  function refreshVisible(k,changed=false){
    if(!draft||!dialog.open)return;
    for(const role of roles){
      if(catalogKey(draft[role])!==k)continue;
      // Let the user finish filtering. Manual entries remain selected.
      if(changed&&id(role+'-filter').hidden)modelPicker(role);
      else listStatus(role);
    }
  }
  function discover(d){
    const config=profile(d),k=catalogKey(config),instance=controller;
    if(updates.has(k))return updates.get(k);
    if(publicList(config))config.keyId='';
    const task=send('/api/models',{config}).then(({models})=>{
      if(instance.signal.aborted||updates.get(k)!==task)return;
      const rows=catalogRows(config,models);
      if(!rows.length)throw Error(config.access==='oauth'?'No Codex models found. Check your plan or sign in again.':'No model IDs returned. Enter an ID manually.');
      catalogs.set(k,{rows,time:Date.now()});
      failures.delete(k);cacheLists();
      refreshVisible(k,true);
    }).catch(e=>{
      if(!instance.signal.aborted&&updates.get(k)===task)failures.set(k,{time:Date.now(),message:e.message||'Refresh unavailable.'});
      throw e;
    }).finally(()=>{
      if(instance.signal.aborted||updates.get(k)!==task)return;
      updates.delete(k);refreshVisible(k);
    });
    updates.set(k,task);
    refreshVisible(k);
    return task;
  }
  function autoRefresh(d){
    if(!canRefresh(d)||d.auto!=='yes')return;
    const k=catalogKey(d),now=Date.now();
    if(now-(catalogs.get(k)?.time||0)<day||now-(failures.get(k)?.time||0)<300000)return;
    discover(d).catch(()=>{}); // Keep the cached list and the user's choice on errors.
  }
  async function refresh(key){
    const d=draft[key];
    validate(key,true);
    if(!publicList(d)||(d.provider==='go'&&id(key+'-secret').value.trim()))await authorize(key,true);
    await discover(d);
    if(id(key+'-manual-wrap').hidden)modelPicker(key);
  }
  function updateActive(){
    if(document.visibilityState!=='visible')return;
    for(const key of roles)if(current(key).access!=='oauth')autoRefresh(current(key));
    if(signInLink&&dialog.open)checkLogin();
  }
  // Check active connections while the page is in use. No generation or
  // retries of a generation are part of catalog discovery.
  document.addEventListener('visibilitychange',updateActive);
  setInterval(updateActive,60*60*1000);
  async function run(fn){
    if(busy)return;
    report();
    busy=true;find('.om-view').inert=true;
    find('footer').inert=true;dialog.setAttribute('aria-busy','true');
    try{await fn()}catch(e){if(e.name!=='AbortError')report(e.message||'Could not update model settings.')}
    finally{
      busy=false;find('.om-view').inert=false;find('footer').inert=false;
      dialog.removeAttribute('aria-busy');
    }
  }
  async function releaseUnused(entries){
    let failed=false;
    for(const [keyId,config] of entries){
      if(state.profiles.some(p=>p.keyId===keyId))continue;
      try{
        await removeKey(config);
        temporary.delete(keyId);
        catalogs.delete(catalogKey(config));
      }catch(e){
        if(e.name==='AbortError')throw e;
        failed=true;
      }
    }
    if(failed)throw Error('Could not remove a previous key. Retry or review Account & settings → Devices & keys.');
  }
  async function saveConnections(next,consents){
    // Do not change a saved reference until the browser has actually returned
    // its device cookie and the server confirms the new key can be opened.
    const promoted=new Map();
    try{
      for(const d of consents.values()){
        if(!canLock())throw Error('To remember keys, use a browser with Web Locks on HTTPS or localhost.');
        if(!next.profiles.some(p=>p.keyId===d.keyId))continue;
        const data=await send('/api/key',{config:profile(d),remember:true});
        if(!data.keyId||data.keyId===d.keyId)throw Error('Could not remember this key. Try again.');
        const config={...profile(d),keyId:data.keyId};
        temporary.set(config.keyId,config);
        promoted.set(config.keyId,config);
        const status=await send('/api/key/status',{config});
        if(!status.valid||!status.remembered)throw Error('Could not remember this key. Allow cookies or choose temporary access. Check Account & settings → Devices & keys.');
        next.profiles=next.profiles.map(p=>p.keyId===d.keyId?{...p,keyId:config.keyId}:p);
        for(const p of next.profiles){
          if(p.keyId!==config.keyId)continue;
          const cache=catalogs.get(catalogKey({...p,keyId:d.keyId}));
          if(cache)catalogs.set(catalogKey(p),cache);
        }
      }
      save(next);
    }catch(e){
      if(e.name!=='AbortError')await releaseUnused(promoted);
      throw e;
    }
  }
  async function verifyNewKey(d){
    if(d.access!=='api'||isCustom(d.provider)||!temporary.has(d.keyId)||checked.has(d.keyId))return;
    const config=profile(d);
    report('Checking '+providers[d.provider][0]+' without generating content…');
    try{
      const {models}=await send('/api/models',{config,verifyKey:true});
      if(!publicList(d)){
        const rows=catalogRows(config,models);
        if(rows.length)catalogs.set(catalogKey(d),{rows,time:Date.now()});
      }
    }catch(e){
      if(e.name==='AbortError'||e.code==='session'||e.code==='account')throw e;
      if(e.code==='credential')throw Error(providers[d.provider][0]+' rejected this API key. Replace it or discard the change. Your saved settings are unchanged.');
      // A restricted key can generate even if it cannot list models.
      // Require a deliberate second Save before keeping an unverified key.
      checked.add(d.keyId);
      throw Error('Couldn’t verify '+providers[d.provider][0]+'. '+e.message+' Choose Save settings again to keep this key unverified, or replace it.');
    }finally{report()}
    checked.add(d.keyId);
    const rows=catalogs.get(catalogKey(d))?.rows;
    if(rows&&!d.manual&&!rows.some(([id])=>id===d.model)){
      for(const role of roles)if(draft[role]===d)modelPicker(role);
      throw Error('Your provider did not list this model. Choose a model from the updated list or enter a custom ID.');
    }
  }
  async function apply(){
    checkStorage();
    roles.forEach(key=>validate(key));
    // Capture the credential that was actually authorized for retention,
    // before sharing any references between the two roles.
    const consents=new Map();
    function consent(role,d=draft[role]){
      const checkbox=id(role+'-remember');
      if(context.deviceKeys&&context.userId&&d.keyId&&checkbox?.checked&&!checkbox.parentElement.hidden)
        consents.set(d.keyId,profile(d));
    }
    let sharedCredential;
    const shared=sameConnection(profile(draft.human),profile(draft.cast));
    if(shared&&draft.human.access==='api'){
      const first=id('human-secret'),second=id('cast-secret');
      const a=first.value.trim(),b=second.value.trim();
      const human=draft.human.keyId,cast=draft.cast.keyId;
      // A typed replacement and an existing reference are distinct, even
      // when the two had shared a key before the edit.
      if((a||human)&&(b||cast)&&((a||b)?a!==b:human!==cast))
        throw Error('Give Prompt and Character different names in Connection details to use different keys. Or discard the replacement to share one key.');
      const owner=a||human?'human':'cast';
      await authorize(owner);
      sharedCredential=draft[owner];
      consent(owner);
      if(a&&b){
        // Equal values are a single credential. Clear the duplicate secret
        // without overwriting any saved references until the write succeeds.
        if(cast&&state.profiles.some(p=>p.keyId===cast))draft.cast.previousKeyId=cast;
        draft.cast.keyId=sharedCredential.keyId;
        second.value='';
        retention('cast',false);
        consent('cast',sharedCredential);
      }else if(!a&&!b&&human&&cast)consent('cast');
    }else{
      for(const key of roles){await authorize(key);consent(key)}
    }
    const next={profiles:library.slice()};
    for(const key of roles){
      const cfg=profile(sharedCredential||draft[key]);
      // Replacing an expired key should preserve references on individual characters.
      const match=next.profiles.findIndex(saved=>sameConnection(cfg,saved));
      if(match!==-1){
        cfg.id=next.profiles[match].id;
        next.profiles[match]=cfg;
      }else{
        cfg.id=crypto.randomUUID();
        next.profiles.push(cfg);
      }
      next[key]=cfg.id;
    }
    for(const key of roles)await verifyNewKey(sharedCredential||draft[key]);
    await saveConnections(next,consents);
    cacheLists();
    for(const cfg of library)if(cfg.keyId&&!next.profiles.some(p=>p.keyId===cfg.keyId))temporary.set(cfg.keyId,cfg);
    // A successful write must survive even if the cleanup request fails.
    library=state.profiles.map(c=>({...c}));
    draft={human:{...current('human')},cast:{...current('cast')}};
    clearSecrets();
    onChange?.();
    try{await releaseUnused(temporary)}
    catch(e){
      if(e.name==='AbortError')throw e;
      renderLibrary();
      for(const k of roles)fields(k);
      throw Error('Settings saved. '+e.message);
    }
    dialog.close();
    updateActive();
  }
  dialog.querySelectorAll('[data-close]').forEach(b=>b.onclick=close);
  dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();else clearSecrets()});
  dialog.addEventListener('close',()=>{
    if(dialog.open)return;
    checked.clear();
    clearTimeout(loginTimer);
    loginCheck=null;connected=false;signInLink='';
    clearSecrets();
    for(const [keyId,config] of temporary){
      if(!state.profiles.some(p=>p.keyId===keyId))send('/api/key/forget',{config}).catch(()=>{});
    }
    temporary.clear();
    find('.om-pair').replaceChildren();
    draft=null;
    onClose?.();
  });
  find('.om-save').onclick=()=>run(()=>exclusive(apply));
  return {open,setContext,requireAccess,forgetDeviceKeys,get:role=>({...current(role)}),label:role=>current(role).label,saved:()=>state.profiles.map(c=>({...c}))};
}
