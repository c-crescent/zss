// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import * as Tooltip from '@radix-ui/react-tooltip';
import { TRAITS } from '@/content';
import { TraitTags } from './TraitTags';

describe('TraitTags', () => {
  it('lists each trait by name', () => {
    render(
      <Tooltip.Provider>
        <TraitTags traits={['tough', 'frail']} />
      </Tooltip.Provider>,
    );
    const list = screen.getByRole('list', { name: 'Traits' });
    expect(within(list).getByText(TRAITS.tough.name)).toBeInTheDocument();
    expect(within(list).getByText(TRAITS.frail.name)).toBeInTheDocument();
  });

  it('renders nothing without traits', () => {
    render(<TraitTags traits={[]} />);
    expect(screen.queryByRole('list', { name: 'Traits' })).toBeNull();
  });
});
