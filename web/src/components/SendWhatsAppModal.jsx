"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { createStickerWavBlob, createStickerWebpBlob } from "@/lib/media-generator";

const STORAGE_KEYS = {
  countryCode: "audiosticker-country-code",
  phoneNumber: "audiosticker-phone-number",
};

function readStorage(key, fallback) {
  if (typeof window === "undefined") return fallback;
  try {
    const value = window.localStorage.getItem(key);
    return value !== null && value !== "" ? value : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage errors
  }
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Failed to encode sticker media."));
    reader.readAsDataURL(blob);
  });
}

const COUNTRY_CODES = [
  { code: "+94", country: "Sri Lanka", flag: "🇱🇰" },
  { code: "+1", country: "United States / Canada", flag: "🇺🇸" },
  { code: "+44", country: "United Kingdom", flag: "🇬🇧" },
  { code: "+91", country: "India", flag: "🇮🇳" },
  { code: "+971", country: "UAE", flag: "🇦🇪" },
  { code: "+61", country: "Australia", flag: "🇦🇺" },
  { code: "+65", country: "Singapore", flag: "🇸🇬" },
  { code: "+60", country: "Malaysia", flag: "🇲🇾" },
  { code: "+49", country: "Germany", flag: "🇩🇪" },
  { code: "+33", country: "France", flag: "🇫🇷" },
  { code: "+81", country: "Japan", flag: "🇯🇵" },
  { code: "+82", country: "South Korea", flag: "🇰🇷" },
  { code: "+55", country: "Brazil", flag: "🇧🇷" },
  { code: "+62", country: "Indonesia", flag: "🇮🇩" },
  { code: "+92", country: "Pakistan", flag: "🇵🇰" },
  { code: "+880", country: "Bangladesh", flag: "🇧🇩" },
];

export function SendWhatsAppModal({ sticker, onClose }) {
  const [countryCode, setCountryCode] = useState(() =>
    readStorage(STORAGE_KEYS.countryCode, "+94")
  );
  const [phoneNumber, setPhoneNumber] = useState(() =>
    readStorage(STORAGE_KEYS.phoneNumber, "")
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  if (!sticker || typeof document === "undefined") return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const digits = phoneNumber.replace(/[^\d]/g, "");
    if (digits.length < 6 || digits.length > 15) {
      setError("Please enter a valid WhatsApp phone number (6–15 digits).");
      return;
    }

    writeStorage(STORAGE_KEYS.countryCode, countryCode);
    writeStorage(STORAGE_KEYS.phoneNumber, phoneNumber.trim());

    setSubmitting(true);
    try {
      const webpBlob = await createStickerWebpBlob(sticker);
      if (!webpBlob) {
        throw new Error("Could not render gallery sticker WebP.");
      }
      const webpDataUrl = await blobToDataUrl(webpBlob);
      const wavBlob = sticker.hasSound ? createStickerWavBlob(sticker) : null;
      const wavDataUrl = wavBlob ? await blobToDataUrl(wavBlob) : undefined;

      const res = await fetch("/stsend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stickerId: sticker.id,
          title: sticker.title,
          author: "AudioSticker",
          countryCode,
          phoneNumber: digits,
          fullPhone: `${countryCode}${digits}`,
          webp: webpDataUrl,
          ...(wavDataUrl ? { wav: wavDataUrl } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Failed to dispatch sticker.");
      } else {
        setResult(data);
      }
    } catch (err) {
      setError(err?.message || "Network error while calling /stsend.");
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="wa-modal-title"
    >
      <div
        className="clay-card max-w-md w-full p-6 sm:p-7 space-y-5 animate-modal-pop my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl clay-btn-emerald flex items-center justify-center text-2xl shrink-0">
              💬
            </div>
            <div>
              <h3
                id="wa-modal-title"
                className="font-display text-xl font-bold text-[var(--text-primary)]"
              >
                Send to WhatsApp
              </h3>
              <p className="text-xs font-bold text-[var(--text-secondary)]">
                Sticker #{sticker.id} — {sticker.title}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close WhatsApp send modal"
            className="clay-pill w-9 h-9 flex items-center justify-center text-sm font-bold cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>

        {!result ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="clay-inset p-3.5 rounded-2xl text-xs sm:text-sm font-semibold text-[var(--text-secondary)] leading-relaxed">
              Enter the WhatsApp phone number below. This sticker{" "}
              {sticker.hasSound ? "and its WAV sound clip" : ""} will be sent to
              that number via <code className="font-mono text-emerald-600 dark:text-emerald-400">/stsend</code>.
            </div>

            <div className="space-y-2">
              <label
                htmlFor="country-code-select"
                className="block text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]"
              >
                Country Code &amp; Phone Number
              </label>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <select
                  id="country-code-select"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="clay-inset px-3.5 py-3 rounded-2xl text-sm font-extrabold text-[var(--text-primary)] outline-none sm:w-44 cursor-pointer"
                >
                  {COUNTRY_CODES.map((c) => (
                    <option key={`${c.code}-${c.country}`} value={c.code}>
                      {c.flag} {c.code} ({c.country})
                    </option>
                  ))}
                </select>

                <input
                  type="tel"
                  inputMode="numeric"
                  placeholder="77 123 4567"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="clay-inset flex-1 px-4 py-3 rounded-2xl text-sm font-bold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:ring-2 focus:ring-emerald-400"
                  required
                />
              </div>
            </div>

            {error && (
              <div className="px-4 py-2.5 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-xs font-bold text-rose-600 dark:text-rose-300">
                ⚠️ {error}
              </div>
            )}

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="clay-pill px-4 py-3 text-sm font-extrabold text-[var(--text-secondary)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 clay-btn-emerald px-5 py-3 rounded-full text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <span className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                    <span>Sending to WhatsApp...</span>
                  </>
                ) : (
                  <>
                    <span>🚀</span>
                    <span>Send Sticker Now</span>
                  </>
                )}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4 text-center py-2">
            <div className="w-16 h-16 mx-auto rounded-3xl clay-btn-emerald flex items-center justify-center text-3xl animate-squish">
              ✅
            </div>
            <div className="space-y-1">
              <h4 className="font-display text-lg font-bold text-[var(--text-primary)]">
                Sticker Sent!
              </h4>
              <p className="text-sm font-semibold text-[var(--text-secondary)]">
                {result.message}
              </p>
            </div>
            <div className="clay-inset p-3.5 rounded-2xl text-left text-xs font-mono space-y-1 text-[var(--text-secondary)]">
              <div>
                <span className="text-[var(--text-muted)]">API:</span> POST /stsend
              </div>
              <div>
                <span className="text-[var(--text-muted)]">Sticker ID:</span> #{result.stickerId}
              </div>
              <div>
                <span className="text-[var(--text-muted)]">Recipient:</span> {result.sentTo}
              </div>
              <div>
                <span className="text-[var(--text-muted)]">Delivery ID:</span> {result.deliveryId}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full clay-btn-violet py-3 rounded-full text-sm font-extrabold cursor-pointer"
            >
              Done
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
