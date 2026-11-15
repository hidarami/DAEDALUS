// Offline check of the Grok adapter. Run: npx tsx scripts/xai-test.ts
import { streamReply, generateTitle } from "../src/providers/chat";
import { PROVIDERS } from "../src/providers/registry";
const grok = PROVIDERS.find(p => p.id === "xai")!.models[0];
let url = "", body: any, hdrs: Headers = new Headers();
const chunk = (d: object, extra = {}) => `data: ${JSON.stringify({ id: "x", object: "chat.completion.chunk", created: 1, model: "grok-4.7", choices: [{ index: 0, delta: d, finish_reason: null }], ...extra })}\n\n`;
globalThis.fetch = (async (u: any, init: any) => {
  url = String(u); body = JSON.parse(init.body); hdrs = new Headers(init.headers);
  if (url.includes("/responses")) {
    let n = 0; const ev = (t: string, o: object) => `event: ${t}\ndata: ${JSON.stringify({ type: t, sequence_number: n++, ...o })}\n\n`;
    const base = { id: "resp_1", object: "response", created_at: 1, model: "grok-4.7", output: [] as any[] };
    const msg = { id: "msg_1", type: "message", role: "assistant", status: "completed", content: [{ type: "output_text", text: "Hi", annotations: [] }] };
    return new Response(
      ev("response.created", { response: { ...base, status: "in_progress" } }) +
      ev("response.output_item.added", { output_index: 0, item: { ...msg, status: "in_progress", content: [] } }) +
      ev("response.content_part.added", { item_id: "msg_1", output_index: 0, content_index: 0, part: { type: "output_text", text: "", annotations: [] } }) +
      ev("response.output_text.delta", { item_id: "msg_1", output_index: 0, content_index: 0, delta: "Hi" }) +
      ev("response.output_item.done", { output_index: 0, item: msg }) +
      ev("response.completed", { response: { ...base, status: "completed", output: [msg], usage: { input_tokens: 7, output_tokens: 2, total_tokens: 9 } } }),
      { status: 200, headers: { "content-type": "text/event-stream" } });
  }
  return new Response(chunk({ role: "assistant", content: "Hi" }) + chunk({}, { choices: [{ index: 0, delta: {}, finish_reason: "stop" }], usage: { prompt_tokens: 7, completion_tokens: 2, total_tokens: 9 } }) + "data: [DONE]\n\n", { status: 200, headers: { "content-type": "text/event-stream" } });
}) as typeof fetch;
const hist = [{ id: "1", role: "user" as const, text: "hi", ts: 0 }];
for (const t of ["high", "max", "low"] as const) {
  let out = "";
  try { const r = await streamReply({ model: grok, thinking: t, key: "xai-test", history: hist, signal: new AbortController().signal, onText: () => {} }); out = `text: ${r.text} | usage: ${r.inTok}/${r.outTok}`; }
  catch (e) { out = "PARSE FAIL: " + String((e as Error).message).slice(0, 120); }
  console.log(t.padEnd(5), "->", new URL(url).pathname, "| model:", body.model, "| effort:", JSON.stringify(body.reasoning_effort ?? body.reasoning), "|", out);
}
await streamReply({ model: grok, thinking: "off" as any, key: "k", history: hist, signal: new AbortController().signal, onText: () => {} }).catch(() => {});
console.log("off (unsupported) falls back to:", JSON.stringify(body.reasoning_effort ?? body.reasoning));

await streamReply({ model: grok, thinking: "high", key: "k", history: hist, convId: "chat-abc-123", signal: new AbortController().signal, onText: () => {} });
console.log("cache routing -> header x-grok-conv-id:", hdrs.get("x-grok-conv-id"), "| body prompt_cache_key:", body.prompt_cache_key);
await streamReply({ model: grok, thinking: "high", key: "k", history: hist, signal: new AbortController().signal, onText: () => {} });
console.log("no conversation id -> header:", hdrs.get("x-grok-conv-id"), "| key:", body.prompt_cache_key);
