// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { HORDE_TRAITS } from '@/content';
import { HordeTraitChips } from './HordeTraitChips';

describe('HordeTraitChips', () => {
  it('draws nothing for a horde with no traits', () => {
    const { container } = render(<HordeTraitChips traits={[]} />);
    expect(container).toBeEmptyDOMElement();
    const missing = render(<HordeTraitChips traits={undefined} />);
    expect(missing.container).toBeEmptyDOMElement();
  });

  it('shows a chip with the name of each trait', () => {
    render(
      <Tooltip.Provider delayDuration={0}>
        <HordeTraitChips traits={['runners', 'armoured']} />
      </Tooltip.Provider>,
    );
    const list = screen.getByRole('list', { name: 'Horde traits' });
    const names = within(list)
      .getAllByRole('listitem')
      .map((li) => li.textContent);
    expect(names).toEqual([
      `${HORDE_TRAITS.runners.emoji} ${HORDE_TRAITS.runners.name}`,
      `${HORDE_TRAITS.armoured.emoji} ${HORDE_TRAITS.armoured.name}`,
    ]);
  });

  it('says what a trait does here, and wording differs at the base', async () => {
    render(
      <Tooltip.Provider delayDuration={0}>
        <HordeTraitChips traits={['brutes']} where="base" />
      </Tooltip.Provider>,
    );
    fireEvent.focus(screen.getByText(new RegExp(HORDE_TRAITS.brutes.name)));
    expect((await screen.findAllByText(HORDE_TRAITS.brutes.base)).length).toBeGreaterThan(0);
  });
});
