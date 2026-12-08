import { NextRequest, NextResponse } from "next/server";
import { getDigestPortfolioAsync } from "@/lib/og-cards";
import { checkAdminTokenIfConfigured, consumeRateLimit, getRequestClientIp } from "@/lib/rate-limit";
import { getRecentDigestModelIds, getStorageStatus } from "@/lib/serverStore";
import {
  buildBriefingCaption,
  dispatchDailyDigest,
  getTelegramConfigStatus,
  measureParsedCaptionLength,
  resolveAppUrl,
} from "@/lib/telegram-digest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// In-memory rate limit to prevent spam on manual preview sends (60s cooldown)
const COOLDOWN_MS = 60_000;
let lastGlobalSendAt = 0;
const ipLastSend = new Map<string, number>();

function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "local";
}

function getCooldownRemainingSec(ip: string): number {
  const now = Date.now();
  const lastIp = ipLastSend.get(ip) || 0;
  const last = Math.max(lastGlobalSendAt, lastIp);
  const diff = COOLDOWN_MS - (now - last);
  return diff > 0 ? Math.ceil(diff / 1000) : 0;
}

export async function GET(req: NextRequest) {
  const status = getTelegramConfigStatus();
  const recentIds = await getRecentDigestModelIds();
  const portfolio = await getDigestPortfolioAsync(recentIds);
  const storage = getStorageStatus();
  const appUrl = resolveAppUrl(req.nextUrl.origin);
  const sampleCaption = buildBriefingCaption(
    appUrl,
    portfolio.totalModels,
    portfolio.passedRanked.length,
    portfolio.rejectedList.length,
    portfolio.top10
  );
  const ip = getClientIp(req);

  return NextResponse.json({
    ...status,
    totalModels: portfolio.totalModels,
    passedCount: portfolio.passedRanked.length,
    topCount: portfolio.top10.length,
    strikeZoneCount: portfolio.strikeZoneCount,
    leader: portfolio.leader
      ? {
          id: portfolio.leader.id,
          company: portfolio.leader.exampleCompany,
          prob90d: portfolio.leader.adjustedProbability90d,
          minBudgetUsd: portfolio.leader.minBudgetUsd,
          days: portfolio.leader.estimatedDaysToFirstPay,
        }
      : null,
    captionRawLength: sampleCaption.length,
    captionParsedLength: measureParsedCaptionLength(sampleCaption),
    previewCardUrl: "/api/og/digest-card",
    cooldownRemainingSec: getCooldownRemainingSec(ip),
    storage,
    recentSentCount: recentIds.length,
  });
}

export async function POST(req: NextRequest) {
  const adminCheck = checkAdminTokenIfConfigured(req);
  if (!adminCheck.ok) {
    return NextResponse.json({ ok: false, error: adminCheck.reason }, { status: 401 });
  }

  const ip = getRequestClientIp(req);
  const hourly = consumeRateLimit("tg_hourly", ip, 6, 60 * 60_000);
  if (!hourly.allowed) {
    return NextResponse.json(
      { ok: false, error: "Лимит тестовых отправок (6 в час). Попробуйте позже.", retryAfterSec: hourly.retryAfterSec },
      { status: 429, headers: { "Retry-After": String(hourly.retryAfterSec) } }
    );
  }
  const retryAfterSec = getCooldownRemainingSec(ip);
  if (retryAfterSec > 0) {
    return NextResponse.json(
      {
        ok: false,
        error: `Подождите ${retryAfterSec} сек. перед следующей тестовой отправкой.`,
        retryAfterSec,
      },
      { status: 429, headers: { "Retry-After": String(retryAfterSec) } }
    );
  }

  const cfg = getTelegramConfigStatus();
  if (!cfg.configured) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Канал не подключён: добавьте TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID в переменные окружения проекта.",
      },
      { status: 503 }
    );
  }

  let withTop3 = true;
  try {
    const body = (await req.json().catch(() => ({}))) as { withTop3?: boolean };
    if (typeof body.withTop3 === "boolean") withTop3 = body.withTop3;
  } catch {
    // default withTop3 = true
  }

  const now = Date.now();
  lastGlobalSendAt = now;
  ipLastSend.set(ip, now);

  try {
    const result = await dispatchDailyDigest({
      withTop3,
      dryRun: false,
      requestOrigin: req.nextUrl.origin,
    });
    return NextResponse.json({
      ok: true,
      sentCount: result.sentCount,
      cooldownRemainingSec: Math.ceil(COOLDOWN_MS / 1000),
      posts: result.posts.map((p) => ({
        kind: p.kind,
        modelId: p.modelId,
        messageId: p.messageId,
        captionRawLength: p.captionRawLength,
        captionParsedLength: p.captionParsedLength,
        pngBytes: p.pngBytes,
      })),
    });
  } catch (err) {
    // Roll back cooldown if Telegram rejected immediately
    lastGlobalSendAt = 0;
    ipLastSend.delete(ip);
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Ошибка отправки превью в Telegram",
      },
      { status: 502 }
    );
  }
}
