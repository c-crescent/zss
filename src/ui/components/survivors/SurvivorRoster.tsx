import * as Tabs from '@radix-ui/react-tabs';
import { useGameStore } from '@/store/gameStore';
import { EventLog } from '../EventLog';
import { FallenList } from './FallenList';
import { SurvivorCard } from './SurvivorCard';

const TAB =
  'flex-1 rounded px-3 py-1 text-sm text-muted hover:text-ink data-[state=active]:bg-raised data-[state=active]:font-medium data-[state=active]:text-ink';

/** The side list of survivors: tabs for the living (default) and the fallen. */
export function SurvivorRoster() {
  const humans = useGameStore((s) => s.game.humans);
  const fallenCount = useGameStore((s) => s.game.fallen.length);

  return (
    <section aria-labelledby="survivors-heading">
      <h2
        id="survivors-heading"
        className="mb-3 text-sm font-semibold tracking-wide text-muted uppercase"
      >
        Survivors
      </h2>
      <Tabs.Root defaultValue="alive">
        <Tabs.List
          aria-label="Survivors"
          className="mb-3 flex gap-1 rounded-lg border border-line bg-panel p-1"
        >
          <Tabs.Trigger value="alive" className={TAB}>
            Alive ({humans.length})
          </Tabs.Trigger>
          <Tabs.Trigger value="fallen" className={TAB}>
            Fallen ({fallenCount})
          </Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="alive">
          {humans.length === 0 ? (
            <p className="text-sm text-faint">No one is left alive.</p>
          ) : (
            <ul className="space-y-2" aria-label="Living survivors">
              {humans.map((h) => (
                <li key={h.id}>
                  <SurvivorCard human={h} />
                </li>
              ))}
            </ul>
          )}
        </Tabs.Content>
        <Tabs.Content value="fallen">
          <FallenList />
        </Tabs.Content>
      </Tabs.Root>
      <EventLog />
    </section>
  );
}
