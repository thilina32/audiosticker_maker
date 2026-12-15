"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useTheme } from "./ThemeProvider";

export function Navbar() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);

  const navItems = [
    { href: "/", label: "Home" },
    { href: "/sticker", label: "Sticker Gallery" },
    { href: "/sticker?stid=45", label: "Featured #45" },
    { href: "/#how-it-works", label: "How It Works" },
  ];

  return (
    <header className="z-40 px-4 sm:px-6 lg:px-8 pt-2">
      <nav className="mx-auto max-w-7xl clay-card px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-3 group shrink-0">
          <div className="w-11 h-11 rounded-2xl clay-btn-emerald flex items-center justify-center text-xl group-hover:scale-105 transition-transform">
            🎙️
          </div>
          <div className="flex flex-col leading-tight">
            <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-[var(--text-primary)]">
              AudioSticker
            </span>
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
              100% Local Studio
            </span>
          </div>
        </Link>

        {/* Desktop Links */}
        <div className="hidden md:flex items-center gap-2">
          {navItems.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : item.href === "/sticker"
                ? pathname === "/sticker"
                : false;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-4 py-2 rounded-full text-sm font-bold transition-all ${
                  isActive
                    ? "clay-btn-violet text-white"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2.5">
          {/* Theme Switch */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            className="clay-pill px-3.5 py-2 flex items-center gap-2 text-xs sm:text-sm font-extrabold text-[var(--text-primary)] cursor-pointer"
          >
            <span className="text-base leading-none">
              {theme === "dark" ? "☀️" : "🌙"}
            </span>
            <span className="hidden sm:inline">
              {theme === "dark" ? "Light" : "Dark"}
            </span>
          </button>

          <Link
            href="/#uploader-box"
            className="hidden sm:inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-extrabold clay-btn-emerald"
          >
            <span>✨</span>
            <span>Make Sticker</span>
          </Link>

          {/* Mobile menu button */}
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="md:hidden clay-pill w-10 h-10 flex items-center justify-center text-lg cursor-pointer"
          >
            {menuOpen ? "✕" : "☰"}
          </button>
        </div>
      </nav>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div className="md:hidden mx-auto max-w-7xl mt-2 clay-card p-4 flex flex-col gap-2 animate-modal-pop">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMenuOpen(false)}
              className="px-4 py-2.5 rounded-2xl text-sm font-bold text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10"
            >
              {item.label}
            </Link>
          ))}
          <Link
            href="/#uploader-box"
            onClick={() => setMenuOpen(false)}
            className="mt-1 px-4 py-3 rounded-2xl text-center text-sm font-extrabold clay-btn-emerald"
          >
            ✨ Make Sticker Now
          </Link>
        </div>
      )}
    </header>
  );
}
