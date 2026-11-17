import { providerFetch } from "../providers/http";

export interface Source { n: number; title: string; url: string; snippet: string }
export interface RawResult { title: string; url: string; content: string }

export type TavilyErrorKind = "key" | "credits" | "network" | "other";
export class TavilyError extends Error {
  kind: TavilyErrorKind;
  constructor(kind: TavilyErrorKind, message: string) { super(message); this.name = "TavilyError"; this.kind = kind; }
}

/** Web search through Tavily (docs.tavily.com). The key is the person's own, or the shared build key as a fallback. */
export async function tavilySearch(query: string, key: string, signal?: AbortSignal, max = 5): Promise<RawResult[]> {
  let r: Response;
  try {
    r = await providerFetch()("https://api.tavily.com/search", { method: "POST", signal,
      headers: { "content-type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ query, max_results: max, search_depth: "basic", include_answer: false }) });
  } catch (e) {
    if ((e as Error)?.name === "AbortError") throw e;
    throw new TavilyError("network", "Couldn't reach Tavily. Check your connection.");
  }
  if (r.status === 401 || r.status === 403) throw new TavilyError("key", "Tavily rejected the API key");
  if (r.status === 429 || r.status === 432 || r.status === 433) throw new TavilyError("credits", "Tavily's usage limit was reached");
  if (!r.ok) throw new TavilyError("other", `Tavily answered with status ${r.status}`);
  const j = await r.json().catch(() => ({}));
  return (Array.isArray(j?.results) ? j.results : []).flatMap((x: Record<string, unknown>) =>
    typeof x.url === "string" && x.url ? [{ title: String(x.title ?? x.url), url: x.url, content: String(x.content ?? "") }] : []);
}
