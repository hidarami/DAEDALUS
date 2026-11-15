import { tool, jsonSchema, type ToolSet } from "ai";
import { uid } from "../data/db";
import { addMemory } from "../memory/store";
import { tavilySearch, type RawResult, type Source } from "../search/tavily";
import { db } from "../data/db";
import { hashOf } from "../cache/hash";
import { bump } from "../cache/stats";

const SEARCH_TTL = 6 * 3600e3;
async function searchCached(query: string, key: string, signal: AbortSignal): Promise<{ res: RawResult[]; hit: boolean }> {
  const k = await hashOf(query.toLowerCase().replace(/\s+/g, " ").trim()), e = await db.searchcache.get(k);
  if (e && Date.now() - e.ts < SEARCH_TTL) { bump("searchHits"); return { res: e.results, hit: true }; }
  const res = await tavilySearch(query, key, signal);
  if (res.length) { await db.searchcache.put({ key: k, results: res, ts: Date.now() }); const n = await db.searchcache.count(); if (n > 200) await db.searchcache.orderBy("ts").limit(n - 200).delete(); }
  return { res, hit: false };
}

export interface Activity { id: string; kind: "search" | "memory"; text: string; status: "running" | "done" | "error"; n?: number; cached?: boolean; memoryId?: string; undone?: boolean }
interface Opts { search?: { key: string }; memory?: boolean; signal: AbortSignal; sources: Source[]; activity: (a: Activity) => void }

/** The tools the model may call. Same for every provider: they run here, not at the provider. */
export function buildTools(o: Opts): ToolSet | undefined {
  const tools: ToolSet = {};
  if (o.search) {
    const key = o.search.key;
    tools.web_search = tool({
      description: `Search the web for current or specific facts. Returns numbered sources.\n${SEARCH_RULES}`,
      inputSchema: jsonSchema<{ query: string }>({ type: "object", properties: { query: { type: "string", description: "A short, specific search query" } }, required: ["query"] }),
      execute: async ({ query }) => {
        const id = uid(); o.activity({ id, kind: "search", text: query, status: "running" });
        try {
          const { res, hit } = await searchCached(query, key, o.signal), start = o.sources.length;
          const added = res.map((r, i) => ({ n: start + i + 1, title: r.title, url: r.url, snippet: r.content.slice(0, 300) }));
          o.sources.push(...added); o.activity({ id, kind: "search", text: query, status: "done", n: added.length, cached: hit || undefined });
          return added.length ? added.map((s, i) => `[${s.n}] ${s.title}\n${s.url}\n${res[i].content.slice(0, 900)}`).join("\n\n") : "No results found.";
        } catch (e) {
          const msg = (e as Error).message || "Search failed"; o.activity({ id, kind: "search", text: msg, status: "error" });
          return `The search failed: ${msg}. Answer from what you know and tell the person you couldn't search.`;
        }
      },
    });
  }
  if (o.memory) {
    tools.save_memory = tool({
      description: `Save a durable fact or preference about the person, only if they shared it or asked you to remember it.\n${MEMORY_RULES}`,
      inputSchema: jsonSchema<{ fact: string }>({ type: "object", properties: { fact: { type: "string", description: "One short sentence, e.g. 'Studies Grade 11 STEM'" } }, required: ["fact"] }),
      execute: async ({ fact }) => {
        const m = await addMemory(fact, "ai");
        if (m) o.activity({ id: uid(), kind: "memory", text: m.text, status: "done", memoryId: m.id });
        return m ? "Saved." : "Nothing to save.";
      },
    });
  }
  return Object.keys(tools).length ? tools : undefined;
}

export const SEARCH_RULES = `You can search the web with web_search. Use it for recent events, prices, laws, schedules, or any fact that changes or that you're unsure of. Don't search for things you know well.
Cite with [n], using the source numbers from the results, right after the claim they support. Cite only sources you actually used. If sources disagree, say so.`;
export const MEMORY_RULES = `You can remember things with save_memory. Save only durable facts or preferences the person shares (their course, level, how they like answers) or asks you to remember. Never save sensitive details (health, money, passwords, other people) unless they explicitly ask. Don't announce that you saved something unless asked.`;
