/**
 * SURVIVOR THUMBNAILS
 *
 * The player can give a survivor a small picture (a thumbnail) from the
 * customise menu. The picture is shrunk to a SIZE × SIZE square PNG in the
 * browser and stored as a data URL in the game, in a shared library the
 * player can reuse for other survivors. It's shown at full SIZE on the
 * survivor panel and scaled down to SMALL_SIZE everywhere else.
 */
export const THUMBNAIL_RULES = {
  /** Width and height of the stored thumbnail, in pixels (shown at this size in the survivor panel). */
  size: 32,
  /** Width and height it's shown at in lists, cards and the menu button. */
  smallSize: 16,
  /** How many pictures the library keeps; adding more drops the oldest unused one. */
  libraryMax: 24,
  /** The longest data URL accepted (a 32×32 PNG is a few thousand characters). */
  maxLength: 12000,
} as const;
