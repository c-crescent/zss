import {
  CONSTRUCTION_MATERIALS,
  FACILITIES,
  STARTING_PACKAGES,
  type ItemId,
  type StartingPackageId,
} from '@/content';
import {
  fullName,
  rollStartingPackage,
  startingBaseInventory,
  type Human,
  type StartingPackage,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { OccupationTag } from '../survivors/OccupationTag';
import { TraitTags } from '../survivors/TraitTags';
import { itemList } from '../../itemLabels';
import { ItemNameList } from '../items/ItemNameList';

const isMaterial = (id: ItemId) => (CONSTRUCTION_MATERIALS as readonly ItemId[]).includes(id);

interface PackageChoiceProps {
  seed: string;
  picked: readonly Human[];
  packages: readonly StartingPackageId[];
}

/**
 * The last step of starting a run: what the base already has, and the
 * starting packages on offer, each showing exactly what it holds for this
 * seed. Choosing one starts the run.
 */
export function PackageChoice({ seed, picked, packages }: PackageChoiceProps) {
  const choose = useGameStore((s) => s.chooseStartingPackage);
  const base = startingBaseInventory(seed);
  const baseItems = base.map((s) => s.item);
  const names = new Set(picked.map(fullName));

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted" data-testid="base-supplies">
        Your base already has:{' '}
        <span className="text-ink">
          <ItemNameList stacks={base.filter((s) => !isMaterial(s.item))} />
        </span>
        , and materials ({itemList(base.filter((s) => isMaterial(s.item)))}).
      </p>
      <ul className="grid gap-3 md:grid-cols-3" aria-label="Starting packages">
        {packages.map((id) => (
          <PackageCard
            key={id}
            id={id}
            contents={rollStartingPackage(seed, id, baseItems, names)}
            onPick={() => choose(id)}
          />
        ))}
      </ul>
    </div>
  );
}

function PackageCard({
  id,
  contents,
  onPick,
}: {
  id: StartingPackageId;
  contents: StartingPackage;
  onPick: () => void;
}) {
  const def = STARTING_PACKAGES[id];
  const goods = contents.items.filter((s) => !isMaterial(s.item));
  const materials = contents.items.filter((s) => isMaterial(s.item));
  return (
    <li
      aria-label={def.name}
      className="flex flex-col rounded-lg border border-line bg-raised/40 p-3"
    >
      <h3 className="font-semibold">{def.name}</h3>
      <p className="text-sm text-muted">{def.description}</p>
      <ul className="mt-2 space-y-1 text-sm" aria-label={`${def.name} contents`}>
        {contents.facilities.map((f) => (
          <li key={f}>
            <span className="text-success">{FACILITIES[f].name}</span>
            {(contents.levels[f] ?? 1) > 1 && (
              <span className="text-muted"> Lv {contents.levels[f]}</span>
            )}{' '}
            <span className="text-muted">(already built)</span>
          </li>
        ))}
        {goods.length > 0 && (
          <li>
            <ItemNameList stacks={goods} />
          </li>
        )}
        {materials.length > 0 && (
          <li>
            <span className="text-muted">Materials:</span> {itemList(materials)}
          </li>
        )}
        {contents.survivors.map((h) => (
          <li key={h.id}>
            <span className="font-medium">{fullName(h)}</span>{' '}
            <span className="text-muted">
              · {h.info.age} · <OccupationTag occupation={h.info.occupation} />
            </span>
            <TraitTags traits={h.traits} />
          </li>
        ))}
      </ul>
      {/* `mt-auto` pushes the button to the card's bottom; `pt-3` keeps a gap above it when the card is full. */}
      <div className="mt-auto pt-3">
        <button
          type="button"
          onClick={onPick}
          className="w-full rounded bg-accent px-3 py-1.5 text-sm font-medium text-accent-ink hover:opacity-90"
        >
          Choose {def.name}
        </button>
      </div>
    </li>
  );
}
