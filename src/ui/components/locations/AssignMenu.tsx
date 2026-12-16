import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import type { ReactNode } from 'react';
import { tooHeavyToTravel } from '@/sim';
import { Icon } from '../../art/Icon';
import { whole } from '../../format';
import { BusyMark } from '../survivors/BusyMark';
import { SurvivorName } from '../survivors/SurvivorName';
import type { Assignment } from './useAssignment';

/**
 * The list of survivors who could be sent, opened by the button given as
 * `children`: who they are, and the health and stamina they'd leave with.
 */
export function AssignMenu({
  assignment,
  children,
}: {
  assignment: Assignment;
  children: ReactNode;
}) {
  const { available, add } = assignment;
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{children}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          sideOffset={4}
          collisionPadding={8}
          align="end"
          className="menu max-h-(--radix-dropdown-menu-content-available-height) min-w-64"
        >
          {available.length === 0 ? (
            <div className="px-3 py-3 text-muted">Nobody available</div>
          ) : (
            available.map(({ human: h, free, resting }) => {
              // Carrying too much: listed, but can't be picked until they drop something.
              const heavy = tooHeavyToTravel(h);
              return (
                <DropdownMenu.Item
                  key={h.id}
                  disabled={heavy !== null}
                  title={heavy ?? undefined}
                  onSelect={() => add(h.id)}
                  className={`menu-item ${heavy ? 'text-warn' : ''}`}
                >
                  <span className="flex-1">
                    <SurvivorName human={h} />
                    {!free && <BusyMark resting={resting} />}
                    {heavy && <span className="ml-1 text-sm">(too heavy)</span>}
                  </span>
                  <span aria-hidden className="flex gap-2.5 text-sm">
                    <span className="flex items-center gap-1">
                      <Icon name="heart" />
                      {whole(h.stats.health)}
                    </span>
                    <span className="flex items-center gap-1">
                      <Icon name="stamina" />
                      {whole(h.stats.stamina)}
                    </span>
                  </span>
                </DropdownMenu.Item>
              );
            })
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
