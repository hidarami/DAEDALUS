/** Counters for what caching has saved, shown in Settings. */
export interface CacheStats { respHits: number; respSavedUsd: number; searchHits: number; ocrReused: number }
const KEY = "ws.cachestats", ZERO: CacheStats = { respHits: 0, respSavedUsd: 0, searchHits: 0, ocrReused: 0 };
export const readStats = (): CacheStats => { try { return { ...ZERO, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { return { ...ZERO }; } };
export const bump = (k: keyof CacheStats, by = 1) => { const s = readStats(); s[k] += by; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } };
export const resetStats = () => { try { localStorage.removeItem(KEY); } catch { /* ignore */ } };
