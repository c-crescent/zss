import * as Tooltip from '@radix-ui/react-tooltip';
import { useEffect } from 'react';
import { GAME_OVER_REASON } from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { GameMenu } from './components/GameMenu';
import { GameOverPanel } from './components/gameover/GameOverPanel';
import { HistoryLog } from './components/HistoryLog';
import { MainBoard } from './components/MainBoard';
import { SaveNotice } from './components/SaveNotice';
import { RecruitPanel } from './components/recruit/RecruitPanel';
import { SurvivorPanel } from './components/survivors/SurvivorPanel';
import { Tip } from './components/Tip';
import { EndTurnButton } from './components/EndTurnButton';
import { TurnBanner } from './components/TurnBanner';
import { TimeCounter } from './components/TimeCounter';
import { WeatherBadge } from './components/WeatherBadge';

export function App() {
  const loadAutosave = useGameStore((s) => s.loadAutosave);
  const over = useGameOver();
  const setGameOverOpen = useGameStore((s) => s.setGameOverOpen);

  const endTurnButton = <EndTurnButton />;

  useEffect(() => {
    void loadAutosave();
  }, [loadAutosave]);

  return (
    <Tooltip.Provider delayDuration={200}>
      <div className="mx-auto flex min-h-dvh max-w-[110rem] flex-col gap-3 p-2 sm:gap-4 sm:p-6 lg:h-dvh lg:overflow-hidden">
        <header className="worn relative flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-lg border border-line bg-panel px-3 py-3 max-lg:sticky max-lg:top-0 max-lg:z-30 max-lg:-mx-2 max-lg:-mt-2 max-lg:rounded-none max-lg:border-x-0 max-lg:border-t-0 max-lg:shadow-[0_4px_12px] max-lg:shadow-scrim/50 sm:px-5 sm:py-4 sm:max-lg:-mx-6 sm:max-lg:-mt-6">
          <div className="flex min-w-0 items-center gap-2 max-sm:flex-1 sm:gap-4">
            <TimeCounter />
            <WeatherBadge />
            {/* Pinned to the far right of the first row on a phone. */}
            <div className="shrink-0 max-sm:ml-auto">
              <GameMenu />
            </div>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-2 max-sm:w-full max-sm:flex-nowrap max-sm:justify-between">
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
            {/* Bottom right of the header; on a phone the header is sticky, so it stays in reach. */}
            <div className="shrink-0" data-testid="end-turn-slot">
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
          </div>
        </header>
        <TurnBanner />
        <SaveNotice />
        {/* Locations are the main game area; survivors a side list (tabs on a phone). */}
        <MainBoard />
        <SurvivorPanel />
        <GameOverPanel />
        <RecruitPanel />
      </div>
    </Tooltip.Provider>
  );
}
