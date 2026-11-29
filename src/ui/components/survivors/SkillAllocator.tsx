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
    <section aria-label={`Spend ${human.info.firstName}'s skill points`} className="space-y-2">
      <p className="text-sm">
        <span className="font-semibold text-accent tabular-nums" data-testid="points-left">
          {left}
        </span>{' '}
        of {human.stats.skillPoints} skill points left to spend. Each point adds 1 to a skill.
      </p>
      <ul className="columns-1 gap-x-6 text-sm sm:columns-2" aria-label="Skills">
        {sortSkills(human).map((id) => {
          const extra = allocation[id] ?? 0;
          const room = roomInSkill(human, id) - extra;
          return (
            <li key={id} className="flex break-inside-avoid items-center gap-2 py-0.5">
              <span className="flex-1">
                {SKILLS[id].name}{' '}
                <span className="text-xs text-faint">{ATTRIBUTES[SKILLS[id].attribute].short}</span>
              </span>
              <span className="w-12 text-right tabular-nums">
                {skillValue(human, id)}
                {extra > 0 && <span className="text-accent">+{extra}</span>}
              </span>
              <button
                type="button"
                aria-label={`Remove a point from ${SKILLS[id].name}`}
                disabled={extra === 0}
                onClick={() => add(id, -1)}
                className="h-5 w-5 rounded border border-line leading-none text-muted hover:text-ink disabled:opacity-30"
              >
                −
              </button>
              <button
                type="button"
                aria-label={`Add a point to ${SKILLS[id].name}`}
                disabled={left === 0 || room <= 0}
                onClick={() => add(id, 1)}
                className="h-5 w-5 rounded border border-accent leading-none text-accent hover:bg-accent/15 disabled:border-line disabled:text-faint"
              >
                +
              </button>
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="text-xs text-warn">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          disabled={planned === 0}
          onClick={() => setAllocation({})}
          className="px-2 py-1 text-xs text-muted hover:text-ink disabled:opacity-40"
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
          className="rounded bg-accent px-3 py-1 text-xs font-medium text-accent-ink hover:opacity-90 disabled:opacity-40"
        >
          Spend {planned} point{planned === 1 ? '' : 's'}
        </button>
      </div>
    </section>
  );
}
