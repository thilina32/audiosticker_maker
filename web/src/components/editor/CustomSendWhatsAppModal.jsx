"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { formatBytes, WHATSAPP_WEBP_LIMIT_BYTES } from "@/lib/editor-constants";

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

const STORAGE_KEYS = {
  countryCode: "audiosticker-country-code",
  phoneNumber: "audiosticker-phone-number",
  author: "audiosticker-author",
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

export function CustomSendWhatsAppModal({
  isOpen,
  webpBlob,
  wavBlob,
  stickerTitle,
  onClose,
}) {
  const [countryCode, setCountryCode] = useState(() =>
    readStorage(STORAGE_KEYS.countryCode, "+94")
  );
  const [phoneNumber, setPhoneNumber] = useState(() =>
    readStorage(STORAGE_KEYS.phoneNumber, "")
  );
  const [stTitle, setStTitle] = useState("custom sticker");
  const [author, setAuthor] = useState(() =>
    readStorage(STORAGE_KEYS.author, "shanDev")
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const previewImgRef = useRef(null);

  useEffect(() => {
    if (!isOpen || !webpBlob || !previewImgRef.current) return;
    const url = URL.createObjectURL(webpBlob);
    previewImgRef.current.src = url;
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [isOpen, webpBlob]);

  if (!isOpen || !webpBlob) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const digits = phoneNumber.replace(/[^\d]/g, "");
    if (digits.length < 6 || digits.length > 15) {
      setError("Please enter a valid WhatsApp phone number (6–15 digits).");
      return;
    }

    const savedAuthor = author.trim() || "shanDev";
    writeStorage(STORAGE_KEYS.countryCode, countryCode);
    writeStorage(STORAGE_KEYS.phoneNumber, phoneNumber.trim());
    writeStorage(STORAGE_KEYS.author, savedAuthor);

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("webp", webpBlob, "audiosticker-512x512.webp");
      if (wavBlob) {
        formData.append("wav", wavBlob, "audiosticker-audio.wav");
      }
      formData.append("countryCode", countryCode);
      formData.append("phoneNumber", digits);
      formData.append("author", author || "shanDev");
      formData.append("title", stTitle || stickerTitle || "Custom Studio Sticker");

      const res = await fetch("/stsend", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Failed to dispatch sticker to WhatsApp.");
      } else {
        setResult(data);
      }
    } catch {
      setError("Network error while calling /stsend.");
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-wa-modal-title"
    >
      <div
        className="clay-card max-w-md w-full p-6 sm:p-7 space-y-5 animate-modal-pop my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-2xl sticker-checkerboard overflow-hidden border-2 border-emerald-400 flex items-center justify-center shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={previewImgRef}
                alt="Generated WebP sticker preview"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <h3
                id="custom-wa-modal-title"
                className="font-display text-xl font-bold text-[var(--text-primary)]"
              >
                Send to WhatsApp
              </h3>
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span
                  className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full ${
                    webpBlob.size <= WHATSAPP_WEBP_LIMIT_BYTES
                      ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                      : "bg-amber-500/20 text-amber-600 dark:text-amber-300"
                  }`}
                >
                  WebP {formatBytes(webpBlob.size)}
                </span>
                {wavBlob && (
                  <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-violet-500/20 text-violet-600 dark:text-violet-300">
                    WAV {formatBytes(wavBlob.size)}
                  </span>
                )}
              </div>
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
            
            <div className="space-y-2">
              <label
                htmlFor="custom-country-code-select"
                className="block text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]"
              >
                Country Code &amp; Phone Number
              </label>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <select
                  id="custom-country-code-select"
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

            <div className="space-y-2">
              <label
                htmlFor="custom-country-code-select"
                className="block text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]"
              >
                Sticker Title and Author Name
              </label>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  placeholder="custom sticker"
                  value={stTitle}
                  onChange={(e) => setStTitle(e.target.value)}
                  className="clay-inset px-3.5 py-3 rounded-2xl text-sm font-extrabold text-[var(--text-primary)] outline-none sm:w-44"
                />
                <input
                  type="text"
                  placeholder="shanDev"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  className="clay-inset flex-1 px-4 py-3 rounded-2xl text-sm font-bold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:ring-2 focus:ring-emerald-400"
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
                className="flex-1 clay-btn-whatsapp px-5 py-3 rounded-full text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <span className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <span>🚀</span>
                    <span>Send Sticker &amp; Audio</span>
                  </>
                )}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4 text-center py-2">
            <div className="w-16 h-16 mx-auto rounded-3xl clay-btn-whatsapp flex items-center justify-center text-3xl animate-squish">
              ✅
            </div>
            <div className="space-y-1">
              <h4 className="font-display text-lg font-bold text-[var(--text-primary)]">
                Dispatched to WhatsApp!
              </h4>
              <p className="text-sm font-semibold text-[var(--text-secondary)]">
                {result.message}
              </p>
            </div>
            <div className="clay-inset p-3.5 rounded-2xl text-left text-xs font-mono space-y-1 text-[var(--text-secondary)]">
              <div>
                <span className="text-[var(--text-muted)]">Endpoint:</span> POST /stsend (FormData)
              </div>
              <div>
                <span className="text-[var(--text-muted)]">Recipient:</span> {result.sentTo}
              </div>
              <div>
                <span className="text-[var(--text-muted)]">WebP Size:</span> {result.webpSizeKb} KB
              </div>
              {result.hasSound && (
                <div>
                  <span className="text-[var(--text-muted)]">WAV Size:</span> {result.wavSizeKb} KB
                </div>
              )}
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
