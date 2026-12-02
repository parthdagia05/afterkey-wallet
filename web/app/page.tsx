"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Shards from "./components/Shards";
import { audio } from "@/lib/audio";
import { T, clamp, ease, lerp, phaseAt, seg, win, type StoryRef } from "@/lib/story";

// The WebGL scene is client-only and code-split so the gate can render instantly.
const Scene3D = dynamic(() => import("./components/Scene3D"), { ssr: false });

const DISPLAY = { fontFamily: "var(--font-display), system-ui, sans-serif" } as const;
const READOUT = { fontFamily: "var(--font-readout), ui-monospace, monospace" } as const;
const BLUE = "linear-gradient(90deg,#3b5bf0,#35a7f4)";
const SPRING = "cubic-bezier(0.2, 0.7, 0.1, 1)";

function Accent({ children }: { children: React.ReactNode }) {
  return <span style={{ backgroundImage: BLUE, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>{children}</span>;
}

function HexButton({ children, href, light, onClick, disabled }: { children: React.ReactNode; href?: string; light?: boolean; onClick?: () => void; disabled?: boolean }) {
  const c = light ? "#0a1018" : "#fff";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const Tag: any = href ? Link : "button";
  return (
    <Tag href={href} onClick={onClick} disabled={disabled} onMouseEnter={() => audio.play("blip")}
      className="relative inline-flex items-center px-8 h-9 text-[13px] tracking-wide transition-opacity hover:opacity-70 disabled:opacity-40" style={{ ...DISPLAY, color: c }}>
      <svg className="absolute left-0 top-0 h-full" width="14" viewBox="0 0 14 36" fill="none" stroke={c} strokeWidth="1" preserveAspectRatio="none" aria-hidden><path d="M13 .5 .8 18 13 35.5" /></svg>
      <svg className="absolute right-0 top-0 h-full" width="14" viewBox="0 0 14 36" fill="none" stroke={c} strokeWidth="1" preserveAspectRatio="none" aria-hidden><path d="M1 .5 13.2 18 1 35.5" /></svg>
      <span className="absolute left-3 right-3 top-0 h-px" style={{ background: c, opacity: 0.55 }} />
      <span className="absolute left-3 right-3 bottom-0 h-px" style={{ background: c, opacity: 0.55 }} />
      {children}
    </Tag>
  );
}

/** Headline that reveals word by word: rise, de-blur, fade, on a long ease-out. */
function Words({ text, on, delay = 0, accent }: { text: string; on: boolean; delay?: number; accent?: string }) {
  return (
    <>
      {text.split(" ").map((w, i) => {
        const node = (
          <span key={i} className="inline-block"
            style={{
              opacity: on ? 1 : 0, transform: on ? "none" : "translateY(0.55em)", filter: on ? "none" : "blur(10px)",
              transition: `opacity 1.1s ${SPRING} ${delay + i * 0.12}s, transform 1.3s ${SPRING} ${delay + i * 0.12}s, filter 1.1s ${SPRING} ${delay + i * 0.12}s`,
            }}>
            {w}&nbsp;
          </span>
        );
        return accent && w.replace(/[.,]/g, "") === accent ? <Accent key={i}>{node}</Accent> : node;
      })}
    </>
  );
}

/* ---------- blueprint line art (white scene) ---------- */
function roundedPoly(pts: [number, number][], r: number) {
  const n = pts.length;
  let d = "";
  const f = (v: number) => Math.round(v * 10) / 10;
  for (let i = 0; i < n; i++) {
    const [px, py] = pts[(i + n - 1) % n], [cx, cy] = pts[i], [nx, ny] = pts[(i + 1) % n];
    const l1 = Math.hypot(cx - px, cy - py), l2 = Math.hypot(nx - cx, ny - cy);
    const a: [number, number] = [cx + ((px - cx) / l1) * r, cy + ((py - cy) / l1) * r];
    const b: [number, number] = [cx + ((nx - cx) / l2) * r, cy + ((ny - cy) / l2) * r];
    d += `${i === 0 ? "M" : "L"}${f(a[0])} ${f(a[1])} Q${f(cx)} ${f(cy)} ${f(b[0])} ${f(b[1])} `;
  }
  return d + "Z";
}
const HEX_PTS = (cx: number, cy: number, rx: number, ry: number): [number, number][] =>
  [0, 1, 2, 3, 4, 5].map((i) => {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    return [Math.round((cx + Math.cos(a) * rx) * 10) / 10, Math.round((cy + Math.sin(a) * ry) * 10) / 10] as [number, number];
  });

function Blueprint({ draw, active }: { draw: number; active: number }) {
  const S = { fill: "none", stroke: "#8b9199", strokeWidth: 2, pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - draw, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 1000 700" className="w-full h-full" aria-hidden>
      <g>
        <path d={roundedPoly(HEX_PTS(470, 400, 330, 190), 34)} {...S} />
        <path d={roundedPoly(HEX_PTS(470, 440, 330, 190), 34)} {...S} strokeOpacity={0.5} />
        <path d={roundedPoly(HEX_PTS(500, 300, 330, 190), 34)} {...S} />
        <path d="M170 300 L140 400 M830 300 L800 400 M500 490 L470 530" {...S} strokeOpacity={0.5} />
        <ellipse cx="400" cy="345" rx="70" ry="34" {...S} />
        <ellipse cx="400" cy="331" rx="70" ry="34" {...S} />
        <path d="M330 333 L330 372 Q335 394 400 396 Q465 394 470 372 L470 333" {...S} strokeOpacity={0.5} />
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={560 + i * 22} y={470 + i * 12} width="34" height="12" rx="6" {...S} strokeOpacity={0.55} />
        ))}
        <path d="M720 90 L880 250" {...S} stroke="#b8bdc4" />
        <path d="M700 120 L740 80 M860 270 L900 230" {...S} stroke="#b8bdc4" />
        <path d="M60 280 Q40 420 120 500 L210 580" {...S} stroke="#c9cdd2" strokeWidth={8} />
      </g>
      <rect x="150" y="610" width="82" height="82" fill="none" stroke="#9aa0a8" strokeWidth="1.5" opacity={draw} />
      <text x="166" y="665" fill="#222" fontSize="40" fontWeight="300" opacity={draw} style={DISPLAY}>ML</text>
      <text x="210" y="632" fill="#222" fontSize="11" opacity={draw} style={READOUT}>87</text>
      <line x1="232" y1="651" x2="352" y2="651" stroke="#aab0b6" strokeWidth="1.5" opacity={draw} />
      <rect x="348" y="647" width="8" height="8" fill="#aab0b6" opacity={draw} />
      <g transform="translate(44 70)" opacity={draw}>
        <polygon points="18,0 36,10 36,30 18,40 0,30 0,10" fill="none" stroke="#8b9199" />
        {[0, 1, 2, 3].map((i) => (
          <circle key={i} cx="18" cy={62 + i * 18} r="5" fill={i === Math.min(active, 2) ? "#111" : "none"} stroke="#8b9199" />
        ))}
      </g>
    </svg>
  );
}

const BULLETS = ["Hybrid ML-DSA-87 signing", "Policy engine, zero AI", "An agent that only asks"];

/* ---------- companion phone: the real AfterKey flow, illustrative data ---------- */
function PhoneMock({ c }: { c: number }) {
  const at = (a: number) => {
    const v = ease(seg(c, a, a + 0.08));
    return { opacity: v, transform: `translateY(${(1 - v) * 10}px)` } as const;
  };
  const check = (label: string, a: number) => (
    <div style={{ ...at(a), color: "#8fb3c8" }} className="flex items-center gap-1.5"><span style={{ color: "#00e6a7" }}>✓</span>{label}</div>
  );
  return (
    <div className="relative rounded-[2.6rem] p-[7px]" style={{
      width: "min(290px, 68vw)", aspectRatio: "9 / 19",
      background: "linear-gradient(145deg,#2a3a52,#0b121b 40%,#243247)", boxShadow: "0 30px 90px rgba(0,0,0,0.6), 0 0 0 1px rgba(150,190,230,0.15) inset",
    }}>
      <div className="relative h-full w-full overflow-hidden rounded-[2.2rem] px-4 pt-9 pb-4 flex flex-col gap-2.5" style={{ background: "radial-gradient(120% 70% at 50% 0%, #0d2b4a 0%, #060d16 60%)", ...READOUT, fontSize: 10.5 }}>
        <div className="absolute left-1/2 top-2 h-4 w-20 -translate-x-1/2 rounded-full" style={{ background: "#020407" }} />
        <div className="flex justify-between text-[9px] tracking-[0.18em]" style={{ color: "#6f8ea6" }}>
          <span>AK-87<br /><span style={{ color: "#e8f4ff", fontSize: 11 }}>PROTECTED</span></span>
          <span className="text-right">ADDRESS<br /><span style={{ color: "#e8f4ff" }}>qor1…x7k2</span></span>
        </div>
        <div className="mx-auto my-1 grid place-items-center rounded-full" style={{ width: 74, height: 74, border: "1px solid rgba(0,230,167,0.45)", boxShadow: "0 0 28px rgba(0,230,167,0.25)" }}>
          <svg width="30" height="30" viewBox="0 0 20 20" aria-hidden><polygon points="10,1 18,5.5 18,14.5 10,19 2,14.5 2,5.5" fill="#0b1c2b" stroke="#00e6a7" strokeWidth="1" /></svg>
        </div>
        <div className="flex justify-between text-[9px] tracking-[0.18em]" style={{ color: "#6f8ea6" }}>
          <span>HYBRID MODE<br /><span style={{ color: "#00e6a7", fontSize: 11 }}>REQUIRED</span></span>
          <span className="text-right">MAX / TX<br /><span style={{ color: "#e8f4ff", fontSize: 11 }}>50 QOR</span></span>
        </div>
        <div className="mt-1 flex flex-col gap-2 text-[10.5px]" style={{ color: "#dfe9f2" }}>
          <div className="self-end max-w-[85%] rounded-xl rounded-br-sm px-2.5 py-1.5" style={{ ...at(0.1), background: "#1c3550" }}>Send 5 QOR to Alice</div>
          <div className="flex flex-col gap-1">
            {check("within 50 QOR per tx", 0.28)}
            {check("under daily limit", 0.34)}
            {check("known contact", 0.4)}
          </div>
          <div className="rounded-lg px-2 py-1.5 text-[9.5px] tracking-wide" style={{ ...at(0.5), background: "rgba(0,230,167,0.1)", border: "1px solid rgba(0,230,167,0.35)", color: "#00e6a7" }}>
            SIGNED · secp256k1 + ML-DSA-87
          </div>
          <div className="self-end max-w-[85%] rounded-xl rounded-br-sm px-2.5 py-1.5" style={{ ...at(0.64), background: "#1c3550" }}>Send 500 QOR to 0x9c…</div>
          <div className="rounded-lg px-2 py-1.5 text-[9.5px] tracking-wide" style={{ ...at(0.8), background: "rgba(255,77,106,0.1)", border: "1px solid rgba(255,77,106,0.4)", color: "#ff6b84" }}>
            BLOCKED · exceeds 50 QOR per tx
          </div>
        </div>
        <div className="mt-auto text-center text-[8px] tracking-[0.25em]" style={{ color: "#3f566b" }}>ILLUSTRATIVE</div>
      </div>
    </div>
  );
}

/* ---------- page ---------- */
export default function Story() {
  const scroller = useRef<HTMLDivElement>(null);
  const phone = useRef<HTMLDivElement>(null);
  const [p, setP] = useState(0);
  const target = useRef(0);
  const cur = useRef(0);
  const mouse = useRef({ x: 0, y: 0, sx: 0, sy: 0 });
  const story = useRef<StoryRef>({ p: 0, phase: "idle", policy: 0, blocked: 0, reduced: false, mobile: false });

  const [mounted, setMounted] = useState(false);
  const [webgl, setWebgl] = useState(true);
  const [ready, setReady] = useState(false);
  const [gate, setGate] = useState(true);
  const [entered, setEntered] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [auto, setAuto] = useState(false);

  // environment: mobile / reduced motion / WebGL support
  useEffect(() => {
    story.current.mobile = window.matchMedia("(max-width: 768px), (pointer: coarse)").matches;
    story.current.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let ok = true;
    try { const c = document.createElement("canvas"); ok = !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { ok = false; }
    setWebgl(ok);
    if (!ok) setReady(true);
    setMounted(true);
    if (process.env.NODE_ENV !== "production") (window as unknown as { __story: unknown }).__story = story.current;
    if (audio.started) { setGate(false); setSoundOn(audio.enabled); setEntered(true); }
    // never strand the visitor behind the gate if the GPU is slow
    const bail = setTimeout(() => setReady(true), 9000);
    return () => clearTimeout(bail);
  }, []);

  const enter = (withSound: boolean) => {
    if (withSound) { audio.start(); audio.play("power"); }
    setSoundOn(withSound && audio.enabled);
    setGate(false);
    setTimeout(() => setEntered(true), 250);
  };
  const toggleSound = () => {
    if (!audio.started) audio.start(); else audio.setEnabled(!audio.enabled);
    setSoundOn(audio.enabled);
  };

  useEffect(() => {
    const el = scroller.current!;
    const onScroll = () => {
      const max = el.scrollHeight - el.clientHeight;
      target.current = max > 0 ? el.scrollTop / max : 0;
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    const onMove = (e: MouseEvent) => {
      mouse.current.x = (e.clientX / window.innerWidth - 0.5) * 2;
      mouse.current.y = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    let raf = 0;
    let last = performance.now();
    const tick = () => {
      // frame-rate independent inertia: same feel at 30fps and 144fps
      const now = performance.now();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const k = story.current.reduced ? 1 : 1 - Math.pow(1 - 0.075, dt * 60);
      const d = target.current - cur.current;
      if (Math.abs(d) > 0.00012) {
        cur.current += d * k;
        const v = cur.current;
        const s = story.current;
        s.p = v; s.phase = phaseAt(v);
        s.policy = win(v, ...T.policy); s.blocked = seg(v, 0.36, 0.4);
        setP(v);
      }
      const m = mouse.current;
      m.sx += (m.x - m.sx) * 0.04; m.sy += (m.y - m.sy) * 0.04;
      if (phone.current && !story.current.reduced) phone.current.style.transform = `translate3d(${(-m.sx * 14).toFixed(2)}px, ${(-m.sy * 10).toFixed(2)}px, 0)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { el.removeEventListener("scroll", onScroll); window.removeEventListener("mousemove", onMove); cancelAnimationFrame(raf); };
  }, []);


  /* Auto-play: scrolls the whole story at a watchable pace. Any wheel / touch / key press hands control back. */
  useEffect(() => {
    if (!auto) return;
    const el = scroller.current!;
    // [seconds, scroll progress]: slower through the policy close-up and the Q-Day attack
    const PACE: [number, number][] = [[0, 0], [6, 0.1], [18, 0.31], [26, 0.46], [38, 0.62], [70, 0.93], [78, 1]];
    const max = () => el.scrollHeight - el.clientHeight;
    const cur = max() > 0 ? el.scrollTop / max() : 0;
    let t0 = 0;
    for (let i = 0; i < PACE.length - 1; i++) {
      const [ta, pa] = PACE[i], [tb, pb] = PACE[i + 1];
      if (cur >= pa && cur <= pb) { t0 = ta + ((cur - pa) / (pb - pa)) * (tb - ta); break; }
    }
    const start = performance.now();
    let raf = 0;
    const tick = () => {
      const t = t0 + (performance.now() - start) / 1000;
      let p = 1;
      for (let i = 0; i < PACE.length - 1; i++) {
        const [ta, pa] = PACE[i], [tb, pb] = PACE[i + 1];
        if (t >= ta && t < tb) { p = pa + ((t - ta) / (tb - ta)) * (pb - pa); break; }
      }
      el.scrollTop = p * max();
      if (t >= PACE[PACE.length - 1][0]) { setAuto(false); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const stop = () => setAuto(false);
    const evs = ["wheel", "touchstart", "keydown"] as const;
    evs.forEach((e) => window.addEventListener(e, stop, { passive: true }));
    return () => { cancelAnimationFrame(raf); evs.forEach((e) => window.removeEventListener(e, stop)); };
  }, [auto]);

  /* scenes */
  const heroA = 1 - ease(seg(p, T.hero[0], T.hero[1]));
  const bpA = win(p, ...T.blueprint);
  const polA = win(p, ...T.policy);
  const compA = win(p, ...T.companion);
  const coreA = win(p, ...T.core);
  const finA = ease(seg(p, T.finale[0], T.finale[1]));
  const whiteA = Math.max(bpA, finA);
  const onWhite = whiteA > 0.5;
  const canvasA = Math.max(1 - ease(seg(p, 0.44, 0.47)), 0.45 * compA, coreA);
  const canvasOn = canvasA > 0.01 && webgl;
  const phase = phaseAt(p);

  /* sound: drone follows scroll, stingers fire on scene / phase changes */
  const sceneIdx = p < 0.11 ? 0 : p < 0.31 ? 1 : p < 0.46 ? 2 : p < 0.62 ? 3 : p < 0.94 ? 4 : 5;
  useEffect(() => { audio.setProgress(p); }, [p]);
  const prevPhase = useRef(phase);
  useEffect(() => {
    if (prevPhase.current !== phase && phase !== "idle") audio.play(phase);
    prevPhase.current = phase;
  }, [phase]);
  const prevScene = useRef(0);
  useEffect(() => {
    if (prevScene.current !== sceneIdx) audio.play(sceneIdx === 5 ? "chime" : "whoosh");
    prevScene.current = sceneIdx;
  }, [sceneIdx]);

  const temp = lerp(24, -273, p);
  const fg = onWhite ? "#0a1018" : "#cfe3f5";
  const bulletIdx = clamp(Math.floor(seg(p, 0.17, 0.29) * 3), 0, 2);
  const compC = seg(p, 0.49, 0.6);

  const attack =
    phase === "idle" ? null
    : phase === "charge" ? { h: "Q-Day arrives.", s: "A quantum computer runs Shor's algorithm against your classical key." }
    : phase === "crack" ? { h: "The classical key falls.", s: "secp256k1 collapses. Anyone holding the leaked key can sign as you." }
    : phase === "shatter" ? { h: "Every classical signature is forgeable.", s: "On its own, that key could now drain the wallet." }
    : { h: "The lattice doesn't.", s: "ML-DSA-87 is not broken by Shor's algorithm. A classical-only signature isn't enough." };

  const fadeUp = (a: number) => ({ opacity: a, transform: `translateY(${(1 - a) * 30}px)`, filter: `blur(${(1 - a) * 10}px)` });
  const coreHead = win(p, 0.63, 0.66, 0.69, 0.71);

  return (
    <div ref={scroller} tabIndex={0} aria-label="AfterKey story. Scroll to explore." className="fixed inset-0 overflow-x-hidden outline-none"
      style={{ background: "#01040a", scrollbarWidth: "none", overflowY: gate ? "hidden" : "auto" }}>
      <h1 className="sr-only">AfterKey: a quantum-safe wallet that thinks before it signs. Hybrid ML-DSA-87 signatures, a deterministic policy engine, and an AI agent that only asks.</h1>
      <div style={{ height: "1000vh" }} />

      <div className="fixed inset-0 overflow-hidden">
        {/* 3D world (entrance fade is separate from the scroll-driven opacity) */}
        <div className="absolute inset-0" aria-hidden style={{ opacity: entered ? 1 : 0, transition: "opacity 2.2s ease" }}>
          <div className="absolute inset-0" style={{ opacity: webgl ? canvasA : 0 }}>
            {mounted && webgl && <Scene3D story={story} visible={canvasOn} onReady={() => setReady(true)} />}
          </div>
        </div>

        {/* nebula: screen-blended over the canvas so the 3D stays opaque and bloom stays clean */}
        <div className="absolute inset-0 pointer-events-none" aria-hidden style={{
          mixBlendMode: "screen", opacity: entered ? 1 : 0, transition: "opacity 2.2s ease",
          background: "radial-gradient(60% 55% at 6% 100%, rgba(18,120,160,0.5), transparent 70%), radial-gradient(45% 40% at 100% 92%, rgba(20,110,140,0.32), transparent 70%), radial-gradient(40% 35% at 90% 0%, rgba(25,60,140,0.22), transparent 70%)",
        }} />

        {/* white overlay (blueprint + finale) */}
        <div className="absolute inset-0" aria-hidden style={{ background: "#f3f6f9", opacity: whiteA }} />

        {/* blueprint */}
        <div className="absolute inset-0" aria-hidden style={{ opacity: bpA }}>
          <div className="absolute inset-0 flex items-center justify-center px-[6%] md:px-[10%]">
            <div className="w-full max-w-[1100px] h-[70vh] md:h-[80vh]">
              <Blueprint draw={ease(seg(p, 0.13, 0.22))} active={bulletIdx} />
            </div>
          </div>
          <div className="absolute right-0 bottom-[8vh] md:bottom-[12vh] w-[min(88vw,520px)] md:w-[min(36vw,520px)] py-8 md:py-12 pl-8 md:pl-12 pr-6" style={{ background: "rgba(0,0,0,0.035)" }}>
            {BULLETS.map((b, i) => (
              <div key={b} className="relative text-[clamp(18px,2.2vw,32px)] leading-tight py-2.5 transition-all duration-500"
                style={{ ...DISPLAY, color: i === bulletIdx ? "#0a1018" : "#c3c8ce", paddingLeft: 30 }}>
                {i === bulletIdx && <span className="absolute left-0 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full" style={{ background: "#3a9bf2" }} />}
                {b}
              </div>
            ))}
          </div>
        </div>

        {/* hero: words reveal in sequence on entrance, then drift away with scroll */}
        <div className="absolute inset-0 pointer-events-none" style={{ opacity: heroA, transform: `translateY(${-seg(p, 0.02, 0.1) * 60}px)`, filter: `blur(${(1 - heroA) * 10}px)` }}>
          <div className="absolute left-[51%] max-md:left-[6%] bottom-[24vh] max-md:bottom-[28vh] text-[clamp(2.4rem,5.4vw,5.2rem)] max-md:text-[clamp(2.2rem,10vw,3.4rem)] leading-[1.05] font-light text-white" style={DISPLAY} aria-hidden>
            <Words text="The wallet" on={entered} delay={0.35} /><br /><Words text="that thinks" on={entered} delay={0.75} />
          </div>
          <div className="absolute right-[3.5%] max-md:right-[6%] bottom-[7vh] text-right text-[clamp(2.4rem,5.4vw,5.2rem)] max-md:text-[clamp(2.2rem,10vw,3.4rem)] leading-[1.05] font-light text-white" style={DISPLAY} aria-hidden>
            <Words text="before" on={entered} delay={1.2} /><br /><Words text="it signs." on={entered} delay={1.5} />
          </div>
          <div className="absolute left-5 bottom-5 text-[15px] text-white/90" style={{ ...DISPLAY, opacity: entered ? 1 : 0, transition: "opacity 1.2s ease 2.2s" }}>Scroll</div>
        </div>

        {/* policy close-up headline */}
        <div className="absolute inset-0 pointer-events-none" aria-hidden style={fadeUp(polA)}>
          <h2 className="absolute left-[8%] top-[9vh] text-[clamp(2rem,4.4vw,4.2rem)] leading-[1.05] font-light text-white" style={DISPLAY}>The AI <Accent>asks.</Accent></h2>
          <h2 className="absolute right-[6%] top-[9vh] max-md:top-[19vh] text-right text-[clamp(2rem,4.4vw,4.2rem)] leading-[1.05] font-light text-white" style={DISPLAY}>The rules<br />decide.</h2>
        </div>

        {/* companion phone */}
        <div className="absolute inset-0 pointer-events-none" aria-hidden style={{ opacity: compA }}>
          <div className="absolute inset-0 flex items-center justify-center" style={{ perspective: 1400 }}>
            <div ref={phone}>
              <div style={{ transform: `translateY(${(1 - compA) * 60}px) rotateX(${(1 - compA) * 14}deg) scale(${0.94 + 0.06 * compA})` }}>
                <PhoneMock c={compC} />
              </div>
            </div>
          </div>
          <h2 className="absolute left-[6%] top-[38vh] max-md:top-[9vh] text-[clamp(2rem,4.4vw,4.2rem)] leading-[1.05] font-light text-white" style={{ ...DISPLAY, ...fadeUp(compA) }}>Just<br />say it.</h2>
          <h2 className="absolute right-[6%] top-[52vh] max-md:top-auto max-md:bottom-[6vh] text-right text-[clamp(2rem,4.4vw,4.2rem)] leading-[1.05] font-light text-white" style={{ ...DISPLAY, ...fadeUp(compA) }}>It checks<br /><Accent>before</Accent> it signs.</h2>
        </div>

        {/* crystal scene headline */}
        <div className="absolute inset-0 pointer-events-none" aria-hidden style={fadeUp(coreHead)}>
          <h2 className="absolute left-[8%] top-[6vh] text-[clamp(2rem,4.4vw,4.2rem)] leading-[1.05] font-light text-white" style={DISPLAY}>Two keys,<br /><Accent>one signature.</Accent></h2>
          <h2 className="absolute right-[8%] top-[11vh] max-md:top-[26vh] text-right text-[clamp(2rem,4.4vw,4.2rem)] leading-[1.05] font-light text-white" style={DISPLAY}>secp256k1<br />+ ML-DSA-87</h2>
        </div>

        {/* Q-Day narration */}
        {attack && (
          <div className="absolute left-0 right-0 bottom-[9vh] px-[8%] pointer-events-none" style={{ opacity: coreA }} aria-live="polite">
            <h2 key={attack.h} className="animate-fade-up text-[clamp(1.8rem,4vw,3.6rem)] font-light text-white leading-[1.05]" style={DISPLAY}>
              {phase === "shield" ? <>The <Accent>lattice</Accent> doesn&apos;t.</> : attack.h}
            </h2>
            <p key={attack.s} className="animate-fade-up mt-3 max-w-lg text-[15px] leading-relaxed" style={{ ...DISPLAY, color: "#9fb6c8" }}>{attack.s}</p>
          </div>
        )}

        {/* finale */}
        <div className="absolute inset-0" style={{ opacity: finA, pointerEvents: finA > 0.5 ? "auto" : "none" }}>
          <Shards active={finA} />
          <h2 className="absolute left-[10%] top-[24vh] max-md:top-[16vh] text-[clamp(2rem,4.4vw,4.2rem)] leading-[1.05] font-light" style={{ ...DISPLAY, color: "#05090f" }}>Is this<br />a real wallet?</h2>
          <h2 className="absolute right-[10%] top-[34vh] max-md:top-[34vh] text-right text-[clamp(2rem,4.4vw,4.2rem)] leading-[1.05] font-light" style={{ ...DISPLAY, color: "#05090f" }}>Is this<br />just a <Accent>demo?</Accent></h2>
          <div className="absolute left-0 right-0 bottom-[10vh] flex flex-col items-center gap-5 px-6 text-center">
            <p className="text-[15px]" style={{ ...DISPLAY, color: "#46505a" }}>Neither. It runs on the QoreChain testnet. Try to break it.</p>
            <div className="flex flex-wrap justify-center gap-6">
              <HexButton href="/wallet?view=drill" light>Run the Q-Day drill</HexButton>
              <HexButton href="/wallet" light>Open wallet</HexButton>
            </div>
          </div>
        </div>

        {/* header (fades in after the entrance) */}
        <div style={{ opacity: entered ? 1 : 0, transition: "opacity 1.4s ease 0.4s" }}>
          <div className="absolute left-5 top-5 flex items-center gap-2 leading-[1.05] text-[20px]" style={{ ...DISPLAY, color: fg }}>
            <span>After<br />Key</span>
            <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden><polygon points="10,1 18,5.5 18,14.5 10,19 2,14.5 2,5.5" fill={fg} /></svg>
          </div>
          <div className="absolute right-6 top-5" style={{ opacity: 1 - finA }}>
            <HexButton href="/wallet" light={onWhite}>Open wallet</HexButton>
          </div>
        </div>

        {/* temperature ruler */}
        <div className="absolute inset-0 pointer-events-none" aria-hidden style={{ ...READOUT, color: fg, opacity: entered ? 1 : 0, transition: "opacity 1.4s ease 0.8s" }}>
          <div className="absolute left-0 right-0 h-px" style={{ top: "33.3%", background: fg, opacity: 0.1 }} />
          <div className="absolute left-0 right-0 h-px" style={{ top: "66.6%", background: fg, opacity: 0.1 }} />
          <div className="absolute left-5 text-[9px] tracking-widest opacity-40" style={{ top: "31%" }}>{Math.round(temp + 3)}°C</div>
          <div className="absolute left-5 text-[9px] tracking-widest opacity-40" style={{ top: "64.4%" }}>{Math.round(temp - 3)}°C</div>
          <div className="absolute left-5 text-[9px] tracking-widest opacity-40" style={{ top: "96%" }}>{Math.round(temp - 6)}°C</div>
          <div className="absolute left-0 top-1/2 -translate-y-1/2 flex items-center gap-3">
            <svg width="14" height="30" viewBox="0 0 14 30"><polygon points="0,0 14,15 0,30" fill={fg} /></svg>
            <span className="text-[9px] tracking-widest font-bold" style={{ position: "absolute", left: 19 }}>{Math.round(temp)}°C</span>
          </div>
        </div>

        {/* auto-play: watch the whole story without scrolling */}
        {!gate && finA < 0.5 && (
          <button onClick={() => { if (!audio.started) { /* sound stays as chosen */ } setAuto((a) => !a); }}
            className="absolute left-1/2 -translate-x-1/2 bottom-5 flex items-center gap-2 px-4 py-2 text-[10px] tracking-[0.3em] transition-opacity hover:opacity-60"
            style={{ ...READOUT, color: fg, border: `1px solid ${onWhite ? "rgba(10,16,24,0.35)" : "rgba(207,227,245,0.3)"}`, clipPath: "polygon(10px 0, calc(100% - 10px) 0, 100% 50%, calc(100% - 10px) 100%, 10px 100%, 0 50%)" }}
            aria-pressed={auto} aria-label={auto ? "Stop auto-play" : "Auto-play the story"}>
            <span aria-hidden>{auto ? "■" : "▶"}</span>
            {auto ? "STOP" : "AUTO-PLAY"}
          </button>
        )}

        {/* sound toggle */}
        {!gate && (
          <button onClick={toggleSound} className="absolute right-6 bottom-5 flex items-center gap-2 text-[10px] tracking-[0.3em] transition-opacity hover:opacity-60"
            style={{ ...READOUT, color: fg }} aria-label={soundOn ? "Turn sound off" : "Turn sound on"} aria-pressed={soundOn}>
            <span className="flex items-end gap-[2px] h-3" aria-hidden>
              {[0.5, 1, 0.7, 0.9].map((h, i) => (
                <span key={i} className="w-[2px] rounded-sm" style={{ height: soundOn ? `${h * 100}%` : "2px", background: fg, transition: "height .3s" }} />
              ))}
            </span>
            SOUND {soundOn ? "ON" : "OFF"}
          </button>
        )}

      </div>

      {/* power-on gate: unlocks audio, and holds until the 3D scene is ready */}
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 transition-opacity duration-700"
        style={{ background: "#01040a", opacity: gate ? 1 : 0, pointerEvents: gate ? "auto" : "none" }}>
        <div className="text-[10px] tracking-[0.4em]" style={{ ...READOUT, color: "#5f7d96" }}>AK-87 · {ready ? "STANDBY" : "INITIALISING…"}</div>
        <HexButton onClick={() => enter(true)} disabled={!ready}>Power on AfterKey</HexButton>
        <button onClick={() => enter(false)} disabled={!ready} className="text-[13px] transition-opacity hover:opacity-70 disabled:opacity-40" style={{ ...DISPLAY, color: "#6c8196" }}>
          Enter without sound
        </button>
      </div>
    </div>
  );
}
