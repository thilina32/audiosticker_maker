import Link from "next/link";
import { Suspense } from "react";
import { StickerGallery } from "@/components/StickerGallery";

export const metadata = {
  title: "Sticker Gallery — WhatsApp AudioSticker Maker",
  description:
    "Browse all animated 512×512 WhatsApp stickers with sound, silent, and static filters, download WebP + WAV clips, or send directly to WhatsApp.",
};

function DirectoryFallback() {
  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="clay-card p-10 text-center font-bold text-[var(--text-secondary)]">
        Loading Sticker Directory...
      </div>
    </div>
  );
}

export default function StickerDirectoryPage() {
  return (
    <div className="pt-6 pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="clay-pill px-4 py-2 text-xs sm:text-sm font-extrabold text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-2"
          >
            <span>←</span>
            <span>Back to Home &amp; Uploader</span>
          </Link>

          <Link
            href="/sticker?stid=45"
            className="clay-pill px-4 py-2 text-xs sm:text-sm font-extrabold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-2"
          >
            <span>✨</span>
            <span>Test Shared Link (?stid=45)</span>
          </Link>
        </div>
      </div>

      <Suspense fallback={<DirectoryFallback />}>
        <StickerGallery mode="directory" initialLimit={8} />
      </Suspense>
    </div>
  );
}
