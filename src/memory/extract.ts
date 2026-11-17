import { db, type Memory } from "../data/db";
import { completeText } from "../providers/chat";
import { getKey } from "../providers/keys";
import { estimateCost, PROVIDERS, type ModelDef } from "../providers/registry";
import { addUsage } from "../providers/usage";
import { getFlag } from "../settings/prefs";
import { addMemory, memoryOn } from "./store";

/** Remembering is automatic unless the person turns it off, and it only runs in saved chats. */
export const autoMemoryOn = () => getFlag("memoryAuto");

/** The cheapest keyed model does the small extraction call, so the habit stays affordable. */
function cheapestModel(): ModelDef | null {
  const ready = PROVIDERS.flatMap(p => p.models).filter(m => !!getKey(m.provider));
  if (!ready.length) return null;
  return [...ready].sort((a, b) => (a.offPeak.miss + a.offPeak.out) - (b.offPeak.miss + b.offPeak.out))[0];
}

const SYSTEM = `You maintain a long-term memory for a study and research assistant. Read the latest exchange and decide what is worth keeping for future conversations.

Keep anything durable that could be referenced or reused later, whether or not it is personal:
- what the person studies, their course, level, subjects, projects, goals, deadlines and recurring tasks;
- definitions, formulas, facts, sources, textbooks and topics they are actively learning;
- decisions, constraints and preferences about how they want answers or how they work;
- names, places and context that will still matter next week.

Do not keep: one-off questions, small talk, passing calculations, secrets (passwords, card or health details), other people's private information, or anything only true for this message. Prefer a few dense, self-contained sentences over many fragments. If there is nothing durable, return an empty list.

Reply with JSON only: {"facts":["..."]}. Use 0 to 3 facts, each under 300 characters.`;

const clean = (s: string) => s.replace(/\s+/g, " ").trim().replace(/^["'`]|["'`]$/g, "");
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Read the last exchange and save up to three durable facts. Returns what was newly saved. */
export async function autoRemember(o: { userText: string; assistantText: string; onUsage: () => void; signal?: AbortSignal }): Promise<Memory[]> {
  if (!autoMemoryOn() || !memoryOn()) return [];
  const model = cheapestModel(); if (!model) return [];
  const existing = (await db.memories.orderBy("updatedAt").reverse().limit(40).toArray()).map(m => m.text);
  try {
    const r = await completeText({
      model, thinking: "off", key: getKey(model.provider), signal: o.signal, system: SYSTEM,
      prompt: `Already remembered:\n${existing.map(x => `- ${x}`).join("\n") || "(nothing yet)"}\n\nPerson's message:\n${o.userText.slice(0, 2000)}\n\nAssistant's reply (for context):\n${o.assistantText.slice(0, 2000)}\n\nReturn the JSON now.`,
    });
    addUsage({ inTok: r.inTok, outTok: r.outTok, cost: estimateCost(model, r.inTok, r.outTok) }, model.id); o.onUsage();
    const text = r.text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "").trim();
    const json = JSON.parse(text) as { facts?: unknown };
    const facts = Array.isArray(json?.facts) ? json.facts : [];
    const known = new Set(existing.map(norm)), saved: Memory[] = [];
    for (const raw of facts.slice(0, 3)) {
      if (typeof raw !== "string") continue;
      const fact = clean(raw).slice(0, 300);
      if (fact.length < 8 || known.has(norm(fact)) || /password|passcode|credit card|cvv|api key|otp/i.test(fact)) continue;
      known.add(norm(fact));
      const m = await addMemory(fact, "ai"); if (m) saved.push(m);
    }
    return saved;
  } catch { return []; } // remembering must never block or break an answer
}
