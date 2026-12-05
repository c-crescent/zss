import type { ReactNode } from 'react';
import { ATTRIBUTE_IDS, ATTRIBUTES, ITEMS } from '@/content';
import {
  effectiveLuck,
  equippedWeapon,
  carriedWeight,
  encumbranceCapacity,
  canFillNeed,
  canRestoreAll,
  explainMax,
  statMax,
  totalItems,
  type Human,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { formatKg } from '../../format';
import { NEED_RECOVERY, STAT_LABEL } from '../../labels';
import { Tip } from '../Tip';
import { FormulaTip } from './FormulaTip';
import { InfectionSection } from './InfectionSection';
import { InventoryList } from './InventoryList';
import { PipCounter } from './PipCounter';
import { RelationshipList } from './RelationshipList';
import { SkillList } from './SkillList';
import { StatBar } from './StatBar';

const BAR_STATS = ['health', 'stamina', 'hunger', 'thirst'] as const;
const PIP_STATS = ['stress', 'trauma'] as const;

function Section({
  title,
  meta,
  action,
  children,
}: {
  title: string;
  meta?: string;
  /** A control at the right of the heading (e.g. a button). */
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-label={title}>
      <h4 className="mb-1.5 flex items-center justify-between text-xs tracking-wide text-muted uppercase">
        {title}
        {meta && <span className="normal-case">{meta}</span>}
        {action}
      </h4>
      {children}
    </section>
  );
}

/**
 * Everything about a survivor: statistics (hover for formulas), attributes,
 * skills, inventory and relationships. Shown in the survivor panel.
 */
export function SurvivorDetails({ human, group }: { human: Human; group: readonly Human[] }) {
  const { attributes, stats, info } = human;
  const game = useGameStore((s) => s.game);
  const fillNeed = useGameStore((s) => s.fillNeed);
  const restoreAll = useGameStore((s) => s.restoreAll);
  const restoreBlocked = canRestoreAll(game, human.id);

  return (
    <div className="grid gap-5 md:grid-cols-2">
      <div className="space-y-5">
        {human.infection && <InfectionSection human={human} />}

        {/* Statistics. Hover a label to see how its maximum is worked out. */}
        <Section
          title="Statistics"
          action={
            <Tip
              content={
                restoreBlocked ??
                'Use medicine, eat and drink until health, hunger and thirst are full, wasting as little as possible.'
              }
            >
              <span tabIndex={0} className="inline-flex">
                <button
                  type="button"
                  disabled={restoreBlocked !== null}
                  onClick={() => restoreAll(human.id)}
                  className="rounded border border-accent px-2 py-0.5 text-xs tracking-normal text-accent normal-case hover:bg-accent/15 disabled:cursor-not-allowed disabled:border-line disabled:text-faint disabled:hover:bg-transparent"
                >
                  Restore all
                </button>
              </span>
            </Tip>
          }
        >
          <div className="grid grid-cols-2 gap-x-4 gap-y-2">
            {BAR_STATS.map((stat) => (
              <StatBar
                key={stat}
                label={STAT_LABEL[stat]}
                value={stats[stat]}
                max={statMax(human, stat)}
                tip={
                  <FormulaTip
                    label={STAT_LABEL[stat]}
                    worked={explainMax(human, stat)}
                    recovery={NEED_RECOVERY[stat]}
                  />
                }
                action={
                  stat === 'health' || stat === 'hunger' || stat === 'thirst'
                    ? {
                        label:
                          stat === 'health'
                            ? 'Heal until full'
                            : stat === 'hunger'
                              ? 'Eat until full'
                              : 'Drink until full',
                        onClick: () => fillNeed(human.id, stat),
                        blocked: canFillNeed(game, human.id, stat),
                      }
                    : undefined
                }
              />
            ))}
            <div className="col-span-2">
              <StatBar
                label={STAT_LABEL.encumbrance}
                value={carriedWeight(human)}
                max={encumbranceCapacity(human)}
                format={formatKg}
                fillMeansBad
                tip={<FormulaTip label="carry weight" worked={explainMax(human, 'encumbrance')} />}
              />
            </div>
            {PIP_STATS.map((stat) => (
              <PipCounter
                key={stat}
                label={STAT_LABEL[stat]}
                value={stats[stat]}
                max={statMax(human, stat)}
                tip={
                  <FormulaTip
                    label={STAT_LABEL[stat]}
                    worked={explainMax(human, stat)}
                    recovery={NEED_RECOVERY[stat]}
                  />
                }
              />
            ))}
          </div>
        </Section>

        <Section title="Attributes">
          <ul className="grid grid-cols-6 gap-1.5">
            {ATTRIBUTE_IDS.map((id) => {
              // Luck counts their equipped weapon's bonus (it can go past the maximum).
              const value = id === 'luck' ? effectiveLuck(human) : attributes[id];
              const bonus = value - attributes[id];
              const weapon = equippedWeapon(human);
              return (
                <li key={id}>
                  <Tip
                    content={
                      bonus > 0 && weapon
                        ? `${ATTRIBUTES[id].description} ${attributes[id]}, +${bonus} from their ${ITEMS[weapon.item].name}.`
                        : ATTRIBUTES[id].description
                    }
                  >
                    <div tabIndex={0} className="cursor-help rounded bg-raised py-1 text-center">
                      <div className="text-[10px] tracking-wide text-muted uppercase">
                        {ATTRIBUTES[id].short}
                      </div>
                      <div
                        className={`font-semibold tabular-nums ${bonus > 0 ? 'text-success' : ''}`}
                        data-testid={`attribute-${id}`}
                      >
                        {value}
                      </div>
                    </div>
                  </Tip>
                </li>
              );
            })}
          </ul>
        </Section>

        <Section title="Skills">
          <SkillList human={human} />
        </Section>
      </div>

      {/* Right column: inventory at the top, relationships pinned to the bottom. */}
      <div className="flex flex-col gap-5">
        <Section
          title="Inventory"
          meta={`${totalItems(human.inventory)} items · ${formatKg(carriedWeight(human))}`}
        >
          <div data-scroll className="max-h-72 overflow-y-auto pr-1">
            <InventoryList human={human} />
          </div>
        </Section>
        <div className="mt-auto">
          <Section title="Relationships" meta={`${Object.keys(info.relationships).length} people`}>
            {/* Room for 5 rows (each 1.25rem, 0.125rem apart), then it scrolls. */}
            <div data-scroll className="max-h-[6.75rem] overflow-y-auto pr-1">
              <RelationshipList human={human} group={group} />
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}
