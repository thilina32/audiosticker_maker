import { NextResponse } from "next/server";
import { STICKERS_DATA } from "@/lib/stickers-data";
import { generateFallbackGalleryStickerDataUrls } from "@/lib/sticker-server-media";

function getBotApiUrl() {
  const raw =
    process.env.BOT_API_URL ||
    process.env.WHATSAPP_BOT_URL ||
    `http://127.0.0.1:${process.env.BOT_PORT || "3001"}`;
  return raw.replace(/\/+$/, "");
}

function validatePhone(countryCode, phoneNumber) {
  const digits = String(phoneNumber ?? "").replace(/[^\d]/g, "");
  const code = String(countryCode ?? "").trim();
  if (!code.startsWith("+") || digits.length < 6 || digits.length > 15) {
    return {
      ok: false,
      error: "Please enter a valid country code and phone number (6–15 digits).",
    };
  }
  return { ok: true, code, digits, sentTo: `${code} ${digits}` };
}

async function forwardToBot(fetchOptions) {
  const endpoint = `${getBotApiUrl()}/sendSticker`;
  let botRes;

  try {
    botRes = await fetch(endpoint, fetchOptions);
  } catch (err) {
    return {
      ok: false,
      status: 502,
      error: `Unable to reach WhatsApp bot API: ${err?.message || "connection failed"}`,
    };
  }

  const botData = await botRes.json().catch(() => null);
  if (!botRes.ok || !botData?.success) {
    return {
      ok: false,
      status: botRes.status >= 400 ? botRes.status : 502,
      error: botData?.error || `WhatsApp bot returned status ${botRes.status}.`,
    };
  }

  return { ok: true, data: botData };
}

async function handleFormDataDispatch(request) {
  let formData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { success: false, error: "Malformed multipart/form-data payload." },
      { status: 400 }
    );
  }

  const webp = formData.get("webp") || formData.get("sticker");
  const wav = formData.get("wav") || formData.get("audio");
  const title =
    String(formData.get("title") ?? "Custom Studio Sticker").trim() ||
    "Custom Studio Sticker";
  const author = String(formData.get("author") ?? "shanDev").trim() || "shanDev";
  const countryCode = formData.get("countryCode") ?? "+94";
  const phoneNumber = formData.get("phoneNumber") ?? "";

  if (!(webp instanceof Blob) || webp.size === 0) {
    return NextResponse.json(
      { success: false, error: "A generated .webp sticker file is required." },
      { status: 400 }
    );
  }

  const phoneCheck = validatePhone(countryCode, phoneNumber);
  if (!phoneCheck.ok) {
    return NextResponse.json(
      { success: false, error: phoneCheck.error },
      { status: 400 }
    );
  }

  const webpSizeBytes = webp.size;
  const wavSizeBytes = wav instanceof Blob && wav.size > 0 ? wav.size : 0;
  const hasSound = wavSizeBytes > 0;
  const webpSizeKb = Math.round((webpSizeBytes / 1024) * 10) / 10;
  const wavSizeKb = Math.round((wavSizeBytes / 1024) * 10) / 10;

  const botFormData = new FormData();
  botFormData.append("countryCode", phoneCheck.code);
  botFormData.append("phoneNumber", phoneCheck.digits);
  botFormData.append("title", title);
  botFormData.append("author", author);
  botFormData.append(
    "webp",
    new Blob([await webp.arrayBuffer()], { type: webp.type || "image/webp" }),
    webp.name || "audiosticker-512x512.webp"
  );

  if (hasSound) {
    botFormData.append(
      "wav",
      new Blob([await wav.arrayBuffer()], { type: wav.type || "audio/wav" }),
      wav.name || "audiosticker-audio.wav"
    );
  }

  const botResult = await forwardToBot({
    method: "POST",
    body: botFormData,
  });

  if (!botResult.ok) {
    return NextResponse.json(
      { success: false, error: botResult.error },
      { status: botResult.status }
    );
  }

  const deliveryId =
    botResult.data.messageId || `wa_custom_${Date.now().toString(36)}`;

  return NextResponse.json({
    success: true,
    mode: "custom-formdata",
    deliveryId,
    jid: botResult.data.jid,
    type: botResult.data.type,
    deletedForMe: botResult.data.deletedForMe,
    title,
    author,
    webpSizeBytes,
    webpSizeKb,
    wavSizeBytes,
    wavSizeKb,
    hasSound,
    withinWhatsAppLimit: webpSizeBytes <= 500 * 1024,
    sentTo: phoneCheck.sentTo,
    timestamp: new Date().toISOString(),
    message: `Custom sticker "${title}" (${webpSizeKb} KB WebP${
      hasSound ? ` + ${wavSizeKb} KB WAV` : ""
    }) sent to ${phoneCheck.sentTo}.`,
  });
}

async function handleJsonDispatch(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Malformed JSON request payload." },
      { status: 400 }
    );
  }

  const hasStickerId =
    body?.stickerId !== undefined &&
    body?.stickerId !== null &&
    String(body.stickerId).trim() !== "";

  let dispatchTarget;

  if (hasStickerId) {
    const stickerId = Number.parseInt(String(body.stickerId), 10);
    if (!Number.isFinite(stickerId)) {
      return NextResponse.json(
        { success: false, error: "Invalid sticker ID." },
        { status: 400 }
      );
    }

    const sticker = STICKERS_DATA.find((s) => s.id === stickerId);
    if (!sticker) {
      return NextResponse.json(
        { success: false, error: `Sticker #${stickerId} was not found.` },
        { status: 404 }
      );
    }

    dispatchTarget = { sticker };
  } else {
    if (!body?.webp) {
      return NextResponse.json(
        { success: false, error: "Either stickerId or webp sticker data is required." },
        { status: 400 }
      );
    }
    dispatchTarget = { sticker: null };
  }

  const phoneCheck = validatePhone(body?.countryCode, body?.phoneNumber);
  if (!phoneCheck.ok) {
    return NextResponse.json(
      { success: false, error: phoneCheck.error },
      { status: 400 }
    );
  }

  const { sticker } = dispatchTarget;
  const title = sticker
    ? String(body?.title ?? sticker.title).trim() || sticker.title
    : String(body?.title ?? "Custom Studio Sticker").trim() || "Custom Studio Sticker";
  const author = sticker
    ? String(body?.author ?? "AudioSticker").trim() || "AudioSticker"
    : String(body?.author ?? "shanDev").trim() || "shanDev";

  let webpInput = body?.webp;
  let wavInput = body?.wav;

  if (sticker && !webpInput) {
    try {
      const fallback = await generateFallbackGalleryStickerDataUrls(sticker);
      webpInput = fallback.webpDataUrl;
      if (!wavInput && fallback.wavDataUrl) {
        wavInput = fallback.wavDataUrl;
      }
    } catch (err) {
      return NextResponse.json(
        {
          success: false,
          error: `Failed to prepare sticker #${sticker.id} media: ${err?.message || "unknown error"}`,
        },
        { status: 500 }
      );
    }
  }

  const botResult = await forwardToBot({
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      countryCode: phoneCheck.code,
      phoneNumber: phoneCheck.digits,
      title,
      author,
      webp: webpInput,
      ...(wavInput ? { wav: wavInput } : {}),
    }),
  });

  if (!botResult.ok) {
    return NextResponse.json(
      { success: false, error: botResult.error },
      { status: botResult.status }
    );
  }

  if (sticker) {
    return NextResponse.json({
      success: true,
      mode: "gallery-json",
      deliveryId:
        botResult.data.messageId ||
        `wa_st_${sticker.id}_${Date.now().toString(36)}`,
      jid: botResult.data.jid,
      type: botResult.data.type,
      deletedForMe: botResult.data.deletedForMe,
      stickerId: sticker.id,
      stickerTitle: sticker.title,
      hasSound: sticker.hasSound,
      sentTo: phoneCheck.sentTo,
      timestamp: new Date().toISOString(),
      message: `Sticker #${sticker.id} (${sticker.title}) sent to ${phoneCheck.sentTo}.`,
    });
  }

  return NextResponse.json({
    success: true,
    mode: "json",
    deliveryId: botResult.data.messageId || `wa_json_${Date.now().toString(36)}`,
    jid: botResult.data.jid,
    type: botResult.data.type,
    deletedForMe: botResult.data.deletedForMe,
    title,
    hasSound: Boolean(wavInput),
    sentTo: phoneCheck.sentTo,
    timestamp: new Date().toISOString(),
    message: `Sticker "${title}" sent to ${phoneCheck.sentTo}.`,
  });
}

export async function POST(request) {
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("multipart/form-data")) {
    return handleFormDataDispatch(request);
  }
  return handleJsonDispatch(request);
}
