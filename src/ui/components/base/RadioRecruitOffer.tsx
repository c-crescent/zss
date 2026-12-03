import { GENDERS } from '@/content';
import { canAcceptRadioRecruit, fullName } from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { OccupationTag } from '../survivors/OccupationTag';
import { TraitTags } from '../survivors/TraitTags';
import { Tip } from '../Tip';

/**
 * A friendly survivor who answered the radio tower's call, waiting at the
 * base: take them in or turn them away. Shown on the Base card; nothing
 * while nobody is waiting.
 */
export function RadioRecruitOffer() {
  const game = useGameStore((s) => s.game);
  const answer = useGameStore((s) => s.answerRadioRecruit);
  const over = useGameOver();
  const recruit = game.radioRecruit;
  if (!recruit) return null;
  const first = recruit.info.firstName;
  const blocked = canAcceptRadioRecruit(game);

  return (
    <section
      aria-label="Radio call answered"
      className="rounded border border-success/50 bg-success/10 px-2 py-1.5 text-xs"
    >
      <p>
        <span className="font-medium text-success">Radio call answered:</span>{' '}
        <span className="font-medium">{fullName(recruit)}</span>{' '}
        <span className="text-muted">
          · {recruit.info.age} · {GENDERS[recruit.info.gender].name} ·{' '}
          <OccupationTag occupation={recruit.info.occupation} />
        </span>{' '}
        is at the gate, asking to join.
      </p>
      <TraitTags traits={recruit.traits} />
      <div className="mt-1.5 flex items-center gap-3">
        <Tip content={blocked ?? `${first} joins and gets to know everyone at the base.`}>
          <span tabIndex={0} className="inline-flex">
            <button
              type="button"
              disabled={blocked !== null}
              onClick={() => answer(true)}
              className="rounded bg-accent px-2 py-0.5 font-medium text-accent-ink hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Welcome {first}
            </button>
          </span>
        </Tip>
        <button
          type="button"
          disabled={over}
          onClick={() => answer(false)}
          className="text-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
        >
          Turn away
        </button>
      </div>
    </section>
  );
}
