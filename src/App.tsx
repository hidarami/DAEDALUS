import { useState } from "react";
import { Drawer, type View } from "./components/Drawer";
import { ModelSheet } from "./components/ModelSheet";
import { ChatScreen } from "./screens/ChatScreen";
import { SettingsScreen } from "./screens/SettingsScreen";
import { useChat } from "./chat/useChat";
import { getKey } from "./providers/keys";
import { PlaceholderScreen } from "./screens/PlaceholderScreen";
import { DEFAULT_MODEL, type ModelDef, type Thinking } from "./providers/registry";

const COPY: Record<Exclude<View, "chat" | "settings">, [string, string]> = {
  projects: ["Projects", "Keep the files, chats and instructions for one subject together."],
  library: ["Library", "Every document, saved chat, pinned message and artifact in one place."],
  artifacts: ["Artifacts", "Reviewers, spreadsheets, slides and diagrams the AI has made for you."],
};

export default function App() {
  const [view, setView] = useState<View>("chat");
  const [drawer, setDrawer] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [temporary, setTemporary] = useState(false);
  const [model, setModel] = useState<ModelDef>(DEFAULT_MODEL);
  const [thinking, setThinking] = useState<Thinking>(DEFAULT_MODEL.default);
  const [keyTick, setKeyTick] = useState(0);
  const [, setUsageTick] = useState(0);
  const hasKey = !!getKey(model.provider) && keyTick >= 0;
  const chat = useChat(model, thinking, temporary, () => setUsageTick(t => t + 1));
  const pickModel = (m: ModelDef) => { setModel(m); setThinking(m.default); };
  const openMenu = () => setDrawer(true);
  const toKeys = () => { setSheet(false); setView("settings"); };

  return (
    <div className="app">
      {view === "chat"
        ? <ChatScreen model={model} thinking={thinking} temporary={temporary} hasKey={hasKey} {...chat} onMenu={openMenu} onModel={() => setSheet(true)} onKeys={toKeys} />
        : view === "settings"
          ? <SettingsScreen onMenu={openMenu} onKeyChange={() => setKeyTick(t => t + 1)} />
          : <PlaceholderScreen title={COPY[view][0]} body={COPY[view][1]} onMenu={openMenu} />}
      {drawer && <Drawer view={view} temporary={temporary} activeId={chat.chatId} onTemporary={v => { chat.reset(); setTemporary(v); }} onGo={setView}
        onNewChat={() => { chat.reset(); setView("chat"); }} onOpenChat={async id => { setTemporary(false); await chat.open(id); setView("chat"); }}
        onDeleted={id => { if (id === chat.chatId) chat.reset(); }} onClose={() => setDrawer(false)} />}
      {sheet && <ModelSheet model={model} thinking={thinking} onModel={pickModel} onThinking={setThinking} onKeys={toKeys} onClose={() => setSheet(false)} />}
    </div>
  );
}
