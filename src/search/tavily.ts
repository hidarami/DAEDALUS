import { providerFetch } from "../providers/http";

export interface Source { n: number; title: string; url: string; snippet: string }
export interface RawResult { title: string; url: string; content: string }

/** Web search through Tavily (docs.tavily.com). The person's own key; nothing is sent anywhere else. */
export async function tavilySearch(query: string, key: string, signal?: AbortSignal, max = 5): Promise<RawResult[]> {
  const r = await providerFetch()("https://api.tavily.com/search", { method: "POST", signal,
    headers: { "content-type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ query, max_results: max, search_depth: "basic", include_answer: false }) });
  if (r.status === 401 || r.status === 403) throw new Error("Tavily rejected the API key");
  if (r.status === 429 || r.status === 432 || r.status === 433) throw new Error("Tavily's usage limit was reached");
  if (!r.ok) throw new Error(`Tavily answered with status ${r.status}`);
  const j = await r.json().catch(() => ({}));
  return (Array.isArray(j?.results) ? j.results : []).flatMap((x: Record<string, unknown>) =>
    typeof x.url === "string" && x.url ? [{ title: String(x.title ?? x.url), url: x.url, content: String(x.content ?? "") }] : []);
}
