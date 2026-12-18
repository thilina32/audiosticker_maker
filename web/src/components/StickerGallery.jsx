"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { StickerCard } from "./StickerCard";
import { DownloadModal } from "./DownloadModal";
import {
  getMediaProxyUrl,
  playStickerAudio,
  stopStickerAudio,
} from "@/lib/media-generator";

const FILTERS = [
  { id: "all", label: "All Stickers", icon: "✨", countKey: "all" },
  { id: "with-sound", label: "With Sound", icon: "🔊", countKey: "withSound" },
  { id: "no-sound", label: "No Sound", icon: "🔇", countKey: "noSound" },
  {
    id: "no-animation",
    label: "No Animation",
    icon: "🖼️",
    countKey: "noAnimation",
  },
];

function getPaginationItems(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const items = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) items.push("ellipsis-left");
  for (let p = start; p <= end; p++) {
    items.push(p);
  }
  if (end < totalPages - 1) items.push("ellipsis-right");
  items.push(totalPages);

  return items;
}

export function StickerGallery({ mode = "preview", initialLimit = 8 }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const urlStid = mode === "directory" ? searchParams.get("stid") : null;
  const urlPageRaw =
    mode === "directory"
      ? Number.parseInt(searchParams.get("page") || "1", 10)
      : 1;
  const urlFilter =
    mode === "directory" ? searchParams.get("filter") || "all" : "all";
  const urlQuery = mode === "directory" ? searchParams.get("q") || "" : "";

  const [filter, setFilter] = useState(urlFilter);
  const [page, setPage] = useState(
    Number.isFinite(urlPageRaw) && urlPageRaw > 0 ? urlPageRaw : 1
  );
  const [searchQuery, setSearchQuery] = useState(urlQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(urlQuery);
  const [data, setData] = useState({
    stickers: [],
    totalCount: 0,
    filteredCount: 0,
    counts: { all: 0, withSound: 0, noSound: 0, noAnimation: 0 },
    page: 1,
    limit: initialLimit,
    totalPages: 1,
    highlightedId: null,
    highlightedSticker: null,
  });
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");
  const [reloadNonce, setReloadNonce] = useState(0);
  const [playingId, setPlayingId] = useState(null);
  const [downloadSticker, setDownloadSticker] = useState(null);

  // Debounce search query so large-database searches don't spam serverless endpoints
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const params = new URLSearchParams();
    params.set("filter", filter);
    params.set("page", String(page));
    params.set("limit", String(initialLimit));
    if (debouncedQuery) params.set("q", debouncedQuery);
    if (urlStid) params.set("stid", urlStid);

    fetch(`/api/stickers?${params.toString()}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json?.error || "Failed to load stickers.");
        }
        return json;
      })
      .then((json) => {
        if (!active) return;
        setFetchError("");
        setData(json);
        setLoading(false);
      })
      .catch((err) => {
        if (!active || err?.name === "AbortError") return;
        setFetchError(err?.message || "Failed to connect to sticker database.");
        setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [filter, page, debouncedQuery, urlStid, initialLimit, reloadNonce]);

  // Stop any active audio when component unmounts
  useEffect(() => {
    return () => {
      stopStickerAudio();
    };
  }, []);

  // Scroll highlighted sticker into view if ?stid= is present
  useEffect(() => {
    if (!loading && data.highlightedId) {
      const el = document.getElementById(`sticker-card-${data.highlightedId}`);
      if (el) {
        const timer = setTimeout(() => {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 250);
        return () => clearTimeout(timer);
      }
    }
  }, [loading, data.highlightedId]);

  const handleToggleSound = (sticker) => {
    if (!sticker.hasSound || !sticker.audioUrl) return;
    if (playingId === sticker.id) {
      stopStickerAudio();
      setPlayingId(null);
      return;
    }
    setPlayingId(sticker.id);
    playStickerAudio(sticker, () => {
      setPlayingId((prev) => (prev === sticker.id ? null : prev));
    });
  };

  const handleSelectFilter = (nextFilter) => {
    setLoading(true);
    setFilter(nextFilter);
    setPage(1);
    if (mode === "directory") {
      const nextParams = new URLSearchParams(searchParams.toString());
      nextParams.set("filter", nextFilter);
      nextParams.set("page", "1");
      router.replace(`/sticker?${nextParams.toString()}`, { scroll: false });
    }
  };

  const handleSearchChange = (value) => {
    setLoading(true);
    setSearchQuery(value);
    setPage(1);
  };

  const handlePageChange = (nextPage) => {
    if (nextPage < 1 || nextPage > data.totalPages) return;
    setLoading(true);
    setPage(nextPage);
    if (mode === "directory") {
      const nextParams = new URLSearchParams(searchParams.toString());
      nextParams.set("page", String(nextPage));
      router.push(`/sticker?${nextParams.toString()}`, { scroll: false });
    }
    const section = document.getElementById("sticker-gallery-section");
    section?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleStickerDownloaded = (stickerId) => {
    setData((prev) => ({
      ...prev,
      stickers: prev.stickers.map((s) =>
        s.id === stickerId ? { ...s, downloads: (s.downloads || 0) + 1 } : s
      ),
      highlightedSticker:
        prev.highlightedSticker?.id === stickerId
          ? {
              ...prev.highlightedSticker,
              downloads: (prev.highlightedSticker.downloads || 0) + 1,
            }
          : prev.highlightedSticker,
    }));
    setDownloadSticker((prev) =>
      prev?.id === stickerId
        ? { ...prev, downloads: (prev.downloads || 0) + 1 }
        : prev
    );
  };

  const paginationItems = getPaginationItems(data.page, data.totalPages);

  return (
    <section
      id="sticker-gallery-section"
      className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-7"
    >
      {/* Gallery Header */}
      <div className="clay-card p-6 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full clay-inset text-xs font-extrabold text-violet-600 dark:text-violet-300 uppercase tracking-wider">
              <span>🎨</span>
              <span>Channel Sticker Collection</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)]">
                STICKER GALLERY
              </h2>
              <span className="clay-btn-emerald px-3.5 py-1 rounded-full text-xs sm:text-sm font-extrabold">
                {data.filteredCount} Stickers
              </span>
            </div>
            <p className="text-sm font-semibold text-[var(--text-secondary)]">
              Preview WebP stickers &amp; OGG audio, download WebP + converted
              WAV clips, or tap Add to WhatsApp to open directly in WhatsApp.
            </p>
          </div>

          {/* Search box */}
          <div className="flex items-center gap-2.5 w-full lg:w-72">
            <div className="clay-inset flex items-center gap-2 px-4 py-2.5 rounded-full w-full">
              <span className="text-sm">🔍</span>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Search title, tag, #id..."
                className="bg-transparent w-full text-sm font-bold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
              />
            </div>
          </div>
        </div>

        {/* Shared Highlight Banner when ?stid= is active */}
        {data.highlightedSticker && (
          <div className="clay-inset p-4 rounded-2xl border border-emerald-500/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl sticker-checkerboard p-1 flex items-center justify-center shrink-0 overflow-hidden">
                {data.highlightedSticker.stickerUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={data.highlightedSticker.stickerUrl}
                    alt={data.highlightedSticker.title}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      e.currentTarget.src = getMediaProxyUrl(
                        data.highlightedSticker.stickerUrl
                      );
                    }}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <span className="text-xl">✨</span>
                )}
              </div>
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Shared Link Detected (?stid={data.highlightedSticker.id})
                </p>
                <p className="text-sm font-bold text-[var(--text-primary)]">
                  Highlighting &ldquo;{data.highlightedSticker.title}&rdquo; among
                  the gallery stickers!
                </p>
              </div>
            </div>
            <Link
              href="/sticker"
              className="clay-pill px-4 py-2 text-xs font-extrabold text-[var(--text-secondary)] shrink-0"
            >
              Clear Highlight ✕
            </Link>
          </div>
        )}

        {/* Filter Buttons with Counts */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {FILTERS.map((item) => {
              const active = filter === item.id;
              const count = data.counts?.[item.countKey] ?? 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectFilter(item.id)}
                  className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-extrabold flex items-center gap-2 cursor-pointer transition-all ${
                    active
                      ? "clay-btn-violet text-white scale-[1.03]"
                      : "clay-pill text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span>{item.icon}</span>
                  <span>{item.label}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
                      active
                        ? "bg-white/25 text-white"
                        : "bg-black/5 dark:bg-white/10 text-[var(--text-primary)]"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="text-xs font-extrabold text-[var(--text-muted)]">
            Showing {data.stickers.length} of {data.filteredCount} (
            {data.totalCount} total)
          </div>
        </div>
      </div>

      {/* Stickers Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {Array.from({ length: initialLimit }).map((_, idx) => (
            <div
              key={idx}
              className="clay-card p-5 h-[410px] flex flex-col justify-between animate-pulse"
            >
              <div className="clay-inset h-52 rounded-[24px]" />
              <div className="space-y-2.5">
                <div className="h-5 w-3/4 rounded-full bg-black/10 dark:bg-white/10" />
                <div className="h-4 w-1/2 rounded-full bg-black/10 dark:bg-white/10" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="h-10 rounded-2xl bg-black/10 dark:bg-white/10" />
                <div className="h-10 rounded-2xl bg-black/10 dark:bg-white/10" />
              </div>
            </div>
          ))}
        </div>
      ) : fetchError ? (
        <div className="clay-card p-12 text-center space-y-3">
          <div className="text-5xl">⚠️</div>
          <h3 className="font-display text-xl font-bold text-[var(--text-primary)]">
            Could not load stickers
          </h3>
          <p className="text-sm font-semibold text-[var(--text-secondary)]">
            {fetchError}
          </p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setReloadNonce((n) => n + 1);
            }}
            className="clay-btn-emerald px-5 py-2.5 rounded-full text-sm font-extrabold cursor-pointer"
          >
            Try Again
          </button>
        </div>
      ) : data.stickers.length === 0 ? (
        <div className="clay-card p-12 text-center space-y-3">
          <div className="text-5xl">🧐</div>
          <h3 className="font-display text-xl font-bold text-[var(--text-primary)]">
            No matching stickers found
          </h3>
          <p className="text-sm font-semibold text-[var(--text-secondary)]">
            Try clearing your search or switching to another filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setDebouncedQuery("");
              handleSelectFilter("all");
            }}
            className="clay-btn-emerald px-5 py-2.5 rounded-full text-sm font-extrabold cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {data.stickers.map((sticker) => (
            <StickerCard
              key={sticker.id}
              sticker={sticker}
              isPlaying={playingId === sticker.id}
              onToggleSound={handleToggleSound}
              onOpenDownload={(s) => setDownloadSticker(s)}
              isHighlighted={data.highlightedId === sticker.id}
            />
          ))}
        </div>
      )}

      {/* Bottom Controls: "More" button on Home preview, Windowed Pagination on /sticker */}
      {mode === "preview" ? (
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
          <Link
            href="/sticker"
            className="clay-btn-violet px-8 py-4 rounded-full text-base font-extrabold flex items-center gap-3 shadow-xl"
          >
            <span>🚀</span>
            <span>More Stickers ({data.totalCount} Total)</span>
            <span>→</span>
          </Link>
        </div>
      ) : (
        <div className="clay-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs sm:text-sm font-extrabold text-[var(--text-secondary)]">
            Page <span className="text-[var(--text-primary)]">{data.page}</span>{" "}
            of{" "}
            <span className="text-[var(--text-primary)]">
              {data.totalPages}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={data.page <= 1}
              onClick={() => handlePageChange(data.page - 1)}
              className="clay-pill px-4 py-2 text-xs sm:text-sm font-extrabold text-[var(--text-primary)] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              ← Prev
            </button>

            {paginationItems.map((item) =>
              typeof item === "string" ? (
                <span
                  key={item}
                  className="px-2 text-xs sm:text-sm font-extrabold text-[var(--text-muted)] select-none"
                >
                  …
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  onClick={() => handlePageChange(item)}
                  className={`w-10 h-10 rounded-full text-xs sm:text-sm font-extrabold cursor-pointer transition-all ${
                    item === data.page
                      ? "clay-btn-emerald text-white scale-105"
                      : "clay-pill text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {item}
                </button>
              )
            )}

            <button
              type="button"
              disabled={data.page >= data.totalPages}
              onClick={() => handlePageChange(data.page + 1)}
              className="clay-btn-violet px-4 py-2 rounded-full text-xs sm:text-sm font-extrabold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              Next Page →
            </button>
          </div>
        </div>
      )}

      {/* Download Modal */}
      <DownloadModal
        key={downloadSticker?.id || "none"}
        sticker={downloadSticker}
        onClose={() => setDownloadSticker(null)}
        onDownloaded={handleStickerDownloaded}
      />
    </section>
  );
}
