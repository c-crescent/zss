import { ITEMS } from '@/content';
import { equippedWeapon, type Human } from '@/sim';
import { tierTextClass } from '../../itemLabels';
import { whole } from '../../format';

/**
 * The weapon a survivor fights with, for the condensed survivor card: its
 * name in its tier's colour and the durability left, or "Bare-handed".
 */
export function CardWeapon({ human }: { human: Human }) {
  const weapon = equippedWeapon(human);
  if (!weapon) {
    return (
      <p className="truncate text-xs text-faint" data-testid="card-weapon">
        Bare-handed
      </p>
    );
  }
  const def = ITEMS[weapon.item];
  const max = 'durability' in def ? def.durability : undefined;
  return (
    <p className="flex gap-1.5 text-xs" data-testid="card-weapon">
      <span className={`truncate font-medium ${tierTextClass(weapon.item) ?? ''}`}>{def.name}</span>
      {weapon.durability !== undefined && max !== undefined && (
        <span
          className="text-muted tabular-nums"
          aria-label={`Durability ${whole(weapon.durability)} of ${max}`}
        >
          {whole(weapon.durability)}/{max}
        </span>
      )}
    </p>
  );
}
