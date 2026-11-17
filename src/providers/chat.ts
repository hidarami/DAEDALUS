import { generateText, streamText, stepCountIs, type ModelMessage, type ToolSet } from "ai";
import type { Activity } from "../chat/tools";
import type { Source } from "../search/tavily";
import { createDeepSeek } from "@ai-sdk/deepseek";
import { createXai } from "@ai-sdk/xai";
import { providerFetch } from "./http";
import type { ModelDef, Thinking } from "./registry";

export interface DocRef { id: string; title: string; pages: number }
export interface Msg {
  id: string; role: "user" | "assistant"; text: string; ts: number;
  pinned?: boolean; error?: { text: string; needsKey?: boolean };
  model?: string; docs?: DocRef[]; imgs?: string[]; cached?: boolean; finish?: "stop" | "length" | "stopped"; activity?: Activity[]; sources?: Source[]; reasoning?: string; usage?: { inTok: number; outTok: number; cost: number; cached?: number };
}

/** The one place that turns (provider, model, thinking) into an AI SDK model. Add providers here. */
function build(model: ModelDef, key: string, wanted: Thinking, convId?: string) {
  const thinking = model.thinking.includes(wanted) ? wanted : model.default;
  switch (model.provider) {
    case "deepseek": {
      const patch = (b: Record<string, unknown>) => thinking === "off"
        ? { ...b, thinking: { type: "disabled" } }
        : { ...b, thinking: { type: "enabled" }, reasoning_effort: thinking === "medium" ? "high" : thinking };
      return { lm: createDeepSeek({ apiKey: key, fetch: providerFetch(patch) })(model.id), options: undefined };
    }
    case "xai":
      // xAI caches the start of the prompt; the conversation id routes every turn to the same server so the cache is found.
      return { lm: createXai({ apiKey: key, headers: convId ? { "x-grok-conv-id": convId } : undefined,
          fetch: providerFetch(convId ? b => ({ ...b, prompt_cache_key: convId }) : undefined) })(model.id),
        options: { xai: { reasoningEffort: thinking === "max" ? "xhigh" : thinking } } };
    default: throw new Error(`${model.provider} isn't connected yet`);
  }
}

export const effectiveThinking = (m: ModelDef, t: Thinking): Thinking => (m.thinking.includes(t) ? t : m.default);
export interface WireMsg { role: "user" | "assistant"; text: string; images?: { data: Uint8Array; mediaType: string }[] }
export async function streamReply(o: {
  model: ModelDef; thinking: Thinking; key: string; history: WireMsg[]; system?: string; tools?: ToolSet; convId?: string; signal: AbortSignal; onText: (t: string) => void; onReasoning?: (t: string) => void;
}) {
  let failure: unknown;
  const b = build(o.model, o.key, o.thinking, o.convId);
  const result = streamText({
    model: b.lm, providerOptions: b.options,
    messages: o.history.map(m => (m.images?.length
      ? { role: m.role, content: [{ type: "text" as const, text: m.text }, ...m.images.map(i => ({ type: "file" as const, mediaType: i.mediaType, data: i.data }))] }
      : { role: m.role, content: m.text })) as ModelMessage[],
    system: o.system || undefined, tools: o.tools, stopWhen: o.tools ? stepCountIs(5) : undefined,
    abortSignal: o.signal,
    onError: ({ error }) => { failure = error; },
  });
  let text = "", reasoning = "";
  for await (const part of result.fullStream) {
    if (part.type === "text-delta") { text += part.text; o.onText(text); }
    else if (part.type === "reasoning-delta") { reasoning += part.text; o.onReasoning?.(reasoning); }
    else if (part.type === "error") failure = part.error;
  }
  if (failure) throw failure;
  const u = await result.totalUsage, fin = await result.finishReason;
  return { text, reasoning, inTok: u.inputTokens ?? 0, outTok: u.outputTokens ?? 0, cached: u.inputTokenDetails?.cacheReadTokens ?? 0, finish: (fin === "length" ? "length" : "stop") as "length" | "stop" };
}

/** Plain-language error for the person using the app. */
export function explain(e: unknown, provider = "the provider"): { text: string; needsKey?: boolean } {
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

/** Short chat title from the first exchange. Cheap: no thinking, capped output. */
export async function generateTitle(model: ModelDef, key: string, user: string, assistant: string) {
  const b = build(model, key, model.thinking.includes("off") ? "off" : "low"); // cheapest allowed
  const r = await generateText({
    model: b.lm, providerOptions: b.options, maxOutputTokens: 24,
    prompt: `Write a title of 2 to 6 words for this conversation. Reply with the title only, with no quotes.\n\nUser: ${user.slice(0, 500)}\n\nAssistant: ${assistant.slice(0, 500)}`,
  });
  return { title: r.text.trim().replace(/^["'\s]+|["'.\s]+$/g, "").slice(0, 60), inTok: r.usage.inputTokens ?? 0, outTok: r.usage.outputTokens ?? 0 };
}

/** One-shot generation (used to revise artifacts). */
export async function completeText(o: { model: ModelDef; thinking: Thinking; key: string; system: string; prompt: string; signal?: AbortSignal }) {
  const b = build(o.model, o.key, o.thinking);
  const r = await generateText({ model: b.lm, providerOptions: b.options, system: o.system, prompt: o.prompt, abortSignal: o.signal });
  return { text: r.text, inTok: r.usage.inputTokens ?? 0, outTok: r.usage.outputTokens ?? 0 };
}
