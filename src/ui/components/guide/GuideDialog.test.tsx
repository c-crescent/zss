// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { FACILITIES, GUIDE, WEATHER } from '@/content';
import { useGameStore } from '@/store/gameStore';
import { RecruitPanel } from '../recruit/RecruitPanel';
import { GuideButton } from './GuideButton';

const openGuide = () => {
  render(<GuideButton />);
  fireEvent.click(screen.getByRole('button', { name: 'How to play' }));
  return within(screen.getByRole('dialog', { name: 'How to play' }));
};

describe('How to play', () => {
  it('opens on the base, with every facility explained', () => {
    const guide = openGuide();
    expect(guide.getByRole('tab', { name: 'Base' })).toHaveAttribute('aria-selected', 'true');
    const list = within(guide.getByRole('region', { name: 'Every facility' }));
    for (const f of Object.values(FACILITIES)) {
      expect(list.getByText(f.name)).toBeInTheDocument();
    }
  });

  it('shows one part at a time, picked by its tab', () => {
    const guide = openGuide();
    for (const part of GUIDE) {
      fireEvent.click(guide.getByRole('tab', { name: part.label }));
      expect(guide.getAllByRole('region').map((r) => r.getAttribute('aria-label'))).toEqual(
        part.sections.map((s) => s.title),
      );
    }
    expect(guide.getByText(WEATHER.fog.name)).toBeInTheDocument();
  });

  it('closes again', () => {
    const guide = openGuide();
    fireEvent.click(guide.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens over the new-run screens, and closing it keeps the picks', () => {
    useGameStore.getState().beginRecruitment('GUIDE-SEED');
    useGameStore.getState().dismissIntroStory();
    render(<RecruitPanel />, { wrapper: Tooltip.Provider });
    for (let i = 0; i < 4; i++) {
      const before = useGameStore.getState().recruit;
      fireEvent.click(screen.getByRole('button', { name: 'How to play' }));
      const guide = screen.getByRole('dialog', { name: 'How to play' });
      fireEvent.keyDown(guide, { key: 'Escape' });
      expect(screen.queryByRole('dialog', { name: 'How to play' })).not.toBeInTheDocument();
      expect(useGameStore.getState().recruit).toBe(before);
      const pick = screen.queryAllByRole('button', { name: /^Recruit / })[0];
      if (pick) fireEvent.click(pick);
    }
    expect(screen.getByRole('dialog', { name: 'Choose your supplies' })).toBeInTheDocument();
  });
});
