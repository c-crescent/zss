import { GENDERS } from '@/content';
import { cameByRadio, canAcceptRadioRecruit, fullName } from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { Icon } from '../../art/Icon';
import { OccupationTag } from '../survivors/OccupationTag';
import { TraitTags } from '../survivors/TraitTags';
import { Tip } from '../Tip';

/**
 * A friendly survivor waiting at the base, who answered the radio tower's call
 * or came in a story event: take them in or turn them away. Shown in the base's sheet; nothing
 * while nobody is waiting.
 */
export function RadioRecruitOffer() {
  const game = useGameStore((s) => s.game);
  const answer = useGameStore((s) => s.answerRadioRecruit);
  const over = useGameOver();
  const recruit = game.radioRecruit;
  if (!recruit) return null;
  const first = recruit.info.firstName;
  const heading = cameByRadio(recruit) ? 'Radio call answered' : 'Someone at the gate';
  const blocked = canAcceptRadioRecruit(game);

  return (
    <section
      aria-label={heading}
      className="space-y-2 border-3 border-success bg-panel px-3 py-2.5"
    >
      <div className="flex items-center gap-3">
        <span className="text-success">
          <Icon name="people" className="h-7 w-7" />
        </span>
        <p className="min-w-0">
          <span className="block font-display text-xl leading-tight">
            {heading}: {fullName(recruit)}
          </span>
          <span className="text-sm">
            {recruit.info.age}, {GENDERS[recruit.info.gender].name.toLowerCase()},{' '}
            <OccupationTag occupation={recruit.info.occupation} />. At the gate, asking to join.
          </span>
        </p>
      </div>
      <TraitTags traits={recruit.traits} />
      <div className="flex flex-wrap gap-2.5">
        <Tip content={blocked ?? `${first} joins and gets to know everyone at the base.`}>
          <span tabIndex={blocked ? 0 : undefined} className="inline-flex">
            <button
              type="button"
              disabled={blocked !== null}
              onClick={() => answer(true)}
              className="btn"
            >
              Welcome {first}
            </button>
          </span>
        </Tip>
        <button
          type="button"
          disabled={over}
          onClick={() => answer(false)}
          className="btn btn-line"
        >
          Turn away
        </button>
      </div>
      {blocked && <p className="text-sm text-warn">{blocked}</p>}
    </section>
  );
}
