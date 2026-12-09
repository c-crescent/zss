import { useState } from 'react';
import { BASE_RULES, FACILITIES } from '@/content';
import {
  builderOf,
  repairStalledBy,
  constructionTurnsLeft,
  facilitySlotsUsed,
  generatorStatus,
  hasElectricity,
  humansOnMissions,
  parkingCapacity,
  storageCapacity,
  storedWeight,
  vehiclesAtBase,
  totalItems,
  totalFortification,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { duration } from '../../format';
import { POWER_OFF } from '../../labels';
import { BasePanel } from '../base/BasePanel';
import { BaseEvents } from '../base/BaseEvents';
import { FortificationTip } from '../base/FortificationTip';
import { LightBulbIcon } from '../base/LightBulbIcon';
import { MaterialCounts } from '../base/MaterialCounts';
import { RadioRecruitOffer } from '../base/RadioRecruitOffer';
import { RenameBase } from '../base/RenameBase';
import { Tip } from '../Tip';
import { InfectedAtHome } from '../survivors/InfectedAtHome';
import { SurvivorName } from '../survivors/SurvivorName';

/**
 * The base on the main board, kept short: its stats, who is home, how many
 * facility slots are used and what's being built. Long lists (facilities,
 * inventory) live in the base panel (click the card).
 */
export function BaseCard() {
  const game = useGameStore((s) => s.game);
  const [panelOpen, setPanelOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const away = humansOnMissions(game);
  const home = game.humans.filter((h) => !away.has(h.id));
  const { survivorSlots, construction } = game.base;

  return (
    <article
      className="worn taped relative cursor-pointer rounded-lg border border-accent/40 bg-panel p-3 hover:bg-raised/40"
      aria-label={game.base.name}
      data-testid="location-base"
      // Click anywhere on the card to open the base, like a survivor or location card;
      // clicks on controls inside (rename, tooltips, buttons) are theirs. Focusable, so
      // Enter opens it from the keyboard.
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target === e.currentTarget) setPanelOpen(true);
      }}
      onClick={(e) => {
        const target = e.target as HTMLElement;
        // React events bubble through portals (menus, dialogs opened from inside the card): only real clicks on the card count.
        if (!e.currentTarget.contains(target)) return;
        if (target.closest('button, a, input, form, label, [data-radix-popper-content-wrapper]'))
          return;
        setPanelOpen(true);
      }}
    >
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* While renaming, the form stands in for the name; the heading stays for screen readers. */}
          <h3 className={renaming ? 'sr-only' : 'font-semibold'}>{game.base.name}</h3>
          <RenameBase editing={renaming} onEditingChange={setRenaming} />
        </div>
        <MaterialCounts />
        {/* Two rows on a phone (people and power; then storage, parking and
            fortification), one row from `sm` up. */}
        <div
          role="group"
          aria-label="Base stats"
          className="flex flex-col gap-y-1 text-xs sm:flex-row sm:gap-x-3"
        >
          <dl className="flex gap-3">
            <Tip content="Survivors in your group / how many the base can house.">
              <div tabIndex={0} className="flex cursor-help gap-1">
                <dt className="text-muted">Survivors</dt>
                <dd className="tabular-nums" data-testid="survivor-slots">
                  {game.humans.length}/{survivorSlots}
                </dd>
              </div>
            </Tip>
            <Tip
              content={
                hasElectricity(game)
                  ? `The Generator supplies electricity to the whole base: ${duration(game.base.generator.fuelTurns)} of fuel left.`
                  : POWER_OFF[generatorStatus(game)]
              }
            >
              <div tabIndex={0} className="flex cursor-help gap-1">
                <dt className="text-muted">Power</dt>
                <dd
                  className={`flex items-center gap-0.5 ${hasElectricity(game) ? 'text-success' : 'text-faint'}`}
                  data-testid="power"
                >
                  {hasElectricity(game) && <LightBulbIcon />}
                  {hasElectricity(game) ? 'On' : 'Off'}
                </dd>
              </div>
            </Tip>
          </dl>
          <dl className="flex gap-3">
            <Tip content="Weight in base storage / what it holds (vehicles don't count). A Storage Area adds more.">
              <div tabIndex={0} className="flex cursor-help gap-1">
                <dt className="text-muted">Storage</dt>
                <dd className="tabular-nums" data-testid="storage">
                  {storedWeight(game)}/{storageCapacity(game)} kg
                </dd>
              </div>
            </Tip>
            <Tip content="Vehicles at the base (stored or carried by survivors here) / parking spaces. A Storage Area adds more.">
              <div tabIndex={0} className="flex cursor-help gap-1">
                <dt className="text-muted">Parking</dt>
                <dd className="tabular-nums" data-testid="parking">
                  {vehiclesAtBase(game)}/{parkingCapacity(game)}
                </dd>
              </div>
            </Tip>
            <Tip content={<FortificationTip />}>
              <div tabIndex={0} className="flex cursor-help gap-1">
                <dt className="text-muted">Fortification</dt>
                <dd className="tabular-nums" data-testid="fortification">
                  {totalFortification(game).result}
                </dd>
              </div>
            </Tip>
          </dl>
        </div>
      </header>

      <div className="mt-2">
        <BaseEvents />
      </div>
      <div className="mt-2 empty:hidden">
        <RadioRecruitOffer />
      </div>

      <div className="mt-2 grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-start">
        <section>
          <h4 className="mb-1 text-xs tracking-wide text-muted uppercase">
            Home{' '}
            <span className="normal-case">
              {home.length}
              {away.size > 0 ? ` · ${away.size} away` : ''}
            </span>
          </h4>
          <ul className="flex flex-wrap gap-1" aria-label="At base">
            {home.map((h) => (
              <li key={h.id} className="rounded bg-raised px-1.5 py-0.5 text-xs">
                <SurvivorName human={h} />
              </li>
            ))}
            {home.length === 0 && <li className="text-xs text-faint">Nobody is home.</li>}
          </ul>
          <InfectedAtHome humans={home} now={game.turnsElapsed} />
        </section>

        <section aria-label="Facilities summary">
          <h4 className="mb-1 text-xs tracking-wide text-muted uppercase">
            Facilities{' '}
            <span className="normal-case tabular-nums">
              {facilitySlotsUsed(game)}/{BASE_RULES.facilitySlots}
            </span>
          </h4>
          {construction.length === 0 ? (
            <p className="text-xs text-faint">Nothing being built.</p>
          ) : (
            <ul className="space-y-0.5 text-xs" aria-label="Being built">
              {construction.map((c) => {
                const builder = builderOf(game, c);
                const left = constructionTurnsLeft(game, c);
                return (
                  <li key={c.facility} className="text-accent">
                    {FACILITIES[c.facility].name}
                    {c.repair
                      ? ' (repairing)'
                      : c.demolish
                        ? ' (demolishing)'
                        : c.toLevel > 1 && ` → level ${c.toLevel}`}{' '}
                    ·{' '}
                    {builder && left !== null && c.repair && repairStalledBy(game) ? (
                      <span className="text-warn">waiting for materials</span>
                    ) : builder && left !== null ? (
                      <span className="text-muted">
                        {builder.info.firstName}, {duration(left)} left
                      </span>
                    ) : (
                      <span className="text-warn">paused: needs a builder</span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="flex flex-col items-stretch gap-1 md:items-end">
          <span className="text-xs text-muted md:text-right" data-testid="base-item-count">
            {totalItems(game.baseInventory)} items stored
          </span>
        </div>
      </div>

      <BasePanel open={panelOpen} onOpenChange={setPanelOpen} />
    </article>
  );
}
