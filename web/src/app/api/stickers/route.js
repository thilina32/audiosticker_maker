import { NextResponse } from "next/server";
import { STICKERS_DATA, getStickerCounts } from "@/lib/stickers-data";

export async function GET(request) {
  const searchParams = request.nextUrl.searchParams;
  const filter = searchParams.get("filter") || "all";
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const pageRaw = Number.parseInt(searchParams.get("page") || "1", 10);
  const limitRaw = Number.parseInt(searchParams.get("limit") || "8", 10);
  const stidRaw = searchParams.get("stid");

  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 48) : 8;

  let filtered = STICKERS_DATA;

  if (filter === "with-sound") {
    filtered = filtered.filter((s) => s.hasSound);
  } else if (filter === "no-sound") {
    filtered = filtered.filter((s) => !s.hasSound);
  } else if (filter === "no-animation") {
    filtered = filtered.filter((s) => !s.isAnimated);
  }

  if (q) {
    filtered = filtered.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.caption.toLowerCase().includes(q) ||
        s.tags.some((tag) => tag.toLowerCase().includes(q)) ||
        String(s.id) === q
    );
  }

  const totalPages = Math.max(1, Math.ceil(filtered.length / limit));
  const page = Number.isFinite(pageRaw) ? Math.min(Math.max(pageRaw, 1), totalPages) : 1;

  const start = (page - 1) * limit;
  let stickers = filtered.slice(start, start + limit);

  let highlightedId = null;
  let highlightedSticker = null;

  if (stidRaw) {
    const parsedStid = Number.parseInt(stidRaw, 10);
    if (Number.isFinite(parsedStid)) {
      const target = STICKERS_DATA.find((s) => s.id === parsedStid);
      if (target) {
        highlightedId = target.id;
        highlightedSticker = target;
        const alreadyIncluded = stickers.some((s) => s.id === target.id);
        if (!alreadyIncluded) {
          stickers = [target, ...stickers];
        }
      }
    }
  }

  return NextResponse.json({
    stickers,
    totalCount: STICKERS_DATA.length,
    filteredCount: filtered.length,
    counts: getStickerCounts(),
    page,
    limit,
    totalPages,
    highlightedId,
    highlightedSticker,
  });
}
