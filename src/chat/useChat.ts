import { useRef, useState } from "react";
import { streamReply, explain, generateTitle, effectiveThinking, type DocRef, type Msg, type WireMsg } from "../providers/chat";
import { estimateCost, providerName, type ModelDef, type Thinking } from "../providers/registry";
import { getKey } from "../providers/keys";
import { getInstructions, getVisuals } from "../providers/prefs";
import { addUsage } from "../providers/usage";
import { docContext } from "../docs/context";
import { blockInstructions, DOC_RULES } from "../artifacts/prompt";
import { saveArtifacts } from "../artifacts/store";
import { buildTools, type Activity } from "./tools";
import type { Source } from "../search/tavily";
import { deleteMemory, memoryOn, memoryPrompt } from "../memory/store";
import { autoRemember } from "../memory/extract";
import { searchKeyInfo } from "../search/key";
import { projectContext } from "../projects/store";
import { db, uid, persistChat, loadChat, getChat } from "../data/db";
import { hashOf } from "../cache/hash";
import { getResponse, putResponse, respCacheOn } from "../cache/response";
import { profileLine } from "../settings/prefs";
import { notify } from "../settings/notify";
import { shouldCompact, summarizeEarlier, summaryBlock } from "./compaction";

const CONTINUE = "Continue exactly where you stopped. Do not repeat anything or start over. If you were inside a <visual> or <artifact> block, keep writing its content and close it properly; do not open it again.";
const MAX_HISTORY_IMAGES = 6;

export function useChat(model: ModelDef, thinking: Thinking, temporary: boolean, search: boolean, onUsage: () => void) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [chatId, setChatId] = useState<string | null>(null);
  const [projectId, setProjectState] = useState<string | null>(null);
  const [busy, setBusy] = useState(false), [compacting, setCompacting] = useState(false);
  const ref = useRef<Msg[]>([]);                        // always-current copy, so saves never see stale state
  const idRef = useRef<string | null>(null), projRef = useRef<string | null>(null), convRef = useRef<string | null>(null);
  const sysRef = useRef<string | null>(null);           // the system prompt is frozen when a chat starts, so the provider's cache of the conversation stays valid
  const summaryRef = useRef<string | null>(null), summaryUpToRef = useRef<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const set = (fn: (m: Msg[]) => Msg[]) => { ref.current = fn(ref.current); setMsgs(ref.current); };
  const save = async () => { if (!temporary && idRef.current) await persistChat(idRef.current, ref.current, model.id, { projectId: projRef.current ?? undefined, system: sysRef.current ?? undefined }); };

  async function systemPrompt(useMem: boolean) {
    const withSummary = (base: string) => base + (summaryRef.current ? summaryBlock(summaryRef.current) : "");
    if (sysRef.current !== null) return withSummary(sysRef.current);
    const parts = [temporary ? "" : profileLine(), temporary ? "" : blockInstructions(getVisuals() === "rich"), DOC_RULES, !temporary && projRef.current ? await projectContext(projRef.current) : "", useMem ? await memoryPrompt() : "", getInstructions()];
    return withSummary((sysRef.current = parts.filter(Boolean).join("\n\n")));
  }

  async function autoTitle(id: string) {
    const [u, a] = ref.current;
    if (!u || !a?.text) return;
    await db.chats.update(id, { title: u.text.replace(/\s+/g, " ").slice(0, 40) }); // instant fallback
    try {
      const t = await generateTitle(model, getKey(model.provider), u.text, a.text);
      addUsage({ inTok: t.inTok, outTok: t.outTok, cost: estimateCost(model, t.inTok, t.outTok) }, model.id); onUsage();
      if (t.title) await db.chats.update(id, { title: t.title });
    } catch { /* keep fallback title */ }
  }

  /** Messages as the provider should see them: documents inlined, photos attached (the newest few), nothing volatile. */
  async function wireFor(history: Msg[]) {
    const upTo = summaryUpToRef.current, cut = upTo ? history.findIndex(m => m.id === upTo) : -1;
    const visible = cut >= 0 ? history.slice(cut + 1) : history; // older turns travel as the summary in the system prompt
    const keep = new Set(visible.flatMap(m => m.imgs ?? []).slice(-MAX_HISTORY_IMAGES));
    const hashes: Record<string, string> = {};
    const wire = await Promise.all(visible.map(async (m): Promise<WireMsg & { ih: string[] }> => {
      let text = m.docs?.length ? `${await docContext(m.docs.map(d => d.id))}\n\n${m.text}` : m.text;
      const ids = (m.imgs ?? []).filter(i => keep.has(i)), dropped = (m.imgs?.length ?? 0) - ids.length;
      if (dropped > 0) text += `\n[${dropped} earlier ${dropped === 1 ? "image was" : "images were"} left out to save cost]`;
      const rows = ids.length ? (await db.images.bulkGet(ids)).flatMap(r => (r ? [r] : [])) : [];
      rows.forEach(r => { hashes[r.id] = r.hash; });
      return { role: m.role, text, ih: rows.map(r => r.hash), images: await Promise.all(rows.map(async r => ({ data: new Uint8Array(await r.blob.arrayBuffer()), mediaType: r.blob.type || "image/jpeg" }))) };
    }));
    return wire;
  }

  async function run(history: Msg[], o: { fresh?: boolean; appendTo?: string } = {}) {
    if (!idRef.current && !temporary) { idRef.current = uid(); setChatId(idRef.current); }
    convRef.current ??= idRef.current ?? uid();
    const ac = new AbortController(), id = o.appendTo ?? uid(), base = o.appendTo ? history.find(m => m.id === id)?.text ?? "" : "";
    abort.current = ac; setBusy(true);
    if (!o.appendTo) set(() => [...history, { id, role: "assistant", text: "", ts: Date.now(), model: model.name }]);
    if (!temporary && idRef.current && !o.appendTo) { // saved as soon as you send, so the chat's menu and title work right away
      await persistChat(idRef.current, history, model.id, { projectId: projRef.current ?? undefined });
      if (history.length === 1) await db.chats.update(idRef.current, { title: history[0].text.replace(/\s+/g, " ").slice(0, 40) });
    }
    const patch = (p: Partial<Msg>) => set(cur => cur.map(m => (m.id === id ? { ...m, ...p } : m)));
    if (o.appendTo) patch({ error: undefined, finish: undefined });
    let done = false;
    try {
      // Long chats: condense the older span before it becomes expensive. Best effort; the answer is sent either way.
      if (!o.appendTo && !o.fresh) {
        const prior = history.slice(0, -1);
        // Only condense turns that are not already covered by the summary.
        const cut = summaryUpToRef.current ? prior.findIndex(m => m.id === summaryUpToRef.current) : -1;
        const fresh = cut >= 0 ? prior.slice(cut + 1) : prior;
        if (shouldCompact(fresh)) {
          setCompacting(true);
          try {
            const res = await summarizeEarlier({ msgs: fresh, previousSummary: summaryRef.current, model, key: getKey(model.provider), signal: ac.signal });
            if (res) {
              summaryRef.current = res.summary; summaryUpToRef.current = res.upTo;
              if (!temporary && idRef.current) await db.chats.update(idRef.current, { summary: res.summary, summaryUpTo: res.upTo });
              addUsage({ inTok: res.inTok, outTok: res.outTok, cost: estimateCost(model, res.inTok, res.outTok) }, model.id); onUsage();
            }
          } catch { /* keep the full history if the summary fails */ }
          finally { setCompacting(false); }
        }
      }
      if (history.some(m => m.imgs?.length) && !model.vision) throw Object.assign(new Error(`${model.name} can't see images. Switch to a model that can, then retry.`), { statusCode: 0 });
      const sources: Source[] = [], acts: Activity[] = [], useMem = !temporary && memoryOn();
      const searchInfo = search ? searchKeyInfo() : null, searchKey = searchInfo?.key ?? "";
      const tools = buildTools({ search: searchKey ? { key: searchKey, source: searchInfo!.source } : undefined, memory: useMem, signal: ac.signal, sources,
        activity: a => { const i = acts.findIndex(x => x.id === a.id); if (i < 0) acts.push(a); else acts[i] = a; patch({ activity: [...(ref.current.find(m => m.id === id)?.activity?.filter(x => !acts.some(y => y.id === x.id)) ?? []), ...acts], sources: [...(o.appendTo ? ref.current.find(m => m.id === id)?.sources ?? [] : []), ...sources] }); } });
      const system = await systemPrompt(useMem);
      const wire = await wireFor(history);
      if (o.appendTo) wire.push({ role: "user", text: CONTINUE, ih: [] });
      const eff = effectiveThinking(model, thinking);
      // Identical request seen before (same model, thinking, instructions and whole conversation)? Reuse the saved answer: instant and free.
      const cacheable = respCacheOn() && !o.fresh && !o.appendTo && !tools?.web_search;
      const key = await hashOf({ v: 1, p: model.provider, m: model.id, t: eff, s: system, tools: Object.keys(tools ?? {}), w: wire.map(w => ({ r: w.role, t: w.text, i: w.ih })) });
      if (cacheable) {
        const hit = await getResponse(key);
        if (hit) { patch({ text: hit.text, cached: true, finish: "stop", usage: { inTok: hit.usage.inTok, outTok: hit.usage.outTok, cost: 0, cached: 0 } }); return; }
      }
      const r = await streamReply({ model, thinking, key: getKey(model.provider), history: wire, system, tools, convId: convRef.current, signal: ac.signal,
        onText: text => patch({ text: base + (base && !/\s$/.test(base) && !/^\s/.test(text) ? "" : "") + text }),
        onReasoning: reasoning => patch({ reasoning }) });
      const prev = o.appendTo ? ref.current.find(m => m.id === id)?.usage : undefined;
      const cost = estimateCost(model, r.inTok, r.outTok, r.cached);
      addUsage({ inTok: r.inTok, outTok: r.outTok, cost, cached: r.cached }, model.id); onUsage();
      patch({ finish: r.finish, usage: { inTok: (prev?.inTok ?? 0) + r.inTok, outTok: (prev?.outTok ?? 0) + r.outTok, cost: (prev?.cost ?? 0) + cost, cached: (prev?.cached ?? 0) + r.cached }, cached: undefined });
      if (cacheable && r.finish === "stop" && !acts.length && r.text) await putResponse({ key, text: r.text, usage: { inTok: r.inTok, outTok: r.outTok, cost }, model: model.name, created: Date.now() });
      done = true;
    } catch (e) {
      const text = ref.current.find(m => m.id === id)?.text ?? "";
      if (ac.signal.aborted) { if (text) patch({ finish: "stopped" }); else set(cur => cur.filter(m => m.id !== id)); }
      else patch({ error: explain(e, providerName(model.provider)), ...(text ? { finish: "stopped" as const } : {}) });
    } finally {
      setBusy(false); abort.current = null;
      const first = history.length === 1 && !o.appendTo;
      await save();
      if (!temporary && idRef.current) await saveArtifacts(id, ref.current.find(m => m.id === id)?.text ?? "", idRef.current);
      if (first && !temporary && idRef.current) void autoTitle(idRef.current);
      if (done && !temporary) {
        const reply = ref.current.find(m => m.id === id);
        if (reply?.text && !reply.activity?.some(a => a.kind === "memory")) {
          const userText = [...ref.current].reverse().find(m => m.role === "user")?.text ?? "";
          const saved = await autoRemember({ userText, assistantText: reply.text, onUsage });
          if (saved.length) {
            patch({ activity: [...(reply.activity ?? []), ...saved.map(m => ({ id: uid(), kind: "memory" as const, text: m.text, status: "done" as const, memoryId: m.id }))] });
            await save();
          }
        }
      }
      if (done) notify("Answer ready", (ref.current.find(m => m.role === "user")?.text ?? "").slice(0, 90), "notifyAnswer");
    }
  }

  const trimTail = () => { const h = [...ref.current]; while (h.length && h[h.length - 1].role === "assistant") h.pop(); return h; };
  return {
    msgs, busy, compacting, chatId, projectId,
    send: (text: string, docs?: DocRef[], imgs?: string[]) => { if (!busy) void run([...ref.current, { id: uid(), role: "user", text, ts: Date.now(), ...(docs?.length ? { docs } : {}), ...(imgs?.length ? { imgs } : {}) }]); },
    stop: () => abort.current?.abort(),
    regenerate: () => { if (!busy) { const h = trimTail(); if (h.length) void run(h, { fresh: true }); } },
    continueGen: () => { const last = ref.current[ref.current.length - 1]; if (!busy && last?.role === "assistant" && last.text) void run(ref.current, { appendTo: last.id, fresh: true }); },
    edit: (id: string, text: string) => {
      if (busy) return;
      const i = ref.current.findIndex(m => m.id === id);
      if (i < 0) return;
      // Editing inside a summarized span makes that summary wrong; rebuild it on the next long turn.
      const cut = summaryUpToRef.current ? ref.current.findIndex(m => m.id === summaryUpToRef.current) : -1;
      if (cut >= 0 && i <= cut) {
        summaryRef.current = null; summaryUpToRef.current = null;
        if (idRef.current) void db.chats.update(idRef.current, { summary: undefined, summaryUpTo: undefined });
      }
      void run([...ref.current.slice(0, i), { ...ref.current[i], text, ts: Date.now() }]);
    },
    togglePin: (id: string) => { set(cur => cur.map(m => (m.id === id ? { ...m, pinned: !m.pinned } : m))); void save(); },
    undoMemory: async (msgId: string, actId: string) => {
      const a = ref.current.find(m => m.id === msgId)?.activity?.find(x => x.id === actId); if (!a?.memoryId) return;
      await deleteMemory(a.memoryId);
      set(cur => cur.map(m => (m.id === msgId ? { ...m, activity: m.activity?.map(x => (x.id === actId ? { ...x, undone: true } : x)) } : m))); void save();
    },
    /** Turn a temporary chat into a regular saved one. */
    adopt: async () => {
      if (idRef.current || !ref.current.length) return;
      const id = uid(); idRef.current = id; convRef.current = id; sysRef.current = null; setChatId(id); // instructions are rebuilt, now with visuals and memory
      await persistChat(id, ref.current, model.id, { projectId: projRef.current ?? undefined });
      if (summaryRef.current) await db.chats.update(id, { summary: summaryRef.current, summaryUpTo: summaryUpToRef.current ?? undefined });
      await db.chats.update(id, { title: ref.current[0].text.replace(/\s+/g, " ").slice(0, 40) });
      if (ref.current.length >= 2) void autoTitle(id);
    },
    /** Start a fresh chat, optionally inside a project. */
    reset: (project: string | null = null) => { abort.current?.abort(); idRef.current = null; convRef.current = null; sysRef.current = null; summaryRef.current = null; summaryUpToRef.current = null; setCompacting(false); projRef.current = project; setProjectState(project); setChatId(null); set(() => []); },
    open: async (id: string) => {
      abort.current?.abort(); idRef.current = id; convRef.current = id; setChatId(id); set(() => []);
      const c = await getChat(id); sysRef.current = c?.system ?? null; summaryRef.current = c?.summary ?? null; summaryUpToRef.current = c?.summaryUpTo ?? null;
      projRef.current = c?.projectId ?? null; setProjectState(c?.projectId ?? null);
      const saved = await loadChat(id); set(() => saved);
    },
  };
}
