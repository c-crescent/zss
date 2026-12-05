import { fireEvent, screen } from '@testing-library/react';

/**
 * Helpers shared by the UI tests (not part of the app): clicking End turn
 * the way every test needs it.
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
