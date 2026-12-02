import { evaluate } from "@/lib/policy";
import { getBalances, walletAddress, sendClassicalOnlyProbe } from "@/lib/wallet";
import { publicReadOnly } from "@/lib/guard";

// Display-only stand-in for the attacker's address (policy engine does not validate format).
const ATTACKER = "qor1attacker0000000000000000000000000000";

/**
 * Q-Day drill backend.
 *  - policy: the REAL deterministic policy engine evaluates "drain the whole wallet".
 *  - chain:  with live=true, a REAL classical-only (no ML-DSA-87) dust tx is broadcast to
 *            the testnet to see whether the chain refuses it. Without live, it is simulated
 *            and labelled as such. Whatever the chain says is reported as-is.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({ live: false }));
    // the live probe spends fees from the real wallet: never allowed on a public deployment
    const live = !!body.live && !publicReadOnly();
    const address = await walletAddress();
    const balances = await getBalances(address);
    const uqor = balances.find((b) => b.denom === "uqor");
    const balance = uqor ? parseInt(uqor.amount) / 1_000_000 : 0;
    const drainAmount = Math.max(balance, 1000);

    const policy = await evaluate(ATTACKER, drainAmount);

    let chain: {
      mode: "live" | "simulated";
      rejected: boolean;
      conclusive: boolean;
      message: string;
      hash?: string;
    };

    if (live) {
      try {
        const { hash } = await sendClassicalOnlyProbe();
        chain = {
          mode: "live", rejected: false, conclusive: true, hash,
          message: "Chain ACCEPTED a classical-only transaction.",
        };
      } catch (err: any) {
        const msg = String(err?.message ?? err);
        const pqc = /pqc|hybrid|post-quantum|ml-dsa|signature/i.test(msg);
        chain = {
          mode: "live", rejected: true, conclusive: pqc,
          message: msg.slice(0, 280),
        };
      }
    } else {
      chain = {
        mode: "simulated", rejected: true, conclusive: false,
        message: "hybrid PQC signature verification failed (simulated, live probe off)",
      };
    }

    return Response.json({
      address, balance, drainAmount,
      policy: { allowed: policy.allowed, checks: policy.checks },
      chain,
    });
  } catch (err: any) {
    return Response.json({ error: err.message || "Drill failed" }, { status: 500 });
  }
}
