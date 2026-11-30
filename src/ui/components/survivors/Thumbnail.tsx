import { THUMBNAIL_RULES } from '@/content';

/**
 * A survivor's picture, or nothing if they have none. Small (16px) by
 * default; `large` shows the stored 32px size, for the survivor panel.
 */
export function Thumbnail({ url, large = false }: { url: string | null; large?: boolean }) {
  if (!url) return null;
  const size = large ? THUMBNAIL_RULES.size : THUMBNAIL_RULES.smallSize;
  return (
    <img
      src={url}
      alt="Survivor picture"
      width={size}
      height={size}
      className="shrink-0 rounded-sm"
    />
  );
}
