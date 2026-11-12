import { getKey } from "../providers/keys";
import { PROVIDERS, THINKING_LEVELS, type ModelDef, type Thinking } from "../providers/registry";

const LABEL: Record<Thinking, string> = { off: "Off", low: "Low", medium: "Med", high: "High", max: "Max", extended: "Ext" };
interface Props { model: ModelDef; thinking: Thinking; onModel: (m: ModelDef) => void; onThinking: (t: Thinking) => void; onKeys: () => void; onClose: () => void }

export function ModelSheet({ model, thinking, onModel, onThinking, onKeys, onClose }: Props) {
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <section className="sheet" aria-label="Model and thinking">
        <div className="grab" />
        <p className="eyebrow" style={{ marginBottom: 8 }}>Model</p>
        {PROVIDERS.flatMap(p => p.models.map(m => (
          <button key={m.id} className="opt" role="radio" aria-checked={m.id === model.id} onClick={() => onModel(m)}>
            {m.name}<small>{p.name} · {m.note}{getKey(p.id) ? "" : " · needs key"}</small>
          </button>
        )))}
        <button className="opt" onClick={onKeys}>API keys<small>DeepSeek and Grok connected here. More providers later.</small></button>
        <p className="eyebrow" style={{ margin: "16px 0 0" }}>Thinking</p>
        <div className="seg" role="radiogroup" aria-label="Thinking level">
          {THINKING_LEVELS.map(t => (
            <button key={t} role="radio" aria-checked={t === thinking} disabled={!model.thinking.includes(t)} onClick={() => onThinking(t)}>{LABEL[t]}</button>
          ))}
        </div>
        <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>Greyed levels aren’t supported by this model.</p>
      </section>
    </>
  );
}
