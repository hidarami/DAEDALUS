export interface Usage { inTok: number; outTok: number; cost: number; cached?: number }
/** One month of use: totals, plus a bucket per day and per model so the dashboard can show a breakdown. */
export interface MonthUsage extends Usage { days: Record<string, Usage>; models: Record<string, Usage> }

const zero = (): Usage => ({ inTok: 0, outTok: 0, cost: 0, cached: 0 });
const pad = (n: number) => String(n).padStart(2, "0");
// Day and month buckets follow the phone's own calendar, so "today" means today for the reader.
const monthKey = (d: Date) => `ws.usage.${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const monthUsage = (d = new Date()): MonthUsage => {
  try {
    const raw = JSON.parse(localStorage.getItem(monthKey(d)) ?? "{}") as Partial<MonthUsage>;
    return { ...zero(), ...raw, days: raw.days ?? {}, models: raw.models ?? {} };
  } catch { return { ...zero(), days: {}, models: {} }; }
};

const add = (b: Usage | undefined, u: Usage): Usage => ({
  inTok: (b?.inTok ?? 0) + u.inTok, outTok: (b?.outTok ?? 0) + u.outTok,
  cost: (b?.cost ?? 0) + u.cost, cached: (b?.cached ?? 0) + (u.cached ?? 0),
});

/** Add one call's tokens and cost. `model` is the model id, so the dashboard can split by model. */
export const addUsage = (u: Usage, model?: string, d = new Date()) => {
  const t = monthUsage(d), key = dayKey(d);
  const days = { ...t.days, [key]: add(t.days[key], u) };
  const models = model ? { ...t.models, [model]: add(t.models[model], u) } : t.models;
  const next: MonthUsage = { ...add(t, u), days, models };
  try { localStorage.setItem(monthKey(d), JSON.stringify(next)); } catch { /* ignore */ }
};

/** The last `n` days of the current month (usage resets monthly), oldest first. */
export const recentDays = (n = 14, d = new Date()) => {
  const u = monthUsage(d), out: { key: string; label: string; u: Usage }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate() - i);
    if (day.getMonth() !== d.getMonth()) continue;
    const key = dayKey(day);
    out.push({ key, label: String(day.getDate()), u: u.days[key] ?? zero() });
  }
  return out;
};

/** This month's tokens and cost per model, biggest first. */
export const modelUsage = (d = new Date()) =>
  Object.entries(monthUsage(d).models).map(([id, u]) => ({ id, ...u })).sort((a, b) => b.cost - a.cost);

export const fmtTok = (n: number) => n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : `${n}`;
export const fmtCost = (c: number) => c < 0.01 ? `$${c.toFixed(4)}` : `$${c.toFixed(2)}`;
