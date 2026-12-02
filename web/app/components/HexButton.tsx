"use client";

import Link from "next/link";
import { audio } from "@/lib/audio";

/** The landing page's chevron-bracket button, shared so every screen uses the same control. */
export default function HexButton({
  children, href, onClick, disabled, tone = "light-on-dark", className = "",
}: {
  children: React.ReactNode;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  tone?: "light-on-dark" | "dark-on-light";
  className?: string;
}) {
  const c = tone === "dark-on-light" ? "#0a1018" : "#eaf2fa";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const Tag: any = href ? Link : "button";
  return (
    <Tag href={href} onClick={onClick} disabled={disabled} onMouseEnter={() => audio.play("blip")}
      className={`relative inline-flex items-center px-8 h-11 text-[14px] tracking-wide whitespace-nowrap transition-opacity hover:opacity-70 disabled:opacity-40 ${className}`}
      style={{ fontFamily: "var(--font-display), system-ui, sans-serif", color: c }}>
      <svg className="absolute left-0 top-0 h-full" width="14" viewBox="0 0 14 36" fill="none" stroke={c} strokeWidth="1" preserveAspectRatio="none" aria-hidden><path d="M13 .5 .8 18 13 35.5" /></svg>
      <svg className="absolute right-0 top-0 h-full" width="14" viewBox="0 0 14 36" fill="none" stroke={c} strokeWidth="1" preserveAspectRatio="none" aria-hidden><path d="M1 .5 13.2 18 1 35.5" /></svg>
      <span className="absolute left-3 right-3 top-0 h-px" style={{ background: c, opacity: 0.55 }} />
      <span className="absolute left-3 right-3 bottom-0 h-px" style={{ background: c, opacity: 0.55 }} />
      {children}
    </Tag>
  );
}
