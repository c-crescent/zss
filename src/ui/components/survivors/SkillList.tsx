import { ATTRIBUTES, ITEMS, SKILLS } from '@/content';
import { effectiveSkill, equippedWeapon, skillValue, type Human } from '@/sim';
import { sortSkills } from '../../sortSkills';
import { Tip } from '../Tip';
import { whole } from '../../format';

/** Skills sorted by attribute, then value, then name; fills each column top to bottom. */
export function SkillList({ human }: { human: Human }) {
  return (
    <ul className="columns-[12rem] gap-x-6" aria-label="Skills">
      {sortSkills(human).map((id) => {
        const skill = SKILLS[id];
        const trained = human.trainedSkills[id];
        // A skill counts the equipped weapon's bonus (e.g. Sharkha, 1st Amendment).
        const value = whole(effectiveSkill(human, id));
        const bonus = value - skillValue(human, id);
        const weapon = equippedWeapon(human);
        return (
          <li
            key={id}
            className="flex min-h-9 break-inside-avoid items-center justify-between border-b border-hair"
          >
            <Tip
              content={
                <>
                  <p>{skill.description}</p>
                  <p className="mt-1 text-muted">
                    {ATTRIBUTES[skill.attribute].name} {human.attributes[skill.attribute]} +{' '}
                    {trained} trained
                    {bonus > 0 && weapon && ` + ${bonus} from their ${ITEMS[weapon.item].name}`}
                  </p>
                </>
              }
            >
              <span tabIndex={0} className="cursor-help">
                {skill.name}{' '}
                <small aria-hidden className="text-xs text-muted">
                  {ATTRIBUTES[skill.attribute].short}
                </small>
              </span>
            </Tip>
            <span
              className={`text-lg font-extrabold tabular-nums ${bonus > 0 ? 'text-success' : trained > 0 ? 'text-ink' : 'text-faint'}`}
              data-testid={`skill-${id}`}
            >
              {value}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
