import { NextRequest, NextResponse } from "next/server";
import { discoverBatchFromWeb } from "@/lib/liveEngine";
import { checkAdminTokenIfConfigured, consumeRateLimit, getRequestClientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  try {
    const adminCheck = checkAdminTokenIfConfigured(req);
    if (!adminCheck.ok) {
      return NextResponse.json({ error: adminCheck.reason }, { status: 401 });
    }
    const rl = consumeRateLimit("discover", getRequestClientIp(req), 6, 10 * 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Превышен лимит пакетного поиска. Повторите через ${rl.retryAfterSec} сек.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const sector = String(body?.sector || "b2b_saas");
    const excludeNames = Array.isArray(body?.excludeNames)
      ? body.excludeNames.map((x: unknown) => String(x))
      : [];

    const result = await discoverBatchFromWeb(sector, excludeNames);
    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Ошибка пакетного поиска моделей";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
