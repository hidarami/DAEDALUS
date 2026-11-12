import type { DocRef } from "../providers/chat";
const OPTIONS: { label: string; note: string; prompt: string | null }[] = [
  { label: "Transcript", note: "Clean text of every page. No AI, no cost.", prompt: null },
  { label: "Comprehensive reviewer", note: "Every section, with key terms and a check-yourself quiz.", prompt: "Create a comprehensive reviewer from the attached document as a document artifact. Cover every section in order. Keep headings, key terms with definitions, formulas, examples and any lists or tables. Finish with a 'Check yourself' section of 8 questions with answers. Cite pages like (p. 3)." },
  { label: "Quick reviewer", note: "One page: terms, main ideas, formulas.", prompt: "Create a one-page quick reviewer from the attached document as a document artifact: key terms, main ideas and formulas only, under 400 words. Cite pages like (p. 3)." },
  { label: "Simplified version", note: "Plain language, same order, nothing left out.", prompt: "Rewrite the attached document as a simplified textbook version in a document artifact: plain language for a student, same order and headings, no facts removed, and difficult terms explained the first time they appear." },
  { label: "Practice exam", note: "15 multiple-choice questions with explanations.", prompt: "Create a practice exam from the attached document as a quiz artifact: 15 multiple-choice questions mixing recall and application, each with four options and a one-sentence explanation that cites the page." },
  { label: "Flashcards", note: "About 25 cards, one fact each.", prompt: "Create flashcards from the attached document as a flashcards artifact: 25 cards, one fact per card, short answers." },
  { label: "Slides", note: "About 10 slides with speaker notes.", prompt: "Create a slide presentation from the attached document as a presentation artifact: about 10 slides starting with a title slide, using bullets, a stats slide only for numbers that appear in the document, and speaker notes on each content slide. Keep text short." },
  { label: "Summary and explanation", note: "A short summary, then the hard ideas explained.", prompt: "Summarize the attached document and explain its hardest ideas in plain language as a document artifact: a short summary, then a section for each difficult concept with an everyday example. Cite pages like (p. 3)." },
];
export function CreateSheet({ doc, onPick, onClose }: { doc: DocRef; onPick: (prompt: string | null, doc: DocRef) => void; onClose: () => void }) {
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <section className="sheet" aria-label="Create from this document"><div className="grab" /><p className="eyebrow" style={{ marginBottom: 8 }}>Create from this document</p>
        {doc.pages === 0 ? <p className="muted">Transcribe at least one page first.</p> : <div className="list">{OPTIONS.map(o => (
          <button key={o.label} className="card-row" style={{ width: "100%", textAlign: "left" }} onClick={() => onPick(o.prompt, doc)}>
            <span className="grow"><span style={{ fontWeight: 500 }}>{o.label}</span><small>{o.note}</small></span></button>))}</div>}
        <p className="muted" style={{ fontSize: 12, marginTop: 12 }}>Options other than Transcript open a chat with this document attached. You choose when to send.</p>
      </section>
    </>
  );
}
