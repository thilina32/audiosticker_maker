import { NextResponse } from "next/server";
import { incrementStickerDownloads } from "@/lib/stickers-db";

export async function POST(_request, { params }) {
  try {
    const { id } = await params;
    const updated = await incrementStickerDownloads(id);
    if (!updated) {
      return NextResponse.json(
        { error: "Sticker not found." },
        { status: 404 }
      );
    }
    return NextResponse.json({
      success: true,
      id: updated.id,
      downloads: updated.downloads,
    });
  } catch (err) {
    console.error("POST /api/stickers/[id]/download error:", err);
    return NextResponse.json(
      { error: "Failed to update download count." },
      { status: 500 }
    );
  }
}
