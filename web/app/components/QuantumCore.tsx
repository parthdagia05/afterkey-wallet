"use client";

import { useEffect, useRef } from "react";

export type CorePhase = "idle" | "charge" | "crack" | "shatter" | "shield";

interface Spark {
  x: number; y: number; vx: number; vy: number;
  life: number; max: number; r: number; c: [number, number, number];
}

const COLORS: Record<CorePhase, [number, number, number]> = {
  idle: [0, 180, 216],
  charge: [255, 167, 38],
  crack: [255, 77, 106],
  shatter: [255, 77, 106],
  shield: [0, 230, 167],
};

const TEMP_MARKER: Record<CorePhase, number> = { idle: 0.5, charge: 0.62, crack: 0.78, shatter: 0.2, shield: 0.92 };
const TEMP_LABELS = [
  { at: 0.08, text: "-264°C" },
  { at: 0.3, text: "-268°C" },
  { at: 0.5, text: "-270°C" },
  { at: 0.72, text: "-272°C" },
  { at: 0.92, text: "-273°C" },
];

// Fixed jitter so the crystal shape is stable between frames.
const CRYSTAL = Array.from({ length: 11 }, (_, i) => 0.82 + 0.18 * Math.abs(Math.sin(i * 12.9898) * 43758.5453 % 1));

export default function QuantumCore({ phase, hud = true }: { phase: CorePhase; hud?: boolean }) {
  const hudRef = useRef(hud);
  hudRef.current = hud;
  const ref = useRef<HTMLCanvasElement>(null);
  const phaseRef = useRef<CorePhase>(phase);
  const phaseAt = useRef(0);
  const burstPending = useRef(false);

  useEffect(() => {
    phaseRef.current = phase;
    phaseAt.current = performance.now();
    if (phase === "shatter") burstPending.current = true;
  }, [phase]);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0, h = 0, raf = 0;
    let markerY = 0.5;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      w = r.width; h = r.height;
      canvas.width = Math.max(1, w * dpr);
      canvas.height = Math.max(1, h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const dust = Array.from({ length: 110 }, () => ({
      x: Math.random(), y: Math.random(), z: Math.random(), s: Math.random() * 0.00006 + 0.00001,
    }));
    const sparks: Spark[] = [];
    const rings: { r: number; a: number; c: [number, number, number] }[] = [];

    const glow = (x: number, y: number, r: number, c: [number, number, number], a: number) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},${a})`);
      g.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    };

    const frame = (now: number) => {
      const t = now / 1000;
      const ph = phaseRef.current;
      const since = (now - phaseAt.current) / 1000;
      const cx = w * 0.5, cy = h * 0.5;
      const R = Math.min(w, h);
      const col = COLORS[ph];

      // ---- background
      ctx.globalCompositeOperation = "source-over";
      const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.75);
      bg.addColorStop(0, "#07203a");
      bg.addColorStop(0.55, "#030d19");
      bg.addColorStop(1, "#01040a");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = "lighter";

      // ---- drifting dust
      for (const d of dust) {
        d.y -= d.s * (1 + d.z * 2) * 16;
        d.x += Math.sin(t * 0.3 + d.y * 6 + d.z * 5) * 0.00004;
        if (d.y < 0) { d.y = 1; d.x = Math.random(); }
        const a = 0.15 + d.z * 0.5;
        ctx.fillStyle = `rgba(150,210,255,${a})`;
        ctx.beginPath(); ctx.arc(d.x * w, d.y * h, 0.4 + d.z * 1.3, 0, Math.PI * 2); ctx.fill();
      }

      // ---- core state
      const breathe = 1 + Math.sin(t * 1.6) * 0.04;
      let coreA = 1;
      let coreScale = 1;
      if (ph === "shatter") coreA = Math.max(0, 1 - since * 5);
      if (ph === "shield") { coreA = Math.min(1, since * 1.4); coreScale = 0.6 + Math.min(1, since * 1.2) * 0.4; }
      const cr = R * 0.1 * breathe * coreScale;
      const shake = ph === "crack" ? 3 : ph === "charge" ? 1 : 0;
      // layered sines read as a real tremor; per-frame random reads as digital noise
      const ox = (Math.sin(t * 47) + Math.sin(t * 29.3) * 0.7) * shake * 0.55;
      const oy = (Math.sin(t * 41.7) + Math.sin(t * 33.1) * 0.7) * shake * 0.55;

      // shatter burst
      if (burstPending.current) {
        burstPending.current = false;
        for (let i = 0; i < 280; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = (0.4 + Math.random() * 3.6) * (R / 700);
          sparks.push({
            x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
            life: 0, max: 1.2 + Math.random() * 1.6, r: 0.8 + Math.random() * 2.2,
            c: Math.random() > 0.4 ? [255, 77, 106] : [255, 190, 120],
          });
        }
        rings.push({ r: cr, a: 1, c: [255, 77, 106] });
      }

      // ---- emitters + beams
      const orbit = R * (ph === "charge" || ph === "crack" ? 0.3 : 0.37);
      const emitters = [0, 1, 2].map((i) => {
        const a = t * 0.18 + (i * Math.PI * 2) / 3 + (i === 1 ? 0.6 : 0) + Math.sin(t * 0.37 + i * 2.1) * 0.12;
        const wob = 1 + Math.sin(t * 0.43 + i * 1.7) * 0.06;
        return {
          x: cx + Math.cos(a) * orbit * 1.25 * wob + Math.sin(t * 0.9 + i) * 3,
          y: cy + Math.sin(a) * orbit * 0.8 * wob + Math.cos(t * 0.8 + i * 1.3) * 3,
          a,
        };
      });
      const shieldR = R * 0.2;
      const beamPower =
        ph === "idle" ? 0.35 : ph === "charge" ? Math.min(1, 0.4 + since * 0.25) : ph === "crack" ? 1 : ph === "shatter" ? Math.max(0.2, 1 - since) : 0.8;

      emitters.forEach((e, i) => {
        const dx = cx - e.x, dy = cy - e.y;
        const dist = Math.hypot(dx, dy);
        const ux = dx / dist, uy = dy / dist;
        const endR = ph === "shield" && since > 0.4 ? shieldR * 1.1 : 0;
        const ex = cx - ux * endR, ey = cy - uy * endR;
        const flick = ph === "crack"
          ? 0.85 + Math.sin(t * 31 + i) * 0.12 + Math.sin(t * 17.3 + i * 2) * 0.1
          : 1 + Math.sin(t * 1.3 + i * 2.4) * 0.05;
        const bc = ph === "shield" ? ([0, 230, 167] as const) : ph === "idle" ? ([120, 220, 255] as const) : col;

        const g = ctx.createLinearGradient(e.x, e.y, ex, ey);
        g.addColorStop(0, `rgba(${bc[0]},${bc[1]},${bc[2]},${0.9 * beamPower})`);
        g.addColorStop(1, `rgba(255,255,255,${0.95 * beamPower})`);
        ctx.lineCap = "round";
        ctx.strokeStyle = `rgba(${bc[0]},${bc[1]},${bc[2]},${0.12 * beamPower})`;
        ctx.lineWidth = (14 + beamPower * 16) * flick;
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.strokeStyle = g;
        ctx.lineWidth = (1.5 + beamPower * 4.5) * flick;
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(ex, ey); ctx.stroke();

        // beam continues through the core, like the reference
        if (endR === 0 && ph !== "shatter" && ph !== "idle") {
          const far = Math.max(w, h);
          const fg = ctx.createLinearGradient(cx, cy, cx + ux * far, cy + uy * far);
          fg.addColorStop(0, `rgba(${bc[0]},${bc[1]},${bc[2]},${0.55 * beamPower})`);
          fg.addColorStop(1, `rgba(${bc[0]},${bc[1]},${bc[2]},0)`);
          ctx.strokeStyle = fg;
          ctx.lineWidth = 2 + beamPower * 3;
          ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + ux * far, cy + uy * far); ctx.stroke();
        }

        // deflection sparks on the shield
        if (ph === "shield" && since > 0.4 && Math.random() < 0.55) {
          const nx = -ux, ny = -uy; // outward normal at the impact point
          const spread = (Math.random() - 0.5) * 2.4;
          const ang = Math.atan2(ny, nx) + spread;
          const sp = (0.6 + Math.random() * 2.2) * (R / 700);
          sparks.push({
            x: ex, y: ey, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
            life: 0, max: 0.5 + Math.random() * 0.9, r: 0.6 + Math.random() * 1.4, c: [120, 255, 210],
          });
        }

        // emitter hardware
        const ec = ph === "idle" ? ([120, 220, 255] as const) : bc;
        glow(e.x, e.y, R * 0.09, [ec[0], ec[1], ec[2]], 0.5);
        ctx.strokeStyle = `rgba(190,225,255,0.55)`;
        ctx.lineWidth = 1;
        for (let k = 0; k < 3; k++) {
          ctx.beginPath(); ctx.arc(e.x, e.y, R * (0.018 + k * 0.011), 0, Math.PI * 2); ctx.stroke();
        }
        ctx.strokeStyle = `rgba(190,225,255,0.3)`;
        ctx.setLineDash([2, 3]);
        ctx.beginPath(); ctx.arc(e.x, e.y, R * 0.06, t + i, t + i + Math.PI * 1.4); ctx.stroke();
        ctx.setLineDash([]);
        glow(e.x, e.y, R * 0.02, [255, 255, 255], 1);
      });

      // ---- the key core (crystal)
      if (coreA > 0.01) {
        const px = cx + ox + Math.sin(t * 0.5) * cr * 0.04, py = cy + oy + Math.sin(t * 0.7) * cr * 0.07;
        glow(px, py, cr * 5.5, col, 0.28 * coreA);
        glow(px, py, cr * 2.8, col, 0.45 * coreA);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(Math.sin(t * 0.4) * 0.15 + (ph === "crack" ? Math.sin(t * 40) * 0.05 : 0));
        ctx.beginPath();
        CRYSTAL.forEach((j, i) => {
          const a = (i / CRYSTAL.length) * Math.PI * 2;
          const rr = cr * j;
          const x = Math.cos(a) * rr * 0.72, y = Math.sin(a) * rr * 1.25;
          i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        });
        ctx.closePath();
        const fg = ctx.createRadialGradient(0, 0, 0, 0, 0, cr * 1.2);
        fg.addColorStop(0, `rgba(255,255,255,${coreA})`);
        fg.addColorStop(0.45, `rgba(${col[0]},${col[1]},${col[2]},${0.9 * coreA})`);
        fg.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},${0.15 * coreA})`);
        ctx.fillStyle = fg;
        ctx.fill();
        ctx.strokeStyle = `rgba(255,255,255,${0.5 * coreA})`;
        ctx.lineWidth = 1;
        ctx.stroke();
        // facets
        ctx.strokeStyle = `rgba(255,255,255,${0.18 * coreA})`;
        for (let i = 0; i < CRYSTAL.length; i += 2) {
          const a = (i / CRYSTAL.length) * Math.PI * 2;
          ctx.beginPath(); ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * cr * 0.72, Math.sin(a) * cr * 1.25); ctx.stroke();
        }
        // fracture lines while cracking
        if (ph === "crack") {
          ctx.strokeStyle = `rgba(255,255,255,${0.5 + Math.random() * 0.5})`;
          ctx.lineWidth = 1.5;
          const n = Math.min(9, Math.floor(since * 8) + 2);
          for (let i = 0; i < n; i++) {
            const a = i * 2.399 + 0.5;
            let x = 0, y = 0;
            ctx.beginPath(); ctx.moveTo(0, 0);
            for (let s = 0; s < 4; s++) {
              x += Math.cos(a + (Math.random() - 0.5) * 0.9) * cr * 0.34;
              y += Math.sin(a + (Math.random() - 0.5) * 0.9) * cr * 0.5;
              ctx.lineTo(x, y);
            }
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // ---- post-quantum lattice shield
      if (ph === "shield") {
        const grow = Math.min(1, since * 1.1);
        const ease = 1 - Math.pow(1 - grow, 3);
        for (let k = 0; k < 3; k++) {
          const rad = shieldR * ease * (1 + k * 0.2);
          const rot = t * (k % 2 ? -0.25 : 0.2) + k;
          const pts: [number, number][] = [];
          for (let i = 0; i < 6; i++) {
            const a = rot + (i * Math.PI) / 3;
            pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
          }
          ctx.strokeStyle = `rgba(0,230,167,${0.75 - k * 0.2})`;
          ctx.lineWidth = k === 0 ? 2 : 1;
          ctx.beginPath();
          pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
          ctx.closePath(); ctx.stroke();
          ctx.fillStyle = "rgba(180,255,230,0.9)";
          pts.forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 2.4 - k * 0.5, 0, Math.PI * 2); ctx.fill(); });
          if (k < 2) {
            // lattice spokes to the next ring
            ctx.strokeStyle = "rgba(0,230,167,0.18)";
            ctx.lineWidth = 1;
            pts.forEach(([x, y]) => {
              ctx.beginPath(); ctx.moveTo(x, y);
              ctx.lineTo(cx + (x - cx) * 1.2, cy + (y - cy) * 1.2); ctx.stroke();
            });
          }
        }
        glow(cx, cy, shieldR * 2.2, [0, 230, 167], 0.12 * ease);
        if (since > 0.35 && Math.random() < 0.03) rings.push({ r: shieldR, a: 0.6, c: [0, 230, 167] });
      }

      // ---- shockwave rings
      for (let i = rings.length - 1; i >= 0; i--) {
        const rg = rings[i];
        rg.r += R * 0.012; rg.a -= 0.012;
        if (rg.a <= 0) { rings.splice(i, 1); continue; }
        ctx.strokeStyle = `rgba(${rg.c[0]},${rg.c[1]},${rg.c[2]},${rg.a})`;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cx, cy, rg.r, 0, Math.PI * 2); ctx.stroke();
      }

      // ---- sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += 1 / 60;
        if (s.life > s.max) { sparks.splice(i, 1); continue; }
        s.x += s.vx; s.y += s.vy; s.vx *= 0.985; s.vy *= 0.985;
        const a = 1 - s.life / s.max;
        ctx.fillStyle = `rgba(${s.c[0]},${s.c[1]},${s.c[2]},${a})`;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      }

      // ---- temperature scale (left)
      ctx.globalCompositeOperation = "source-over";
      markerY += (TEMP_MARKER[ph] - markerY) * 0.04;
      const top = h * 0.06, span = h * 0.88;
      ctx.font = "10px var(--font-geist-mono), monospace";
      ctx.textBaseline = "middle";
      for (let i = 0; hudRef.current && i <= 60; i++) {
        const y = top + (span * i) / 60;
        const major = i % 12 === 0;
        ctx.strokeStyle = major ? "rgba(160,200,230,0.28)" : "rgba(160,200,230,0.1)";
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(18, y); ctx.lineTo(major ? 52 : 34, y); ctx.stroke();
      }
      if (hudRef.current) {
        TEMP_LABELS.forEach((l) => {
          ctx.fillStyle = "rgba(160,200,230,0.38)";
          ctx.fillText(l.text, 60, top + span * l.at);
        });
        const my = top + span * markerY;
        ctx.fillStyle = "#e8f4ff";
        ctx.beginPath(); ctx.moveTo(14, my); ctx.lineTo(24, my - 6); ctx.lineTo(24, my + 6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#e8f4ff";
        ctx.fillText(`${(-264 - markerY * 9).toFixed(0)}°C`, 60, my);
      }

      // ---- vignette
      const vg = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.35, cx, cy, Math.max(w, h) * 0.8);
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(1, "rgba(0,0,0,0.55)");
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);

  return <canvas ref={ref} className="absolute inset-0 w-full h-full block" aria-hidden />;
}
