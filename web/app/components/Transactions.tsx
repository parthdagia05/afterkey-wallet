"use client";

import { useEffect, useState } from "react";

interface Check { rule: string; passed: boolean; severity: string; detail: string }
interface Entry {
  id: string; timestamp: string; input: string; kind: string; status: string;
  to?: string; toName?: string; amount?: number; checks?: Check[]; txHash?: string; error?: string;
}
interface Summary { total: number; sent: number; blocked: number; rejected: number; dailySpent: number; dailyLimit: number }

const STATUS_COLOR: Record<string, string> = {
  sent: "var(--green)", blocked: "var(--red)", rejected: "var(--text-3)",
  failed: "var(--red)", pending: "var(--amber)", answered: "var(--text-3)",
};
const MONO = { fontFamily: "var(--font-readout), monospace" } as const;

export default function Transactions({ refreshKey }: { refreshKey: number }) {
  const [history, setHistory] = useState<Entry[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "send">("send");

  useEffect(() => {
    fetch("/api/history").then((r) => r.json()).then((d) => { setHistory(d.history ?? []); setSummary(d.summary ?? null); }).catch(() => {});
  }, [refreshKey]);

  const rows = filter === "send" ? history.filter((h) => h.kind === "send") : history;

  return (
    <div className="pb-20">
      <div className="grid grid-cols-2 lg:grid-cols-5 border-t border-b hairline">
        <Stat label="SENT" value={summary?.sent ?? 0} color="var(--green)" />
        <Stat label="BLOCKED" value={summary?.blocked ?? 0} color="var(--red)" />
        <Stat label="REJECTED" value={summary?.rejected ?? 0} />
        <Stat label="SPENT TODAY" value={`${summary?.dailySpent ?? 0}`} unit={`/ ${summary?.dailyLimit ?? 200} QOR`} />
        <Stat label="ALL EVENTS" value={summary?.total ?? 0} last />
      </div>

      <div className="mt-10 flex items-center gap-6">
        {(["send", "all"] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)} className="relative text-[15px] pb-1 transition-colors"
            style={{ color: filter === f ? "var(--text)" : "var(--text-3)", borderBottom: `1px solid ${filter === f ? "var(--cyan)" : "transparent"}` }}>
            {f === "send" ? "Transactions" : "All activity"}
          </button>
        ))}
      </div>

      <div className="mt-6 border-t hairline">
        {rows.length === 0 ? (
          <p className="py-14 text-[16px]" style={{ color: "var(--text-3)" }}>Nothing yet. Ask the assistant to send something.</p>
        ) : rows.map((h) => (
          <Row key={h.id} h={h} open={open === h.id} onToggle={() => setOpen(open === h.id ? null : h.id)} />
        ))}
      </div>
    </div>
  );
}

function Row({ h, open, onToggle }: { h: Entry; open: boolean; onToggle: () => void }) {
  const color = STATUS_COLOR[h.status] ?? "var(--text-3)";
  const t = new Date(h.timestamp);
  return (
    <div className="border-b hairline">
      <button onClick={onToggle} className="w-full text-left grid grid-cols-[auto_1fr_auto] md:grid-cols-[150px_120px_1fr_130px_150px] items-center gap-x-5 gap-y-1 py-5 transition-colors hover:bg-[var(--bg-surface)]">
        <span className="hidden md:block text-[13px]" style={{ color: "var(--text-3)", ...MONO }}>
          {t.toLocaleDateString(undefined, { month: "short", day: "numeric" })} · {t.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
        </span>
        <span className="flex items-center gap-2 label !tracking-[0.18em]" style={{ color }}>
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: color }} />{h.status}
        </span>
        <span className="text-[16px] truncate" style={{ color: "var(--text)" }}>{h.input}</span>
        <span className="text-[15px] text-right md:text-left" style={{ color: h.amount ? "var(--text)" : "var(--text-4)", ...MONO }}>{h.amount != null ? `${h.amount} QOR` : "—"}</span>
        <span className="hidden md:block text-[13px] truncate" style={{ color: "var(--text-2)", ...MONO }}>{h.toName ?? (h.to ? h.to.slice(0, 14) + "…" : "—")}</span>
      </button>

      {open && (
        <div className="pb-6 animate-fade-up">
          {h.checks && (
            <div className="grid md:grid-cols-2 gap-x-10">
              {h.checks.map((c) => {
                const cc = c.passed ? "var(--green)" : c.severity === "block" ? "var(--red)" : "var(--amber)";
                return (
                  <div key={c.rule} className="flex items-start gap-3 py-3 border-t hairline">
                    <span className="w-1.5 h-1.5 rounded-full mt-[9px] shrink-0" style={{ background: cc }} />
                    <div className="text-[14px]"><span style={{ color: cc, ...MONO }}>{c.rule}</span><span style={{ color: "var(--text-2)" }}> · {c.detail}</span></div>
                  </div>
                );
              })}
            </div>
          )}
          {h.error && <div className="mt-3 text-[14px]" style={{ color: "var(--red)" }}>{h.error}</div>}
          {h.txHash && (
            <a href={`https://scan-testnet.qore.host/tx/${h.txHash}`} target="_blank" rel="noreferrer" className="mt-4 inline-block label hover:opacity-70" style={{ color: "var(--cyan)" }}>
              VIEW TX {h.txHash.slice(0, 12)}… ↗
            </a>
          )}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, unit, color, last }: { label: string; value: string | number; unit?: string; color?: string; last?: boolean }) {
  return (
    <div className={`py-7 lg:px-7 first:lg:pl-0 ${last ? "" : "lg:border-r hairline"}`}>
      <div className="label">{label}</div>
      <div className="mt-3 flex items-baseline gap-2">
        <span className="display text-[40px] leading-none tabular-nums" style={{ color: color ?? "var(--text)" }}>{value}</span>
        {unit && <span className="text-[14px]" style={{ color: "var(--text-3)" }}>{unit}</span>}
      </div>
    </div>
  );
}
