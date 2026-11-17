import { useState } from "react";
import { SettingsHome } from "./settings/SettingsHome";
import { ProfilePage } from "./settings/ProfilePage";
import { CapabilitiesPage } from "./settings/CapabilitiesPage";
import { ColorModePage, FontPage } from "./settings/appearance";
import { ModelsPage } from "./settings/ModelsPage";
import { PermissionsPage } from "./settings/PermissionsPage";
import { NotificationsPage } from "./settings/NotificationsPage";
import { PrivacyPage } from "./settings/PrivacyPage";
import { SharingPage } from "./settings/SharingPage";
import { UsagePage } from "./settings/UsagePage";
import { StoragePage } from "./settings/StoragePage";
import { AboutPage } from "./settings/AboutPage";
import type { SectionId } from "./settings/routes";

interface Props { onMenu: () => void; onKeyChange: (providerId: string) => void; onDataWiped: () => void }

/** Settings is a grouped list; each row opens one page. */
export function SettingsScreen({ onMenu, onKeyChange, onDataWiped }: Props) {
  const [section, setSection] = useState<SectionId | null>(null);
  const back = () => setSection(null);
  if (!section) return <SettingsHome onMenu={onMenu} onOpen={setSection} />;
  switch (section) {
    case "profile": return <ProfilePage onBack={back} onMenu={onMenu} />;
    case "capabilities": return <CapabilitiesPage onBack={back} onMenu={onMenu} />;
    case "color": return <ColorModePage onBack={back} onMenu={onMenu} />;
    case "font": return <FontPage onBack={back} onMenu={onMenu} />;
    case "models": return <ModelsPage onBack={back} onMenu={onMenu} onKeyChange={onKeyChange} />;
    case "permissions": return <PermissionsPage onBack={back} onMenu={onMenu} />;
    case "notifications": return <NotificationsPage onBack={back} onMenu={onMenu} />;
    case "privacy": return <PrivacyPage onBack={back} onMenu={onMenu} onDataWiped={onDataWiped} />;
    case "sharing": return <SharingPage onBack={back} onMenu={onMenu} />;
    case "usage": return <UsagePage onBack={back} onMenu={onMenu} />;
    case "storage": return <StoragePage onBack={back} onMenu={onMenu} />;
    case "about": return <AboutPage onBack={back} onMenu={onMenu} />;
  }
}
