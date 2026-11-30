import * as Tooltip from '@radix-ui/react-tooltip';
import { useEffect } from 'react';
import { GAME_OVER_REASON } from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { GameMenu } from './components/GameMenu';
import { GameOverPanel } from './components/gameover/GameOverPanel';
import { HistoryLog } from './components/HistoryLog';
import { LocationsPanel } from './components/locations/LocationsPanel';
import { RecruitPanel } from './components/recruit/RecruitPanel';
import { SurvivorPanel } from './components/survivors/SurvivorPanel';
import { SurvivorRoster } from './components/survivors/SurvivorRoster';
import { Tip } from './components/Tip';
import { TimeCounter } from './components/TimeCounter';

export function App() {
  const endTurn = useGameStore((s) => s.endTurn);
  const loadAutosave = useGameStore((s) => s.loadAutosave);
  const over = useGameOver();
  const setGameOverOpen = useGameStore((s) => s.setGameOverOpen);

  const endTurnButton = (
    <button
      type="button"
      disabled={over}
      className="rounded bg-accent px-4 py-2 font-medium text-accent-ink hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
      onClick={endTurn}
    >
      End turn
    </button>
  );

  useEffect(() => {
    void loadAutosave();
  }, [loadAutosave]);

  return (
    <Tooltip.Provider delayDuration={200}>
      <div className="mx-auto flex min-h-screen max-w-[110rem] flex-col gap-4 p-6">
        <header className="flex items-center justify-between gap-6 rounded-lg border border-line bg-panel px-5 py-4">
          <div className="flex items-center gap-4">
            <TimeCounter />
            <GameMenu />
          </div>
          <div className="flex min-w-0 items-center gap-5">
            {over && (
              <button
                type="button"
                onClick={() => setGameOverOpen(true)}
                className="text-sm font-semibold text-danger hover:underline"
              >
                Game over
              </button>
            )}
            <HistoryLog />
            {over ? (
              <Tip content={GAME_OVER_REASON}>
                {/* Wrapper keeps the tooltip working while the button is disabled. */}
                <span tabIndex={0} className="inline-flex">
                  {endTurnButton}
                </span>
              </Tip>
            ) : (
              endTurnButton
            )}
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
        <GameOverPanel />
        <RecruitPanel />
      </div>
    </Tooltip.Provider>
  );
}
