"use client";

import { useEffect, useState } from "react";

export function SplashLoader({ children }) {
  const [phase, setPhase] = useState("loading"); // "loading" | "fading" | "done"
  const [progress, setProgress] = useState(18);

  useEffect(() => {
    const t1 = setTimeout(() => setProgress(56), 160);
    const t2 = setTimeout(() => setProgress(88), 420);
    const t3 = setTimeout(() => setProgress(100), 700);
    const t4 = setTimeout(() => setPhase("fading"), 880);
    const t5 = setTimeout(() => setPhase("done"), 1300);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
      clearTimeout(t5);
    };
  }, []);

  return (
    <>
      {phase !== "done" && (
        <div
          aria-live="polite"
          aria-label="Loading AudioSticker"
          className={`fixed inset-0 z-[100] flex flex-col items-center justify-center px-6 transition-all duration-400 clay-bg-canvas ${
            phase === "fading" ? "opacity-0 scale-105 pointer-events-none" : "opacity-100 scale-100"
          }`}
        >
          <div className="clay-card max-w-sm w-full p-8 flex flex-col items-center text-center gap-5">
            {/* Bouncing Clay Mascot */}
            <div className="relative">
              <div className="w-24 h-24 rounded-[30px] clay-btn-emerald flex items-center justify-center text-5xl animate-squish">
                <span role="img" aria-label="Audio Sticker">
                  🎧
                </span>
              </div>
              <span className="absolute -top-2 -right-3 px-2.5 py-1 rounded-full text-xs font-extrabold clay-btn-coral shadow-md animate-bounce">
                WAV+WebP
              </span>
            </div>

            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                WhatsApp AudioSticker
              </h2>
              <p className="text-sm font-semibold text-[var(--text-secondary)]">
                Preparing local 512×512 sticker engine...
              </p>
            </div>

            {/* Animated Equalizer */}
            <div className="flex items-end justify-center gap-1.5 h-7">
              <span className="w-2 h-6 rounded-full bg-emerald-400 origin-bottom eq-bar-1" />
              <span className="w-2 h-7 rounded-full bg-violet-400 origin-bottom eq-bar-2" />
              <span className="w-2 h-5 rounded-full bg-pink-400 origin-bottom eq-bar-3" />
              <span className="w-2 h-7 rounded-full bg-sky-400 origin-bottom eq-bar-4" />
              <span className="w-2 h-6 rounded-full bg-amber-400 origin-bottom eq-bar-2" />
            </div>

            {/* Clay Progress Track */}
            <div className="w-full h-4 p-1 clay-inset rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-sky-400 to-violet-500 transition-all duration-300 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>

            <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              100% Private • Browser-Only Processing
            </span>
          </div>
        </div>
      )}

      <div
        className={`min-h-screen flex flex-col transition-all duration-500 ${
          phase === "loading" ? "opacity-0 translate-y-2" : "opacity-100 translate-y-0"
        }`}
      >
        {children}
      </div>
    </>
  );
}
