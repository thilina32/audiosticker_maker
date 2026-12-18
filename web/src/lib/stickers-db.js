import { getStickersCollection } from "./mongodb";

const DEFAULT_CHANNEL_BASE =
  "https://whatsapp.com/channel/0029Vb9HG2XLikg0ZY2jAy2g";

const STICKER_PROJECTION = {
  _id: 0,
  id: 1,
  title: 1,
  tags: 1,
  hasSound: 1,
  stickerUrl: 1,
  audioUrl: 1,
  isAnimated: 1,
  soundLabel: 1,
  durationSec: 1,
  shareUrl: 1,
  caption: 1,
  fileSizeKb: 1,
  downloads: 1,
  createdAt: 1,
};

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Normalizes a MongoDB sticker document to the public API shape.
 */
export function serializeSticker(doc) {
  if (!doc) return null;
  const id = String(doc.id ?? "");
  const hasSound = Boolean(doc.hasSound);
  const durationSec = Number(doc.durationSec) || 0;

  return {
    id,
    title: doc.title ? String(doc.title) : `Sticker #${id}`,
    hasCustomTitle: Boolean(doc.title),
    tags: Array.isArray(doc.tags) ? doc.tags.filter(Boolean).map(String) : [],
    hasSound,
    stickerUrl: doc.stickerUrl ? String(doc.stickerUrl) : null,
    audioUrl: doc.audioUrl ? String(doc.audioUrl) : null,
    isAnimated: Boolean(doc.isAnimated),
    soundLabel:
      doc.soundLabel ||
      (hasSound ? (durationSec > 0 ? `Audio (${durationSec}s)` : "Audio") : null),
    durationSec,
    shareUrl:
      doc.shareUrl || (id ? `${DEFAULT_CHANNEL_BASE}/${id}` : null),
    caption: doc.caption ? String(doc.caption) : "",
    fileSizeKb: Number(doc.fileSizeKb) || 0,
    downloads: Number(doc.downloads) || 0,
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
  };
}

function buildFilterCondition(filter) {
  switch (filter) {
    case "with-sound":
      return { hasSound: true };
    case "no-sound":
      return { hasSound: { $ne: true } };
    case "no-animation":
      return { isAnimated: { $ne: true } };
    case "animated":
      return { isAnimated: true };
    default:
      return null;
  }
}

function buildSearchCondition(rawQuery) {
  const trimmed = String(rawQuery || "").trim();
  if (!trimmed) return null;

  const withoutHash = trimmed.replace(/^#/, "");
  const regex = { $regex: escapeRegex(trimmed), $options: "i" };
  const tagRegex = withoutHash
    ? { $regex: escapeRegex(withoutHash), $options: "i" }
    : regex;

  const orClauses = [
    { title: regex },
    { caption: regex },
    { tags: tagRegex },
  ];

  if (withoutHash) {
    orClauses.push({ id: withoutHash });
  }

  return { $or: orClauses };
}

function combineConditions(conditions) {
  const active = conditions.filter(Boolean);
  if (active.length === 0) return {};
  if (active.length === 1) return active[0];
  return { $and: active };
}

/**
 * Queries stickers from MongoDB with indexed filtering, search, pagination,
 * global filter tab counts, and optional ?stid= highlight lookup.
 */
export async function queryStickers({
  filter = "all",
  q = "",
  page = 1,
  limit = 8,
  stid = null,
} = {}) {
  const collection = await getStickersCollection();

  const filterCondition = buildFilterCondition(filter);
  const searchCondition = buildSearchCondition(q);
  const finalQuery = combineConditions([filterCondition, searchCondition]);

  const stidClean = stid ? String(stid).trim().replace(/^#/, "") : "";

  const [totalCount, withSoundCount, noAnimationCount, filteredCount, stidDoc] =
    await Promise.all([
      collection.countDocuments({}),
      collection.countDocuments({ hasSound: true }),
      collection.countDocuments({ isAnimated: { $ne: true } }),
      collection.countDocuments(finalQuery),
      stidClean
        ? collection.findOne({ id: stidClean }, { projection: STICKER_PROJECTION })
        : Promise.resolve(null),
    ]);

  const safeLimit = Number.isFinite(limit)
    ? Math.min(Math.max(limit, 1), 48)
    : 8;
  const totalPages = Math.max(1, Math.ceil(filteredCount / safeLimit));
  const safePage = Number.isFinite(page)
    ? Math.min(Math.max(page, 1), totalPages)
    : 1;
  const skip = (safePage - 1) * safeLimit;

  const docs = await collection
    .find(finalQuery, { projection: STICKER_PROJECTION })
    .sort({ createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(safeLimit)
    .toArray();

  let stickers = docs.map(serializeSticker);
  let highlightedId = null;
  let highlightedSticker = null;

  if (stidDoc) {
    highlightedSticker = serializeSticker(stidDoc);
    highlightedId = highlightedSticker.id;
    const alreadyIncluded = stickers.some((s) => s.id === highlightedId);
    if (!alreadyIncluded) {
      stickers = [highlightedSticker, ...stickers];
    }
  }

  return {
    stickers,
    totalCount,
    filteredCount,
    counts: {
      all: totalCount,
      withSound: withSoundCount,
      noSound: Math.max(0, totalCount - withSoundCount),
      noAnimation: noAnimationCount,
    },
    page: safePage,
    limit: safeLimit,
    totalPages,
    highlightedId,
    highlightedSticker,
  };
}

export async function getStickerById(id) {
  const cleanId = String(id || "").trim().replace(/^#/, "");
  if (!cleanId) return null;
  const collection = await getStickersCollection();
  const doc = await collection.findOne(
    { id: cleanId },
    { projection: STICKER_PROJECTION }
  );
  return serializeSticker(doc);
}

export async function incrementStickerDownloads(id) {
  const cleanId = String(id || "").trim().replace(/^#/, "");
  if (!cleanId) return null;
  const collection = await getStickersCollection();
  const res = await collection.findOneAndUpdate(
    { id: cleanId },
    { $inc: { downloads: 1 }, $set: { updatedAt: new Date() } },
    { returnDocument: "after", projection: { _id: 0, id: 1, downloads: 1 } }
  );
  return res || null;
}
