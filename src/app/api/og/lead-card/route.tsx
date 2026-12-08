import { NextRequest, NextResponse } from "next/server";
import { createLeadCardResponse } from "@/lib/og-cards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    const response = createLeadCardResponse(id);
    response.headers.set("Cache-Control", "public, max-age=300, stale-while-revalidate=600");
    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate lead card" },
      { status: 500 }
    );
  }
}
