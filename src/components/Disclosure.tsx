import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

/** A collapsed section that shows only its summary until tapped. Works uncontrolled, or controlled for accordions. */
export function Disclosure({ label, hint, children, defaultOpen = false, className = "", open: controlledOpen, onOpenChange }: {
  label: ReactNode; hint?: ReactNode; children: ReactNode; defaultOpen?: boolean; className?: string;
  open?: boolean; onOpenChange?: (open: boolean) => void;
}) {
  const [internal, setInternal] = useState(defaultOpen), id = useId();
  const open = controlledOpen ?? internal;
  const toggle = () => { const next = !open; if (controlledOpen === undefined) setInternal(next); onOpenChange?.(next); };
  return (
    <div className={"disclosure" + (className ? " " + className : "")}>
      <button type="button" className="disclosure-head" aria-expanded={open} aria-controls={id} onClick={toggle}>
        <span className="grow ellip disclosure-label">{label}{hint && <small className="muted">{hint}</small>}</span>
        <ChevronDown size={16} strokeWidth={1.5} className={"disclosure-chev" + (open ? " open" : "")} aria-hidden />
      </button>
      {open && <div className="disclosure-body" id={id}>{children}</div>}
    </div>
  );
}
