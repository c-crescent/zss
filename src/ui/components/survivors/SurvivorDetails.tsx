import type { ReactNode } from 'react';
import { ATTRIBUTE_IDS, ATTRIBUTES, ITEMS } from '@/content';
import {
  canFillNeed,
  canRestoreAll,
  carriedWeight,
  effectiveLuck,
  encumbranceCapacity,
  equippedWeapon,
  explainMax,
  statMax,
  totalItems,
  type Human,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import type { IconName } from '../../art/Icon';
import { formatKg } from '../../format';
import { FILL_LABEL, NEED_RECOVERY, STAT_LABEL } from '../../labels';
import { SheetSection } from '../PopupPanel';
import { ScrollArea } from '../ScrollArea';
import { Tip } from '../Tip';
import { FormulaTip } from './FormulaTip';
import { InfectionSection } from './InfectionSection';
import { InventoryList } from './InventoryList';
import { PipCounter } from './PipCounter';
import { RelationshipList } from './RelationshipList';
import { RestButton } from './RestButton';
import { SkillList } from './SkillList';
import { StatBar } from './StatBar';
import { TraitTags } from './TraitTags';

const BAR_STATS = [
  { stat: 'health', icon: 'heart', short: 'Heal' },
  { stat: 'stamina', icon: 'stamina' },
  { stat: 'hunger', icon: 'food', short: 'Eat' },
  { stat: 'thirst', icon: 'water', short: 'Drink' },
] as const satisfies { stat: string; icon: IconName; short?: string }[];
const PIP_STATS = [
  { stat: 'stress', icon: 'warn', tone: 'warn' },
  { stat: 'trauma', icon: 'skull', tone: 'danger' },
] as const satisfies { stat: string; icon: IconName; tone: string }[];

/**
 * Everything about a survivor: attributes and skills in the left panel, then
 * condition (hover for formulas) and traits, then what they carry and who
 * they know. Shown in the survivor's sheet; `shows` says which parts are in view. With `columns` each
 * of the three scrolls by itself; without, the sheet scrolls them.
 */
export function SurvivorDetails({
  human,
  group,
  shows,
  columns,
  points,
}: {
  human: Human;
  group: readonly Human[];
  shows: (tab: string) => boolean;
  columns: boolean;
  /** Their skill points to spend, if any: first in the left column. */
  points: ReactNode;
}) {
  const { attributes, stats, info } = human;
  const game = useGameStore((s) => s.game);
  const fillNeed = useGameStore((s) => s.fillNeed);
  const restoreAll = useGameStore((s) => s.restoreAll);
  const restoreBlocked = canRestoreAll(game, human.id);
  const weapon = equippedWeapon(human);

  const formula = (stat: (typeof BAR_STATS | typeof PIP_STATS)[number]['stat']) => (
    <FormulaTip
      label={STAT_LABEL[stat]}
      worked={explainMax(human, stat)}
      recovery={NEED_RECOVERY[stat]}
    />
  );

  return (
    <div className={columns ? `profile-columns ${points ? 'has-points' : ''}` : ''}>
      {((points && shows('points')) || shows('skills')) && (
        <Column scrolls={columns}>
          {shows('points') && points}
          {shows('skills') && (
            <>
              <SheetSection title="Attributes">
                <ul className="grid grid-cols-6 border-3 border-accent">
                  {ATTRIBUTE_IDS.map((id) => {
                    // Luck counts their equipped weapon's bonus (it can go past the maximum).
                    const value = id === 'luck' ? effectiveLuck(human) : attributes[id];
                    const bonus = value - attributes[id];
                    return (
                      <li key={id} className="border-l-3 border-accent first:border-l-0">
                        <Tip
                          content={
                            bonus > 0 && weapon
                              ? `${ATTRIBUTES[id].description} ${attributes[id]}, +${bonus} from their ${ITEMS[weapon.item].name}.`
                              : ATTRIBUTES[id].description
                          }
                        >
                          <div tabIndex={0} className="cursor-help py-1 text-center">
                            <div className="text-xs font-bold text-muted">
                              {ATTRIBUTES[id].short}
                            </div>
                            <div
                              className={`font-display text-2xl leading-tight ${bonus > 0 ? 'text-success' : ''}`}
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
              </SheetSection>
              <SheetSection title="Skills">
                <SkillList human={human} />
              </SheetSection>
            </>
          )}
        </Column>
      )}

      {shows('condition') && (
        <Column scrolls={columns}>
          {human.infection && <InfectionSection human={human} />}
          <SheetSection
            title="Condition"
            action={
              <Tip
                content={
                  restoreBlocked ??
                  'Use medicine, eat and drink until health, hunger and thirst are full, wasting as little as possible.'
                }
              >
                <span tabIndex={restoreBlocked ? 0 : undefined} className="inline-flex">
                  <button
                    type="button"
                    disabled={restoreBlocked !== null}
                    onClick={() => restoreAll(human.id)}
                    className="btn btn-sm"
                  >
                    Restore all
                  </button>
                </span>
              </Tip>
            }
          >
            {BAR_STATS.map((s) => (
              <StatBar
                key={s.stat}
                label={STAT_LABEL[s.stat]}
                icon={s.icon}
                value={stats[s.stat]}
                max={statMax(human, s.stat)}
                tip={formula(s.stat)}
                action={
                  s.stat === 'stamina'
                    ? undefined
                    : {
                        short: s.short,
                        label: FILL_LABEL[s.stat],
                        onClick: () => fillNeed(human.id, s.stat),
                        blocked: canFillNeed(game, human.id, s.stat),
                      }
                }
                control={s.stat === 'stamina' ? <RestButton humanId={human.id} /> : undefined}
              />
            ))}
            <StatBar
              label={STAT_LABEL.encumbrance}
              icon="box"
              value={carriedWeight(human)}
              max={encumbranceCapacity(human)}
              format={(n) => String(Number(n.toFixed(1)))}
              fillMeansBad
              tip={<FormulaTip label="carry weight" worked={explainMax(human, 'encumbrance')} />}
              unit="kg"
            />
            {PIP_STATS.map((s) => (
              <PipCounter
                key={s.stat}
                label={STAT_LABEL[s.stat]}
                icon={s.icon}
                tone={s.tone}
                value={stats[s.stat]}
                max={statMax(human, s.stat)}
                tip={formula(s.stat)}
              />
            ))}
          </SheetSection>
          {human.traits.length > 0 && (
            <SheetSection title="Traits">
              <TraitTags traits={human.traits} />
            </SheetSection>
          )}
        </Column>
      )}

      {(shows('carrying') || shows('people')) && (
        <Column scrolls={columns}>
          {shows('carrying') && (
            <SheetSection
              title="Carrying"
              meta={`${totalItems(human.inventory)} items · ${formatKg(carriedWeight(human))}`}
            >
              <InventoryList human={human} />
            </SheetSection>
          )}
          {shows('people') && (
            <SheetSection title="People" meta={`${Object.keys(info.relationships).length} people`}>
              <RelationshipList human={human} group={group} />
            </SheetSection>
          )}
        </Column>
      )}
    </div>
  );
}

/** One column of the sheet, scrolling by itself where there is room for all three. */
function Column({ scrolls, children }: { scrolls: boolean; children: ReactNode }) {
  return scrolls ? (
    <ScrollArea viewClassName="profile-pad">{children}</ScrollArea>
  ) : (
    <>{children}</>
  );
}
