import { Menu } from "lucide-react";
export function PlaceholderScreen({ title, body, onMenu }: { title: string; body: string; onMenu: () => void }) {
  return (
    <>
      <header className="topbar"><button className="ib" aria-label="Open menu" onClick={onMenu}><Menu size={22} strokeWidth={1.5} /></button></header>
      <main className="scroll"><div className="empty"><h1 className="h1">{title}</h1><p className="serif muted">{body}</p><p className="muted" style={{ fontSize: 13 }}>Not built yet. This screen is part of a later stage.</p></div></main>
    </>
  );
}
