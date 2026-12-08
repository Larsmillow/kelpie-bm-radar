import { NextRequest, NextResponse } from "next/server";
import { normalizeLocale } from "@/lib/i18n-shared";
import { discoverBatchFromWeb } from "@/lib/liveEngine";
import { checkAdminTokenIfConfigured, consumeRateLimit, getRequestClientIp } from "@/lib/rate-limit";
import {
  getMergedModelsSnapshot,
  recordDiscoveryRun,
  saveStoredModels,
} from "@/lib/serverStore";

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
    const locale = normalizeLocale(body?.locale);
    const sector = String(body?.sector || "b2b_saas");
    const clientExcludes = Array.isArray(body?.excludeNames)
      ? body.excludeNames.map((x: unknown) => String(x))
      : [];

    const snapshot = await getMergedModelsSnapshot();
    const serverNames = snapshot.allModels.map((m) => m.exampleCompany);
    const excludeNames = Array.from(new Set([...serverNames, ...clientExcludes]));

    const result = await discoverBatchFromWeb(sector, excludeNames, locale);
    if (result.cards.length > 0) {
      await saveStoredModels(result.cards);
    }
    const funnelStats = await recordDiscoveryRun({
      rawScannedDelta: result.rawBatchScanned,
      sourcesLabel: "YC Top Companies + HN Show HN",
    });

    return NextResponse.json({
      ...result,
      rawScanned: funnelStats.rawScanned,
      screened: funnelStats.screened,
      passed: funnelStats.passed,
      rejected: funnelStats.rejected,
      funnelStats,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Ошибка пакетного поиска моделей";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
