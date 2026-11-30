import { fullName, type Human } from '@/sim';
import { ColourTag } from './ColourTag';
import { Thumbnail } from './Thumbnail';

/** A survivor's full name, led by their picture if they have one, else their colour tag. For lists. */
export function SurvivorName({
  human,
}: {
  human: Pick<Human, 'info' | 'colourTag' | 'thumbnail'>;
}) {
  return (
    <span className="inline-flex items-center gap-1">
      {human.thumbnail ? <Thumbnail url={human.thumbnail} /> : <ColourTag tag={human.colourTag} />}
      {fullName(human)}
    </span>
  );
}
