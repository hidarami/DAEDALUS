import { db, type RespCache } from "../data/db";
import { bump } from "./stats";

const TTL = 14 * 864e5, MAX_ENTRIES = 300, MAX_BYTES = 6_000_000;
export const respCacheOn = () => { try { return localStorage.getItem("ws.respcache") !== "0"; } catch { return true; } };
export const setRespCacheOn = (v: boolean) => { try { localStorage.setItem("ws.respcache", v ? "1" : "0"); } catch { /* ignore */ } };

/** An identical request (same model, thinking level, instructions and whole conversation) gets its saved answer, free and instant. */
export async function getResponse(key: string): Promise<RespCache | null> {
  const e = await db.respcache.get(key); if (!e) return null;
  if (Date.now() - e.created > TTL) { await db.respcache.delete(key); return null; }
  await db.respcache.update(key, { used: Date.now() }); bump("respHits"); bump("respSavedUsd", e.usage.cost); return e;
}
export async function putResponse(e: Omit<RespCache, "used" | "bytes">) {
  await db.respcache.put({ ...e, used: Date.now(), bytes: e.text.length * 2 });
  const all = await db.respcache.orderBy("used").toArray(); let bytes = all.reduce((n, x) => n + x.bytes, 0), n = all.length;
  for (const old of all) { if (n <= MAX_ENTRIES && bytes <= MAX_BYTES) break; await db.respcache.delete(old.key); n--; bytes -= old.bytes; } // least recently used go first
}
export async function cacheSizes() {
  const [r, s] = await Promise.all([db.respcache.toArray(), db.searchcache.count()]);
  return { answers: r.length, bytes: r.reduce((n, x) => n + x.bytes, 0), searches: s };
}
export const clearCaches = async () => { await Promise.all([db.respcache.clear(), db.searchcache.clear()]); };
