import * as Accordion from '@radix-ui/react-accordion';
import { useGameStore } from '@/store/gameStore';
import { FallenList } from './FallenList';
import { SurvivorCard } from './SurvivorCard';

/**
 * The list of survivors: the living, with the fallen as a collapsible
 * category underneath (closed until opened).
 */
export function SurvivorRoster() {
  const humans = useGameStore((s) => s.game.humans);
  const fallenCount = useGameStore((s) => s.game.fallen.length);

  return (
    // Wide screens: the titles stay put; the list under them (and the fallen) scrolls.
    <section
      aria-labelledby="survivors-heading"
      className="lg:flex lg:h-full lg:min-h-0 lg:flex-col"
    >
      <h2
        id="survivors-heading"
        className="mb-3 text-sm font-semibold tracking-wide text-muted uppercase max-lg:sr-only lg:shrink-0"
      >
        Survivors
      </h2>
      <h3 className="mb-2 text-xs tracking-wide text-muted uppercase lg:shrink-0">
        Alive ({humans.length})
      </h3>
      <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-1">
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

        <Accordion.Root type="single" collapsible className="mt-4">
          <Accordion.Item value="fallen" className="rounded-lg border border-line bg-panel">
            <Accordion.Header>
              <Accordion.Trigger className="group flex w-full items-center justify-between px-3 py-2 text-left text-sm text-muted hover:text-ink">
                <span>Fallen ({fallenCount})</span>
                <span
                  aria-hidden
                  className="text-xs transition-transform group-data-[state=open]:rotate-180"
                >
                  ▾
                </span>
              </Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Content className="px-3 pb-3">
              <FallenList />
            </Accordion.Content>
          </Accordion.Item>
        </Accordion.Root>
      </div>
    </section>
  );
}
