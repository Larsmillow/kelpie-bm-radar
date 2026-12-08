import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { dispatchDailyDigest } from "@/lib/telegram-digest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function timingSafeMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function isAuthorized(req: NextRequest): { ok: boolean; status: number; error?: string } {
  const expected = process.env.CRON_SECRET?.trim();
  if (!expected) {
    return {
      ok: false,
      status: 500,
      error: "CRON_SECRET не настроен в переменных окружения сервера.",
    };
  }

  const authHeader = req.headers.get("authorization") || "";
  const bearerToken = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const xCronSecret = (req.headers.get("x-cron-secret") || "").trim();
  const candidate = bearerToken || xCronSecret;

  if (!candidate || !timingSafeMatch(candidate, expected)) {
    return {
      ok: false,
      status: 401,
      error: "Неверный или отсутствующий токен авторизации (Authorization: Bearer / x-cron-secret).",
    };
  }

  return { ok: true, status: 200 };
}

async function handleDigestRequest(req: NextRequest) {
  const auth = isAuthorized(req);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  const withTop3Param = req.nextUrl.searchParams.get("withTop3");
  const withTop3 = withTop3Param === null ? true : withTop3Param.toLowerCase() !== "false";
  const dryRun = req.nextUrl.searchParams.get("dryRun")?.toLowerCase() === "true";

  try {
    const result = await dispatchDailyDigest({
      withTop3,
      dryRun,
      requestOrigin: req.nextUrl.origin,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Ошибка отправки дайджеста";
    const status = message.includes("TELEGRAM_BOT_TOKEN") ? 503 : 500;
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}

export async function POST(req: NextRequest) {
  return handleDigestRequest(req);
}

export async function GET(req: NextRequest) {
  return handleDigestRequest(req);
}
