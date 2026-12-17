export const STICKERS_DATA = [];

export function getStickerCounts() {
  return {
    all: STICKERS_DATA.length,
    withSound: STICKERS_DATA.filter((s) => s.hasSound).length,
    noSound: STICKERS_DATA.filter((s) => !s.hasSound).length,
    noAnimation: STICKERS_DATA.filter((s) => !s.isAnimated).length,
  };
}
