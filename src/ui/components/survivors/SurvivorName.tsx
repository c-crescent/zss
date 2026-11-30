import { fullName, type Human } from '@/sim';
import { ColourTag } from './ColourTag';

/** A survivor's full name, led by their colour tag if they have one. For lists. */
export function SurvivorName({ human }: { human: Pick<Human, 'info' | 'colourTag'> }) {
  return (
    <span className="inline-flex items-center gap-1">
      <ColourTag tag={human.colourTag} />
      {fullName(human)}
    </span>
  );
}
