import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Menu } from "lucide-react";

/** A settings page: back to the Settings list on the left, the drawer on the right. */
export function SettingsPage({ title, onBack, onMenu, children }: { title: string; onBack: () => void; onMenu: () => void; children: ReactNode }) {
  return (
    <>
      <header className="topbar">
        <button className="ib" aria-label="Back to settings" onClick={onBack}><ChevronLeft size={22} strokeWidth={1.5} /></button>
        <span className="chat-title">{title}</span>
        <button className="ib" aria-label="Open menu" onClick={onMenu}><Menu size={22} strokeWidth={1.5} /></button>
      </header>
      <main className="scroll"><div className="empty" style={{ paddingTop: 4, gap: 16 }}>{children}</div></main>
    </>
  );
}

/** A titled block: a heading, a bordered group of rows, and an optional note underneath. */
export function Group({ title, note, children }: { title?: string; note?: string; children: ReactNode }) {
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {title && <h2 className="eyebrow">{title}</h2>}
      <div className="settings-group">{children}</div>
      {note && <p className="settings-note">{note}</p>}
    </section>
  );
}

/** A row that opens another page. */
export function NavRow({ title, hint, icon, onClick }: { title: string; hint?: string; icon?: ReactNode; onClick: () => void }) {
  return (
    <button className="settings-row" onClick={onClick}>
      {icon && <span className="ico" aria-hidden>{icon}</span>}
      <span className="grow"><span className="t">{title}</span>{hint && <small>{hint}</small>}</span>
      <ChevronRight className="chev" size={18} strokeWidth={1.5} aria-hidden />
    </button>
  );
}

/** A row with an on/off switch. */
export function ToggleRow({ title, hint, checked, onChange, disabled }: { title: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className="settings-row">
      <span className="grow"><span className="t">{title}</span>{hint && <small>{hint}</small>}</span>
      <button className="toggle" role="switch" aria-checked={checked} aria-label={title} disabled={disabled} onClick={() => onChange(!checked)} />
    </div>
  );
}

/** A row holding a small set of choices. */
export function ChoiceRow<T extends string>({ title, hint, value, options, onChange }: {
  title: string; hint?: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void;
}) {
  return (
    <div className="settings-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
      <span className="t">{title}</span>
      {hint && <small>{hint}</small>}
      <div className="seg" role="radiogroup" aria-label={title}>
        {options.map(o => <button key={o.value} role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}>{o.label}</button>)}
      </div>
    </div>
  );
}

/** A labelled text field inside the group. Uncontrolled: saved when the field is left. */
export function TextRow({ title, hint, defaultValue, placeholder, multiline, onSave, ariaLabel }: {
  title: string; hint?: string; defaultValue: string; placeholder?: string; multiline?: boolean; onSave: (v: string) => void; ariaLabel?: string;
}) {
  return (
    <div className="settings-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
      <span className="t">{title}</span>
      {hint && <small>{hint}</small>}
      {multiline
        ? <textarea className="field" rows={4} defaultValue={defaultValue} placeholder={placeholder} aria-label={ariaLabel ?? title} onBlur={e => onSave(e.target.value)} />
        : <input className="field" defaultValue={defaultValue} placeholder={placeholder} aria-label={ariaLabel ?? title} autoCapitalize="off" autoCorrect="off" spellCheck={false} onBlur={e => onSave(e.target.value)} />}
    </div>
  );
}

/** A button that needs a second tap. Used for everything that cannot be undone. */
export function ConfirmButton({ label, confirmLabel, run, wide }: { label: string; confirmLabel: string; run: () => void | Promise<void>; wide?: boolean }) {
  const [sure, setSure] = useState(false);
  return <button className="btn" style={{ height: 40, ...(wide ? { width: "100%" } : {}), color: sure ? "var(--ink)" : "var(--danger)", borderColor: sure ? "var(--ink)" : "var(--line)" }}
    onClick={async () => { if (!sure) return setSure(true); await run(); setSure(false); }}>{sure ? confirmLabel : label}</button>;
}

/** A plain row showing a value (no control). */
export function StatRow({ label, value }: { label: string; value: ReactNode }) {
  return <div className="settings-stat"><span className="muted">{label}</span><span>{value}</span></div>;
}
