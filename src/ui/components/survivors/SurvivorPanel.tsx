import { GENDERS } from '@/content';
import { experienceToNextLevel, fullName } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { STAT_LABEL } from '../../labels';
import { PopupPanel } from '../PopupPanel';
import { ColourTagPicker } from './ColourTagPicker';
import { OccupationTag } from './OccupationTag';
import { SkillAllocator } from './SkillAllocator';
import { SurvivorDetails } from './SurvivorDetails';
import { SurvivorStatus } from './SurvivorStatus';

/**
 * The survivor panel: a pop-up with everything about one survivor. It also
 * serves as the level-up panel: after a turn in which survivors level up it
 * opens for each of them in turn, with their skill points to spend at the top.
 * (Points can always be spent here later, too.)
 */
export function SurvivorPanel() {
  const panel = useGameStore((s) => s.survivorPanel);
  const humans = useGameStore((s) => s.game.humans);
  const closeSurvivor = useGameStore((s) => s.closeSurvivor);
  const human = humans.find((h) => h.id === panel?.queue[0]);
  if (!panel || !human) return null;

  const { info, stats } = human;
  const levelUp = panel.levelUp;
  const waiting = panel.queue.length - 1;

  return (
    <PopupPanel
      // Re-mount per survivor so a queued one starts fresh.
      key={human.id}
      open
      onOpenChange={(open) => !open && closeSurvivor()}
      title={levelUp ? `${fullName(human)}: Level up!` : fullName(human)}
      titleAction={<ColourTagPicker human={human} />}
      subtitle={
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>
            {info.age} · {GENDERS[info.gender].name} ·{' '}
            <OccupationTag occupation={info.occupation} />
          </span>
          <span className="text-accent">
            {STAT_LABEL.level} {stats.level}
          </span>
          <span className="tabular-nums" data-testid="experience">
            {stats.experience}/{experienceToNextLevel(stats.level)} {STAT_LABEL.experience}
          </span>
          <SurvivorStatus humanId={human.id} />
        </span>
      }
      footer={
        waiting > 0 && (
          <span className="mr-auto text-xs text-muted">
            {waiting} more survivor{waiting === 1 ? '' : 's'} levelled up: close to see the next.
          </span>
        )
      }
    >
      <div className="space-y-5">
        {stats.skillPoints > 0 && (
          <div
            className={`rounded-lg border p-3 ${levelUp ? 'border-accent bg-accent/10' : 'border-line'}`}
          >
            <h3 className="mb-2 font-semibold text-accent">
              {levelUp ? `Reached level ${stats.level}! ` : ''}Skill points to spend
            </h3>
            <SkillAllocator human={human} />
          </div>
        )}
        <SurvivorDetails human={human} group={humans} />
      </div>
    </PopupPanel>
  );
}
