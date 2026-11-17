import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../../data/db";
import { cacheSizes, clearCaches, respCacheOn, setRespCacheOn } from "../../cache/response";
import { readStats, resetStats } from "../../cache/stats";
import { fmtCost } from "../../providers/usage";
import { ConfirmButton, Group, SettingsPage, StatRow, ToggleRow } from "./parts";

const bytes = (n: number) => n >= 1073741824 ? `${(n / 1073741824).toFixed(1)} GB` : n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : n >= 1024 ? `${(n / 1024).toFixed(0)} KB` : `${n} B`;

export function StoragePage({ onBack, onMenu }: { onBack: () => void; onMenu: () => void }) {
  const sizes = useLiveQuery(() => cacheSizes(), []) ?? { answers: 0, bytes: 0, searches: 0 };
  const counts = useLiveQuery(async () => ({
    chats: await db.chats.count(), docs: await db.docs.count(), artifacts: await db.artifacts.count(), images: await db.images.count(),
  }), []) ?? null;
  const [on, setOn] = useState(respCacheOn);
  const [tick, setTick] = useState(0);
  const [quota, setQuota] = useState<{ usage: number; quota: number } | null>(null);
  const st = readStats();
  void tick;
  useEffect(() => {
    let alive = true;
    navigator.storage?.estimate?.().then(e => { if (alive) setQuota({ usage: e.usage ?? 0, quota: e.quota ?? 0 }); }).catch(() => { /* not available */ });
    return () => { alive = false; };
  }, [tick]);
  return (
    <SettingsPage title="Storage & caching" onBack={onBack} onMenu={onMenu}>
      <Group title="Saved answers" note="An identical request (same model, same chat so far) gets its saved answer instantly, at no cost. Regenerate always asks again. Saved answers expire after 14 days. Long chats are condensed automatically above about 30k tokens of history, so the prompt stays affordable.">
        <ToggleRow title="Reuse saved answers" checked={on} onChange={v => { setOn(v); setRespCacheOn(v); }} />
        <StatRow label="Saved answers" value={`${sizes.answers} · ${bytes(sizes.bytes)}`} />
        <StatRow label="Saved searches" value={`${sizes.searches} · reused ${st.searchHits}×`} />
      </Group>

      <Group title="On this device" note={quota && quota.quota ? `${bytes(quota.usage)} used of about ${bytes(quota.quota)} the phone allows this app.` : "The phone doesn't report a storage total in this build."}>
        {counts ? <>
          <StatRow label="Chats" value={counts.chats} />
          <StatRow label="Documents" value={counts.docs} />
          <StatRow label="Artifacts" value={counts.artifacts} />
          <StatRow label="Photos" value={counts.images} />
        </> : <StatRow label="Counting…" value="" />}
      </Group>

      <Group title="Clearing" note="Clearing saved answers and searches frees space and resets the savings counters. It never touches your chats, documents or keys.">
        <div className="settings-row" style={{ flexDirection: "column", alignItems: "stretch" }}>
          <ConfirmButton wide label="Clear saved answers" confirmLabel="Tap again to clear" run={async () => { await clearCaches(); resetStats(); setTick(t => t + 1); }} />
        </div>
        <StatRow label="Saved so far" value={fmtCost(st.respSavedUsd)} />
      </Group>

      <p className="settings-note">To remove chats or documents themselves, use Data › Privacy.</p>
    </SettingsPage>
  );
}
