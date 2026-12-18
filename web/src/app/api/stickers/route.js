import { NextResponse } from "next/server";
import { queryStickers } from "@/lib/stickers-db";

export async function GET(request) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const filter = searchParams.get("filter") || "all";
    const q = searchParams.get("q") || "";
    const pageRaw = Number.parseInt(searchParams.get("page") || "1", 10);
    const limitRaw = Number.parseInt(searchParams.get("limit") || "8", 10);
    const stid = searchParams.get("stid");

    const data = await queryStickers({
      filter,
      q,
      page: Number.isFinite(pageRaw) ? pageRaw : 1,
      limit: Number.isFinite(limitRaw) ? limitRaw : 8,
      stid,
    });

    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (err) {
    console.error("GET /api/stickers error:", err);
    return NextResponse.json(
      { error: "Failed to load stickers from database." },
      { status: 500 }
    );
  }
}
