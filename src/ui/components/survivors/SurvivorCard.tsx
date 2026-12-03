import { fullName, humansOnMissions, statMax, tooHeavyToTravel, type Human } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { STAT_LABEL } from '../../labels';
import { ColourTagPicker } from './ColourTagPicker';
import { InfectionBar } from './InfectionBar';
import { CardWeapon } from './CardWeapon';
import { QuickStats } from './QuickStats';
import { RestButton } from './RestButton';
import { SurvivorStatus } from './SurvivorStatus';
import { whole } from '../../format';

interface SurvivorCardProps {
  human: Human;
}

// Full class names so Tailwind can find them.
const PIP_COLOUR = { stress: 'bg-warn', trauma: 'bg-danger' } as const;

/** A row of small pips: filled up to `value`, out of `max`. */
function Pips({ stat, value, max }: { stat: 'stress' | 'trauma'; value: number; max: number }) {
  return (
    <span
      className="flex items-center gap-1"
      role="meter"
      aria-label={STAT_LABEL[stat]}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
      title={`${STAT_LABEL[stat]} ${value}/${max}`}
    >
      <span className="text-[10px] tracking-wide text-muted uppercase">
        {stat === 'stress' ? 'STR' : 'TRA'}
      </span>
      <span className="flex gap-0.5">
        {Array.from({ length: max }, (_, i) => (
          <span
            key={i}
            className={`h-1.5 w-1.5 rounded-full ${i < value ? PIP_COLOUR[stat] : 'bg-raised'}`}
          />
        ))}
      </span>
    </span>
  );
}

/**
 * A survivor in the side list: name, level, status, the four vital stats
 * as numbers, and stress (amber) and trauma (red) as pips. Click it to open
 * the survivor panel with everything else. An idle survivor somewhere safe
 * also gets a Rest button (bottom right, outside the card's button).
 */
export function SurvivorCard({ human }: SurvivorCardProps) {
  const heavy = tooHeavyToTravel(human); // over-encumbered: can't travel
  const { stats } = human;
  const away = useGameStore((s) => humansOnMissions(s.game).has(human.id));
  const openSurvivor = useGameStore((s) => s.openSurvivor);
  const turn = useGameStore((s) => s.game.turnsElapsed);

  return (
    <article
      className={`worn relative rounded-lg border border-line bg-panel ${away ? 'opacity-80' : ''}`}
      aria-label={fullName(human)}
    >
      {/*
        The card's button fills the whole card from behind; the content sits on
        top without taking clicks, so controls in it (colour tag, quick
        eat/drink, rest) can be real buttons too (buttons can't nest).
      */}
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={fullName(human)}
        onClick={() => openSurvivor(human.id)}
        className="absolute inset-0 rounded-lg hover:bg-raised/40"
      />
      <div className="absolute top-2.5 left-2">
        <ColourTagPicker human={human} />
      </div>
      <div className="pointer-events-none relative px-3 py-2">
        <div className="flex items-center gap-2">
          <h3
            className={`flex-1 truncate pl-5 font-semibold ${heavy ? 'text-warn' : ''}`}
            title={heavy ?? undefined}
          >
            {fullName(human)}
          </h3>
          <span className="text-xs text-accent">
            {STAT_LABEL.level} {stats.level}
            {stats.skillPoints > 0 && (
              <span
                className="ml-1 rounded-full bg-accent px-1.5 text-accent-ink"
                title="Skill points to spend"
              >
                +{stats.skillPoints}
              </span>
            )}
          </span>
        </div>
        <div className="mt-1">
          <SurvivorStatus humanId={human.id} />
          <div className="mt-1.5">
            <QuickStats human={human} />
          </div>
          <div className="mt-1 pr-16">
            <CardWeapon human={human} />
          </div>
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 pr-16" data-testid="threat-pips">
            <Pips stat="stress" value={whole(stats.stress)} max={statMax(human, 'stress')} />
            <Pips stat="trauma" value={whole(stats.trauma)} max={statMax(human, 'trauma')} />
          </div>
          {human.infection && (
            <div className="mt-1.5 pr-16" data-testid="card-infection">
              <InfectionBar human={human} now={turn} tip={false} />
            </div>
          )}
        </div>
      </div>
      {/* Beside the pips; on top of the card's button, like the colour tag. */}
      <div className="absolute right-2 bottom-2">
        <RestButton humanId={human.id} />
      </div>
    </article>
  );
}
