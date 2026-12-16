import { useState } from 'react';
import { ATTRIBUTES, SKILLS, type SkillId } from '@/content';
import { roomInSkill, skillValue, type Human, type SkillAllocation } from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { sortSkills } from '../../sortSkills';

/**
 * Spend a survivor's skill points: + and − per skill (1 point = 1 trained
 * rank), then confirm. Nothing changes until "Spend" is pressed.
 */
export function SkillAllocator({ human }: { human: Human }) {
  const spendSkills = useGameStore((s) => s.spendSkills);
  const over = useGameOver();
  const [allocation, setAllocation] = useState<SkillAllocation>({});
  const [error, setError] = useState<string | null>(null);

  const planned = Object.values(allocation).reduce((a, b) => a + (b ?? 0), 0);
  const left = human.stats.skillPoints - planned;
  const add = (skill: SkillId, delta: number) =>
    setAllocation((a) => ({ ...a, [skill]: Math.max(0, (a[skill] ?? 0) + delta) }));

  return (
    <section aria-label={`Spend ${human.info.firstName}'s skill points`} className="pb-2">
      <p className="py-1 text-muted">
        <span className="font-extrabold text-warn tabular-nums" data-testid="points-left">
          {left}
        </span>{' '}
        of {human.stats.skillPoints} skill points left to spend. Each point adds 1 to a skill.
      </p>
      <ul className="columns-[17rem] gap-x-8" aria-label="Skills">
        {sortSkills(human).map((id) => {
          const extra = allocation[id] ?? 0;
          const room = roomInSkill(human, id) - extra;
          return (
            <li
              key={id}
              className="flex min-h-12 break-inside-avoid items-center gap-1 border-b border-hair"
            >
              <span className="flex-1">
                {SKILLS[id].name}{' '}
                <span className="text-xs text-muted">{ATTRIBUTES[SKILLS[id].attribute].short}</span>
              </span>
              <span className="w-14 pr-2 text-right text-lg font-extrabold tabular-nums">
                {skillValue(human, id)}
                {extra > 0 && <span className="text-warn"> +{extra}</span>}
              </span>
              <button
                type="button"
                aria-label={`Remove a point from ${SKILLS[id].name}`}
                disabled={extra === 0}
                onClick={() => add(id, -1)}
                className="btn btn-icon text-2xl btn-line"
              >
                −
              </button>
              <button
                type="button"
                aria-label={`Add a point to ${SKILLS[id].name}`}
                disabled={left === 0 || room <= 0}
                onClick={() => add(id, 1)}
                className="btn btn-icon text-2xl"
              >
                +
              </button>
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="py-1 text-warn">
          {error}
        </p>
      )}
      <div className="sticky -bottom-[30px] z-5 flex justify-end gap-2.5 bg-surface py-2.5 max-[899px]:-bottom-[26px]">
        <button
          type="button"
          disabled={planned === 0}
          onClick={() => setAllocation({})}
          className="btn btn-line"
        >
          Reset
        </button>
        <button
          type="button"
          disabled={planned === 0 || over}
          onClick={() => {
            const result = spendSkills(human.id, allocation);
            setError(result);
            if (!result) setAllocation({});
          }}
          className="btn"
        >
          Spend {planned} point{planned === 1 ? '' : 's'}
        </button>
      </div>
    </section>
  );
}
