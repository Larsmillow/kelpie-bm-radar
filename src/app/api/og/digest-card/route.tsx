import { NextResponse } from "next/server";
import { createDigestCardResponse } from "@/lib/og-cards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const response = createDigestCardResponse();
    response.headers.set("Cache-Control", "public, max-age=300, stale-while-revalidate=600");
    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate digest card" },
      { status: 500 }
    );
  }
}
