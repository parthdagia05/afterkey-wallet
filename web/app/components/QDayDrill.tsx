"use client";

import { useEffect, useRef, useState } from "react";
import QuantumCore, { type CorePhase } from "./QuantumCore";
import { audio } from "@/lib/audio";

interface Check { rule: string; passed: boolean; severity: string; detail: string }
interface DrillResult {
  balance: number;
  drainAmount: number;
  policy: { allowed: boolean; checks: Check[] };
  chain: { mode: "live" | "simulated"; rejected: boolean; conclusive: boolean; message: string; hash?: string };
}
interface Line { text: string; tone: "dim" | "red" | "green" | "amber" | "cyan" }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const HEX = "0123456789abcdef";
const fakeKey = () => "0x" + Array.from({ length: 64 }, () => HEX[Math.floor(Math.random() * 16)]).join("");
const TONE: Record<Line["tone"], string> = {
  dim: "var(--text-3)", red: "var(--red)", green: "var(--green)", amber: "var(--amber)", cyan: "var(--cyan)",
};

export default function QDayDrill() {
  const [phase, setPhase] = useState<CorePhase>("idle");
  const [running, setRunning] = useState(false);
  const [live, setLive] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [caption, setCaption] = useState("Simulate a quantum attacker holding your leaked classical key.");
  const [qubits, setQubits] = useState(0);
  const [leaked, setLeaked] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<{ title: string; body: string; tone: "green" | "amber" } | null>(null);
  const runId = useRef(0);
  const [soundOn, setSoundOn] = useState(() => audio.enabled);

  const toggleSound = () => {
    if (!audio.started) audio.start(); else audio.setEnabled(!audio.enabled);
    setSoundOn(audio.enabled);
  };
  const prevPhase = useRef<CorePhase>("idle");
  useEffect(() => {
    if (prevPhase.current !== phase && phase !== "idle") audio.play(phase);
    prevPhase.current = phase;
  }, [phase]);

  const log = (text: string, tone: Line["tone"] = "dim") => setLines((l) => [...l, { text, tone }]);

  const run = async () => {
    const id = ++runId.current;
    const alive = () => runId.current === id;
    setRunning(true); setLines([]); setVerdict(null); setLeaked(null); setQubits(0);
    setPhase("idle");

    // 1. harvest + Shor
    setCaption("A quantum computer harvests your public key from the chain.");
    log("> attacker: harvesting secp256k1 public key from chain history", "dim");
    await sleep(900);
    if (!alive()) return;
    setPhase("charge");
    setCaption("Running Shor's algorithm against the classical key…");
    log("> shor: factoring elliptic-curve discrete log (simulated)", "amber");
    const t0 = performance.now();
    while (performance.now() - t0 < 3200 && alive()) {
      setQubits(Math.floor(((performance.now() - t0) / 3200) * 2330));
      await sleep(60);
    }
    setQubits(2330);

    // 2. crack
    if (!alive()) return;
    setPhase("crack");
    setCaption("The classical key is collapsing.");
    log("> shor: key recovered", "red");
    for (let i = 0; i < 14 && alive(); i++) { setLeaked(fakeKey()); await sleep(90); }
    await sleep(500);

    // 3. shatter + real backend call
    if (!alive()) return;
    setPhase("shatter");
    setCaption("Classical security is gone. Attacker signs a transaction draining the wallet.");
    log("> attacker: classical private key LEAKED (demo key, not yours)", "red");
    log("> attacker: broadcasting drain tx signed with classical key only", "red");
    const call: Promise<DrillResult | { error: string }> = fetch("/api/drill", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ live }),
    }).then((r) => r.json()).catch((e) => ({ error: String(e) }));
    await sleep(1500);

    // 4. defences engage
    if (!alive()) return;
    setPhase("shield");
    setCaption("AfterKey's defences engage.");
    const res = await call;
    if (!alive()) return;
    if ("error" in res) {
      log(`> drill backend error: ${res.error}`, "amber");
      setVerdict({ title: "DRILL INCOMPLETE", body: res.error, tone: "amber" });
      setRunning(false);
      return;
    }

    log(`> policy engine: evaluating ${res.drainAmount} QOR drain (real rules, no AI)`, "cyan");
    for (const c of res.policy.checks) {
      await sleep(260);
      if (!alive()) return;
      log(`  ${c.passed ? "✓" : "✗"} ${c.rule}: ${c.detail}`, c.passed ? "dim" : "red");
    }
    await sleep(300);
    log(res.policy.allowed ? "> policy: ALLOWED" : "> policy: BLOCKED before signing", res.policy.allowed ? "amber" : "green");

    await sleep(500);
    const ch = res.chain;
    log(`> chain (${ch.mode}): ${ch.message}`, ch.rejected ? "green" : "amber");
    if (ch.hash) log(`  tx ${ch.hash}`, "dim");

    if (!res.policy.allowed && ch.rejected) {
      setVerdict({
        title: "ATTACK STOPPED, TWICE",
        body: ch.mode === "live" && ch.conclusive
          ? "The policy engine refused the drain, and the live chain rejected a classical-only signature. The leaked key alone moved nothing."
          : ch.mode === "live"
            ? "The policy engine refused the drain. The chain also refused the classical-only probe, but its error did not clearly name the post-quantum signature, so treat that part as inconclusive."
            : "The policy engine refused the drain. The chain-level rejection shown above is simulated; enable the live probe to test it on testnet.",
        tone: "green",
      });
    } else if (!res.policy.allowed) {
      setVerdict({
        title: "BLOCKED BY POLICY ONLY",
        body: "The policy engine stopped the drain, but the chain accepted a classical-only signature on this testnet, so hybrid signing is not being enforced here.",
        tone: "amber",
      });
    } else {
      setVerdict({ title: "POLICY ALLOWED THE DRAIN", body: "Your limits are higher than the balance. Lower them to see the block.", tone: "amber" });
    }
    setCaption("Post-quantum lattice shield holds.");
    setRunning(false);
  };

  /* ---- Act II: real on-chain key rotation on an isolated demo account ---- */
  const [rekeyBusy, setRekeyBusy] = useState(false);
  const [keyCard, setKeyCard] = useState<{ oldFp?: string; newFp?: string; code?: string; tx?: string; explorer?: string; verified?: boolean; revealed?: boolean } | null>(null);

  const recover = async () => {
    const id = ++runId.current;
    const alive = () => runId.current === id;
    setRekeyBusy(true); setKeyCard(null); setVerdict(null);
    setPhase("charge");
    setCaption("Recovering: rotating to a fresh post-quantum key on the real chain.");
    const call = async (step: string) => {
      try {
        const r = await fetch("/api/rekey", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ step }) });
        return await r.json();
      } catch (e) { return { error: String(e) }; }
    };
    const fail = (msg: string) => {
      log(`> rekey failed: ${msg}`, "red");
      setVerdict({ title: "RECOVERY INCOMPLETE", body: msg, tone: "amber" });
      setPhase("idle"); setRekeyBusy(false);
    };

    log("", "dim");
    log("══ ACT II · RECOVER ══", "cyan");
    log("> preparing an isolated demo account (first run creates, funds and registers it)", "dim");
    const st = await call("setup");
    if (!alive()) return;
    if (st.error) return fail(st.error);
    (st.steps as string[] | undefined)?.forEach((s) => log(`  · ${s}`, "dim"));
    log(`> active post-quantum key on chain: ${st.fingerprint}`, "cyan");
    setKeyCard({ oldFp: st.fingerprint });

    log("> generating a recovery code: a second 256-bit secret the classical key knows nothing about", "amber");
    await sleep(700);
    log("> dual-signing the rotation with the OLD and the NEW ML-DSA-87 keys, then broadcasting…", "amber");
    const rot = await call("rotate");
    if (!alive()) return;
    if (rot.error) return fail(rot.error);
    log(`> MsgRotatePQCKey included on chain · tx ${rot.txHash}`, "green");
    log(`  old signature ${rot.signatures.old ? "✓" : "✗"}  new signature ${rot.signatures.new ? "✓" : "✗"} (verified locally before sending)`, "dim");
    log(rot.verifiedOnChain ? `> chain now reports the NEW key: ${rot.newFingerprint}` : "> broadcast succeeded; on-chain key readback did not match yet", rot.verifiedOnChain ? "green" : "amber");
    setKeyCard({ oldFp: rot.oldFingerprint, newFp: rot.newFingerprint, code: rot.recoveryCode, tx: rot.txHash, explorer: rot.explorer, verified: rot.verifiedOnChain });
    setPhase("shield");

    await sleep(600);
    log("> proving the old key is dead: signing a transaction with it…", "amber");
    const pr = await call("probe");
    if (!alive()) return;
    if (pr.error) log(`> probe error: ${pr.error}`, "amber");
    else if (pr.refused) log(`> old key REFUSED (${pr.source}): ${pr.message}`, "green");
    else log("> the old key was still accepted; rotation did not take effect", "red");

    setVerdict(pr.refused
      ? { title: "KEY ROTATED · OLD KEY DEAD", body: "A real MsgRotatePQCKey replaced the account's post-quantum key. Whoever held the old key can no longer sign for this account. Save the recovery code; it is shown only once.", tone: "green" }
      : { title: "ROTATED, PROBE INCONCLUSIVE", body: pr.error ?? "The rotation landed, but the old-key probe did not clearly fail. Check the transaction on the explorer.", tone: "amber" });
    setCaption("A new key. The old one is dead.");
    setRekeyBusy(false);
  };

  const reset = () => {
    runId.current++;
    setRunning(false); setRekeyBusy(false); setKeyCard(null); setPhase("idle"); setLines([]); setVerdict(null); setLeaked(null); setQubits(0);
    setCaption("Simulate a quantum attacker holding your leaked classical key.");
  };

  return (
    <div className="relative h-full w-full overflow-hidden">
      <QuantumCore phase={phase} />

      {/* title */}
      <div className="absolute top-8 left-6 md:left-10 pointer-events-none">
        <div className="text-[13px] tracking-[0.4em] font-mono" style={{ color: "var(--cyan)" }}>Q-DAY DRILL</div>
        <h1 className="mt-2 text-3xl font-light tracking-tight" style={{ color: "#eaf6ff" }}>
          What happens the day<br />your key breaks?
        </h1>
      </div>

      <button onClick={toggleSound} className="absolute left-6 md:left-10 top-[9.5rem] text-[13px] tracking-[0.3em] font-mono transition-opacity hover:opacity-60"
        style={{ color: soundOn ? "var(--cyan)" : "var(--text-3)" }}>
        ♪ SOUND {soundOn ? "ON" : "OFF"}
      </button>

      {/* qubit + leaked key HUD */}
      <div className="absolute top-8 right-6 md:right-10 text-right font-mono space-y-2 pointer-events-none">
        <div>
          <div className="text-[12px] tracking-[0.3em]" style={{ color: "var(--text-3)" }}>LOGICAL QUBITS (SIM)</div>
          <div className="text-2xl tabular-nums" style={{ color: phase === "charge" ? "var(--amber)" : "var(--text-2)" }}>
            {qubits.toLocaleString()}
          </div>
        </div>
        {leaked && (
          <div className="max-w-[320px] break-all text-[13px] leading-snug" style={{ color: "var(--red)" }}>
            {leaked}
            <div className="mt-0.5 tracking-widest" style={{ color: "var(--text-3)" }}>DEMO KEY · NOT YOURS</div>
          </div>
        )}
      </div>

      {/* on-chain key card (Act II) */}
      {keyCard && (
        <div className="absolute right-6 md:right-10 top-32 w-[340px] rounded-xl p-4 font-mono backdrop-blur-md animate-fade-up"
          style={{ background: "rgba(4,10,18,0.78)", border: "1px solid var(--border-light)" }}>
          <div className="text-[12px] tracking-[0.3em]" style={{ color: "var(--text-3)" }}>ON-CHAIN POST-QUANTUM KEY</div>
          <div className="mt-2 text-[15px] tracking-wider" style={{ color: keyCard.newFp ? "var(--red)" : "var(--cyan)", textDecoration: keyCard.newFp ? "line-through" : "none", opacity: keyCard.newFp ? 0.6 : 1 }}>
            {keyCard.oldFp ?? "…"}
          </div>
          {keyCard.newFp && (
            <div className="mt-1 text-[14px] tracking-wider animate-fade-up" style={{ color: "var(--green)" }}>
              {keyCard.newFp} {keyCard.verified ? "✓" : ""}
            </div>
          )}
          {keyCard.code && (
            <div className="mt-3">
              <div className="flex items-center justify-between text-[12px] tracking-[0.25em]" style={{ color: "var(--amber)" }}>
                <span>RECOVERY CODE · SHOWN ONCE</span>
                <span className="flex gap-3">
                  <button onClick={() => setKeyCard((k) => k && { ...k, revealed: !k.revealed })}>{keyCard.revealed ? "HIDE" : "REVEAL"}</button>
                  <button onClick={() => { try { navigator.clipboard.writeText(keyCard.code!); } catch { /* clipboard blocked */ } }}>COPY</button>
                </span>
              </div>
              <div className="mt-1.5 break-all text-[13px] leading-snug select-all"
                style={{ color: "#ffd9a0", filter: keyCard.revealed ? "none" : "blur(6px)", transition: "filter .3s" }}>
                {keyCard.code}
              </div>
            </div>
          )}
          {keyCard.explorer && (
            <a href={keyCard.explorer} target="_blank" rel="noreferrer" className="mt-3 block text-[13px] tracking-wider underline" style={{ color: "var(--cyan)" }}>
              VIEW ROTATION TX ↗
            </a>
          )}
        </div>
      )}

      {/* terminal */}
      {lines.length > 0 && (
        <div className="absolute right-6 md:right-10 bottom-6 w-[420px] max-h-[44%] overflow-y-auto scroll-thin rounded-lg p-3 font-mono text-[10.5px] leading-relaxed backdrop-blur-md"
          style={{ background: "rgba(4,10,18,0.72)", border: "1px solid var(--border-light)" }}>
          {lines.map((l, i) => (
            <div key={i} className="animate-fade-in" style={{ color: TONE[l.tone] }}>{l.text}</div>
          ))}
        </div>
      )}

      {/* caption + controls */}
      <div className="absolute left-6 md:left-10 bottom-8 max-w-md">
        <p className="text-sm mb-4 transition-opacity" style={{ color: "var(--text-2)" }}>{caption}</p>

        {verdict && (
          <div className="mb-4 rounded-lg p-3 animate-fade-up"
            style={{
              background: verdict.tone === "green" ? "var(--green-glow)" : "var(--amber-glow)",
              border: `1px solid ${verdict.tone === "green" ? "rgba(121,201,164,0.35)" : "rgba(227,178,90,0.35)"}`,
            }}>
            <div className="text-[14px] font-bold tracking-[0.25em]" style={{ color: verdict.tone === "green" ? "var(--green)" : "var(--amber)" }}>
              {verdict.title}
            </div>
            <div className="mt-1 text-[15px] leading-relaxed" style={{ color: "var(--text)" }}>{verdict.body}</div>
          </div>
        )}

        {verdict && !running && !rekeyBusy && !keyCard && (
          <button onClick={recover}
            className="mb-3 px-5 py-2.5 rounded-full text-[14px] font-semibold tracking-[0.25em] transition-all"
            style={{ background: "transparent", color: "var(--green)", border: "1px solid rgba(121,201,164,0.55)", boxShadow: "0 0 24px rgba(121,201,164,0.18)" }}>
            ACT II · ROTATE TO A FRESH KEY →
          </button>
        )}

        <div className="flex items-center gap-3">
          <button onClick={run} disabled={running || rekeyBusy}
            className="px-5 py-2.5 rounded-full text-[14px] font-semibold tracking-[0.25em] transition-all disabled:opacity-40"
            style={{ background: "#eaf6ff", color: "#02101c" }}>
            {running ? "DRILL RUNNING…" : lines.length ? "RUN AGAIN" : "LEAK MY KEY"}
          </button>
          {(running || lines.length > 0) && (
            <button onClick={reset} className="text-[13px] tracking-[0.25em]" style={{ color: "var(--text-3)" }}>RESET</button>
          )}
        </div>

        <label className="mt-4 flex items-start gap-2 text-[13px] cursor-pointer select-none" style={{ color: "var(--text-3)" }}>
          <input type="checkbox" checked={live} disabled={running} onChange={(e) => setLive(e.target.checked)} className="mt-0.5" />
          <span>
            Live chain probe: broadcast a real classical-only dust transaction (1 uqor to yourself) to testnet and
            report exactly what the chain says. Off = rejection is simulated and labelled as such.
          </span>
        </label>
      </div>
    </div>
  );
}
