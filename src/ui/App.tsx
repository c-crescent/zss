import * as Tooltip from '@radix-ui/react-tooltip';
import { useEffect } from 'react';
import { hasLeft } from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { GameLogo } from './art/GameLogo';
import { ArtDefs } from './art/Scene';
import { MaterialCounts } from './components/base/MaterialCounts';
import { GameMenu } from './components/GameMenu';
import { GameOverPanel } from './components/gameover/GameOverPanel';
import { VictoryPanel } from './components/gameover/VictoryPanel';
import { GuideButton } from './components/guide/GuideButton';
import { HistoryLog } from './components/HistoryLog';
import { MainBoard } from './components/MainBoard';
import { MilestoneStory } from './components/MilestoneStory';
import { StoryEventDialog } from './components/StoryEventDialog';
import { SaveNotice } from './components/SaveNotice';
import { RecruitPanel } from './components/recruit/RecruitPanel';
import { SurvivorPanel } from './components/survivors/SurvivorPanel';
import { EndTurnButton } from './components/EndTurnButton';
import { TurnBanner } from './components/TurnBanner';
import { TimeCounter } from './components/TimeCounter';
import { WeatherBadge } from './components/WeatherBadge';

export function App() {
  const loadAutosave = useGameStore((s) => s.loadAutosave);
  const over = useGameOver();
  const left = useGameStore((s) => hasLeft(s.game));
  const setGameOverOpen = useGameStore((s) => s.setGameOverOpen);

  useEffect(() => {
    void loadAutosave();
  }, [loadAutosave]);

  return (
    <Tooltip.Provider delayDuration={200}>
      <ArtDefs />
      <div className="app">
        <header className="app-head">
          <div className="app-head-start">
            <TimeCounter />
            <WeatherBadge />
            <HistoryLog />
          </div>
          <GameLogo />
          <div className="app-head-end">
            {/* Where one row doesn't fit, two and two. */}
            <div className="max-[1120px]:max-w-36 max-[920px]:hidden">
              <MaterialCounts />
            </div>
            <GuideButton />
            <GameMenu />
            {over && (
              <button
                type="button"
                onClick={() => setGameOverOpen(true)}
                className="btn max-sm:px-3"
              >
                {left ? 'The end' : 'Game over'}
              </button>
            )}
            {!over && (
              <div className="shrink-0" data-testid="end-turn-slot">
                <EndTurnButton />
              </div>
            )}
          </div>
        </header>
        <div style={{ gridArea: 'note' }}>
          <SaveNotice />
        </div>
        <MainBoard />
        <TurnBanner />
        <SurvivorPanel />
        <MilestoneStory />
        <StoryEventDialog />
        <VictoryPanel />
        <GameOverPanel />
        <RecruitPanel />
      </div>
    </Tooltip.Provider>
  );
}
