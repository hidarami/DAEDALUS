import { useChoice } from "../../settings/prefs";
import { ChoiceRow, Group, SettingsPage } from "./parts";

export function ColorModePage({ onBack, onMenu }: { onBack: () => void; onMenu: () => void }) {
  const [mode, setMode] = useChoice("colorMode", ["light", "dark", "system"] as const);
  return (
    <SettingsPage title="Color mode" onBack={onBack} onMenu={onMenu}>
      <Group note="System follows the phone's own light/dark switch, including when it changes while the app is open.">
        <ChoiceRow title="Color mode" value={mode} onChange={setMode} options={[
          { value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "system", label: "System" },
        ]} />
      </Group>

      <div className="settings-group" style={{ padding: 16, display: "flex", gap: 12 }}>
        <div style={{ flex: 1, borderRadius: 10, overflow: "hidden", border: "1px solid var(--line)" }}>
          <div style={{ height: 54, background: "#F0EEE6", display: "grid", placeItems: "center", color: "#141413", fontSize: 12 }}>Light</div>
        </div>
        <div style={{ flex: 1, borderRadius: 10, overflow: "hidden", border: "1px solid var(--line)" }}>
          <div style={{ height: 54, background: "#171614", display: "grid", placeItems: "center", color: "#F1EFE7", fontSize: 12 }}>Dark</div>
        </div>
      </div>

      <p className="settings-note">Dark mode keeps the same warm palette rather than turning the app cold blue. Text and backgrounds stay readable in both modes.</p>
    </SettingsPage>
  );
}

export function FontPage({ onBack, onMenu }: { onBack: () => void; onMenu: () => void }) {
  const [scale, setScale] = useChoice("fontScale", ["sm", "md", "lg"] as const);
  const [answerFont, setAnswerFont] = useChoice("answerFont", ["serif", "sans"] as const);
  return (
    <SettingsPage title="Font style" onBack={onBack} onMenu={onMenu}>
      <Group title="Size" note="Applies to the whole app: headings, messages, buttons and the sidebar.">
        <ChoiceRow title="Text size" value={scale} onChange={setScale} options={[
          { value: "sm", label: "Small" }, { value: "md", label: "Default" }, { value: "lg", label: "Large" },
        ]} />
      </Group>

      <Group title="Answers" note="Newsreader (serif) is the app's reading font and what answers use by default. Inter (sans) is the interface font.">
        <ChoiceRow title="Typeface of answers" value={answerFont} onChange={setAnswerFont} options={[
          { value: "serif", label: "Serif" }, { value: "sans", label: "Sans" },
        ]} />
      </Group>

      <Group title="Preview">
        <div className="settings-row" style={{ flexDirection: "column", alignItems: "stretch" }}>
          <p className="md serif" style={{ margin: 0 }}>The mitochondrion is the part of the cell that makes energy. It has its own DNA, which is inherited from your mother.</p>
          <p className="settings-note" style={{ marginTop: 8 }}>Headings and documents keep the app's serif face either way.</p>
        </div>
      </Group>
    </SettingsPage>
  );
}
