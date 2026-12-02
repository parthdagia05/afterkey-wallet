import { status, setup, rotate, probeOldKey } from "@/lib/rekey";
import { publicReadOnly, blockedResponse } from "@/lib/guard";

export async function POST(request: Request) {
  if (publicReadOnly()) return blockedResponse();
  try {
    const { step } = await request.json();
    switch (step) {
      case "status": return Response.json(await status());
      case "setup": return Response.json(await setup());
      case "rotate": return Response.json(await rotate());
      case "probe": return Response.json(await probeOldKey());
      default: return Response.json({ error: "unknown step" }, { status: 400 });
    }
  } catch (err) {
    return Response.json({ error: String((err as Error)?.message ?? err).slice(0, 400) }, { status: 500 });
  }
}
