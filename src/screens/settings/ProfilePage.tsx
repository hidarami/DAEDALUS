import { setPref, useSetting } from "../../settings/prefs";
import { ConfirmButton, Group, SettingsPage, TextRow } from "./parts";

const clean = (v: string, max: number) => v.replace(/\s+/g, " ").trim().slice(0, max);

export function ProfilePage({ onBack, onMenu }: { onBack: () => void; onMenu: () => void }) {
  const [name] = useSetting("profileName"), [focus] = useSetting("profileFocus");
  const initial = (name.trim()[0] ?? "D").toUpperCase();
  return (
    <SettingsPage title="Profile" onBack={onBack} onMenu={onMenu}>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <span aria-hidden className="serif" style={{ width: 56, height: 56, borderRadius: "50%", display: "grid", placeItems: "center", background: "var(--sunken)", fontSize: 26, fontWeight: 500 }}>{initial}</span>
        <div>
          <p style={{ fontWeight: 500 }}>{name.trim() || "No name yet"}</p>
          <p className="settings-note">{focus.trim() ? `Studying ${focus.trim()}` : "Add what you're studying to get better answers."}</p>
        </div>
      </div>

      <Group title="About you" note="Your name is used in the greeting and in the instructions of new chats. Existing chats keep the instructions they started with.">
        <TextRow key={`n-${name}`} title="What should the app call you?" defaultValue={name} placeholder="e.g. Ana" onSave={v => setPref("profileName", clean(v, 40))} />
        <TextRow key={`f-${focus}`} title="What are you studying?" defaultValue={focus} placeholder="e.g. Grade 12 biology and chemistry" onSave={v => setPref("profileFocus", clean(v, 80))} />
      </Group>

      {(name || focus) && <Group title="Clear" note="This only removes the name and subject. Your chats, documents and keys are untouched.">
        <div className="settings-row" style={{ justifyContent: "flex-start" }}>
          <ConfirmButton label="Clear profile" confirmLabel="Tap again to clear" run={() => { setPref("profileName", ""); setPref("profileFocus", ""); }} />
        </div>
      </Group>}

      <p className="settings-note">A profile is optional. Nothing here is shared with a provider except as part of the instructions you send when you chat.</p>
    </SettingsPage>
  );
}
