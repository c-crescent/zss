import * as Accordion from '@radix-ui/react-accordion';
import { useId, useState } from 'react';
import { ATTRIBUTE_IDS, ATTRIBUTES, GENDERS } from '@/content';
import {
  carriedWeight,
  encumbranceCapacity,
  experienceToNextLevel,
  fullName,
  humansOnMissions,
  explainMax,
  statMax,
  totalItems,
  type Human,
} from '@/sim';
import { formatKg } from '../../format';
import { STAT_LABEL } from '../../labels';
import { CollapsibleSection } from '../CollapsibleSection';
import { Tip } from '../Tip';
import { FormulaTip } from './FormulaTip';
import { InventoryList } from './InventoryList';
import { QuickStats } from './QuickStats';
import { OccupationTag } from './OccupationTag';
import { PipCounter } from './PipCounter';
import { RelationshipList } from './RelationshipList';
import { SkillList } from './SkillList';
import { StatBar } from './StatBar';
import { SurvivorStatus } from './SurvivorStatus';
import { useGameStore } from '@/store/gameStore';

const BAR_STATS = ['health', 'stamina', 'hunger', 'thirst'] as const;
const PIP_STATS = ['stress', 'trauma'] as const;

interface SurvivorCardProps {
  human: Human;
  /** Everyone in the group, to show relationship names. */
  group: readonly Human[];
  /** Start with the full card showing. Cards start condensed by default. */
  defaultExpanded?: boolean;
}

/**
 * A survivor in the side list. Condensed to one row (name, status and the
 * four vital stats as numbers); click it to expand the full card. Survivors
 * are sent on missions with the + on a location.
 */
export function SurvivorCard({ human, group, defaultExpanded = false }: SurvivorCardProps) {
  const { info, attributes, stats } = human;
  const [expanded, setExpanded] = useState(defaultExpanded);
  const detailsId = useId();
  const away = useGameStore((s) => humansOnMissions(s.game).has(human.id));

  return (
    <article
      className={`rounded-lg border border-line bg-panel ${away ? 'opacity-80' : ''}`}
      aria-label={fullName(human)}
    >
      {/* Condensed row: always visible */}
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={detailsId}
        onClick={() => setExpanded((open) => !open)}
        className="block w-full rounded-lg px-3 py-2 text-left hover:bg-raised/40"
      >
        <div className="flex items-center gap-2">
          <svg
            viewBox="0 0 16 16"
            className={`h-3 w-3 shrink-0 text-muted transition-transform ${expanded ? 'rotate-90' : ''}`}
            aria-hidden
          >
            <path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
          <h3 className="flex-1 truncate font-semibold">{fullName(human)}</h3>
          <span className="text-xs text-accent">
            {STAT_LABEL.level} {stats.level}
          </span>
        </div>
        <div className="mt-1 pl-5">
          <SurvivorStatus humanId={human.id} />
          <div className="mt-1.5">
            <QuickStats human={human} />
          </div>
        </div>
      </button>

      {expanded && (
        <div id={detailsId} className="border-t border-line px-3 pt-3 pb-3">
          {/* Personal info */}
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm text-muted">
              {info.age} · {GENDERS[info.gender].name} ·{' '}
              <OccupationTag occupation={info.occupation} />
            </p>
            <div className="shrink-0 text-right text-xs text-muted tabular-nums">
              {stats.experience}/{experienceToNextLevel(stats.level)} {STAT_LABEL.experience}
            </div>
          </div>

          {/* Statistics. Hover a label to see how its maximum is worked out. */}
          <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2">
            {BAR_STATS.map((stat) => (
              <StatBar
                key={stat}
                label={STAT_LABEL[stat]}
                value={stats[stat]}
                max={statMax(human, stat)}
                tip={<FormulaTip label={STAT_LABEL[stat]} worked={explainMax(human, stat)} />}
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
                tip={<FormulaTip label={STAT_LABEL[stat]} worked={explainMax(human, stat)} />}
              />
            ))}
          </div>

          {/* Attributes */}
          <h4 className="mt-4 mb-1.5 text-xs tracking-wide text-muted uppercase">Attributes</h4>
          <ul className="grid grid-cols-6 gap-1.5">
            {ATTRIBUTE_IDS.map((id) => (
              <li key={id}>
                <Tip content={ATTRIBUTES[id].description}>
                  <div tabIndex={0} className="cursor-help rounded bg-raised py-1 text-center">
                    <div className="text-[10px] tracking-wide text-muted uppercase">
                      {ATTRIBUTES[id].short}
                    </div>
                    <div className="font-semibold tabular-nums">{attributes[id]}</div>
                  </div>
                </Tip>
              </li>
            ))}
          </ul>

          {/* Skills, inventory and relationships: collapsible and scrollable, all open by default. */}
          <Accordion.Root
            type="multiple"
            defaultValue={['skills', 'inventory', 'relationships']}
            className="mt-4"
          >
            <CollapsibleSection
              value="skills"
              title="Skills"
              meta={
                stats.skillPoints > 0 && (
                  <span className="text-accent">{stats.skillPoints} points to spend</span>
                )
              }
            >
              <SkillList human={human} />
            </CollapsibleSection>
            <CollapsibleSection
              value="inventory"
              title="Inventory"
              meta={`${totalItems(human.inventory)} items · ${formatKg(carriedWeight(human))}`}
            >
              <InventoryList human={human} />
            </CollapsibleSection>
            <CollapsibleSection
              value="relationships"
              title="Relationships"
              meta={`${Object.keys(info.relationships).length} people`}
            >
              <RelationshipList human={human} group={group} />
            </CollapsibleSection>
          </Accordion.Root>
        </div>
      )}
    </article>
  );
}
