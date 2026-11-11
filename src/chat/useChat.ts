import { useRef, useState } from "react";
import { streamReply, explain, type Msg } from "../providers/chat";
import { estimateCost, type ModelDef, type Thinking } from "../providers/registry";
import { getKey } from "../providers/keys";
import { addUsage } from "../providers/usage";

const uid = () => Math.random().toString(36).slice(2, 10);

export function useChat(model: ModelDef, thinking: Thinking, onUsage: () => void) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);
  const abort = useRef<AbortController | null>(null);

  async function run(history: Msg[]) {
    const id = uid(), ac = new AbortController();
    abort.current = ac; setBusy(true);
    setMsgs([...history, { id, role: "assistant", text: "", ts: Date.now(), model: model.name }]);
    const patch = (p: Partial<Msg>) => setMsgs(cur => cur.map(m => (m.id === id ? { ...m, ...p } : m)));
    try {
      const r = await streamReply({ model, thinking, key: getKey(model.provider), history, signal: ac.signal, onText: text => patch({ text }) });
      const usage = { inTok: r.inTok, outTok: r.outTok, cost: estimateCost(model, r.inTok, r.outTok) };
      addUsage(usage); onUsage(); patch({ usage });
    } catch (e) {
      if (ac.signal.aborted) setMsgs(cur => cur.filter(m => m.id !== id || m.text)); // keep partial text, drop empty
      else patch({ error: explain(e, model.provider === "deepseek" ? "DeepSeek" : model.provider) });
    } finally { setBusy(false); abort.current = null; }
  }

  return {
    msgs, busy,
    send: (text: string) => { if (!busy) void run([...msgs, { id: uid(), role: "user", text, ts: Date.now() }]); },
    stop: () => abort.current?.abort(),
    regenerate: () => { if (busy) return; const h = [...msgs]; while (h.length && h[h.length - 1].role === "assistant") h.pop(); if (h.length) void run(h); },
    togglePin: (id: string) => setMsgs(cur => cur.map(m => (m.id === id ? { ...m, pinned: !m.pinned } : m))),
    reset: () => { abort.current?.abort(); setMsgs([]); },
  };
}
