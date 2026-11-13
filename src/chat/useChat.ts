import { useRef, useState } from "react";
import { streamReply, explain, generateTitle, type DocRef, type Msg } from "../providers/chat";
import { estimateCost, providerName, type ModelDef, type Thinking } from "../providers/registry";
import { getKey } from "../providers/keys";
import { getInstructions, getVisuals } from "../providers/prefs";
import { addUsage } from "../providers/usage";
import { docContext } from "../docs/context";
import { blockInstructions, DOC_RULES } from "../artifacts/prompt";
import { saveArtifacts } from "../artifacts/store";
import { buildTools, SEARCH_RULES, MEMORY_RULES, type Activity } from "./tools";
import type { Source } from "../search/tavily";
import { deleteMemory, memoryOn, memoryPrompt } from "../memory/store";
import { db, uid, persistChat, loadChat } from "../data/db";

export function useChat(model: ModelDef, thinking: Thinking, temporary: boolean, search: boolean, onUsage: () => void) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [chatId, setChatId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ref = useRef<Msg[]>([]);          // always-current copy, so saves never see stale state
  const idRef = useRef<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const set = (fn: (m: Msg[]) => Msg[]) => { ref.current = fn(ref.current); setMsgs(ref.current); };
  const save = async () => { if (!temporary && idRef.current) await persistChat(idRef.current, ref.current, model.id); };

  async function autoTitle(id: string) {
    const [u, a] = ref.current;
    if (!u || !a?.text) return;
    await db.chats.update(id, { title: u.text.replace(/\s+/g, " ").slice(0, 40) }); // instant fallback
    try {
      const t = await generateTitle(model, getKey(model.provider), u.text, a.text);
      addUsage({ inTok: t.inTok, outTok: t.outTok, cost: estimateCost(model, t.inTok, t.outTok) }); onUsage();
      if (t.title) await db.chats.update(id, { title: t.title });
    } catch { /* keep fallback title */ }
  }

  async function run(history: Msg[]) {
    if (!idRef.current && !temporary) { idRef.current = uid(); setChatId(idRef.current); }
    const id = uid(), ac = new AbortController();
    abort.current = ac; setBusy(true);
    set(() => [...history, { id, role: "assistant", text: "", ts: Date.now(), model: model.name }]);
    const patch = (p: Partial<Msg>) => set(cur => cur.map(m => (m.id === id ? { ...m, ...p } : m)));
    try {
      const wire = await Promise.all(history.map(async m => (m.docs?.length ? { ...m, text: `${await docContext(m.docs.map(d => d.id))}\n\n${m.text}` } : m)));
      const sources: Source[] = [], acts: Activity[] = [], useMem = !temporary && memoryOn(), searchKey = search ? getKey("tavily") : "";
      const tools = buildTools({ search: searchKey ? { key: searchKey } : undefined, memory: useMem, signal: ac.signal, sources,
        activity: a => { const i = acts.findIndex(x => x.id === a.id); if (i < 0) acts.push(a); else acts[i] = a; patch({ activity: [...acts], sources: [...sources] }); } });
      const system = [temporary ? "" : blockInstructions(getVisuals() === "rich"), history.some(m => m.docs?.length) ? DOC_RULES : "", tools?.web_search ? SEARCH_RULES : "",
        tools?.save_memory ? MEMORY_RULES : "", useMem ? await memoryPrompt() : "", getInstructions()].filter(Boolean).join("\n\n");
      const r = await streamReply({ model, thinking, key: getKey(model.provider), history: wire, system, tools, signal: ac.signal, onText: text => patch({ text }) });
      const usage = { inTok: r.inTok, outTok: r.outTok, cost: estimateCost(model, r.inTok, r.outTok) };
      addUsage(usage); onUsage(); patch({ usage, sources: [...sources], activity: [...acts] });
    } catch (e) {
      if (ac.signal.aborted) set(cur => cur.filter(m => m.id !== id || m.text)); // keep partial text, drop empty
      else patch({ error: explain(e, providerName(model.provider)) });
    } finally {
      setBusy(false); abort.current = null;
      const first = history.length === 1;
      await save();
      if (!temporary && idRef.current) await saveArtifacts(id, ref.current.find(m => m.id === id)?.text ?? "", idRef.current);
      if (first && !temporary && idRef.current) void autoTitle(idRef.current);
    }
  }

  const trimTail = () => { const h = [...ref.current]; while (h.length && h[h.length - 1].role === "assistant") h.pop(); return h; };
  return {
    msgs, busy, chatId,
    send: (text: string, docs?: DocRef[]) => { if (!busy) void run([...ref.current, { id: uid(), role: "user", text, ts: Date.now(), ...(docs?.length ? { docs } : {}) }]); },
    stop: () => abort.current?.abort(),
    regenerate: () => { if (!busy) { const h = trimTail(); if (h.length) void run(h); } },
    edit: (id: string, text: string) => {
      if (busy) return;
      const i = ref.current.findIndex(m => m.id === id);
      if (i >= 0) void run([...ref.current.slice(0, i), { ...ref.current[i], text, ts: Date.now() }]);
    },
    togglePin: (id: string) => { set(cur => cur.map(m => (m.id === id ? { ...m, pinned: !m.pinned } : m))); void save(); },
    undoMemory: async (msgId: string, actId: string) => {
      const a = ref.current.find(m => m.id === msgId)?.activity?.find(x => x.id === actId); if (!a?.memoryId) return;
      await deleteMemory(a.memoryId);
      set(cur => cur.map(m => (m.id === msgId ? { ...m, activity: m.activity?.map(x => (x.id === actId ? { ...x, undone: true } : x)) } : m))); void save();
    },
    reset: () => { abort.current?.abort(); idRef.current = null; setChatId(null); set(() => []); },
    open: async (id: string) => {
      abort.current?.abort(); idRef.current = id; setChatId(id); set(() => []);
      const saved = await loadChat(id); set(() => saved);
    },
  };
}
