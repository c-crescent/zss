/**
 * Text the player types or a save file supplies (names, seeds, pictures).
 * React escapes text when it draws it, and nothing here is ever written as
 * HTML, so the danger is not markup: it is text that LOOKS different from
 * what it is. Invisible and direction-changing characters (zero-width
 * spaces, right-to-left overrides) let one name impersonate another or
 * reorder the surrounding text, and control characters (newlines, tabs, NUL)
 * break single-line layouts. cleanText() removes them.
 */

/** Control (Cc), format (Cf: zero-width, bidi) and unassigned/private-use characters. */
const UNSAFE = /[\p{Cc}\p{Cf}\p{Co}\p{Cn}\p{Zl}\p{Zp}]/gu;

/**
 * Cleans a name typed by the player: Unicode-normalised (NFC), unsafe
 * characters removed, every run of whitespace collapsed to one space, and
 * trimmed. Idempotent: cleanText(cleanText(x)) === cleanText(x).
 */
export function cleanText(input: string): string {
  return input.normalize('NFC').replace(UNSAFE, '').replace(/\s+/gu, ' ').trim();
}

/** Longest seed kept, in characters. */
export const MAX_SEED_LENGTH = 64;

/**
 * A PNG data URL, as made by the picture picker: nothing but base64 after
 * the PNG signature, so it can only ever be an inline PNG (never a link to
 * another site, or a script URL) when used as an <img> source.
 */
const PNG_DATA_URL = /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/;

/** Whether `url` is a PNG data URL of at most `maxLength` characters. */
export const isPngDataUrl = (url: string, maxLength: number) =>
  url.length <= maxLength && PNG_DATA_URL.test(url);
