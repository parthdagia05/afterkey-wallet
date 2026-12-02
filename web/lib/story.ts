import type { CorePhase } from "@/app/components/QuantumCore";

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
export const ease = (t: number) => t * t * (3 - 2 * t);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** fade in over [a,b], hold, fade out over [c,d] */
export const win = (p: number, a: number, b: number, c: number, d: number) => ease(seg(p, a, b)) * (1 - ease(seg(p, c, d)));

/** Scroll-progress timeline for the whole story (0..1). One place to retune pacing. */
export const T = {
  hero: [0.07, 0.12],               // hero fades out
  blueprint: [0.11, 0.15, 0.29, 0.32],
  policy: [0.31, 0.35, 0.44, 0.47],
  companion: [0.46, 0.5, 0.59, 0.62],
  core: [0.57, 0.63, 0.93, 0.96],   // 3D crystal / Q-Day scene (overlaps the phone fade so there is no dark gap)
  finale: [0.93, 0.97],
  charge: 0.7,
  crack: 0.76,
  shatter: 0.8,
  shield: 0.84,
} as const;

export function phaseAt(p: number): CorePhase {
  return p < T.charge ? "idle" : p < T.crack ? "charge" : p < T.shatter ? "crack" : p < T.shield ? "shatter" : "shield";
}

/** Shared, mutable story state. Read by the WebGL scene every frame without re-rendering React. */
export interface StoryRef {
  p: number;
  phase: CorePhase;
  /** 0..1 opacity of the on-device policy readout */
  policy: number;
  /** 0..1, how far the "blocked" verdict has resolved */
  blocked: number;
  reduced: boolean;
  mobile: boolean;
}
