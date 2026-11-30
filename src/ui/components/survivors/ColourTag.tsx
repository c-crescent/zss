import { COLOUR_TAGS, type ColourTagId } from '@/content';
import { TAG_TEXT } from '../../colourTagClass';
import { ChevronIcon } from './ChevronIcon';

/** A survivor's colour tag as a filled chevron, or nothing if they're untagged. */
export function ColourTag({ tag }: { tag: ColourTagId | null }) {
  if (!tag) return null;
  return (
    <span
      role="img"
      aria-label={`${COLOUR_TAGS[tag].name} tag`}
      title={`${COLOUR_TAGS[tag].name} tag`}
      className={`inline-flex ${TAG_TEXT[tag]}`}
    >
      <ChevronIcon filled />
    </span>
  );
}
