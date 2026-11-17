import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../../data/db";
import { clearMemories } from "../../memory/store";
import { deleteAllChats, deleteAllDocuments, eraseEverything } from "../../settings/reset";
import { useFlag } from "../../settings/prefs";
import { ConfirmButton, Group, SettingsPage, StatRow, ToggleRow } from "./parts";

export function PrivacyPage({ onBack, onMenu, onDataWiped }: { onBack: () => void; onMenu: () => void; onDataWiped: () => void }) {
  const [saveChats, setSaveChats] = useFlag("saveChats");
  const counts = useLiveQuery(async () => ({
    chats: await db.chats.count(), messages: await db.messages.count(), docs: await db.docs.count(),
    pages: await db.pages.count(), artifacts: await db.artifacts.count(), memories: await db.memories.count(),
  }), []) ?? null;
  return (
    <SettingsPage title="Privacy" onBack={onBack} onMenu={onMenu}>
      <Group title="Saving chats" note="With this off, every new chat starts as a temporary chat: nothing is written to history or memory and it disappears when you leave it. The ghost icon still lets you switch a single chat.">
        <ToggleRow title="Save new chats by default" checked={saveChats} onChange={setSaveChats} />
      </Group>

      <Group title="Stored on this device" note="These live in the app's private storage. Nothing is uploaded to a server of ours.">
        {counts ? <>
          <StatRow label="Chats" value={counts.chats} />
          <StatRow label="Messages" value={counts.messages} />
          <StatRow label="Documents and pages" value={`${counts.docs} · ${counts.pages} pages`} />
          <StatRow label="Artifacts" value={counts.artifacts} />
          <StatRow label="Memories" value={counts.memories} />
        </> : <StatRow label="Counting…" value="" />}
      </Group>

      <Group title="What leaves the device" note="When you send a message, the conversation, any attached text and — if you turned it on — memory are sent to the AI provider you chose. Web searches send the query to Tavily. API keys are only sent to their own provider.">
        <div className="settings-row"><span className="muted">Nothing else is sent anywhere.</span></div>
      </Group>

      <Group title="Delete" note="Deleting can't be undone. Tap a button twice to confirm.">
        <div className="settings-row" style={{ flexDirection: "column", alignItems: "stretch" }}>
          <ConfirmButton wide label="Delete all chats" confirmLabel="Tap again to delete" run={async () => { await deleteAllChats(); onDataWiped(); }} />
          <ConfirmButton wide label="Delete all documents" confirmLabel="Tap again to delete" run={async () => { await deleteAllDocuments(); onDataWiped(); }} />
          <ConfirmButton wide label="Clear all memories" confirmLabel="Tap again to clear" run={() => clearMemories()} />
        </div>
      </Group>

      <Group title="Erase everything" note="Chats, documents, photos, artifacts, memories, saved answers, settings and API keys are removed from this phone. The app restarts fresh.">
        <div className="settings-row" style={{ justifyContent: "flex-start" }}>
          <ConfirmButton label="Erase everything" confirmLabel="Tap again to erase everything" run={async () => {
            await eraseEverything();
            onDataWiped();
            window.location.reload();
          }} />
        </div>
      </Group>
    </SettingsPage>
  );
}
