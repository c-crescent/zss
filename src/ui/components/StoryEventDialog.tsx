import { SKILLS, storyEventDef, type StoryChoiceDef } from '@/content';
import {
  canAnswerStoryEvent,
  isGameOver,
  storyAnswer,
  storyChance,
  storyChanges,
  storyDoer,
  storyText,
  type GameState,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { StoryEventScene } from '../art/storyScenes';
import { PopupPanel } from './PopupPanel';
import { EventCaptions, StoryEventPage } from './StoryEventPage';
import { Tip } from './Tip';

/** What a choice is known to do, in one line: its cost and effects, or its odds and what rides on them. */
function choiceDetail(game: GameState, choice: StoryChoiceDef): string {
  const good = storyChanges(choice.outcome.effects, choice.cost).join(', ');
  const chance = storyChance(game, choice);
  if (!chance || !choice.check) return good || 'Nothing changes';
  const bad = storyChanges(choice.failure?.effects).join(', ');
  return `${chance.result}% (${choice.check.skills.map((s) => SKILLS[s].name).join(' + ')}): ${good || 'nothing changes'}${bad ? `. If not: ${bad}` : ''}`;
}

/** One answer. One that can't be given says why in place of what it does. */
function Choice({ id, choice }: { id: string; choice: StoryChoiceDef }) {
  const game = useGameStore((s) => s.game);
  const answer = useGameStore((s) => s.answerStoryEvent);
  const blocked = canAnswerStoryEvent(game, id);
  const chance = storyChance(game, choice);
  const name = storyDoer(game, choice)?.info.firstName ?? null;
  return (
    <Tip
      content={
        chance && !blocked ? `${chance.formula}: ${chance.working} = ${chance.result}%` : null
      }
    >
      <span>
        <button
          type="button"
          disabled={blocked !== null}
          onClick={() => answer(id)}
          className="story-choice"
        >
          {storyText(choice.label, name)}
          <small>{blocked ?? choiceDetail(game, choice)}</small>
        </button>
      </span>
    </Tip>
  );
}

/**
 * The story event in front of the player, if any (GameState.story.event): the
 * scene and its answers, then how it went, on the same page. It can't be
 * closed unanswered; one answer is always open.
 */
export function StoryEventDialog() {
  const game = useGameStore((s) => s.game);
  const recruiting = useGameStore((s) => s.recruit !== null);
  const close = useGameStore((s) => s.closeStoryEvent);
  const { event, pending, told } = game.story;
  if (!event || pending || recruiting || isGameOver(game)) return null;
  const def = storyEventDef(event.id);
  const last = told.at(-1);

  return (
    <PopupPanel
      open
      onOpenChange={() => {}}
      closable={false}
      variant="story"
      art={<StoryEventScene scene={def.scene} />}
      title={def.title}
    >
      {event.changes && last ? (
        <StoryEventPage key="outcome">
          <EventCaptions lines={[storyAnswer(last).text]} />
          <p className="story-result" data-testid="story-changes">
            {event.changes.join(', ') || 'Nothing changed.'}
          </p>
          <div className="story-choices">
            <button
              type="button"
              autoFocus
              onClick={close}
              className="btn min-h-14 text-2xl btn-red"
            >
              Carry on
            </button>
          </div>
        </StoryEventPage>
      ) : (
        <StoryEventPage key="choices">
          <EventCaptions lines={def.paragraphs} />
          <div className="story-choices" role="group" aria-label="Answers">
            {Object.entries(def.choices).map(([id, choice]) => (
              <Choice key={id} id={id} choice={choice} />
            ))}
          </div>
        </StoryEventPage>
      )}
    </PopupPanel>
  );
}
