import { db, type RespCache } from "../data/db";
import { bump } from "./stats";

const TTL = 14 * 864e5, MAX_ENTRIES = 300, MAX_BYTES = 6_000_000;
const HOT_MAX = 48, HOT_BYTES = 8_000_000;
export const respCacheOn = () => { try { return localStorage.getItem("ws.respcache") !== "0"; } catch { return true; } };
export const setRespCacheOn = (v: boolean) => { try { localStorage.setItem("ws.respcache", v ? "1" : "0"); } catch { /* ignore */ } };

/* A small in-memory tier in front of IndexedDB: the answers a chat actually reuses stay hot without a disk read. */
const hot = new Map<string, RespCache>();
let hotBytes = 0;
const forgetHot = (key: string) => { const e = hot.get(key); if (e) { hot.delete(key); hotBytes -= e.bytes; } };
const rememberHot = (e: RespCache) => {
  forgetHot(e.key); hot.set(e.key, e); hotBytes += e.bytes;
  while (hot.size > HOT_MAX || hotBytes > HOT_BYTES) { const k = hot.keys().next().value; if (k === undefined) break; forgetHot(k); }
};
const inflight = new Map<string, Promise<RespCache | null>>();

/** An identical request (same model, thinking level, instructions and whole conversation) gets its saved answer, free and instant. */
export async function getResponse(key: string): Promise<RespCache | null> {
  const h = hot.get(key);
  if (h) {
    if (Date.now() - h.created > TTL) { forgetHot(key); void db.respcache.delete(key); return null; }
    hot.delete(key); hot.set(key, h); // keep most recently used last
    void db.respcache.update(key, { used: Date.now() }); // keep disk eviction in step with memory
    bump("respHits"); bump("respSavedUsd", h.usage.cost);
    return h;
  }
  const running = inflight.get(key); if (running) return running;
  const p = (async () => {
    const e = await db.respcache.get(key); if (!e) return null;
    if (Date.now() - e.created > TTL) { await db.respcache.delete(key); return null; }
    await db.respcache.update(key, { used: Date.now() });
    rememberHot(e);
    bump("respHits"); bump("respSavedUsd", e.usage.cost);
    return e;
  })();
  inflight.set(key, p);
  try { return await p; } finally { inflight.delete(key); }
}
export async function putResponse(e: Omit<RespCache, "used" | "bytes">) {
  const row: RespCache = { ...e, used: Date.now(), bytes: e.text.length * 2 };
  await db.respcache.put(row);
  rememberHot(row);
  const all = await db.respcache.orderBy("used").toArray(); let bytes = all.reduce((n, x) => n + x.bytes, 0), n = all.length;
  for (const old of all) { if (n <= MAX_ENTRIES && bytes <= MAX_BYTES) break; await db.respcache.delete(old.key); forgetHot(old.key); n--; bytes -= old.bytes; } // least recently used go first
}
/** Remove expired answers once at startup so the cache never grows stale on disk. */
export async function purgeExpiredResponses() {
  const all = await db.respcache.toArray(), now = Date.now();
  const dead = all.filter(e => now - e.created > TTL);
  if (dead.length) await db.respcache.bulkDelete(dead.map(e => e.key));
}
export async function cacheSizes() {
  const [r, s] = await Promise.all([db.respcache.toArray(), db.searchcache.count()]);
  return { answers: r.length, bytes: r.reduce((n, x) => n + x.bytes, 0), searches: s };
}
export const clearCaches = async () => { hot.clear(); hotBytes = 0; inflight.clear(); await Promise.all([db.respcache.clear(), db.searchcache.clear()]); };
