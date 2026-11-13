import { useState } from "react";
import { Drawer, type View } from "./components/Drawer";
import { ModelSheet } from "./components/ModelSheet";
import { ChatScreen } from "./screens/ChatScreen";
import { SettingsScreen } from "./screens/SettingsScreen";
import { useChat } from "./chat/useChat";
import { getKey } from "./providers/keys";
import { LibraryScreen } from "./screens/LibraryScreen";
import { BatchScreen } from "./screens/BatchScreen";
import { ReaderScreen } from "./screens/ReaderScreen";
import { db, uid } from "./data/db";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { ArtifactsScreen } from "./screens/ArtifactsScreen";
import { ArtifactScreen } from "./screens/ArtifactScreen";
import { createTranscript } from "./artifacts/store";
import { PlaceholderScreen } from "./screens/PlaceholderScreen";
import { PROVIDERS, firstUsableModel, type ModelDef, type Thinking } from "./providers/registry";

const COPY: Record<Exclude<View, "chat" | "settings" | "library" | "artifacts">, [string, string]> = {
  projects: ["Projects", "Keep the files, chats and instructions for one subject together."],
};

export default function App() {
  const [view, setView] = useState<View>("chat");
  const [route, setRoute] = useState<{ screen: "batch" | "reader"; docId: string } | null>(null);
  const [seed, setSeed] = useState<{ docs: import("./providers/chat").DocRef[]; text: string } | null>(null);
  const [art, setArt] = useState<{ id: string; from: View } | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [temporary, setTemporary] = useState(false);
  const [model, setModel] = useState<ModelDef>(() => firstUsableModel(p => !!getKey(p)));
  const [thinking, setThinking] = useState<Thinking>(model.default);
  const [keyTick, setKeyTick] = useState(0);
  const [, setUsageTick] = useState(0);
  const hasKey = !!getKey(model.provider) && keyTick >= 0;
  const [search, setSearchState] = useState(() => { try { return localStorage.getItem("ws.search") === "1"; } catch { return false; } });
  const setSearch = (v: boolean) => { setSearchState(v); try { localStorage.setItem("ws.search", v ? "1" : "0"); } catch { /* ignore */ } };
  const chat = useChat(model, thinking, temporary, search, () => setUsageTick(t => t + 1));
  const pickModel = (m: ModelDef) => { setModel(m); setThinking(m.default); };
  const openMenu = () => setDrawer(true);
  const toKeys = () => { setSheet(false); setView("settings"); };

  return (
    <div className="app">
      <ErrorBoundary key={`${view}-${route?.screen}-${art?.id}`}>
      {view === "chat"
        ? <ChatScreen search={search} onSearch={setSearch} searchReady={!!getKey("tavily") && keyTick >= 0} seed={seed} onSeedUsed={() => setSeed(null)} onOpenArtifact={id => { setArt({ id, from: "chat" }); setView("artifacts"); }} model={model} thinking={thinking} temporary={temporary} hasKey={hasKey} {...chat} onMenu={openMenu} onModel={() => setSheet(true)} onKeys={toKeys} />
        : view === "settings"
          ? <SettingsScreen onMenu={openMenu} onKeyChange={(pid: string) => { setKeyTick(t => t + 1); if (!getKey(model.provider) && getKey(pid)) { const m = PROVIDERS.find(x => x.id === pid)?.models[0]; if (m) pickModel(m); } }} />
          : view === "library"
          ? route?.screen === "batch"
            ? <BatchScreen docId={route.docId} onBack={async () => { if (!(await db.pages.where("docId").equals(route.docId).count())) await db.docs.delete(route.docId); setRoute(null); }} onRead={() => setRoute({ screen: "reader", docId: route.docId })} />
            : route?.screen === "reader"
              ? <ReaderScreen docId={route.docId} onBack={() => setRoute(null)} onBatch={() => setRoute({ screen: "batch", docId: route.docId })}
                onTransform={async (prompt, d) => {
                  if (prompt === null) { const id = await createTranscript(d.id); if (id) { setArt({ id, from: "library" }); setView("artifacts"); } }
                  else { chat.reset(); setTemporary(false); setSeed({ docs: [d], text: prompt }); setView("chat"); }
                }} />
              : <LibraryScreen onMenu={openMenu}
                  onNew={async () => { const id = uid(), now = Date.now(); await db.docs.add({ id, title: "Untitled document", createdAt: now, updatedAt: now }); setRoute({ screen: "batch", docId: id }); }}
                  onOpen={(d, hasText) => setRoute({ screen: hasText ? "reader" : "batch", docId: d.id })} />
          : view === "artifacts"
          ? art ? <ArtifactScreen id={art.id} model={model} thinking={thinking} onUsage={() => setUsageTick(t => t + 1)} onBack={() => { setView(art.from); setArt(null); }} />
            : <ArtifactsScreen onMenu={openMenu} onOpen={id => setArt({ id, from: "artifacts" })} />
          : <PlaceholderScreen title={COPY[view][0]} body={COPY[view][1]} onMenu={openMenu} />}
      </ErrorBoundary>
      {drawer && <Drawer view={view} temporary={temporary} activeId={chat.chatId} onTemporary={v => { chat.reset(); setTemporary(v); }} onGo={v => { setRoute(null); setArt(null); setView(v); }}
        onNewChat={() => { chat.reset(); setView("chat"); }} onOpenChat={async id => { setTemporary(false); await chat.open(id); setView("chat"); }}
        onDeleted={id => { if (id === chat.chatId) chat.reset(); }} onClose={() => setDrawer(false)} />}
      {sheet && <ModelSheet model={model} thinking={thinking} onModel={pickModel} onThinking={setThinking} onKeys={toKeys} onClose={() => setSheet(false)} />}
    </div>
  );
}
