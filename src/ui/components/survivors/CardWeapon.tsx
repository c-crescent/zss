import { itemDef } from '@/content';
import { equippedWeapon, type Human } from '@/sim';
import { barTone, type BarTone } from '../../barTone';
import { whole } from '../../format';
import { equippedWeaponName, tierTextClass } from '../../itemLabels';

// Full class names so Tailwind can find them.
const TONE: Record<BarTone, string> = {
  ok: 'text-muted',
  warn: 'text-warn',
  danger: 'text-danger',
};

/** The weapon line on a survivor's card: its name in its tier colour, and its durability at the end. */
export function CardWeapon({ human }: { human: Human }) {
  const stack = equippedWeapon(human);
  const def = stack && itemDef(stack.item);
  const max = def?.category === 'weapon' ? def.durability : null;
  const left = stack?.durability ?? max;

  return (
    <p className="flex items-baseline gap-2 text-sm" data-testid="card-weapon">
      <span
        className={`min-w-0 flex-1 truncate ${stack ? (tierTextClass(stack.item) ?? 'text-ink') : 'text-faint'}`}
      >
        <span className="sr-only">Weapon: </span>
        {equippedWeaponName(human)}
      </span>
      {max !== null && left !== null && (
        <span
          className={`whitespace-nowrap tabular-nums ${TONE[barTone(left, max)]}`}
          data-testid="card-durability"
        >
          <span className="sr-only">Durability: </span>
          {whole(left)}/{max}
        </span>
      )}
    </p>
  );
}
