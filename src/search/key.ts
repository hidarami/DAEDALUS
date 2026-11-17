import { getKey } from "../providers/keys";
import { getPref, setPref } from "../settings/prefs";

/** The key compiled into this build for everyone. It is not shown anywhere and the person's own key always wins. */
export const sharedTavilyKey = () => (import.meta.env.VITE_TAVILY_KEY ?? "").trim();

export type SearchKeySource = "own" | "shared" | "none";
/** Own key first, the shared build key only as a fallback. */
export function searchKeyInfo(): { key: string; source: SearchKeySource } {
  const own = getKey("tavily").trim();
  if (own) return { key: own, source: "own" };
  const shared = sharedTavilyKey();
  return shared ? { key: shared, source: "shared" } : { key: "", source: "none" };
}

/** Set when the shared credits run out, so the UI can explain it once instead of on every search. */
export const searchExhausted = () => getPref("tavilyExhausted") === "1";
export const markSearchExhausted = () => setPref("tavilyExhausted", "1");
export const clearSearchExhausted = () => setPref("tavilyExhausted", "");
