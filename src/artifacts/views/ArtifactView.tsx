import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { validate, type Kind } from "../types";
import { Diagram } from "./Diagram";
import { Flashcards, Quiz } from "./Study";

export function ArtifactView({ kind, content, onFix }: { kind: Kind; content: string; onFix: () => void }) {
  const bad = validate(kind, content);
  if (bad) return <div className="notice" role="alert"><div><strong>This {kind} can't be shown</strong><span className="muted">{bad}</span><div style={{ marginTop: 8 }}><button className="btn" style={{ height: 36 }} onClick={onFix}>Open Edit</button></div></div></div>;
  switch (kind) {
    case "document": return <article className="paper"><div className="md serif"><Markdown remarkPlugins={[remarkGfm]}>{content}</Markdown></div></article>;
    case "flashcards": return <Flashcards key={content} content={content} />;
    case "quiz": return <Quiz key={content} content={content} />;
    case "diagram": return <Diagram content={content} />;
    case "html": return <iframe className="frame" title="Interactive app" sandbox="allow-scripts" srcDoc={content} />;
  }
}
