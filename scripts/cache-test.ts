// Caching checks. Run: npx tsx scripts/cache-test.ts
import "fake-indexeddb/auto";
import { estimateCost, PROVIDERS } from "../src/providers/registry";
import { hashOf } from "../src/cache/hash";
import { getResponse, putResponse, cacheSizes } from "../src/cache/response";
import { readStats } from "../src/cache/stats";
import { db } from "../src/data/db";
import { compactSplit, estimateTokens, shouldCompact } from "../src/chat/compaction";
const store: Record<string, string> = {}; (globalThis as any).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } };
const ok = (c: boolean, m: string) => { console.log(c ? "PASS" : "FAIL", m); if (!c) process.exitCode = 1; };
const grok = PROVIDERS.find(p => p.id === "xai")!.models[0];
const miss = estimateCost(grok, 1_000_000, 0), hit = estimateCost(grok, 1_000_000, 0, 1_000_000), half = estimateCost(grok, 1_000_000, 0, 500_000);
ok(Math.abs(miss - 2) < 1e-9 && Math.abs(hit - 0.5) < 1e-9, `grok: 1M uncached input = $${miss}, fully cached = $${hit} (75% cheaper)`);
ok(Math.abs(half - 1.25) < 1e-9, `half cached = $${half}`);
ok(estimateCost(grok, 100, 0, 9999) === estimateCost(grok, 100, 0, 100), "cached tokens can't exceed input tokens");
ok((await hashOf({ a: 1, b: [1, 2] })) === (await hashOf({ a: 1, b: [1, 2] })) && (await hashOf("x")) !== (await hashOf("y")), "hash is stable and sensitive");
await putResponse({ key: "k1", text: "Saved answer", usage: { inTok: 10, outTok: 5, cost: 0.02 }, model: "m", created: Date.now() });
const h = await getResponse("k1"); ok(h?.text === "Saved answer", "saved answer found"); ok(readStats().respHits === 1 && Math.abs(readStats().respSavedUsd - 0.02) < 1e-9, `savings counted: ${JSON.stringify(readStats())}`);
ok((await getResponse("nope")) === null, "unknown request is a miss");
await db.respcache.put({ key: "old", text: "x", usage: { inTok: 1, outTok: 1, cost: 0 }, model: "m", created: Date.now() - 15 * 864e5, used: Date.now(), bytes: 2 });
ok((await getResponse("old")) === null && !(await db.respcache.get("old")), "answers older than 14 days expire and are removed");
for (let i = 0; i < 320; i++) await putResponse({ key: `bulk${i}`, text: "t", usage: { inTok: 1, outTok: 1, cost: 0 }, model: "m", created: Date.now() });
const sz = await cacheSizes(); ok(sz.answers <= 300, `eviction keeps the cache at ${sz.answers} entries (limit 300)`);
await db.respcache.clear(); await putResponse({ key: "big1", text: "x".repeat(1_200_000), usage: { inTok: 1, outTok: 1, cost: 0 }, model: "m", created: Date.now() });
await putResponse({ key: "big2", text: "y".repeat(1_200_000), usage: { inTok: 1, outTok: 1, cost: 0 }, model: "m", created: Date.now() }); await getResponse("big1");
await putResponse({ key: "big3", text: "z".repeat(1_200_000), usage: { inTok: 1, outTok: 1, cost: 0 }, model: "m", created: Date.now() });
const keys = (await db.respcache.toArray()).map(x => x.key).sort(); ok(keys.includes("big1") && keys.includes("big3") && !keys.includes("big2"), `size cap evicts the least recently used (kept ${keys})`);

/* Context compaction: the tail stays verbatim, pinned messages are never summarized away. */
const mk = (i: number, pinned = false) => ({ id: `m${i}`, role: (i % 2 ? "assistant" : "user") as "assistant" | "user", text: "x".repeat(8000), ts: 0, pinned });
const history = Array.from({ length: 20 }, (_, i) => mk(i));
ok(shouldCompact(history) && estimateTokens(history) > 30_000, `long chat is over the compaction pressure (${estimateTokens(history)} tokens)`);
const split = compactSplit(history);
ok(split > 0 && split < history.length && history.length - split <= 12, `compaction keeps a ${history.length - split}-message tail`);
const withPinned = history.map((m, i) => i === 2 ? { ...m, pinned: true } : m);
ok(compactSplit(withPinned) <= 2, "a pinned early message pulls the tail back so it is kept verbatim");
ok(!shouldCompact(history.slice(0, 8)), "a short chat is not compacted");

