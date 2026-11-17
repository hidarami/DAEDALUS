import { Group, SettingsPage, StatRow } from "./parts";

const VERSION = "0.1.0";

export function AboutPage({ onBack, onMenu }: { onBack: () => void; onMenu: () => void }) {
  return (
    <SettingsPage title="About" onBack={onBack} onMenu={onMenu}>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <h1 className="h1" style={{ fontSize: 34 }}>DAEDALUS</h1>
        <p className="settings-note">A model-independent workspace for studying, research and productivity.</p>
      </div>

      <Group title="Build">
        <StatRow label="Version" value={VERSION} />
        <StatRow label="Stack" value="React · TypeScript · Capacitor" />
        <StatRow label="Storage" value="On this device only" />
      </Group>

      <Group title="Where your data lives" note="Chats, documents, artifacts, memories, settings and API keys are kept on this phone. There is no account and no server of ours. When you chat, the request goes to the provider whose key you added.">
        <div className="settings-row"><span className="muted">No telemetry, analytics or crash reporting.</span></div>
      </Group>

      <Group title="Provider links">
        <a className="settings-row" href="https://platform.deepseek.com/api_keys" target="_blank" rel="noreferrer">DeepSeek keys</a>
        <a className="settings-row" href="https://console.x.ai" target="_blank" rel="noreferrer">xAI (Grok) keys</a>
        <a className="settings-row" href="https://app.tavily.com" target="_blank" rel="noreferrer">Tavily web search</a>
      </Group>

      <Group title="Privacy in one line">
        <div className="settings-row"><span className="muted">Local first. Network only when you ask a question, search, or export through the share sheet.</span></div>
      </Group>
    </SettingsPage>
  );
}
