import { useState } from "react";
import { notifyPermission, notifySupported, requestNotify, type PermState } from "../../settings/notify";
import { useFlag } from "../../settings/prefs";
import { Group, SettingsPage, ToggleRow } from "./parts";

const NOTIFY_TEXT: Record<PermState, string> = {
  granted: "Notifications are allowed.", denied: "Notifications are blocked in Android settings.",
  default: "Android hasn't asked yet.", unsupported: "This build of the app can't show system notifications.",
};

export function NotificationsPage({ onBack, onMenu }: { onBack: () => void; onMenu: () => void }) {
  const [perm, setPerm] = useState<PermState>(() => notifyPermission());
  const [answer, setAnswer] = useFlag("notifyAnswer");
  const [ocr, setOcr] = useFlag("notifyOcr");
  const [budget, setBudget] = useFlag("notifyBudget");
  const supported = notifySupported(), allowed = perm === "granted";
  return (
    <SettingsPage title="Notifications" onBack={onBack} onMenu={onMenu}>
      <Group title="System notifications" note={NOTIFY_TEXT[perm]}>
        <ToggleRow title="Long answers" hint="Tell me when an answer finishes while I'm in another app." checked={answer} onChange={setAnswer} disabled={!supported || !allowed} />
        <ToggleRow title="Finished transcripts" hint="Tell me when OCR or a long document finishes." checked={ocr} onChange={setOcr} disabled={!supported || !allowed} />
        {supported && perm === "default" && <div className="settings-row" style={{ justifyContent: "flex-start" }}>
          <button className="btn" style={{ height: 40 }} onClick={async () => setPerm(await requestNotify())}>Allow notifications</button>
        </div>}
      </Group>

      <Group title="In the app">
        <ToggleRow title="Monthly budget reminder" hint="Show a quiet warning when this month's estimated cost passes the budget set under Data › Usage." checked={budget} onChange={setBudget} />
      </Group>

      <p className="settings-note">System notifications need Android's permission, and they only appear when the app is in the background. Everything else is in-app only.</p>
    </SettingsPage>
  );
}
