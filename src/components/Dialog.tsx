import { useEffect, useRef, type ReactNode } from "react";

/** Dialogs stack (a folder dialog can open above a chat dialog): only the top one answers Escape. */
const stack: object[] = [];

/** One modal shell: blurred backdrop, solid white panel, monochrome chrome. */
export function Dialog({ title, children, onClose, layer = false }: {
  title: string; children: ReactNode; onClose: () => void; layer?: boolean;
}) {
  const token = useRef<object>({});
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const me = token.current;
    stack.push(me);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || stack[stack.length - 1] !== me) return;
      e.preventDefault();
      closeRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); const i = stack.lastIndexOf(me); if (i >= 0) stack.splice(i, 1); };
  }, []);
  return (
    <>
      <div className="scrim" style={{ zIndex: layer ? 43 : 40 }} onClick={onClose} />
      <div className="dialog-wrap" style={{ zIndex: layer ? 44 : 41 }}>
        <section className="dialog" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
          <h2 className="dlg-title">{title}</h2>
          {children}
        </section>
      </div>
    </>
  );
}
