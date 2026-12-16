import { fireEvent, screen } from '@testing-library/react';
import { useGameStore } from '@/store/gameStore';

/**
 * Helpers shared by the UI tests (not part of the app): clicking End turn,
 * reading a tip and opening the base the way every test needs it.
 */

/** Clicks End turn, then "Let them idle" if the game asks whether anyone should. */
export function endTurn(): void {
  fireEvent.click(screen.getByRole('button', { name: /end turn/i }));
  const idle = screen.queryByRole('button', { name: 'Let them idle' });
  if (idle) fireEvent.click(idle);
}

/** Dismisses the opening story pop-up that comes before recruitment. */
export function readIntroStory(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Begin' }));
}

/** The tip on a control, as the keyboard brings it up (one on what wraps it, if it is disabled). */
export async function tipOf(control: HTMLElement): Promise<string> {
  const target = control.matches(':disabled') ? control.parentElement : control;
  if (target) fireEvent.focus(target);
  return (await screen.findByRole('tooltip')).textContent;
}

/** Opens the base's sheet from its tile in the crew strip, and returns it. */
export function openBase(): HTMLElement {
  fireEvent.click(screen.getByTestId('location-base'));
  return screen.getByRole('dialog', { name: useGameStore.getState().game.base.name });
}
