// Offline check of the DeepSeek adapter against a mock SSE server. Run: npx tsx scripts/provider-test.ts
import { streamReply, explain } from "../src/providers/chat";
import { DEFAULT_MODEL, PROVIDERS } from "../src/providers/registry";

const sse = (chunks: object[]) => chunks.map(c => `data: ${JSON.stringify(c)}\n\n`).join("") + "data: [DONE]\n\n";
const base = { id: "x", object: "chat.completion.chunk", created: 1, model: "deepseek-flash" };
let lastBody: any; let mode: "ok" | "401" = "ok";
globalThis.fetch = (async (url: any, init: any) => {
  lastBody = JSON.parse(init.body);
  if (mode === "401") return new Response(JSON.stringify({ error: { message: "Authentication Fails", type: "authentication_error" } }), { status: 401, headers: { "content-type": "application/json" } });
  const body = sse([
    { ...base, choices: [{ index: 0, delta: { role: "assistant", content: "Hel" } }] },
    { ...base, choices: [{ index: 0, delta: { content: "lo **there**" } }] },
    { ...base, choices: [{ index: 0, delta: {}, finish_reason: "stop" }], usage: { prompt_tokens: 12, completion_tokens: 5, total_tokens: 17 } },
  ]);
  return new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } });
}) as typeof fetch;

const hist = [{ id: "1", role: "user" as const, text: "hi", ts: 0 }];
const ok = (c: boolean, m: string) => { console.log(c ? "PASS" : "FAIL", m); if (!c) process.exitCode = 1; };

const seen: string[] = [];
const r = await streamReply({ model: DEFAULT_MODEL, thinking: "off", key: "sk-test", history: hist, signal: new AbortController().signal, onText: t => seen.push(t) });
ok(r.text === "Hello **there**", `final text: ${JSON.stringify(r.text)}`);
ok(seen.length >= 2, `streamed in ${seen.length} updates`);
ok(r.inTok === 12 && r.outTok === 5, `usage ${r.inTok}/${r.outTok}`);
ok(lastBody.thinking?.type === "disabled" && lastBody.reasoning_effort === undefined, `thinking off -> ${JSON.stringify(lastBody.thinking)}`);
ok(lastBody.model === "deepseek-flash", `model id sent: ${lastBody.model}`);

await streamReply({ model: DEFAULT_MODEL, thinking: "max", key: "k", history: hist, signal: new AbortController().signal, onText: () => {} });
ok(lastBody.thinking?.type === "enabled" && lastBody.reasoning_effort === "max", `thinking max -> ${lastBody.thinking?.type}/${lastBody.reasoning_effort}`);
await streamReply({ model: DEFAULT_MODEL, thinking: "medium", key: "k", history: hist, signal: new AbortController().signal, onText: () => {} });
ok(lastBody.thinking?.type === "disabled", `unsupported level (medium) falls back to the model default (off) -> ${lastBody.thinking?.type}`);

mode = "401";
try { await streamReply({ model: DEFAULT_MODEL, thinking: "off", key: "bad", history: hist, signal: new AbortController().signal, onText: () => {} }); ok(false, "401 should throw"); }
catch (e) { const x = explain(e); ok(x.needsKey === true, `401 -> "${x.text}"`); }
ok(PROVIDERS[0].models.every(m => m.thinking.includes(m.default)), "every default thinking level is supported by its model");
