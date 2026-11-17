import { useEffect, useState } from "react";
import { notifyPermission, notifySupported, requestNotify, type PermState } from "../../settings/notify";
import { Group, SettingsPage, StatRow } from "./parts";

const NOTIFY_TEXT: Record<PermState, string> = {
  granted: "Allowed", denied: "Blocked by the phone", default: "Not asked yet", unsupported: "Not available in this build",
};

export function PermissionsPage({ onBack, onMenu }: { onBack: () => void; onMenu: () => void }) {
  const [online, setOnline] = useState(() => navigator.onLine);
  const [perm, setPerm] = useState<PermState>(() => notifyPermission());
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener("online", on); window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);
  const canAsk = notifySupported() && perm === "default";
  return (
    <SettingsPage title="Permissions" onBack={onBack} onMenu={onMenu}>
      <Group title="What the app uses" note="Android asks for each of these at the moment it's used, not when the app starts.">
        <div className="settings-row" style={{ alignItems: "flex-start" }}>
          <span className="grow"><span className="t">Camera</span><small>Only when you tap Camera in the attach sheet. Nothing is recorded in the background.</small></span>
          <span className="muted" style={{ fontSize: 12 }}>When used</span>
        </div>
        <div className="settings-row" style={{ alignItems: "flex-start" }}>
          <span className="grow"><span className="t">Photos & files</span><small>Android's own picker, used for photos, PDFs and imports. The app only sees the files you choose.</small></span>
          <span className="muted" style={{ fontSize: 12 }}>When used</span>
        </div>
        <div className="settings-row" style={{ alignItems: "flex-start" }}>
          <span className="grow"><span className="t">Notifications</span><small>For the choices under App › Notifications. You can leave this blocked; the app works the same.</small></span>
          <span className="muted" style={{ fontSize: 12 }}>{NOTIFY_TEXT[perm]}</span>
        </div>
        {canAsk && <div className="settings-row" style={{ justifyContent: "flex-start" }}>
          <button className="btn" style={{ height: 40 }} onClick={async () => setPerm(await requestNotify())}>Allow notifications</button>
        </div>}
        <div className="settings-row" style={{ alignItems: "flex-start" }}>
          <span className="grow"><span className="t">Network</span><small>Needed for AI answers and web search. Reading, OCR and your files work offline.</small></span>
          <span className="muted" style={{ fontSize: 12 }}>{online ? "Online" : "Offline"}</span>
        </div>
      </Group>

      <Group title="Not used at all" note="The app declares only the Internet permission. It never reads contacts, location, the microphone, SMS or call logs.">
        <StatRow label="Contacts" value="No" />
        <StatRow label="Location" value="No" />
        <StatRow label="Microphone" value="Not connected" />
        <StatRow label="Background tracking" value="No" />
      </Group>

      <p className="settings-note">You can change any of these later in Android's own App info screen. This page shows what the app sees right now.</p>
    </SettingsPage>
  );
}
