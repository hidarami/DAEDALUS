import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Drawer, type View } from "./components/Drawer";
import { ModelSheet } from "./components/ModelSheet";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { ChatScreen } from "./screens/ChatScreen";
import { SettingsScreen } from "./screens/SettingsScreen";
import { LibraryScreen } from "./screens/LibraryScreen";
import { BatchScreen } from "./screens/BatchScreen";
import { ReaderScreen } from "./screens/ReaderScreen";
import { ProjectsScreen } from "./screens/ProjectsScreen";
import { ProjectScreen } from "./screens/ProjectScreen";
import { ArtifactsScreen } from "./screens/ArtifactsScreen";
import { ArtifactScreen } from "./screens/ArtifactScreen";
import { useChat } from "./chat/useChat";
import { getKey } from "./providers/keys";
import { createTranscript } from "./artifacts/store";
import { toggleProjectDoc } from "./projects/store";
import { db, uid, deleteDoc } from "./data/db";
import type { DocRef } from "./providers/chat";
import { PROVIDERS, allModels, firstUsableModel, type ModelDef, type Thinking } from "./providers/registry";
import { getFlag, getPref, displayName } from "./settings/prefs";
import { searchKeyInfo } from "./search/key";

type DocRoute = { screen: "batch" | "reader"; docId: string; back?: { projectId: string } };

/** The model to start on: the one saved in Settings if its provider has a key, otherwise the first usable one. */
const initialModel = (): ModelDef => {
  const saved = allModels().find(m => m.id === getPref("defaultModel"));
  return saved && getKey(saved.provider) ? saved : firstUsableModel(p => !!getKey(p));
};

export default function App() {
  const [view, setView] = useState<View>("chat");
  const [route, setRoute] = useState<DocRoute | null>(null);
  const [projId, setProjId] = useState<string | null>(null);
  const [seed, setSeed] = useState<{ docs: DocRef[]; text: string } | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [art, setArt] = useState<{ id: string; from: View } | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [temporary, setTemporary] = useState(false);
  const [model, setModel] = useState<ModelDef>(initialModel);
  const [thinking, setThinking] = useState<Thinking>(() => {
    const saved = getPref("defaultThinking") as Thinking;
    return model.thinking.includes(saved) ? saved : model.default;
  });
  const [keyTick, setKeyTick] = useState(0);
  const [, setUsageTick] = useState(0);
  const hasKey = !!getKey(model.provider) && keyTick >= 0;
  const [search, setSearch] = useState(() => getFlag("searchDefault"));
  const chat = useChat(model, thinking, temporary, search, () => setUsageTick(t => t + 1));
  const chatRow = useLiveQuery(() => (chat.chatId ? db.chats.get(chat.chatId) : undefined), [chat.chatId]);
  const [toast, setToast] = useState<string | null>(null);
  const flash = (m: string) => { setToast(m); window.setTimeout(() => setToast(null), 1800); };
  const title = temporary ? "Temporary chat" : chat.msgs.length ? chatRow?.title ?? "New chat" : "New chat";
  /** A temporary chat is gone the moment you leave it. */
  const leaveTemp = () => { if (temporary) { chat.reset(); setTemporary(false); } };
  const project = useLiveQuery(() => (chat.projectId ? db.projects.get(chat.projectId) : undefined), [chat.projectId]);
  const pickModel = (m: ModelDef) => { setModel(m); setThinking(m.default); };
  const openMenu = () => setDrawer(true);
  const toKeys = () => { setSheet(false); setView("settings"); };
  /** A new chat respects "save new chats by default" from Settings › Privacy. */
  const startNewChat = (project: string | null = null) => { chat.reset(project); setTemporary(!getFlag("saveChats")); setFocus(null); setView("chat"); };
  /** After data is deleted in Settings: drop the in-memory chat so nothing deleted is still on screen. */
  const wipe = () => { chat.reset(); setTemporary(false); setRoute(null); setArt(null); setProjId(null); flash("Deleted. The rest of your data is untouched."); };

  const openChat = async (id: string, msgId?: string) => { setTemporary(false); await chat.open(id); setFocus(msgId ?? null); setView("chat"); };
  const openArtifact = (id: string, from: View) => { setArt({ id, from }); setView("artifacts"); };
  const openDoc = (docId: string, hasText: boolean, projectId?: string) => { setRoute({ screen: hasText ? "reader" : "batch", docId, back: projectId ? { projectId } : undefined }); setView("library"); };
  /** Leave the document screens: back to the project we came from, or to the Library list. */
  const leaveDoc = (r: DocRoute) => { setRoute(null); if (r.back) { setProjId(r.back.projectId); setView("projects"); } };
  const newDoc = async (forProject?: string) => {
    const id = uid(), now = Date.now(); await db.docs.add({ id, title: "Untitled document", createdAt: now, updatedAt: now });
    if (forProject) await toggleProjectDoc(forProject, id);
    setRoute({ screen: "batch", docId: id, back: forProject ? { projectId: forProject } : undefined }); setView("library");
  };

  let body;
  if (view === "chat") body = <ChatScreen title={title} name={temporary ? "" : displayName()} chatRow={chatRow} onGhost={() => { if (!chat.msgs.length) setTemporary(!temporary); }} onAdopt={async () => { await chat.adopt(); setTemporary(false); flash("Moved to your chats"); }}
    onDiscard={() => { chat.reset(); setTemporary(false); }} onToast={flash} onDeleted={id => { if (id === chat.chatId) chat.reset(); }} onMoved={id => { if (id === chat.chatId) void chat.open(id); }} onOpenChat={id => openChat(id)} projectName={project?.name} focusMsg={focus} onFocused={() => setFocus(null)} search={search} onSearch={setSearch} searchReady={!!searchKeyInfo().key && keyTick >= 0}
    seed={seed} onSeedUsed={() => setSeed(null)} onOpenArtifact={id => openArtifact(id, "chat")} model={model} thinking={thinking} temporary={temporary} hasKey={hasKey} {...chat} onMenu={openMenu} onModel={() => setSheet(true)} onKeys={toKeys} />;
  else if (view === "settings") body = <SettingsScreen onMenu={openMenu} onDataWiped={wipe} onKeyChange={(pid: string) => { setKeyTick(t => t + 1); if (!getKey(model.provider) && getKey(pid)) { const m = PROVIDERS.find(x => x.id === pid)?.models[0]; if (m) pickModel(m); } }} />;
  else if (view === "library") {
    if (route?.screen === "batch") body = <BatchScreen docId={route.docId} onRead={() => setRoute({ ...route, screen: "reader" })}
      onBack={async () => { if (!(await db.pages.where("docId").equals(route.docId).count())) await deleteDoc(route.docId); leaveDoc(route); }} />;
    else if (route?.screen === "reader") body = <ReaderScreen docId={route.docId} onBack={() => leaveDoc(route)} onBatch={() => setRoute({ ...route, screen: "batch" })}
      onTransform={async (prompt, d) => {
        if (prompt === null) { const id = await createTranscript(d.id); if (id) openArtifact(id, "library"); }
        else { startNewChat(route.back?.projectId ?? null); setSeed({ docs: [d], text: prompt }); }
      }} />;
    else body = <LibraryScreen onMenu={openMenu} onNew={() => newDoc()} onOpenDoc={(d, has) => openDoc(d.id, has)} onOpenChat={openChat} onOpenArtifact={id => openArtifact(id, "library")} />;
  } else if (view === "projects") {
    body = projId
      ? <ProjectScreen onMenu={openMenu} id={projId} onBack={() => setProjId(null)} onNewChat={() => startNewChat(projId)} onOpenChat={openChat}
          onOpenArtifact={id => openArtifact(id, "projects")} onNewDoc={() => newDoc(projId)} onOpenDoc={id => openDoc(id, true, projId)} />
      : <ProjectsScreen onMenu={openMenu} onOpen={setProjId} />;
  } else {
    body = art ? <ArtifactScreen id={art.id} model={model} thinking={thinking} onUsage={() => setUsageTick(t => t + 1)} onBack={() => { setView(art.from); setArt(null); }} />
      : <ArtifactsScreen onMenu={openMenu} onOpen={id => setArt({ id, from: "artifacts" })} />;
  }

  return (
    <div className="app">
      <ErrorBoundary key={`${view}-${route?.screen}-${art?.id}-${projId}`}>{body}</ErrorBoundary>
      {drawer && <Drawer view={view} activeId={chat.chatId}
        onGo={v => { if (v !== "chat") leaveTemp(); setRoute(null); setArt(null); if (v === "projects") setProjId(null); setView(v); }}
        onNewChat={() => startNewChat()} onOpenChat={id => openChat(id)} onToast={flash}
        onDeleted={id => { if (id === chat.chatId) chat.reset(); }} onMoved={id => { if (id === chat.chatId) void chat.open(id); }} onClose={() => setDrawer(false)} />}
      {sheet && <ModelSheet model={model} thinking={thinking} onModel={pickModel} onThinking={setThinking} onKeys={toKeys} onClose={() => setSheet(false)} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
