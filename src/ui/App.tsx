import * as Tooltip from '@radix-ui/react-tooltip';
import { useEffect } from 'react';
import { useGameStore } from '@/store/gameStore';
import { LocationsPanel } from './components/locations/LocationsPanel';
import { NewGameDialog } from './components/NewGameDialog';
import { SeedBadge } from './components/SeedBadge';
import { RecruitPanel } from './components/recruit/RecruitPanel';
import { SurvivorPanel } from './components/survivors/SurvivorPanel';
import { SurvivorRoster } from './components/survivors/SurvivorRoster';
import { TimeCounter } from './components/TimeCounter';

export function App() {
  const endTurn = useGameStore((s) => s.endTurn);
  const loadAutosave = useGameStore((s) => s.loadAutosave);

  useEffect(() => {
    void loadAutosave();
  }, [loadAutosave]);

  return (
    <Tooltip.Provider delayDuration={200}>
      <div className="mx-auto flex min-h-screen max-w-[110rem] flex-col gap-4 p-6">
        <header className="flex items-center justify-between rounded-lg border border-line bg-panel px-5 py-4">
          <TimeCounter />
          <div className="flex items-center gap-5">
            <SeedBadge />
            <NewGameDialog />
            <button
              type="button"
              className="rounded bg-accent px-4 py-2 font-medium text-accent-ink hover:opacity-90"
              onClick={endTurn}
            >
              End turn
            </button>
          </div>
        </header>
        {/* Locations are the main game area; survivors are a list on the side. */}
        <main className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <LocationsPanel />
          <aside className="lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto lg:pr-1">
            <SurvivorRoster />
          </aside>
        </main>
        <SurvivorPanel />
        <RecruitPanel />
      </div>
    </Tooltip.Provider>
  );
}
