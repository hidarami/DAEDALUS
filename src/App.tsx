import { useState } from "react";
import { Drawer, type View } from "./components/Drawer";
import { ModelSheet } from "./components/ModelSheet";
import { ChatScreen } from "./screens/ChatScreen";
import { PlaceholderScreen } from "./screens/PlaceholderScreen";
import { DEFAULT_MODEL, type ModelDef, type Thinking } from "./providers/registry";

const COPY: Record<Exclude<View, "chat">, [string, string]> = {
  projects: ["Projects", "Keep the files, chats and instructions for one subject together."],
  library: ["Library", "Every document, saved chat, pinned message and artifact in one place."],
  artifacts: ["Artifacts", "Reviewers, spreadsheets, slides and diagrams the AI has made for you."],
  settings: ["Settings", "Provider keys, memory, custom instructions and usage."],
};

export default function App() {
  const [view, setView] = useState<View>("chat");
  const [drawer, setDrawer] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [temporary, setTemporary] = useState(false);
  const [model, setModel] = useState<ModelDef>(DEFAULT_MODEL);
  const [thinking, setThinking] = useState<Thinking>(DEFAULT_MODEL.default);
  const pickModel = (m: ModelDef) => { setModel(m); setThinking(m.default); };
  const openMenu = () => setDrawer(true);
  const toKeys = () => { setSheet(false); setView("settings"); };

  return (
    <div className="app">
      {view === "chat"
        ? <ChatScreen model={model} thinking={thinking} temporary={temporary} hasKey={false} onMenu={openMenu} onModel={() => setSheet(true)} onKeys={toKeys} />
        : <PlaceholderScreen title={COPY[view][0]} body={COPY[view][1]} onMenu={openMenu} />}
      {drawer && <Drawer view={view} temporary={temporary} onTemporary={setTemporary} onGo={setView} onNewChat={() => setView("chat")} onClose={() => setDrawer(false)} />}
      {sheet && <ModelSheet model={model} thinking={thinking} onModel={pickModel} onThinking={setThinking} onKeys={toKeys} onClose={() => setSheet(false)} />}
    </div>
  );
}
