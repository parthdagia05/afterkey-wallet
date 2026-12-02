"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Assistant from "../components/Assistant";
import QDayDrill from "../components/QDayDrill";
import Transactions from "../components/Transactions";
import Contacts from "../components/Contacts";
import HexButton from "../components/HexButton";
import type { StoryRef } from "@/lib/story";

const Scene3D = dynamic(() => import("../components/Scene3D"), { ssr: false });

type View = "overview" | "assistant" | "transactions" | "contacts" | "security" | "drill";

interface WalletData {
  address: string;
  qorBalance: number;
  balances: { denom: string; amount: string }[];
  network: { name: string; chainId: string; evmChainId: number; healthy: boolean };
  security: { classicalKey: string; classicalStatus: string; pqcAlgorithm: string; pqcStatus: string; hybridRequired: boolean };
  policy: { maxPerTx: number; dailyLimit: number; dailySpent: number; cooldownSeconds: number; allowListEnabled: boolean; velocity: string; anomalyMultiplier: number; ruleCount: number };
  activity: { contacts: number; sent: number; blocked: number; pending: number };
}
interface HistoryRow { id: string; timestamp: string; input: string; kind: string; status: string; amount?: number; toName?: string; to?: string; txHash?: string }

const NAV: { id: View; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "assistant", label: "Assistant" },
  { id: "transactions", label: "Activity" },
  { id: "contacts", label: "Contacts" },
  { id: "security", label: "Security" },
  { id: "drill", label: "Q-Day drill" },
];

const HEAD: Record<View, { n: string; title: React.ReactNode; sub: string }> = {
  overview: { n: "01", title: <>Your wallet,<br />after the key.</>, sub: "Balance, limits and keys at a glance." },
  assistant: { n: "02", title: <>Just <span className="accent-text">say it.</span></>, sub: "The AI parses. The policy engine decides. You approve." },
  transactions: { n: "03", title: <>Every move,<br />on the record.</>, sub: "Each request with the exact rule that allowed or blocked it." },
  contacts: { n: "04", title: <>People you<br />can pay by name.</>, sub: "Saved addresses the assistant can resolve." },
  security: { n: "05", title: <>Three layers.<br />One rule.</>, sub: "The AI never authorises a transaction." },
  drill: { n: "06", title: "", sub: "" },
};

export default function Home() {
  const [view, setView] = useState<View>("overview");
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = () => {
    fetch("/api/wallet").then((r) => r.json()).then(setWallet).catch(() => {});
    setRefreshKey((k) => k + 1);
  };

  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("view") as View | null;
    if (v && NAV.some((n) => n.id === v)) setView(v);
  }, []);

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 30000);
    return () => clearInterval(interval);
  }, []);

  const go = (v: View) => {
    setView(v);
    try { window.history.replaceState(null, "", `/wallet?view=${v}`); } catch { /* ignore */ }
  };

  const healthy = wallet?.network.healthy;
  const full = view === "assistant" || view === "drill";

  return (
    <div className="relative h-screen flex flex-col overflow-hidden" style={{ background: "var(--bg)" }}>
      {/* header: same wordmark, same bracket buttons as the landing page */}
      <header className="relative z-20 shrink-0 border-b hairline">
        <div className="flex items-center justify-between gap-6 px-6 md:px-10 h-[76px]">
          <Link href="/" className="flex items-center gap-2 leading-[1.05] text-[20px] shrink-0" style={{ color: "var(--text)" }}>
            <span>After<br />Key</span>
            <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden><polygon points="10,1 18,5.5 18,14.5 10,19 2,14.5 2,5.5" fill="currentColor" /></svg>
          </Link>

          <nav className="hidden lg:flex items-center gap-1" aria-label="Wallet sections">
            {NAV.map((n) => {
              const active = view === n.id;
              return (
                <button key={n.id} onClick={() => go(n.id)}
                  className="relative px-4 py-2 text-[15px] transition-colors"
                  style={{ color: active ? "var(--text)" : "var(--text-3)" }}>
                  {active && <span className="absolute left-1 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full" style={{ background: "var(--cyan)" }} />}
                  <span className={active ? "pl-2" : ""}>{n.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-5 shrink-0">
            <span className="hidden md:flex items-center gap-2 label" style={{ color: healthy ? "var(--text-2)" : "var(--text-3)" }}>
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: healthy ? "var(--green)" : "var(--text-4)" }} />
              {healthy ? "DIANA · LIVE" : "CONNECTING"}
            </span>
            <HexButton href="/" className="max-md:px-5">Story</HexButton>
          </div>
        </div>

        {/* mobile / tablet nav */}
        <nav className="lg:hidden flex gap-1 overflow-x-auto px-4 pb-3" aria-label="Wallet sections">
          {NAV.map((n) => (
            <button key={n.id} onClick={() => go(n.id)} className="shrink-0 px-3 py-1.5 text-[14px]"
              style={{ color: view === n.id ? "var(--text)" : "var(--text-3)", borderBottom: `1px solid ${view === n.id ? "var(--cyan)" : "transparent"}` }}>
              {n.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto scroll-thin">
        {view === "drill" ? (
          <div className="h-full"><QDayDrill /></div>
        ) : (
          <div className={`mx-auto w-full max-w-[1280px] px-6 md:px-10 ${full ? "h-full flex flex-col" : ""}`}>
            {view !== "overview" && <PageHead view={view} />}
            {view === "overview" && <Overview wallet={wallet} go={go} refreshKey={refreshKey} />}
            {view === "assistant" && <div className="flex-1 min-h-0 pb-6 max-w-[980px] w-full"><Assistant onActivity={refresh} /></div>}
            {view === "transactions" && <Transactions refreshKey={refreshKey} />}
            {view === "contacts" && <Contacts onChange={refresh} />}
            {view === "security" && <Security wallet={wallet} />}
          </div>
        )}
      </main>

      {/* the landing page's nebula, laid over everything so both halves of the product share one atmosphere */}
      <div className="pointer-events-none absolute inset-0 z-[5]" aria-hidden style={{
        mixBlendMode: "screen", opacity: 0.8,
        background: "radial-gradient(55% 50% at 4% 100%, rgba(18,120,160,0.28), transparent 70%), radial-gradient(40% 36% at 100% 96%, rgba(20,110,140,0.2), transparent 70%), radial-gradient(40% 30% at 92% 0%, rgba(25,60,140,0.16), transparent 70%)",
      }} />
    </div>
  );
}

function PageHead({ view }: { view: View }) {
  const h = HEAD[view];
  return (
    <div className="pt-10 md:pt-14 pb-8 md:pb-10 animate-fade-up">
      <div className="label">{h.n} — {NAV.find((n) => n.id === view)?.label.toUpperCase()}</div>
      <h1 className="display mt-4 text-[clamp(2.2rem,4.6vw,4rem)] leading-[1.04]" style={{ color: "var(--text)" }}>{h.title}</h1>
      <p className="mt-4 text-[16px] max-w-xl" style={{ color: "var(--text-2)" }}>{h.sub}</p>
    </div>
  );
}

/* ==================== OVERVIEW ==================== */

function Overview({ wallet, go, refreshKey }: { wallet: WalletData | null; go: (v: View) => void; refreshKey: number }) {
  const story = useRef<StoryRef>({ p: 0.05, phase: "idle", policy: 0, blocked: 0, reduced: false, mobile: false });
  const [mounted, setMounted] = useState(false);
  const [webgl, setWebgl] = useState(true);
  const [copied, setCopied] = useState(false);
  const [rows, setRows] = useState<HistoryRow[]>([]);

  useEffect(() => {
    story.current.mobile = window.matchMedia("(max-width: 768px), (pointer: coarse)").matches;
    story.current.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let ok = true;
    try { const c = document.createElement("canvas"); ok = !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { ok = false; }
    setWebgl(ok);
    setMounted(true);
    let raf = 0;
    const t0 = performance.now();
    const tick = () => {
      // the device turns slowly, like the landing page hero
      if (!story.current.reduced) story.current.p = 0.03 + (Math.sin((performance.now() - t0) / 5200) * 0.5 + 0.5) * 0.08;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    fetch("/api/history").then((r) => r.json()).then((d) => setRows((d.history ?? []).filter((h: HistoryRow) => h.kind === "send").slice(0, 5))).catch(() => {});
  }, [refreshKey]);

  const spentPct = wallet ? Math.min(100, (wallet.policy.dailySpent / wallet.policy.dailyLimit) * 100) : 0;
  const copy = () => {
    if (!wallet) return;
    try { navigator.clipboard.writeText(wallet.address); setCopied(true); setTimeout(() => setCopied(false), 1400); } catch { /* blocked */ }
  };

  return (
    <div className="pb-20 pt-8 md:pt-12">
      <div className="grid lg:grid-cols-[1.1fr_0.9fr] gap-10 lg:gap-6 items-center">
        <div>
          <div className="label">YOUR WALLET · QORECHAIN TESTNET</div>
          <div className="flex items-baseline gap-4 mt-3">
            <span className="display text-[clamp(4.2rem,9.5vw,8.5rem)] leading-[0.95] tabular-nums" style={{ color: "var(--text)" }}>
              {wallet ? wallet.qorBalance.toFixed(2) : "—"}
            </span>
            <span className="text-[22px]" style={{ color: "var(--text-3)" }}>QOR</span>
          </div>

          <button onClick={copy} className="mt-6 inline-flex items-center gap-3 label !tracking-[0.12em] !normal-case text-[13px] transition-opacity hover:opacity-70" title="Copy address">
            <span className="break-all text-left" style={{ color: "var(--text-2)", fontFamily: "var(--font-readout), monospace" }}>{wallet?.address ?? "—"}</span>
            <span style={{ color: "var(--cyan)" }}>{copied ? "COPIED" : "COPY"}</span>
          </button>

          <div className="mt-9 flex flex-wrap gap-5">
            <HexButton onClick={() => go("assistant")}>Ask the assistant</HexButton>
            <HexButton onClick={() => go("drill")}>Run the Q-Day drill</HexButton>
          </div>
        </div>

        <div className="relative h-[380px] md:h-[600px] -mx-6 md:mx-0"
          style={{ WebkitMaskImage: "radial-gradient(closest-side, #000 58%, transparent 100%)", maskImage: "radial-gradient(closest-side, #000 58%, transparent 100%)" }}>
          {mounted && webgl && <Scene3D story={story} visible onReady={() => {}} />}
          <div className="absolute left-4 top-4 label pointer-events-none">AK-87 · PROTECTED</div>
        </div>
      </div>

      {/* readouts: hairline columns, no cards */}
      <div className="mt-14 grid grid-cols-2 lg:grid-cols-4 border-t border-b hairline">
        <Readout label="SPENT TODAY" value={wallet ? `${wallet.policy.dailySpent}` : "—"} unit={`/ ${wallet?.policy.dailyLimit ?? 200} QOR`}>
          <div className="mt-4 h-px w-full" style={{ background: "var(--border-light)" }}>
            <div className="h-px transition-all duration-700" style={{ width: `${spentPct}%`, background: "var(--cyan)", boxShadow: "0 0 0 0.5px var(--cyan)" }} />
          </div>
        </Readout>
        <Readout label="POLICY" value={wallet ? `${wallet.policy.ruleCount}` : "—"} unit={`rules · ${wallet?.activity.blocked ?? 0} blocked`} />
        <Readout label="PQ KEY" value="ML-DSA-87" small unit={wallet?.security.pqcStatus === "registered" ? "registered" : "—"} />
        <Readout label="SIGNING" value="Hybrid" small unit="secp256k1 + ML-DSA-87" last />
      </div>

      <div className="mt-14 grid lg:grid-cols-2 gap-12">
        <section>
          <div className="flex items-baseline justify-between">
            <h2 className="display text-[28px]">Recent activity</h2>
            <button onClick={() => go("transactions")} className="label hover:opacity-70" style={{ color: "var(--cyan)" }}>VIEW ALL →</button>
          </div>
          <div className="mt-5 border-t hairline">
            {rows.length === 0 ? (
              <p className="py-8 text-[15px]" style={{ color: "var(--text-3)" }}>Nothing yet. Ask the assistant to send something.</p>
            ) : rows.map((h) => {
              const col = h.status === "sent" ? "var(--green)" : h.status === "blocked" || h.status === "failed" ? "var(--red)" : "var(--text-3)";
              return (
                <div key={h.id} className="flex items-center gap-4 py-4 border-b hairline">
                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: col }} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] truncate" style={{ color: "var(--text)" }}>{h.input}</div>
                    <div className="label !tracking-[0.18em] mt-1" style={{ color: col }}>{h.status}</div>
                  </div>
                  <div className="text-[15px] tabular-nums" style={{ color: "var(--text-2)", fontFamily: "var(--font-readout), monospace" }}>{h.amount != null ? `${h.amount} QOR` : ""}</div>
                </div>
              );
            })}
          </div>
        </section>

        <section>
          <h2 className="display text-[28px]">Policy</h2>
          <div className="mt-5 border-t hairline">
            {[
              ["Max per transaction", `${wallet?.policy.maxPerTx ?? 50} QOR`],
              ["Daily limit", `${wallet?.policy.dailyLimit ?? 200} QOR`],
              ["Velocity", wallet?.policy.velocity ?? "—"],
              ["Anomaly flag", wallet ? `> ${wallet.policy.anomalyMultiplier}× your average` : "—"],
              ["Cooldown", !wallet || wallet.policy.cooldownSeconds === 0 ? "none" : `${wallet.policy.cooldownSeconds}s`],
              ["Allowlist", wallet?.policy.allowListEnabled ? "on" : "off"],
            ].map(([k, v]) => (
              <div key={k} className="flex items-center justify-between py-4 border-b hairline">
                <span className="text-[15px]" style={{ color: "var(--text-2)" }}>{k}</span>
                <span className="text-[15px]" style={{ color: "var(--text)", fontFamily: "var(--font-readout), monospace" }}>{v}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function Readout({ label, value, unit, small, last, children }: { label: string; value: string; unit?: string; small?: boolean; last?: boolean; children?: React.ReactNode }) {
  return (
    <div className={`px-0 py-7 lg:px-7 ${last ? "" : "lg:border-r hairline"} first:lg:pl-0`}>
      <div className="label">{label}</div>
      <div className="mt-3 flex items-baseline gap-2 flex-wrap">
        <span className={`display ${small ? "text-[28px]" : "text-[44px]"} leading-none tabular-nums`} style={{ color: "var(--text)" }}>{value}</span>
        {unit && <span className="text-[14px]" style={{ color: "var(--text-3)" }}>{unit}</span>}
      </div>
      {children}
    </div>
  );
}

/* ==================== SECURITY ==================== */

function Security({ wallet }: { wallet: WalletData | null }) {
  const layers = [
    { n: "01", title: "AI intelligence", lines: ["Turns plain English into a structured request", "Parses intent only", "Never authorises a transaction", "Cannot move funds on its own"] },
    { n: "02", title: "Policy engine", lines: ["Plain deterministic code, no AI", `${wallet?.policy.maxPerTx ?? 50} QOR max per transaction`, `${wallet?.policy.dailyLimit ?? 200} QOR daily limit`, "Velocity, anomaly and new-recipient checks"] },
    { n: "03", title: "Hybrid signing", lines: ["secp256k1 classical signature", "ML-DSA-87 post-quantum signature", "Both required by the chain", "Survives a broken classical key"] },
  ];
  return (
    <div className="pb-20">
      <div className="grid md:grid-cols-3 border-t border-b hairline">
        {layers.map((l, i) => (
          <div key={l.n} className={`py-9 ${i < 2 ? "md:border-r hairline" : ""} md:px-8 first:md:pl-0 last:md:pr-0`}>
            <div className="label">{l.n}</div>
            <h2 className="display text-[30px] mt-3">{l.title}</h2>
            <ul className="mt-6 space-y-3">
              {l.lines.map((t) => (
                <li key={t} className="flex gap-3 text-[15px]" style={{ color: "var(--text-2)" }}>
                  <span className="mt-[9px] w-1 h-1 rounded-full shrink-0" style={{ background: "var(--cyan)" }} />{t}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <section className="mt-14">
        <div className="label">TRANSACTION FLOW</div>
        <div className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-4">
          {["You ask", "AI parses", "Policy checks", "You approve", "Hybrid sign", "Broadcast"].map((s, i, a) => (
            <div key={s} className="flex items-center gap-2">
              <span className="px-5 py-2.5 text-[15px] border" style={{ borderColor: "var(--border-light)", color: "var(--text)", clipPath: "polygon(10px 0, calc(100% - 10px) 0, 100% 50%, calc(100% - 10px) 100%, 10px 100%, 0 50%)" }}>{s}</span>
              {i < a.length - 1 && <span style={{ color: "var(--text-4)" }}>—</span>}
            </div>
          ))}
        </div>
      </section>

      <section className="mt-14 grid md:grid-cols-2 gap-12">
        <div>
          <h2 className="display text-[28px]">Keys</h2>
          <div className="mt-5 border-t hairline">
            {[
              ["Classical", wallet?.security.classicalKey ?? "secp256k1"],
              ["Classical status", wallet?.security.classicalStatus ?? "—"],
              ["Post-quantum", wallet?.security.pqcAlgorithm ?? "ML-DSA-87"],
              ["Post-quantum status", wallet?.security.pqcStatus ?? "—"],
              ["Hybrid required", wallet?.security.hybridRequired ? "yes" : "—"],
            ].map(([k, v]) => (
              <div key={k} className="flex items-center justify-between py-4 border-b hairline">
                <span className="text-[15px]" style={{ color: "var(--text-2)" }}>{k}</span>
                <span className="text-[15px]" style={{ color: "var(--text)", fontFamily: "var(--font-readout), monospace" }}>{v}</span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h2 className="display text-[28px]">If a key ever leaks</h2>
          <p className="mt-5 text-[16px] leading-relaxed" style={{ color: "var(--text-2)" }}>
            Run the Q-Day drill to watch the attack, then rotate to a fresh post-quantum key. The new key comes from a recovery
            code: a second secret the classical key knows nothing about. A real <span style={{ color: "var(--text)" }}>MsgRotatePQCKey</span> replaces
            the old key on chain, and the old one stops working.
          </p>
          <p className="mt-4 text-[14px]" style={{ color: "var(--text-3)" }}>
            Account address: <span style={{ fontFamily: "var(--font-readout), monospace", color: "var(--text-2)" }} className="break-all">{wallet?.address ?? "—"}</span>
          </p>
        </div>
      </section>
    </div>
  );
}
