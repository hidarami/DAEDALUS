import { useMemo } from "react";
import { allModels } from "../../providers/registry";
import { fmtCost, fmtTok, modelUsage, monthUsage, recentDays } from "../../providers/usage";
import { readStats } from "../../cache/stats";
import { setPref, useSetting } from "../../settings/prefs";
import { Group, SettingsPage, StatRow, TextRow } from "./parts";

const usd = (v: string) => {
  const n = Number(v.replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n > 0 ? String(Math.round(n * 100) / 100) : "";
};

export function UsagePage({ onBack, onMenu }: { onBack: () => void; onMenu: () => void }) {
  const u = monthUsage(), st = readStats();
  const days = useMemo(() => recentDays(14), []);
  const models = modelUsage();
  const [budget] = useSetting("budget");
  const cap = Number(budget) || 0, spent = u.cost, over = cap > 0 && spent > cap;
  const cachedPct = u.inTok ? Math.round(((u.cached ?? 0) / u.inTok) * 100) : 0;
  const peak = Math.max(1, ...days.map(d => d.u.inTok + d.u.outTok));
  const nameOf = (id: string) => allModels().find(m => m.id === id)?.name ?? id;
  return (
    <SettingsPage title="Usage" onBack={onBack} onMenu={onMenu}>
      <Group title="This month" note="Token counts come from the provider. The cost is an estimate from published prices and counts the cached tokens the provider reports.">
        <StatRow label="Input tokens" value={<span className="d-observed">{fmtTok(u.inTok)}</span>} />
        <StatRow label="Output tokens" value={<span className="d-observed">{fmtTok(u.outTok)}</span>} />
        <StatRow label="Cached input" value={`${fmtTok(u.cached ?? 0)} · ${cachedPct}%`} />
        <StatRow label="Estimated cost" value={<span className="d-estimate">{fmtCost(spent)}</span>} />
        <div className="settings-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 0 }}>
          <div className="meter"><i style={{ width: `${Math.min(100, cachedPct)}%` }} /></div>
          <small style={{ marginTop: 6 }}>{cachedPct}% of input tokens were served from the provider's cache, which is billed at a fraction of the normal price.</small>
        </div>
      </Group>

      <Group title="Daily tokens" note={days.every(d => d.u.inTok + d.u.outTok === 0) ? "No activity yet this month. Days appear here as you use the app." : "The last days of this month, oldest first. The number under each bar is the day of the month."}>
        <div className="settings-row" style={{ flexDirection: "column", alignItems: "stretch" }}>
          <div className="usage-bars" role="img" aria-label="Tokens per day this month">
            {days.map(d => {
              const total = d.u.inTok + d.u.outTok;
              return (
                <div key={d.key} className="usage-bar" title={`${d.key}: ${fmtTok(total)} tokens · ${fmtCost(d.u.cost)}`}>
                  <i style={{ height: `${Math.max(total ? 4 : 0, Math.round((total / peak) * 100))}%`, background: total ? undefined : "var(--line)" }} />
                  <span>{d.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </Group>

      <Group title="By model" note={models.length === 0 ? "Per-model numbers start with your next answer." : ""}>
        {models.length === 0 && <div className="settings-row"><span className="muted">No answers yet this month.</span></div>}
        {models.map(m => (
          <div key={m.id} className="settings-row">
            <span className="grow"><span className="t">{nameOf(m.id)}</span><small>{fmtTok(m.inTok)} in · {fmtTok(m.outTok)} out{m.cached ? ` · ${fmtTok(m.cached)} cached` : ""}</small></span>
            <span className="d-estimate">{fmtCost(m.cost)}</span>
          </div>
        ))}
      </Group>

      <Group title="Budget" note="Used for the quiet warning in the sidebar and the notifications setting. Nothing is charged here; it is only a reminder.">
        <TextRow title="Monthly budget (USD)" defaultValue={budget} placeholder="e.g. 5" onSave={v => setPref("budget", usd(v))} />
        {cap > 0 && <div className="settings-row"><span className="grow"><span className="t">{over ? "Over budget" : "Within budget"}</span><small>{fmtCost(spent)} of {fmtCost(cap)} · {Math.min(100, Math.round((spent / cap) * 100))}%</small></span></div>}
      </Group>

      <Group title="What caching saved">
        <StatRow label="Answers reused" value={`${st.respHits} · ${fmtCost(st.respSavedUsd)} saved`} />
        <StatRow label="Saved searches reused" value={st.searchHits} />
        <StatRow label="Photos not transcribed twice" value={st.ocrReused} />
      </Group>

      <p className="settings-note">Usage resets on the first day of each month. Numbers for a previous month are kept on this device under that month's key but are not shown here.</p>
    </SettingsPage>
  );
}
