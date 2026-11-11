import { streamText } from "ai";
import { createDeepSeek } from "@ai-sdk/deepseek";
import { providerFetch } from "./http";
import type { ModelDef, Thinking } from "./registry";

export interface Msg {
  id: string; role: "user" | "assistant"; text: string; ts: number;
  pinned?: boolean; error?: { text: string; needsKey?: boolean };
  model?: string; usage?: { inTok: number; outTok: number; cost: number };
}

/** The one place that turns (provider, model, thinking) into an AI SDK model. Add providers here. */
function languageModel(model: ModelDef, key: string, thinking: Thinking) {
  switch (model.provider) {
    case "deepseek": {
      const patch = (b: Record<string, unknown>) => thinking === "off"
        ? { ...b, thinking: { type: "disabled" } }
        : { ...b, thinking: { type: "enabled" }, reasoning_effort: thinking === "medium" ? "high" : thinking };
      return createDeepSeek({ apiKey: key, fetch: providerFetch(patch) })(model.id);
    }
    default: throw new Error(`${model.provider} isn't connected yet`);
  }
}

export async function streamReply(o: {
  model: ModelDef; thinking: Thinking; key: string; history: Msg[]; signal: AbortSignal; onText: (t: string) => void;
}) {
  let failure: unknown;
  const result = streamText({
    model: languageModel(o.model, o.key, o.thinking),
    messages: o.history.map(m => ({ role: m.role, content: m.text })),
    abortSignal: o.signal,
    onError: ({ error }) => { failure = error; },
  });
  let text = "";
  for await (const chunk of result.textStream) { text += chunk; o.onText(text); }
  if (failure) throw failure;
  const u = await result.usage;
  return { text, inTok: u.inputTokens ?? 0, outTok: u.outputTokens ?? 0 };
}

/** Plain-language error for the person using the app. */
export function explain(e: unknown, provider = "DeepSeek"): { text: string; needsKey?: boolean } {
  const err = e as { statusCode?: number; message?: string };
  switch (err?.statusCode) {
    case 401: return { text: `${provider} rejected the API key. Check it in Settings.`, needsKey: true };
    case 402: return { text: `${provider} says the account balance is empty. Top it up, then retry.` };
    case 429: return { text: `${provider} is rate-limiting requests. Wait a moment, then retry.` };
    case 500: case 503: return { text: `${provider} is having trouble right now. Retry in a minute.` };
  }
  if (/fetch|network|load failed/i.test(err?.message ?? "")) return { text: `Couldn't reach ${provider}. Check your connection, then retry.` };
  return { text: err?.message || "Something went wrong. Retry, or check Settings." };
}
