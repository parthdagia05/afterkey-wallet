"use client";

import { useEffect, useRef } from "react";

/** Floating translucent crystal shards on a light background (finale scene). */
export default function Shards({ active }: { active: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0, h = 0, raf = 0;
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      w = r.width; h = r.height;
      canvas.width = Math.max(1, w * dpr); canvas.height = Math.max(1, h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const shards = Array.from({ length: 18 }, () => ({
      x: rnd(0.04, 0.96), y: rnd(0, 1), z: rnd(0.4, 1.2), rot: rnd(0, 6.28), vr: rnd(-0.4, 0.4),
      vy: rnd(0.01, 0.035),
      pts: Array.from({ length: 6 }, (_, i) => ({ a: (i / 6) * 6.283 + rnd(-0.3, 0.3), r: rnd(0.55, 1) })),
    }));

    const frame = (now: number) => {
      const t = now / 1000;
      ctx.clearRect(0, 0, w, h);
      const a = activeRef.current;
      if (a > 0.01) {
        for (const s of shards) {
          s.y -= s.vy * 0.0166;
          if (s.y < -0.15) { s.y = 1.15; s.x = rnd(0.04, 0.96); }
          const size = Math.min(w, h) * 0.075 * s.z;
          const px = s.x * w, py = s.y * h;
          ctx.save();
          ctx.globalAlpha = a;
          ctx.translate(px, py);
          ctx.rotate(s.rot + t * s.vr);
          ctx.beginPath();
          s.pts.forEach((p, i) => {
            const x = Math.cos(p.a) * size * p.r * 0.8, y = Math.sin(p.a) * size * p.r * 1.15;
            i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
          });
          ctx.closePath();
          const g = ctx.createLinearGradient(-size, -size, size, size);
          g.addColorStop(0, "rgba(190,240,255,0.95)");
          g.addColorStop(0.45, "rgba(90,170,255,0.85)");
          g.addColorStop(0.7, "rgba(160,225,255,0.9)");
          g.addColorStop(1, "rgba(230,250,255,0.95)");
          ctx.fillStyle = g; ctx.fill();
          ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 1; ctx.stroke();
          ctx.strokeStyle = "rgba(70,140,230,0.25)";
          s.pts.forEach((p, i) => {
            if (i % 2) return;
            ctx.beginPath(); ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(p.a) * size * p.r * 0.8, Math.sin(p.a) * size * p.r * 1.15); ctx.stroke();
          });
          ctx.restore();
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);

  return <canvas ref={ref} className="absolute inset-0 w-full h-full block pointer-events-none" aria-hidden />;
}
