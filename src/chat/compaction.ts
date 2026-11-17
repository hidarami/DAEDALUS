import { completeText, type Msg } from "../providers/chat";
import type { ModelDef } from "../providers/registry";

/** Summarize before the prompt gets expensive. Borrowed from how the harness compacts long sessions, adapted for chats. */
export const COMPACT_AT = 30_000;
const KEEP_TOKENS = 9_000, KEEP_MESSAGES = 12;

/** A cheap estimate of what a conversation costs as input, including the page text attached to messages. */
export const estimateTokens = (msgs: Msg[]) => msgs.reduce((n, m) =>
  n + Math.ceil((m.text?.length ?? 0) / 4) + (m.docs?.reduce((a, d) => a + d.pages * 260, 0) ?? 0), 0);

export const shouldCompact = (msgs: Msg[]) => msgs.length > KEEP_MESSAGES && estimateTokens(msgs) > COMPACT_AT;

const SUMMARY_SYSTEM = `You condense the earlier part of a conversation so it can be carried forward cheaply. Keep names, numbers, dates, definitions, decisions, constraints, open questions, and what the person is studying or working on. Keep facts that may be referenced again. Do not add facts, opinions or headings. Write one compact block of plain text, under 400 words.`;

/** Pick the boundary between what gets summarized and the recent tail that stays verbatim. Pinned messages always stay. */
export function compactSplit(msgs: Msg[]): number {
  let tailStart = msgs.length, tokens = 0;
  for (let i = msgs.length - 1; i >= 0; i--) {
    if (msgs.length - i > KEEP_MESSAGES) break;
    const t = estimateTokens([msgs[i]]);
    if (msgs.length - i > 6 && tokens + t > KEEP_TOKENS) break;
    tokens += t; tailStart = i;
  }
  const firstPinned = msgs.findIndex(m => m.pinned);
  if (firstPinned >= 0 && firstPinned < tailStart) tailStart = firstPinned;
  return tailStart;
}

const line = (m: Msg) => {
  const who = m.role === "user" ? "Person" : "Assistant";
  const docs = m.docs?.length ? `\n[Attached: ${m.docs.map(d => `${d.title} (${d.pages} pages)`).join(", ")}]` : "";
  const imgs = m.imgs?.length ? `\n[${m.imgs.length} photo${m.imgs.length === 1 ? "" : "s"}]` : "";
  return `${who}: ${(m.text ?? "").slice(0, 3000)}${docs}${imgs}`;
};

/** Ask the chat model for one summary of the older span. Returns the summary and the last message it covers. */
export async function summarizeEarlier(o: { msgs: Msg[]; model: ModelDef; key: string; signal?: AbortSignal; previousSummary?: string | null }): Promise<{ summary: string; upTo: string; inTok: number; outTok: number } | null> {
  const split = compactSplit(o.msgs);
  if (split <= 0) return null;
  const old = o.msgs.slice(0, split);
  if (estimateTokens(old) < 5000) return null;
  const transcript = old.map(line).join("\n\n");
  const carry = o.previousSummary ? `A summary of even earlier turns is already in use:\n${o.previousSummary}\n\nFold it into the new summary so nothing important is lost.\n\n` : "";
  const r = await completeText({
    model: o.model, thinking: "off", key: o.key, signal: o.signal,
    system: SUMMARY_SYSTEM,
    prompt: `${carry}New turns to condense:\n\n${transcript}\n\nWrite the merged summary now.`,
  });
  const summary = r.text.replace(/\s+/g, " ").trim().slice(0, 4000);
  return summary ? { summary, upTo: old[old.length - 1].id, inTok: r.inTok, outTok: r.outTok } : null;
}

/** The line appended to the system prompt while a summary is in use. It changes only when compaction happens. */
export const summaryBlock = (summary: string) => `\n\nEarlier conversation summary (older messages were condensed to save cost; use it for continuity and don't repeat it):\n${summary}`;
