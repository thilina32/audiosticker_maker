import { NextResponse } from "next/server";

const ALLOWED_HOST_SUFFIXES = [".whatsapp.net", ".whatsapp.com"];

function isAllowedWhatsAppUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_HOST_SUFFIXES.some(
      (suffix) => host === suffix.slice(1) || host.endsWith(suffix)
    );
  } catch {
    return false;
  }
}

export async function GET(request) {
  const targetUrl = request.nextUrl.searchParams.get("url");

  if (!targetUrl || !isAllowedWhatsAppUrl(targetUrl)) {
    return NextResponse.json(
      { error: "Invalid or disallowed media URL." },
      { status: 400 }
    );
  }

  try {
    const upstream = await fetch(targetUrl, {
      headers: {
        Accept: "*/*",
      },
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: `Upstream media fetch failed (${upstream.status}).` },
        { status: upstream.status >= 400 ? upstream.status : 502 }
      );
    }

    const contentType =
      upstream.headers.get("content-type") || "application/octet-stream";
    const buffer = await upstream.arrayBuffer();

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600, s-maxage=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("GET /api/media error:", err);
    return NextResponse.json(
      { error: "Failed to fetch WhatsApp media." },
      { status: 502 }
    );
  }
}
