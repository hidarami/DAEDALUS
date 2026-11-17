import { Bell, ChartColumn, HardDrive, Info, KeyRound, Lock, Menu, Palette, Share2, ShieldCheck, Sparkles, Type, User } from "lucide-react";
import { Group, NavRow } from "./parts";
import type { SectionId } from "./routes";

/** Settings, grouped. Each row opens one page instead of dumping everything on a single screen. */
export function SettingsHome({ onMenu, onOpen }: { onMenu: () => void; onOpen: (s: SectionId) => void }) {
  const ic = (I: typeof User) => <I size={18} strokeWidth={1.5} />;
  return (
    <>
      <header className="topbar">
        <button className="ib" aria-label="Open menu" onClick={onMenu}><Menu size={22} strokeWidth={1.5} /></button>
        <span className="chat-title">Settings</span>
        <span className="ib" aria-hidden />
      </header>
      <main className="scroll"><div className="empty" style={{ paddingTop: 8 }}>
        <Group title="You">
          <NavRow title="Profile" hint="Your name, what you're studying" icon={ic(User)} onClick={() => onOpen("profile")} />
        </Group>

        <Group title="Appearance">
          <NavRow title="Color mode" hint="Light, dark, or follow the phone" icon={ic(Palette)} onClick={() => onOpen("color")} />
          <NavRow title="Font style" hint="Text size and the typeface of answers" icon={ic(Type)} onClick={() => onOpen("font")} />
        </Group>

        <Group title="Assistant">
          <NavRow title="Capabilities" hint="Visuals, citations, instructions, memory, web search" icon={ic(Sparkles)} onClick={() => onOpen("capabilities")} />
          <NavRow title="Models & API keys" hint="Default model, thinking level, provider keys" icon={ic(KeyRound)} onClick={() => onOpen("models")} />
        </Group>

        <Group title="Data">
          <NavRow title="Usage" hint="Tokens, cost, daily and per-model breakdown, budget" icon={ic(ChartColumn)} onClick={() => onOpen("usage")} />
          <NavRow title="Storage & caching" hint="Saved answers, device storage, clearing caches" icon={ic(HardDrive)} onClick={() => onOpen("storage")} />
          <NavRow title="Privacy" hint="What is stored, and what to delete" icon={ic(Lock)} onClick={() => onOpen("privacy")} />
        </Group>

        <Group title="App">
          <NavRow title="Permissions" hint="Camera, photos, notifications, network" icon={ic(ShieldCheck)} onClick={() => onOpen("permissions")} />
          <NavRow title="Notifications" hint="When a long answer or a transcript finishes" icon={ic(Bell)} onClick={() => onOpen("notifications")} />
          <NavRow title="Sharing" hint="Format of a shared chat, sources" icon={ic(Share2)} onClick={() => onOpen("sharing")} />
        </Group>

        <Group title="About">
          <NavRow title="About DAEDALUS" hint="Version, where your data lives, provider links" icon={ic(Info)} onClick={() => onOpen("about")} />
        </Group>

        <p className="settings-note">Everything here is stored on this device. Nothing is sent anywhere until you chat, and then only to the provider you chose.</p>
      </div></main>
    </>
  );
}
