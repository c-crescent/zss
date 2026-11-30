import * as Tabs from '@radix-ui/react-tabs';
import { useState, type TouchEvent } from 'react';
import { useGameStore } from '@/store/gameStore';
import { useMediaQuery } from '../useMediaQuery';
import { LocationsPanel } from './locations/LocationsPanel';
import { SurvivorRoster } from './survivors/SurvivorRoster';

/** Where the board stops being one column (Tailwind's `lg`): locations and survivors sit side by side. */
const WIDE = '(min-width: 1024px)';

const TABS = ['locations', 'survivors'] as const;
type BoardTab = (typeof TABS)[number];

const TAB =
  'flex-1 rounded px-3 py-3 text-sm text-muted hover:text-ink data-[state=active]:bg-raised data-[state=active]:font-medium data-[state=active]:text-ink';

/** A swipe is mostly sideways and at least this far (px). */
const SWIPE_DISTANCE = 60;

/** Controls that use sideways drags themselves: a swipe starting on one is theirs. */
const OWN_DRAG = 'input[type="range"], select, textarea, [data-no-swipe]';

/**
 * The main game area. Wide screens: locations in the middle, survivors in a
 * side list, filling the screen under the header; the header, the base card
 * and the column titles stay put and only the lists under them scroll. Phones and narrow windows: two tabs, **Locations** and
 * **Survivors**, that can be swiped between (left for the next, right for the
 * previous) instead of scrolling a long page. The tabs are a footer fixed to the
 * bottom of the screen (under dialogs, which cover it, like the sticky header).
 */
export function MainBoard() {
  const wide = useMediaQuery(WIDE);
  if (wide) {
    return (
      // Fills what is left under the header; each column scrolls its own list under its own title.
      <main className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_22rem] grid-rows-[minmax(0,1fr)] gap-6">
        <LocationsPanel />
        <aside className="min-h-0">
          <SurvivorRoster />
        </aside>
      </main>
    );
  }
  return <TabbedBoard />;
}

function TabbedBoard() {
  const [tab, setTab] = useState<BoardTab>('locations');
  const survivors = useGameStore((s) => s.game.humans.length);
  const [start, setStart] = useState<{ x: number; y: number } | null>(null);

  const show = (next: BoardTab) => {
    setTab(next);
    // Each tab starts at its top, whatever the other one was scrolled to.
    document.documentElement.scrollTop = 0;
  };

  const onTouchStart = (e: TouchEvent<HTMLElement>) => {
    const target = e.target as Element;
    // Ignore touches from dialogs (React events bubble through portals) and from controls that drag.
    if (!e.currentTarget.contains(target) || target.closest(OWN_DRAG)) return setStart(null);
    const t = e.touches[0];
    setStart(t ? { x: t.clientX, y: t.clientY } : null);
  };

  const onTouchEnd = (e: TouchEvent<HTMLElement>) => {
    const t = e.changedTouches[0];
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    setStart(null);
    if (Math.abs(dx) < SWIPE_DISTANCE || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    const next = TABS[TABS.indexOf(tab) + (dx < 0 ? 1 : -1)];
    if (next) show(next);
  };

  return (
    // Room at the bottom so the last card isn't hidden behind the footer tabs.
    <main className="pb-16">
      <Tabs.Root value={tab} onValueChange={(v) => show(v as BoardTab)}>
        <Tabs.List
          aria-label="Board"
          className="fixed inset-x-0 bottom-0 z-30 flex gap-1 border-t border-line bg-panel px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] shadow-[0_-4px_12px] shadow-scrim/50"
        >
          <Tabs.Trigger value="locations" className={TAB}>
            Locations
          </Tabs.Trigger>
          <Tabs.Trigger value="survivors" className={TAB}>
            Survivors ({survivors})
          </Tabs.Trigger>
        </Tabs.List>
        {/* Swipe anywhere on the board, not just on the tab bar. */}
        <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} data-testid="swipe-area">
          <Tabs.Content value="locations">
            <LocationsPanel />
          </Tabs.Content>
          <Tabs.Content value="survivors">
            <SurvivorRoster />
          </Tabs.Content>
        </div>
      </Tabs.Root>
    </main>
  );
}
