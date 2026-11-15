import { FileText, Image, Camera } from "lucide-react";
export function AttachSheet({ onDocs, onPhotos, onCamera, onClose, vision, model }: { onDocs: () => void; onPhotos: () => void; onCamera: () => void; onClose: () => void; vision: boolean; model: string }) {
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <section className="sheet" aria-label="Attach"><div className="grab" /><p className="eyebrow" style={{ marginBottom: 8 }}>Attach</p>
        <div className="list">
          <button className="card-row" style={{ width: "100%", textAlign: "left" }} onClick={onDocs}><FileText size={20} strokeWidth={1.5} aria-hidden /><span className="grow"><span style={{ fontWeight: 500 }}>Documents</span><small>From your Library</small></span></button>
          <button className="card-row" style={{ width: "100%", textAlign: "left" }} onClick={onPhotos}><Image size={20} strokeWidth={1.5} aria-hidden /><span className="grow"><span style={{ fontWeight: 500 }}>Photos</span><small>{vision ? "The AI looks at them" : `${model} can't see photos. Pick a model that can.`}</small></span></button>
          <button className="card-row" style={{ width: "100%", textAlign: "left" }} onClick={onCamera}><Camera size={20} strokeWidth={1.5} aria-hidden /><span className="grow"><span style={{ fontWeight: 500 }}>Take a photo</span><small>Use the camera</small></span></button>
        </div></section>
    </>
  );
}
