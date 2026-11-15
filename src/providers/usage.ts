export interface Usage { inTok: number; outTok: number; cost: number; cached?: number }
const key = () => `ws.usage.${new Date().toISOString().slice(0, 7)}`;
export const monthUsage = (): Usage => {
  try { return { inTok: 0, outTok: 0, cost: 0, cached: 0, ...JSON.parse(localStorage.getItem(key()) ?? "{}") }; }
  catch { return { inTok: 0, outTok: 0, cost: 0, cached: 0 }; }
};
export const addUsage = (u: Usage) => {
  const t = monthUsage();
  try { localStorage.setItem(key(), JSON.stringify({ inTok: t.inTok + u.inTok, outTok: t.outTok + u.outTok, cost: t.cost + u.cost, cached: (t.cached ?? 0) + (u.cached ?? 0) })); } catch { /* ignore */ }
};
export const fmtTok = (n: number) => n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : `${n}`;
export const fmtCost = (c: number) => c < 0.01 ? `$${c.toFixed(4)}` : `$${c.toFixed(2)}`;
