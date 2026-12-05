import { useEffect, useState } from 'react';
import { GENDERS } from '@/content';
import { experienceToNextLevel, fullName } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { STAT_LABEL } from '../../labels';
import { PopupPanel } from '../PopupPanel';
import { ColourTagPicker } from './ColourTagPicker';
import { ExileSurvivor } from './ExileSurvivor';
import { OccupationTag } from './OccupationTag';
import { TraitTags } from './TraitTags';
import { RenameSurvivor } from './RenameSurvivor';
import { SkillAllocator } from './SkillAllocator';
import { SurvivorDetails } from './SurvivorDetails';
import { SurvivorStatus } from './SurvivorStatus';
import { wholeXp } from '../../format';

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
  const openSurvivor = useGameStore((s) => s.openSurvivor);
  const human = humans.find((h) => h.id === panel?.queue[0]);
  // Which survivor's name form is open, if any (so a queued survivor starts closed).
  const [renamingId, setRenamingId] = useState<string | null>(null);
  // Stepping is off while a level-up queue is being worked through.
  const canStep = !!panel && !panel.levelUp && panel.queue.length === 1 && humans.length > 1;
  const humanId = human?.id;
  useEffect(() => {
    if (!canStep || !humanId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target = e.target instanceof HTMLElement ? e.target : null;
      // Leave the arrows to text fields, sliders, tabs and menus.
      if (
        target?.closest(
          'input, textarea, select, [contenteditable], [role=slider], [role=radio], [role=tab], [role=menuitem], [role=listbox]',
        )
      )
        return;
      // Another dialog or popover (e.g. the exile prompt) is on top.
      if (document.querySelectorAll('[role=dialog], [role=alertdialog]').length > 1) return;
      const i = humans.findIndex((h) => h.id === humanId);
      if (i < 0) return;
      const step = e.key === 'ArrowLeft' ? -1 : 1;
      const next = humans[(i + step + humans.length) % humans.length];
      if (!next) return;
      e.preventDefault();
      openSurvivor(next.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canStep, humanId, humans, openSurvivor]);
  if (!panel || !human) return null;
  const step = (by: number) => {
    const i = humans.findIndex((h) => h.id === human.id);
    const next = humans[(i + by + humans.length) % humans.length];
    if (next) openSurvivor(next.id);
  };
  const renaming = renamingId === human.id;

  const { info, stats } = human;
  const levelUp = panel.levelUp;
  const waiting = panel.queue.length - 1;

  return (
    <PopupPanel
      // Re-mount per survivor so a queued one starts fresh.
      key={human.id}
      open
      onOpenChange={(open) => !open && closeSurvivor()}
      // While renaming, the form stands in for the name; the title stays for screen readers.
      title={
        renaming ? (
          <span className="sr-only">{fullName(human)}</span>
        ) : levelUp ? (
          `${fullName(human)}: Level up!`
        ) : (
          fullName(human)
        )
      }
      stepper={
        canStep
          ? {
              onPrevious: () => step(-1),
              onNext: () => step(1),
              previousLabel: 'Previous survivor',
              nextLabel: 'Next survivor',
            }
          : undefined
      }
      titleLead={<ColourTagPicker human={human} large />}
      titleAction={
        <RenameSurvivor
          human={human}
          editing={renaming}
          onEditingChange={(editing) => setRenamingId(editing ? human.id : null)}
        />
      }
      subtitle={
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>
            {info.age} · {GENDERS[info.gender].name} ·{' '}
            <OccupationTag occupation={info.occupation} />
          </span>
          <TraitTags traits={human.traits} />
          <span className="text-accent">
            {STAT_LABEL.level} {stats.level}
          </span>
          <span className="tabular-nums" data-testid="experience">
            {wholeXp(stats.experience)}/{experienceToNextLevel(stats.level)} {STAT_LABEL.experience}
          </span>
          <SurvivorStatus humanId={human.id} />
        </span>
      }
      footer={
        <>
          {waiting > 0 && (
            <span className="mr-auto text-xs text-muted">
              {waiting} more survivor{waiting === 1 ? '' : 's'} levelled up: close to see the next.
            </span>
          )}
          <ExileSurvivor human={human} />
        </>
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
