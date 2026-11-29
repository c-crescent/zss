import { ATTRIBUTES, SKILLS } from '@/content';
import { skillValue, type Human } from '@/sim';
import { sortSkills } from '../../sortSkills';
import { Tip } from '../Tip';

/** Skills sorted by attribute, then value, then name; fills each column top to bottom. */
export function SkillList({ human }: { human: Human }) {
  return (
    <ul className="columns-2 gap-x-4 text-sm" aria-label="Skills">
      {sortSkills(human).map((id) => {
        const skill = SKILLS[id];
        const trained = human.trainedSkills[id];
        return (
          <li key={id} className="flex break-inside-avoid justify-between">
            <Tip
              content={
                <>
                  <p>{skill.description}</p>
                  <p className="mt-1 text-muted">
                    {ATTRIBUTES[skill.attribute].name} {human.attributes[skill.attribute]} +{' '}
                    {trained} trained
                  </p>
                </>
              }
            >
              <span tabIndex={0} className="cursor-help text-muted">
                {skill.name}
              </span>
            </Tip>
            <span className={`tabular-nums ${trained > 0 ? 'text-ink' : 'text-faint'}`}>
              {skillValue(human, id)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
