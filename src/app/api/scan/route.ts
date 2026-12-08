import { NextRequest, NextResponse } from "next/server";
import { scanSingleQuery } from "@/lib/liveEngine";
import { checkAdminTokenIfConfigured, consumeRateLimit, getRequestClientIp } from "@/lib/rate-limit";
import { recordDiscoveryRun, saveStoredModels } from "@/lib/serverStore";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  try {
    const adminCheck = checkAdminTokenIfConfigured(req);
    if (!adminCheck.ok) {
      return NextResponse.json({ error: adminCheck.reason }, { status: 401 });
    }
    const rl = consumeRateLimit("scan", getRequestClientIp(req), 10, 10 * 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Превышен лимит запросов сканера. Повторите через ${rl.retryAfterSec} сек.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const query = String(body?.query || "").trim();
    if (!query || query.length < 2) {
      return NextResponse.json(
        { error: "Введите URL сайта, название компании или описание ниши (минимум 2 символа)." },
        { status: 400 }
      );
    }

    const result = await scanSingleQuery(query);
    await saveStoredModels([result.card]);
    const funnelStats = await recordDiscoveryRun({
      rawScannedDelta: 1,
      sourcesLabel: "Live Scan + Wikipedia API + YC",
    });

    return NextResponse.json({ ...result, funnelStats });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Ошибка сканирования источника";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
