import { useChoice, useFlag } from "../../settings/prefs";
import { ChoiceRow, Group, SettingsPage, ToggleRow } from "./parts";

export function SharingPage({ onBack, onMenu }: { onBack: () => void; onMenu: () => void }) {
  const [format, setFormat] = useChoice("shareFormat", ["md", "txt"] as const);
  const [sources, setSources] = useFlag("shareSources");
  return (
    <SettingsPage title="Sharing" onBack={onBack} onMenu={onMenu}>
      <Group title="Sharing a chat" note="Sharing opens Android's own share sheet with a file. Pick where it goes: Files, Drive, email, another app.">
        <ChoiceRow title="File format" value={format} onChange={setFormat} options={[
          { value: "md", label: "Markdown" }, { value: "txt", label: "Plain text" },
        ]} />
        <ToggleRow title="Include sources" hint="Add the numbered web sources under each answer that used one." checked={sources} onChange={setSources} />
      </Group>

      <Group title="Exports" note="Documents, spreadsheets, presentations and artifacts keep their own formats: .docx, .md, .xlsx, .csv, .pptx, .png, .svg, .json and .html. Export opens the same share sheet.">
        <div className="settings-row"><span className="muted">Formats are chosen when you export, not here.</span></div>
      </Group>

      <p className="settings-note">Sharing only sends the file you choose. Nothing is posted anywhere automatically.</p>
    </SettingsPage>
  );
}
