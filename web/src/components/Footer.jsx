import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-16 px-4 sm:px-6 lg:px-8 pb-10">
      <div className="mx-auto max-w-7xl clay-card p-7 sm:p-10">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl clay-btn-emerald flex items-center justify-center text-lg">
                🎙️
              </div>
              <span className="font-display text-xl font-bold text-[var(--text-primary)]">
                WhatsApp AudioSticker Maker
              </span>
            </div>
            <p className="text-sm text-[var(--text-secondary)] max-w-md leading-relaxed">
              Turn short videos and images into animated 512×512 WhatsApp WebP
              stickers with separate WAV voice &amp; sound clips. Zero uploads —
              all media processing stays 100% private in your browser.
            </p>
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full clay-inset text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
              <span>🔒</span>
              <span>Zero Server Upload • Local Browser Engine</span>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="font-display text-sm font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Explore
            </h3>
            <ul className="space-y-2 text-sm font-bold text-[var(--text-secondary)]">
              <li>
                <Link href="/" className="hover:text-emerald-500 transition-colors">
                  Home &amp; Uploader
                </Link>
              </li>
              <li>
                <Link href="/sticker" className="hover:text-emerald-500 transition-colors">
                  Full Sticker Gallery
                </Link>
              </li>
              <li>
                <Link href="/sticker?stid=45" className="hover:text-emerald-500 transition-colors">
                  Highlighted Sticker #45
                </Link>
              </li>
              <li>
                <Link href="/#how-it-works" className="hover:text-emerald-500 transition-colors">
                  WhatsApp Sticker Guide
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="font-display text-sm font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Sticker Specs
            </h3>
            <ul className="space-y-2 text-xs font-bold text-[var(--text-secondary)]">
              <li className="clay-inset px-3 py-2 rounded-xl flex justify-between">
                <span>Canvas</span>
                <span className="text-[var(--text-primary)]">512 × 512 px</span>
              </li>
              <li className="clay-inset px-3 py-2 rounded-xl flex justify-between">
                <span>Sticker Format</span>
                <span className="text-[var(--text-primary)]">WebP (&lt; 500 KB)</span>
              </li>
              <li className="clay-inset px-3 py-2 rounded-xl flex justify-between">
                <span>Audio Format</span>
                <span className="text-[var(--text-primary)]">WAV Clip (≤ 10s)</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-black/5 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-bold text-[var(--text-muted)]">
          <p>© 2026 AudioSticker Studio • Crafted with Claymorphism UI</p>
          <p>WebP + WAV Ready for WhatsApp Stickers</p>
        </div>
      </div>
    </footer>
  );
}
