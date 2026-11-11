/** Provider registry: the single place that knows which providers/models exist.
 *  Adding a provider = adding an entry here (+ its adapter in stage 2). */
export type Thinking = "off" | "low" | "medium" | "high" | "max" | "extended";
export const THINKING_LEVELS: Thinking[] = ["off", "low", "medium", "high", "max"];

export interface ModelDef { id: string; name: string; note: string; thinking: Thinking[]; default: Thinking }
export interface ProviderDef { id: string; name: string; models: ModelDef[]; keyUrl: string }

export const PROVIDERS: ProviderDef[] = [
  { id: "deepseek", name: "DeepSeek", keyUrl: "https://platform.deepseek.com/api_keys", models: [
    { id: "deepseek-chat", name: "DeepSeek V3", note: "Fast and cheap", thinking: ["off"], default: "off" },
    { id: "deepseek-reasoner", name: "DeepSeek Reasoner", note: "Thinks before answering", thinking: ["high"], default: "high" },
  ]},
  // Model lists for these are fetched from each provider's API once a key is added (stage 2),
  // so the app never ships stale model IDs.
  { id: "openai", name: "OpenAI", keyUrl: "https://platform.openai.com/api-keys", models: [] },
  { id: "anthropic", name: "Claude", keyUrl: "https://console.anthropic.com/settings/keys", models: [] },
  { id: "google", name: "Gemini", keyUrl: "https://aistudio.google.com/apikey", models: [] },
  { id: "xai", name: "Grok", keyUrl: "https://console.x.ai", models: [] },
  { id: "mistral", name: "Mistral", keyUrl: "https://console.mistral.ai/api-keys", models: [] },
  { id: "openrouter", name: "OpenRouter", keyUrl: "https://openrouter.ai/keys", models: [] },
];
export const DEFAULT_MODEL = PROVIDERS[0].models[0];
export const allModels = () => PROVIDERS.flatMap(p => p.models.map(m => ({ ...m, provider: p })));
