import { NextRequest, NextResponse } from "next/server";
import { discoverBatchFromWeb } from "@/lib/liveEngine";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  try {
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
