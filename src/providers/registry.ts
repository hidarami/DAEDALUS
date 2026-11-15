/** Provider registry. Verified against api-docs.deepseek.com on 2026-11-12.
 *  Prices are USD per 1M tokens and can change: treat every cost shown as an estimate. */
export type Thinking = "off" | "low" | "medium" | "high" | "max" | "extended";
export const THINKING_LEVELS: Thinking[] = ["off", "low", "medium", "high", "max"];

export interface Rates { hit: number; miss: number; out: number }
export interface ModelDef {
  id: string; provider: string; name: string; note: string;
  thinking: Thinking[]; default: Thinking; vision: boolean;
  peak: Rates; offPeak: Rates;
}
export interface ProviderDef { id: string; name: string; keyUrl: string; baseUrl: string; models: ModelDef[] }

const deepseek = (m: Omit<ModelDef, "provider" | "thinking">): ModelDef =>
  ({ ...m, provider: "deepseek", thinking: ["off", "low", "high", "max"] }); // DeepSeek maps "medium" to "high"

export const PROVIDERS: ProviderDef[] = [
  { id: "deepseek", name: "DeepSeek", keyUrl: "https://platform.deepseek.com/api_keys", baseUrl: "https://api.deepseek.com", models: [
    deepseek({ id: "deepseek-flash", name: "DeepSeek Flash", note: "Fast and cheap · sees images", default: "off", vision: true,
      peak: { hit: 0.006, miss: 0.3, out: 1.2 }, offPeak: { hit: 0.003, miss: 0.15, out: 0.6 } }),
    deepseek({ id: "deepseek-v4-pro", name: "DeepSeek V4 Pro", note: "Strongest · text only", default: "high", vision: false,
      peak: { hit: 0.044, miss: 1.32, out: 3.96 }, offPeak: { hit: 0.022, miss: 0.66, out: 1.98 } }),
  ]},
  // Adapters for these land in later stages, each verified against its own docs before it ships.
  { id: "openai", name: "OpenAI", keyUrl: "https://platform.openai.com/api-keys", baseUrl: "", models: [] },
  { id: "anthropic", name: "Claude", keyUrl: "https://console.anthropic.com/settings/keys", baseUrl: "", models: [] },
  { id: "google", name: "Gemini", keyUrl: "https://aistudio.google.com/apikey", baseUrl: "", models: [] },
  // Verified against docs.x.ai on 2026-11-12. Above 200K tokens of context xAI charges higher rates (not modelled).
  { id: "xai", name: "Grok", keyUrl: "https://console.x.ai/team/default/api-keys", baseUrl: "https://api.x.ai/v1", models: [
    { id: "grok-4.7", provider: "xai", name: "Grok 4.7", note: "Flagship · sees images", thinking: ["low", "medium", "high", "max"], default: "high", vision: true,
      peak: { hit: 0.5, miss: 2, out: 6 }, offPeak: { hit: 0.5, miss: 2, out: 6 } }, // "max" is sent as xAI's "xhigh"
  ]},
  { id: "mistral", name: "Mistral", keyUrl: "https://console.mistral.ai/api-keys", baseUrl: "", models: [] },
  { id: "openrouter", name: "OpenRouter", keyUrl: "https://openrouter.ai/keys", baseUrl: "", models: [] },
];
export const DEFAULT_MODEL = PROVIDERS[0].models[0];
export const allModels = () => PROVIDERS.flatMap(p => p.models);
export const providerName = (id: string) => PROVIDERS.find(p => p.id === id)?.name ?? id;
/** First model whose provider has a key, so the app opens on something that works. */
export const firstUsableModel = (hasKey: (provider: string) => boolean) => allModels().find(m => hasKey(m.provider)) ?? DEFAULT_MODEL;

/** DeepSeek peak: Mon-Fri 01:00-04:00 and 06:00-10:00 UTC (Chinese public holidays aren't known here). */
export const isPeak = (d = new Date()) => {
  const wd = d.getUTCDay(), h = d.getUTCHours();
  return wd >= 1 && wd <= 5 && ((h >= 1 && h < 4) || (h >= 6 && h < 10));
};
/** Cost from published prices. `cached` is the number of input tokens the provider says it served from its cache. */
export const estimateCost = (m: ModelDef, inTok: number, outTok: number, cached = 0, d = new Date()) => {
  const r = isPeak(d) ? m.peak : m.offPeak, hit = Math.min(cached, inTok);
  return ((inTok - hit) * r.miss + hit * r.hit + outTok * r.out) / 1e6;
};

/** A shorter model name for tight spaces: "DeepSeek Flash" becomes "Flash". */
export const shortName = (m: ModelDef) => m.name.replace(/^DeepSeek /, "");
