import { Suspense } from "react";
import { MediaUploader } from "@/components/MediaUploader";
import { StickerGallery } from "@/components/StickerGallery";

function GalleryFallback() {
  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="clay-card p-8 text-center font-bold text-[var(--text-secondary)]">
        Loading Sticker Gallery...
      </div>
    </section>
  );
}

export default function HomePage() {
  return (
    <div className="pb-8">
      {/* Hero + Uploader Section */}
      <section className="relative px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-6">
        <div className="mx-auto max-w-5xl text-center space-y-6">
          {/* Top Pill */}
          <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full clay-pill text-xs sm:text-sm font-extrabold text-[var(--text-primary)]">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
            <span>512×512 Animated WebP + WAV • 100% Local in Browser</span>
          </div>

          {/* Main Title */}
          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.08] text-[var(--text-primary)]">
            WhatsApp{" "}
            <span className="bg-gradient-to-r from-emerald-500 via-sky-500 to-violet-500 bg-clip-text text-transparent">
              Audio Sticker
            </span>{" "}
            Maker
          </h1>

          {/* Short Description (exact user copy) */}
          <p className="mx-auto max-w-3xl text-base sm:text-lg font-semibold leading-relaxed text-[var(--text-secondary)]">
            Turn short videos into WhatsApp sound stickers as an animated
            512×512 WebP plus a separate WAV audio clip — with meme captions,
            crop &amp; shape controls, and voice recording — or browse the ready
            sticker gallery. Everything runs locally in your browser with zero
            uploads.
          </p>

          {/* Playful Floating Stat Pills */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1 pb-3">
            <div className="clay-card-soft px-4 py-2 flex items-center gap-2 text-xs sm:text-sm font-extrabold animate-float-slow">
              <span>✂️</span>
              <span>Crop &amp; Shape Controls</span>
            </div>
            <div className="clay-card-soft px-4 py-2 flex items-center gap-2 text-xs sm:text-sm font-extrabold animate-float-reverse">
              <span>🎙️</span>
              <span>Voice Recording</span>
            </div>
            <div className="clay-card-soft px-4 py-2 flex items-center gap-2 text-xs sm:text-sm font-extrabold animate-float-slow">
              <span>💬</span>
              <span>Meme Captions</span>
            </div>
          </div>
        </div>

        {/* Animated Uploader */}
        <div className="mt-4">
          <MediaUploader />
        </div>
      </section>

      {/* STICKER GALLERY Section */}
      <Suspense fallback={<GalleryFallback />}>
        <StickerGallery mode="preview" initialLimit={8} />
      </Suspense>

      {/* How It Works Section */}
      <section
        id="how-it-works"
        className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-4"
      >
        <div className="clay-card p-6 sm:p-10 space-y-6">
          <div className="text-center space-y-2">
            <span className="inline-block clay-inset px-4 py-1.5 rounded-full text-xs font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Simple 3-Step Workflow
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
              How WhatsApp Audio Stickers Work
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="clay-card-soft p-6 space-y-3">
              <div className="w-12 h-12 rounded-2xl clay-btn-emerald flex items-center justify-center text-2xl">
                1️⃣
              </div>
              <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                Pick Video, Image, or Gallery
              </h3>
              <p className="text-sm font-semibold text-[var(--text-secondary)] leading-relaxed">
                Drop any video or image into the local uploader — nothing is
                ever sent to a server — or choose a ready-made sticker from the
                gallery.
              </p>
            </div>

            <div className="clay-card-soft p-6 space-y-3">
              <div className="w-12 h-12 rounded-2xl clay-btn-violet flex items-center justify-center text-2xl">
                2️⃣
              </div>
              <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                Download WebP + WAV Pair
              </h3>
              <p className="text-sm font-semibold text-[var(--text-secondary)] leading-relaxed">
                Get an animated 512×512 WebP sticker under 500 KB along with its
                matching WAV audio clip, or add gallery stickers directly in
                WhatsApp.
              </p>
            </div>

            <div className="clay-card-soft p-6 space-y-3">
              <div className="w-12 h-12 rounded-2xl clay-btn-sky flex items-center justify-center text-2xl">
                3️⃣
              </div>
              <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                Add via WhatsApp Create Sticker
              </h3>
              <p className="text-sm font-semibold text-[var(--text-secondary)] leading-relaxed">
                In WhatsApp, open Stickers → Create Sticker (+), import your
                downloaded WebP, and drop the WAV clip in chat for instant sound
                reactions!
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
