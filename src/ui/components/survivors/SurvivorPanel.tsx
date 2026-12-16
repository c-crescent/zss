import { useEffect, useState } from 'react';
import { GENDERS } from '@/content';
import { carriedWeight, experienceToNextLevel, fullName } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { Icon } from '../../art/Icon';
import { formatKg, wholeXp } from '../../format';
import { infectionSummary } from '../../infectionText';
import { equippedWeaponName } from '../../itemLabels';
import { STAT_LABEL } from '../../labels';
import { PopupPanel, SheetSection } from '../PopupPanel';
import { ColourTagPicker } from './ColourTagPicker';
import { ExileSurvivor } from './ExileSurvivor';
import { OccupationTag } from './OccupationTag';
import { heartState } from './heartState';
import { Portrait } from './Portrait';
import { RenameSurvivor } from './RenameSurvivor';
import { SkillAllocator } from './SkillAllocator';
import { SurvivorDetails } from './SurvivorDetails';
import { SURVIVOR_TABS } from './survivorTabs';
import { SurvivorStatus } from './SurvivorStatus';

/**
 * The survivor panel: a pop-up with everything about one survivor. It also
 * serves as the level-up panel: after a turn in which survivors level up it
 * opens for each of them in turn, with their skill points to spend at the top.
 * (Points can always be spent here later, too.) A milestone's story and the
 * victory screen come first; it waits for them.
 */
export function SurvivorPanel() {
  const panel = useGameStore((s) => s.survivorPanel);
  const game = useGameStore((s) => s.game);
  const rests = useGameStore((s) => s.rests);
  const { humans } = game;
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
  if (!panel || !human || game.story.pending || game.story.event) return null;
  const step = (by: number) => {
    const i = humans.findIndex((h) => h.id === human.id);
    const next = humans[(i + by + humans.length) % humans.length];
    if (next) openSurvivor(next.id);
  };
  const renaming = renamingId === human.id;

  const { info, stats } = human;
  const levelUp = panel.levelUp;
  const waiting = panel.queue.length - 1;
  const clock = infectionSummary(human, game.turnsElapsed);
  const state = heartState(game, rests, human);
  const fighting = state === 'fighting';

  return (
    <PopupPanel
      // Re-mount per survivor so a queued one starts fresh.
      key={human.id}
      open
      onOpenChange={(open) => !open && closeSurvivor()}
      title={fullName(human)}
      subtitle={
        <>
          {info.age}, {GENDERS[info.gender].name.toLowerCase()},{' '}
          <OccupationTag occupation={info.occupation} />
        </>
      }
      art={<Portrait human={human} state={state} />}
      shout={
        levelUp ? (
          'Level up!'
        ) : clock ? (
          `${clock.stageLabel}${clock.paused ? ', paused' : ''}: ${clock.timeLeft}`
        ) : (
          <SurvivorStatus humanId={human.id} plain />
        )
      }
      shoutTone={levelUp ? 'up' : fighting ? 'hot' : clock ? 'sick' : 'plain'}
      facts={[
        { label: STAT_LABEL.level, value: stats.level },
        {
          label: STAT_LABEL.experience,
          value: `${wholeXp(stats.experience)}/${experienceToNextLevel(stats.level)}`,
          testId: 'experience',
        },
        { label: 'Carrying', value: formatKg(carriedWeight(human)) },
        { label: 'Weapon', value: equippedWeaponName(human) },
      ]}
      tabs={
        stats.skillPoints > 0
          ? [{ id: 'points', label: `Points (${stats.skillPoints})` }, ...SURVIVOR_TABS]
          : SURVIVOR_TABS
      }
      variant="profile"
      tall
      footer={
        renaming ? (
          <RenameSurvivor human={human} editing onEditingChange={() => setRenamingId(null)} />
        ) : (
          <>
            {canStep && (
              <>
                <button
                  type="button"
                  className="btn btn-icon btn-line"
                  aria-label="Previous survivor"
                  onClick={() => step(-1)}
                >
                  <Icon name="previous" />
                </button>
                <button
                  type="button"
                  className="btn btn-icon btn-line"
                  aria-label="Next survivor"
                  onClick={() => step(1)}
                >
                  <Icon name="next" />
                </button>
              </>
            )}
            <p>
              {waiting > 0 &&
                `${waiting} more survivor${waiting === 1 ? '' : 's'} levelled up: close to see the next.`}
            </p>
            <ColourTagPicker human={human} />
            <RenameSurvivor
              human={human}
              editing={false}
              onEditingChange={() => setRenamingId(human.id)}
            />
            <ExileSurvivor human={human} />
          </>
        )
      }
    >
      {(shows, columns) => (
        <SurvivorDetails
          human={human}
          group={humans}
          shows={shows}
          columns={columns}
          points={
            stats.skillPoints > 0 && (
              <SheetSection
                title={levelUp ? `Reached level ${stats.level}!` : 'Skill points to spend'}
              >
                <SkillAllocator human={human} />
              </SheetSection>
            )
          }
        />
      )}
    </PopupPanel>
  );
}
