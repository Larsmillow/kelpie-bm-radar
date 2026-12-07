import { NextRequest, NextResponse } from "next/server";
import { scanSingleQuery } from "@/lib/liveEngine";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const query = String(body?.query || "").trim();
    if (!query || query.length < 2) {
      return NextResponse.json(
        { error: "Введите URL сайта, название компании или описание ниши (минимум 2 символа)." },
        { status: 400 }
      );
    }

    const result = await scanSingleQuery(query);
    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Ошибка сканирования источника";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
