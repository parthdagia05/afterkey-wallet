/**
 * Public-deploy guard. Endpoints that spend funds, rotate keys, or touch secrets on disk refuse
 * to run when this returns true.
 *
 * Fails CLOSED. Public mode is on when ANY of these hold:
 *  - AK_PUBLIC_DEMO=1
 *  - the code is running inside Cloudflare Workers (detected from the runtime itself, so it does
 *    not depend on an env var being delivered)
 *  - this is a production build and AK_ALLOW_LIVE is not "1"
 * `next dev` on your own machine stays fully live.
 */
const onWorkers = () => typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

export const publicReadOnly = () =>
  process.env.AK_PUBLIC_DEMO === "1" ||
  onWorkers() ||
  (process.env.NODE_ENV === "production" && process.env.AK_ALLOW_LIVE !== "1");

export function blockedResponse() {
  return Response.json(
    { error: "This action is disabled on the public demo. Run AfterKey locally to try it live.", disabled: true },
    { status: 403 },
  );
}

/** Best-effort per-IP limiter (per isolate). Protects the AI quota on a public deployment. */
const hits = new Map<string, number[]>();
export function rateLimited(request: Request, max = 12, windowMs = 60_000) {
  const ip = request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for") ?? "local";
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > max;
}
